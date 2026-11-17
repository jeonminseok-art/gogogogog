// 추가 시스템 검증 X1~X8. 실행: node tests/scenarios_extra.js → tests/results/scenarios_extra.json
const fs = require('fs'), path = require('path');
const { loadEngine } = require('./load_engine');
const results = []; let cur = null;
function test(id, title, fn){ cur = { id, title, checks:[], ok:true, notes:[] }; try { fn(); } catch(e){ cur.ok = false; cur.checks.push({ ok:false, msg:'예외: ' + e.stack.split('\n').slice(0, 3).join(' | ') }); } results.push(cur); console.log((cur.ok ? 'PASS' : 'FAIL') + ' ' + id + ' ' + title); for (const c of cur.checks.filter(c => !c.ok)) console.log('   ✖ ' + c.msg); }
function check(c, m){ cur.checks.push({ ok:!!c, msg:m }); if (!c) cur.ok = false; }
function fresh(seed){ const E = loadEngine(); E.HOOK.toast = () => {}; E.newGame(seed); return E; }
function lateSeed(){ for (let s = 1; s < 3000; s++){ const E = fresh(s); if (E.dayOf(E.st.world.outbreakAt) >= 9) return s; } }
function startNow(E){ const st = E.st; st.world.started = true; st.world.startedAt = st.clock.m; st.world.outbreakAt = st.clock.m; }
function keep(E){ const p = E.st.player; p.hunger = p.thirst = 20; p.fatigue = 20; p.hp = 100; p.bleeding = 0; }

test('X1', '정부 대응 → 도로 검문소 → 부상 시 통과 거부 → 격리 검사 → 통과', () => {
  const E = fresh(lateSeed()), st = E.st; startNow(E);
  st.cities.HACHEON.I = .02; st.cities.HACHEON.stage = 3; st.cities.HACHEON.quarantine = true; E.routeHour('R1');
  check(st.routes.R1.checkpoints.HACHEON && st.routes.R1.status === 'checkpoint', '하천시 격리 단계 → 국도 5호선 하천 측 검문소 설치 (' + st.routes.R1.status + ')');
  E.runAction('depart', { rid:'R1', mode:'car' }); let g = 0;
  while (!st.events.travelEvent && st.player.travel && g++ < 10){ keep(E); E.runAction('travelStep'); if (st.events.travelEvent && st.events.travelEvent.kind !== 'checkpoint'){ st.events.travelEvent = null; } st.events.encounter = null; st.events.combat = null; }
  const e = st.events.travelEvent; check(e && e.kind === 'checkpoint' && e.cid === 'HACHEON', '검문소 지점에서 정지 (' + (e && E.travelEventTitle(e)) + ')');
  st.player.bleeding = 2; st.player.pain = 70; let tries = 0, refused = false;
  for (; tries < 6; tries++){ E.runAction('travelChoice', { c:'cp_pass' }); if (st.events.travelEvent && st.events.travelEvent.offerQuarantine){ refused = true; break; } if (!st.events.travelEvent) break; }
  check(refused, '출혈·통증이 보이면 통과 거부 + 격리 검사 제안');
  st.player.bleeding = 0; st.player.pain = 0; const m0 = st.clock.m;
  E.runAction('travelChoice', { c:'quarantine' }); check(!st.events.travelEvent && st.clock.m - m0 >= 360, '6시간 격리 검사 후 통과 (' + (st.clock.m - m0) + '분)');
  check(E.routeIntel('R1').rel >= 95, '검문소 병력에게 들은 정보로 지도 갱신 (신뢰 ' + E.routeIntel('R1').rel + ')');
});

test('X2', '경제: 재고 감소 · 제한 영업 수량 제한 · 카드 장애 시 현금 · 폐점 재고의 수색 전환 · 재생성 없음', () => {
  const E = fresh(lateSeed()), st = E.st;
  E.runAction('moveTo', { b:'MART' }); E.runAction('rest', { hours:2 });
  const s0 = st.buildings.MART.stock.water; let r = E.runAction('buy', { item:'water' }); check(r.ok && st.buildings.MART.stock.water === s0 - 1, '구매 시 매장 재고 감소 (' + s0 + '→' + st.buildings.MART.stock.water + ')');
  startNow(E); st.buildings.MART.shopMode = 'LIMITED';
  E.runAction('buy', { item:'can' }); E.runAction('buy', { item:'can' }); r = E.runAction('buy', { item:'can' }); check(!r.ok && /2개/.test(r.msg), '제한 영업: 품목당 하루 2개 ("' + r.msg + '")');
  st.cities.BUKRYEONG.internet = 10; const cash0 = st.player.cash, bank0 = st.player.bank; r = E.runAction('buy', { item:'rice' });
  check(r.ok && st.player.cash < cash0 && st.player.bank === bank0, '통신 장애 → 카드 불가, 현금 결제 (' + (cash0 - st.player.cash) + '원)');
  check(E.ACTIONS.atm.cond({ amount:100000 }) !== null, '통신 장애 시 ATM 사용 불가');
  const before = Object.values(st.buildings.MART.objects).reduce((a, o) => a + (o.loot.water || 0), 0);
  st.buildings.MART.shopMode = 'LIMITED'; st.cities.BUKRYEONG.control = 20; st.buildings.MART.stockMoved = false;
  // 영업 중단 판단은 정시 갱신에서
  for (let i = 0; i < 3; i++){ keep(E); E.runAction('rest', { hours:1 }); st.events.encounter = null; st.events.combat = null; st.events.night = null; }
  const after = Object.values(st.buildings.MART.objects).reduce((a, o) => a + (o.loot.water || 0), 0);
  check(['CLOSED','LOOTED'].includes(st.buildings.MART.shopMode) && Object.values(st.buildings.MART.stock).every(v => v === 0), '치안 붕괴 → 영업 중단, 판매 재고 0 (' + st.buildings.MART.shopMode + ')');
  check(after > before, '남은 재고 일부가 건물 수납 수색품으로 전환 (생수 ' + before + '→' + after + ')');
  // 수색한 수납은 다시 채워지지 않는다
  const o = Object.values(st.buildings.MART.objects).find(x => !x.locked && !x.powered); st.player.loc.room = o.room; st.buildings.MART.rooms[o.room].infected = 0;
  E.runAction('searchObject', { obj:o.id }); const k = Object.keys(o.loot)[0];
  if (k){ while ((o.loot[k] || 0) > 0){ const rr = E.runAction('takeLoot', { obj:o.id, item:k, all:true }); if (!rr.ok){ st.player.inv = {}; } } }
  for (let i = 0; i < 4; i++){ keep(E); E.runAction('rest', { hours:6 }); st.events.encounter = null; st.events.combat = null; st.events.night = null; }
  r = E.runAction('searchObject', { obj:o.id }); check(!r.ok && !(o.loot[k] > 0), '같은 수납 재수색 불가·물자 재생성 없음 ("' + r.msg + '")');
});

test('X3', '기반시설 연결: 북령댐 정수장 손상 → 북령·하천 상수도 저하, 백산(우물) 영향 적음 → 댐 점검으로 회복', () => {
  const E = fresh(lateSeed()), st = E.st; startNow(E);
  st.world.infra.DAM_WTP.health = 15; for (let i = 0; i < 3; i++){ keep(E); E.runAction('rest', { hours:1 }); st.events.encounter = null; st.events.night = null; }
  const w = c => Math.round(st.cities[c].water);
  check(w('BUKRYEONG') <= 20 && w('HACHEON') <= 20, '정수장 손상 → 북령 ' + w('BUKRYEONG') + '%, 하천 ' + w('HACHEON') + '%');
  check(w('BAEKSAN') >= 80 && w('DOUNSAN') >= 80, '독립 수원 지역 유지 → 백산 ' + w('BAEKSAN') + '%, 도운산 ' + w('DOUNSAN') + '%');
  const r = E.ACTIONS.baseRes.cond({ k:'tap' }); check(r && /단수/.test(r), '자택 수돗물 저장 불가 사유: "' + r + '"');
  st.player.loc = { city:'DOUNSAN', b:'DAM', room:null }; const room = Object.values(st.buildings.DAM.rooms).find(x => x.facs.includes('damGate')); room.infected = 0; st.player.loc.room = room.id;
  const h0 = st.world.infra.DAM_WTP.health; E.runAction('fac', { f:'damGate', op:'maintain' }); check(st.world.infra.DAM_WTP.health > h0, '수문·여과 점검 → 정수장 상태 ' + Math.round(h0) + '→' + Math.round(st.world.infra.DAM_WTP.health));
  check(st.goals.infra.state === 'active', '기반시설 복구 목표 활성화');
});

test('X4', 'NPC 독립 행동: 사태 후 박지연이 실제 도로로 하천시 귀가 / 모든 도로가 막히면 이동 못 함', () => {
  for (const blocked of [false, true]){
    const E = fresh(lateSeed()), st = E.st; while (E.minOfDay() < 600){ keep(E); E.runAction('rest', { hours:1 }); }
    check(st.npcs.yun.loc.b === 'OFFICE', (blocked ? '[차단] ' : '') + '평일 오전 박지연은 사무실');
    startNow(E); st.events.crisis = null; for (const n of Object.values(st.npcs)) n.story = n.story || {};
    if (blocked) for (const rid of ['R1','R2','R3','R4','R5','R6','R7']) st.routes[rid].block = { km:5, reason:'테스트 — 교량 붕괴', clearable:false, until:st.clock.m + 99999, since:st.clock.m };
    for (let i = 0; i < 10; i++){ keep(E); E.advanceTime(60, { interruptible:false }); st.events.crisis = null; }
    const y = st.npcs.yun;
    if (!blocked) check(y.loc.b === 'HC_APT' || (y.travel && y.travel.to === 'HC_APT'), '박지연: 하천시 자택으로 이동 (' + (y.travel ? '이동 중' : y.loc.b) + ' · ' + y.status + ')');
    else check(y.loc.city === 'BUKRYEONG' && !y.travel, '도로가 모두 막히면 북령시에 머묾 (' + y.loc.b + ' · ' + y.status + ')');
  }
});

test('X5', '연속 사건: 북령 종합병원 — 사전 기사 → 동료 이야기 → 출입 제한 기사 → 방문 → 결과 → 하천 의료원 영향', () => {
  let E, st;
  for (let s = 1; s < 3000; s++){ E = fresh(s); const d = E.dayOf(E.st.world.outbreakAt); if (d >= 5 && d <= 7) break; }
  st = E.st;
  for (let i = 0; i < 200 && !st.world.started; i++){ keep(E); E.runAction('rest', { hours:2 }); st.events.current = null; st.events.queue = []; if (E.chain('hospital').stage >= 3) break; }
  const c = E.chain('hospital'); check(c.stage >= 3, '사태 전 병원 체인 3단계 도달 (현재 ' + c.stage + ')');
  check(st.news.items.some(x => x.key === 'hosp-1') && st.news.items.some(x => x.key === 'hosp-3'), '1단계(응급실 혼잡)·3단계(병동 출입 제한) 기사 발행');
  st.player.loc = { city:'BUKRYEONG', b:'HOME', room:null }; E.runAction('moveTo', { b:'HOSP' });
  check(st.events.current?.id === 'hosp_visit' || st.events.queue.some(q => q.id === 'hosp_visit') || E.chain('hospital').stage >= 4, '병원 방문 시 앞선 기사와 연결된 현장 장면');
  if (st.events.current) E.runAction('storyChoice', { i:0 });
  check(E.chain('hospital').stage >= 4, '4단계(현장 확인) 기록');
  startNow(E); st.buildings.HOSP.rooms[Object.keys(st.buildings.HOSP.rooms)[1]].infected = 4; st.buildings.HOSP.rooms[Object.keys(st.buildings.HOSP.rooms)[2]].infected = 3; st.buildings.HOSP.infestation = 7;
  const hc0 = st.cities.HACHEON.hospital; st.player.loc = { city:'BUKRYEONG', b:'HOME', room:null };
  for (let i = 0; i < 3; i++){ keep(E); E.advanceTime(60, { interruptible:false }); st.events.crisis = null; }
  const c2 = E.chain('hospital'); check(c2.stage >= 6 && c2.outcome === 'lost', '병원 통제 상실 결과 확정 (' + c2.outcome + ', 단계 ' + c2.stage + ')');
  check(st.news.items.some(x => x.key === 'hosp-5'), '결과 기사 발행');
  check(st.cities.HACHEON.refugees >= 1500, '하천 의료원·하천시로 환자·피난민 이동 (피난민 ' + st.cities.HACHEON.refugees + ')');
});

test('X6', '결말: 원주 안전구역 도착·검사 통과 → "안전구역 합류" / 감염 시 입소 거부', () => {
  for (const infected of [false, true]){
    const E = fresh(lateSeed()), st = E.st; startNow(E); st.cities.WONJU.safeOpen = true;
    st.player.loc = { city:'WONJU', b:'WONJU', room:null }; const room = Object.values(st.buildings.WONJU.rooms)[0]; st.player.loc.room = room.id;
    st.player.infected = infected;
    const r = E.runAction('fac', { f:'wonjuGate', op:'enter' });
    if (!infected) check(st.ending && st.ending.id === 'safezone' && st.goals.safezone.state === 'done', '안전구역 합류 결말 (' + (st.ending && st.ending.title) + ')');
    else check(st.ending && st.ending.id === 'rescue_fail', '감염 판정 → 입소 거부, 구조 실패 결말 (' + (st.ending && st.ending.title) + ')');
    E.runAction('endingChoice', { c:'continue' }); check(!st.ending && st.endingsSeen.length === 1, '결말 후 계속 진행 선택 가능');
  }
  const E = fresh(lateSeed()); E.st.cities.WONJU.safeOpen = false; E.st.player.loc = { city:'WONJU', b:'WONJU', room:Object.keys(E.st.buildings.WONJU.rooms)[0] };
  check(E.ACTIONS.fac.cond({ f:'wonjuGate', op:'enter' }) !== null, '안전구역이 운영되지 않으면 접수 불가');
});

test('X7', '지속성: 시설 상태(게이트)·문 개방·탐험 기록이 건물을 떠났다 돌아와도 유지', () => {
  const E = fresh(lateSeed()), st = E.st; startNow(E);
  E.runAction('moveTo', { b:'MART' }); const sec = Object.values(st.buildings.MART.rooms).find(r => r.facs.includes('martGate')); sec.infected = 0;
  E.runAction('enterRoom', { room:sec.id }); st.events.encounter = null; st.events.combat = null; keep(E);
  const r = E.runAction('fac', { f:'martGate', op:'toggle' });
  check(r.ok && st.buildings.MART.fac.martGate.closed, '마트 게이트: 개방 → 폐쇄 (' + r.ctx.lines.filter(l => /게이트|출입구|전력/.test(l)).join(' / ') + ')');
  const locked = Object.values(st.buildings.MART.objects).find(o => o.name === '창고 문');
  E.runAction('moveTo', { b:'HOME' }); st.events.encounter = null; keep(E); E.runAction('rest', { hours:5 }); st.events.encounter = null; st.events.night = null; keep(E); E.runAction('moveTo', { b:'MART' }); st.events.encounter = null;
  check(st.buildings.MART.fac.martGate.closed, '다녀온 뒤에도 게이트 폐쇄 상태 유지');
  check(sec.visited, '방문 기록 유지');
  st.cities.BUKRYEONG.power = 5; check(E.ACTIONS.fac.cond({ f:'martCCTV', op:'view' }) !== null, '정전 시 CCTV 조작 불가 (같은 전원 판정)');
  st.buildings.MART.fac.martGen.fuel = 5; st.buildings.MART.fac.martGen.on = true;
  st.player.loc.room = Object.values(st.buildings.MART.rooms).find(x => x.facs.includes('martCCTV')).id; st.buildings.MART.rooms[st.player.loc.room].infected = 0;
  check(E.ACTIONS.fac.cond({ f:'martCCTV', op:'view' }) === null, '비상발전기 가동 → CCTV 작동 가능');
});

test('X8', '수면 중 야간 사건(사태 후만) → 깨어남 → 남은 수면 이어 자기', () => {
  const E = fresh(lateSeed()), st = E.st; let pre = 0;
  for (let i = 0; i < 6; i++){ keep(E); E.runAction('sleep', { hours:8 }); if (st.events.night) pre++; }
  check(pre === 0, '사태 전 수면 6회 동안 야간 사건 0건');
  startNow(E); st.player.loc = { city:'BUKRYEONG', b:'CONV', room:null }; st.cities.BUKRYEONG.I = .3; st.buildings.CONV.noise = 60;
  while (E.hourOf() !== 21){ keep(E); E.advanceTime(30, { interruptible:false }); st.events.crisis = null; }
  let woke = false;
  for (let i = 0; i < 6 && !woke; i++){ keep(E); E.runAction('sleep', { hours:8 }); if (st.events.night){ woke = true; } else { st.events.encounter = null; st.events.combat = null; while (E.hourOf() !== 21){ keep(E); E.advanceTime(30, { interruptible:false }); } } }
  check(woke && st.events.sleepLeft > 0, '위험한 장소의 수면이 야간 사건으로 중단 (남은 수면 ' + st.events.sleepLeft + '분)');
  E.runAction('nightChoice', { c:'hide' }); st.events.encounter = null; st.events.combat = null;
  const left = st.events.sleepLeft, m0 = st.clock.m; keep(E); const r = E.runAction('sleep', { resume:true });
  check(r.ok && (st.clock.m - m0 >= Math.min(left, 30) || st.events.night), '남은 수면 이어 자기 (' + left + '분 남음 → ' + (st.clock.m - m0) + '분 수면)');
});

fs.mkdirSync(path.join(__dirname, 'results'), { recursive:true });
fs.writeFileSync(path.join(__dirname, 'results', 'scenarios_extra.json'), JSON.stringify(results, null, 1));
const f = results.filter(r => !r.ok); console.log('\n' + (results.length - f.length) + '/' + results.length + ' extra scenarios passed'); process.exitCode = f.length ? 1 : 0;
