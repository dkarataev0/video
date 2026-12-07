import { test } from "node:test";
import assert from "node:assert/strict";
import { signInitData, validateInitData, initDataFromRequest } from "@/lib/server/tma";
import { env } from "@/lib/server/env";

const user = { id: 42, first_name: "Аня", username: "anya", language_code: "ru", allows_write_to_pm: true };
const make = (over: Record<string, string> = {}, token = env.botToken) => {
  const params = { auth_date: String(Math.floor(Date.now() / 1000)), query_id: "q1", user: JSON.stringify(user), start_param: "inv_ABC123", ...over };
  return new URLSearchParams({ ...params, hash: signInitData(params, token) }).toString();
};

test("валидная подпись принимается, поля разбираются", () => {
  const r = validateInitData(make());
  assert.ok(r);
  assert.equal(r.user.id, 42);
  assert.equal(r.user.first_name, "Аня");
  assert.equal(r.startParam, "inv_ABC123");
});

test("подменённые данные отклоняются", () => {
  const raw = make().replace("inv_ABC123", "inv_HACKED");
  assert.equal(validateInitData(raw), null);
});

test("подпись чужим токеном отклоняется", () => {
  assert.equal(validateInitData(make({}, "123:other-token")), null);
});

test("auth_date старше 24 часов отклоняется", () => {
  const old = String(Math.floor(Date.now() / 1000) - 25 * 3600);
  assert.equal(validateInitData(make({ auth_date: old })), null);
  const fresh = String(Math.floor(Date.now() / 1000) - 23 * 3600);
  assert.ok(validateInitData(make({ auth_date: fresh })));
});

test("без hash и с пустой строкой — null", () => {
  assert.equal(validateInitData(""), null);
  assert.equal(validateInitData(null), null);
  assert.equal(validateInitData(make().replace(/&?hash=[^&]+/, "")), null);
});

test("заголовок Authorization: tma <initData>", () => {
  const raw = make();
  assert.ok(initDataFromRequest(new Request("http://x", { headers: { Authorization: `tma ${raw}` } })));
  assert.equal(initDataFromRequest(new Request("http://x", { headers: { Authorization: `Bearer ${raw}` } })), null);
  assert.equal(initDataFromRequest(new Request("http://x")), null);
});
