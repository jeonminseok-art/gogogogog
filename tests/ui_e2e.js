// 실제 브라우저(Chromium)에서 빌드된 HTML을 클릭으로 조작하는 종단 테스트. 실행: node tests/ui_e2e.js [스크린샷 폴더]
const { chromium, devices } = require('playwright'); const path = require('path'), fs = require('fs');
const FILE = 'file://' + path.join(__dirname, '..', 'DAY_ZERO_LAST_SHELTER_v11.html');
const SHOTS = process.argv[2] || path.join(__dirname, 'results'); fs.mkdirSync(SHOTS, { recursive:true });
const results = []; let cur;
function check(c, m){ cur.checks.push({ ok:!!c, msg:m }); if (!c) cur.ok = false; }
async function run(id, title, fn, ctxOpts = { viewport:{ width:1360, height:900 } }){
  cur = { id, title, ok:true, checks:[], errors:[] };
  const b = await chromium.launch(); const ctx = await b.newContext(ctxOpts); const p = await ctx.newPage();
  p.on('pageerror', e => cur.errors.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') cur.errors.push('console: ' + m.text()); }); p.on('dialog', d => d.accept());
  try { await fn(p); } catch(e){ cur.ok = false; cur.checks.push({ ok:false, msg:'예외: ' + e.message.split('\n')[0] }); await p.screenshot({ path:path.join(SHOTS, id + '_fail.png') }).catch(() => {}); }
  if (cur.errors.length){ cur.ok = false; }
  await b.close(); results.push(cur);
  console.log((cur.ok ? 'PASS' : 'FAIL') + ' ' + id + ' ' + title); for (const c of cur.checks.filter(c => !c.ok)) console.log('   ✖ ' + c.msg); for (const e of cur.errors) console.log('   ⚠ ' + e);
}
async function fresh(p, seed){
  await p.goto(FILE); await p.evaluate(s => { localStorage.clear(); newGame(s); save(); UI.dismissed = {}; closeModal(true); render(); }, seed); await p.waitForTimeout(100);
}
const S = (p, fn, arg) => p.evaluate(fn, arg);
async function clickChoice(p, text){ const el = p.locator('#choices button', { hasText:text }).first(); await el.click(); await p.waitForTimeout(80); }
async function seedWith(p, pred){ return p.evaluate(src => { const f = new Function('E', 'return (' + src + ')(E)'); for (let s = 1; s < 3000; s++){ newGame(s); if (f({ st, dayOf, minOfDay, isWeekend, absAt })) return s; } return 1; }, pred.toString()); }

(async () => {
  await run('UI-A', '일상: 독백 → 출근 클릭 → 근무 클릭 → 급여 결과 → 퇴근', async p => {
    await p.goto(FILE); const seed = await seedWith(p, E => E.dayOf(E.st.world.outbreakAt) >= 3); await fresh(p, seed);
    const mono = await p.textContent('#mono'); check(mono.length > 20, '첫 독백 표시: ' + mono.trim().slice(0, 40));
    await clickChoice(p, '출근한다');
    check((await p.textContent('#hudLoc')).includes('사무동'), 'HUD 위치가 직장으로 변경');
    check((await p.textContent('#resultCard')).includes('도착'), '행동 결과 카드에 도착·소요시간 표시');
    await clickChoice(p, '근무한다'); await p.waitForTimeout(100);
    // 부탁 사건 등이 끼어들면 선택 후 다시 근무
    const rc0 = await p.textContent('#resultCard'); check(/급여|근무/.test(rc0) || await p.locator('#choices [data-act="storyChoice"]').count() > 0, '근무 결과 카드 또는 근무 중 사건 표시');
    for (let i = 0; i < 4; i++){ const story = await p.locator('#choices [data-act="storyChoice"]').count(); if (!story) break; await p.locator('#choices [data-act="storyChoice"]').first().click(); await p.waitForTimeout(60); await clickChoice(p, '근무한다').catch(() => {}); }
    const paid = await S(p, () => st.history.journal.find(j => /급여/.test(j.text))?.text); check(!!paid, '급여 정산 기록: ' + paid);
    check((await p.textContent('#statusStrip')).includes('580,000'), '상태 띠에 통장 잔고 반영 (580,000원)');
    await clickChoice(p, '퇴근한다'); check((await p.textContent('#hudLoc')).includes('자택'), '퇴근 후 자택');
    await p.screenshot({ path:path.join(SHOTS, 'ui_a_home.png') });
  });

  await run('UI-C', '지도 [도시] 탭 → 하천시 선택 → 경로 카드에서 출발 → 이동 화면 → 도착 → [건물] 탭', async p => {
    await p.goto(FILE); const seed = await seedWith(p, E => E.dayOf(E.st.world.outbreakAt) >= 8); await fresh(p, seed);
    await p.click('#dock [data-open="map"]'); await p.waitForTimeout(80);
    await p.click('svg .citynode >> text=하천시'); await p.waitForTimeout(80);
    check(await p.locator('.route-card', { hasText:'국도 5호선' }).count() === 1, '북령→하천 경로 카드 표시 (국도 5호선 등)');
    await p.screenshot({ path:path.join(SHOTS, 'ui_c_map_city.png') });
    await p.locator('.route-card', { hasText:'국도 5호선' }).locator('button', { hasText:'차량' }).click(); await p.waitForTimeout(100);
    check((await p.textContent('#modtitle')).includes('국도 5호선'), '이동 화면 자동 표시');
    await p.screenshot({ path:path.join(SHOTS, 'ui_c_travel.png') });
    for (let i = 0; i < 40; i++){
      const done = await S(p, () => !st.player.travel); if (done) break;
      const blocking = await S(p, () => blockingModal());
      if (blocking && blocking !== 'travel'){ await S(p, () => { st.player.hp = 100; }); const btns = p.locator('#modbody .v7-actiongrid button:not([disabled]), #modbody .choicepanel button:not([disabled])'); if (await btns.count()) await btns.first().click(); else await p.click('#closeMod'); await p.waitForTimeout(60); continue; }
      if (await p.locator('#overlay.show').count() === 0) await p.click('#dock [data-open="map"]').catch(() => {});
      const step = p.locator('#modbody [data-act="travelStep"]:not([disabled])');
      if (await step.count()) await step.first().click(); else { const any = p.locator('#modbody .v7-actiongrid button:not([disabled])'); if (await any.count()) await any.first().click(); else await S(p, () => { st.events.travelEvent = null; render(); }); }
      await p.waitForTimeout(60);
    }
    check(await S(p, () => st.player.loc.city === 'HACHEON' && !st.player.travel), '하천시 도착');
    await p.click('#closeMod').catch(() => {}); check((await p.textContent('#hudLoc')).includes('하천시'), 'HUD: 하천시');
    await p.click('#dock [data-open="map"]'); await p.click('[data-set*="bld"]'); await p.waitForTimeout(80);
    const names = await p.locator('.bcard h4').allTextContents(); check(names.some(n => n.includes('스타몰')) && !names.some(n => n.includes('북령 종합병원')), '[건물] 탭: 하천시 건물만 표시 (' + names.length + '곳)');
    await p.click('.chips button:has-text("북령시")'); await p.waitForTimeout(60);
    check(await p.locator('.bcard [data-act="moveTo"]').count() === 0, '다른 도시(북령시) 건물에는 이동 버튼 없음');
    check((await p.textContent('#modbody')).includes('먼저 이동해야'), '다른 도시 건물 접근 안내 표시');
    await p.screenshot({ path:path.join(SHOTS, 'ui_c_buildings.png') });
  });

  await run('UI-D', '이동 중 새로고침(저장→불러오기) 후 같은 위치에서 이동 화면 복원', async p => {
    await p.goto(FILE); const seed = await seedWith(p, E => E.dayOf(E.st.world.outbreakAt) >= 8); await fresh(p, seed);
    await S(p, () => { runAction('depart', { rid:'R4', mode:'car' }); }); await p.waitForTimeout(60);
    await p.locator('#modbody [data-act="travelStep"]').first().click().catch(() => {}); await p.waitForTimeout(60);
    const before = await S(p, () => ({ km:st.player.travel?.km, rid:st.player.travel?.rid, m:st.clock.m }));
    await p.reload(); await p.waitForTimeout(250);
    const after = await S(p, () => ({ km:st.player.travel?.km, rid:st.player.travel?.rid, m:st.clock.m }));
    check(before.rid === 'R4' && after.rid === 'R4' && after.km === before.km && after.m === before.m, '새로고침 후 경로·km·시각 동일 (' + JSON.stringify(after) + ')');
    check((await p.textContent('#modtitle')).includes('백산로'), '이동 화면 자동 복원');
  });

  await run('UI-E', '통신 화면에서 기사 읽기 → 정보 수첩 반영', async p => {
    await p.goto(FILE); await fresh(p, 77);
    await S(p, () => { st.world.started = true; st.world.startedAt = st.clock.m; st.cities.BUKRYEONG.I = .2; st.cities.BUKRYEONG.stage = 6; governmentUpdate('BUKRYEONG'); routeHour('R1'); render(); });
    await p.click('#dock [data-open="comm"]'); await p.waitForTimeout(80);
    const target = await S(p, () => st.news.items.find(x => x.claims.some(c => c.t === 'route' && c.id === 'R1') && canRead(x))?.id);
    check(!!target, '도로 정보가 담긴 기사 존재');
    await p.locator('.articlecard[data-set*="' + target + '"]').click(); await p.waitForTimeout(60);
    await p.locator('#modbody [data-act="readNews"]').click(); await p.waitForTimeout(80);
    check((await p.textContent('#modbody')).includes('읽음'), '읽음 표시');
    await p.click('#dock [data-open="notebook"]').catch(async () => { await p.click('#closeMod'); await p.click('#dock [data-open="notebook"]'); }); await p.waitForTimeout(80);
    const nb = await p.textContent('#modbody'); check(/국도 5호선[\s\S]*통제/.test(nb), '정보 수첩 도로 항목에 "통제" 반영');
    await p.screenshot({ path:path.join(SHOTS, 'ui_e_notebook.png') });
  });

  await run('UI-G', '사태 발생 → 긴급 화면 선택 → 거점 화면 8단계 → 구역 확보', async p => {
    await p.goto(FILE); const seed = await seedWith(p, E => E.dayOf(E.st.world.outbreakAt) >= 3); await fresh(p, seed);
    await S(p, () => { st.world.outbreakAt = st.clock.m + 5; render(); });
    await p.locator('#quick [data-act="rest"]').click(); await p.waitForTimeout(120);
    check((await p.textContent('#modtitle')).includes('감염 사태'), '긴급 상황 화면 자동 표시');
    await p.screenshot({ path:path.join(SHOTS, 'ui_g_crisis.png') });
    await p.locator('#modbody .v7-actiongrid button').first().click(); await p.waitForTimeout(100);
    await S(p, () => { for (const r of Object.values(st.buildings.HOME.rooms)) r.infected = 0; st.events.current = null; render(); });
    await p.click('#closeMod').catch(() => {});
    await p.click('#dock [data-open="base"]'); await p.waitForTimeout(80);
    check((await p.textContent('#modbody')).includes('확보 절차'), '거점 확보 절차 화면');
    await p.locator('#modbody [data-act="secureRoom"]').first().click(); await p.waitForTimeout(100);
    check(await S(p, () => st.bases.HOME.designated), '자택 거점 확보 완료');
    check((await p.textContent('#modbody')).includes('방어력'), '거점 운영 화면 표시');
    await p.screenshot({ path:path.join(SHOTS, 'ui_g_base.png') });
    // 다른 건물: 조사 없이 확보 불가 → 버튼 비활성
    await S(p, () => { st.player.loc = { city:'BUKRYEONG', b:'MART', room:null }; render(); });
    await p.click('#dock [data-open="base"]').catch(async () => { await p.click('#closeMod'); await p.click('#dock [data-open="base"]'); }); await p.waitForTimeout(80);
    const dis = await p.locator('#modbody [data-act="secureRoom"]').first().isDisabled(); check(dis, '조사 전 대형마트 구역 확보 버튼 비활성');
  });

  await run('UI-K', '조우 → 전투 화면 → 공격으로 제압 → 결과', async p => {
    await p.goto(FILE); await fresh(p, 31);
    await S(p, () => { st.world.started = true; st.world.startedAt = st.clock.m; startEncounter({ kind:'zombie', source:'move', b:'HOME', count:1 }); render(); });
    await p.waitForTimeout(80); check((await p.textContent('#modtitle')).includes('조우'), '조우 화면');
    await p.screenshot({ path:path.join(SHOTS, 'ui_k_encounter.png') });
    await p.locator('#modbody button', { hasText:'맞서 싸운다' }).click(); await p.waitForTimeout(80);
    check((await p.textContent('#modtitle')).includes('전투'), '전투 화면 전환');
    await p.screenshot({ path:path.join(SHOTS, 'ui_k_combat.png') });
    for (let i = 0; i < 25; i++){ if (!await S(p, () => !!st.events.combat)) break; await S(p, () => { st.player.hp = 100; }); await p.locator('#modbody [data-act="fight"]').first().click(); await p.waitForTimeout(40); }
    check(await S(p, () => !st.events.combat && !st.events.encounter), '전투 종료');
    check(await S(p, () => st.history.stats.kills >= 1 || st.history.journal.some(j => /도주|빠져나왔/.test(j.text))), '결과가 기록됨 (제압 또는 이탈)');
  });

  await run('UI-M', '모바일(iPhone 13): 가로 넘침 없음 · 지도 건물 탭에서 이동 · 모달 닫기', async p => {
    await p.goto(FILE); const seed = await seedWith(p, E => E.dayOf(E.st.world.outbreakAt) >= 3); await fresh(p, seed);
    const sw = await S(p, () => [document.documentElement.scrollWidth, innerWidth]); check(sw[0] <= sw[1], '가로 스크롤 없음 ' + sw);
    await p.click('#dock [data-open="map"]'); await p.click('[data-set*="bld"]'); await p.waitForTimeout(80);
    await p.locator('.bcard', { hasText:'북령 대형마트' }).locator('[data-act="moveTo"]').click(); await p.waitForTimeout(100);
    check(await S(p, () => st.player.loc.b === 'MART'), '모바일에서 건물 이동');
    const bh = await p.locator('#dock button').first().boundingBox(); check(bh.height >= 40, '하단 메뉴 버튼 높이 ' + Math.round(bh.height) + 'px');
    await p.click('#closeMod'); check(await p.locator('#overlay.show').count() === 0, '모달 닫기');
    await p.screenshot({ path:path.join(SHOTS, 'ui_m_mobile.png') });
  }, { ...devices['iPhone 13'] });

  await run('UI-L', '이전 버전 저장(v1.0 localStorage) 자동 변환 후 실행', async p => {
    const old = fs.readFileSync(path.join(__dirname, 'fixtures', 'v10_save_post.json'), 'utf8');
    await p.context().addInitScript(o => { if (!sessionStorage.getItem('seeded')){ localStorage.clear(); localStorage.setItem('dayzero_last_shelter_v10', o); sessionStorage.setItem('seeded', '1'); } }, old);
    await p.goto(FILE); await p.waitForTimeout(250);
    check(await S(p, () => st.meta.migratedFrom === 'v10'), '부팅 시 v10 저장 감지·변환');
    check(await S(p, () => st.bases.OFFICE?.designated === true), '이전 거점(사무동) 유지');
    check((await p.textContent('#recent')).includes('변환'), '변환 안내가 일지에 기록');
    check(await S(p, () => !!localStorage.getItem('dayzero_last_shelter_v11')), '새 형식(v11)으로 저장됨');
  });

  fs.writeFileSync(path.join(__dirname, 'results', 'ui_e2e.json'), JSON.stringify(results, null, 1));
  const f = results.filter(r => !r.ok); console.log('\n' + (results.length - f.length) + '/' + results.length + ' UI tests passed'); process.exitCode = f.length ? 1 : 0;
})();
