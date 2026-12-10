/**
 * Payment-receipt storage — SERVER ONLY.
 *
 * Backed by Cloudinary. Receipts are stored as `authenticated` assets:
 * they are never publicly accessible via a direct Cloudinary URL.
 * The evidence-access route proxies them server-side after its own
 * authorization check, so the security model is unchanged from the
 * Firebase Storage implementation.
 *
 * Required env vars (server-side only, never NEXT_PUBLIC_):
 *   CLOUDINARY_CLOUD_NAME
 *   CLOUDINARY_API_KEY
 *   CLOUDINARY_API_SECRET
 */

import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { appError } from "@shared/errors";
import type { EvidenceKind } from "@shared/payment-evidence";

function getEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw appError.serverError(
      `Receipt storage is not configured. Set ${key} in your server environment.`,
    );
  }
  return value;
}

/** Lazily configure Cloudinary on first use. */
function configure(): void {
  cloudinary.config({
    cloud_name: getEnv("CLOUDINARY_CLOUD_NAME"),
    api_key: getEnv("CLOUDINARY_API_KEY"),
    api_secret: getEnv("CLOUDINARY_API_SECRET"),
    secure: true,
  });
}

/**
 * Generate the Cloudinary public_id for a receipt.
 * This is what gets stored in the DB as `evidenceKey`.
 * We use a folder path so receipts are grouped cleanly.
 */
export function evidenceKeyFor(
  businessId: string,
  paymentId: string,
  extension: string,
): string {
  // extension is included for readability; Cloudinary ignores it in public_id
  return `payment-evidence/${businessId}/${paymentId}.${extension}`;
}

/**
 * Upload a receipt to Cloudinary as an authenticated (private) asset.
 * Images are stored as `image` resource type; PDFs as `raw`.
 */
export async function saveEvidence(
  key: string,
  data: Uint8Array,
  contentType: EvidenceKind,
): Promise<void> {
  configure();

  const resourceType = contentType === "application/pdf" ? "raw" : "image";

  // Cloudinary upload requires a base64 data URI or a stream.
  const base64 = Buffer.from(data).toString("base64");
  const dataUri = `data:${contentType};base64,${base64}`;

  await cloudinary.uploader.upload(dataUri, {
    public_id: key,
    resource_type: resourceType,
    // `authenticated` means the asset is not publicly accessible.
    type: "authenticated",
    // Disable all automatic transformations — store the receipt as-is.
    overwrite: true,
    invalidate: true,
  });
}

/**
 * Download a receipt from Cloudinary and return the raw bytes.
 * Uses a signed URL (expires in 60 s) so the asset remains private.
 * The caller (evidence route) streams these bytes to the admin browser
 * with strict CSP headers — the browser never sees the Cloudinary URL.
 */
export async function readEvidence(key: string): Promise<Buffer> {
  configure();

  // Determine resource type from the key extension.
  const isPdf = key.endsWith(".pdf");
  const resourceType = isPdf ? "raw" : "image";

  // Generate a signed URL valid for 60 seconds.
  const signedUrl = cloudinary.url(key, {
    resource_type: resourceType,
    type: "authenticated",
    sign_url: true,
    expires_at: Math.floor(Date.now() / 1000) + 60,
    secure: true,
  });

  const response = await fetch(signedUrl);
  if (!response.ok) {
    throw appError.serverError(
      `Failed to retrieve receipt (HTTP ${response.status}).`,
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/** Best-effort cleanup — called when the DB insert fails after upload. */
export async function deleteEvidenceQuietly(key: string): Promise<void> {
  try {
    configure();
    const isPdf = key.endsWith(".pdf");
    const resourceType = isPdf ? "raw" : "image";
    await cloudinary.uploader.destroy(key, {
      resource_type: resourceType,
      type: "authenticated",
      invalidate: true,
    });
  } catch (err) {
    console.error("[evidence-storage] Cloudinary cleanup failed", key, err);
  }
}
