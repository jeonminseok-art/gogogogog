/* ===== DAY ZERO 3.0 UI · 1/3 · 공통 도구, 화면 상태, 엔진 상태 해석 =====
   이 파일은 빌드 시 하나의 즉시 실행 함수 안에 ui3_views.js, ui3_app.js와 함께 들어간다.
   모든 수치는 2.0.1 엔진의 실제 상태(st)와 엔진 함수에서 읽는다. 화면 전용 가짜 수치는 만들지 않는다. */
const $ = id => document.getElementById(id);
const appEl = $('dz-app');
const topEl = $('dz-top');
const mainEl = $('dz-main');
const hudEl = $('dz-hud');
const railEl = $('dz-rail');
const navEl = $('dz-nav');
const bodyEl = appEl.querySelector('.u3-body');
const sheet = $('dz-sheet');
const sheetTitle = $('dz-sheet-title');
const sheetContent = $('dz-sheet-content');
const saveInput = $('dz-save-file');
const polite = $('dz-announcement');
const assertive = $('dz-alert');
const UI_VERSION = '3.0';
const TABS = [['story', '이야기', '▤'], ['inventory', '인벤토리', '▣'], ['character', '캐릭터', '◎'], ['map', '지도', '◇'], ['log', '기록', '≡']];
const SKILLS = { mechanic:'정비', observation:'관찰', strength:'근력', survival:'생존', medical:'의료', social:'사교' };
const VEHICLE_LABELS = { walk:'도보', bike:'자전거', car:'자동차', ice:'내연기관 자동차', ev:'전기차', bus:'통근 버스' };
const SLOT_ORDER = [
  ['head.hat', '머리'], ['head.face', '얼굴'], ['outer', '외투'], ['mid', '중간층'], ['base', '기본층'], ['legs', '하의'],
  ['feet', '신발'], ['hands', '장갑'], ['back', '등·가방'], ['belt', '벨트'], ['quick', '빠른 사용'], ['main', '주 손'], ['off', '보조 손']
];
const SLOT_LABEL = Object.fromEntries(SLOT_ORDER);
const ITEM_CATS = [
  ['all', '전체'], ['food', '식량'], ['water', '물'], ['med', '의료'], ['tool', '도구·무기'], ['wear', '의류·가방'],
  ['tech', '전자·연료'], ['mat', '재료'], ['key', '열쇠·문서']
];
const FACILITY_OPERATIONS = {
  door:[['toggle','열기 / 닫기'],['manual','수동 조작']], tv:[['watch','방송 시청']], heat:[['toggle','켜기 / 끄기']],
  cctv:[['view','화면 확인']], alarm:[['lure','경보 송출']], gen:[['fuel','연료 보충'],['toggle','가동 / 정지']],
  supply:[['take','물품 확보'],['force','강제 개방']], radio:[['listen','교신 청취']], lookout:[['observe','관측']],
  pump:[['refuel','주유']], carsvc:[['service','차량 정비']], water:[['collect','원수 확보']], garden:[['plant','파종'],['water','물 주기'],['harvest','수확']],
  woodpile:[['chop','장작 패기']], preserve:[['can','병조림 만들기']], treat:[['treat','치료']], records:[['read','기록 열람']],
  fridge:[['take','약품 꺼내기']], hydro:[['repair','설비 복구'],['toggle','가동 / 정지']], damlevel:[['check','수위 확인']],
  damgate:[['maintain','수문 점검']], desk:[['register','보호시설 등록']], ration:[['receive','배급 받기']],
  busboard:[['check','안내판 확인'],['board','대피 버스 탑승']], server:[['download','자료 내려받기']], safegate:[['enter','접수 및 검사']]
};
const BASE_OPS = {
  tap:'수돗물을 식수 탱크에 받는다', heat:'중앙난방을 켜거나 끈다', pour:'생수를 식수 탱크에 붓는다', purify:'원수를 정수한다',
  boil:'원수를 끓인다', unload:'가져온 원수를 탱크에 내린다', genFuel:'발전기에 연료를 넣는다', genToggle:'발전기를 켜거나 끈다',
  woodAdd:'난로에 장작을 넣는다', ignite:'난로에 불을 붙인다', extinguish:'난로 불을 끈다', chimney:'연통을 청소한다',
  clearSolar:'태양광 패널의 눈을 치운다', filter:'정수 필터를 교체한다'
};
// 엔진의 가전(DEVICES)에는 방 정보가 없다. 아래 배치는 화면 표시용이며 전력 계산에는 쓰지 않는다.
const DEVICE_ROOM = { fridge:'부엌', router:'거실', light:'거실', eheater:'거실', satellite:'거실', heatmat:'침실' };

const view = {
  screen:'title', tab:'story', panel:null,
  sub:{ inventory:'carried', character:'body', log:'news', home:'rooms' },
  sheet:null, draft:null, destination:null, route:null, city:null,
  storyPin:null, routineKey:null, filter:'', cat:'all', state:'all', marketFilter:'',
  message:'', error:false, saved:false, loadProblem:'', open:new Set(['job']),
  lastClock:null, clockDelta:0, clockFlash:false, focusBack:null, overwrite:false, statHelp:null,
  lastSceneKey:null, focusScene:false
};

/* ---------- 문자열·숫자 ---------- */
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const enc = value => esc(JSON.stringify(value));
const num = (value, digits = 1) => Number.isFinite(Number(value)) ? Number(value).toLocaleString('ko-KR', { maximumFractionDigits:digits }) : '—';
const won = value => num(Math.round(Number(value) || 0), 0) + '원';
const pad2 = n => String(n).padStart(2, '0');
const ICON_RE = /^[\p{Extended_Pictographic}️‍⌂←-⇿☀-➿\s]+/u;
const plain = value => String(value ?? '').replace(ICON_RE, '').trim();
const pct = (value, max = 100) => Math.max(0, Math.min(100, Math.round(Number(value) / (Number(max) || 100) * 100)));
function safe(fn, fallback = null){ try { return fn(); } catch (error) { return fallback; } }
function plural(list, empty = '') { return list.filter(Boolean).join(' · ') || empty; }

/* ---------- 생존 수치: 엔진 스키마상 허기·갈증·피로·스트레스는 누적형(0 좋음, 100 나쁨) ---------- */
const NEEDS = [['hunger', '허기'], ['thirst', '갈증'], ['fatigue', '피로'], ['stress', '스트레스']];
const NEED_WORDS = {
  hunger:['든든함', '조금 출출함', '배고픔', '심한 허기', '굶주림'],
  thirst:['충분함', '조금 목마름', '목마름', '심한 갈증', '탈수 위험'],
  fatigue:['개운함', '조금 피곤함', '피곤함', '지침', '탈진 직전'],
  stress:['안정', '조금 긴장', '불안', '심한 스트레스', '공황 직전']
};
function needTone(value){ return value >= 90 ? 'crit' : value >= 75 ? 'bad' : value >= 50 ? 'warn' : 'ok'; }
function needWord(key, value){ const w = NEED_WORDS[key]; return w[value >= 90 ? 4 : value >= 75 ? 3 : value >= 50 ? 2 : value >= 25 ? 1 : 0]; }
function hpTone(hp, max){ const ratio = hp / (max || 100); return ratio <= .25 ? 'crit' : ratio <= .5 ? 'warn' : 'ok'; }
function hpWord(hp, max){ const ratio = hp / (max || 100); return ratio <= .25 ? '위독' : ratio <= .5 ? '부상' : ratio < .9 ? '경상' : '양호'; }
function urgentNeeds(){
  const p = st.player;
  return { hunger:p.hunger >= 75, thirst:p.thirst >= 75, fatigue:p.fatigue >= 85, hp:p.hp / (p.maxHp || 100) <= .25 };
}

/* ---------- 장소·상황 ---------- */
function onRoad(){ return !!(st.player.travel || st.player.localTravel); }
function hereName(){ return safe(() => placeName(), B[st.player.loc.b]?.name || ''); }
function cityName(id){ return CITIES[id]?.name || id || ''; }
function weatherText(){ const w = WEATHER[st.world.weather] || {}; return (w.name || '') + ' · ' + num(st.world.temp, 0) + '℃'; }
function jobInfo(){ return CREATOR.jobs[st.character?.job] || null; }
function knownDanger(bid){
  // 플레이어가 관측·전달받은 정보만 사용한다 (실제 감염 수치를 직접 보여 주지 않는다).
  const intel = st.intel.buildings[bid];
  if (!st.world.started || !intel || !Number.isFinite(intel.danger)) return null;
  return { value:intel.danger, age:ago(intel.at), source:intel.source || '', rel:intel.rel ?? null };
}
function dangerWord(value){ return value >= 60 ? '매우 위험' : value >= 35 ? '위험' : value >= 15 ? '주의' : '낮음'; }
function unreadNews(){ return safe(() => unreadCount(), 0); }

/* ---------- 거주지 전력: 엔진 baseTick()과 같은 식으로 지금 이 순간의 흐름(W)을 계산 ---------- */
function powerFlow(base){
  const weather = WEATHER[st.world.weather] || {};
  const power = buildingPower(base.id);
  const grid = !!power.grid;
  const solarW = Math.max(0, Math.round((base.solarW || 0) * (weather.solarFactor || 0) * sunlight() * (base.solarSnow ? .12 : 1) * .85));
  const genOn = !!(base.gen?.installed && base.gen.on && base.gen.fuel > 0);
  const genW = genOn ? Math.round(base.gen.rated || 0) : 0;
  const loadW = Math.round(baseDemandW(base));
  const cap = Math.max(0, base.batteryCap || 0);
  const stored = Math.max(0, base.battery || 0);
  const flow = { grid, solarW, genW, genOn, loadW, cap, stored, gridW:0, solarUseW:0, genUseW:0, dischargeW:0, chargeW:0, gridChargeW:0, unmetW:0, wasteW:0 };
  if (grid){
    // 도시 전력이 있으면 부하는 모두 도시 전력이 맡고, 자체 발전과 150 W 보조 충전은 배터리로 간다.
    flow.gridW = loadW;
    const spare = solarW + genW + (cap ? 150 : 0);
    if (cap && stored < cap){ flow.chargeW = Math.round(spare * .85); flow.gridChargeW = 150; }
    else flow.wasteW = solarW + genW;
  } else {
    flow.solarUseW = Math.min(solarW, loadW);
    flow.genUseW = Math.min(genW, loadW - flow.solarUseW);
    const deficit = loadW - flow.solarUseW - flow.genUseW;
    if (deficit > 0){ if (stored > 0) flow.dischargeW = deficit; else flow.unmetW = deficit; }
    const spare = Math.max(0, solarW + genW - loadW);
    if (spare > 0){ if (cap && stored < cap) flow.chargeW = Math.round(spare * .85); else flow.wasteW = spare; }
  }
  flow.generationW = solarW + genW;
  flow.supplying = grid ? 'grid' : flow.dischargeW > 0 ? 'battery' : flow.genUseW > 0 ? 'gen' : flow.solarUseW > 0 ? 'solar' : 'none';
  flow.hoursLeft = flow.dischargeW > 0 ? stored / flow.dischargeW : null;
  flow.panelLive = loadW > 0 ? (grid || flow.solarUseW + flow.genUseW + flow.dischargeW > 0) : false;
  flow.available = grid || solarW + genW > 0 || stored > 0;
  return flow;
}
function sourceLabel(kind){ return { grid:'도시 전력', battery:'배터리 방전', gen:'발전기', solar:'태양광', none:'공급 없음' }[kind] || kind; }
function deviceRows(base, flow){
  return Object.entries(DEVICES).map(([key, d]) => {
    const installed = !d.requires || !!base.installed?.[d.requires] || (key === 'satellite' && !!base.installed?.satellite);
    const on = !!base.devices?.[key];
    const active = installed && on;
    const supplied = active && (flow.grid || flow.solarUseW + flow.genUseW + flow.dischargeW >= flow.loadW - 1e-6) && flow.loadW > 0;
    return { key, name:d.name, w:d.w, priority:d.priority, installed, on, active, supplied, room:DEVICE_ROOM[key] || '' };
  });
}
function lastShed(base, key){
  const name = DEVICES[key]?.name;
  if (!name) return null;
  const entry = st.history.journal.slice(0, 120).find(e => e.text?.includes('전력 부족: ' + base.name + '의 ' + name));
  return entry ? entry.t : null;
}
function waterFlow(base){
  const city = st.cities[B[base.id].city] || {};
  const weather = WEATHER[st.world.weather] || {};
  const tapBuilding = B[base.id].water === 'tap';
  const mains = tapBuilding && (city.water || 0) >= 40;   // baseRes('tap')의 조건과 같다
  const raining = (weather.rainMM || 0) > 0;
  return { tapBuilding, mains, cityWater:Math.round(city.water || 0), rain:!!base.rain, raining,
    rainLive:!!base.rain && raining && (base.rawCap || 0) > 0 && (base.raw || 0) < (base.rawCap || 0),
    raw:base.raw || 0, rawCap:base.rawCap || 0, purifier:!!base.purifier, filterLife:base.filterLife || 0,
    water:base.water || 0, cleanCap:base.cleanCap || 0 };
}

/* ---------- 차량 상태 (엔진 필드만으로 진단) ---------- */
function vehicleWhere(vehicle){
  const at = vehicle?.at;
  if (!at) return '위치 미확인';
  if (at.b) return B[at.b]?.name || '위치 미확인';
  if (at.rid && ROUTES[at.rid]) return ROUTES[at.rid].name + ' ' + num(at.km) + ' km 지점' + (at.parked ? ' (길가에 세워 둠)' : '');
  if (at.local) return '시내도로 · ' + (B[at.from]?.name || '') + '→' + (B[at.to]?.name || '') + ' ' + num(at.progress * 100, 0) + '% 지점' + (at.parked ? ' (세워 둠)' : '');
  return '위치 미확인';
}
function carModel(){
  const car = st.vehicles.car, p = st.player;
  if (!car?.owned) return { owned:false, state:'absent', label:'차량 없음' };
  const ev = car.kind === 'ev';
  const reachable = safe(() => carReachable201(), false);
  const driving = p.travel?.mode === 'car' || p.localTravel?.mode === 'car';
  const energy = ev ? car.chargeKwh : car.fuel;
  const capacity = ev ? car.capacityKwh || 60 : car.capacityL || 50;
  const issues = [];
  if (car.broken) issues.push(['bad', '고장 — 시동·주행 불가']);
  if (car.condition <= 15) issues.push(['bad', '차체 상태 ' + num(car.condition, 0) + '% — 운행 한계(15%) 이하']);
  else if (car.condition < 85) issues.push(['warn', '차체 상태 ' + num(car.condition, 0) + '% — 응급 정비 권장 (85% 미만)']);
  else issues.push(['ok', '차체 상태 ' + num(car.condition, 0) + '%']);
  if (!ev){ if (car.battery <= 0) issues.push(['bad', '시동 배터리 방전']); else issues.push([car.battery < 25 ? 'warn' : 'ok', '시동 배터리 ' + num(car.battery, 0) + '%']); }
  if (energy < 1e-7) issues.push(['bad', ev ? '주행 배터리 방전' : '연료 없음']);
  if (car.stuck) issues.push(['bad', '눈이나 장애물에 빠져 있음']);
  if (car.punctured) issues.push(['bad', '타이어 펑크']);
  if (!car.key) issues.push(['bad', '차량 열쇠 없음']);
  if (safe(() => hasTrait20('no_license'), false)) issues.push(['bad', '무면허 — 운전할 수 없음']);
  if (car.snowChainKm > 0) issues.push(['ok', '스노체인 장착 · 남은 ' + num(car.snowChainKm) + ' km']);
  const fault = car.broken || car.condition <= 15 || car.stuck || car.punctured || (!ev && car.battery <= 0);
  const recentRepair = st.lastResult?.title === '차량 응급 수리' && st.lastResult.ok !== false && now() - st.lastResult.at < 90;
  const state = driving ? 'driving' : recentRepair && !fault && reachable ? 'repaired' : fault ? (reachable ? 'repairable' : 'disabled') : 'parked';
  const label = { driving:'운행 중', repaired:'응급 수리 완료', repairable:'고장 · 현장 수리 가능', disabled:'고장 · 차량 위치에서 확인 필요', parked:'주차 중' }[state];
  return { owned:true, car, ev, reachable, driving, energy, capacity, unit:ev ? 'kWh' : 'L', issues, fault, state, label, where:vehicleWhere(car),
    trunkKg:weightOf(car.inv), kindLabel:ev ? '전기차' : '내연기관 자동차' };
}
function repairFactors(){
  const where = id => [st.player.inv[id] ? '소지품' : '', baseHere()?.storage?.[id] ? '보관함' : '', supplyCar()?.inv?.[id] ? '트렁크' : ''].filter(Boolean).join('·');
  const tae = partyMembers().some(n => n.id === 'tae') || companionsAt(st.player.loc.b).some(n => n.id === 'tae');
  return [
    { text:'정비 기술 ' + num(st.player.skill.mechanic), state:'risk' },
    { text:'공구함 ' + (where('toolkit') || '없음'), state:where('toolkit') ? 'met' : 'missing' },
    { text:'차량 정비 부품 ' + (where('carparts') || '없음'), state:where('carparts') ? 'met' : 'missing' },
    { text:'김태훈 ' + (tae ? '함께 있음' : '없음'), state:tae ? 'met' : 'risk' }
  ];
}

/* ---------- 물품 ---------- */
function itemCategory(id){
  const item = ITEMS[id];
  if (!item) return 'mat';
  const code = item.catalog?.category_code || id.slice(0, 2);
  if (item.catalog) return { FD:'food', WT:'water', MD:'med', TL:'tool', CL:'wear', BG:'wear', CP:'wear', EL:'tech', VH:'tech', MT:'mat' }[code] || 'mat';
  if (item.type === 'gear'){
    if (['radio', 'panel', 'power', 'sat', 'bikelight', 'torch'].includes(id)) return 'tech';
    return ['outer', 'back', 'head.hat'].includes(ITEM2_LEGACY_SLOTS[id]) ? 'wear' : 'tool';
  }
  return { food:'food', water:'water', med:'med', weapon:'tool', ammo:'tool', parts:'mat', material:'mat', facility:'mat',
    key:'key', fuel:'tech', vehicle:'tech' }[item.type] || 'mat';
}
function equippedMap(){ return st.item2?.equipped || {}; }
function equippedItemId(ref){
  if (!ref) return null;
  if (typeof ref === 'string' && ref.startsWith('legacy:')) return ref.slice(7);
  const carried = st.item2?.containers?.carried || {};
  for (const [id, list] of Object.entries(carried)) if (Array.isArray(list) && list.some(unit => unit.iid === ref)) return id;
  return ITEMS[ref] ? ref : null;
}
function itemState(id, pool){
  // pool: 'inv' | 'base' | 'car' (현재 접근 가능한 곳만 엔진 인스턴스를 조회한다)
  const info = pool ? safe(() => item2Condition(id)) : null;
  const tags = [];
  const equipped = pool === 'inv' && safe(() => item2IsEquipped(id), false);
  if (equipped) tags.push(['ok', '장착 중']);
  if (info && Number.isFinite(info.condition)){
    const max = ITEMS[id].catalog?.durability_max || 100;
    const ratio = info.condition / (max || 100);
    if (info.condition <= 0) tags.push(['bad', '파손']);
    else if (ratio < .35) tags.push(['warn', '손상 ' + num(ratio * 100, 0) + '%']);
    else tags.push(['', '상태 ' + num(ratio * 100, 0) + '%']);
  }
  if (info && Number.isFinite(info.charge)){
    if (info.charge <= 0) tags.push(['bad', '방전']);
    else tags.push(['', '잔량 ' + num(info.charge)]);
  }
  if (info && Number.isFinite(info.remainingUses) && info.remainingUses !== null) tags.push(['', '남은 사용 ' + num(info.remainingUses, 0)]);
  if (info && info.freshness !== null && Number.isFinite(info.freshness) && info.freshness <= now()) tags.push(['bad', '상함']);
  if (info?.filteredLiters > 0) tags.push(['water', '여과수 ' + num(info.filteredLiters) + 'L']);
  if (info?.freezeProgress >= 1) tags.push(['warn', '내용물 동결']);
  return { equipped, tags, damaged:tags.some(t => t[1] === '파손' || t[1].startsWith('손상')), empty:tags.some(t => t[1] === '방전') };
}

/* ---------- 선택지 모델 ---------- */
function act(id, label, args = {}, extra = {}){ return { id, label, args, ...extra }; }
function go(open, label, value = null, extra = {}){ return { open, label, value, ...extra }; }
function reasonFor(choice){
  if (choice.reason) return choice.reason;
  if (!choice.id) return '';
  if (!(choice.id in ACTIONS)) return '지금은 사용할 수 없는 행동입니다.';
  return safe(() => actionReason(choice.id, choice.args || {}) || '', '현재 상황에서는 이 행동을 할 수 없습니다.');
}
function modeLabel(mode){
  if (mode === 'car') return VEHICLE_LABELS[st.vehicles.car.kind] || VEHICLE_LABELS.car;
  return VEHICLE_LABELS[mode] || mode;
}
function travelText(plan, mode){
  if (!plan || !Number.isFinite(plan.min)) return '';
  const energy = mode === 'car' && Number.isFinite(plan.fuel) ? num(plan.fuel) + ' ' + safe(() => energyUnit20(), 'L') : '';
  return [num(plan.km) + ' km', durText(plan.min), energy].filter(Boolean).join(' · ');
}
function costFor(choice, reason){
  if (choice.cost != null) return choice.cost;
  if (choice.minutes > 0) return durText(choice.minutes);
  if (!choice.id) return '';
  const args = choice.args || {};
  if (choice.id === 'moveTo'){
    if (reason) return '';
    const plan = safe(() => intraPlan(args.b, args.mode));
    return plan ? travelText(plan, plan.mode) : '';
  }
  if (choice.id === 'depart'){
    if (reason) return '';
    const plan = safe(() => ({ ...travelEstimate(args.rid, args.mode), km:ROUTES[args.rid].km }));
    return plan ? travelText(plan, args.mode) : '';
  }
  const time = safe(() => { const t = ACTIONS[choice.id]?.time; return typeof t === 'function' ? t(args) : t; });
  return Number.isFinite(time) && time > 0 ? durText(time) : '';
}
function choiceKey(choice){ return JSON.stringify(choice.id ? [choice.id, choice.args || {}] : [choice.open, choice.value ?? null]); }
function uniqueChoices(list){
  const seen = new Set();
  return list.filter(choice => { if (!choice) return false; const key = choiceKey(choice); if (seen.has(key)) return false; seen.add(key); return true; });
}
const CHOICE_GROUP = {
  moveTo:'이동', depart:'이동', commuteBus:'이동', travel:'이동',
  eat:'생활', drink:'생활', sleep:'생활', rest:'생활', routine:'생활', work:'생활', appointment:'사람', useItem:'물자',
  market:'물자', craft:'물자', barter:'물자', itemUse:'물자', extensionCharge:'물자', buy:'물자',
  news:'정보', commCheck:'정보', survey:'정보', search:'정보', structure:'정보',
  people:'사람', talk:'사람', callNpc:'사람', daily:'사람', worldDaily:'사람',
  base:'거점', baseRes:'거점', install:'거점', upgrade:'거점', device:'거점'
};
function groupOf(choice){ return CHOICE_GROUP[choice.id || choice.open] || '기타'; }

/* ---------- 이야기 선택 조건 표시 (결과는 공개하지 않는다) ---------- */
function npcLabel(id){ return safe(() => npcName(id), id); }
function reqText(req){
  const [kind, a, b, c] = req;
  const item = id => ITEMS[id]?.name || id;
  switch (kind){
    case 'any': return '다음 중 하나: ' + [a, b, c].filter(Boolean).map(reqText).join(' / ');
    case 'all': return [a, b, c].filter(Boolean).map(reqText).join(' + ');
    case 'item': return item(a) + ' ' + b + '개 소지';
    case 'skill': return (SKILLS[a] || a) + ' 기술 ' + b + ' 이상';
    case 'story': return '이전 단계의 준비';
    case 'storyNumber': return '확보한 자료 ' + b + '건 이상';
    case 'npc': return npcLabel(a) + '이(가) 이곳에 있음';
    case 'alive': return npcLabel(a) + ' 연락 확인';
    case 'unverifiedMinho': return '정민호와 정식 교환 전';
    case 'npcTrust': return npcLabel(a) + ' 신뢰 ' + b + ' 이상';
    case 'npcStock': return npcLabel(a) + '의 ' + item(b) + ' ' + c + '개';
    case 'groupMin': return (GROUP_DEF[a]?.name || a) + (b === 'trust' ? '의 동의' : ' 비축 ' + c + ' 이상');
    case 'cityMin': return cityName(a) + ' ' + ({ water:'상수도', power:'전력', mobile:'이동통신', internet:'인터넷', food:'식량 유통', fuel:'연료 유통', gas:'도시가스', hospital:'의료' }[b] || b) + ' ' + c + '% 이상';
    case 'objectStock': return (B[a]?.name || a) + '에 남은 ' + item(b);
    case 'phone': return '휴대전화 배터리 ' + a + '% 이상';
    case 'canCall': return '전화 연결 가능';
    case 'carryIf': return item(a) + '을(를) 들 공간';
    case 'relativeHere': return npcLabel(a) + '을(를) 이곳에서 확인';
    case 'network': return '인터넷 연결';
    case 'powered': return (B[a]?.name || a) + ' 전원';
    case 'dangerMax': return '현장 위험 ' + a + ' 이하';
    case 'armoryStock': return '인수할 장비와 소지 공간';
    case 'gateOpen': return '접수대 운영 중';
    case 'healthy': return '감염·노출 없음';
    case 'shelterOpen': return '체육관 대피소 운영';
    case 'shelterStock': return '대피소 배급 ' + b + ' 이상';
    case 'gymSupply': return '운송할 구호 물자';
    case 'homeCapacity': return '자택 저장조 여유 ' + a + ' L';
    case 'reserveFuel': return '시설실 비상 연료 ' + a + ' L';
    case 'safeRoom': return (B[a]?.name || a) + '의 안전한 구역';
    default: return '추가 조건';
  }
}
function storyReqs(args){
  const req = safe(() => storyRequest(args));
  if (!req) return [];
  return req.choice.requirements.map(r => ({ text:reqText(r), state:safe(() => storyCondition(r, req.id), '확인 불가') ? 'missing' : 'met' }));
}

/* ---------- 장면 정체성 [장소, 분, 사건, 방문] ---------- */
function sceneKey(){
  const p = st.player, e = st.events;
  const where = p.travel ? 'road:' + p.travel.rid + ':' + Math.round(p.travel.km * 10)
    : p.localTravel ? 'local:' + p.localTravel.from + '>' + p.localTravel.to
    : p.loc.b + ':' + (p.loc.room || '');
  const event = e.crisis ? 'crisis' : e.combat ? 'combat' : e.encounter ? 'enc:' + e.encounter.kind : e.night ? 'night:' + e.night.kind
    : e.current ? 'event:' + e.current.id : e.travelEvent ? 'road:' + e.travelEvent.kind : '';
  return [where, event, dayOf(), partOfDay(), st.buildings[p.loc.b]?.lastVisit ?? ''].join('|');
}
// 2.0.1은 시작 문구(st.mono.text)를 장소가 바뀐 뒤에도 본문으로 썼다. 3.0은 현재 장소·시간대에 맞는 독백을 고른다.
// 엔진의 MONO 문장과 situationMonologue()의 선택 조건을 따르되, 화면을 그리면서 저장 상태를 바꾸지 않도록 별도로 계산한다.
const monoCache = new Map();
function sceneMono(){
  const p = st.player, part = partOfDay(), started = st.world.started;
  const where = p.travel ? 'travel' : p.localTravel ? 'local' : p.loc.b;
  const key = [st.meta.seed, dayOf(), part, where, started, p.hunger > 75, p.thirst > 75, p.fatigue > 80, p.cold > 60].join(':');
  if (monoCache.has(key)) return monoCache.get(key);
  const w = WEATHER[st.world.weather] || {};
  const h = hashStr(key);
  let pool;
  if (p.thirst > 75) pool = MONO.thirsty;
  else if (p.hunger > 75) pool = MONO.hungry;
  else if (p.fatigue > 80) pool = MONO.tired;
  else if (p.cold > 60) pool = MONO.cold;
  else if (p.travel || p.localTravel) pool = MONO.travel;
  else if (!started){
    const candidates = [];
    if (w.snow && h % 3 === 0) candidates.push(MONO.snow);
    if ((w.rainMM || 0) > 0 && h % 3 === 0) candidates.push(MONO.rain);
    if (safe(() => preludePhase(), 0) >= 2 && h % 2 === 0) candidates.push(MONO.prelude);
    if (p.loc.b === 'OFFICE') candidates.push(MONO.office);
    else if (B[p.loc.b].store) candidates.push(MONO.shop);
    candidates.push(part === '아침' || part === '새벽' ? MONO.wake[isWeekend() ? '주말' : '평일'] : part === '낮' ? MONO.noon : part === '저녁' ? MONO.evening : MONO.night);
    pool = candidates.find(list => list?.length) || MONO.noon;
  } else pool = baseHere()?.designated ? MONO.post_base : p.loc.b === 'HOME' ? MONO.post_home : MONO.post_out;
  const line = String(pool[h % pool.length] || '').replace('{w}', WEEKDAYS[weekday()] + '요일');
  if (monoCache.size > 200) monoCache.clear();
  monoCache.set(key, line);
  return line;
}
