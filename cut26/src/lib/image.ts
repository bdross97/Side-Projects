// Client-side resize before upload: long edge max 1600px, JPEG.

export const MAX_EDGE = 1600;

export function fitWithin(w: number, h: number, max = MAX_EDGE): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * scale), h: Math.round(h * scale) };
}

export async function resizeToJpeg(src: Blob | HTMLCanvasElement, max = MAX_EDGE, quality = 0.85): Promise<Blob> {
  const bitmap =
    src instanceof Blob ? await createImageBitmap(src, { imageOrientation: "from-image" }) : src;
  const { w, h } = fitWithin(bitmap.width, bitmap.height, max);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  if ("close" in bitmap) bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't encode photo"))), "image/jpeg", quality),
  );
}
