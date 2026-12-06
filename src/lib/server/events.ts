import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

export const FUNNEL = [
  "onboarding_done", "partner_joined", "first_result", "paywall_shown", "trial_started",
  "purchase", "renewal", "cancel", "reactivate", "refund",
] as const;
export type FunnelEvent = (typeof FUNNEL)[number];

export async function track(name: FunnelEvent | string, o: { userId?: string | null; coupleId?: string | null; props?: Prisma.InputJsonValue } = {}) {
  await db.event.create({ data: { name, userId: o.userId ?? null, coupleId: o.coupleId ?? null, props: o.props } }).catch((e) => console.error("[track]", e));
}
