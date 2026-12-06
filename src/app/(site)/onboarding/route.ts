import { NextResponse } from "next/server";
import { miniAppLink } from "@/lib/server/env";

/** Старые ссылки на вход ведут в Mini App */
export function GET() {
  return NextResponse.redirect(miniAppLink());
}
