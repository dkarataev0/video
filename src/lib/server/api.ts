import "server-only";
import { NextResponse } from "next/server";
import { db } from "./db";
import { getSessionUserId } from "./session";
import { createCoupleFor, getCouple } from "./users";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function apiAuth() {
  const id = await getSessionUserId();
  if (!id) return null;
  const user = await db.user.findUnique({ where: { id } });
  if (!user) return null;
  let couple = await getCouple(user.id);
  if (!couple) {
    await createCoupleFor(user.id);
    couple = await getCouple(user.id);
  }
  return { user, couple: couple! };
}
