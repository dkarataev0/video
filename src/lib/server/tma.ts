import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

export type TgUser = {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
  allows_write_to_pm?: boolean;
  is_premium?: boolean;
};

export type InitData = { user: TgUser; authDate: number; startParam: string | null; raw: string };

const MAX_AGE_SEC = 24 * 60 * 60;

function secretKey(token: string) {
  return createHmac("sha256", "WebAppData").update(token).digest();
}

/** Подпись initData: HMAC-SHA256(data_check_string, HMAC-SHA256(bot_token, "WebAppData")) */
export function signInitData(params: Record<string, string>, token = env.botToken) {
  const dcs = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("\n");
  return createHmac("sha256", secretKey(token)).update(dcs).digest("hex");
}

/**
 * Проверка initData Mini App: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 * Возвращает null, если подпись неверна или auth_date старше 24 часов.
 */
export function validateInitData(raw: string | null | undefined, now = Date.now()): InitData | null {
  if (!raw || !env.botToken) return null;
  let sp: URLSearchParams;
  try {
    sp = new URLSearchParams(raw);
  } catch {
    return null;
  }
  const hash = sp.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;
  const params: Record<string, string> = {};
  for (const [k, v] of sp) if (k !== "hash") params[k] = v;

  const calc = signInitData(params);
  if (!timingSafeEqual(Buffer.from(calc, "hex"), Buffer.from(hash, "hex"))) return null;

  const authDate = Number(params.auth_date);
  if (!Number.isFinite(authDate) || now / 1000 - authDate > MAX_AGE_SEC) return null;

  let user: TgUser;
  try {
    user = JSON.parse(params.user || "");
  } catch {
    return null;
  }
  if (!user?.id) return null;
  return { user, authDate, startParam: params.start_param || null, raw };
}

export function initDataFromRequest(req: Request) {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^tma\s+(.+)$/i);
  return validateInitData(m?.[1]);
}
