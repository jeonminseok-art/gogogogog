// 시나리오 테스트 A~H (엔진 실행 기반). 실행: node tests/scenarios.js  → tests/results/scenarios.json
const fs = require('fs'), path = require('path');
const { loadEngine } = require('./load_engine');
const { invariants } = require('./autoplay');
const { strategic } = require('./strategic_bot');
const results = []; let cur = null;
function test(id, title, fn){ cur = { id, title, checks:[], ok:true, notes:[] }; const t0 = Date.now(); try { fn(); } catch(e){ cur.ok = false; cur.checks.push({ ok:false, msg:'예외: ' + e.stack.split('\n').slice(0, 3).join(' | ') }); } cur.ms = Date.now() - t0; results.push(cur); console.log((cur.ok ? 'PASS' : 'FAIL') + ' ' + id + ' ' + title + ' (' + cur.ms + 'ms)'); for (const c of cur.checks.filter(c => !c.ok)) console.log('   ✖ ' + c.msg); }
function check(cond, msg){ cur.checks.push({ ok:!!cond, msg }); if (!cond) cur.ok = false; return !!cond; }
function note(m){ cur.notes.push(m); }
function fresh(seed){ const E = loadEngine(); E.HOOK.toast = m => (E._toasts = E._toasts || []).push(m); E.newGame(seed); return E; }
function findSeed(pred, from = 1){ for (let s = from; s < from + 4000; s++){ const E = loadEngine(); E.HOOK.toast = () => {}; E.newGame(s); if (pred(E)) return s; } throw new Error('seed not found'); }
function resolveBlocking(E, prefer = {}){
  const st = E.st; let guard = 0;
  while (guard++ < 60){
    const ev = st.events;
    if (ev.crisis){ const o = E.crisisOptions(); E.runAction('crisisChoice', { c:(o.find(x => x.c === prefer.crisis) || o[0]).c }); continue; }
    if (ev.combat){ E.runAction('fight', { c:st.player.hp < 50 ? 'flee' : 'attack' }); continue; }
    if (ev.encounter){ E.runAction('encChoice', { c:prefer.enc || 'hide' }); continue; }
    if (ev.night){ E.runAction('nightChoice', { c:'hide' }); continue; }
    if (ev.current){ E.runAction('storyChoice', { i:prefer.story ?? 0 }); continue; }
    if (st.ending && !st.ending.final){ E.runAction('endingChoice', { c:'continue' }); continue; }
    break;
  }
}
function keepAlive(E){ const p = E.st.player; p.hunger = Math.min(p.hunger, 30); p.thirst = Math.min(p.thirst, 30); p.fatigue = Math.min(p.fatigue, 40); p.hp = Math.max(p.hp, 80); p.bleeding = 0; }
function travelUntilArrive(E, maxSteps = 80, onEvent){
  const st = E.st; let n = 0;
  while (st.player.travel && n++ < maxSteps){
    keepAlive(E); resolveBlocking(E);
    if (st.events.travelEvent){ const e = st.events.travelEvent; if (onEvent && onEvent(e) === 'stop') return 'stopped';
      const c = { checkpoint:'cp_pass', block:'walkpast', snow:'walkpast', fuel:'gascan', breakdown:'continue', accident:'ignore', convoy:'wait', roadside:'ignore', roadside_pre:'ignore', closed:'closed_pass' }[e.kind];
      if (e.kind === 'breakdown'){ E.runAction('abandonCar'); continue; }
      if (e.kind === 'fuel' && !E.nearby('gas')){ E.runAction('abandonCar'); continue; }
      const r = E.runAction('travelChoice', { c }); if (st.events.travelEvent === e && e.tried.length > 1){ E.runAction('travelTurnBack'); }
      continue; }
    E.runAction('travelStep');
  }
  return st.player.travel ? 'timeout' : 'arrived';
}

/* ================= A. 일상생활 ================= */
test('A', '일상생활: 자택 시작 → 독백 → 출근 → 동료 대화 → 근무 → 급여 → 퇴근 → 귀가', () => {
  const seed = findSeed(E => E.st.world.outbreakAt > E.absAt(3, 0, 0));
  const E = fresh(seed), st = E.st;
  check(st.player.loc.b === 'HOME' && E.dayOf() === 0 && E.hourOf() === 8, 'DAY 0 08:00 자택에서 시작');
  const mono = E.situationMonologue(); check(typeof mono === 'string' && mono.length > 5, '첫 독백 표시: "' + mono + '"');
  const bank0 = st.player.bank, fuel0 = st.vehicles.car.fuel;
  let r = E.runAction('moveTo', { b:'OFFICE' }); check(r.ok && st.player.loc.b === 'OFFICE', '출근(직장 이동) 성공');
  check(st.clock.m > 0 && st.vehicles.car.fuel < fuel0, '이동 시간 경과(' + st.clock.m + '분)·연료 소모(' + (fuel0 - st.vehicles.car.fuel).toFixed(2) + 'L)');
  check(E.npcsAt('OFFICE').length === 0, '08:16 — 동료들은 아직 출근 전 (NPC 일정 08:50)');
  E.runAction('rest', { hours:1 }); resolveBlocking(E);
  const here = E.npcsAt('OFFICE').map(n => n.id); check(['yun','tae','soo'].every(id => here.includes(id)), '근무 시간 동료 3명이 사무실에 있음: ' + here.join(','));
  const log0 = st.intel.log.length; const tr0 = st.npcs.yun.trust;
  r = E.runAction('talk', { id:'yun', topic:'routine' }); check(r.ok && st.intel.log.length === log0 + 1, '박지연과 대화 → 정보 수첩 기록 1건');
  r = E.runAction('talk', { id:'yun', topic:'routine' }); check(!r.ok, '같은 단계의 같은 주제는 반복 불가: "' + (r.msg || '') + '"');
  check(st.npcs.yun.trust - tr0 <= 1, '대화만으로 신뢰가 크게 오르지 않음 (변화 ' + (st.npcs.yun.trust - tr0) + ')');
  r = E.runAction('work'); resolveBlocking(E);
  if (st.player.loc.b === 'OFFICE' && !st.work.paid[0]) { r = E.runAction('work'); resolveBlocking(E); }
  check(st.work.paid[0] > 0 && st.player.bank > bank0, '근무 완료 후 급여 지급: ' + (st.player.bank - bank0) + '원');
  check(E.hourOf() >= 18, '근무가 실제 시간을 소모 (현재 ' + E.stamp() + ')');
  const bank1 = st.player.bank; r = E.runAction('work'); check(!r.ok && st.player.bank === bank1, '같은 날 급여 중복 지급 차단: "' + (r.msg || '') + '"');
  r = E.runAction('moveTo', { b:'HOME' }); check(r.ok && st.player.loc.b === 'HOME', '퇴근·귀가');
  const npcHome = st.npcs.tae.loc.b; check(npcHome === 'TAE_HOME', '퇴근 후 NPC 귀가 (김태훈 위치: ' + npcHome + ')');
  // 독백 다양성: 여러 날의 아침·저녁 독백
  const monos = new Set(); for (let i = 0; i < 6; i++){ E.runAction('sleep', { hours:8 }); resolveBlocking(E); keepAlive(E); monos.add(E.situationMonologue()); E.runAction(i % 2 ? 'moveTo' : 'rest', i % 2 ? { b:i % 4 === 1 ? 'MART' : 'HOME' } : { hours:4 }); resolveBlocking(E); monos.add(E.situationMonologue()); }
  check(monos.size >= 5, '독백 다양성: 12회 중 서로 다른 독백 ' + monos.size + '종');
});

/* ================= B. 무작위 감염 발생 ================= */
test('B', '감염 발생 시점 무작위성 · 근무 중 중단 · 사전 재난 이벤트 차단', () => {
  const days = {}; let minM = Infinity, maxM = -Infinity;
  for (let s = 1; s <= 60; s++){ const E = loadEngine(); E.HOOK.toast = () => {}; E.newGame(s * 9973); const d = E.dayOf(E.st.world.outbreakAt); days[d] = (days[d] || 0) + 1; minM = Math.min(minM, E.st.world.outbreakAt); maxM = Math.max(maxM, E.st.world.outbreakAt); }
  check(Object.keys(days).every(d => d >= 0 && d <= 10), '60개 시드 모두 DAY 0~10: ' + JSON.stringify(days));
  check(Object.keys(days).length >= 8, '날짜가 고르게 분포 (' + Object.keys(days).length + '개 날짜)');
  // 근무 중 사태 발생
  const seed = findSeed(E => { const m = E.st.world.outbreakAt, d = E.dayOf(m), mi = E.minOfDay(m); return d === 1 && mi > 600 && mi < 1020 && !E.isWeekend(m); });
  const E = fresh(seed), st = E.st; const ob = st.world.outbreakAt;
  E.runAction('sleep', { hours:8 }); resolveBlocking(E); E.runAction('rest', { hours:8 }); resolveBlocking(E); E.runAction('sleep', { hours:7 }); resolveBlocking(E);
  while (E.dayOf() < 1){ E.runAction('rest', { hours:1 }); resolveBlocking(E); }
  if (E.minOfDay() > 520){ /* 이미 지났으면 다시 */ }
  E.runAction('moveTo', { b:'OFFICE' }); resolveBlocking(E);
  check(st.player.loc.b === 'OFFICE' && !st.world.started, 'DAY 1 출근 완료, 아직 사태 전 (' + E.stamp() + ', 발생 예정 ' + E.stamp(ob) + ')');
  for (const k of ['favor_tae','favor_yun','favor_soo','hosp_soo']) st.events.seen[k] = { count:1, first:0, lastAt:0 }; // 이 테스트에선 부탁 이벤트 제외
  const r = E.runAction('work');
  check(r.ctx.interrupted === 'outbreak', '근무 중 사태 발생으로 근무 중단 (interrupted=' + r.ctx.interrupted + ')');
  check(st.clock.m === ob, '정확히 발생 시각에 멈춤 (' + E.stamp() + ' = ' + E.stamp(ob) + ')');
  check(!st.work.paid[1], '중단된 근무는 급여 미정산');
  check(st.events.crisis && st.events.crisis.ctx === 'work', '직장 기준 긴급 상황 생성 (ctx=' + (st.events.crisis && st.events.crisis.ctx) + ')');
  check((st.events.crisis.present || []).length >= 2, '함께 있던 동료가 기록됨: ' + st.events.crisis.present.join(','));
  check(E.crisisOptions().some(o => o.c === 'stairs'), '직장 상황 전용 선택지(동료와 비상계단 대피) 제공');
  check(st.world.started && st.cities[st.world.originCity].I > 0, '발생 도시 감염 시작');
  // 사태 이전에는 사후 재난 이벤트가 없어야 한다
  const E2 = fresh(findSeed(E => E.dayOf(E.st.world.outbreakAt) >= 8)), s2 = E2.st; let night = 0, enc = 0, inf = 0;
  for (let i = 0; i < 40 && !s2.world.started; i++){ const r2 = E2.runAction(i % 3 ? 'sleep' : 'moveTo', i % 3 ? { hours:8 } : { b:i % 2 ? 'MART' : 'HOME' }); if (s2.events.night) night++; if (s2.events.encounter) enc++; if (Object.values(s2.buildings).some(b => b.infestation > 0)) inf++; keepAlive(E2); resolveBlocking(E2); }
  check(night === 0 && enc === 0 && inf === 0, '사태 이전 40회 행동 동안 침입·야간 습격·감염자 조우 0건 (야간 ' + night + ', 조우 ' + enc + ', 감염자 ' + inf + ')');
  const saved = JSON.parse(JSON.stringify(st)); const E3 = loadEngine(); E3.st = E3.ensureState(saved);
  check(E3.st.world.outbreakAt === ob, '저장·불러오기 후 감염 발생 시각 불변');
});

/* ================= C. 도시 이동 ================= */
test('C', '북령시 → 하천시 이동 · 연료·시간 · 하천시 건물 · 북령 건물 접근 차단 · 귀환', () => {
  const E = fresh(findSeed(E => E.dayOf(E.st.world.outbreakAt) >= 9)), st = E.st;
  const m0 = st.clock.m, f0 = st.vehicles.car.fuel;
  check(E.departReason('R1', 'car') === null, '국도 5호선 차량 출발 가능');
  let r = E.runAction('depart', { rid:'R1', mode:'car' }); check(r.ok && st.player.travel, '출발 → 이동 상태 진입');
  const legs = []; const res = travelUntilArrive(E, 80, e => { legs.push(e.kind); });
  check(res === 'arrived', '하천시 도착 (' + res + ', 사건: ' + (legs.join(',') || '없음') + ')');
  check(st.player.loc.city === 'HACHEON', '현재 도시 = 하천시 (' + st.player.loc.city + '/' + st.player.loc.b + ')');
  check(st.clock.m - m0 >= 30, '이동 시간 경과 ' + (st.clock.m - m0) + '분');
  check(st.vehicles.car.fuel < f0 || st.vehicles.car.at.rid, '연료 소모 ' + (f0 - st.vehicles.car.fuel).toFixed(1) + 'L');
  const bl = E.mainChoices(); check(bl.length > 0, '하천시 메인 선택지 표시');
  const hcB = Object.keys(E.B).filter(b => E.B[b].city === 'HACHEON'); check(hcB.includes('HC_MALL') && hcB.includes('HC_HOSP'), '하천시 건물 목록: ' + hcB.join(','));
  r = E.runAction('moveTo', { b:'HOSP' }); check(!r.ok && /다른 도시/.test(r.msg), '북령 종합병원 즉시 접근 차단: "' + r.msg + '"');
  r = E.runAction('moveTo', { b:'HC_MALL' }); resolveBlocking(E); check(st.player.loc.b === 'HC_MALL', '하천시 내부 이동 가능 (스타몰)');
  const carHere = st.vehicles.car.at.b; r = E.runAction('depart', { rid:'R1', mode:st.vehicles.car.at.b ? 'car' : 'walk' });
  check(r.ok, '하천시 → 북령시 출발 (차량 위치 ' + carHere + ')');
  const res2 = travelUntilArrive(E); check(res2 === 'arrived' && st.player.loc.city === 'BUKRYEONG', '북령시 귀환 (' + st.player.loc.b + ')');
});

/* ================= D. 도로 봉쇄 · 우회 · 이동 중 저장 ================= */
test('D', '도로 차단 → 통행 제한 → 우회로 갈아타기 → 이동 중 저장/불러오기', () => {
  const E = fresh(findSeed(E => E.dayOf(E.st.world.outbreakAt) >= 9)), st = E.st;
  E.runAction('depart', { rid:'R1', mode:'car' });
  st.routes.R1.block = { km:22, reason:'테스트 — 다중 추돌로 전 차로 차단', clearable:false, until:st.clock.m + 5000, since:st.clock.m }; st.routes.R1.status = 'blocked';
  let guard = 0; while (!st.events.travelEvent && st.player.travel && guard++ < 10){ E.runAction('travelStep'); resolveBlocking(E); if (st.events.travelEvent && st.events.travelEvent.kind !== 'block'){ E.runAction('travelChoice', { c:'ignore' }); st.events.travelEvent = null; } }
  const e = st.events.travelEvent; check(e && e.kind === 'block', '차단 지점에서 정지 (' + (e && E.travelEventTitle(e)) + ')');
  check(Math.abs(st.player.travel.km - 22) < .5, '정지 위치 22km (' + st.player.travel.km.toFixed(1) + ')');
  const iv = E.routeIntel('R1'); check(iv.status === 'blocked' && iv.rel === 100, '현장 관측으로 지도 정보 갱신 (' + iv.label + ', 신뢰 ' + iv.rel + ')');
  let r = E.runAction('travelStep'); check(!r.ok || st.player.travel.km <= 22.01, '차단 구간은 그대로 통과 불가');
  // 이동 중 저장 → 불러오기
  const snap = JSON.stringify(st); const E2 = loadEngine(); E2.HOOK.toast = () => {}; E2.st = E2.ensureState(JSON.parse(snap));
  check(E2.st.player.travel && E2.st.player.travel.rid === 'R1' && Math.abs(E2.st.player.travel.km - st.player.travel.km) < 1e-9 && E2.st.events.travelEvent.kind === 'block', '불러온 뒤 동일 경로·위치·사건 유지 (' + E2.st.player.travel.km.toFixed(1) + 'km)');
  check(E2.st.vehicles.car.at.rid === 'R1', '차량도 경로 위에 유지');
  // 우회로: R1 19km ↔ R2 29km 연결로
  const dets = E2.detourOptions(); check(dets.some(x => x.other === 'R2' && x.known), '알려진 우회로 제시: ' + dets.map(x => x.other + (x.known ? '' : '(미확인)')).join(','));
  r = E2.runAction('travelChoice', { c:'detour', to:'R2' }); check(r.ok && E2.st.player.travel.rid === 'R2', '강변 지방도로 갈아탐 (현재 ' + E2.st.player.travel.rid + ' ' + E2.st.player.travel.km.toFixed(0) + 'km)');
  const res = travelUntilArrive(E2); check(res === 'arrived' && E2.st.player.loc.city === 'HACHEON', '우회로로 하천시 도착 (' + E2.st.player.loc.b + ')');
  // 숨겨진 경로: 김태훈의 정보 없이는 R5 미확인
  check(!E2.routeKnown('R5'), '숨겨진 경로(R5)는 정보 없이는 지도에 없음');
  r = E2.runAction('depart', { rid:'R5', mode:'walk' }); check(!r.ok, '모르는 경로로 출발 불가: "' + r.msg + '"');
  // 통제(정부) 도로: 간선도로 광역 교통 제한 → 통행증 필요
  const E3 = fresh(findSeed(E => E.dayOf(E.st.world.outbreakAt) >= 9)); const s3 = E3.st; s3.world.started = true; s3.world.startedAt = s3.clock.m; s3.cities.HACHEON.I = .1; s3.cities.HACHEON.stage = 7; E3.routeHour('R1');
  check(s3.routes.R1.status === 'closed', '하천시 7단계 → 국도 5호선 실제 상태 통제 (' + s3.routes.R1.status + ')');
  E3.runAction('depart', { rid:'R1', mode:'car' }); let g = 0; while (s3.player.travel && !s3.events.travelEvent && g++ < 8){ E3.runAction('travelStep'); s3.events.crisis = null; }
  check(s3.events.travelEvent && s3.events.travelEvent.kind === 'closed', '통제선에서 정지 (' + (s3.events.travelEvent && s3.events.travelEvent.kind) + ')');
  r = E3.runAction('travelChoice', { c:'closed_pass' }); check(s3.events.travelEvent && /통행증/.test(s3.lastResult.lines.join(' ')), '통행증 없으면 통과 불가');
  s3.player.inv.pass = 1; r = E3.runAction('travelChoice', { c:'closed_pass' }); check(!s3.events.travelEvent, '통행증 제시 후 통과');
});

/* ================= E. 정보와 실제 세계 ================= */
test('E', '뉴스로 도로 통제 습득 → 지도 마지막 확인 갱신 → 시간 경과 시 오래된 정보 표시 · 통신 장애', () => {
  const E = fresh(findSeed(E => E.dayOf(E.st.world.outbreakAt) >= 2)), st = E.st;
  E.runAction('sleep', { hours:8 }); resolveBlocking(E);
  st.world.started = true; st.world.startedAt = st.clock.m; st.cities.BUKRYEONG.I = .2; st.cities.BUKRYEONG.stage = 6;
  const before = E.routeIntel('R1'); check(before.status === 'open', '실제 통제 전 알려진 상태: ' + before.label + ' (' + before.source + ')');
  E.governmentUpdate('BUKRYEONG'); E.routeHour('R1');
  check(st.routes.R1.status === 'closed', '실제 세계: 국도 5호선 통제됨');
  check(E.routeIntel('R1').status === 'open', '읽기 전에는 플레이어 지식이 바뀌지 않음 (실제/지식 분리)');
  const art = st.news.items.find(x => x.claims.some(c => c.t === 'route' && c.id === 'R1' && c.status === 'closed'));
  check(!!art, '도로 통제를 다룬 기사 생성: "' + (art && art.title) + '" [' + (art && art.channel) + ']');
  check(art && art.body.split('\n\n').length >= 2, '기사 본문 여러 문단 (' + (art && art.body.split('\n\n').length) + '문단)');
  const sig = E.signals(); note('신호: ' + JSON.stringify(sig));
  const r = E.readNewsItem(art.id); check(r.ok, '기사 읽기 성공');
  const after = E.routeIntel('R1'); check(after.status === 'closed' && after.rel === art.rel, '지도 정보 갱신: ' + after.label + ' · ' + after.source + ' · 신뢰 ' + after.rel);
  check(!after.stale, '방금 받은 정보는 최신');
  E.runAction('rest', { hours:4 }); resolveBlocking(E); E.runAction('rest', { hours:4 }); resolveBlocking(E);
  const later = E.routeIntel('R1'); check(later.stale, '8시간 후 "오래된 정보" 표시 (' + later.age + ')');
  // 통신 장애: 인터넷이 끊기면 새 인터넷 기사를 못 읽는다, 라디오는 가능
  st.cities.BUKRYEONG.internet = 10; st.cities.BUKRYEONG.mobile = 10;
  const web = E.pushNews({ key:'t-web', channel:'web', city:'BUKRYEONG', title:'테스트 인터넷 기사', paras:['a','b'], claims:[] });
  check(!E.canRead(web), '지역 인터넷 두절 시 새 인터넷 기사 수신 불가');
  const sms = E.pushNews({ key:'t-sms', channel:'sms', city:'BUKRYEONG', title:'테스트 재난문자', paras:['a'], claims:[] }); check(sms.missed && !sms.received, '이동통신 두절 시 재난문자 미수신');
  st.player.inv.radio = 1; st.player.radioCharge = 50; const rad = E.pushNews({ key:'t-rad', channel:'radio', city:'BUKRYEONG', title:'테스트 라디오', paras:['a','b'], claims:[] });
  check(E.canRead(rad), '라디오는 장비와 배터리가 있으면 수신 가능');
  const forumOld = E.pushNews({ key:'t-forum', channel:'forum', city:'BUKRYEONG', title:'북령 커뮤니티 글', paras:['a'], claims:[] });
  // 위성: 해외 보도만 가능, 국내 지역 커뮤니티는 여전히 불가
  const b = st.bases.HOME; b.installed.satellite = true; b.devices.satellite = true; b.battery = 400; b.batteryCap = 500;
  check(E.signals().sat, '위성 단말·전원 확보 시 위성망 사용 가능');
  check(!E.canRead(forumOld), '위성 연결로도 끊긴 국내 지역 커뮤니티는 살아나지 않음');
  const r2 = E.runAction('commCheck', { ch:'sat' }); const satItem = st.news.items.find(x => x.channel === 'sat');
  check(r2.ok && satItem && E.canRead(satItem), '위성으로 해외 보도 수신: "' + (satItem && satItem.title) + '"');
});

/* ================= F. NPC 기억 ================= */
function runFavor(seed, accept){
  const E = fresh(seed), st = E.st; E.HOOK.toast = () => {};
  // DAY 1 출근
  E.runAction('sleep', { hours:8 }); resolveBlocking(E); E.runAction('rest', { hours:8 }); resolveBlocking(E); E.runAction('sleep', { hours:8 }); resolveBlocking(E);
  while (E.dayOf() < 1 || E.minOfDay() < 450){ E.runAction('rest', { hours:1 }); resolveBlocking(E); }
  E.runAction('moveTo', { b:'OFFICE' });
  let favorSeen = false, guard = 0;
  while (!st.work.paid[1] && guard++ < 12){
    const r = E.runAction('work');
    if (st.events.current){ const id = st.events.current.id; if (id === 'favor_tae'){ favorSeen = true; E.runAction('storyChoice', { i:accept ? 0 : 2 }); } else E.runAction('storyChoice', { i:0 }); }
    resolveBlocking(E);
  }
  return { E, favorSeen };
}
test('F', 'NPC 기억: 김태훈 부탁 수락/거절 → 신뢰·기억 저장 → 사태 후 후속 연락 차이', () => {
  const seed = findSeed(E => { const d = E.dayOf(E.st.world.outbreakAt); return d >= 3 && d <= 5 && !E.isWeekend(E.absAt(1, 12, 0)); });
  const A1 = runFavor(seed, true), A2 = runFavor(seed, false);
  check(A1.favorSeen && A2.favorSeen, 'DAY 1 오후 김태훈의 부탁 사건 발생');
  const tA = A1.E.st.npcs.tae, tB = A2.E.st.npcs.tae;
  check(A1.E.hasMem('tae', 'covered_shift'), '수락 + 퇴근 후 연장 근무 → "covered_shift" 기억 저장');
  check(A2.E.hasMem('tae', 'declined_shift'), '거절 → "declined_shift" 기억 저장');
  check(tA.trust > tB.trust + 10, '신뢰 차이: 수락 ' + tA.trust + ' / 거절 ' + tB.trust);
  check(A1.E.st.npcs.tae.loc.b !== 'OFFICE' || A1.E.hourOf() >= 18, '약속한 날 김태훈은 일찍 퇴근 (16시)');
  const saved = JSON.parse(JSON.stringify(A1.E.st)); const E3 = loadEngine(); E3.st = E3.ensureState(saved); check(E3.hasMem('tae', 'covered_shift'), '저장·불러오기 후 기억 유지');
  // 사태 발생까지 진행 후 후속 연락
  for (const X of [A1, A2]){ const E = X.E, st = E.st; let g = 0; while (!st.world.started && g++ < 200){ keepAlive(E); E.runAction('rest', { hours:4 }); resolveBlocking(E, { crisis:'lock' }); } let h = 0; while (h++ < 12){ keepAlive(E); E.runAction('rest', { hours:1 }); resolveBlocking(E); } }
  const msgA = A1.E.st.news.items.find(x => x.key === 'msg-tae'), msgB = A2.E.st.news.items.find(x => x.key === 'msg-tae');
  check(!!msgA && !msgB, '사태 후: 도움 받은 김태훈만 우회로 문자 발송 (수락 ' + !!msgA + ' / 거절 ' + !!msgB + ')');
  check(A1.E.routeKnown('R5') && !A2.E.routeKnown('R5'), '그 결과 산업단지 뒷길(R5)이 수락한 플레이에서만 지도에 표시');
  note('수락 플레이 김태훈 상태: ' + tA.status + ' / 위치 ' + tA.loc.b);
});

/* ================= G. 거점 확보 ================= */
test('G', '거점: 사태 전 불가 → 조사 없이 불가 → 8단계 완료 후 확보 → 시설 자원 소비', () => {
  const E = fresh(findSeed(E => E.dayOf(E.st.world.outbreakAt) >= 4)), st = E.st;
  E.runAction('moveTo', { b:'OFFICE' });
  let r = E.runAction('secureRoom', { room:'OFFICE_R0' }); check(!r.ok && /사태가 시작된 뒤/.test(r.msg), '사태 전 거점화 불가: "' + r.msg + '"');
  let g = 0; while (!st.world.started && g++ < 300){ keepAlive(E); E.runAction('rest', { hours:2 }); resolveBlocking(E, { crisis:'stairs' }); }
  resolveBlocking(E, { crisis:'stairs' });
  if (st.player.loc.b !== 'OFFICE'){ E.runAction('moveTo', { b:'OFFICE' }); resolveBlocking(E); }
  check(st.world.started, '사태 발생 (' + E.stamp(st.world.startedAt) + ')');
  st.buildings.OFFICE.surveyed = false; st.buildings.OFFICE.structure = false;
  r = E.runAction('secureRoom', { room:'OFFICE_R0' }); check(!r.ok && /현장 조사/.test(r.msg), '조사 없이 확보 불가: "' + r.msg + '"');
  const room = st.buildings.OFFICE.rooms.OFFICE_R0;
  E.runAction('survey'); E.runAction('structure'); keepAlive(E);
  E.runAction('enterRoom', { room:room.id }); resolveBlocking(E, { enc:'fight' }); keepAlive(E);
  E.runAction('investigateRoom', { room:room.id }); resolveBlocking(E, { enc:'fight' });
  let k = 0; while (room.infected > 0 && k++ < 10){ keepAlive(E); st.player.inv.noisemaker = 2; E.runAction('lure', { room:room.id }); resolveBlocking(E, { enc:'fight' }); }
  E.runAction('exploreRoom', { room:room.id }); resolveBlocking(E);
  if (room.hazard){ st.player.inv.toolkit = 1; E.runAction('fixHazard', { room:room.id }); }
  r = E.runAction('secureRoom', { room:room.id }); check(!r.ok, '정리·청소 전에는 확보 불가: "' + r.msg + '"');
  E.runAction('cleanRoom', { room:room.id }); E.runAction('checkOccupancy');
  const steps = E.claimSteps('OFFICE', room.id); note('단계: ' + steps.map(s => s[0] + (s[1] ? '✓' : '○')).join(' '));
  r = E.runAction('secureRoom', { room:room.id }); check(r.ok && st.bases.OFFICE && st.bases.OFFICE.designated, '8단계 완료 후 거점 확보 (' + (r.msg || 'ok') + ')');
  check(steps.slice(0, 7).every(s => s[1]), '1~7단계 모두 완료 상태였음');
  // 부분 확보: 다른 방은 아직
  const others = Object.values(st.buildings.OFFICE.rooms).filter(x => x.id !== room.id); check(others.every(x => !x.secured), '부분 확보: 다른 구역은 미확보 (' + others.length + '개)');
  // 시설 소비: 발전기 설치·연료·가동 → 시간 경과에 따라 연료 감소, 플레이어가 없어도
  const b = st.bases.OFFICE; st.player.inv.generator = 1; st.player.inv.gas = 2;
  r = E.runAction('install', { k:'generator' }); check(r.ok && b.gen.installed, '거점 발전기 설치');
  E.runAction('baseRes', { k:'genFuel' }); E.runAction('baseRes', { k:'genToggle' }); const f0 = b.gen.fuel;
  b.devices.light = true; b.installed.led = true;
  st.cities.BUKRYEONG.power = 5; // 정전 상황
  E.runAction('moveTo', { b:'STATION' }); resolveBlocking(E); keepAlive(E); E.runAction('rest', { hours:3 }); resolveBlocking(E);
  check(b.gen.fuel < f0, '플레이어가 다른 곳에 있어도 거점 발전기 연료 소모 (' + f0.toFixed(2) + ' → ' + b.gen.fuel.toFixed(2) + 'L)');
  check(E.buildingPower('OFFICE').gen || b.gen.fuel <= 0, '건물 전원 판정이 발전기 상태와 일치 (' + E.buildingPower('OFFICE').source + ')');
  // 같은 전원 판정 함수: 정전 + 발전기 없음 → CCTV 불가
  st.cities.BUKRYEONG.power = 5; check(!E.buildingPower('MART').any, '정전된 마트: 전원 없음 → CCTV 작동 불가 판정');
});

/* ================= H. 장기 플레이 ================= */
test('H', '장기 플레이: 전략 봇 8시드 Day 32 + 무작위 봇 8시드 — 오류·불변식·반복·저장 무결성', () => {
  const summary = [];
  for (const seed of [101, 202, 303, 404, 505, 606, 707, 808]){
    const E = loadEngine(); const P = strategic(E, seed); let n = 0; const inv = new Set(); const t0 = Date.now();
    while (E.dayOf() < 32 && n < 30000){ if (!P.step()) break; n++; if (n % 7 === 0) for (const b of invariants(E)) inv.add(b); }
    const st = E.st;
    // 반복 검사: 1회성 사건 재발생, 기사 키 중복, 독백 연속 중복
    const once = Object.entries(st.events.seen).filter(([k, v]) => !['gunEcho'].includes(k) && E.STORY[k] && v.count > 1);  // gunEcho: 새 총성마다 원인이 다른 후속 사건
    const keys = st.news.items.map(x => x.key); const dupKeys = keys.length - new Set(keys).size;
    const titles = st.news.items.filter(x => x.topic !== 'weather').map(x => x.title + '|' + x.body); const dupTitles = titles.length - new Set(titles).size;
    const journalOrder = st.history.journal.every((j, i, a) => i === 0 || a[i - 1].at >= j.at);
    const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v); const snap = JSON.stringify(st); const E2 = loadEngine(); E2.st = E2.ensureState(JSON.parse(snap)); const same = canon(E2.st) === canon(JSON.parse(snap)) && JSON.stringify(E2.st) === snap;
    summary.push({ seed, day:E.dayOf(), alive:st.player.alive, cause:st.ending?.cause || '', steps:n, inv:[...inv].slice(0, 3), errors:P.errors.length, onceRepeat:once.map(x => x[0]), dupKeys, dupTitles, journalOrder, saveRoundtrip:same, ms:Date.now() - t0,
      stages:Object.fromEntries(['BUKRYEONG','HACHEON','BAEKSAN','DOUNSAN'].map(c => [c, E.stageLabel(st.cities[c])])) });
  }
  for (const s of summary){ check(s.errors === 0, 'seed ' + s.seed + ' 실행 오류 0'); check(!s.inv.length, 'seed ' + s.seed + ' 불변식 위반 없음 ' + s.inv.join(';')); check(!s.onceRepeat.length, 'seed ' + s.seed + ' 1회성 사건 재발생 없음 ' + s.onceRepeat); check(s.dupKeys === 0 && s.dupTitles === 0, 'seed ' + s.seed + ' 동일 기사 재발행 없음 (키 ' + s.dupKeys + ', 본문 ' + s.dupTitles + ')'); check(s.journalOrder, 'seed ' + s.seed + ' 기록 시간 순서 정상'); check(s.saveRoundtrip, 'seed ' + s.seed + ' 저장 왕복 무결성'); }
  const alive = summary.filter(s => s.alive && s.day >= 32).length; note('전략 봇 Day 32 생존 ' + alive + '/8: ' + summary.map(s => s.seed + ':' + (s.alive ? 'D' + s.day : '✝D' + s.day + s.cause)).join(' '));
  note('도시 결과 예: ' + summary.slice(0, 4).map(s => JSON.stringify(s.stages)).join(' / '));
  check(alive >= 1, '적어도 한 시드는 Day 32까지 생존 (봇 기준)');
  const varied = new Set(summary.map(s => JSON.stringify(s.stages))).size; check(varied >= 3, '시드마다 도시별 결과가 다름 (' + varied + '가지)');
  // 무작위 봇
  const { makePlayer } = require('./autoplay'); let rErr = 0, rInv = new Set(), maxDay = 0;
  for (const seed of [11, 22, 33, 44, 55, 66, 77, 88]){ const E = loadEngine(); const P = makePlayer(E, seed, { smart:true }); let n = 0; while (E.dayOf() < 32 && n < 20000){ if (!P.step()) break; n++; for (const b of invariants(E)) rInv.add(b); } rErr += P.errors.length; maxDay = Math.max(maxDay, E.dayOf()); }
  check(rErr === 0 && rInv.size === 0, '무작위 봇 8시드: 오류 ' + rErr + ' · 불변식 위반 ' + rInv.size + ' ' + [...rInv].slice(0, 3).join(';'));
  note('무작위 봇 최장 도달 DAY ' + maxDay);
  cur.data = summary;
});

/* ================= M. 이전 버전 저장 변환 ================= */
test('M', '이전 버전(v1.0) 저장 변환: 위치·물자·거점·감염 시각·NPC 대화 기록 보존', () => {
  const file = path.join(__dirname, 'fixtures', 'v10_save_post.json');
  if (!fs.existsSync(file)){ check(false, '픽스처 없음: ' + file + ' (tests/make_legacy_fixtures.js 실행 필요)'); return; }
  for (const name of ['v10_save_pre.json','v10_save_post.json']){
    const old = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8'));
    const E = loadEngine(); E.HOOK.toast = () => {}; const res = E.migrateLegacy(old);
    check(res.ok, name + ' 변환 성공 ' + (res.error || '')); if (!res.ok) continue; const s = res.state;
    check(s.clock.m === old.minutes, name + ' 시간 보존 (' + old.minutes + '분)');
    check(s.player.loc.b === (E.B[old.location] ? old.location : s.player.loc.b), name + ' 위치 보존: ' + old.location + ' → ' + s.player.loc.b);
    check(s.player.cash === old.cash && s.player.bank === old.bank, name + ' 현금·잔고 보존');
    check(Object.entries(old.inv).every(([k, v]) => !E.ITEMS[k] || s.player.inv[k] === v), name + ' 배낭 물품 보존');
    check(s.world.outbreakAt === old.v07.outbreakAt && s.world.started === !!old.v07.outbreakStarted, name + ' 감염 발생 시각·상태 보존 (' + E.stamp(old.v07.outbreakAt) + ')');
    const talks = Object.keys(old.v10?.talks || {}).length; const nt = Object.values(s.npcs).reduce((a, n) => a + Object.keys(n.talks).length, 0);
    check(nt >= talks, name + ' 동료 대화 진행 보존 (' + talks + ' → ' + nt + ')');
    const st2 = E.ensureState(s); check(E.validState(st2), name + ' 변환 결과가 v1.1 형식 검증 통과');
    if (old.bases && Object.values(old.bases).some(b => b.secured && b.id !== 'HOME')) check(Object.values(s.bases).some(b => b.designated && b.id !== 'HOME'), name + ' 확보 거점 보존');
    note(name + ' 변환 안내: ' + res.notes.join(' / '));
    // 변환 후 실제로 몇 시간 진행 가능한지
    E.st = s; let ok = true; try { for (let i = 0; i < 6; i++){ E.runAction('rest', { hours:2 }); resolveBlocking(E); } } catch(e){ ok = false; } check(ok && invariants(E).length === 0, name + ' 변환 후 12시간 진행 정상 ' + invariants(E).join(';'));
  }
});

fs.mkdirSync(path.join(__dirname, 'results'), { recursive:true });
fs.writeFileSync(path.join(__dirname, 'results', 'scenarios.json'), JSON.stringify(results, null, 1));
const fails = results.filter(r => !r.ok); console.log('\n' + (results.length - fails.length) + '/' + results.length + ' scenarios passed');
process.exitCode = fails.length ? 1 : 0;
