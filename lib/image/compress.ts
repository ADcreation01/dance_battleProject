// Pictures are shrunk in the browser before upload: payment screenshots (PAY-1: about 150 KB; the
// hard limit for the bucket is 300 KB), profile photos and banners (PRO-3).

/** Scales a size down to fit inside `max` on its longest side, never up. */
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

const toBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));

/**
 * Returns a JPEG of about `targetBytes` or less, no longer than `maxSide` on its longest side.
 * Throws if the file is not a readable image.
 */
export async function compressImage(
  file: File,
  targetBytes = 150 * 1024,
  maxSide = 1400,
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  let longest = maxSide;
  try {
    for (;;) {
      const { width, height } = fitWithin(bitmap.width, bitmap.height, longest);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
      for (const quality of [0.8, 0.65, 0.5, 0.4]) {
        const blob = await toBlob(canvas, quality);
        if (blob && blob.size <= targetBytes) return blob;
      }
      if (longest <= 600) {
        // Smallest size tried; return the lowest quality result rather than failing.
        const last = await toBlob(canvas, 0.4);
        if (last) return last;
        throw new Error("Could not read this image.");
      }
      longest = Math.round(longest * 0.75);
    }
  } finally {
    bitmap.close();
  }
}
