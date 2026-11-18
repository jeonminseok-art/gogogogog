// DAY ZERO 3.0 UI — 실제 게임(file://) 브라우저 종단 테스트.
// 사용법: node ui3/tests/ui3_e2e.js [통합 HTML 경로] [원본 2.0.1 경로]
// 결과: ui3/tests/results/ui3_e2e_results.json, 스크린샷: ui3/screenshots/ui3/
// 상태 주입(page.evaluate)은 "정전·고장·충전량" 같은 시나리오 조건을 만들 때만 쓰며, 각 테스트에 명시한다.
// 모든 플레이 행동은 화면의 버튼을 눌러 엔진 runAction()으로 실행한다.
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const FILE = path.resolve(process.argv[2] || path.join(ROOT, 'DAY_ZERO_3_0_UI_INTEGRATED.html'));
const ORIGINAL = path.resolve(process.argv[3] || path.join(ROOT, 'source', 'DAY_ZERO_2_0_1_UI_ROADSIDE_PATCH.html'));
const SHOTS = path.join(ROOT, 'screenshots', 'ui3');
const RESULTS = path.join(__dirname, 'results');
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(RESULTS, { recursive: true });
const PC = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const results = [];
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;

function check(test, name, ok, detail = '') {
  results.push({ test, name, status: ok ? 'PASS' : 'FAIL', detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
  console.log((ok ? '  PASS ' : '  FAIL ') + test + ' · ' + name + (detail && !ok ? ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''));
  return ok;
}
async function boot(browser, viewport = PC, url = FILE) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto('file://' + url);
  return { context, page, errors };
}
async function openDetails(page, key) {
  await page.evaluate(k => { const d = document.querySelector('details[data-remember="' + k + '"]'); if (d && !d.open) { d.open = true; } }, key);
}
async function startGame(page, { job = 'office', mode = 'walk', traits = [], assets = [], name = '테스터', outbreakDay = 9 } = {}) {
  await page.click('[data-action="new"]');
  if (job !== 'office') await page.click('[data-select-job="' + job + '"]');
  if (mode !== 'walk') await page.click('[data-select-vehicle="' + mode + '"]');
  for (const t of traits) {
    const weak = await page.evaluate(id => CREATOR.traits[id].cost < 0, t);
    await openDetails(page, weak ? 'negative' : 'positive');
    await page.click('[data-toggle-trait="' + t + '"]');
  }
  for (const a of assets) { await openDetails(page, 'assets'); await page.click('[data-toggle-asset="' + a + '"]'); }
  await page.fill('#u3-name', name);
  await page.click('[data-action="start"]');
  await page.waitForSelector('#u3-scene-title');
  if (outbreakDay != null) await page.evaluate(d => { st.world.outbreakAt = absAt(d, 12, 0); save(); }, outbreakDay); // 일상 테스트를 사태 발생과 분리
}
async function findChoice(page, text, within = '#dz-main') {
  return page.evaluateHandle(({ text, within }) => {
    const root = document.querySelector(within) || document;
    return [...root.querySelectorAll('.u3-choice')].find(b => (b.querySelector('.u3-choice-label')?.textContent || '').includes(text)) || null;
  }, { text, within });
}
async function choiceInfo(page, text, within = '#dz-main') {
  const h = await findChoice(page, text, within);
  const el = h.asElement();
  if (!el) return { exists: false };
  return el.evaluate(b => ({ exists: true, disabled: b.getAttribute('aria-disabled') === 'true', reason: b.querySelector('.u3-choice-reason')?.textContent || '',
    cost: b.querySelector('.u3-choice-cost')?.textContent || '', sub: b.querySelector('.u3-choice-sub')?.textContent || '', reqs: [...b.querySelectorAll('.u3-req')].map(r => r.className + '|' + r.textContent) }));
}
async function clickChoice(page, text, within = '#dz-main') {
  const h = await findChoice(page, text, within);
  const el = h.asElement();
  if (!el) throw new Error('선택지를 찾을 수 없음: ' + text + ' / 현재: ' + (await page.evaluate(w => [...document.querySelectorAll(w + ' .u3-choice-label')].map(x => x.textContent).join(' | '), within)));
  await el.evaluate(b => { const d = b.closest('details'); if (d && !d.open) d.open = true; });
  if ((await el.getAttribute('aria-disabled')) === 'true') throw new Error('비활성 선택지: ' + text + ' — ' + (await el.textContent()));
  await el.click();
}
const S = (page, fn, arg) => page.evaluate(fn, arg);
const sceneTitle = page => page.textContent('#u3-scene-title').catch(() => '');
const sceneText = page => page.textContent('.u3-scene-text').catch(() => '');
async function resolveRoadEvents(page, limit = 6) {
  // 예상하지 못한 도로 사건(검문·정체 등)이 생기면 진행 가능한 첫 대응을 고른다.
  for (let i = 0; i < limit; i++) {
    const ev = await S(page, () => st.events.travelEvent?.kind || (st.events.encounter ? 'encounter' : st.events.crisis ? 'crisis' : st.events.current ? 'event' : null));
    if (!ev) return;
    const labels = await page.evaluate(() => [...document.querySelectorAll('#dz-main [data-choice-list] > .u3-choice:not([aria-disabled="true"]) .u3-choice-label')].map(x => x.textContent));
    const pick = labels.find(l => /지나간다|계속|검문을 받는다|기다린다|물러난다|숨어서|피신|살핀다/.test(l)) || labels[0];
    if (!pick) return;
    await clickChoice(page, pick);
  }
}

/* ---------- T01 ---------- */
async function t01(browser) {
  const T = 'T01 부팅·제목';
  const context0 = await browser.newContext({ viewport: PC });
  const requests = [];
  context0.on('request', r => requests.push(r.url()));
  const p0 = await context0.newPage();
  await p0.goto('file://' + FILE);
  await startGame(p0);
  await clickChoice(p0, '사무동');
  for (const tab of ['inventory', 'character', 'map', 'log']) await p0.click('#dz-rail [data-tab="' + tab + '"]');
  const external = requests.filter(u => !u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:'));
  check(T, '외부 네트워크 요청 0건 (부팅·새 게임·이동·전 탭)', external.length === 0, external.slice(0, 5));
  await context0.close();
  const { context, page, errors } = await boot(browser);
  check(T, 'file://로 열림, 제목 표시', (await page.textContent('h1')).includes('DAY ZERO'));
  check(T, '새 게임 버튼', await page.isVisible('[data-action="new"]'));
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_01_title.png') });
  check(T, '콘솔·페이지 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T02 캐릭터 생성 ---------- */
async function t02(browser) {
  const T = 'T02 캐릭터 생성(12P)';
  const { context, page, errors } = await boot(browser);
  await page.click('[data-action="new"]');
  const pts = async () => Number((await page.getAttribute('[data-points]', 'data-points')));
  check(T, '기본 사무직(1)+도보(0) → 11P', await pts() === 11, await pts());
  await page.click('[data-select-vehicle="ev"]');
  check(T, '전기차(3) 선택 → 8P', await pts() === 8, await pts());
  await openDetails(page, 'positive');
  await page.click('[data-toggle-trait="tough"]');
  check(T, '강인한 체력(3) → 5P', await pts() === 5, await pts());
  await openDetails(page, 'negative');
  const frail = await page.getAttribute('[data-toggle-trait="frail"]', 'aria-disabled');
  const frailWhy = await page.textContent('[data-toggle-trait="frail"] small');
  check(T, '충돌 특성(허약 체질) 선택 불가 + 사유', frail === 'true' && /충돌/.test(frailWhy), frailWhy);
  const nl = await page.getAttribute('[data-toggle-trait="no_license"]', 'aria-disabled');
  check(T, '무면허 + 전기차 조합 차단', nl === 'true', await page.textContent('[data-toggle-trait="no_license"] small'));
  for (const t of ['myopia', 'insomnia', 'big_eater', 'smoker']) await page.click('[data-toggle-trait="' + t + '"]');
  const check12 = await S(page, () => creatorCheck({ job: 'office', mode: 'ev', traits: ['tough', 'myopia', 'insomnia', 'big_eater', 'smoker'], assets: [] }));
  check(T, '약점 4P 선택 시 환급 최대 3P → 8P', await pts() === 8 && check12.refund === 3 && check12.remaining === 8, { ui: await pts(), engine: check12 });
  await page.click('[data-toggle-trait="smoker"]');
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_02_creator.png'), fullPage: true });
  await page.click('[data-action="start"]');
  await page.waitForSelector('#u3-scene-title');
  const c = await S(page, () => ({ ch: st.character, car: { owned: st.vehicles.car.owned, kind: st.vehicles.car.kind, kwh: st.vehicles.car.chargeKwh }, maxHp: st.player.maxHp }));
  check(T, '선택한 삶으로 시작 (전기차 42 kWh, 강인한 체력 115)', c.ch.mode === 'ev' && c.car.kind === 'ev' && c.car.kwh === 42 && c.maxHp === 115 && c.ch.traits.includes('tough'), c);
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T03~T06 일상: 출근 장면 교체 · 근무 급여 · 쇼핑 · 원격 보관 ---------- */
async function t03(browser) {
  const T = 'T03 출근 후 장면 교체';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  const t0 = await sceneTitle(page), x0 = await sceneText(page);
  check(T, '시작 장면: 집·월요일 아침 알람 문구', t0.includes('월요일 아침') && x0.includes('알람이 울렸다'), t0 + ' / ' + x0);
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_03_story_home.png') });
  const before = await S(page, () => now());
  await clickChoice(page, '사무동');
  const after = await S(page, () => ({ b: st.player.loc.b, m: now(), hhmm: hhmm() }));
  const t1 = await sceneTitle(page), x1 = await sceneText(page);
  check(T, '실제 위치가 사무동으로 바뀜', after.b === 'OFFICE', after);
  check(T, '장면 제목이 사무동으로 교체', t1.includes('사무동'), t1);
  check(T, '집 알람 문구가 사무동 장면에 남지 않음', !x1.includes('알람이 울렸다'), x1);
  const clock = await page.textContent('#u3-clock');
  const delta = await page.textContent('.u3-clock-delta');
  check(T, '상단 시계가 엔진 시각과 같음', clock.trim() === after.hhmm, clock + ' vs ' + after.hhmm);
  check(T, '시간 변화 강조 (직전 행동 +경과)', delta.includes('+') && after.m > before && (await page.getAttribute('#u3-clock', 'class')).includes('is-changed'), delta);
  const hud = await page.textContent('#dz-hud');
  check(T, 'HUD 상황 카드가 장소에 맞게 바뀜 (근무 시간 표시)', hud.includes('근무 시간') && !hud.includes('식수 저장'), hud.slice(0, 200));
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_04_story_office.png') });
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  return { context, page, errors };
}
async function t04(browser) {
  const T = 'T04 근무·급여';
  const { context, page, errors } = await t03(browser);
  const b0 = await S(page, () => ({ bank: st.player.bank, cash: st.player.cash, m: now(), min: minOfDay() }));
  await clickChoice(page, '근무를 시작');
  let guard = 0;
  while (guard++ < 4 && (await S(page, () => !!st.events.current || !!st.events.crisis))) {
    const labels = await page.evaluate(() => [...document.querySelectorAll('#dz-main [data-choice-list] > .u3-choice:not([aria-disabled="true"]) .u3-choice-label')].map(x => x.textContent));
    await clickChoice(page, labels[labels.length - 1]);
    if (await S(page, () => st.work.paid[dayOf()] == null)) await clickChoice(page, '근무를 시작');
  }
  const r = await S(page, () => ({ bank: st.player.bank, paid: st.work.paid[0], minutes: st.work.minutes[0], hhmm: hhmm(), cash: st.player.cash }));
  const expected = Math.round(130000 * Math.min(1, r.minutes / 540) / 100) * 100;
  check(T, '18:00 퇴근', r.hhmm === '18:00', r.hhmm);
  check(T, '급여 = 근무 분 비례 (엔진 공식)', r.paid === expected && r.bank - b0.bank === r.paid && r.cash === b0.cash, { ...r, expected, bank0: b0.bank });
  const hud = await page.textContent('#dz-hud');
  const res = await page.textContent('.u3-result').catch(() => '');
  check(T, '결과 카드에 급여·통장 변화 표시', res.includes('급여') && res.includes('통장 +'), res.slice(0, 200));
  check(T, 'HUD 통장 금액 갱신', hud.includes(r.bank.toLocaleString('ko-KR') + '원'), hud.slice(-160));
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_05_after_work.png') });
  return { context, page, errors };
}
async function t05(browser) {
  const T = 'T05 쇼핑·재고·시간';
  const { context, page, errors } = await t04(browser);
  await clickChoice(page, '편의점');
  check(T, '편의점 도착', (await S(page, () => st.player.loc.b)) === 'CONV');
  await clickChoice(page, '상점에서 물건을 고른다');
  await page.waitForSelector('#dz-sheet[open]');
  const pick = await S(page, () => {
    const bid = st.player.loc.b, stock = st.buildings[bid].stock;
    const id = ['water05', 'bar', 'can', 'ramen'].find(i => stock[i] > 0 && priceOf(bid, i) <= st.player.cash + st.player.bank);
    return { id, name: ITEMS[id].name, price: priceOf(bid, id), stock: stock[id], cash: st.player.cash, bank: st.player.bank, m: now(), inv: st.player.inv[id] || 0 };
  });
  await clickChoice(page, pick.name + ' 구매', '#dz-sheet');
  const after = await S(page, id => ({ stock: st.buildings.CONV.stock[id], cash: st.player.cash, bank: st.player.bank, m: now(), inv: st.player.inv[id] || 0 }), pick.id);
  check(T, '돈이 정확히 가격만큼 줄어듦', (pick.cash + pick.bank) - (after.cash + after.bank) === pick.price, { pick, after });
  check(T, '재고 1 감소 · 소지품 1 증가', after.stock === pick.stock - 1 && after.inv === pick.inv + 1, { pick, after });
  check(T, '구매 시간 6분 경과', after.m - pick.m === 6, after.m - pick.m);
  const stockText = await page.evaluate(name => [...document.querySelectorAll('#dz-sheet .u3-choice')].find(b => b.textContent.includes(name + ' 구매'))?.textContent || '', pick.name);
  check(T, '상점 시트의 재고 표시가 즉시 갱신', stockText.includes('재고 ' + after.stock + '개'), stockText);
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_06_market.png') });
  // 마지막 재고까지 산 뒤 다시 살 수 없어야 한다
  const last = await S(page, () => {
    const stock = st.buildings.CONV.stock;
    const id = Object.keys(stock).filter(i => ITEMS[i] && stock[i] > 0).sort((a, b) => stock[a] - stock[b] || priceOf('CONV', a) - priceOf('CONV', b))[0];
    return { id, name: ITEMS[id].name, stock: stock[id] };
  });
  for (let i = 0; i < last.stock; i++) await clickChoice(page, last.name + ' 구매', '#dz-sheet');
  const sold = await choiceInfo(page, last.name + ' 구매', '#dz-sheet');
  const engineReason = await S(page, id => actionReason('buy', { item: id, at: 'CONV' }), last.id);
  check(T, '마지막 재고(' + last.name + ' ' + last.stock + '개)를 산 뒤 재구매 불가 + 사유', sold.exists && sold.disabled && /품절|재고/.test(sold.reason) && !!engineReason && (await S(page, id => st.buildings.CONV.stock[id], last.id)) === 0, { sold, engineReason });
  await page.keyboard.press('Escape');
  check(T, 'Esc로 시트 닫힘', !(await page.isVisible('#dz-sheet[open]')));
  return { context, page, errors };
}
async function t06(browser) {
  const T = 'T06 다른 장소 보관함 원격 사용 불가';
  const { context, page, errors } = await t05(browser);
  await page.click('#dz-rail [data-tab="inventory"]');
  await page.click('[data-action="sub"][data-value="inventory:home"]');
  const ro = await page.evaluate(() => ({ buttons: document.querySelectorAll('#dz-main button.u3-item').length, rows: document.querySelectorAll('#dz-main .u3-item.is-readonly').length, note: document.querySelector('#dz-main .u3-note')?.textContent || '' }));
  check(T, '자택 보관함은 읽기 전용 목록 (조작 버튼 없음)', ro.buttons === 0 && ro.rows > 0 && ro.note.includes('직접 가야'), ro);
  const reason = await S(page, () => actionReason('transfer', { from: 'base', to: 'inv', item: 'can' }));
  const eat = await S(page, () => { const hasFood = FOOD_IDS.some(id => st.player.inv[id] > 0); return { hasFood, homeCan: st.bases.HOME.storage.can || 0, nearbyCan: nearby('can') - (st.player.inv.can || 0) }; });
  check(T, '엔진도 원격 보관함 이동을 거부', !!reason && eat.nearbyCan === 0, { reason, eat });
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_07_inventory_remote.png'), fullPage: true });
  check(T, '일상 흐름 전체 콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T07 도시 간 도로: 고장 → 도보 → 복귀 → 수리 → 재탑승 ---------- */
async function t07(browser) {
  const T = 'T07 도로 고장·도보·복귀·수리·재탑승';
  const { context, page, errors } = await boot(browser);
  await startGame(page, { mode: 'ice', assets: ['tools'] });
  // 자택 보관함의 공구함을 화면에서 차량 트렁크로 옮긴다 (실제 transfer 행동)
  await page.click('#dz-rail [data-tab="inventory"]');
  await page.click('[data-action="sub"][data-value="inventory:home"]');
  await page.click('#dz-main button.u3-item[data-item="toolkit"]');
  await clickChoice(page, '차량 트렁크', '#dz-sheet');
  await page.keyboard.press('Escape');
  check(T, '공구함을 트렁크로 옮김', (await S(page, () => st.vehicles.car.inv.toolkit)) === 1);
  // 지도 → 백산로 출발 계획 → 자동차로 출발
  await page.click('#dz-rail [data-tab="map"]');
  await page.click('[data-action="plan-route"][data-value="R4"]');
  check(T, '이야기 화면에 출발 계획 장면', (await sceneTitle(page)).includes('출발'));
  await clickChoice(page, '자동차로 출발한다');
  await resolveRoadEvents(page);
  let trip = await S(page, () => st.player.travel && { rid: st.player.travel.rid, km: st.player.travel.km, mode: st.player.travel.mode });
  check(T, '도시 간 도로에 진입 (차량)', !!trip && trip.mode === 'car', trip);
  await clickChoice(page, '다음 지점까지 이동한다');
  await resolveRoadEvents(page);
  // 엔진의 고장 사건 생성 함수로 고장을 발생시킨다 (무작위 고장과 같은 경로)
  await S(page, () => { startTravelEvent('breakdown', {}); HOOK.render(); });
  check(T, '고장 장면과 대응 선택지', (await sceneTitle(page)).includes('차량 고장') && (await choiceInfo(page, '차를 두고 걷는다')).exists && (await choiceInfo(page, '응급 수리')).exists);
  check(T, 'HUD 차량 상태에 고장 표시', (await page.textContent('#dz-hud')).includes('고장'));
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_08_road_breakdown.png') });
  await clickChoice(page, '차를 두고 걷는다');
  const parked = await S(page, () => ({ at: st.vehicles.car.at, mode: st.player.travel.mode, km: st.player.travel.km }));
  check(T, '차량을 길가에 세워 두고 도보 전환', parked.mode === 'walk' && parked.at.rid === 'R4' && parked.at.parked, parked);
  await clickChoice(page, '다음 지점까지 이동한다');
  await resolveRoadEvents(page);
  const away = await S(page, () => ({ km: st.player.travel.km, reach: carReachable201() }));
  check(T, '걸어서 차량에서 멀어짐 (트렁크 접근 불가)', away.km !== parked.km && !away.reach, away);
  const tr = await choiceInfo(page, '차량에 다시 탄다');
  check(T, '멀리서는 재탑승 선택지가 없음', !tr.exists, tr);
  const farRepair = await S(page, () => actionReason('repairCar', {}));
  check(T, '차가 멀면 수리 불가 (엔진 사유) · 수리 선택지 없음', !!farRepair && !(await choiceInfo(page, '응급 수리')).exists, farRepair);
  await clickChoice(page, '되돌아간다');
  await clickChoice(page, '다음 지점까지 이동한다');
  await resolveRoadEvents(page);
  const back = await S(page, () => ({ km: st.player.travel.km, reach: carReachable201(), last: st.lastResult.lines.join(' ') }));
  check(T, '되돌아오는 길에 세워 둔 차량 지점에서 정확히 멈춤', back.reach && Math.abs(back.km - parked.km) < .2 && back.last.includes('세워 두었던 차량을 발견'), back);
  const board = await choiceInfo(page, '차량에 다시 탄다');
  check(T, '고장 상태에서는 재탑승 비활성 + 사유', board.exists && board.disabled && board.reason.length > 0, board);
  const rep = await choiceInfo(page, '응급 수리');
  check(T, '수리 선택지에 알려진 조건(공구함·트렁크) 표시, 성공 확률은 비공개', rep.exists && !rep.disabled && rep.reqs.some(r => r.includes('공구함') && r.includes('트렁크')) && !/%/.test(rep.sub), rep);
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_09_road_return_to_car.png') });
  let tries = 0;
  const r0 = await S(page, () => ({ m: now(), cond: st.vehicles.car.condition }));
  while ((await S(page, () => st.vehicles.car.broken)) && tries++ < 8) { await clickChoice(page, '응급 수리'); await resolveRoadEvents(page); }
  const r1 = await S(page, () => ({ m: now(), cond: st.vehicles.car.condition, broken: st.vehicles.car.broken }));
  check(T, '응급 수리로 고장 해제 (재시도 ' + tries + '회)', !r1.broken, tries);
  check(T, '수리 시도마다 60분 경과 · 성공 시 차체 상태 상승', r1.m - r0.m >= 60 * tries && r1.cond > r0.cond, { r0, r1, tries });
  await clickChoice(page, '차량에 다시 탄다');
  const fin = await S(page, () => ({ mode: st.player.travel.mode, at: st.vehicles.car.at }));
  check(T, '차량에 다시 타고 운행 재개 가능', fin.mode === 'car', fin);
  const hud = await page.textContent('#dz-hud');
  check(T, 'HUD가 운행 중 차량 정보로 즉시 갱신', hud.includes('이동 수단') && hud.includes('내연기관'), hud.slice(0, 300));
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_10_road_reboarded.png') });
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T07b 원격 공구 미적용 ---------- */
async function t07b(browser) {
  const T = 'T07b 집에 둔 공구는 도로 수리에 쓰이지 않음';
  const { context, page, errors } = await boot(browser);
  await startGame(page, { mode: 'ice', assets: ['tools'] });
  check(T, '시작 자산 공구함은 자택 보관함에 있음', await S(page, () => st.bases.HOME.storage.toolkit === 1 && !st.player.inv.toolkit && !st.vehicles.car.inv.toolkit));
  await page.click('#dz-rail [data-tab="map"]');
  await page.click('[data-action="plan-route"][data-value="R4"]');
  await clickChoice(page, '자동차로 출발한다');
  await resolveRoadEvents(page);
  await S(page, () => { startTravelEvent('breakdown', {}); HOOK.render(); });
  const rep1 = await choiceInfo(page, '응급 수리');
  const why = await S(page, () => actionReason('repairCar', {}));
  check(T, '국도에서 차량 곁이지만 공구가 집에 있으면 수리 불가 + 사유', rep1.exists && rep1.disabled && /공구/.test(rep1.reason) && /공구/.test(why || ''), { rep1, why });
  check(T, '조건 칩: 공구함 없음 (집 보관함은 계산에 넣지 않음)', rep1.reqs.some(r => r.includes('is-missing') && r.includes('공구함 없음')), rep1.reqs);
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T08 시내도로: 이동 중 중단 → 고장 → 수리 → 이어서 도착 ---------- */
async function t08(browser) {
  const T = 'T08 시내도로 고장·수리·재개';
  const { context, page, errors } = await boot(browser);
  await startGame(page, { mode: 'ice' });
  await S(page, () => { addTo(st.player.inv, 'toolkit', 1); addTo(st.player.inv, 'carparts', 2); st.world.outbreakAt = now() + 4; save(); HOOK.render(); }); // 조건 주입: 공구·부품, 4분 뒤 사태 발생
  await page.click('#dz-rail [data-tab="map"]');
  await page.click('.u3-place[data-destination="MART"]');
  await clickChoice(page, '자동차(으)로 이동한다');
  const mid = await S(page, () => ({ lt: st.player.localTravel && { mode: st.player.localTravel.mode, el: st.player.localTravel.elapsed }, crisis: !!st.events.crisis }));
  check(T, '사태 발생으로 시내도로 한가운데에서 중단 (긴급 상황)', !!mid.lt && mid.crisis, mid);
  check(T, '긴급 상황이 최우선 장면', (await sceneTitle(page)).includes('긴급'));
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_11_crisis_on_road.png') });
  await clickChoice(page, '계속 이동한다');
  check(T, '긴급 대응 후 도로 장면', (await sceneTitle(page)).includes('시내도로'));
  await S(page, () => { st.vehicles.car.broken = true; st.vehicles.car.condition = 14; HOOK.render(); }); // 조건 주입: 충돌로 고장
  const resume = await choiceInfo(page, '이동을 계속한다');
  check(T, '고장 상태에서 이동 재개 비활성 + 사유', resume.exists && resume.disabled && /상태|수리/.test(resume.reason), resume);
  check(T, '차량 상태 띠 표시 (고장)', (await page.textContent('#dz-main')).includes('고장'));
  let tries = 0;
  while ((await S(page, () => st.vehicles.car.broken || st.vehicles.car.condition <= 15)) && tries++ < 8) await clickChoice(page, '차량을 수리한다');
  check(T, '시내도로에서 수리 성공', !(await S(page, () => st.vehicles.car.broken)), tries);
  await clickChoice(page, '이동을 계속한다');
  await resolveRoadEvents(page);
  const end = await S(page, () => ({ b: st.player.loc.b, lt: st.player.localTravel, at: st.vehicles.car.at }));
  check(T, '목적지에 도착하고 차량도 함께 도착', end.b === 'MART' && !end.lt && end.at.b === 'MART', end);
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T09·T10 정전·축전지 방전·태양광 ---------- */
function blackout() {
  // 도시 전력은 매시간 기반시설 건강도에서 다시 계산된다(infraHour). 변전소·소수력을 멈춰야 정전이 유지된다.
  st.world.infra.BR_GRID.health = 0; st.world.infra.DAM_HYDRO.health = 0; st.cities.BUKRYEONG.power = 0; HOOK.render();
}
function restorePower() { st.world.infra.BR_GRID.health = 100; st.world.infra.DAM_HYDRO.health = 100; st.cities.BUKRYEONG.power = 100; HOOK.render(); }
async function setupBlackout(page) {
  // 실제 설치 행동으로 축전지·LED·위성 단말을 설치한 뒤, 충전량과 정전만 주입한다.
  await S(page, () => { const s = st.bases.HOME.storage; addTo(s, 'power', 4); addTo(s, 'led', 1); addTo(s, 'sat', 1); addTo(s, 'cable', 1); save(); HOOK.render(); });
  await page.click('[data-action="panel"][data-value="home"]');
  await page.click('[data-action="sub"][data-value="home:build"]');
  for (let i = 0; i < 4; i++) await clickChoice(page, '축전 배터리');
  await clickChoice(page, 'LED 조명');
  await clickChoice(page, '위성 인터넷 단말');
  await page.click('[data-action="sub"][data-value="home:power"]');
  await page.click('.u3-device button[aria-label="LED 조명 켜기"]');
  await page.click('.u3-device button[aria-label="와이파이 공유기 끄기"]');
}
async function t09(browser) {
  const T = 'T09 정전·축전지 방전';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  await setupBlackout(page);
  const inst = await S(page, () => { const b = st.bases.HOME; return { cap: b.batteryCap, led: b.installed.led, sat: b.installed.satellite, dev: b.devices, load: baseDemandW(b) }; });
  check(T, '실제 설치 행동으로 축전지 2000 Wh·LED·위성 단말 설치', inst.cap === 2000 && inst.led && inst.sat, inst);
  check(T, '부하 = LED 12 + 냉장고 55 + 위성 55 = 122 W (엔진 DEVICES 값)', inst.load === 122, inst);
  await S(page, blackout); // 조건 주입: 북령 변전소·소수력 고장으로 지속 정전
  await S(page, () => { const b = st.bases.HOME; b.battery = 1700; b.solarW = 0; HOOK.render(); }); // 조건 주입: 충전량 1700 Wh
  const ui = await page.evaluate(() => ({ text: document.querySelector('.u3-flow-card').textContent, liveWires: [...document.querySelectorAll('.u3-flow-wide .wire.is-live')].map(w => w.getAttribute('class')),
    tiles: [...document.querySelectorAll('.u3-flow-card .u3-tile')].map(t => t.textContent) }));
  check(T, '"배터리 방전 122 W" 표시', /배터리 방전\s*122 W/.test(ui.text.replace(/\s+/g, ' ')) || ui.tiles.some(t => t.includes('배터리 방전') && t.includes('122 W')), ui.tiles);
  const srcLive = ui.liveWires.filter(c => /is-(grid|solar|gen|battery)/.test(c) && !c.includes('is-charge'));
  check(T, '공급원 선 중 축전지 선만 금색으로 활성', srcLive.length >= 1 && srcLive.every(c => c.includes('is-battery')), ui.liveWires);
  check(T, '도시 전력 선은 비활성', !ui.liveWires.some(c => c.includes('is-grid')), ui.liveWires);
  check(T, '발전량 0 W · 소비량 122 W · 잔량 1700 Wh 타일', ui.tiles.some(t => t.includes('현재 발전량') && t.includes('0 W')) && ui.tiles.some(t => t.includes('현재 소비량') && t.includes('122 W')) && ui.tiles.some(t => t.includes('1,700 Wh')), ui.tiles);
  const hud = await page.textContent('#dz-hud');
  check(T, 'HUD 거주지 카드: 현재 공급 배터리 방전', hud.includes('배터리 방전') && hud.includes('122 W'), hud.slice(200, 600));
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_12_blackout_battery.png'), fullPage: true });
  const b0 = await S(page, () => ({ wh: st.bases.HOME.battery, m: now() }));
  await page.click('[data-action="close-panel"]');
  await clickChoice(page, '잠시 쉰다');
  const b1 = await S(page, () => ({ wh: st.bases.HOME.battery, m: now(), grid: buildingPower('HOME').grid }));
  const used = b0.wh - b1.wh, hours = (b1.m - b0.m) / 60;
  check(T, '1시간 휴식 후 축전지 Wh가 부하×시간만큼 감소', !b1.grid && Math.abs(used - 122 * hours) < 1.5, { used, hours, b0, b1 });
  await page.click('[data-action="panel"][data-value="power"]');
  const shown = await page.evaluate(() => [...document.querySelectorAll('.u3-flow-card .u3-tile')].map(t => t.textContent).join(' | '));
  check(T, '패널의 잔량이 즉시 갱신', shown.includes(Math.round(b1.wh).toLocaleString('ko-KR') + ' Wh'), shown);
  // 방전 끝: 0 Wh에 가깝게 → 다음 갱신에서 기기 자동 차단 → 분전함 정지
  await S(page, () => { st.bases.HOME.battery = 8; HOOK.render(); });
  await page.click('[data-action="close-panel"]');
  await clickChoice(page, '잠시 쉰다');
  await page.click('[data-action="panel"][data-value="power"]');
  const dead = await page.evaluate(() => ({ text: document.querySelector('.u3-flow-card').textContent, live: [...document.querySelectorAll('.u3-flow-wide .wire.is-live')].length, devices: [...document.querySelectorAll('.u3-device')].map(d => d.textContent) }));
  const st2 = await S(page, () => ({ wh: st.bases.HOME.battery, dev: st.bases.HOME.devices, load: baseDemandW(st.bases.HOME) }));
  check(T, '축전지 소진 → 엔진이 우선순위대로 기기 자동 차단, 부하 0 W', st2.load === 0 && !st2.dev.fridge && !st2.dev.light && !st2.dev.satellite && st2.wh <= 8, st2);
  check(T, '흐름도: 활성 선 없음 · 분전함 정지 표시', dead.live === 0 && /켜진 기기 없음|공급 없음/.test(dead.text), dead.text.slice(0, 200));
  check(T, '기기 목록에 "전력 부족으로 자동 차단" 표시', dead.devices.some(d => d.includes('자동 차단')), dead.devices);
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_13_battery_empty.png'), fullPage: true });
  // 전력 복구 → 도시 전력으로 전환, 축전지 충전 표시
  await S(page, restorePower); // 조건 주입: 전력 복구
  await page.click('.u3-device button[aria-label="냉장고 켜기"]');
  const restored = await page.evaluate(() => ({ live: [...document.querySelectorAll('.u3-flow-wide .wire.is-live')].map(w => w.getAttribute('class')), text: document.querySelector('.u3-flow-card').textContent }));
  check(T, '전력 복구 시 도시 전력 선으로 전환 + 축전지 충전 표시', restored.live.some(c => c.includes('is-grid')) && !restored.live.some(c => c.includes('is-battery')) && restored.text.includes('충전'), restored);
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
async function t10(browser) {
  const T = 'T10 태양광 발전량과 실제 부하';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  await setupBlackout(page);
  await S(page, blackout);
  await S(page, () => { const b = st.bases.HOME; b.solarW = 300; b.solarSnow = false; b.battery = 900; st.world.weather = 0; st.clock.m = absAt(dayOf(), 12, 0); HOOK.render(); }); // 조건 주입: 패널 300 W, 맑은 정오
  const f = await S(page, () => { const b = st.bases.HOME; const w = WEATHER[st.world.weather]; return { solar: Math.round(b.solarW * w.solarFactor * sunlight() * .85), load: baseDemandW(b) }; });
  const ui = await page.evaluate(() => ({ tiles: [...document.querySelectorAll('.u3-flow-card .u3-tile')].map(t => t.textContent), live: [...document.querySelectorAll('.u3-flow-wide .wire.is-live')].map(w => w.getAttribute('class')), charge: [...document.querySelectorAll('.u3-flow-wide .wire.is-charge')].length }));
  check(T, '발전량 타일 = 엔진식 태양광 W', ui.tiles.some(t => t.includes('현재 발전량') && t.includes(f.solar + ' W')), { f, tiles: ui.tiles });
  check(T, '부하는 태양광이 공급(태양광 선만 활성, 축전지 방전 0)', ui.live.some(c => c.includes('is-solar')) && !ui.live.some(c => c.includes('is-battery')) && ui.tiles.some(t => t.includes('배터리 충전')), ui);
  const spare = Math.round((f.solar - f.load) * .85);
  check(T, '남는 전력만큼 축전지 충전 표시 (+' + spare + ' W)', ui.tiles.some(t => t.includes('+' + spare + ' W')) && ui.charge === 1, ui.tiles);
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_14_solar_daytime.png'), fullPage: true });
  const b0 = await S(page, () => st.bases.HOME.battery);
  await page.click('[data-action="close-panel"]');
  await clickChoice(page, '잠시 쉰다');
  const b1 = await S(page, () => ({ wh: st.bases.HOME.battery, grid: buildingPower('HOME').grid }));
  check(T, '정전이 유지된 채 1시간 뒤 축전지 Wh 증가 (방전 아님)', !b1.grid && b1.wh > b0, { b0, b1 });
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T11 단수 즉시 반영 ---------- */
async function t11(browser) {
  const T = 'T11 단수·상태 즉시 반영';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  check(T, '평시 HUD 상수도 공급 정상', (await page.textContent('#dz-hud')).includes('공급 정상'));
  await page.click('[data-action="panel"][data-value="power"]');
  const nodes = await page.evaluate(() => [...document.querySelectorAll('.u3-flow-wide .node')].map(n => n.textContent));
  const wn = await page.evaluate(() => [...document.querySelectorAll('.u3-wnode')].map(n => n.textContent));
  check(T, '설치하지 않은 태양광·발전기·배터리는 "미설치"로 표시', ['태양광', '발전기', '배터리'].every(k => nodes.some(t => t.startsWith(k) && t.includes('미설치'))), nodes);
  check(T, '빗물 집수·정수기도 "미설치"', wn.some(t => t.startsWith('빗물 집수') && t.includes('미설치')) && wn.some(t => t.startsWith('정수기') && t.includes('미설치')), wn);
  await page.click('[data-action="close-panel"]');
  await S(page, () => { st.cities.BUKRYEONG.water = 20; HOOK.render(); }); // 조건 주입: 단수
  const hud = await page.textContent('#dz-hud');
  check(T, 'HUD 즉시 "단수"', hud.includes('단수'), hud.slice(200, 500));
  await page.click('[data-action="panel"][data-value="power"]');
  const tap = await choiceInfo(page, '수돗물을 식수 탱크에 받는다');
  check(T, '수돗물 받기 비활성 + 엔진 사유', tap.exists && tap.disabled && tap.reason.includes('단수'), tap);
  const wires = await page.evaluate(() => [...document.querySelectorAll('.u3-wwire.is-live')].length);
  check(T, '수도 흐름선 비활성', wires === 0, wires);
  const water = await page.evaluate(() => [...document.querySelectorAll('.u3-wnode')].map(n => n.textContent));
  check(T, '단수(수도꼭지 물 안 나옴)와 식수 저장량(L)을 따로 표시', water.some(t => t.startsWith('수도꼭지') && t.includes('물 안 나옴')) && water.some(t => t.startsWith('식수 탱크') && /\d+(\.\d+)? \/ 12 L/.test(t)), water);
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T12 감염 전후 선택지 차이 ---------- */
async function t12(browser) {
  const T = 'T12 사태 전·후 선택지';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  const pre = await page.evaluate(() => [...document.querySelectorAll('#dz-main .u3-choice-label')].map(x => x.textContent));
  await S(page, () => { st.world.outbreakAt = now() + 5; save(); });
  await clickChoice(page, '잠시 쉰다');
  const crisisTitle = await sceneTitle(page);
  check(T, '사태 발생 → 긴급 상황이 강제로 최우선', crisisTitle.includes('긴급') && (await S(page, () => st.world.started)), crisisTitle);
  const live = await page.evaluate(() => document.getElementById('dz-alert').textContent);
  check(T, '긴급 알림은 assertive 영역으로 전달', live.includes('긴급'), live);
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_15_crisis_home.png') });
  await clickChoice(page, '현관문을 잠근다');
  const post = await page.evaluate(() => [...document.querySelectorAll('#dz-main .u3-choice-label')].map(x => x.textContent));
  check(T, '사태 전: 출근·아침·약속 같은 일상 선택지', pre.some(l => l.includes('사무동')) && pre.some(l => l.includes('아침')), pre);
  check(T, '사태 후: 생존 선택지 (조사·물·식사·수면)', post.some(l => l.includes('조사')) || post.some(l => l.includes('물을 마신다')), post);
  check(T, '사태 후 출근 선택지 사라짐', !post.some(l => l.includes('사무동으로 간다')), post);
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T12b 수면 중 사태 발생 ---------- */
async function t12b(browser) {
  const T = 'T12b 수면 중 중단 사건 우선';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  await S(page, () => { st.clock.m = absAt(0, 22, 0); st.world.outbreakAt = absAt(1, 1, 30); save(); HOOK.render(); }); // 조건 주입: 밤 10시, 새벽 1시 30분 사태
  await clickChoice(page, '하루를 마치고 잠을 잔다');
  const s = await S(page, () => ({ crisis: st.events.crisis?.ctx, hhmm: hhmm(), started: st.world.started }));
  check(T, '수면이 사태 시각에 중단되고 긴급 상황이 중심 장면', s.started && !!s.crisis && (await sceneTitle(page)).includes('긴급') && s.hhmm === '01:30', s);
  const labels = await page.evaluate(() => [...document.querySelectorAll('#dz-main [data-choice-list] .u3-choice:not([aria-disabled="true"])')].length);
  check(T, '필수 대응 선택지에 바로 접근 가능 (활성 3개 이상)', labels >= 3, labels);
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T13 저장 → 불러오기 ---------- */
async function t13(browser) {
  const T = 'T13 저장·불러오기 복원';
  const { context, page, errors } = await boot(browser);
  await startGame(page, { mode: 'bike' });
  await clickChoice(page, '아침을 챙긴다');
  await page.click('#dz-rail [data-tab="inventory"]');
  await page.click('.u3-slot[data-value="main"]');
  await clickChoice(page, '손전등 장착', '#dz-sheet');
  await page.keyboard.press('Escape');
  await page.click('[data-action="panel"][data-value="power"]');
  await page.click('.u3-device button[aria-label="와이파이 공유기 끄기"]');
  const backLabel = await page.textContent('[data-action="close-panel"]');
  check(T, '패널의 돌아가기 버튼이 실제로 돌아갈 탭 이름을 표시', backLabel.includes('인벤토리'), backLabel);
  await page.click('[data-action="close-panel"]');
  await page.click('#dz-rail [data-tab="story"]');
  await clickChoice(page, '편의점');
  await page.click('[data-action="settings"]');
  await page.click('#dz-sheet [data-action="save"]');
  const saved = await S(page, () => { const c = JSON.parse(JSON.stringify(st)); delete c.meta.savedAt; return JSON.stringify(c); });
  const ui0 = { title: await sceneTitle(page), clock: await page.textContent('#u3-clock'), hud: await page.textContent('#dz-hud') };
  await page.reload();
  check(T, '새로고침 후 이어하기 가능', (await page.getAttribute('[data-action="resume"]', 'disabled')) === null);
  await page.click('[data-action="resume"]');
  await page.waitForSelector('#u3-scene-title');
  const loaded = await S(page, () => { const c = JSON.parse(JSON.stringify(st)); delete c.meta.savedAt; return JSON.stringify(c); });
  check(T, '불러온 상태가 저장 직전과 동일 (전체 JSON 비교: 위치·날짜·장비·차량·전력·NPC 포함)', loaded === saved, loaded.length + ' vs ' + saved.length);
  check(T, '장착(손전등)·기기(공유기 꺼짐)·위치(편의점) 유지', await S(page, () => item2IsEquipped('torch') && st.bases.HOME.devices.router === false && st.player.loc.b === 'CONV'));
  const ui1 = { title: await sceneTitle(page), clock: await page.textContent('#u3-clock'), hud: await page.textContent('#dz-hud') };
  check(T, '장면·시계·HUD가 같은 상태로 다시 그려짐', ui0.title === ui1.title && ui0.clock === ui1.clock && ui0.hud === ui1.hud, { ui0: ui0.title + ui0.clock, ui1: ui1.title + ui1.clock });
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T14 2.0.1 ↔ 3.0 저장 호환 ---------- */
async function t14(browser) {
  const T = 'T14 2.0.1 ↔ 3.0 저장 호환';
  const context = await browser.newContext({ viewport: PC });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + ORIGINAL);
  await page.click('[data-action="new"]');
  await page.click('[data-action="start"]');
  await page.waitForSelector('.dz-scene');
  await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
  await page.locator('.dz-choice', { hasText: '편의점' }).first().click();
  const fromOld = await page.evaluate(() => { const c = JSON.parse(JSON.stringify(st)); delete c.meta.savedAt; return JSON.stringify(c); });
  await page.goto('file://' + FILE);
  await page.click('[data-action="resume"]');
  await page.waitForSelector('#u3-scene-title');
  const in3 = await page.evaluate(() => { const c = JSON.parse(JSON.stringify(st)); delete c.meta.savedAt; return JSON.stringify(c); });
  check(T, '2.0.1에서 저장한 진행을 3.0이 그대로 불러옴', in3 === fromOld, in3.length + ' vs ' + fromOld.length);
  check(T, '3.0 장면이 2.0.1의 위치를 표시', (await sceneTitle(page)).includes('편의점'));
  await clickChoice(page, '잠시 쉰다');
  const from3 = await page.evaluate(() => { const c = JSON.parse(JSON.stringify(st)); delete c.meta.savedAt; return JSON.stringify(c); });
  await page.goto('file://' + ORIGINAL);
  await page.click('[data-action="resume"]');
  await page.waitForSelector('.dz-scene');
  const back = await page.evaluate(() => { const c = JSON.parse(JSON.stringify(st)); delete c.meta.savedAt; return JSON.stringify(c); });
  check(T, '3.0에서 진행한 저장을 2.0.1이 그대로 불러옴', back === from3, back.length + ' vs ' + from3.length);
  check(T, '양쪽 페이지 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T15 이전 버전(v10) 저장 변환 ---------- */
async function t15(browser) {
  const T = 'T15 v10 이전 저장 변환';
  const fixtureDir = path.resolve(ROOT, '..', 'tests', 'fixtures');
  const fixtures = fs.existsSync(fixtureDir) ? fs.readdirSync(fixtureDir).filter(f => /^v10_save_.*\.json$/.test(f)) : [];
  if (!fixtures.length) { results.push({ test: T, name: 'v10 저장 픽스처', status: 'UNTESTED', detail: '픽스처 없음' }); return; }
  for (const f of fixtures.slice(0, 3)) {
    const { context, page, errors } = await boot(browser);
    const raw = fs.readFileSync(path.join(fixtureDir, f), 'utf8');
    await page.evaluate(r => { localStorage.clear(); localStorage.setItem('dayzero_last_shelter_v10', r); }, raw);
    await page.reload();
    const enabled = (await page.getAttribute('[data-action="resume"]', 'disabled')) === null;
    if (enabled) { await page.click('[data-action="resume"]'); await page.waitForSelector('#u3-scene-title'); }
    const ok = enabled && await S(page, () => !!st && st.meta.version === 12 && !!st.character);
    check(T, f + ' → 2.0 형식으로 변환되어 3.0 화면에 표시', ok, { enabled });
    if (ok) for (const tab of ['inventory', 'character', 'map', 'log']) await page.click('#dz-rail [data-tab="' + tab + '"]');
    check(T, f + ' 모든 탭 렌더링 오류 없음', errors.length === 0, errors.join('\n'));
    await context.close();
  }
}
/* ---------- T16 해상도·하단 탭·터치 크기·확대 ---------- */
async function t16(browser) {
  const T = 'T16 반응형·하단 탭·터치';
  const sizes = [['pc_1440', 1440, 900], ['pc_1920', 1920, 1080], ['tablet_768', 768, 1024], ['mobile_390', 390, 844], ['mobile_360', 360, 740]];
  for (const [name, width, height] of sizes) {
    const { context, page, errors } = await boot(browser, { width, height });
    await startGame(page);
    for (const tab of ['story', 'inventory', 'character', 'map', 'log']) {
      const sel = width >= 900 ? '#dz-rail [data-tab="' + tab + '"]' : '#dz-nav [data-tab="' + tab + '"]';
      await page.click(sel);
      const m = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth }));
      if (m.over > 0) check(T, name + ' ' + tab + ' 가로 넘침 없음', false, m);
      await page.screenshot({ path: path.join(SHOTS, name + '_' + tab + '.png') });
    }
    check(T, name + ' 모든 탭 가로 스크롤 없음', true);
    await page.click(width >= 900 ? '#dz-rail [data-tab="story"]' : '#dz-nav [data-tab="story"]');
    const clock = await page.evaluate(() => parseFloat(getComputedStyle(document.getElementById('u3-clock')).fontSize));
    check(T, name + ' 상단 시계 글자 크기 (PC 34px · 모바일 ≥28px)', width >= 900 ? clock >= 34 : clock >= 28, clock);
    if (width < 900) {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const cover = await page.evaluate(() => {
        const nav = document.getElementById('dz-nav').getBoundingClientRect();
        const shown = e => { const d = e.closest('details'); return !!e.offsetParent && (!d || d.open || e.closest('summary')); }; // 닫힌 details 안은 화면에 그려지지 않음
        const items = [...document.querySelectorAll('#dz-main .u3-choice, #dz-main details.u3-more > summary')].filter(shown);
        const last = items[items.length - 1].getBoundingClientRect();
        return { navTop: nav.top, lastBottom: last.bottom };
      });
      check(T, name + ' 하단 탭이 마지막 선택지를 가리지 않음', cover.lastBottom <= cover.navTop, cover);
      const small = await page.evaluate(() => [...document.querySelectorAll('#dz-main button, #dz-nav button, #dz-top button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 36).map(b => b.textContent.trim().slice(0, 20)));
      check(T, name + ' 버튼 높이 36px 이상 (주요 버튼 44px)', small.length === 0, small);
      const status = await page.isVisible('.u3-mstatus');
      check(T, name + ' 압축 생존 상태 표시', status);
      await page.click('[data-action="hud"]');
      check(T, name + ' 생존 상태 서랍 열림', await page.isVisible('#dz-sheet[open] .u3-hud-card'));
      await page.screenshot({ path: path.join(SHOTS, name + '_hud_drawer.png') });
      await page.keyboard.press('Escape');
    } else if (width >= 1200) {
      const hud = await page.evaluate(() => { const r = document.getElementById('dz-hud').getBoundingClientRect(); const m = document.getElementById('dz-main').getBoundingClientRect(); return { hudW: r.width, mainW: m.width, pos: getComputedStyle(document.getElementById('dz-hud')).position }; });
      check(T, name + ' 오른쪽 HUD 고정(240~275px) + 본문 ≥650px', hud.pos === 'sticky' && hud.hudW >= 240 && hud.hudW <= 275 && hud.mainW >= 650, hud);
      const overlap = await page.evaluate(() => { const h = document.getElementById('dz-hud').getBoundingClientRect(); const m = document.getElementById('dz-main').getBoundingClientRect(); const r = document.getElementById('dz-rail').getBoundingClientRect(); return { mainRight: m.right, hudLeft: h.left, railRight: r.right, mainLeft: m.left }; });
      check(T, name + ' 고정 HUD·메뉴가 본문을 덮지 않음', overlap.mainRight <= overlap.hudLeft && overlap.railRight <= overlap.mainLeft, overlap);
    }
    check(T, name + ' 콘솔 오류 없음', errors.length === 0, errors.join('\n'));
    await context.close();
  }
  // 큰 글자 + 긴 이름 (360px)
  {
    const { context, page, errors } = await boot(browser, { width: 360, height: 740 });
    await startGame(page, { name: '가나다라마바사아자차카타파하가나다라마바사아자차' });
    await page.addStyleTag({ content: 'body{font-size:20px !important}' });
    for (const tab of ['story', 'inventory', 'character', 'map', 'log']) {
      await page.click('#dz-nav [data-tab="' + tab + '"]');
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (over > 0) check(T, '큰 글자 ' + tab + ' 가로 넘침 없음', false, over);
    }
    await page.click('#dz-nav [data-tab="character"]');
    await page.screenshot({ path: path.join(SHOTS, 'mobile_360_large_text_long_name.png') });
    check(T, '큰 글자(20px)·24자 이름 · 360px 모든 탭 가로 넘침 없음', true);
    check(T, '큰 글자 콘솔 오류 없음', errors.length === 0, errors.join('\n'));
    await context.close();
  }
  // 200% 확대: 1440 CSS 폭에서 200% → 720 CSS px
  const { context, page, errors } = await boot(browser, { width: 720, height: 450 });
  await startGame(page);
  const z = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, nav: getComputedStyle(document.getElementById('dz-nav')).display !== 'none' && !document.getElementById('dz-nav').hidden }));
  check(T, '200% 확대(720px) 가로 넘침 없음 · 하단 탭 사용', z.over === 0 && z.nav, z);
  await page.screenshot({ path: path.join(SHOTS, 'zoom200_story.png') });
  check(T, '200% 확대 콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T17 접근성·키보드 ---------- */
async function t17(browser) {
  const T = 'T17 접근성·키보드';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  const regions = await page.evaluate(() => ({ polite: document.getElementById('dz-announcement').getAttribute('aria-live'), assertive: document.getElementById('dz-alert').getAttribute('aria-live') }));
  check(T, 'aria-live polite/assertive 영역', regions.polite === 'polite' && regions.assertive === 'assertive', regions);
  const m0 = await S(page, () => now());
  await page.keyboard.press('1');
  const m1 = await S(page, () => now());
  check(T, '숫자 키 1로 첫 선택지 실행', m1 > m0, { m0, m1 });
  const announced = await page.textContent('#dz-announcement');
  check(T, '행동 결과가 polite 영역에 안내', announced.length > 0, announced);
  await page.click('[data-action="settings"]');
  const opener = await page.$('[data-action="settings"]');
  await page.keyboard.press('Escape');
  const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-action'));
  check(T, 'Esc로 시트를 닫으면 연 버튼으로 초점 복귀', focused === 'settings' && !!opener, focused);
  await page.click('#dz-rail [data-tab="map"]');
  const f2 = await page.evaluate(() => document.activeElement?.id);
  check(T, '탭 이동 시 새 화면 제목으로 초점 이동', f2 === 'u3-page-title', f2);
  await page.keyboard.press('Tab');
  const visible = await page.evaluate(() => { const b = document.activeElement; const s = getComputedStyle(b); return { tag: b.tagName, matches: b.matches(':focus-visible'), outline: s.outlineStyle + ' ' + s.outlineWidth }; });
  check(T, '키보드 초점 표시가 보임 (focus-visible 외곽선)', visible.matches && !visible.outline.startsWith('none'), visible);
  const reduce = await (async () => { const c = await browser.newContext({ viewport: PC, reducedMotion: 'reduce' }); const p = await c.newPage(); await p.goto('file://' + FILE); const v = await p.evaluate(() => getComputedStyle(document.querySelector('.u3-brand-mark')).animationName); await c.close(); return v; })();
  check(T, 'prefers-reduced-motion에서 애니메이션 없음', reduce === 'none', reduce);
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T18 이야기 조건 표시·진행 ---------- */
async function t18(browser) {
  const T = 'T18 메인 이야기 조건·진행';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  await clickChoice(page, '사무동');
  const leads = await page.evaluate(() => [...document.querySelectorAll('.u3-lead strong')].map(x => x.textContent));
  check(T, '사무동의 이야기 단서 목록', leads.some(l => l.includes('김태훈')), leads);
  await page.evaluate(() => [...document.querySelectorAll('.u3-lead')].find(l => l.textContent.includes('김태훈')).querySelector('button').click());
  check(T, '이야기 장면으로 전환', (await sceneTitle(page)).includes('김태훈'));
  const c1 = await choiceInfo(page, '필터를 점검한다');
  check(T, '선택지에 알려진 조건 표시 (김태훈 동석 여부)', c1.exists && c1.reqs.length === 1 && c1.reqs[0].includes('김태훈'), c1);
  check(T, '결과는 미리 공개하지 않는다는 안내', (await page.textContent('#dz-main')).includes('미리 공개되지 않습니다'));
  await page.screenshot({ path: path.join(SHOTS, 'pc_1440_16_story_requirements.png') });
  await clickChoice(page, '업무로 돌아간다');
  const chain = await S(page, () => st.mainStory.chains.CH01);
  check(T, '선택이 엔진 이야기 진행(CH01 단계)에 기록', chain.step === 1 && chain.history.length === 1, chain);
  await clickChoice(page, '근무를 시작');
  check(T, '이야기 선택 후 평소 일과로 복귀 (근무 가능)', (await S(page, () => st.work.minutes[0] > 0)));
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T19 인벤토리 장착·해제·필터 ---------- */
async function t19(browser) {
  const T = 'T19 장착·해제·검색';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  await page.click('#dz-rail [data-tab="inventory"]');
  await page.click('.u3-slot[data-value="main"]');
  await clickChoice(page, '손전등 장착', '#dz-sheet');
  await page.keyboard.press('Escape');
  const slot = await page.textContent('.u3-slot[aria-label^="주 손"]');
  check(T, '주 손 슬롯에 손전등 장착 표시', slot.includes('손전등'), slot);
  check(T, '엔진 장착 상태와 일치', await S(page, () => item2IsEquipped('torch')));
  await page.fill('#u3-filter', '통조림');
  const vis = await page.evaluate(() => [...document.querySelectorAll('#dz-main [data-filter-list] > li')].filter(li => !li.hidden).map(li => li.textContent));
  check(T, '검색 필터가 목록을 즉시 거름', vis.length === 1 && vis[0].includes('통조림'), vis);
  await page.fill('#u3-filter', '');
  await page.click('[data-action="state"][data-value="equipped"]');
  const eq = await page.evaluate(() => [...document.querySelectorAll('#dz-main [data-filter-list] > li')].filter(li => !li.hidden).map(li => li.textContent));
  check(T, '상태 필터 "장착 중"', eq.length === 1 && eq[0].includes('손전등'), eq);
  await page.click('[data-action="state"][data-value="all"]');
  await page.click('.u3-slot[aria-label^="주 손"]');
  await clickChoice(page, '장착 해제', '#dz-sheet');
  check(T, '장착 해제', !(await S(page, () => item2IsEquipped('torch'))));
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T20 장기 플레이 (0~31일, 여러 직업·이동수단·특성) ----------
   UI 안정성 검증용 자동 플레이. 생존 난이도 검증이 아니므로 하루 한 번 소지품에 생수·에너지바를 보충한다(주입). */
const BOT_RULES = [
  ['alert', /도주|물러난다|숨어서|멀리 돌아서|거절하고|문을 잠근다|현관문을 잠근다|지나간다|계속 이동|기다린다|버틴다|눈을 감고|가까운 건물|셔터|비상계단|검문을 받는다/],
  ['road', /이동을 계속|다음 지점까지|계속 돌아간다/],
  ['thirst', /물을 마신다/],
  ['hunger', /먹을 것을 먹는다|아침을 챙긴다|식사하고/],
  ['sleep', /남은 잠을 이어|잠을 잔다|하루를 마치고 잠/],
  ['work', /근무를 시작|채용 공고|사무동.*간다|직장으로 간다|근무지로 간다|으로 간다$/],
  ['home', /집으로 돌아간다/],
  ['idle', /잠시 쉰다|현장을 조사한다|길가에서 휴식/]
];
async function botPick(page, i, step) {
  const s = await S(page, () => ({ alert: !!(st.events.crisis || st.events.combat || st.events.encounter || st.events.night || st.events.travelEvent || st.events.current), road: !!(st.player.travel || st.player.localTravel),
    hunger: st.player.hunger, thirst: st.player.thirst, fatigue: st.player.fatigue, hour: hourOf(), started: st.world.started, home: st.player.loc.b === 'HOME', sleepLeft: st.events.sleepLeft }));
  const labels = await page.evaluate(() => [...document.querySelectorAll('#dz-main .u3-choice[data-choice]:not([aria-disabled="true"]) .u3-choice-label')].map(x => x.textContent));
  if (!labels.length) return { labels, pick: null, s };
  const find = key => labels.find(l => BOT_RULES.find(r => r[0] === key)[1].test(l));
  let pick = null;
  if (s.alert) pick = find('alert') || labels[0];
  else if (s.road) pick = find('road') || labels[0];
  else if (s.thirst >= 55 && find('thirst')) pick = find('thirst');
  else if (s.hunger >= 55 && find('hunger')) pick = find('hunger');
  else if ((s.fatigue >= 70 || s.hour >= 22 || s.hour < 6 || s.sleepLeft > 0) && find('sleep')) pick = find('sleep');
  else if (!s.started && find('work') && s.hour < 15) pick = find('work');
  else if (!s.started && s.hour >= 18 && find('home')) pick = find('home');
  else pick = (step + i) % 5 === 0 ? labels[(step * 7 + i) % labels.length] : find('idle') || labels[0];
  return { labels, pick, s };
}
async function t20(browser) {
  const T = 'T20 장기 자동 플레이';
  const builds = [
    { job: 'office', mode: 'walk', traits: [], outbreakDay: null },
    { job: 'medical', mode: 'ev', traits: ['calm'], outbreakDay: null },
    { job: 'retail', mode: 'bike', traits: ['big_eater'], outbreakDay: null },
    { job: 'mechanic', mode: 'ice', traits: ['handy', 'smoker'], outbreakDay: null }
  ];
  for (const [i, build] of builds.entries()) {
    const vp = i % 2 ? MOBILE : PC;
    const { context, page, errors } = await boot(browser, vp);
    await startGame(page, build);
    const tabSel = tab => (vp.width < 900 ? '#dz-nav' : '#dz-rail') + ' [data-tab="' + tab + '"]';
    let steps = 0, deaths = 0, maxDay = 0, lastTop = -1, outbreakDay = null;
    const bad = [];
    const t0 = Date.now();
    while (steps < 1500 && Date.now() - t0 < 240000) {
      const day = await S(page, () => dayOf());
      maxDay = Math.max(maxDay, day);
      if (day >= 31) break;
      if (day !== lastTop) { lastTop = day; await S(page, () => { for (const [id, n] of [['water05', 4], ['bar', 4]]) if ((st.player.inv[id] || 0) < n) addTo(st.player.inv, id, n - (st.player.inv[id] || 0)); HOOK.render(); }); }
      const s = await S(page, () => ({ alive: st.player.alive, final: !!st.ending?.final, started: st.world.started, nan: [st.player.hp, st.player.hunger, st.player.thirst, st.player.fatigue, st.clock.m, st.player.cash, st.player.bank].some(v => !Number.isFinite(v)) }));
      if (s.started && outbreakDay == null) outbreakDay = day;
      if (s.nan) bad.push('NaN step ' + steps);
      if (!s.alive || s.final) { deaths++; break; }
      if (steps % 30 === 29) {
        for (const tab of ['inventory', 'character', 'map', 'log']) await page.click(tabSel(tab)).catch(e => bad.push('tab ' + tab + ' ' + e.message));
        await page.click(tabSel('story'));
        if (await S(page, () => !!baseHere() && !st.player.travel && !st.player.localTravel)) {
          await page.click(vp.width < 900 ? '.u3-context.is-after [data-value="power"]' : '.u3-context.is-in-card [data-value="power"]').catch(() => {});
          await page.click('[data-action="close-panel"]').catch(() => {});
        }
      }
      const { labels, pick } = await botPick(page, i, steps);
      if (!pick) { await page.click(tabSel('story')); const again = await page.evaluate(() => document.querySelectorAll('#dz-main .u3-choice[data-choice]:not([aria-disabled="true"])').length); if (!again) { bad.push('선택지 없음 · ' + await sceneTitle(page)); break; } continue; }
      const m0 = await S(page, () => now());
      await clickChoice(page, pick).catch(e => bad.push(e.message.slice(0, 120)));
      const chk = await S(page, () => ({ m: now(), hhmm: hhmm(), hp: Math.round(st.player.hp) }));
      if (chk.m < m0) bad.push('시간 역행 ' + m0 + '→' + chk.m);
      const clock = (await page.textContent('#u3-clock').catch(() => '')).trim();
      if (clock && clock !== chk.hhmm) bad.push('시계 불일치 ' + clock + '/' + chk.hhmm);
      const mini = await page.evaluate(() => document.querySelector('.u3-mini b')?.textContent);
      if (mini && Number(mini.replace(/,/g, '')) !== chk.hp) bad.push('HUD 체력 불일치 ' + mini + '/' + chk.hp);
      steps++;
    }
    check(T, build.job + '/' + build.mode + (vp.width < 900 ? ' (모바일)' : ' (PC)') + ': ' + steps + '단계 · DAY ' + maxDay + ' 도달 · 사태 DAY ' + outbreakDay + ' · 사망 ' + deaths,
      bad.length === 0 && errors.length === 0, { bad: bad.slice(0, 6), errors: errors.slice(0, 4) });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(SHOTS, 'longrun_' + build.job + '_' + build.mode + '.png') });
    await context.close();
  }
}

/* ---------- T22 통신 두절·매체 조건·기사 중복 ---------- */
async function t22(browser) {
  const T = 'T22 통신 두절과 매체 조건';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  await page.click('#dz-rail [data-tab="log"]');
  const web0 = await choiceInfo(page, '인터넷 뉴스를 확인한다');
  check(T, '평시 인터넷 뉴스 확인 가능', web0.exists && !web0.disabled, web0);
  await clickChoice(page, '인터넷 뉴스를 확인한다');
  const ids = await page.evaluate(() => [...document.querySelectorAll('.u3-news-item')].map(b => b.dataset.value));
  check(T, '받은 소식 목록에 같은 기사가 두 번 나오지 않음', new Set(ids).size === ids.length, ids.length);
  if (ids.length) {
    await page.click('.u3-news-item[data-value="' + ids[0] + '"]');
    await clickChoice(page, '기사 본문을 읽는다', '#dz-sheet');
    await page.keyboard.press('Escape');
    const after = await page.evaluate(() => [...document.querySelectorAll('.u3-news-item')].map(b => b.dataset.value));
    check(T, '기사를 읽어도 목록이 늘거나 중복되지 않음', after.length === ids.length && new Set(after).size === after.length, { before: ids.length, after: after.length });
  }
  await S(page, () => { st.world.infra.BR_TEL.health = 0; st.world.infra.BR_TEL.backup = 0; st.cities.BUKRYEONG.mobile = 0; st.cities.BUKRYEONG.internet = 0; HOOK.render(); }); // 조건 주입: 통신국 마비
  const web1 = await choiceInfo(page, '인터넷 뉴스를 확인한다');
  const ch = await page.evaluate(() => [...document.querySelectorAll('.u3-channel')].map(c => c.className + '|' + c.textContent));
  check(T, '통신 두절: 인터넷 확인 불가 + 엔진 사유', web1.exists && web1.disabled && /인터넷|끊/.test(web1.reason), web1);
  check(T, '채널 표시: 인터넷·통화 끊김 이유', ch.some(c => c.includes('is-off') && c.includes('인터넷') && c.includes('불통')) && ch.some(c => c.includes('is-off') && c.includes('통화')), ch);
  const radio = await choiceInfo(page, '라디오 주파수를 찾는다');
  check(T, '라디오는 자택 라디오(보관함)와 배터리가 있어 수신 가능', radio.exists && !radio.disabled, radio);
  const sat = await choiceInfo(page, '위성 인터넷에서 소식을 찾는다');
  check(T, '위성 인터넷은 단말 미설치로 불가 + 사유', sat.exists && sat.disabled && /위성/.test(sat.reason), sat);
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}
/* ---------- T21 조우·전투·야간 사건·보조 시트 ---------- */
async function t21(browser) {
  const T = 'T21 조우·전투·야간·시트';
  const { context, page, errors } = await boot(browser);
  await startGame(page);
  // 사태 전 일상 사건 시트 (world2DailyHere가 이곳에 사건을 제시한 경우)
  const daily = await page.$('.u3-banner [data-action="daily"]');
  if (daily) {
    await daily.click();
    const first = await page.evaluate(() => document.querySelector('#dz-sheet .u3-choice:not([aria-disabled="true"]) .u3-choice-label')?.textContent);
    if (first) { await clickChoice(page, first, '#dz-sheet'); check(T, '일상 사건 선택이 엔진 기록에 남음', await S(page, () => Object.keys(world2DailyState().history).length > 0)); }
    await page.keyboard.press('Escape');
  } else results.push({ test: T, name: '일상 사건 시트', status: 'UNTESTED', detail: '이 시드에서는 자택에 일상 사건이 제시되지 않음' });
  await S(page, () => { st.world.outbreakAt = now() + 2; save(); });
  await clickChoice(page, '잠시 쉰다');
  await clickChoice(page, '현관문을 잠근다');
  // 조우: 엔진 startEncounter (실제 이동 중 조우와 같은 함수)
  await S(page, () => { startEncounter({ kind: 'zombie', source: 'move', count: 2 }); HOOK.render(); });
  check(T, '조우 장면이 최우선으로 표시 (알려진 위험 3칸)', (await page.getAttribute('.u3-scene', 'class')).includes('is-alert') && (await page.$$('.u3-risk-lanes article')).length === 3);
  await clickChoice(page, '먼저 움직임을 살핀다');
  const obs = await choiceInfo(page, '먼저 움직임을 살핀다');
  if (obs.exists) check(T, '이미 살핀 뒤에는 같은 선택 비활성 + 사유', obs.disabled && obs.reason.includes('이미'), obs);
  if (await S(page, () => !!st.events.encounter)) await clickChoice(page, '맞선다');
  const combat = await S(page, () => !!st.events.combat);
  if (combat) {
    check(T, '전투 장면: 알려진 위험(상대 수·거리·무기·체력)', (await sceneTitle(page)).includes('대치') && (await page.textContent('.u3-risk')).includes('장착 무기'));
    check(T, 'HUD 전투 상황 카드', (await page.textContent('#dz-hud')).includes('COMBAT'));
    await page.screenshot({ path: path.join(SHOTS, 'pc_1440_17_combat.png') });
    let n = 0;
    while (n++ < 12 && (await S(page, () => !!st.events.combat && st.player.alive))) await clickChoice(page, '도주한다');
    check(T, '도주 시도 반복 후 전투 종료 또는 사망 처리', await S(page, () => !st.events.combat || !st.player.alive), n);
  } else results.push({ test: T, name: '전투 장면', status: 'UNTESTED', detail: '맞서기 선택 후 전투로 이어지지 않음' });
  if (await S(page, () => st.player.alive)) {
    await S(page, () => { st.events.encounter = null; st.clock.m = absAt(dayOf() + 1, 1, 0); startNightEvent(); HOOK.render(); }); // 조건 주입: 새벽 1시 야간 사건
    check(T, '야간 사건 장면', (await page.textContent('.u3-scene-meta')).includes('한밤중'));
    for (let k = 0; k < 3 && (await S(page, () => !!st.events.night && st.player.alive)); k++) {
      const labels = await page.evaluate(() => [...document.querySelectorAll('#dz-main [data-choice-list] .u3-choice:not([aria-disabled="true"]) .u3-choice-label')].map(x => x.textContent));
      await clickChoice(page, labels.find(l => /거절|잠그|기다린다|버틴다|눈을 감고/.test(l)) || labels[0]);
    }
    check(T, '야간 사건 대응 후 해제', await S(page, () => !st.events.night || !st.player.alive));
  }
  if (await S(page, () => st.player.alive && !st.events.combat && !st.events.encounter && !st.events.night)) {
    await page.click('.u3-context.is-in-card [data-action="search"]');
    await clickChoice(page, '현장을 조사한다', '#dz-sheet');
    check(T, '건물 조사 시트: 조사 행동 실행', await S(page, () => st.buildings.HOME.surveyed));
    const room = await page.$('#dz-sheet [data-action="room"]');
    if (room) { await room.click(); await clickChoice(page, '구역에 들어간다', '#dz-sheet'); check(T, '구역 시트: 구역 진입', await S(page, () => !!st.player.loc.room)); }
    await page.keyboard.press('Escape');
    await page.click('#dz-rail [data-tab="character"]');
    await page.click('[data-action="sub"][data-value="character:people"]');
    const contact = await page.$('#dz-main [data-action="person"]');
    if (contact) { await contact.click(); check(T, '사람 시트 열림 (대화·연락 선택지)', (await page.$$('#dz-sheet .u3-choice')).length > 0); await page.keyboard.press('Escape'); }
    await page.click('#dz-rail [data-tab="story"]');
    const craft = await findChoice(page, '장비를 만든다');
    if (craft.asElement()) { await clickChoice(page, '장비를 만든다'); check(T, '제작 시트: 재료 조건 표시', (await page.$$('#dz-sheet .u3-req')).length > 0); await page.keyboard.press('Escape'); }
  }
  check(T, '콘솔 오류 없음', errors.length === 0, errors.join('\n'));
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  const tests = { t01, t02, t06, t07, t07b, t08, t09, t10, t11, t12, t12b, t13, t14, t15, t16, t17, t18, t19, t21, t22, t20 };
  for (const [name, fn] of Object.entries(tests)) {
    if (only && !only.includes(name)) continue;
    console.log('▶ ' + name);
    try { await fn(browser); }
    catch (e) { check(name.replace(/^t/, 'T') + ' (예외)', '테스트 실행 중 예외', false, e.message.split('\n').slice(0, 3).join(' ')); }
  }
  await browser.close();
  const summary = { file: FILE, at: new Date().toISOString(), pass: results.filter(r => r.status === 'PASS').length, fail: results.filter(r => r.status === 'FAIL').length, untested: results.filter(r => r.status === 'UNTESTED').length };
  fs.writeFileSync(path.join(RESULTS, 'ui3_e2e_results.json'), JSON.stringify({ summary, results }, null, 2));
  console.log(JSON.stringify(summary));
  process.exitCode = summary.fail ? 1 : 0;
})();
