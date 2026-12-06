import "server-only";
import type { User } from "@prisma/client";
import type { CoupleView } from "./users";
import type { PremiumState } from "./premium";
import { dayKey } from "./premium";
import { miniAppLink } from "./env";

export const person = (u: User | null | undefined) => (u ? { id: u.id, name: u.name || "Партнёр", avatar: u.avatar } : null);

export function streakOf(c: CoupleView) {
  const d = c.streakDate?.toISOString().slice(0, 10);
  const today = dayKey();
  const yesterday = dayKey(new Date(Date.now() - 86400_000));
  return d === today || d === yesterday ? c.streakDays : 0;
}

export function coupleView(c: CoupleView) {
  return {
    id: c.id,
    inviteCode: c.inviteCode,
    inviteLink: miniAppLink(`inv_${c.inviteCode}`),
    partner: person(c.partner),
    pairedAt: c.pairedAt,
    streak: streakOf(c),
  };
}

export function premiumView(p: PremiumState, userId: string) {
  const s = p.subscription;
  return {
    active: p.active,
    source: p.source,
    until: p.until,
    trialUntil: p.trialUntil,
    packs: p.packs,
    subscription: s
      ? { status: s.status, paidUntil: s.paidUntil, priceStars: s.priceStars, canceledAt: s.canceledAt, payerName: s.payer.name, isPayer: s.payerUserId === userId }
      : null,
  };
}
