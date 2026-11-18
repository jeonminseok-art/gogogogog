// 산출물용 실제 게임 화면 캡처 (PC·태블릿·모바일). 사용법: node ui3/tests/capture_screens.js [통합 HTML]
// 화면 상태는 실제 버튼 조작으로 만들고, 정전·고장·조우처럼 우연에 맡기기 어려운 조건만 엔진 함수/상태로 주입한다.
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const FILE = path.resolve(process.argv[2] || path.join(ROOT, 'DAY_ZERO_3_0_UI_INTEGRATED.html'));
const OUT = path.join(ROOT, 'screenshots', 'deliverable');
fs.mkdirSync(OUT, { recursive: true });
const SIZES = [['pc_1440', 1440, 900], ['pc_1920', 1920, 1080], ['tablet_768', 768, 1024], ['mobile_390', 390, 844], ['mobile_360', 360, 740]];
const errors = [];
const shots = [];

async function choice(page, text, within = '#dz-main') {
  const ok = await page.evaluate(({ text, within }) => {
    const b = [...document.querySelectorAll(within + ' .u3-choice')].find(x => (x.querySelector('.u3-choice-label')?.textContent || '').includes(text));
    if (!b || b.getAttribute('aria-disabled') === 'true') return false;
    const d = b.closest('details'); if (d) d.open = true;
    b.click(); return true;
  }, { text, within });
  if (!ok) throw new Error('선택지 없음/비활성: ' + text);
}
async function clickVisible(page, selector) {
  const ok = await page.evaluate(sel => { const el = [...document.querySelectorAll(sel)].find(e => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden'); if (el) el.click(); return !!el; }, selector);
  if (!ok) throw new Error('보이는 요소 없음: ' + selector);
}
async function tab(page, wide, id) { await page.click((wide ? '#dz-rail' : '#dz-nav') + ' [data-tab="' + id + '"]'); }
async function snap(page, name, size, full = false) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const file = size + '_' + name + '.png';
  await page.screenshot({ path: path.join(OUT, file), fullPage: full });
  shots.push(file);
}
async function start(page, { mode = 'walk', assets = [] } = {}) {
  await page.click('[data-action="new"]');
  if (mode !== 'walk') await page.click('[data-select-vehicle="' + mode + '"]');
  for (const a of assets) { await page.evaluate(() => { const d = document.querySelector('details[data-remember="assets"]'); if (d) d.open = true; }); await page.click('[data-toggle-asset="' + a + '"]'); }
  await page.fill('#u3-name', '한지우');
  await page.click('[data-action="start"]');
  await page.waitForSelector('#u3-scene-title');
  await page.evaluate(() => { st.world.outbreakAt = absAt(9, 12, 0); save(); });
}
(async () => {
  const browser = await chromium.launch();
  for (const [size, width, height] of SIZES) {
    const wide = width >= 900;
    const mobile = width < 900;
    const key = size.startsWith('pc_1440') || size === 'mobile_390';
    // A: 일상 흐름
    let ctx = await browser.newContext({ viewport: { width, height } });
    let page = await ctx.newPage();
    page.on('pageerror', e => errors.push(size + ' A ' + e.message));
    await page.goto('file://' + FILE);
    await snap(page, '01_title', size);
    await page.click('[data-action="new"]');
    await page.click('[data-select-vehicle="ice"]');
    await snap(page, '02_creator', size);
    await page.fill('#u3-name', '한지우');
    await page.click('[data-action="start"]');
    await page.waitForSelector('#u3-scene-title');
    await page.evaluate(() => { st.world.outbreakAt = absAt(9, 12, 0); save(); });
    await snap(page, '03_story_home', size);
    await choice(page, '사무동');
    await snap(page, '04_story_office_after_commute', size);
    await page.evaluate(() => [...document.querySelectorAll('.u3-lead')].find(l => l.textContent.includes('김태훈'))?.querySelector('button').click());
    await snap(page, '05_story_requirements', size);
    await choice(page, '업무로 돌아간다');
    await tab(page, wide, 'inventory');
    await snap(page, '06_inventory', size);
    await tab(page, wide, 'map');
    await page.click('.u3-place[data-destination="MART"]');
    await page.evaluate(() => document.getElementById('u3-map-plan')?.scrollIntoView({ block: 'start' }));
    await page.screenshot({ path: path.join(OUT, size + '_07_map_selected.png') }); shots.push(size + '_07_map_selected.png');
    await tab(page, wide, 'log');
    await snap(page, '08_log_news', size);
    await ctx.close();
    // B: 거주지·정전·도로 고장
    ctx = await browser.newContext({ viewport: { width, height } });
    page = await ctx.newPage();
    page.on('pageerror', e => errors.push(size + ' B ' + e.message));
    await page.goto('file://' + FILE);
    await start(page, { mode: 'ice', assets: ['tools'] });
    await page.evaluate(() => { const s = st.bases.HOME.storage; addTo(s, 'power', 4); addTo(s, 'led', 1); addTo(s, 'sat', 1); addTo(s, 'cable', 1); HOOK.render(); });
    await clickVisible(page, '.u3-context [data-action="panel"][data-value="home"]');
    await snap(page, '09_home_rooms', size);
    await page.click('[data-action="sub"][data-value="home:build"]');
    for (let i = 0; i < 4; i++) await choice(page, '축전 배터리');
    await choice(page, 'LED 조명');
    await choice(page, '위성 인터넷 단말');
    await page.click('[data-action="sub"][data-value="home:power"]');
    await page.click('.u3-device button[aria-label="LED 조명 켜기"]');
    await page.click('.u3-device button[aria-label="와이파이 공유기 끄기"]');
    await page.evaluate(() => { st.world.infra.BR_GRID.health = 0; st.world.infra.DAM_HYDRO.health = 0; st.cities.BUKRYEONG.power = 0; const b = st.bases.HOME; b.battery = 1700; HOOK.render(); });
    await page.evaluate(() => document.querySelector('.u3-flow-card')?.scrollIntoView({ block: 'start' }));
    await page.screenshot({ path: path.join(OUT, size + '_10_power_blackout_battery.png') }); shots.push(size + '_10_power_blackout_battery.png');
    if (key) await snap(page, '10b_power_full', size, true);
    await page.evaluate(() => { st.world.infra.BR_GRID.health = 100; st.world.infra.DAM_HYDRO.health = 100; st.cities.BUKRYEONG.power = 100; HOOK.render(); });
    await page.click('[data-action="close-panel"]');
    await page.evaluate(() => { addTo(st.vehicles.car.inv, 'toolkit', 1); HOOK.render(); });
    await tab(page, wide, 'map');
    await page.click('[data-action="plan-route"][data-value="R4"]');
    await choice(page, '자동차로 출발한다');
    for (let i = 0; i < 3 && await page.evaluate(() => !!st.events.travelEvent); i++) await choice(page, '지나간다').catch(() => choice(page, '검문을 받는다')).catch(() => {});
    if (await page.evaluate(() => !!st.player.travel)) {
      await choice(page, '다음 지점까지 이동한다').catch(() => {});
      await page.evaluate(() => { if (st.player.travel) { st.events.travelEvent = null; startTravelEvent('breakdown', {}); } HOOK.render(); });
      await snap(page, '11_road_breakdown', size);
      await choice(page, '차를 두고 걷는다');
      await clickVisible(page, '[data-action="panel"][data-value="vehicle"]');
      await snap(page, '12_vehicle_diagnosis', size);
    }
    await ctx.close();
    // C: 전투 + 모바일 HUD 서랍
    ctx = await browser.newContext({ viewport: { width, height } });
    page = await ctx.newPage();
    page.on('pageerror', e => errors.push(size + ' C ' + e.message));
    await page.goto('file://' + FILE);
    await start(page);
    await page.evaluate(() => { st.world.outbreakAt = now() + 2; save(); });
    await choice(page, '잠시 쉰다');
    await snap(page, '13_crisis', size);
    await choice(page, '현관문을 잠근다');
    await page.evaluate(() => { startEncounter({ kind: 'zombie', source: 'move', count: 2 }); HOOK.render(); });
    await choice(page, '맞선다');
    await snap(page, '14_combat', size);
    if (mobile) {
      await page.click('[data-action="hud"]');
      await page.screenshot({ path: path.join(OUT, size + '_15_hud_drawer.png') }); shots.push(size + '_15_hud_drawer.png');
    }
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ file: FILE, at: new Date().toISOString(), shots, errors }, null, 2));
  console.log(shots.length + ' screenshots', errors.length ? '\n' + errors.join('\n') : 'no page errors');
})();
