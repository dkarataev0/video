import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";

const MAX = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Загрузка фото/рисунка. purpose=avatar — аватар, иначе — ответ пары (виден только паре). */
export const POST = withAuth(async (req, { user, couple }) => {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail("Файл не найден");
  if (!TYPES.includes(file.type)) return fail("Поддерживаются JPG, PNG и WebP");
  if (file.size > MAX) return fail("Файл больше 4 МБ");
  const purpose = form?.get("purpose") === "avatar" ? "avatar" : "answer";
  const media = await db.media.create({
    data: { ownerId: user.id, coupleId: purpose === "avatar" ? null : couple.id, mime: file.type, data: Buffer.from(await file.arrayBuffer()) },
    select: { id: true },
  });
  return json({ id: media.id });
});
