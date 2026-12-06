import { NextResponse } from "next/server";
import { miniAppLink } from "@/lib/server/env";

/** Веб-ссылка-приглашение → https://t.me/<BOT>/<APP>?startapp=inv_<code> */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  return NextResponse.redirect(miniAppLink(`inv_${code.toUpperCase().replace(/[^A-Z0-9]/g, "")}`));
}
