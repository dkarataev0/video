/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-unused-expressions -- скрипт Node (CommonJS), мок Telegram API */
/**
 * E2E против `npm run dev`: подменяет window.Telegram.WebApp записывающим моком и проверяет,
 * что приложение вызывает нативное API (ready/expand, MainButton, BackButton, тема, haptics,
 * CloudStorage, popups, closing confirmation) и проходит сценарии бота: меню, приглашение, ссылка на игру, оплата.
 *   npm run dev & npm run test:e2e
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const S = (process.env.SHOTS_DIR || require('os').tmpdir()) + '/';
const results = [];
const check = (name, ok, extra = '') => { results.push([ok ? 'PASS' : 'FAIL', name, extra]); };

function mockScript({ initData, scheme }) {
  const calls = [];
  window.__calls = calls;
  const rec = (n) => (...a) => { calls.push([n, ...a.map((x) => (typeof x === 'function' ? 'fn' : x))]); };
  const handlers = {};
  const mkBtn = (name) => {
    const st = { visible: false, text: '', active: true, color: '', text_color: '', progress: false, cbs: [] };
    const b = {
      _st: st,
      setParams(p) { calls.push([name + '.setParams', p]); if ('text' in p) st.text = p.text; if ('is_visible' in p) st.visible = p.is_visible; if ('is_active' in p) st.active = p.is_active; if (p.color) st.color = p.color; if (p.text_color) st.text_color = p.text_color; return b; },
      onClick(cb) { st.cbs.push(cb); return b; },
      offClick(cb) { st.cbs = st.cbs.filter((c) => c !== cb); return b; },
      showProgress() { st.progress = true; calls.push([name + '.showProgress']); return b; },
      hideProgress() { st.progress = false; return b; },
      show() { st.visible = true; return b; }, hide() { st.visible = false; return b; },
      _click() { st.cbs.forEach((c) => c()); },
    };
    return b;
  };
  const back = { visible: false, cbs: [], show() { back.visible = true; calls.push(['BackButton.show']); }, hide() { back.visible = false; calls.push(['BackButton.hide']); }, onClick(cb) { back.cbs.push(cb); }, offClick(cb) { back.cbs = back.cbs.filter((c) => c !== cb); }, _click() { back.cbs.forEach((c) => c()); } };
  const store = {};
  const WebApp = {
    initData, initDataUnsafe: {}, version: '8.0', platform: 'ios', colorScheme: scheme, themeParams: {}, isExpanded: true, viewportStableHeight: 700,
    safeAreaInset: { top: 47, bottom: 34, left: 0, right: 0 }, contentSafeAreaInset: { top: 46, bottom: 0, left: 0, right: 0 },
    isVersionAtLeast: () => true,
    ready: rec('ready'), expand: rec('expand'), close: rec('close'), disableVerticalSwipes: rec('disableVerticalSwipes'),
    setHeaderColor: rec('setHeaderColor'), setBackgroundColor: rec('setBackgroundColor'), setBottomBarColor: rec('setBottomBarColor'),
    enableClosingConfirmation: rec('enableClosingConfirmation'), disableClosingConfirmation: rec('disableClosingConfirmation'),
    onEvent(e, cb) { (handlers[e] ||= []).push(cb); calls.push(['onEvent', e]); }, offEvent(e, cb) { handlers[e] = (handlers[e] || []).filter((c) => c !== cb); },
    _fire(e) { (handlers[e] || []).forEach((c) => c()); },
    openLink: rec('openLink'), openTelegramLink: rec('openTelegramLink'),
    openInvoice(url, cb) { calls.push(['openInvoice', url]); setTimeout(() => cb('paid'), 50); },
    shareMessage(id, cb) { calls.push(['shareMessage', id]); cb && cb(true); },
    requestWriteAccess(cb) { calls.push(['requestWriteAccess']); cb && cb(true); },
    showPopup(p, cb) { calls.push(['showPopup', p.title, p.buttons && p.buttons.map((b) => b.id || b.type)]); const ok = (p.buttons || []).find((b) => b.id === 'accept' || b.id === 'pay' || b.type === 'destructive' || b.type === 'ok'); setTimeout(() => cb(ok ? ok.id || ok.type : 'cancel'), 30); },
    showConfirm(m, cb) { calls.push(['showConfirm', m]); setTimeout(() => cb(true), 30); },
    showAlert(m, cb) { calls.push(['showAlert', m]); setTimeout(() => cb && cb(), 30); },
    MainButton: mkBtn('MainButton'), SecondaryButton: mkBtn('SecondaryButton'), BackButton: back,
    HapticFeedback: { impactOccurred: rec('haptic.impact'), notificationOccurred: rec('haptic.notification'), selectionChanged: rec('haptic.selection') },
    CloudStorage: {
      setItem(k, v, cb) { store[k] = v; calls.push(['Cloud.set', k]); cb && cb(null, true); },
      getItem(k, cb) { cb(null, store[k] || ''); },
      removeItem(k, cb) { delete store[k]; cb && cb(null, true); },
    },
  };
  window.Telegram = { WebApp };
  Object.defineProperty(window.Telegram, 'WebApp', { value: WebApp, writable: false });
}

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const open = async (uid, name, start, scheme = 'light', write = '1') => {
    const q = new URLSearchParams({ uid: String(uid), name, write, ...(start && { start }) });
    const initData = (await (await fetch(`${BASE}/api/dev/init-data?${q}`)).json()).initData;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
    await ctx.route('https://telegram.org/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
    await ctx.addInitScript(mockScript, { initData, scheme });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    return p;
  };
  const calls = (p) => p.evaluate(() => window.__calls);
  const has = async (p, n, pred = () => true) => (await calls(p)).some((c) => c[0] === n && pred(c));
  const mainSt = (p) => p.evaluate(() => { const s = Telegram.WebApp.MainButton._st; return { visible: s.visible, text: s.text, active: s.active, color: s.color, text_color: s.text_color }; });
  const secSt = (p) => p.evaluate(() => { const s = Telegram.WebApp.SecondaryButton._st; return { visible: s.visible, text: s.text }; });
  const clickMain = (p) => p.evaluate(() => Telegram.WebApp.MainButton._click());
  const clickSec = (p) => p.evaluate(() => Telegram.WebApp.SecondaryButton._click());

  const uid = 10000 + (Date.now() % 10000000) * 2;
  // ---- A: launched from the bot menu ----
  const a = await open(uid, 'Аня', '', 'light', '0');
  await a.goto(BASE + '/app');
  await a.waitForURL('**/app/onboarding', { timeout: 30000 }).catch(async () => { await a.screenshot({ path: S + 'dbg.png' }); console.log(await a.evaluate(() => document.body.innerText.slice(0, 300))); throw new Error('no onboarding'); });
  await a.waitForTimeout(700);
  check('ready()', await has(a, 'ready'));
  check('expand()', await has(a, 'expand'));
  check('disableVerticalSwipes()', await has(a, 'disableVerticalSwipes'));
  check('setHeaderColor #FFFFFF', await has(a, 'setHeaderColor', (c) => /^#fff(fff)?$/i.test(c[1])));
  check('setBackgroundColor', await has(a, 'setBackgroundColor'));
  check('themeChanged subscribed', await has(a, 'onEvent', (c) => c[1] === 'themeChanged'));
  check('no HTML fallback buttons in Telegram', (await a.locator('[data-main-button]').count()) === 0);
  let m = await mainSt(a);
  check('MainButton «Продолжить», #D63D86, white', m.visible && m.text === 'Продолжить' && m.color.toUpperCase() === '#D63D86' && m.text_color.toUpperCase() === '#FFFFFF', JSON.stringify(m));
  await a.locator('input').first().fill('');
  await a.waitForTimeout(200);
  m = await mainSt(a);
  check('MainButton disabled via setParams when name empty', m.active === false, JSON.stringify(m));
  await a.locator('input').first().fill('Аня');
  await a.waitForTimeout(200);
  await clickMain(a); await a.waitForTimeout(500);
  check('CloudStorage saves onboarding progress', await has(a, 'Cloud.set', (c) => c[1] === 'onboarding'));
  check('BackButton shown off-home', await a.evaluate(() => Telegram.WebApp.BackButton.visible));
  const step = async (p, k) => { await p.waitForSelector(`text=${k}/5`, { timeout: 10000 }); await p.waitForTimeout(250); };
  await step(a, 2); await clickMain(a); await step(a, 3); await clickMain(a); await step(a, 4);
  await a.screenshot({ path: S + 'n0-topics.png' });
  await a.locator('[role=checkbox]').first().click();
  await clickMain(a); await a.waitForTimeout(500);
  const s2 = await secSt(a);
  check('SecondaryButton «Приглашу позже»', s2.visible && s2.text === 'Приглашу позже', JSON.stringify(s2));
  await clickMain(a); await a.waitForTimeout(400);
  check('«Пригласить» → openTelegramLink t.me/share/url', await has(a, 'openTelegramLink', (c) => String(c[1]).startsWith('https://t.me/share/url?url=')));
  await clickSec(a);
  await a.waitForURL((u) => u.pathname === '/app', { timeout: 15000 });
  await a.waitForTimeout(800);
  check('requestWriteAccess before notifications', await has(a, 'requestWriteAccess'));
  check('BackButton hidden on home', !(await a.evaluate(() => Telegram.WebApp.BackButton.visible)));
  check('MainButton hidden on home', !(await mainSt(a)).visible);

  // theme switch
  await a.evaluate(() => { Telegram.WebApp.colorScheme = 'dark'; Telegram.WebApp._fire('themeChanged'); });
  await a.waitForTimeout(300);
  check('themeChanged → data-theme=dark', (await a.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  check('themeChanged → setBackgroundColor #1C1A20', await has(a, 'setBackgroundColor', (c) => String(c[1]).toUpperCase() === '#1C1A20'));
  await a.screenshot({ path: S + 'n1-home-dark-native.png' });
  await a.evaluate(() => { Telegram.WebApp.colorScheme = 'light'; Telegram.WebApp._fire('themeChanged'); });

  const code = await a.evaluate(async () => (await (await fetch('/api/bootstrap', { headers: { Authorization: 'tma ' + Telegram.WebApp.initData } })).json()).couple.inviteCode);

  // ---- B: launched from invite link (start_param in signed initData) ----
  const b = await open(uid + 1, 'Макс', `inv_${code}`);
  await b.goto(BASE + '/app');
  await b.waitForURL('**/app/join**', { timeout: 30000 });
  await b.waitForTimeout(800);
  m = await mainSt(b);
  check('invite → «Принять» MainButton', m.visible && m.text === 'Принять', JSON.stringify(m));
  check('invite screen text', (await b.locator('h1').first().textContent()).includes('Аня приглашает тебя играть вдвоём'));
  await clickMain(b);
  await b.waitForURL('**/app/onboarding', { timeout: 15000 });
  check('join → haptic success', await has(b, 'haptic.notification', (c) => c[1] === 'success'));
  await step(b, 1); await clickMain(b); await step(b, 2); await clickMain(b); await step(b, 3); await clickMain(b); await step(b, 4);
  await b.locator('[role=checkbox]').first().click(); await clickMain(b); await step(b, 5);
  check('B last step «Начать играть»', (await mainSt(b)).text === 'Начать играть');
  await clickMain(b); await b.waitForURL((u) => u.pathname === '/app', { timeout: 15000 });

  // ---- A plays via game link start param ----
  const gameId = await a.evaluate(async () => (await (await fetch('/api/games/this-or-that-home', { headers: { Authorization: 'tma ' + Telegram.WebApp.initData } })).json()).game.id);
  const a2 = await open(uid, 'Аня', `game_${gameId}`);
  await a2.goto(BASE + '/app');
  await a2.waitForURL('**/app/game/this-or-that-home', { timeout: 30000 });
  check('start_param game_<id> opens the game', true);
  await a2.waitForSelector('[role=radiogroup]');
  check('closing confirmation while answering', await has(a2, 'enableClosingConfirmation'));
  await a2.locator('[role=radio]').first().click(); await a2.waitForSelector('text=2/8', { timeout: 10000 }); await a2.waitForTimeout(300);
  check('option select → impactOccurred(light)', await has(a2, 'haptic.impact', (c) => c[1] === 'light'));
  // BackButton goes to previous question
  await a2.evaluate(() => Telegram.WebApp.BackButton._click()); await a2.waitForTimeout(500);
  check('BackButton → previous question', (await a2.locator('text=1/8').count()) > 0);
  for (let i = 0; i < 12; i++) { const o = a2.locator('[role=radiogroup] [role=radio]').first(); if (!(await o.count())) break; await o.click(); await a2.waitForTimeout(450); }
  await a2.waitForTimeout(800);
  check('closing confirmation off after finishing', await has(a2, 'disableClosingConfirmation'));
  check('waiting screen «Напомнить партнёру»', (await mainSt(a2)).text === 'Напомнить партнёру');
  await clickMain(a2); await a2.waitForTimeout(800);
  // B answers through API to finish quickly
  await b.evaluate(async () => {
    const h = { Authorization: 'tma ' + Telegram.WebApp.initData, 'Content-Type': 'application/json' };
    const g = await (await fetch('/api/games/this-or-that-home', { headers: h })).json();
    for (const q of g.questions) await fetch('/api/answers', { method: 'POST', headers: h, body: JSON.stringify({ gameId: g.game.id, questionId: q.id, value: { kind: 'option', value: q.options[1] } }) });
  });
  await a2.waitForURL('**/results', { timeout: 20000 }).catch(() => {});
  await a2.waitForTimeout(1500);
  check('partner finished → A lands on results live', a2.url().endsWith('/results'), a2.url());
  await a2.screenshot({ path: S + 'n2-results-native.png' });

  // ---- Premium purchase natively (dev invoice → popups) ----
  await a2.goto(BASE + '/app/premium'); await a2.waitForTimeout(1200);
  m = await mainSt(a2);
  check('premium MainButton «Оформить за N ⭐»', /^Оформить за \d+ ⭐$/.test(m.text), m.text);
  check('premium SecondaryButton «Попросить партнёра»', (await secSt(a2)).text === 'Попросить партнёра');
  await clickSec(a2); await a2.waitForTimeout(800);
  check('ask partner → showAlert', await has(a2, 'showAlert'));
  await clickMain(a2); await a2.waitForTimeout(2500);
  check('terms consent popup before purchase', await has(a2, 'showPopup', (c) => c[1] === 'Перед оплатой'));
  check('terms acceptance stored in CloudStorage', await has(a2, 'Cloud.set', (c) => c[1] === 'terms_ok_v1'));
  check('purchase completes → «К играм»', (await mainSt(a2)).text === 'К играм', (await mainSt(a2)).text);

  // ---- Subscription management with native confirm ----
  await a2.goto(BASE + '/app/profile/subscription'); await a2.waitForTimeout(1200);
  await a2.locator('text=Отключить автопродление').click(); await a2.waitForTimeout(1200);
  check('cancel uses showConfirm', await has(a2, 'showConfirm'));
  check('after cancel → «Включить снова»', (await mainSt(a2)).text === 'Включить снова');
  await clickMain(a2); await a2.waitForTimeout(1200);
  check('reactivated → MainButton hidden', !(await mainSt(a2)).visible);

  // ---- profile links ----
  await a2.goto(BASE + '/app/profile'); await a2.waitForTimeout(1000);
  await a2.locator('text=Поддержка').click();
  await a2.locator('text=Политика конфиденциальности').click();
  check('support → openTelegramLink', await has(a2, 'openTelegramLink', (c) => String(c[1]).startsWith('https://t.me/') && !String(c[1]).includes('share')));
  check('policy → openLink', await has(a2, 'openLink', (c) => String(c[1]).includes('/legal/privacy')));

  // ---- draw canvas: touch move must not scroll ----
  await a2.goto(BASE + '/app/game/draw-us'); await a2.waitForTimeout(1200);
  const prevented = await a2.evaluate(() => {
    const c = document.querySelector('canvas'); const t = new Touch({ identifier: 1, target: c, clientX: 50, clientY: 50 });
    const e = new TouchEvent('touchmove', { touches: [t], cancelable: true, bubbles: true }); c.dispatchEvent(e); return e.defaultPrevented;
  });
  check('canvas touchmove preventDefault (no scroll / swipe-close)', prevented);

  console.log(results.map((r) => r.join('  ')).join('\n'));
  console.log(`\n${results.filter((r) => r[0] === 'PASS').length}/${results.length} passed`);
  console.log('ERRORS:', errors.length ? JSON.stringify(errors.slice(0, 10)) : 'none');
  await browser.close();
  if (errors.length || results.some((r) => r[0] === 'FAIL')) process.exit(1);
})().catch((e) => { console.log(results.map((r) => r.join('  ')).join('\n')); console.error('FAIL', e); process.exit(1); });
