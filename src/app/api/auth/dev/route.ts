import { NextResponse, type NextRequest } from "next/server";
import { env, safeReturnTo, SITE_URL } from "@/lib/server/env";
import { signIn } from "@/lib/server/users";

/** Тестовый вход без провайдеров — только при ALLOW_DEV_LOGIN=true. Каждый вход = новый пользователь. */
export async function POST(req: NextRequest) {
  if (!env.allowDevLogin) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const form = await req.formData().catch(() => null);
  const returnTo = safeReturnTo(form?.get("returnTo")?.toString(), "/onboarding");
  await signIn({ provider: "dev", name: "" });
  return NextResponse.redirect(new URL(returnTo, SITE_URL), 303);
}
