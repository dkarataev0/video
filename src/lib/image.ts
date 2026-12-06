"use client";

/** Сжимает изображение на клиенте перед загрузкой */
export async function compressImage(file: Blob, max = 1280, quality = 0.85, type = "image/jpeg"): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(async () => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    URL.revokeObjectURL(url);
    return img;
  });
  const w = "naturalWidth" in bmp ? bmp.naturalWidth : bmp.width;
  const h = "naturalHeight" in bmp ? bmp.naturalHeight : bmp.height;
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), type, quality));
}

/** Квадратный аватар (центр-кроп) */
export async function squareAvatar(file: Blob, size = 320): Promise<string> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export async function dataUrlToBlob(dataUrl: string) {
  return (await fetch(dataUrl)).blob();
}

export async function uploadMedia(blob: Blob, purpose: "avatar" | "answer"): Promise<string> {
  const fd = new FormData();
  fd.append("file", blob, purpose === "avatar" ? "avatar.jpg" : "answer");
  fd.append("purpose", purpose);
  const r = await fetch("/api/media", { method: "POST", body: fd });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Не удалось загрузить");
  return j.id as string;
}
