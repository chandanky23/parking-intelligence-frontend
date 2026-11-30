"use client";

/**
 * Decode, rotate and downscale a photo on the device before upload.
 * 1600px long edge @ JPEG 0.82 ≈ 200–450 KB: fast on mobile data, plenty for sign text.
 */
export async function prepareImage(
  source: Blob,
  rotation = 0,
  maxEdge = 1600,
  quality = 0.82,
): Promise<{ dataUrl: string; preview: string }> {
  const bitmap = await createImageBitmap(source, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const quarter = ((rotation % 360) + 360) % 360;
  const swap = quarter === 90 || quarter === 270;

  const canvas = document.createElement("canvas");
  canvas.width = swap ? h : w;
  canvas.height = swap ? w : h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((quarter * Math.PI) / 180);
  ctx.drawImage(bitmap, -w / 2, -h / 2, w, h);
  bitmap.close();

  const dataUrl = canvas.toDataURL("image/jpeg", quality);

  // Small preview for the result page (kept in sessionStorage).
  const p = document.createElement("canvas");
  const ps = Math.min(1, 480 / Math.max(canvas.width, canvas.height));
  p.width = Math.round(canvas.width * ps);
  p.height = Math.round(canvas.height * ps);
  p.getContext("2d")!.drawImage(canvas, 0, 0, p.width, p.height);
  return { dataUrl, preview: p.toDataURL("image/jpeg", 0.7) };
}
