import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { resolveContext } from "@server/auth/resolve-context";
import { getSessionUserId } from "@server/auth/session";
import { createSale } from "@server/services/sale.service";
import { recordExpense } from "@server/services/expense.service";
import {
  recordOpeningStock,
  recordStockReceipt,
  adjustStock,
  recordDamage,
} from "@server/services/inventory.service";
import { classifyServiceError } from "@shared/sync-results";
import { prisma } from "@server/db/prisma";
import { isAppError } from "@shared/errors";
import {
  syncBatchSchema,
  type SyncBatchInput,
  type SyncOperationResult,
  type SyncBatchResponse,
} from "@shared/validation/sync.schema";
import type { CreateSaleInput } from "@shared/validation/sale.schema";
import type { RecordExpenseInput } from "@shared/validation/expense.schema";

/**
 * POST /api/[businessId]/sync/batch
 *
 * NOTE: this file previously lived under app/app/[businessId]/sync/batch (URL
 * /app/{id}/sync/batch) and a duplicate under app/api/[businessId]/sync (URL
 * /api/{id}/sync). The client posts to /api/{id}/sync/batch, so neither matched
 * and every offline sync request returned 404.
 *
 * Idempotent batch sync endpoint.
 *
 * Security rules:
 *  - Auth via session cookie (resolveContext) — NOT from client-supplied IDs.
 *  - businessId comes from the URL param, NEVER from the operation payload.
 *  - branchId is passed to resolveContext for verification, never used raw.
 *  - Max 50 operations per batch (enforced by Zod schema).
 *  - Per-operation idempotency via SyncOperation table.
 *
 * Response shape: { results: SyncOperationResult[] }
 * All operations are processed regardless of individual failure —
 * the client receives a result for every submitted operation.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> },
): Promise<NextResponse> {
  const { businessId } = await params;

  // Authenticate BEFORE looking at the body so anonymous callers learn nothing
  // about the payload schema. (Membership is verified by resolveContext below.)
  if (!(await getSessionUserId())) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in to sync." } },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  // Parse and validate the request body.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid JSON body" } },
      { status: 400 },
    );
  }

  const parsed = syncBatchSchema.safeParse(body);
  if (!parsed.success) {
    const details = parsed.error.flatten().fieldErrors;
    console.error("[POST /api/[businessId]/sync/batch] 422 validation failure:", JSON.stringify({ body, details, issues: parsed.error.issues }, null, 2));
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid sync batch",
          details,
        },
      },
      { status: 422 },
    );
  }

  const { clientId, operations } = parsed.data;

  // Resolve context ONCE for the entire batch using the URL businessId.
  // This is the primary auth gate — cross-tenant ops are rejected here.
  let ctx;
  try {
    ctx = await resolveContext(businessId);
  } catch (err) {
    if (isAppError(err)) {
      return NextResponse.json(err.toSafeJSON(), { status: err.statusCode });
    }
    console.error("[POST /api/[businessId]/sync/batch] resolveContext failed", err);
    return NextResponse.json(
      { error: { code: "SERVER_ERROR", message: "Authentication failed." } },
      { status: 500 },
    );
  }

  const results: SyncOperationResult[] = [];

  for (const op of operations) {
    const result = await processSyncOperation(ctx, businessId, clientId, op);
    results.push(result);
  }

  const response: SyncBatchResponse = { results };
  return NextResponse.json(response);
}

// ─── Per-operation processor ──────────────────────────────────────────────────

type TenantCtx = Awaited<ReturnType<typeof resolveContext>>;
type SyncOp = SyncBatchInput["operations"][number];

async function processSyncOperation(
  ctx: TenantCtx,
  businessId: string,
  clientId: string,
  op: SyncOp,
): Promise<SyncOperationResult> {
  try {
    // 1. Idempotency check — if this syncOperationId was already processed,
    //    return the stored result without re-applying the operation.
    const existing = await prisma.syncOperation.findUnique({
      where: { syncOperationId: op.syncOperationId },
    });

    if (existing) {
      // The id is globally unique, so another tenant could submit it. Never
      // acknowledge (or reveal the entity id of) an operation that is not
      // this business's own.
      if (existing.businessId !== businessId) {
        return {
          syncOperationId: op.syncOperationId,
          status: "FAILED",
          error: { code: "CONFLICT", message: "This operation id has already been used." },
        };
      }
      return {
        syncOperationId: op.syncOperationId,
        status: "DUPLICATE",
        entityId: existing.entityId,
      };
    }

    // 2. Validate schema version — reject unsupported versions.
    if (op.schemaVersion !== 1) {
      return {
        syncOperationId: op.syncOperationId,
        status: "FAILED",
        error: {
          code: "VALIDATION_ERROR",
          message: `Unsupported schema version: ${String(op.schemaVersion)}`,
        },
      };
    }

    // 3. Dispatch to the appropriate service.
    if (op.entityType === "SALE") {
      return await processSaleOperation(ctx, businessId, clientId, op);
    }
    if (op.entityType === "EXPENSE") {
      return await processExpenseOperation(ctx, businessId, clientId, op);
    }
    return await processInventoryOperation(ctx, businessId, clientId, op);
  } catch (err) {
    // Catch any unexpected error — never expose internals.
    console.error(
      `[sync/batch] Unexpected error for op ${op.syncOperationId}:`,
      err,
    );
    return {
      syncOperationId: op.syncOperationId,
      status: "FAILED",
      error: { code: "SERVER_ERROR", message: "An unexpected error occurred." },
    };
  }
}

// ─── Sale operation ──────────────────────────────────────────────────────────

async function processSaleOperation(
  ctx: TenantCtx,
  businessId: string,
  clientId: string,
  op: Extract<SyncOp, { entityType: "SALE" }>,
): Promise<SyncOperationResult> {
  const payload = op.payload;

  // Re-derive the verified branchId via resolveContext.
  // The payload branchId is used ONLY to verify it belongs to this business.
  // We never use it for auth — resolveContext enforces tenant isolation.
  let branchCtx: TenantCtx;
  try {
    branchCtx = await resolveContext(businessId, payload.branchId);
  } catch (err) {
    if (isAppError(err)) {
      return {
        syncOperationId: op.syncOperationId,
        status: "FAILED",
        error: { code: err.code, message: err.message },
      };
    }
    return {
      syncOperationId: op.syncOperationId,
      status: "FAILED",
      error: { code: "SERVER_ERROR", message: "Branch verification failed." },
    };
  }

  // Build the CreateSaleInput — branchId comes from verified context.
  const saleInput: CreateSaleInput = {
    branchId: branchCtx.branchId ?? payload.branchId,
    items: payload.items,
    discountAmount: payload.discountAmount ?? "0",
    accountId: payload.accountId,
    customerId: payload.customerId,
    creditAmountMinor: payload.creditAmountMinor ?? 0,
    notes: payload.notes ?? undefined,
    syncOperationId: op.syncOperationId,
  };

  try {
    const sale = await createSale(branchCtx, saleInput);

    // Record the sync operation for idempotency. upsert: a concurrent retry may
    // already have written it, and the sale itself is idempotent regardless.
    await recordSyncOperation({
      data: {
        syncOperationId: op.syncOperationId,
        clientId,
        userId: ctx.userId,
        businessId,
        entityType: "SALE",
        entityId: sale.id,
        operationType: "CREATE",
        payload: payload as object,
        status: "ACKNOWLEDGED",
        processedAt: new Date(),
      },
    });

    return {
      syncOperationId: op.syncOperationId,
      status: "SYNCED",
      entityId: sale.id,
    };
  } catch (err) {
    if (isAppError(err)) return failureResult(op.syncOperationId, err);
    console.error("[sync/batch] Sale creation error:", err);
    return {
      syncOperationId: op.syncOperationId,
      status: "FAILED",
      error: { code: "SERVER_ERROR", message: "Sale creation failed." },
    };
  }
}

// ─── Expense operation ───────────────────────────────────────────────────────

async function processExpenseOperation(
  ctx: TenantCtx,
  businessId: string,
  clientId: string,
  op: Extract<SyncOp, { entityType: "EXPENSE" }>,
): Promise<SyncOperationResult> {
  const payload = op.payload;

  // Re-derive the verified branchId via resolveContext.
  let branchCtx: TenantCtx;
  try {
    branchCtx = await resolveContext(businessId, payload.branchId);
  } catch (err) {
    if (isAppError(err)) {
      return {
        syncOperationId: op.syncOperationId,
        status: "FAILED",
        error: { code: err.code, message: err.message },
      };
    }
    return {
      syncOperationId: op.syncOperationId,
      status: "FAILED",
      error: { code: "SERVER_ERROR", message: "Branch verification failed." },
    };
  }

  const expenseInput: RecordExpenseInput = {
    branchId: branchCtx.branchId ?? payload.branchId,
    categoryId: payload.categoryId,
    accountId: payload.accountId,
    amount: payload.amount,
    description: payload.description ?? undefined,
    expenseDate: payload.expenseDate,
    syncOperationId: op.syncOperationId,
  };

  try {
    const expense = await recordExpense(branchCtx, expenseInput);

    // Record the sync operation for idempotency. upsert: a concurrent retry may
    // already have written it, and the sale itself is idempotent regardless.
    await recordSyncOperation({
      data: {
        syncOperationId: op.syncOperationId,
        clientId,
        userId: ctx.userId,
        businessId,
        entityType: "EXPENSE",
        entityId: expense.id,
        operationType: "CREATE",
        payload: payload as object,
        status: "ACKNOWLEDGED",
        processedAt: new Date(),
      },
    });

    return {
      syncOperationId: op.syncOperationId,
      status: "SYNCED",
      entityId: expense.id,
    };
  } catch (err) {
    if (isAppError(err)) return failureResult(op.syncOperationId, err);
    console.error("[sync/batch] Expense creation error:", err);
    return {
      syncOperationId: op.syncOperationId,
      status: "FAILED",
      error: { code: "SERVER_ERROR", message: "Expense creation failed." },
    };
  }
}

// ─── Inventory operation ─────────────────────────────────────────────────────

async function processInventoryOperation(
  ctx: TenantCtx,
  businessId: string,
  clientId: string,
  op: Extract<SyncOp, { entityType: "INVENTORY" }>,
): Promise<SyncOperationResult> {
  const payload = op.payload;

  // The payload branchId is only used to verify it belongs to this business.
  let branchCtx: TenantCtx;
  try {
    branchCtx = await resolveContext(businessId, payload.branchId);
  } catch (err) {
    if (isAppError(err)) return failureResult(op.syncOperationId, err);
    return {
      syncOperationId: op.syncOperationId,
      status: "FAILED",
      error: { code: "SERVER_ERROR", message: "Branch verification failed." },
    };
  }
  const branchId = branchCtx.branchId ?? payload.branchId;
  const base = {
    productId: payload.productId,
    branchId,
    notes: payload.notes ?? undefined,
    syncOperationId: op.syncOperationId,
  };

  try {
    // The services re-check role (owner/manager), subscription, product and
    // branch ownership, and de-duplicate on syncOperationId.
    let movement: { id: string };
    switch (payload.kind) {
      case "OPENING_STOCK":
        movement = await recordOpeningStock(branchCtx, { ...base, quantity: payload.quantity, unitCost: payload.unitCost });
        break;
      case "STOCK_RECEIPT":
        movement = await recordStockReceipt(branchCtx, { ...base, quantity: payload.quantity, unitCost: payload.unitCost });
        break;
      case "STOCK_ADJUSTMENT":
        movement = await adjustStock(branchCtx, { ...base, quantity: payload.quantity, reason: payload.reason });
        break;
      case "STOCK_DAMAGE":
        movement = await recordDamage(branchCtx, { ...base, quantity: payload.quantity });
        break;
    }

    await recordSyncOperation({
      data: {
        syncOperationId: op.syncOperationId,
        clientId,
        userId: ctx.userId,
        businessId,
        entityType: "INVENTORY",
        entityId: movement.id,
        operationType: "CREATE",
        payload: payload as object,
        status: "ACKNOWLEDGED",
        processedAt: new Date(),
      },
    });

    return { syncOperationId: op.syncOperationId, status: "SYNCED", entityId: movement.id };
  } catch (err) {
    if (isAppError(err)) return failureResult(op.syncOperationId, err);
    console.error("[sync/batch] Inventory operation error:", err);
    return {
      syncOperationId: op.syncOperationId,
      status: "FAILED",
      error: { code: "SERVER_ERROR", message: "Stock change failed." },
    };
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Service-error → sync-result mapping lives in @shared/sync-results (unit-tested):
 *   subscription restriction → HELD (resumes after renewal, never a conflict)
 *   business-rule rejection  → CONFLICT (kept on the device for the user)
 *   anything else            → FAILED (transient, retried with backoff)
 */
function failureResult(
  syncOperationId: string,
  err: { code: string; message: string },
): SyncOperationResult {
  return {
    syncOperationId,
    status: classifyServiceError(err.code),
    error: { code: err.code, message: err.message },
  };
}

/** Idempotent insert: a concurrent retry may already have recorded it. */
async function recordSyncOperation(
  args: Parameters<typeof prisma.syncOperation.create>[0],
): Promise<void> {
  try {
    await prisma.syncOperation.create(args);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return;
    throw err;
  }
}