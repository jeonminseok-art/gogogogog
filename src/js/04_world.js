/* ===================== 세계 시뮬레이션: 감염 · 정부 대응 · 기반시설 · 도로 · 건물 · 경제 =====================
   플레이어가 보지 않는 곳에서도 매 정시 갱신된다. 실제 상태(st.cities/routes/buildings)는
   플레이어 지식(st.intel)과 분리되어 있으며, 뉴스·관측·대화를 통해서만 지식이 갱신된다. */

const STAGES = ['평시','원인불명 환자 조사','관계기관 합동 대응','감염 의심 지역 격리','의료시설 지원','경찰 통제 확대','군 병력 지원','광역 교통 제한','주민 대피·보호시설 운영','통제 유지','회복'];
function stageLabel(c){ if (c.failed) return st && c.failedAt != null && now() - c.failedAt > 2880 ? '장기 봉쇄' : '통제 실패'; return STAGES[c.stage] || '평시'; }
function pressure(I){ return Math.round(100 * (1 - Math.exp(-I * 9))); }
function cityPressure(id){ return pressure(st.cities[id]?.I || 0); }
function preludePhase(){ if (st.world.started) return 6; const h = (st.world.outbreakAt - now()) / 60; return h > 96 ? 0 : h > 72 ? 1 : h > 48 ? 2 : h > 24 ? 3 : h > 6 ? 4 : 5; }
function neighbors(city){ return Object.entries(ROUTES).filter(([, r]) => r.a === city || r.b === city).map(([id, r]) => ({ rid:id, other:r.a === city ? r.b : r.a })); }

/* ---------- 감염 발생 ---------- */
function startOutbreak(){
  const w = st.world; if (w.started) return;
  w.started = true; w.startedAt = now();
  const c = st.cities[w.originCity]; c.I = .0025; c.firstCase = now(); c.stage = 1; c.stageAt = now(); c.peakI = c.I;
  for (const id of Object.keys(B)) assignHazards(id);
  const ob = st.buildings[w.originB]; seedInfestation(w.originB, 5);
  // 근처 상점은 즉시 일반 영업을 멈춘다
  if (ob.stock) setShopMode(w.originB, 'CLOSED');
  const p = st.player, here = p.travel ? 'travel' : p.activity === 'work' || p.loc.b === 'OFFICE' ? 'work' : p.activity === 'sleep' ? 'sleep' : p.loc.b === 'HOME' ? 'home' : B[p.loc.b]?.store ? 'shop' : 'outside';
  st.events.crisis = { at:now(), ctx:here, b:p.loc.b, phase:'start', present:npcsAt(p.loc.b).map(n => n.id) };
  st.events.current = null; st.events.queue = [];
  record('⚠ ' + stamp() + ' — ' + B[w.originB].name + '(' + CITIES[w.originCity].name + ') 주변에서 연쇄 폭력·이상 행동 신고가 폭증했다. 감염 사태가 시작됐다.', 'danger');
  publishOutbreakNews();
  for (const n of Object.values(st.npcs)) npcOnOutbreak(n);
  HOOK.openBlocking('crisis');
}
function assignHazards(bid){
  const d = B[bid]; if (d.residence || d.kind === 'safezone') return;
  const H = [['깨진 유리와 미끄러운 바닥','clean',15],['무너진 진열대·선반','clean',25],['가스 냄새','vent',15],['누전된 배선','tool',20],['불안정한 천장재','tool',30]];
  for (const r of Object.values(st.buildings[bid].rooms)) if (!r.hazard && !r.secured && chance(['hospital','transit','shop','warehouse'].includes(d.kind) ? 28 : 15)){ const h = pick(H); r.hazard = { name:h[0], fix:h[1], min:h[2] }; }
}
function infestTarget(bid){ const d = B[bid], c = st.cities[d.city]; if (!c || CITIES[d.city].external) return 0; return Math.round(c.I * d.infest * 14); }
function seedInfestation(bid, extra = 0){
  if (B[bid].residence) return;
  const bs = st.buildings[bid]; const rooms = Object.values(bs.rooms).filter(r => !r.secured);
  if (!rooms.length) return; let n = infestTarget(bid) + extra - bs.infestation;
  while (n-- > 0){ const r = pick(rooms); if (r.infected < 4){ r.infected++; r.cleared = false; } }
  bs.infestation = sum(Object.values(bs.rooms), r => r.infected);
}

/* ---------- 정시 갱신 ---------- */
function hourlyTick(){
  st.world.temp = hourTemp();
  for (const id of CORE_CITIES) cityHour(id);
  externalHour();
  infraHour();
  for (const id of Object.keys(ROUTES)) routeHour(id);
  for (const id of Object.keys(B)) buildingHour(id);
  nationalHour();
  for (const n of Object.values(st.npcs)) npcHour(n);
  newsHour();
  eventsHour();
  updateGoals();
}
function dailyTick(d){
  rollWeather(d); st.world.temp = hourTemp();
  for (const b of baseList()){ if (b.designated){ b.cleanliness = clamp(b.cleanliness - .8 - b.companions.length * .4); } companionUpkeep(b); }
  if (!st.world.started) record('DAY ' + d + ' (' + dateStr() + ') · ' + WEATHER[st.world.weather].icon + ' ' + WEATHER[st.world.weather].name + '. 도시는 아직 평소처럼 움직인다.', 'day');
  else record('DAY ' + d + ' · ' + WEATHER[st.world.weather].name + ' ' + st.world.temp + '℃ · 감염 사태 ' + Math.floor((now() - st.world.startedAt) / 1440 + 1) + '일째.', 'day');
  npcDaily(); dayEvents(d);
}

/* ---------- 도시 ---------- */
function routeFlow(rid){ const r = st.routes[rid]; if (!r) return 0; if (r.closed) return .08; if (r.block) return .2; const cp = Object.keys(r.checkpoints).length; return (r.traffic / 100) * (cp ? .45 : 1); }
function cityHour(id){
  const c = st.cities[id], def = CITIES[id], h = hourOf(), started = st.world.started;
  const rush = (h >= 7 && h <= 9) || (h >= 17 && h <= 19) ? 1.35 : h >= 23 || h < 5 ? .35 : 1;
  if (!started){
    const ph = preludePhase();
    c.panic = clamp(ph * 6 + (id === st.world.originCity ? ph * 3 : 0), 0, 40);
    c.unrest = clamp(3 + ph * 2.2);
    c.traffic = clamp((30 + c.panic * .4) * rush * def.density + 6);
    if (id === st.world.originCity && ph >= 2) c.hospital = clamp(100 - ph * 4);
    return;
  }
  // 감염 확산 (단순화한 로지스틱 모델 + 도로 이동량에 따른 유입). 도시마다 행정 대응 능력(govEff)이 다르다.
  const eff = c.govEff || 1, K = .5 + .35 * def.density;
  const containment = clamp((c.quarantine ? .22 : 0) + (c.stage >= 4 ? .08 : 0) + (c.stage >= 5 ? .12 : 0) + Math.max(0, c.army) * .12 + (c.curfew ? .08 : 0), 0, .8) * (c.control / 100) * Math.min(1.25, eff);
  if (c.I > 0){
    const r0 = .062 * (.35 + .65 * def.density);
    const growth = r0 * c.I * Math.max(0, 1 - c.I / K) * (1 - Math.min(.95, containment));
    const removal = (Math.max(0, c.army) * .011 + c.medTeams * .004 + (c.stage >= 5 ? .004 : 0)) * c.I * (c.control / 100) * eff;
    c.I = clamp(c.I + growth - removal, 0, .85);
    if (c.I < .0004 && c.stage >= 4){ c.I = 0; }
  }
  for (const { rid, other } of neighbors(id)){
    const o = st.cities[other]; if (!o || CITIES[other].external || o.I <= 0) continue;
    const screened = st.routes[rid].checkpoints[id] ? .35 : 1;   // 이 도시 쪽 검문소가 유입을 일부 걸러낸다
    const flow = routeFlow(rid) * (o.evacOrder ? 1.8 : 1) * screened;
    if (c.I === 0 && !c.recovered){ if (chance(Math.min(18, 260 * flow * o.I))) { c.I = .0015; c.firstCase = c.firstCase ?? now(); c.stage = Math.max(c.stage, 1); c.stageAt = now();
        record(CITIES[id].name + '에서 첫 감염 의심 사례가 발생했다는 소식이 퍼진다. (' + ROUTES[rid].name + ' 경유 유입 추정)', 'warn'); newsCityFirstCase(id, rid); } }
    else if (c.I > 0 || c.recovered) c.I = clamp(c.I + .0006 * flow * o.I * (1 - containment * .6), 0, .85);
  }
  c.peakI = Math.max(c.peakI, c.I);
  c.cases = Math.round(c.I * def.pop);
  const beds = def.pop * .004, severe = c.cases * .12;
  c.hospital = clamp(100 - severe / beds * 100 + c.medTeams * 18);
  // 통제력·불안
  const rec = (c.control < 96 ? .22 : 0) + c.army * .32 + (c.stage >= 5 ? .18 : 0) + (c.recovered ? .4 : 0);
  const loss = c.I * 9.5 + c.unrest * .01 + (c.hospital < 10 ? .25 : 0) + (c.failed ? .4 : 0);
  c.control = clamp(c.control + rec - loss);
  c.unrest = clamp(c.unrest + c.I * 5 + (c.food < 40 ? .4 : 0) + (c.power < 40 ? .3 : 0) - c.control * .0045 - .08);
  c.panic = clamp(c.panic + c.I * 4 - .3);
  c.traffic = clamp((22 + c.panic * .5 + (c.evacOrder ? 34 : 0)) * rush * def.density * (c.failed ? .45 : 1) + 4);
  // 생필품 공급 (물류 경로·치안·연료에 의존)
  const logisticsOK = c.control > 45 && c.I < .3 && neighbors(id).some(x => !st.routes[x.rid].closed && !st.routes[x.rid].block);
  c.food = clamp(c.food + (logisticsOK ? 1.4 : -1.3) - c.panic * .02 - (c.refugees > 0 ? c.refugees / 4000 : 0));
  c.fuel = clamp(c.fuel + (logisticsOK ? 1.2 : -1.1) - c.panic * .015);
  c.gas = clamp(c.gas + (c.control > 40 ? .6 : -(40 - c.control) * .06));
  c.stationOn = id !== 'BUKRYEONG' || c.power > 20 || st.world.infra.BR_TEL.backup > 0;
  governmentUpdate(id);
}
function governmentUpdate(id){
  const c = st.cities[id], N = st.world.national, before = c.stage, wasFailed = c.failed;
  if (c.I <= 0 && !c.recovered) return;
  let s = c.stage;
  if (c.recovered && c.I > .02){ c.recovered = false; c.quarantine = true; c.curfew = true; s = 5; record(CITIES[id].name + '에서 감염이 다시 확산되고 있다. 통제가 재개됐다.', 'warn'); }
  const since = (now() - (c.firstCase ?? now())) / 60;
  if (!c.failed){
    if (s < 1) s = 1;
    if (s < 2 && (c.I > .003 || since > 3)) s = 2;
    if (s < 3 && c.I > .009) { s = 3; c.quarantine = true; }
    if (s < 4 && c.I > .018){ if (N.medical > 0){ N.medical--; c.medTeams++; s = 4; } else s = 4; }
    if (s < 5 && c.I > .035){ s = 5; c.curfew = true; }
    if (s < 6 && c.I > .06){ const units = Math.min(2, N.army); if (units > 0){ N.army -= units; c.army += units; } s = 6; }
    if (s < 7 && (c.I > .09 || (c.stage >= 6 && since > 30))) s = 7;
    if (s < 8 && c.I > .13){ s = 8; c.evacOrder = true; c.shelterOpen = true; c.convoyNext = now() + 240; }
    if (c.control < 18 && c.I > .22){ c.failed = true; c.failedAt = now(); s = 9; c.shelterOpen = c.shelterOpen && chance(30); c.curfew = false; c.quarantine = false;
      if (c.army > 0){ N.army += c.army; c.army = -1; } else c.army = -1;
      record('⚠ ' + CITIES[id].name + '의 행정·치안 통제가 무너졌다. 경찰과 군이 외곽으로 물러나기 시작했다는 무전이 잡힌다.', 'danger'); }
    else if (s >= 5 && s < 9 && c.control > 55 && c.I < c.peakI * .7) s = 9;
    if (s >= 9 && !c.failed && c.I < .01 && c.control > 60){ s = 10; c.recovered = true; c.evacOrder = false; c.curfew = false;
      if (c.army > 0){ N.army += c.army; c.army = 0; } }
  }
  if (s !== before || c.failed !== wasFailed){ c.stage = s; c.stageAt = now(); newsStageChange(id, before); }
}
function externalHour(){
  const N = st.world.national, W = st.cities.WONJU, C = st.cities.COAST;
  const maxStage = Math.max(...CORE_CITIES.map(i => st.cities[i].stage));
  if (!W.safeOpen && st.world.started && (N.alert >= 4 || maxStage >= 6)){ W.safeOpen = true; W.control = 90; newsSafeZone('WONJU'); }
  if (!C.safeOpen && st.world.started && maxStage >= 8){ C.safeOpen = true; C.control = 80; newsSafeZone('COAST'); }
  const failed = CORE_CITIES.filter(i => st.cities[i].failed).length;
  if (W.safeOpen && failed >= 3 && dayOf() > 24 && chance(.4)){ W.safeOpen = false; record('원주 통제선이 민간인 접수를 중단했다는 방송이 나온다.', 'danger'); newsSafeClosed('WONJU'); }
}
function nationalHour(){
  const N = st.world.national; const prev = N.alert;
  const m = Math.max(0, ...CORE_CITIES.map(i => st.cities[i].stage));
  N.alert = st.world.started ? clamp(Math.ceil(m / 2), 1, 5) : 0;
  if (N.alert >= 1) N.research = clamp(N.research + .06);
  if (N.alert !== prev && N.alert > prev) newsNationalAlert(N.alert);
}

/* ---------- 기반시설 (노드 단위, 여러 도시가 공유) ---------- */
function infraHour(){
  const I = st.world.infra, started = st.world.started;
  for (const [nid, node] of Object.entries(INFRA)){
    const n = I[nid]; const cities = Object.keys(node.feeds).filter(c => st.cities[c]);
    const staff = cities.length ? sum(cities, c => st.cities[c].control * node.feeds[c]) / sum(cities, c => node.feeds[c]) : 100;
    const storm = WEATHER[st.world.weather].heavy && chance(4) ? rint(3, 9) : 0;
    let delta = -storm;
    if (started && staff < 50) delta -= (50 - staff) * .022;
    if (staff > 65 && n.health < 100) delta += .45;
    if (nid === 'DAM_WTP' || nid === 'DAM_HYDRO'){ const g = st.buildings.DAM.fac.damGate; if (g && now() - g.lastCheck < 2880) delta += .25; }
    if (nid === 'DAM_HYDRO' && st.buildings.DAM.fac.damHydro?.on) delta += .3;
    n.health = clamp(n.health + delta);
    if (storm && n.health < 90) record(node.name + '에 악천후 피해가 보고됐다.', 'warn');
  }
  for (const id of CORE_CITIES){
    const c = st.cities[id], def = CITIES[id];
    const grid = INFRA[def.grid] ? I[def.grid].health : 100;
    let power = id === 'DOUNSAN' ? I.DAM_HYDRO.health : grid * .85 + I.DAM_HYDRO.health * .15;
    if (c.control < 25) power = Math.min(power, 55);
    c.power = clamp(c.power + (power - c.power) * .5);
    if (def.water === 'DAM_WTP') c.water = clamp(Math.min(I.DAM_WTP.health, c.power + 25));
    else if (def.water === 'WELL') c.water = clamp(45 + c.power * .5); else c.water = 85;
    const tel = I[def.telecom];
    if (c.power < 30) tel.backup = Math.max(0, tel.backup - 1); else tel.backup = Math.min(72, tel.backup + 2);
    let mob = tel.health * (c.power < 30 && tel.backup <= 0 ? .22 : 1);
    if (id === 'BAEKSAN' || id === 'DOUNSAN') mob = Math.min(mob, I.RELAY_TEL.health * (st.cities.DOUNSAN.power < 30 && I.RELAY_TEL.backup <= 0 ? .25 : 1));
    c.mobile = clamp(c.mobile + (mob - c.mobile) * .6);
    const backbone = st.world.national.alert >= 5 ? clamp(100 - (dayOf() - dayOf(st.world.startedAt)) * 2.2, 25, 100) : 100;
    c.internet = clamp(Math.min(c.mobile + 5, backbone, c.power + 30));
  }
  st.world.radio.BRFM = st.cities.BUKRYEONG.stationOn;
  st.world.radio.SURV = st.world.started && dayOf() - dayOf(st.world.startedAt) >= 4;
}

/* ---------- 도로 ---------- */
function routeHour(rid){
  const r = st.routes[rid], d = ROUTES[rid], ca = st.cities[d.a], cb = st.cities[d.b];
  const prev = r.status + '|' + (r.closed?.reason || '') + '|' + Object.keys(r.checkpoints).sort().join(',');
  // 교통량
  const ends = [ca, cb].filter(Boolean);
  const evac = ends.some(c => c.evacOrder) ? 38 : 0; const panic = Math.max(...ends.map(c => c.panic || 0));
  const h = hourOf(); const rush = (h >= 7 && h <= 9) || (h >= 17 && h <= 19) ? 1.3 : h < 5 ? .3 : 1;
  r.traffic = clamp((d.traffic + evac + panic * .4) * rush * (r.closed ? .25 : 1) * (ends.some(c => c.failed) ? .6 : 1));
  // 검문 (도시 격리 단계 이상이면 그 도시 쪽 끝에 설치)
  r.checkpoints = {};
  if (st.world.started) for (const [cid, c, km] of [[d.a, ca, 2],[d.b, cb, d.km - 2]]){
    if (!c || CITIES[cid].external) continue;
    if (c.stage >= 3 && !c.failed && !c.recovered) r.checkpoints[cid] = { by:c.army > 0 ? 'army' : 'police', km, mode:c.stage >= 8 ? 'evac' : 'inspect' };
    if (c.failed) for (const [oid, o] of [[d.a, ca],[d.b, cb]]) if (oid !== cid && o && !o.failed && o.stage >= 6) r.checkpoints[oid] = { by:'army', km:oid === d.a ? 2 : d.km - 2, mode:'cordon' };
  }
  if (d.b === 'WONJU' && st.cities.WONJU.safeOpen) r.checkpoints.WONJU = { by:'army', km:d.km - 1, mode:'safegate' };
  // 통제 (간선도로 광역 교통 제한)
  let closed = null;
  if (st.world.started && d.kind === 'highway' && ends.some(c => c.stage >= 7 && !c.failed && !c.recovered)) closed = { by:'gov', reason:'광역 교통 제한 — 민간 차량 통행 금지 (통행증 소지자 예외)', pass:true };
  if (d.b === 'WONJU' && !st.cities.WONJU.safeOpen && st.world.started && dayOf() > 2) closed = closed || null;
  r.snowClosed = d.kind === 'mountain' && (r.snowClosed ? st.world.snow > 16 : st.world.snow > 26);  // 적설 통제는 이력 현상(hysteresis)으로 깜빡임 방지
  r.closed = closed;
  // 물리적 차단: 교통량·날씨·야간에 따른 사고, 피난 행렬의 방치 차량
  if (r.block && now() >= r.block.until){ r.block = null; }
  if (!r.block && d.car){
    const p = (r.traffic / 100) * .5 * (WEATHER[st.world.weather].snow ? 2.2 : 1) * (isNight() ? 1.5 : 1) * (d.kind === 'mountain' ? 1.6 : 1) + (st.world.snow > 20 && d.kind === 'mountain' ? .8 : 0);
    if (chance(p)) r.block = { km:rint(Math.round(d.km * .2), Math.round(d.km * .8)), reason:WEATHER[st.world.weather].snow ? '빙판길 다중 추돌 사고' : '교통사고', clearable:true, until:now() + rint(90, 420), since:now() };
    else if (st.world.started && evac && r.traffic > 65 && chance(3)) r.block = { km:rint(Math.round(d.km * .3), Math.round(d.km * .7)), reason:'버려진 피난 차량 행렬', clearable:true, until:now() + rint(1440, 4320), since:now() };
  }
  const cps = Object.keys(r.checkpoints).length;
  r.status = r.closed ? 'closed' : (r.block && !r.block.walkOk) ? 'blocked' : r.snowClosed ? 'snow' : cps ? 'checkpoint' : r.traffic > 72 ? 'congested' : 'open';
  const cur = r.status + '|' + (r.closed?.reason || '') + '|' + Object.keys(r.checkpoints).sort().join(',');
  if (cur !== prev){ r.lastChange = now(); newsRouteChange(rid, prev.split('|')[0]); }
}
const ROUTE_STATUS = { open:'통행 가능', congested:'정체', checkpoint:'검문 운영', closed:'통제 (통행 금지)', blocked:'도로 차단', snow:'적설 통제', unknown:'미확인' };

/* ---------- 건물 (감염자 유입·상점 운영) ---------- */
function buildingHour(bid){
  const bs = st.buildings[bid], d = B[bid], c = st.cities[d.city];
  if (bs.noise > 0) bs.noise = Math.max(0, bs.noise - 1.6);
  for (const [fid, f] of Object.entries(bs.fac)){
    const k = FAC[fid]?.kind;
    if (k === 'gen' && f.on){ f.fuel = Math.max(0, f.fuel - .6); bs.noise = clamp(bs.noise + 6); if (f.fuel <= 0){ f.on = false; record(d.name + '의 ' + FAC[fid].name + ' 연료가 떨어져 멈췄다.', 'warn'); } }
    if (k === 'fridge'){ if (!powered(bid, true)){ f.unpoweredHours++; if (f.unpoweredHours > 24 && f.stock > 0 && chance(6)){ f.stock--; } } else f.unpoweredHours = 0; }
  }
  if (st.world.started && c && !CITIES[d.city].external && !d.residence){
    const base = st.bases[bid];
    const target = infestTarget(bid) + (bs.lureUntil > now() ? 0 : 0);
    const gateClosed = Object.entries(bs.fac).some(([fid, f]) => FAC[fid]?.kind === 'door' && f.closed);
    if (bs.infestation < target && chance((target - bs.infestation) * 12 * (gateClosed ? .2 : 1) * (base?.designated ? .25 : 1))){
      const cands = Object.values(bs.rooms).filter(r => !r.secured && r.infected < 4);
      if (cands.length){ const r = pick(cands); r.infected++; r.cleared = false; }
    } else if (bs.infestation > target + 2 && chance(8)){ const r = Object.values(bs.rooms).find(r => r.infected > 0); if (r) r.infected--; }
    bs.infestation = sum(Object.values(bs.rooms), r => r.infected);
  }
  if (bs.stock) shopHour(bid);
}
function shopOpenHours(bid){ if (['CONV','FUEL','HC_TERMINAL'].includes(bid)) return [0, 24]; if (bid === 'PHARM') return [9, 21]; return [10, 22]; }
function shopIsOpenNow(bid){ const bs = st.buildings[bid]; if (!bs.stock) return false; if (!['OPEN','LIMITED'].includes(bs.shopMode)) return false; const [a, b] = bs.shopMode === 'LIMITED' ? [10, 18] : shopOpenHours(bid); const h = hourOf(); return h >= a && h < b; }
function setShopMode(bid, mode){
  const bs = st.buildings[bid]; if (bs.shopMode === mode) return; const prev = bs.shopMode; bs.shopMode = mode;
  if (['CLOSED','LOOTED'].includes(mode) && !bs.stockMoved){
    const objs = Object.values(bs.objects).filter(o => !o.powered); let j = 0;
    for (const [it, q] of Object.entries(bs.stock)){ if (q <= 0) continue; const share = Math.floor(q * (mode === 'LOOTED' ? .15 : .55)); if (share && objs.length){ const o = objs[(j++) % objs.length]; o.loot[it] = (o.loot[it] || 0) + share; } bs.stock[it] = 0; }
    bs.stockMoved = true;
  }
  newsShopChange(bid, prev, mode);
}
function shopHour(bid){
  const bs = st.buildings[bid], d = B[bid], c = st.cities[d.city], h = hourOf();
  // 수요: 평소 판매 + 불안에 따른 사재기 (재고는 실제로 줄어든다)
  if (shopIsOpenNow(bid)){
    const demand = (c.panic || 0) / 18 + (st.world.started ? .5 : .08);
    for (const it of Object.keys(bs.stock)){ if (bs.stock[it] > 0 && ['water','water05','can','rice','ramen','bar','meal','bat','gas','bandage','pain'].includes(it) && chance(demand * 14)) bs.stock[it] = Math.max(0, bs.stock[it] - 1); }
  }
  // 물류 차량 입고 (도시 물류 상태가 좋을 때만)
  if (h === 6 && ['OPEN','LIMITED'].includes(bs.shopMode) && c.food > 45 && now() - bs.lastRestock > 1200){
    let n = 0; for (const [it, base] of Object.entries(bs.baseStock)){ const add = Math.max(0, Math.round((base - bs.stock[it]) * (c.food / 100) * (st.world.started ? .35 : .6))); if (add > 0){ bs.stock[it] += add; n += add; } }
    bs.lastRestock = now(); bs.sold = {};
    if (n > 0 && (st.player.loc.b === bid || chance(15))) record(d.name + '에 물류 차량이 도착해 재고 ' + n + '개가 채워졌다.', 'econ');
  }
  if (!st.world.started) return;
  // 운영 상태 결정 (도시마다 날짜가 아니라 실제 상황으로 달라진다)
  if (['CLOSED','LOOTED'].includes(bs.shopMode)){
    if (c.recovered && c.food > 55 && bs.shopMode === 'CLOSED' && chance(4)){ bs.shopMode = 'LIMITED'; bs.stockMoved = false; record(d.name + '이(가) 제한 영업을 재개했다.', 'econ'); }
    return;
  }
  if (bs.infestation >= 3 || c.control < 30 || (c.failed && chance(30))) setShopMode(bid, c.unrest > 55 ? 'LOOTED' : 'CLOSED');
  else if (c.stage >= 3 || c.food < 60 || c.panic > 30){ if (bs.shopMode === 'OPEN') setShopMode(bid, 'LIMITED'); }
}
function cardOK(city){ const c = st.cities[city]; return !!c && c.internet > 40 && c.power > 40; }
function priceOf(bid, it){
  const bs = st.buildings[bid], c = st.cities[B[bid].city], base = ITEMS[it].price;
  const essential = ['water','water05','can','rice','ramen','bar','meal','bat','gas','bandage','pain','medkit','torch'].includes(it);
  let m = 1;
  if (!st.world.started && essential) m += (c.panic || 0) / 160;
  if (bs.shopMode === 'LIMITED') m = 1.3 + (100 - c.food) / 120 + (essential ? .2 : 0);
  return Math.round(base * m / 100) * 100;
}
