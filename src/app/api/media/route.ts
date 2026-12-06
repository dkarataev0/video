import { db } from "@/lib/server/db";
import { apiAuth, fail, json } from "@/lib/server/api";

const MAX = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Загрузка фото/рисунка. purpose=avatar — аватар, иначе — ответ пары (виден только паре). */
export async function POST(req: Request) {
  const a = await apiAuth();
  if (!a) return fail("unauthorized", 401);
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("Файл не найден");
  if (!TYPES.includes(file.type)) return fail("Поддерживаются JPG, PNG и WebP");
  if (file.size > MAX) return fail("Файл больше 4 МБ");
  const purpose = form?.get("purpose") === "avatar" ? "avatar" : "answer";
  const media = await db.media.create({
    data: {
      ownerId: a.user.id,
      coupleId: purpose === "avatar" ? null : a.couple.id,
      mime: file.type,
      data: Buffer.from(await file.arrayBuffer()),
    },
    select: { id: true },
  });
  return json({ id: media.id });
}
