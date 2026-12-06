import { NextResponse, type NextRequest } from "next/server";
import { getSessionUserId } from "@/lib/server/session";

export async function GET(req: NextRequest) {
  const uid = await getSessionUserId();
  return NextResponse.redirect(new URL(uid ? "/app" : "/onboarding?step=login", req.url));
}
