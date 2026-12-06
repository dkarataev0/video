import { NextResponse } from "next/server";
import { clearSession } from "@/lib/server/session";
import { SITE_URL } from "@/lib/server/env";

export async function POST() {
  await clearSession();
  return NextResponse.redirect(new URL("/", SITE_URL), 303);
}
