/* ===================== 이동: 도시 내부 이동 · 도시 간 경로 이동 =====================
   도시 간 이동은 '구간' 단위로 진행되며 현재 위치(km)·진행 방향·차량 상태가 저장된다.
   이동 중 사건은 실제 도로 상태(검문·통제·사고·정체)와 교통량·날씨·야간에서 발생한다. */

// 경로 사이의 연결로 (중간에서 다른 경로로 갈아타는 우회)
const ROUTE_LINKS = [
  { a:'R1', akm:19, b:'R2', bkm:29, km:6, name:'하천 분기점 ↔ 구 철교 연결로' },
  { a:'R4', akm:8, b:'R5', bkm:10, km:4, name:'백산 고개 ↔ 배수로 농로' },
  { a:'R6', akm:10, b:'R13', bkm:26, km:3, name:'북령댐 갈림길 ↔ 임도 끝' },
  { a:'R9', akm:30, b:'R10', bkm:38, km:9, name:'남하천 휴게소 ↔ 산골 면소재지' }
];
function distKm(b1, b2){ const a = B[b1].xy || [0, 0], b = B[b2].xy || [0, 0]; return Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.3; }
function vehicleAt(bid){ const c = st.vehicles.car; return c.owned && !c.broken && c.at?.b === bid; }
function bikeAt(bid){ const k = st.vehicles.bike; return k.owned && k.at?.b === bid && k.condition > 8; }
function chooseMode(pref, bid, allowCar = true){
  if (pref === 'car' && allowCar && vehicleAt(bid) && st.vehicles.car.condition > 15 && st.vehicles.car.fuel > .3) return 'car';
  if ((pref === 'bike' || pref === 'car') && bikeAt(bid)) return 'bike';
  return 'walk';
}
const MODE_LABEL = { car:'🚗 차량', bike:'🚲 자전거', walk:'🚶 도보' };

/* ---------- 도시 내부 이동 ---------- */
function intraPlan(to, pref = st.player.mode){
  const from = st.player.loc.b, km = distKm(from, to), mode = chooseMode(pref, from);
  const c = st.cities[B[to].city]; const traffic = (c.traffic || 20) / 100;
  const snow = WEATHER[st.world.weather].snow ? 1.35 : 1;
  const min = mode === 'car' ? km / 28 * 60 * (1 + traffic * .6) * snow + 4 : mode === 'bike' ? km / 14 * 60 * snow * 1.1 + 3 : km / 4.5 * 60 * snow + 3;
  return { from, to, km, mode, min:Math.max(3, Math.round(min)), fuel:mode === 'car' ? km * .1 : 0 };
}
function intraEncounterChance(to){
  if (!st.world.started) return 0;
  const c = cityPressure(B[to].city), bs = st.buildings[to];
  return clamp(c * .28 + bs.infestation * 3 + bs.noise * .15 + (isNight() ? 8 : 0) - (st.player.mode === 'car' ? 8 : 0), 0, 70);
}
defAction('moveTo', { name:'이동', title:a => B[a.b].name + '(으)로 이동',
  cond:a => { const p = st.player; if (p.travel) return '도시 간 이동 중이다.'; if (!B[a.b]) return '없는 장소'; if (B[a.b].city !== p.loc.city) return '다른 도시의 건물이다. 먼저 [도시] 탭에서 ' + CITIES[B[a.b].city].name + '(으)로 이동해야 한다.'; if (a.b === p.loc.b) return '이미 이곳에 있다.'; return null; },
  custom:(a, ctx) => {
    const pl = intraPlan(a.b, a.mode || st.player.mode), p = st.player;
    ctx.lines.push(MODE_LABEL[pl.mode] + ' · ' + r1(pl.km) + 'km · 예상 ' + pl.min + '분');
    if (st.world.started && st.cities[p.loc.city].curfew && isNight() && chance(35)){
      const t = advanceTime(25, { activity:pl.mode === 'walk' ? 'walk' : 'drive' }); ctx.lines.push('🚓 통행금지 시간대라 경찰 검문에 걸려 25분 지체됐다.'); learnCity(p.loc.city, { curfew:true }, now(), '경찰 검문', 100); if (t.interrupted) return;
    }
    const half = Math.ceil(pl.min / 2);
    const t1 = advanceTime(half, { activity:pl.mode === 'walk' ? 'walk' : pl.mode === 'bike' ? 'bike' : 'drive' });
    if (t1.interrupted){ ctx.interrupted = t1.interrupted; ctx.lines.push('이동 도중 사태가 발생해 길 위에서 멈췄다.'); return; }
    if (pl.mode === 'car'){ st.vehicles.car.fuel = Math.max(0, st.vehicles.car.fuel - pl.fuel / 2); }
    if (chance(intraEncounterChance(a.b))){ st.events.pendingMove = { to:a.b, mode:pl.mode, rest:pl.min - half, fuel:pl.fuel / 2 }; startEncounter({ kind:pick(['zombie','zombie','zombie','noise','survivor']), source:'move', b:a.b, count:rint(1, 2) }); ctx.lines.push('⚠ 가는 길에 위협과 마주쳤다.'); return; }
    finishIntraMove(a.b, pl.mode, pl.min - half, pl.fuel / 2, ctx);
  } });
function finishIntraMove(to, mode, rest, fuel, ctx){
  const t = advanceTime(rest, { activity:mode === 'walk' ? 'walk' : 'drive' });
  if (t.interrupted){ if (ctx) ctx.interrupted = t.interrupted; }
  if (mode === 'car'){ st.vehicles.car.fuel = Math.max(0, st.vehicles.car.fuel - fuel); st.vehicles.car.at = { b:to }; st.vehicles.car.condition = Math.max(0, st.vehicles.car.condition - .05); }
  if (mode === 'bike'){ st.vehicles.bike.at = { b:to }; st.vehicles.bike.condition = Math.max(0, st.vehicles.bike.condition - .4); }
  arriveAt(to, ctx);
}
function arriveAt(bid, ctx){
  const p = st.player, bs = st.buildings[bid], first = !bs.visited;
  p.loc = { city:B[bid].city, b:bid, room:null }; st.ui.exploreRoom = null; st.ui.selCity = p.loc.city; st.ui.selB = bid;
  bs.visited = true; bs.lastVisit = now(); if (first) bs.firstVisit = now();
  observeBuilding(bid, '현장 도착'); observeCity(p.loc.city, '현장 도착');
  for (const n of npcsAt(bid)){ if (!n.met){ n.met = true; n.known = true; } learnNpc(n.id, p.loc.city, bid, now(), '직접 만남', 100); }
  for (const n of partyMembers()) n.loc = { city:p.loc.city, b:bid };
  record((first ? '처음으로 ' : '') + B[bid].name + '에 도착했다.', 'move');
  ctx?.lines.push('📍 도착: ' + CITIES[p.loc.city].name + ' / ' + CITIES[p.loc.city].districts[B[bid].district] + ' / ' + B[bid].name);
  onArrive(bid, ctx);
}

/* ---------- 도시 간 이동 ---------- */
function routesFrom(city){ return Object.entries(ROUTES).filter(([, r]) => r.a === city || r.b === city).map(([id]) => id); }
function routeOtherEnd(rid, city){ const r = ROUTES[rid]; return r.a === city ? r.b : r.a; }
function routeSpeed(rid, mode){
  const d = ROUTES[rid], k = ROUTE_KIND[d.kind], r = st.routes[rid];
  let v = mode === 'car' ? k.car * (1 - Math.min(.7, r.traffic / 150)) : mode === 'bike' ? 14 * (d.kind === 'mountain' ? .6 : 1) : k.walk * (d.steep ? .8 : 1);
  if (WEATHER[st.world.weather].snow) v *= mode === 'car' ? .6 : .78;
  if (st.world.snow > 20 && d.kind === 'mountain') v *= mode === 'car' ? .55 : .7;
  if (isNight() && mode !== 'car' && !hasItem('torch')) v *= .7;
  return Math.max(1.5, v);
}
function travelEstimate(rid, mode, fromCity = st.player.loc.city){
  const d = ROUTES[rid], speed = routeSpeed(rid, mode); const k = ROUTE_KIND[d.kind];
  return { min:Math.round(d.km / speed * 60), fuel:mode === 'car' ? d.km * k.fuel * (WEATHER[st.world.weather].snow ? 1.2 : 1) : 0, walkMin:Math.round(d.km / k.walk * 60) };
}
function departReason(rid, mode){
  const p = st.player, d = ROUTES[rid];
  if (p.travel) return '이미 이동 중이다.';
  if (d.a !== p.loc.city && d.b !== p.loc.city) return '현재 도시에서 출발하는 경로가 아니다.';
  if (!routeKnown(rid)) return '아직 알지 못하는 경로다.';
  if (mode === 'car'){ if (!d.car) return '차량이 다닐 수 없는 길이다.'; const c = st.vehicles.car; if (!c.owned || c.at?.city || c.at?.rid) return '차량이 이 도시에 없다.'; if (c.broken) return '차량이 고장 나 있다.'; if (c.at?.b && B[c.at.b].city !== p.loc.city) return '차량이 다른 도시(' + CITIES[B[c.at.b].city].name + ')에 있다.'; if (c.fuel < 1) return '연료가 거의 없다.'; if (c.condition <= 15) return '차량 상태가 너무 나쁘다. 정비가 필요하다.'; }
  if (mode === 'bike'){ const k = st.vehicles.bike; if (!k.owned || !k.at?.b || B[k.at.b].city !== p.loc.city) return '이 도시에 자전거가 없다.'; }
  return null;
}
defAction('depart', { name:'도시 간 출발', title:a => ROUTES[a.rid].name + ' 출발',
  cond:a => departReason(a.rid, a.mode),
  custom:(a, ctx) => {
    const p = st.player, d = ROUTES[a.rid], dir = d.a === p.loc.city ? 1 : -1, gate = dir === 1 ? d.gateA : d.gateB;
    // 현재 건물 → 도시 출구(경로 기점)까지의 시내 이동 시간
    const carBld = st.vehicles.car.at?.b, bikeBld = st.vehicles.bike.at?.b;
    let pre = 0; if (p.loc.b !== gate) pre = intraPlan(gate, a.mode).min;
    if (a.mode === 'car' && carBld !== p.loc.b) pre += Math.round(distKm(p.loc.b, carBld) / 4.5 * 60);
    if (a.mode === 'bike' && bikeBld !== p.loc.b) pre += Math.round(distKm(p.loc.b, bikeBld) / 4.5 * 60);
    if (pre){ const t = advanceTime(pre, { activity:a.mode === 'walk' ? 'walk' : 'drive' }); if (t.interrupted){ ctx.interrupted = t.interrupted; return; } ctx.lines.push('시내에서 ' + B[gate].name + ' 방면 출구까지 ' + pre + '분'); }
    p.travel = { rid:a.rid, dir, km:dir === 1 ? 0 : d.km, mode:a.mode, from:p.loc.city, to:routeOtherEnd(a.rid, p.loc.city), startedAt:now(), legs:0, minutes:0, kmDone:0 };
    if (a.mode === 'car') st.vehicles.car.at = { rid:a.rid, km:p.travel.km, moving:true };
    if (a.mode === 'bike') st.vehicles.bike.at = { rid:a.rid, km:p.travel.km, moving:true };
    p.loc.room = null;
    record(CITIES[p.travel.from].name + '에서 ' + CITIES[p.travel.to].name + '(으)로 출발 — ' + d.name + ' (' + MODE_LABEL[a.mode] + ')', 'move');
    ctx.lines.push('🛣 ' + d.name + ' · 총 ' + d.km + 'km · ' + MODE_LABEL[a.mode]);
    ctx.lines.push('이동 화면에서 다음 지점까지 진행하며 상황에 대응해야 한다.');
    HOOK.openBlocking('travel');
  } });
function nextStopKm(t){
  const d = ROUTES[t.rid], pts = d.wp.map(w => w[0]).filter(k => t.dir === 1 ? k > t.km + .01 : k < t.km - .01);
  return pts.length ? (t.dir === 1 ? Math.min(...pts) : Math.max(...pts)) : (t.dir === 1 ? d.km : 0);
}
function between(a, b, x){ return a < b ? x > a + .01 && x <= b + .01 : x < a - .01 && x >= b - .01; }
function wpName(rid, km){ const d = ROUTES[rid]; let best = d.wp[0]; for (const w of d.wp) if (Math.abs(w[0] - km) < Math.abs(best[0] - km)) best = w; return Math.abs(best[0] - km) < 1.5 ? best[1] : d.name + ' ' + Math.round(km) + 'km 지점'; }
defAction('travelStep', { name:'다음 지점까지 이동', title:() => '이동 — ' + ROUTES[st.player.travel.rid].name,
  cond:() => !st.player.travel ? '이동 중이 아니다.' : st.vehicles.car.at?.rid && st.player.travel.mode === 'car' && st.vehicles.car.broken ? '차량이 고장 났다. 수리하거나 걸어가야 한다.' : null,
  custom:(a, ctx) => {
    const p = st.player, t = p.travel, d = ROUTES[t.rid], r = st.routes[t.rid];
    let target = nextStopKm(t), stopReason = null;
    // 실제 도로 상태에 따른 정지 지점
    const cps = Object.entries(r.checkpoints).filter(([cid, cp]) => cp.mode !== 'safegate' && between(t.km, target, cp.km) && !t.passed?.includes(cid + ':' + cp.mode));
    if (cps.length){ const [cid, cp] = cps.sort((x, y) => Math.abs(x[1].km - t.km) - Math.abs(y[1].km - t.km))[0]; target = cp.km; stopReason = { kind:'checkpoint', cid, cp }; }
    if (r.closed && !t.passed?.includes('closed')){ const ck = t.dir === 1 ? Math.min(d.km - 2, Math.max(t.km + .5, 2)) : Math.max(2, Math.min(t.km - .5, d.km - 2)); if (between(t.km, target, ck) || Math.abs(t.km - ck) < .6){ target = ck; stopReason = { kind:'closed' }; } }
    if (r.block && between(t.km, target, r.block.km) && !t.passed?.includes('block' + r.block.since) && !(t.mode === 'walk' && r.block.clearable)){ target = r.block.km; stopReason = { kind:'block', since:r.block.since }; }
    if (r.snowClosed && t.mode === 'car' && !t.passed?.includes('snow')){ const sk = t.dir === 1 ? Math.max(t.km + 1, d.km * .4) : Math.min(t.km - 1, d.km * .6); if (between(t.km, target, sk)){ target = sk; stopReason = { kind:'snow' }; } }
    const seg = Math.abs(target - t.km); const speed = routeSpeed(t.rid, t.mode);
    let mins = Math.max(4, Math.round(seg / speed * 60)); const fuelUse = t.mode === 'car' ? seg * ROUTE_KIND[d.kind].fuel * (WEATHER[st.world.weather].snow ? 1.2 : 1) : 0;
    // 연료 부족: 다음 지점 전에 바닥난다
    if (t.mode === 'car' && st.vehicles.car.fuel < fuelUse){ const can = st.vehicles.car.fuel / (fuelUse / seg); target = t.km + t.dir * can; mins = Math.round(can / speed * 60); stopReason = { kind:'fuel' }; }
    const t0 = advanceTime(mins, { activity:t.mode === 'walk' ? 'walk' : t.mode === 'bike' ? 'bike' : 'drive', interruptible:true });
    const frac = mins ? t0.elapsed / mins : 1, moved = (target - t.km) * frac;
    t.km = clamp(t.km + moved, 0, d.km); t.minutes += t0.elapsed; t.kmDone += Math.abs(moved); st.history.stats.km += Math.abs(moved);
    if (t.mode === 'car'){ st.vehicles.car.fuel = Math.max(0, st.vehicles.car.fuel - fuelUse * frac); st.vehicles.car.condition = Math.max(0, st.vehicles.car.condition - Math.abs(moved) * .015); st.vehicles.car.at = { rid:t.rid, km:t.km }; }
    if (t.mode === 'bike'){ st.vehicles.bike.condition = Math.max(0, st.vehicles.bike.condition - Math.abs(moved) * .12); st.vehicles.bike.at = { rid:t.rid, km:t.km }; }
    t.legs++;
    ctx.lines.push('🛣 ' + Math.round(Math.abs(moved)) + 'km 진행 → ' + wpName(t.rid, t.km) + ' (' + Math.round(t.dir === 1 ? t.km : d.km - t.km) + '/' + d.km + 'km)');
    if (t0.interrupted){ ctx.interrupted = t0.interrupted; ctx.lines.push('⚠ 이동 도중 ' + interruptLabel(t0.interrupted) + ' — 현재 위치에서 멈췄다. 진행 상황은 저장된다.'); return; }
    observeRoute(t.rid, '현장 주행');
    const end = t.dir === 1 ? t.km >= d.km - .01 : t.km <= .01;
    if (stopReason){ startTravelEvent(stopReason.kind, stopReason); ctx.lines.push('⛔ ' + travelEventTitle(st.events.travelEvent)); return; }
    if (end){ arriveCity(ctx); return; }
    rollTravelEvent(ctx);
  } });
function arriveCity(ctx){
  const p = st.player, t = p.travel, d = ROUTES[t.rid], gate = t.dir === 1 ? d.gateB : d.gateA;
  p.travel = null; st.events.travelEvent = null;
  if (t.mode === 'car') st.vehicles.car.at = { b:gate };
  if (t.mode === 'bike') st.vehicles.bike.at = { b:gate };
  record(CITIES[B[gate].city].name + '에 도착했다. (' + d.name + ', ' + durText(t.minutes) + ')', 'move');
  ctx?.lines.push('🏁 ' + CITIES[B[gate].city].name + ' 도착 · 총 ' + durText(t.minutes) + ' 소요');
  observeCity(B[gate].city, '도착 관측');
  arriveAt(gate, ctx);
  HOOK.closeBlocking?.('travel');
}
defAction('travelTurnBack', { name:'되돌아가기', quiet:false, title:'진행 방향을 돌림', allowBlocked:true,
  cond:() => !st.player.travel ? '이동 중이 아니다.' : (st.events.combat || st.events.encounter) ? '위협부터 처리해야 한다.' : null,
  time:2, run:(a, ctx) => { const t = st.player.travel; t.dir = -t.dir; const tmp = t.from; t.from = t.to; t.to = tmp; st.events.travelEvent = null; ctx.lines.push('↩ ' + CITIES[t.to].name + ' 방향으로 되돌아간다.'); } });
defAction('travelRest', { name:'길가에서 휴식', title:'길가 휴식 1시간', time:60, activity:'rest',
  cond:() => !st.player.travel ? '이동 중이 아니다.' : null,
  run:(a, ctx) => { st.player.stress = clamp(st.player.stress + (st.world.started ? 2 : -2)); if (st.world.started && chance(clamp(cityPressure(routeCityNear()) * .25 + (isNight() ? 10 : 0), 0, 40))){ startEncounter({ kind:'zombie', source:'travel', count:rint(1, 2) }); ctx.lines.push('⚠ 쉬는 사이 감염자가 다가왔다.'); } } });
defAction('abandonCar', { name:'차량을 두고 걷기', title:'차량을 길가에 두고 도보 전환', allowBlocked:true,
  cond:() => st.player.travel?.mode !== 'car' ? '차로 이동 중이 아니다.' : null, time:5,
  run:(a, ctx) => { const t = st.player.travel; t.mode = 'walk'; st.vehicles.car.at = { rid:t.rid, km:t.km, parked:true }; st.events.travelEvent = null;
    ctx.lines.push('🚗 차량을 ' + wpName(t.rid, t.km) + '에 세워 두었다. 트렁크 물품은 차에 남아 있다. 나중에 다시 찾아올 수 있다.'); } });
defAction('takeCar', { name:'세워 둔 차량 타기', title:'세워 둔 차량 회수',
  cond:() => { const t = st.player.travel, c = st.vehicles.car.at; if (!t) return '이동 중이 아니다.'; if (!(c?.rid === t.rid && Math.abs(c.km - t.km) < 1)) return '여기에 차량이 없다.'; if (st.vehicles.car.broken) return '차량이 고장 나 있다.'; return null; },
  time:3, run:() => { st.player.travel.mode = 'car'; st.vehicles.car.at = { rid:st.player.travel.rid, km:st.player.travel.km }; } });
defAction('repairCar', { name:'차량 응급 수리', title:'차량 응급 수리', activity:'labor',
  cond:() => { const c = st.vehicles.car; const here = st.player.travel ? (c.at?.rid === st.player.travel.rid && Math.abs(c.at.km - st.player.travel.km) < 1) : c.at?.b === st.player.loc.b; if (!here) return '차량이 곁에 없다.'; if (!nearby('toolkit') && !nearby('carparts') && !partyMembers().some(n => n.id === 'tae')) return '공구함이나 차량 정비 부품, 또는 김태훈의 도움이 필요하다.'; return null; },
  time:60, run:(a, ctx) => { const c = st.vehicles.car; const tae = partyMembers().some(n => n.id === 'tae') || companionsAt(st.player.loc.b).some(n => n.id === 'tae');
    const p = clamp(45 + st.player.skill.mechanic * 8 + (nearby('carparts') ? 25 : 0) + (tae ? 30 : 0), 20, 97);
    if (chance(p)){ if (nearby('carparts')) takeNearby('carparts'); c.broken = false; c.condition = clamp(c.condition + (tae ? 35 : 22)); ctx.lines.push('🔧 차량 상태: 고장 → 운행 가능 (상태 ' + Math.round(c.condition) + '%)' + (tae ? ' · 김태훈이 거들었다.' : '')); if (st.events.travelEvent?.kind === 'breakdown') st.events.travelEvent = null; }
    else { st.player.skill.mechanic = Math.min(6, st.player.skill.mechanic + .2); ctx.lines.push('수리에 실패했다. 다시 시도하거나 부품을 구해야 한다.'); } } });

/* ---------- 이동 중 사건 (원인 기반) ---------- */
function rollTravelEvent(ctx){
  const p = st.player, t = p.travel, d = ROUTES[t.rid], r = st.routes[t.rid], started = st.world.started;
  const near = routeCityNear(), cp = st.cities[near] || {};
  const night = isNight(), snow = WEATHER[st.world.weather].snow;
  const opts = [];
  if (t.mode === 'car' && chance((100 - st.vehicles.car.condition) * .18 + (st.world.temp < -5 ? 3 : 0))) opts.push(['breakdown', 3]);
  if (d.car && chance(r.traffic * .08 * (snow ? 2 : 1) * (night ? 1.4 : 1))) opts.push(['accident', 2]);
  if (started && (st.cities[t.from]?.evacOrder || st.cities[t.to]?.evacOrder) && r.traffic > 50 && d.car && chance(45)) opts.push(['convoy', 3]);
  if (started && chance(cityPressure(near) * .22 + (night ? 6 : 0))) opts.push(['horde', 3]);
  if (started && chance(9 + (st.groups.raiders.active ? 6 : 0))) opts.push(['roadside', 2]);
  if (!started && chance(6)) opts.push(['roadside_pre', 1]);
  if (night && t.mode !== 'car' && !hasItem('torch') && chance(40)) ctx.lines.push('🌑 손전등이 없어 어두운 길에서 속도가 크게 떨어진다.');
  if (!opts.length) return;
  const kind = wpick(opts);
  if (kind === 'horde'){ startEncounter({ kind:'zombie', source:'travel', count:rint(2, 3) }); ctx.lines.push('⚠ 전방에 감염자 무리가 보인다.'); return; }
  startTravelEvent(kind, {}); ctx.lines.push('⚠ ' + travelEventTitle(st.events.travelEvent));
}
function startTravelEvent(kind, info){
  const t = st.player.travel;
  st.events.travelEvent = Object.assign({ kind, at:now(), rid:t.rid, km:t.km, wp:wpName(t.rid, t.km), tried:[] }, info);
  if (kind === 'breakdown') st.vehicles.car.broken = true;
  record('이동 중 상황: ' + travelEventTitle(st.events.travelEvent), 'warn');
  HOOK.openBlocking('travel');
}
function travelEventTitle(e){
  if (!e) return '';
  const cpn = e.cp ? (e.cp.by === 'army' ? '군' : '경찰') : '';
  return { checkpoint:e.wp + ' — ' + cpn + ' ' + ({ inspect:'검문소', evac:'대피 유도 검문소', cordon:'봉쇄선' }[e.cp?.mode] || '검문소'),
    closed:e.wp + ' — 도로 통제선 (민간 통행 금지)', block:e.wp + ' — ' + (st.routes[e.rid].block?.reason || '도로 차단'), snow:e.wp + ' — 적설로 차량 통행 불가',
    fuel:e.wp + ' — 연료가 바닥났다', breakdown:e.wp + ' — 차량 고장', accident:e.wp + ' — 전방 교통사고', convoy:e.wp + ' — 피난 차량 행렬',
    roadside:e.wp + ' — 도로변의 구조 요청', roadside_pre:e.wp + ' — 갓길에 멈춘 차량' }[e.kind] || e.kind;
}
function detourOptions(){
  const t = st.player.travel; if (!t) return [];
  return ROUTE_LINKS.filter(l => (l.a === t.rid || l.b === t.rid)).map(l => { const mine = l.a === t.rid ? l.akm : l.bkm, other = l.a === t.rid ? l.b : l.a, okm = l.a === t.rid ? l.bkm : l.akm;
    return { link:l, other, okm, dist:Math.abs(mine - t.km) + l.km, known:routeKnown(other) }; }).filter(x => x.dist < 25);
}
function discoverDetour(ctx){
  const t = st.player.travel; const cands = detourOptions().filter(x => !x.known);
  if (cands.length && chance(30 + st.player.skill.observation * 8 + (hasItem('binoculars') ? 15 : 0))){ const x = cands[0]; learnRoute(x.other, st.routes[x.other].status, now(), '현장 발견', 80, x.link.name + ' 표지판'); ctx.lines.push('🧭 우회로 발견: ' + ROUTES[x.other].name + ' (' + x.link.name + ')'); return true; }
  return false;
}
defAction('travelChoice', { name:'이동 상황 대응', allowBlocked:true, title:a => '대응 — ' + travelEventTitle(st.events.travelEvent),
  cond:() => !st.events.travelEvent ? '대응할 상황이 없다.' : (st.events.combat || st.events.encounter) ? '위협부터 처리해야 한다.' : null,
  custom:(a, ctx) => {
    const e = st.events.travelEvent, t = st.player.travel, p = st.player, r = st.routes[t.rid];
    const pass = tag => { (t.passed = t.passed || []).push(tag); st.events.travelEvent = null; };
    const spend = m => { const x = advanceTime(m, { activity:t.mode === 'walk' ? 'walk' : 'idle' }); if (x.interrupted) ctx.interrupted = x.interrupted; return !x.interrupted; };
    const visibleSick = p.bleeding > 0 || p.pain > 55 || p.illness > 30 || p.infected;
    switch (a.c){
      case 'cp_pass': {
        const cp = e.cp, queue = Math.round(20 + r.traffic * .8);
        if (!spend(queue)) return; ctx.lines.push('🪪 ' + (cp.by === 'army' ? '군' : '경찰') + ' 검문 대기 ' + queue + '분');
        const c = st.cities[e.cid], inbound = e.cid === t.to;
        learnCity(e.cid, { stage:stageLabel(c), infection:cityPressure(e.cid), control:Math.round(c.control) }, now(), '검문소 병력', 95); observeRoute(t.rid, '검문소 확인');
        if (cp.mode === 'cordon' && !hasItem('pass')){ ctx.lines.push('⛔ 봉쇄선: "' + CITIES[t.from].name + '에서 오는 사람은 통과할 수 없다. 격리 텐트에서 12시간 검사를 받으면 고려하겠다."'); e.tried.push('cp_pass'); e.offerQuarantine = true; return; }
        if (cp.mode === 'evac' && inbound && !hasItem('pass')){ ctx.lines.push('⛔ "대피령 지역으로는 들어갈 수 없습니다. 돌아가십시오." (통행증이 있으면 예외)'); e.tried.push('cp_pass'); return; }
        if (visibleSick && chance(70)){ ctx.lines.push('🩺 상처와 증상을 확인한 병사가 통과를 거부했다. "격리 검사를 받거나 돌아가십시오."'); e.offerQuarantine = true; e.tried.push('cp_pass'); return; }
        if (partyMembers().some(n => n.id === 'yun')) ctx.lines.push('박지연이 침착하게 신원 확인을 도와 검문이 빨라졌다.');
        ctx.lines.push('✓ 검문 통과. 병사가 앞 구간 상황을 알려줬다: ' + routeDetail(t.rid)); pass(e.cid + ':' + cp.mode); break; }
      case 'quarantine': { const h = e.kind === 'checkpoint' && e.cp.mode === 'cordon' ? 12 : 6; if (!spend(h * 60)) return; if (p.infected || p.exposure){ ctx.lines.push('🧪 격리 검사 결과: 감염 의심. 통과가 거부됐다.'); e.tried.push('quarantine'); return; } ctx.lines.push('🧪 ' + h + '시간 격리 검사 후 통과 허가를 받았다.'); pass(e.cid + ':' + (e.cp?.mode || 'closed')); if (e.kind === 'closed') pass('closed'); break; }
      case 'closed_pass': { if (!hasItem('pass')){ ctx.lines.push('⛔ 통행증이 없다. 회차 지시를 받았다.'); return; } if (!spend(25)) return; ctx.lines.push('🪪 임시 통행증을 보여 주고 통제선을 통과했다.'); pass('closed'); break; }
      case 'block_clear': { if (!spend(rint(30, 55))) return; p.fatigue = clamp(p.fatigue + 8); st.buildings[p.loc.b] && (st.buildings[p.loc.b].noise += 0);
        if (chance(62 + st.player.skill.strength * 5 + partyMembers().length * 10)){ ctx.lines.push('🛠 차량들을 밀어내 한 차로를 확보했다. 이 구간 차단이 풀렸다.'); r.block = null; observeRoute(t.rid); pass('block' + e.since); }
        else { ctx.lines.push('장애물이 너무 무겁다. 다른 방법을 찾아야 한다.'); e.tried.push('block_clear'); if (st.world.started && chance(30)) startEncounter({ kind:'zombie', source:'travel', count:1 }); } break; }
      case 'offroad': { if (!spend(rint(25, 45))) return; if (t.mode === 'car'){ st.vehicles.car.condition = Math.max(0, st.vehicles.car.condition - rint(5, 14)); if (chance(18)){ st.vehicles.car.broken = true; ctx.lines.push('💥 비포장 갓길에서 차량 하부가 손상돼 멈췄다.'); startTravelEvent('breakdown', {}); return; } }
        ctx.lines.push('↪ 갓길과 농로로 차단 구간을 돌아 지나갔다.'); pass('block' + (e.since || '')); if (e.kind === 'snow') pass('snow'); discoverDetour(ctx); break; }
      case 'walkpast': { if (t.mode === 'car'){ st.vehicles.car.at = { rid:t.rid, km:t.km, parked:true }; t.mode = 'walk'; ctx.lines.push('🚗 차량을 ' + e.wp + '에 두고 걸어서 지나간다.'); } if (!spend(12)) return; pass('block' + (e.since || '')); pass('snow'); break; }
      case 'detour': { const x = detourOptions().find(o => o.other === a.to && o.known); if (!x){ ctx.lines.push('알고 있는 우회로가 없다.'); return; }
        const speed = routeSpeed(x.other, t.mode); if (!spend(Math.round(x.dist / speed * 60))) return;
        const od = ROUTES[x.other]; const dirToSame = (od.a === t.to || od.b === t.to); if (!dirToSame){ ctx.lines.push('그 길은 다른 방향이다.'); return; }
        t.rid = x.other; t.km = x.okm; t.dir = od.b === t.to ? 1 : -1; t.passed = []; st.events.travelEvent = null;
        if (t.mode === 'car') st.vehicles.car.at = { rid:t.rid, km:t.km };
        ctx.lines.push('↪ ' + x.link.name + '을(를) 지나 ' + od.name + '(으)로 갈아탔다.'); observeRoute(x.other); break; }
      case 'wait': { if (!spend(a.min || 60)) return; ctx.lines.push('⏳ 기다렸다.'); if (e.kind === 'block' && !r.block){ ctx.lines.push('차단이 풀렸다.'); st.events.travelEvent = null; } else if (e.kind === 'convoy'){ ctx.lines.push('행렬이 조금 움직였다.'); st.events.travelEvent = null; } else if (e.kind === 'accident'){ st.events.travelEvent = null; } break; }
      case 'gascan': { if (!takeNearby('gas')){ ctx.lines.push('예비 연료가 없다.'); return; } if (!spend(8)) return; st.vehicles.car.fuel += 5; ctx.lines.push('⛽ 예비 연료 5L를 넣었다.'); st.events.travelEvent = null; break; }
      case 'siphon': { if (!spend(35)) return; if (st.world.started && chance(55)){ const g = rint(2, 5); st.vehicles.car.fuel += g; ctx.lines.push('⛽ 버려진 차량에서 연료 ' + g + 'L를 빼냈다.'); st.events.travelEvent = null; } else { ctx.lines.push('남아 있는 연료를 찾지 못했다.'); e.tried.push('siphon'); } break; }
      case 'help': { if (!spend(20)) return; if (e.kind === 'accident' || e.kind === 'roadside_pre'){ st.player.stress = clamp(st.player.stress - 3); ctx.lines.push('🚑 부상자를 갓길로 옮기고 신고를 도왔다. 운전자가 앞쪽 도로 사정을 알려줬다.'); observeRoute(t.rid, '현장 운전자'); st.events.travelEvent = null; st.history.stats.helped++; break; }
        // 사태 이후 도로변 구조 요청
        if (st.groups.raiders.active && chance(25)){ const lost = Object.keys(p.inv).filter(k => ITEMS[k].type !== 'key').slice(0, 2); for (const k of lost) addTo(p.inv, k, -1); ctx.lines.push('⚠ 함정이었다. 숨어 있던 사람들이 ' + lost.map(k => ITEMS[k].name).join(', ') + '을(를) 빼앗아 달아났다.'); st.player.stress = clamp(st.player.stress + 10); st.events.travelEvent = null; break; }
        const give = ['water05','bar','bandage'].find(k => takeNearby(k)); ctx.lines.push(give ? '🤝 ' + ITEMS[give].name + '을(를) 건넸다.' : '🤝 가진 게 없어 상처만 살펴 줬다.');
        const m = st.npcs.minho; if (!m.met){ m.met = m.known = true; m.trust = give ? 25 : 12; { const gb = t.dir === 1 ? ROUTES[t.rid].gateB : ROUTES[t.rid].gateA; m.loc = { city:B[gb].city, b:gb }; } addMemory('minho', 'rescued', '길가에서 도움을 받았다', give ? 20 : 8); ctx.lines.push('"정민호입니다. 이 은혜는 잊지 않을게요." 그는 ' + B[m.loc.b].name + ' 쪽으로 간다고 했다.'); learnNpc('minho', m.loc.city, m.loc.b, now(), '직접 대화', 90); }
        else { ctx.lines.push('생존자가 감사 인사와 함께 근처 위험 지역을 알려줬다.'); observeCity(routeCityNear(), '생존자 증언'); }
        discoverDetour(ctx) || null; st.history.stats.helped++; st.events.travelEvent = null; break; }
      case 'ignore': { st.player.stress = clamp(st.player.stress + (e.kind === 'roadside' ? 3 : 0)); st.events.travelEvent = null; ctx.lines.push('그냥 지나쳤다.'); break; }
      case 'observe': { if (!spend(10)) return; observeRoute(t.rid, '현장 관측'); ctx.lines.push('👁 ' + routeDetail(t.rid)); if (!discoverDetour(ctx)) ctx.lines.push('알려지지 않은 우회로는 찾지 못했다.'); e.tried.push('observe'); break; }
      case 'continue': { st.events.travelEvent = null; if (e.kind === 'breakdown' && t.mode === 'car'){ st.vehicles.car.broken = true; } break; }
    }
  } });
