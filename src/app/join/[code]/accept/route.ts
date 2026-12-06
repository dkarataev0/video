import { NextResponse, type NextRequest } from "next/server";
import { setPendingInvite } from "@/lib/server/session";

/** Запоминаем приглашение и ведём в онбординг; после входа пара соберётся автоматически */
export async function GET(req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  await setPendingInvite(code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12));
  return NextResponse.redirect(new URL("/onboarding", req.url));
}
