/* ===================== 게임 상태 생성 · 저장 · 불러오기 · 이전 버전 변환 ===================== */

function makeObjectState(oid, rid, name){
  const ex = OBJ[name] || {};
  return { id:oid, room:rid, name, locked:!!ex.locked, key:ex.key || null, inspected:false, searched:false, condition:100,
           powered:!!ex.powered, sound:ex.sound || 8, loot:Object.assign({}, ex.loot || {}) };
}
function facInit(fid){
  const f = FAC[fid] || {};
  if (f.kind === 'door') return { closed:false };
  if (f.kind === 'gen') return { on:false, fuel:0 };
  if (f.kind === 'supply') return { taken:false };
  if (f.kind === 'garden') return { planted:false, plantedAt:0, ready:0, water:0 };
  if (f.kind === 'fridge') return { stock:3, unpoweredHours:0 };
  if (f.kind === 'hydro') return { repaired:false, on:false };
  if (f.kind === 'damgate') return { lastCheck:-1e9 };
  return {};
}
function stockFor(id){ return ['panel','power','sat','generator','stove','bike','eheater','woodStove'].includes(id) ? 1 : ['rainbarrel','watertank','filter','bag','jacket','binoculars','toolkit','medkit'].includes(id) ? 3 : 10; }
function makeBuildingState(id){
  const d = B[id], rooms = {}, objects = {}, fac = {};
  d.rooms.forEach(([floor, name, objs, facs], ri) => {
    const rid = id + '_R' + ri;
    rooms[rid] = { id:rid, idx:ri, floor, name, visited:false, investigated:false, explored:false, cleared:false, cleaned:false, secured:false,
                   infected:0, hazard:null, hazardKnown:false, objects:[], facs:facs.slice() };
    objs.forEach((on, oi) => { const oid = rid + '_O' + oi; objects[oid] = makeObjectState(oid, rid, on); rooms[rid].objects.push(oid); });
    for (const f of facs) fac[f] = facInit(f);
  });
  // 건물 기본 물자를 잠기지 않은 일반 수납에 분배
  const pool = Object.values(objects).filter(o => !o.powered);
  const keys = Object.keys(d.loot || {}).filter(k => ITEMS[k] && d.loot[k] > 0);
  keys.forEach((k, i) => { if (!pool.length) return; const o = pool[(i * 3 + 1) % pool.length]; o.loot[k] = (o.loot[k] || 0) + d.loot[k]; });
  if (KEY_PLACEMENT[id]){ const t = pool.find(o => !o.locked); if (t) t.loot[KEY_PLACEMENT[id]] = 1; }
  if (id === 'POLICE'){ const t = pool.find(o => o.name === '사물함'); if (t) t.loot.keycard = 1; }
  const stock = d.store ? Object.fromEntries(d.store.map(i => [i, stockFor(i)])) : null;
  return { id, visited:false, firstVisit:null, lastVisit:null, surveyed:false, structure:false, infestation:0, occupiedBy:null,
           noise:0, damage:0, lureUntil:0, shopMode:d.store ? 'OPEN' : null, stock, baseStock:stock ? Object.assign({}, stock) : null,
           sold:{}, lastRestock:0, rooms, objects, fac, claim:null, cordoned:false };
}
function makeBase(bid){
  const d = B[bid], p = d.base || { title:d.name, insulation:1, defense:20, comfort:30, size:60, chimney:false, noise:20, feature:'' };
  const stoveFac = d.rooms.some(r => (r[3] || []).some(f => FAC[f]?.kind === 'stove'));
  return { id:bid, name:p.title || d.name, designated:false, since:null, insulation:p.insulation, defBase:p.defense, barricade:0,
    comfort:p.comfort, cleanliness:60, size:p.size, chimney:!!p.chimney || stoveFac, feature:p.feature || '',
    storage:{}, temp:bid === 'HOME' ? 21 : 8, water:bid === 'HOME' ? 3 : 0, raw:0, cleanCap:12, rawCap:0, purifier:false, filterLife:0, rain:false,
    battery:0, batteryCap:0, solarW:0, solarSnow:false, gen:{ installed:false, on:false, fuel:0, rated:850 },
    stove:{ installed:stoveFac, on:false, wood:0, soot:0 }, centralHeat:bid === 'HOME', heatOn:bid === 'HOME',
    devices:{ light:false, fridge:bid === 'HOME', router:bid === 'HOME', heatmat:false, eheater:false, satellite:false },
    installed:{ led:false, heatmat:false, eheater:false, satellite:false, radio:false },
    lightCurtain:false, bedReady:bid === 'HOME', watch:0, heatSource:'없음', powerLast:{ loadW:0, solarW:0, source:'없음' },
    powerStats:{ used:0, solar:0, grid:0, gen:0, deficit:0 }, lastAttack:-1e9, companions:[] };
}
function makeCityState(id){
  const c = CITIES[id];
  return { I:0, cases:0, control:100, unrest:4, hospital:100, power:100, water:100, mobile:100, internet:100, gas:100, food:100, fuel:100,
           refugees:0, traffic:0, army:0, medTeams:0, stage:0, stageAt:0, firstCase:null, quarantine:false, curfew:false, evacOrder:false,
           shelterOpen:false, failed:false, recovered:false, safeOpen:false, convoyNext:0, peakI:0, panic:0, stationOn:true, lastStageNews:-1,
           govEff:st && Number.isFinite(st.rng) ? +(.55 + rng() * .85).toFixed(2) * (id === 'HACHEON' ? 1.1 : id === 'DOUNSAN' || id === 'BAEKSAN' ? .85 : 1) : 1 };
}
function makeRouteState(id){
  return { status:'open', traffic:ROUTES[id].traffic, block:null, closed:null, checkpoints:{}, snowClosed:false, lastChange:0, jam:0 };
}
function makeNpcState(id){
  const d = NPC_DEF[id], home = d.home;
  return { id, alive:true, health:100, injured:false, mood:'평온', trust:d.trust, memories:[], talks:{}, favor:null,
           loc:{ city:home ? B[home].city : 'BUKRYEONG', b:home }, activity:id === 'seoa' ? 'duty' : 'home', target:null, travel:null,
           group:null, base:null, party:false, met:!d.hidden && id !== 'parents', known:!d.hidden, missing:false, lastSeen:0, lastContact:-1e9,
           inv:{}, status:'일상', fed:0, joinedAt:null, leaving:false, story:{} };
}

function newGame(seed = newSeed()){
  st = { meta:{ version:11, build:BUILD, seed, created:Date.now(), savedAt:0, startDate:'2026-11-23', migratedFrom:null },
    rng:1 + (hashStr('dz' + seed) % 2147483645), clock:{ m:0 },
    player:{ hp:100, hunger:15, thirst:12, fatigue:8, stress:7, pain:0, cold:0, illness:0, bleeding:0, injury:'없음', infected:false, exposure:null,
      morale:55, alive:true, cash:350000, bank:450000, inv:{ water05:2, can:2, bandage:1, torch:1, bar:2 }, openWater:0, phone:100, radioCharge:80, carriedRaw:0,
      weaponWear:{}, skill:{ mechanic:2, observation:3, strength:3, survival:3, medical:1, social:3 },
      loc:{ city:'BUKRYEONG', b:'HOME', room:null }, travel:null, activity:'idle', mode:'car', party:[] },
    vehicles:{ car:{ owned:true, fuel:25, condition:88, battery:82, at:{ b:'HOME' }, inv:{}, broken:false }, bike:{ owned:false, at:null, condition:100 } },
    world:{ outbreakAt:0, started:false, startedAt:null, originCity:'BUKRYEONG', originB:'STATION', weather:0, temp:7, snow:0, lastHour:0, lastDay:0,
      national:{ alert:0, army:6, medical:4, research:0, relief:100 }, infra:{}, radio:{ BRFM:true, KBS:true, SURV:false } },
    cities:{}, routes:{}, buildings:{}, bases:{}, groups:{}, npcs:{},
    intel:{ routes:{}, cities:{}, buildings:{}, npcs:{}, facts:{}, log:[] },
    news:{ items:[], keys:{}, seq:0, poolUsed:[], legacyUsed:[] },
    events:{ chains:{}, seen:{}, queue:[], current:null, crisis:null, encounter:null, combat:null, night:null, travelEvent:null, sleepLeft:0, threads:[] },
    goals:{}, ending:null, endingsSeen:[],
    work:{ paid:{}, minutes:{}, absent:{}, overtime:{} },
    mono:{ recent:[], text:'', at:-1 },
    history:{ journal:[], stats:{ kills:0, searches:0, km:0, workDays:0, helped:0, deaths:0 } },
    ui:{ mapTab:'city', selCity:'BUKRYEONG', selB:null, district:'ALL', exploreRoom:null, exploreObj:null, commFilter:'all', commSel:null },
    lastResult:null };
  for (let i = 0; i < 5; i++) rng();
  for (const id of Object.keys(CITIES)) st.cities[id] = makeCityState(id);
  for (const id of Object.keys(ROUTES)) st.routes[id] = makeRouteState(id);
  for (const id of Object.keys(B)) st.buildings[id] = makeBuildingState(id);
  for (const id of Object.keys(INFRA)) st.world.infra[id] = { health:100, backup:72 };
  for (const id of Object.keys(NPC_DEF)) st.npcs[id] = makeNpcState(id);
  for (const id of Object.keys(GROUP_DEF)) st.groups[id] = { id, active:false, size:0, trust:0, supplies:30, met:false, deal:false };
  st.bases.HOME = makeBase('HOME');
  st.bases.HOME.storage = { water:2, can:3, rice:2, radio:1 };
  Object.values(st.buildings.HOME.rooms).forEach(r => { r.visited = r.investigated = r.explored = r.cleared = r.cleaned = true; });
  st.buildings.HOME.visited = true; st.buildings.HOME.surveyed = true; st.buildings.HOME.structure = true; st.buildings.HOME.firstVisit = 0;
  // 감염 발생 시점: DAY 0~10 중 무작위 날짜와 시각 (저장되며 불러와도 변하지 않음)
  const d = rint(0, 10), h = d === 0 ? rint(10, 22) : rint(0, 23), mi = rint(0, 59);
  st.world.outbreakAt = absAt(d, h, mi);
  st.world.originB = wpick([['STATION',25],['HOSP',25],['LAB',18],['MART',10],['HC_TERMINAL',22]]);
  st.world.originCity = B[st.world.originB].city;
  st.world.weather = 0; st.world.temp = 6;
  initGoals(); initKnowledge();
  st.mono.text = '아… 잘 잤다. 월요일이네. 오늘은 회사에 가야겠다.';
  record('DAY 0 (' + dateStr() + '). 평범한 월요일 아침. 현금 350,000원 · 통장 450,000원 · 차량 연료 25L로 시작한다.', 'story');
  publishPrelude(true);
  return st;
}
function initKnowledge(){
  // 플레이어가 처음부터 알고 있는 것: 생활권 도로와 북령시 주요 건물의 평소 용도
  for (const [id, r] of Object.entries(ROUTES)) if (!r.hidden) st.intel.routes[id] = { status:'open', at:0, source:'평소 경험', rel:70, detail:'평상시 통행 가능' };
  for (const c of CORE_CITIES) st.intel.cities[c] = { infection:0, control:100, at:0, source:'평소 지식', rel:60 };
  for (const id of Object.keys(B)) if (B[id].city === 'BUKRYEONG' || ['HC_APT','BS_PARENTS'].includes(id)) st.intel.buildings[id] = { known:true, at:0, source:'평소 지식', rel:60 };
}

/* ---------- 상태 보정 (불러오기 시 누락 필드 보충) ---------- */
function fillDefaults(obj, def){ for (const [k, v] of Object.entries(def)) if (!(k in obj)) obj[k] = v; return obj; }
function ensureState(s){
  const t = st; st = s;
  try {
    s.meta = s.meta || {}; fillDefaults(s.meta, { version:11, build:BUILD, startDate:'2026-11-23' });
    for (const id of Object.keys(CITIES)) if (!s.cities[id]) s.cities[id] = makeCityState(id); else if (!s.cities[id].govEff) s.cities[id].govEff = 1;
    for (const id of Object.keys(ROUTES)) if (!s.routes[id]) s.routes[id] = makeRouteState(id);
    for (const id of Object.keys(B)) if (!s.buildings[id]) s.buildings[id] = makeBuildingState(id);
    for (const id of Object.keys(INFRA)) if (!s.world.infra[id]) s.world.infra[id] = { health:100, backup:72 };
    for (const id of Object.keys(NPC_DEF)) if (!s.npcs[id]) s.npcs[id] = makeNpcState(id);
    for (const id of Object.keys(GROUP_DEF)) if (!s.groups[id]) s.groups[id] = { id, active:false, size:0, trust:0, supplies:30, met:false, deal:false };
    if (!s.bases.HOME) s.bases.HOME = makeBase('HOME');
    s.ui = s.ui || {}; fillDefaults(s.ui, { mapTab:'city', selCity:s.player.loc.city || 'BUKRYEONG', district:'ALL' });
    s.events = s.events || {}; fillDefaults(s.events, { chains:{}, seen:{}, queue:[], threads:[], sleepLeft:0 });
    s.news = s.news || {}; fillDefaults(s.news, { items:[], keys:{}, seq:0, poolUsed:[], legacyUsed:[] });
    s.intel = s.intel || {}; fillDefaults(s.intel, { routes:{}, cities:{}, buildings:{}, npcs:{}, facts:{}, log:[] });
    if (!s.goals || !Object.keys(s.goals).length) initGoals();
  } finally { st = t; }
  return s;
}

/* ---------- 저장 ---------- */
function canStore(){ try { return typeof localStorage !== 'undefined'; } catch(e){ return false; } }
function save(tell = false){
  if (!st) return false;
  st.meta.savedAt = Date.now();
  if (!canStore()) return false;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(st)); if (tell) HOOK.toast('현재 진행을 이 기기에 저장했습니다.'); return true; }
  catch(e){ HOOK.toast('브라우저 저장에 실패했습니다. [설정 → JSON 백업]으로 파일을 내려받으세요.'); return false; }
}
function validState(o){ return o && o.meta && o.meta.version === 11 && o.clock && Number.isFinite(o.clock.m) && o.player && o.cities && o.buildings; }
function loadGame(){
  if (!canStore()) return { ok:false };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw){ const o = JSON.parse(raw); if (validState(o)){ st = ensureState(o); return { ok:true, from:'v11' }; } }
    for (const k of LEGACY_KEYS){
      const r = localStorage.getItem(k); if (!r) continue;
      const old = JSON.parse(r); const res = migrateLegacy(old);
      if (res.ok){ st = res.state; record('이전 버전 저장(' + k + ')을 v1.1 구조로 변환했다.', 'system'); for (const n of res.notes) record('변환 안내: ' + n, 'system'); save(); return { ok:true, from:k, notes:res.notes }; }
      return { ok:false, error:'이전 저장(' + k + ')을 변환하지 못했습니다: ' + res.error };
    }
  } catch(e){ return { ok:false, error:'저장 데이터 손상: ' + e.message }; }
  return { ok:false };
}
function importJSON(text){
  const o = JSON.parse(text);
  if (validState(o)) return { ok:true, state:ensureState(o), notes:[] };
  return migrateLegacy(o);
}

/* ---------- 이전 버전(v0.3~v1.0) 저장 변환 ---------- */
const LEGACY_LOC_MAP = { CHUNCHEON:'HC_TERMINAL', HONGCHEON:'FARMLAND', SEOUL:'HC_TERMINAL' };
function mapLoc(id){ if (!id) return 'HOME'; if (B[id]) return id; return LEGACY_LOC_MAP[id] || 'HOME'; }
function migrateLegacy(old){
  const notes = [];
  if (!old || typeof old !== 'object' || !Number.isFinite(old.minutes) || !old.inv) return { ok:false, error:'알 수 없는 저장 형식', notes };
  const prev = st;
  try {
    newGame(Math.max(7, (old.rng | 0) || 1172026));
    const s = st;
    s.meta.migratedFrom = 'v' + (old.version || '?'); s.meta.startDate = '2026-11-21';
    s.history.journal = [];
    s.clock.m = old.minutes;
    const p = s.player;
    for (const k of ['hp','hunger','thirst','fatigue','stress','pain','cold','illness','morale','cash','bank','openWater','carriedRaw']) if (Number.isFinite(old[k])) p[k] = old[k];
    if (Number.isFinite(old.phoneCharge)) p.phone = old.phoneCharge;
    if (Number.isFinite(old.radioCharge)) p.radioCharge = old.radioCharge;
    p.injury = old.injury || '없음'; p.infected = !!old.infected; p.alive = old.alive !== false;
    if (old.skill) Object.assign(p.skill, old.skill);
    p.weaponWear = old.weaponWear || {};
    p.inv = {}; for (const [k, v] of Object.entries(old.inv || {})) if (ITEMS[k] && v > 0) p.inv[k] = v; else if (v > 0) notes.push('알 수 없는 물품 "' + k + '"은(는) 제외했습니다.');
    const loc = mapLoc(old.location); if (loc !== old.location) notes.push('이전 장소 "' + old.location + '"은(는) 새 지도에서 ' + B[loc].name + '(으)로 옮겨졌습니다.');
    p.loc = { city:B[loc].city, b:loc, room:null };
    if (old.car){ const c = s.vehicles.car; c.fuel = old.car.fuel ?? c.fuel; c.condition = old.car.condition ?? c.condition; c.battery = old.car.battery ?? c.battery; c.at = { b:mapLoc(old.car.location) }; c.inv = old.car.inv || {}; }
    if (old.bike && old.bike.owned) s.vehicles.bike = { owned:true, at:{ b:mapLoc(old.bike.location) }, condition:old.bike.condition ?? 100 };
    p.mode = old.mode === 'bike' ? 'bike' : old.mode === 'walk' ? 'walk' : 'car';
    // 감염 발생 정보
    const v7 = old.v07;
    if (v7){ s.world.outbreakAt = v7.outbreakAt; s.world.originB = mapLoc(v7.outbreakSource); s.world.originCity = B[s.world.originB].city;
      if (v7.outbreakStarted){ s.world.started = true; s.world.startedAt = v7.actualStart ?? v7.outbreakAt; } }
    else if (old.minutes > 0 && (old.version || 3) < 7){ s.world.started = true; s.world.startedAt = Math.max(0, old.minutes - 1440); s.world.outbreakAt = s.world.startedAt; notes.push('v0.6 이전 저장에는 감염 시각이 없어 하루 전에 발생한 것으로 처리했습니다.'); }
    if (s.world.started){
      // 지역별 감염 상태를 도시 단위로 평균해 이관
      const acc = {};
      for (const [lid, r] of Object.entries(v7?.regions || {})){ const c = B[mapLoc(lid)].city; (acc[c] = acc[c] || []).push(r); }
      for (const c of CORE_CITIES){
        const arr = acc[c] || []; const cs = s.cities[c];
        const avg = k => arr.length ? sum(arr, r => r[k] || 0) / arr.length : null;
        const inf = avg('infection') ?? (old.world?.infection || 10);
        cs.I = clamp(inf / 100 * .45, 0, .9); cs.control = avg('control') ?? (old.world?.control ?? 80); cs.power = avg('power') ?? 80; cs.mobile = avg('comms') ?? 80; cs.internet = cs.mobile;
        cs.firstCase = s.world.startedAt; cs.peakI = cs.I;
      }
      for (const b of Object.keys(B)) seedInfestation(b);
      for (const r of Object.values(s.buildings)) assignHazards(r.id);
    }
    // 건물·방·오브젝트 상태
    for (const [lid, ob] of Object.entries(old.buildings || {})){
      const bid = mapLoc(lid); const nb = s.buildings[bid]; if (!nb || bid !== lid) continue;
      nb.visited = !!(old.visited?.[lid]); const rooms = Object.values(nb.rooms);
      (ob.rooms || []).forEach((or, i) => {
        const nr = rooms.find(r => r.name === or.name) || rooms[i]; if (!nr) return;
        nr.visited = !!or.visited; if (or.visited){ nr.investigated = true; nr.explored = true; }
        if (or.secured){ nr.secured = nr.cleared = nr.cleaned = true; }
        (or.objects || []).forEach(oo => { const no = nr.objects.map(x => nb.objects[x]).find(x => x.name === oo.name); if (!no) return;
          no.locked = !!oo.locked; no.searched = !!oo.searched; no.inspected = !!oo.inspected; no.condition = oo.condition ?? 100;
          no.loot = {}; for (const [k, v] of Object.entries(oo.loot || {})) if (ITEMS[k] && v > 0) no.loot[k] = v; });
      });
    }
    for (const [lid, stock] of Object.entries(old.stores || {})){ const nb = s.buildings[lid]; if (nb && nb.stock) for (const [k, v] of Object.entries(stock)) if (k in nb.stock) nb.stock[k] = Math.max(0, v | 0); }
    // 거점
    const homeStore = old.bases?.HOME?.storage || old.stash || {};
    s.bases.HOME.storage = {}; for (const [k, v] of Object.entries(homeStore)) if (ITEMS[k] && v > 0) s.bases.HOME.storage[k] = v;
    for (const [lid, ob] of Object.entries(old.bases || {})){
      const bid = mapLoc(lid); if (!B[bid]) continue;
      const claimed = lid === 'HOME' ? !!old.v09?.claimed?.HOME : (ob.secured && (old.v09 ? !!old.v09.claimed?.[lid] || ob.secured : true));
      if (lid !== 'HOME' && !ob.secured) continue;
      const nb = s.bases[bid] || (s.bases[bid] = makeBase(bid)); const sh = ob.shelter || (lid === 'HOME' ? old.shelter : null) || {};
      Object.assign(nb, { insulation:ob.insulation ?? nb.insulation, comfort:ob.comfort ?? nb.comfort, cleanliness:ob.cleanliness ?? nb.cleanliness,
        lightCurtain:!!ob.lightCurtain, bedReady:!!ob.bedReady, watch:ob.watch || 0 });
      if (lid !== 'HOME'){ nb.storage = {}; for (const [k, v] of Object.entries(ob.storage || {})) if (ITEMS[k] && v > 0) nb.storage[k] = v; }
      Object.assign(nb, { water:sh.water ?? nb.water, raw:sh.raw ?? 0, cleanCap:sh.cleanCap ?? 12, rawCap:sh.rawCap ?? 0, purifier:!!sh.purifier, filterLife:sh.filterLife ?? 0,
        rain:!!sh.rainCollector, battery:sh.battery ?? 0, batteryCap:sh.batteryCap ?? 0, solarW:sh.solarRated ?? 0, temp:sh.temp ?? nb.temp });
      nb.barricade = Math.max(0, (sh.defense ?? nb.defBase) - nb.defBase);
      nb.gen = { installed:!!sh.generatorInstalled, on:!!sh.generatorOn, fuel:sh.generatorFuel ?? 0, rated:sh.generatorRated || 850 };
      if (sh.woodStove) nb.stove.installed = true; nb.stove.on = !!sh.woodOn; nb.stove.wood = sh.woodKg ?? 0;
      if (sh.devices) for (const k of Object.keys(nb.devices)) if (k in sh.devices) nb.devices[k] = !!sh.devices[k];
      if (sh.electricInstalled) Object.assign(nb.installed, sh.electricInstalled); if (sh.satellite) nb.installed.satellite = true; if (sh.radio) nb.installed.radio = true;
      if (claimed && s.world.started){ nb.designated = true; nb.since = s.clock.m; const bs = s.buildings[bid];
        for (const r of Object.values(bs.rooms)){ r.visited = r.investigated = r.explored = r.cleared = r.cleaned = r.secured = true; r.infected = 0; }
        bs.surveyed = bs.structure = true; bs.infestation = 0; notes.push(B[bid].name + ' 거점을 모든 구역 확보 상태로 이관했습니다.'); }
    }
    // NPC 기억과 대화 진행
    const v10 = old.v10;
    if (v10){ for (const [k, v] of Object.entries(v10.talks || {})){ const [who, topic, stage] = k.split(':'); if (s.npcs[who]) s.npcs[who].talks[topic + ':' + stage] = v.at ?? 0; }
      for (const c of (v10.conversations || []).slice(0, 40)){ if (s.npcs[c.who]) addMemory(c.who, 'talk_' + c.topic, (c.summary || '대화'), 0, c.at); } }
    if (old.npcStories?.visitorJoined){ const n = s.npcs.minho; n.met = n.known = true; n.group = 'player'; n.base = 'HOME'; n.loc = { city:'BUKRYEONG', b:'HOME' }; n.trust = 40; notes.push('이전 저장에서 합류한 생존자는 "정민호"로 이관되었습니다.'); }
    if (old.npc?.medic){ const n = s.npcs.seoa; n.met = n.known = true; n.group = 'player'; n.base = 'HOME'; n.loc = { city:'BUKRYEONG', b:'HOME' }; n.trust = 40; }
    // 정보·뉴스·수첩
    const f = old.flags || {};
    for (const k of ['relayKnown','gymKnown','researchLead','relayData','convoyLead','medicLead','gridLead']) if (f[k]) s.intel.facts[k] = s.clock.m;
    for (const [lid, it] of Object.entries(v7?.intel || {})){ const bid = mapLoc(lid); s.intel.buildings[bid] = { known:true, danger:it.danger, at:it.at ?? 0, source:it.source || '이전 기록', rel:it.confidence ?? 60 }; }
    for (const n of (v7?.news || []).filter(n => (v7.read || []).includes(n.id)).slice(0, 80))
      s.news.items.push({ id:'L' + n.id, key:'legacy:' + n.id, at:n.at ?? 0, channel:n.channel || 'web', source:n.channelLabel || '이전 기록', city:B[mapLoc(n.source)]?.city || 'BUKRYEONG', title:n.title, body:n.body, rel:n.confidence ?? 60, claims:[], read:true, official:false });
    for (const n of (old.v09?.notebook || []).slice(0, 80)) s.intel.log.push({ at:n.at ?? 0, title:n.title, body:n.body, source:n.channel || '기록', rel:n.confidence ?? 60, place:mapLoc(n.location) });
    s.work.paid = Object.assign({}, old.v08?.paidDays || {}); s.work.minutes = Object.assign({}, old.v08?.workMinutes || {});
    for (const [k, v] of Object.entries(old.eventSeen || {})) s.events.seen[k] = { count:v, lastAt:0 };
    s.history.journal = (old.journal || []).slice(0, 200).map(j => ({ t:j.t, at:0, text:j.text, kind:'legacy' }));
    if (old.ending === 'death'){ s.player.alive = false; s.ending = { id:'death', at:s.clock.m, title:'플레이어 사망', text:'이전 버전에서 사망한 기록입니다.' }; }
    if (old.encounter || old.combat){ notes.push('진행 중이던 조우/전투는 안전하게 종료된 상태로 변환했습니다.'); }
    if (old.travelPending || v7?.pendingRoute){ notes.push('진행 중이던 이전 버전 이동은 출발지에서 다시 시작해야 합니다.'); }
    if (s.world.started && v7?.crisis){ s.events.crisis = { at:s.clock.m, ctx:'home', b:p.loc.b, phase:'start', migrated:true }; }
    s.world.weather = old.weather ?? 0; s.world.temp = Number.isFinite(old.temperature) ? old.temperature : 5;
    s.npcs.yun.met = s.npcs.tae.met = s.npcs.soo.met = true;
    if (s.world.started) for (const n of Object.values(s.npcs)) if (n.activity === 'home' || n.activity === 'duty') n.activity = 'shelter';
    updateGoals();
    return { ok:true, state:s, notes };
  } catch(e){ st = prev; return { ok:false, error:e.message, notes }; }
}
