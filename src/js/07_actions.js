/* ===================== 공통 행동 처리기 + 일상 · 탐험 행동 =====================
   조건 검사 → 행동 시작 → 시간 진행(중단 감지) → 자원 소비 → 결과 확정 → 세계/정보/NPC 갱신 → 결과 표시 → 저장 */

const ACTIONS = {};
function defAction(id, spec){ ACTIONS[id] = Object.assign({ id, interruptible:true }, spec); }
function blockingState(){
  const e = st.events;
  if (st.ending?.final) return '게임이 종료되었습니다.';
  if (!st.player.alive) return '사망했습니다.';
  if (e.crisis) return '긴급 상황에 먼저 대응해야 합니다.';
  if (e.combat) return '전투 중입니다.';
  if (e.encounter) return '눈앞의 위협에 먼저 대응해야 합니다.';
  if (e.night) return '한밤중의 사건에 대응해야 합니다.';
  if (e.travelEvent) return '이동 중 발생한 상황에 대응해야 합니다.';
  if (e.current) return '진행 중인 사건을 먼저 선택하세요.';
  return null;
}
function snapshot(){
  const p = st.player, b = st.bases[p.loc.b];
  return { m:now(), hp:p.hp, hunger:p.hunger, thirst:p.thirst, fatigue:p.fatigue, stress:p.stress, pain:p.pain, cash:p.cash, bank:p.bank,
    inv:Object.assign({}, p.inv), store:b ? Object.assign({}, b.storage) : null, bid:p.loc.b, fuel:st.vehicles.car.fuel,
    base:b ? { water:b.water, raw:b.raw, battery:b.battery, wood:b.stove.wood, def:baseDefense(b), temp:b.temp, clean:b.cleanliness } : null,
    noise:st.buildings[p.loc.b]?.noise || 0, intel:Object.keys(st.intel.routes).length + Object.keys(st.intel.buildings).length + st.intel.log.length };
}
function diffLines(s){
  const p = st.player, L = [];
  const num = (label, a, b, unit = '', inv = false) => { const d = b - a; if (Math.abs(d) >= .5) L.push(label + ' ' + (d > 0 ? '+' : '') + (Math.abs(d) >= 10 ? Math.round(d) : r1(d)) + unit + (inv ? (d > 0 ? ' ▲' : ' ▼') : '')); };
  const dm = now() - s.m; if (dm > 0) L.push('⏱ 소요 시간 ' + durText(dm) + ' (' + hhmm(s.m) + ' → ' + hhmm() + ')');
  num('체력', s.hp, p.hp); num('허기', s.hunger, p.hunger); num('갈증', s.thirst, p.thirst); num('피로', s.fatigue, p.fatigue); num('스트레스', s.stress, p.stress); num('통증', s.pain, p.pain);
  if (p.cash !== s.cash) L.push('현금 ' + (p.cash > s.cash ? '+' : '') + nfmt(p.cash - s.cash) + '원');
  if (p.bank !== s.bank) L.push('통장 ' + (p.bank > s.bank ? '+' : '') + nfmt(p.bank - s.bank) + '원');
  for (const id of new Set([...Object.keys(s.inv), ...Object.keys(p.inv)])){ const d = (p.inv[id] || 0) - (s.inv[id] || 0); if (d) L.push('🎒 ' + (ITEMS[id]?.name || id) + ' ' + (d > 0 ? '+' : '') + d); }
  const b = st.bases[s.bid];
  if (s.store && b) for (const id of new Set([...Object.keys(s.store), ...Object.keys(b.storage)])){ const d = (b.storage[id] || 0) - (s.store[id] || 0); if (d) L.push('⌂ 보관함 ' + (ITEMS[id]?.name || id) + ' ' + (d > 0 ? '+' : '') + d); }
  if (s.base && b){ num('⌂ 식수', s.base.water, b.water, 'L'); num('⌂ 원수', s.base.raw, b.raw, 'L'); num('⌂ 축전 전력', s.base.battery, b.battery, 'Wh'); num('⌂ 장작', s.base.wood, b.stove.wood, 'kg'); num('⌂ 방어력', s.base.def, baseDefense(b)); num('⌂ 위생', s.base.clean, b.cleanliness); }
  if (Math.abs(st.vehicles.car.fuel - s.fuel) > .05) L.push('🚗 차량 연료 ' + r1(s.fuel) + 'L → ' + r1(st.vehicles.car.fuel) + 'L');
  const nz = st.buildings[s.bid]?.noise || 0; if (nz - s.noise >= 3) L.push('🔊 소음 +' + Math.round(nz - s.noise) + ' (주변 감염자의 주의를 끌 수 있음)');
  return L;
}
function runAction(id, args = {}){
  const a = ACTIONS[id]; if (!a) return { ok:false, msg:'알 수 없는 행동: ' + id };
  const block = a.allowBlocked ? null : blockingState(); if (block){ HOOK.toast(block); return { ok:false, msg:block }; }
  const why = a.cond ? a.cond(args) : null; if (why){ HOOK.toast(why); return { ok:false, msg:why }; }
  const snap = snapshot(); const ctx = { lines:[], title:typeof a.title === 'function' ? a.title(args) : (a.title || a.name), quiet:!!a.quiet };
  let ok = true;
  try {
    if (a.custom) ok = a.custom(args, ctx) !== false;
    else {
      const mins = typeof a.time === 'function' ? a.time(args) : (a.time || 0);
      const t = advanceTime(mins, { activity:a.activity || 'idle', sleep:!!a.sleep, interruptible:a.interruptible, checkEvent:a.checkEvent ? s => a.checkEvent(args, s) : null });
      ctx.elapsed = t.elapsed;
      if (t.interrupted){ ctx.interrupted = t.interrupted; if (a.onInterrupt) a.onInterrupt(args, t.elapsed, ctx); else ctx.lines.push('⚠ 행동이 중단되었다 (' + interruptLabel(t.interrupted) + '). 진행한 만큼의 시간만 흘렀다.'); }
      else ok = a.run(args, ctx) !== false;
    }
  } catch(e){ console.error(e); HOOK.toast('오류: ' + e.message); ctx.lines.push('⚠ 처리 중 오류가 발생했습니다: ' + e.message); ok = false; }
  const delta = diffLines(snap);
  if (!ctx.quiet || ctx.lines.length) st.lastResult = { title:ctx.title, lines:[...ctx.lines, ...delta], at:now(), ok, interrupted:ctx.interrupted || null };
  afterAction();
  return { ok, ctx, delta };
}
function interruptLabel(k){ return { outbreak:'감염 사태 발생', crisis:'긴급 상황', night:'야간 사건', event:'돌발 사건', death:'사망', encounter:'조우' }[k] || k; }
function afterAction(){ updateGoals(); checkEndingTriggers(); popQueue(); save(); HOOK.render(); }

/* ---------- 인벤토리 · 보관 ---------- */
function hasItem(id, n = 1){ return (st.player.inv[id] || 0) >= n; }
function weightOf(pool){ return sum(Object.entries(pool || {}), ([k, q]) => (ITEMS[k]?.weight || 0) * q); }
function maxLoad(){ return (st.player.inv.bag ? 40 : 25) + partyMembers().length * 8; }
function addTo(pool, id, n){ pool[id] = (pool[id] || 0) + n; if (pool[id] <= 0) delete pool[id]; }
function baseHere(){ const p = st.player; if (p.travel) return null; const b = st.bases[p.loc.b]; return b && (b.designated || b.id === 'HOME') ? b : null; }
function storageCap(b){ return Math.round(b.size * 8 * (b.id === 'HOME' ? .9 : Math.max(.25, securedRatio(b.id))) * (companionsAt(b.id).some(n => NPC_DEF[n.id].skill === 'logistics') ? 1.2 : 1)); }
function carHere(){ const c = st.vehicles.car; return c.owned && !st.player.travel && c.at?.b === st.player.loc.b ? c : null; }
function nearby(id){ const b = baseHere(), c = carHere(); return (st.player.inv[id] || 0) + (b?.storage[id] || 0) + (c?.inv[id] || 0); }
function takeNearby(id, n = 1){
  if (nearby(id) < n) return false; let left = n;
  for (const pool of [st.player.inv, baseHere()?.storage, carHere()?.inv]){ if (!pool || left <= 0) continue; const k = Math.min(pool[id] || 0, left); if (k > 0){ addTo(pool, id, -k); left -= k; } }
  return true;
}
function stash(id, n = 1){
  const w = (ITEMS[id]?.weight || 0) * n;
  if (weightOf(st.player.inv) + w <= maxLoad()){ addTo(st.player.inv, id, n); return '배낭'; }
  const b = baseHere(); if (b && weightOf(b.storage) + w <= storageCap(b)){ addTo(b.storage, id, n); return b.name + ' 보관함'; }
  const c = carHere(); if (c && weightOf(c.inv) + w <= 150){ addTo(c.inv, id, n); return '차량 트렁크'; }
  return null;
}
function foodTotal(){ return sum(FOOD_IDS, id => nearby(id)); }
function waterTotal(){ const b = baseHere(); return (b ? b.water : 0) + st.player.openWater + nearby('water') * 2 + nearby('water05') * .5; }
function bestWeapon(){ return WEAPON_ORDER.find(id => hasItem(id) && (st.player.weaponWear[id] ?? 100) > 0) || WEAPON_ORDER.find(id => hasItem(id)) || null; }
function placeName(){ const p = st.player; if (p.travel){ const d = ROUTES[p.travel.rid]; return d.name + ' ' + Math.round(p.travel.km) + 'km 지점'; } return CITIES[p.loc.city].name + ' ' + B[p.loc.b].name; }
function hereB(){ return B[st.player.loc.b]; }
function hereS(){ return st.buildings[st.player.loc.b]; }
function curRoom(){ const r = st.player.loc.room; return r ? hereS().rooms[r] : null; }

/* ---------- 섭취 ---------- */
defAction('eat', { name:'식사', title:'식사',
  cond:a => { const id = a.item || FOOD_IDS.find(f => nearby(f) > 0); return id && nearby(id) > 0 ? null : '지금 접근할 수 있는 음식이 없다.'; },
  time:a => 12, run:(a, ctx) => {
    const id = a.item || ['crop','ration','can','rice','ramen','meal','jerky','bar','cereal','preserved'].find(f => nearby(f) > 0);
    if (!id || !takeNearby(id, 1)){ ctx.lines.push('먹으려던 음식이 그 사이 없어졌다.'); return false; } let h = ITEMS[id].hunger || 15;
    const b = baseHere(); const hot = b && (powered(b.id, true) || b.stove.on) && ['ramen','rice'].includes(id);
    if (hot){ h = Math.round(h * 1.4); ctx.lines.push('🔥 데워 먹었다. 포만감이 더 오래 간다.'); }
    st.player.hunger = clamp(st.player.hunger - h); st.player.stress = clamp(st.player.stress - (hot ? 3 : 1));
    if (id === 'crop' && chance(5)){ st.player.illness = clamp(st.player.illness + 4); ctx.lines.push('채소를 덜 씻은 탓인지 속이 불편하다.'); }
    ctx.title = ITEMS[id].name + ' 섭취';
  } });
defAction('drink', { name:'물 마시기', title:'물 마시기',
  cond:() => waterTotal() >= .5 || nearby('water05') ? null : '마실 수 있는 물이 없다. 생수를 구하거나 원수를 정수해야 한다.',
  time:2, run:(a, ctx) => {
    const p = st.player, b = baseHere(); let src;
    if (b && b.water >= .5){ b.water -= .5; src = b.name + ' 식수 탱크'; }
    else if (p.openWater >= .5){ p.openWater -= .5; src = '개봉한 생수'; }
    else if (takeNearby('water05')) src = '생수 500mL';
    else if (takeNearby('water')){ p.openWater = Math.min(2, p.openWater + 1.5); src = '생수 2L (남은 1.5L 휴대)'; }
    p.thirst = clamp(p.thirst - 18); ctx.title = src + '에서 0.5L 마심';
  } });
defAction('useItem', { name:'물품 사용',
  title:a => ITEMS[a.item]?.name + ' 사용',
  cond:a => !ITEMS[a.item] ? '알 수 없는 물품' : nearby(a.item) < 1 ? '물품이 없다.' : null,
  time:a => ({ bandage:15, disinf:15, pain:3, ors:10, medkit:25, antibiotic:3, gas:10, wood:10 }[a.item] ?? 5),
  run:(a, ctx) => {
    const p = st.player, id = a.item, it = ITEMS[id];
    if (nearby(id) < 1){ ctx.lines.push(it.name + '이(가) 그 사이 없어졌다.'); return false; }
    if (it.type === 'food'){ takeNearby(id); p.hunger = clamp(p.hunger - (it.hunger || 15)); return; }
    if (it.type === 'water'){ takeNearby(id); p.thirst = clamp(p.thirst - (it.thirst || 18)); return; }
    if (id === 'bandage'){ takeNearby(id); p.pain = clamp(p.pain - 11); p.bleeding = 0; if (p.pain < 10) p.injury = '없음'; ctx.lines.push('출혈을 멈추고 상처를 감쌌다.'); }
    else if (id === 'disinf'){ takeNearby(id); p.illness = clamp(p.illness - 6); if (p.exposure && now() - p.exposure.at < 180){ p.exposure.risk *= .45; ctx.lines.push('🧴 상처를 일찍 소독했다. 감염 위험이 크게 줄었다 (게임 규칙).'); } }
    else if (id === 'antibiotic'){ takeNearby(id); p.illness = clamp(p.illness - 10); if (p.exposure) p.exposure.risk *= .7; }
    else if (id === 'pain'){ takeNearby(id); p.pain = clamp(p.pain - 24); }
    else if (id === 'ors'){ const b = baseHere(); if (!(b && b.water >= .3) && !takeNearby('water05')) { ctx.lines.push('깨끗한 물이 필요하다.'); return false; } if (b && b.water >= .3) b.water -= .3; takeNearby(id); p.thirst = clamp(p.thirst - 36); }
    else if (id === 'medkit'){ takeNearby(id); p.hp = clamp(p.hp + 9); p.pain = clamp(p.pain - 28); p.bleeding = 0; }
    else if (id === 'gas'){ const c = carHere(); if (!c){ ctx.lines.push('이 위치에 차량이 없다. 발전기 연료는 거점 관리에서 넣는다.'); return false; } takeNearby(id); c.fuel = clamp(c.fuel + 5, 0, 60); }
    else if (id === 'wood'){ const b = baseHere(); if (!b || !b.stove.installed){ ctx.lines.push('난로가 설치된 거점에서만 장작을 넣을 수 있다.'); return false; } takeNearby(id); b.stove.wood += 5; }
    else { ctx.lines.push('이 물품은 장비·재료다. 해당 메뉴에서 사용한다.'); return false; }
  } });
defAction('transfer', { name:'물품 옮기기', quiet:true,
  cond:a => { const b = baseHere(), c = carHere(); if (a.to === 'base' && !b) return '거점(또는 자택)에서만 보관할 수 있다.'; if (a.to === 'car' && !c) return '여기에 차량이 없다.'; if (a.from === 'base' && !b) return '보관함이 없다.'; if (a.from === 'car' && !c) return '여기에 차량이 없다.'; return null; },
  time:1, run:(a, ctx) => {
    const pools = { inv:st.player.inv, base:baseHere()?.storage, car:carHere()?.inv };
    const from = pools[a.from], to = pools[a.to], n = Math.min(a.n || 1, from[a.item] || 0); if (!n) return false;
    const w = ITEMS[a.item].weight * n; const cap = a.to === 'inv' ? maxLoad() : a.to === 'car' ? 150 : storageCap(baseHere());
    if (weightOf(to) + w > cap){ HOOK.toast('옮길 공간(무게 한도)이 부족합니다.'); return false; }
    addTo(from, a.item, -n); addTo(to, a.item, n); ctx.title = ITEMS[a.item].name + ' ×' + n + ' 이동';
  } });

/* ---------- 휴식 · 수면 ---------- */
defAction('rest', { name:'짧은 휴식', title:'휴식', time:a => (a.hours || 2) * 60, activity:'rest', run:(a, ctx) => { st.player.stress = clamp(st.player.stress - 3); } });
defAction('sleep', { name:'수면', title:a => '수면 ' + (a.hours || 8) + '시간',
  cond:() => st.player.travel ? '이동 중에는 잘 수 없다. 길가에서 쉬려면 이동 화면의 휴식을 선택하라.' : null,
  custom:(a, ctx) => {
    const hours = a.resume ? st.events.sleepLeft / 60 : (a.hours || 8); st.events.sleepLeft = 0;
    const safe = sleepSafety(); if (safe < 40 && st.world.started) ctx.lines.push('⚠ 이곳은 안전하지 않다. 수면 중 위험 사건 확률이 높다 (안전도 ' + safe + '/100).');
    const t = advanceTime(hours * 60, { activity:'sleep', sleep:true });
    if (t.interrupted === 'night'){ st.events.sleepLeft = Math.max(0, hours * 60 - t.elapsed); ctx.lines.push('💤 ' + durText(t.elapsed) + ' 잠든 뒤 깨어났다. 남은 수면 ' + durText(st.events.sleepLeft)); }
    else if (t.interrupted){ ctx.interrupted = t.interrupted; ctx.lines.push('⚠ 수면 중 ' + interruptLabel(t.interrupted) + '!'); }
    else { ctx.lines.push('푹 잤다.'); if (!st.world.started) st.player.stress = clamp(st.player.stress - 4); }
  } });
function sleepSafety(){
  const p = st.player, b = baseHere(); if (!st.world.started) return 95;
  if (b){ const r = curRoom(); const sec = b.id === 'HOME' && !b.designated ? 55 : (r ? (r.secured ? 70 : 35) : securedRatio(b.id) > 0 ? 62 : 30); return clamp(sec + baseDefense(b) * .3 + b.watch * 12 - st.buildings[b.id].noise * .3); }
  return clamp(30 - dangerEstimate(p.loc.b) * .4);
}
function sleepRiskPerHour(){ const s = sleepSafety(); return clamp((100 - s) * .055 + cityPressure(st.player.loc.city) * .015 + (st.buildings[st.player.loc.b]?.noise || 0) * .03, .2, 12); }

/* ---------- 일상: 근무 ---------- */
const PAY_PER_DAY = 130000;
function canWorkToday(){
  if (st.world.started) return '감염 사태로 회사 업무가 중단됐다.';
  if (isWeekend()) return '주말이라 회사가 쉰다. (월~금 근무)';
  if (st.work.paid[dayOf()]) return '오늘 근무는 이미 끝냈다. 급여는 하루에 한 번만 정산된다.';
  if (minOfDay() >= 1080) return '퇴근 시간(18:00)이 지났다.';
  return null;
}
defAction('work', { name:'근무', title:'사무실 근무', activity:'work',
  cond:() => st.player.loc.b !== 'OFFICE' ? '회사(북령산업 사무동)에 있어야 근무할 수 있다.' : canWorkToday(),
  custom:(a, ctx) => {
    const d = dayOf();
    if (minOfDay() < 540){ const w = advanceTime(540 - minOfDay(), { activity:'idle' }); if (w.interrupted){ ctx.interrupted = w.interrupted; return; } ctx.lines.push('09:00 업무 시작까지 기다렸다.'); }
    if (!st.work.minutes[d]) setMono(pickLine(LEGACY.V10_START_WORK_LINES, 'work' + d));
    const planned = 1080 - minOfDay();
    const t = advanceTime(planned, { activity:'work', checkEvent:() => workEventCheck() });
    st.work.minutes[d] = (st.work.minutes[d] || 0) + t.elapsed;
    st.player.fatigue = clamp(st.player.fatigue + t.elapsed / 60); st.player.stress = clamp(st.player.stress + t.elapsed / 150);
    if (t.interrupted){ ctx.interrupted = t.interrupted; ctx.lines.push('💼 ' + durText(t.elapsed) + ' 근무 후 중단됨 (' + interruptLabel(t.interrupted) + '). 오늘 누적 ' + durText(st.work.minutes[d]) + '.');
      if (t.interrupted === 'outbreak' || t.interrupted === 'crisis') ctx.lines.push('급여는 정산되지 않았다.'); else ctx.lines.push('사건을 처리한 뒤 [근무 계속]을 선택하면 남은 시간을 이어서 일할 수 있다.'); return; }
    // 김태훈 대신 처리하기로 한 약속: 정시 이후 60분 추가 (무급)
    const tf = st.npcs.tae.favor;
    if (tf && tf.state === 'accepted' && tf.day === d){ const o = advanceTime(60, { activity:'work' }); if (o.interrupted){ ctx.interrupted = o.interrupted; tf.state = 'broken'; return; }
      tf.state = 'done'; addMemory('tae', 'covered_shift', 'DAY ' + d + ', 가족과의 약속이 있던 날 점검 보고서를 대신 마무리해 줬다'); ctx.lines.push('📝 김태훈의 점검 보고서를 대신 마무리했다 (+60분, 무급). 김태훈 신뢰 상승.'); }
    const pay = Math.round(PAY_PER_DAY * Math.min(1, st.work.minutes[d] / 540) / 100) * 100;
    st.work.paid[d] = pay; st.player.bank += pay; st.history.stats.workDays++;
    ctx.title = '퇴근 — 급여 정산 완료'; record('근무 완료 (' + durText(st.work.minutes[d]) + ') · 급여 ' + nfmt(pay) + '원 입금', 'econ');
    ctx.lines.push('💰 오늘 근무 ' + durText(st.work.minutes[d]) + ' → 급여 ' + nfmt(pay) + '원이 통장으로 입금됐다.' + (pay < PAY_PER_DAY ? ' (지각한 만큼 차감)' : ''));
    setMono(pick(['오늘도 무사히 끝났다. 이제 집에 가자.','급여가 들어왔다. 퇴근하고 장을 좀 봐야 할 것 같은데.','하루가 끝났다. 뉴스가 좀 이상하긴 한데… 일단 쉬자.','근무 끝. 남은 시간은 뭘 할까?']));
  } });
function workEventCheck(){ return favorCheck(); }

/* ---------- 일상: 장보기 ---------- */
function shopReason(bid){
  const bs = st.buildings[bid]; if (!bs?.stock) return '상점이 없는 장소다.';
  if (bs.shopMode === 'CLOSED') return '상점이 영업을 중단했다. 건물을 수색해 남은 물자를 찾아야 한다.';
  if (bs.shopMode === 'LOOTED') return '약탈당한 매장이다. 남은 물건은 수색으로만 찾을 수 있다.';
  if (!shopIsOpenNow(bid)){ const [a, b] = bs.shopMode === 'LIMITED' ? [10, 18] : shopOpenHours(bid); return '영업시간이 아니다 (' + a + ':00~' + b + ':00).'; }
  return null;
}
defAction('buy', { name:'구매',
  title:a => ITEMS[a.item].name + ' 구매',
  cond:a => {
    const bid = st.player.loc.b, bs = st.buildings[bid]; const r = shopReason(bid); if (r) return r;
    if (!(bs.stock[a.item] > 0)) return '재고가 없다.';
    if (bs.shopMode === 'LIMITED' && (bs.sold[a.item] || 0) >= 2) return '구매 수량 제한: 이 품목은 오늘 2개까지만 살 수 있다.';
    const price = priceOf(bid, a.item), card = cardOK(B[bid].city) && st.player.bank >= price;
    if (!card && st.player.cash < price) return cardOK(B[bid].city) ? '현금과 잔고가 모두 부족하다.' : '카드 결제가 중단됐다 (통신·전력 장애). 현금이 부족하다.';
    if (a.item === 'prescription' && st.npcs.soo.favor?.state !== 'accepted') return '대리 수령을 부탁받은 처방전이 없다.';
    return null; },
  time:6, run:(a, ctx) => {
    const bid = st.player.loc.b, bs = st.buildings[bid], price = priceOf(bid, a.item), p = st.player;
    // 계산대까지 가는 사이 상황이 바뀌었을 수 있다 (다른 손님의 구매·영업 중단)
    if (!(bs.stock[a.item] > 0)){ ctx.lines.push('계산대에 가는 사이 마지막 재고가 팔렸다.'); return false; }
    if (shopReason(bid)){ ctx.lines.push('그 사이 ' + shopReason(bid)); return false; }
    if (a.item === 'bike'){ if (st.vehicles.bike.owned){ ctx.lines.push('이미 자전거가 있다.'); return false; } }
    const dst = a.item === 'bike' ? '상점 앞 거치대' : stash(a.item, 1); if (!dst){ ctx.lines.push('소지 무게·보관 공간이 부족해 구매하지 못했다.'); return false; }
    const card = cardOK(B[bid].city) && p.bank >= price; if (card) p.bank -= price; else p.cash -= price;
    bs.stock[a.item]--; bs.sold[a.item] = (bs.sold[a.item] || 0) + 1;
    if (a.item === 'bike') st.vehicles.bike = { owned:true, at:{ b:bid }, condition:100 };
    ctx.lines.push((card ? '💳 카드' : '💵 현금') + ' ' + nfmt(price) + '원 · ' + dst + '에 보관' + (price > ITEMS[a.item].price ? ' · 평소보다 비싸다 (수급 불안)' : ''));
    if (bs.stock[a.item] <= 1) ctx.lines.push('🏪 매장 재고가 거의 바닥났다 (' + bs.stock[a.item] + '개 남음).');
  } });
defAction('atm', { name:'현금 인출', title:'ATM 현금 인출',
  cond:a => { const bid = st.player.loc.b; if (!['MART','CONV','HC_MALL','BS_MART','HC_TERMINAL'].includes(bid)) return 'ATM이 있는 곳이 아니다.'; if (!cardOK(B[bid].city) || !powered(bid, true)) return '전산망 장애로 ATM이 작동하지 않는다.'; if (st.player.bank < (a.amount || 100000)) return '잔고가 부족하다.'; return null; },
  time:5, run:a => { const n = a.amount || 100000; st.player.bank -= n; st.player.cash += n; } });

/* ---------- 탐험: 조사(정보)와 수색(물품)의 분리 ---------- */
defAction('survey', { name:'현장 조사', title:a => B[st.player.loc.b].name + ' 현장 조사', time:10, activity:'search',
  run:(a, ctx) => {
    const bid = st.player.loc.b, bs = hereS(), d = B[bid]; const first = !bs.surveyed; bs.surveyed = true;
    observeBuilding(bid, '현장 조사'); observeCity(d.city, '현장 조사');
    ctx.lines.push('🏢 구역 ' + Object.keys(bs.rooms).length + '곳 · 층: ' + [...new Set(Object.values(bs.rooms).map(r => r.floor))].join(', '));
    const facs = Object.values(bs.rooms).flatMap(r => r.facs).map(f => FAC[f].name); if (facs.length) ctx.lines.push('⚙ 확인한 시설: ' + facs.join(', '));
    if (bs.stock) ctx.lines.push('🏪 상점 상태: ' + shopLabel(bs.shopMode) + (st.world.started ? '' : ' · 카드 결제 ' + (cardOK(d.city) ? '가능' : '불가')));
    if (st.world.started){ ctx.lines.push('⚠ 외부 위험 추정 ' + dangerEstimate(bid) + '/100 · 출입구 주변 ' + (bs.infestation ? '움직임이 보인다' : '조용하다'));
      if (bs.occupiedBy) ctx.lines.push('👥 ' + GROUP_DEF[bs.occupiedBy].name + '이(가) 이 건물을 쓰고 있다.'); }
    else ctx.lines.push('평범한 시민들이 오간다. 특별한 위험은 보이지 않는다.');
    if (first) ctx.lines.push('📓 이 건물의 기본 구조가 정보 수첩과 [건물] 탭에 기록됐다.');
    ctx.lines.push('※ 조사는 정보만 얻는다. 물품은 [수색]으로 찾는다.');
  } });
defAction('structure', { name:'구조 확인', title:'건물 구조 확인', time:25, activity:'search',
  cond:() => !hereS().surveyed ? '먼저 현장 조사를 해야 한다.' : hereS().structure ? '이미 구조를 확인했다.' : null,
  run:(a, ctx) => { const bs = hereS(), d = hereB(), p = d.base; bs.structure = true;
    ctx.lines.push(p ? '🧱 단열 ' + p.insulation + '/5 · 기본 방어력 ' + p.defense + ' · 굴뚝·배기 ' + ((p.chimney || st.bases[d.id]?.chimney) ? '있음' : '없음') + ' · 저장 공간 ' + p.size * 8 + 'kg' : '🧱 장기 거점으로 쓰기 어려운 구조다 (거점 후보 아님).');
    if (p?.feature) ctx.lines.push('특징: ' + p.feature);
    learnBuilding(d.id, { structure:true, baseOK:!!p }, now(), '구조 확인', 100); } });
function roomEncounterChance(r, mode){
  if (!st.world.started || r.infected <= 0) return 0;
  const lure = hereS().lureUntil > now() ? .45 : 1;
  const base = { enter:r.investigated ? 30 : 62, investigate:22, explore:48, search:26 }[mode] || 30;
  return clamp((base + r.infected * 9 + hereS().noise * .2 - (hasItem('torch') ? 5 : 0) + (isNight() ? 6 : 0)) * lure, 5, 92);
}
function maybeRoomEncounter(r, mode, ctx){
  if (chance(roomEncounterChance(r, mode))){ startEncounter({ kind:'zombie', source:'room', b:st.player.loc.b, room:r.id, count:Math.min(3, r.infected) }); ctx.lines.push('⚠ ' + r.name + '에서 감염자와 마주쳤다!'); return true; }
  return false;
}
defAction('enterRoom', { name:'구역 입장', title:a => hereS().rooms[a.room]?.name + ' 입장',
  cond:a => { const r = hereS().rooms[a.room]; if (!r) return '없는 구역'; if (B[st.player.loc.b].locked && !hasItem(B[st.player.loc.b].locked) && !knows('labAccess')) return '출입증이 있어야 들어갈 수 있는 시설이다.'; return null; },
  time:a => hereS().rooms[a.room].visited ? 1 : 5, activity:'search',
  run:(a, ctx) => { const r = hereS().rooms[a.room]; const first = !r.visited; r.visited = true; st.player.loc.room = r.id; st.ui.exploreRoom = r.id; st.ui.exploreObj = null; ctx.quiet = !first;
    if (first) ctx.lines.push('🚪 ' + r.floor + ' ' + r.name + '에 처음 들어왔다. 오브젝트 ' + r.objects.length + '개' + (r.facs.length ? ', 시설 ' + r.facs.length + '개' : '') + '.');
    maybeRoomEncounter(r, 'enter', ctx); } });
defAction('leaveRoom', { name:'구역에서 나오기', quiet:true, time:0, run:() => { st.player.loc.room = null; st.ui.exploreRoom = null; } });
defAction('investigateRoom', { name:'위험 점검', title:a => hereS().rooms[a.room]?.name + ' 위험 점검', time:10, activity:'search',
  cond:a => st.player.loc.room !== a.room ? '먼저 그 구역에 들어가야 한다.' : null,
  run:(a, ctx) => { const r = hereS().rooms[a.room]; r.investigated = true; r.hazardKnown = true;
    ctx.lines.push(st.world.started ? (r.infected ? '🧟 감염자 ' + r.infected + '명이 있다.' : '✓ 감염자는 보이지 않는다.') : '✓ 특별한 위험은 없다.');
    ctx.lines.push(r.hazard ? '⚠ 위험 요소: ' + r.hazard.name : '✓ 구조적 위험 요소 없음');
    if (r.infected) maybeRoomEncounter(r, 'investigate', ctx); else r.cleared = !r.hazard; } });
defAction('exploreRoom', { name:'구역 탐색', title:a => hereS().rooms[a.room]?.name + ' 탐색', time:15, activity:'search',
  cond:a => st.player.loc.room !== a.room ? '먼저 그 구역에 들어가야 한다.' : hereS().rooms[a.room].explored ? '이미 탐색한 구역이다.' : null,
  run:(a, ctx) => { const bs = hereS(), r = bs.rooms[a.room]; r.explored = true;
    for (const oid of r.objects){ const o = bs.objects[oid]; o.inspected = true; }
    ctx.lines.push('🔦 ' + r.objects.map(o => bs.objects[o].name + (bs.objects[o].locked ? '(잠김)' : bs.objects[o].powered ? '(전원 필요)' : '')).join(', ') + ' 확인');
    if (r.facs.length) ctx.lines.push('⚙ 시설: ' + r.facs.map(f => FAC[f].name).join(', '));
    maybeRoomEncounter(r, 'explore', ctx); } });
defAction('inspectObject', { name:'상태 조사', title:a => hereS().objects[a.obj]?.name + ' 상태 조사', time:3,
  run:(a, ctx) => { const o = hereS().objects[a.obj]; o.inspected = true; st.ui.exploreObj = o.id;
    ctx.lines.push(o.locked ? '🔒 잠겨 있다. ' + (o.key ? ITEMS[o.key].name + ' 또는 쇠지렛대가 필요해 보인다.' : '공구로 열 수 있을 것 같다.') : o.powered ? '⚡ 전원이 있어야 작동한다. 현재 ' + (powered(st.player.loc.b) ? '전원 공급 중' : '전원 없음') : o.searched ? '이미 열어 본 곳이다.' : '외관을 확인했다. 내부는 열어 봐야 안다.');
    ctx.lines.push('※ 상태 조사는 물품을 얻지 않는다.'); } });
defAction('searchObject', { name:'수색', title:a => hereS().objects[a.obj]?.name + ' 수색', time:20, activity:'search',
  cond:a => { const o = hereS().objects[a.obj]; if (!o) return '없음'; if (o.locked) return '잠겨 있다. 먼저 열어야 한다.'; if (o.powered && !powered(st.player.loc.b)) return '전원이 없어 작동하지 않는다.'; if (o.searched) return '이미 수색했다. 남은 물품은 아래에서 회수한다.'; return null; },
  run:(a, ctx) => { const bs = hereS(), o = bs.objects[a.obj], r = bs.rooms[o.room]; o.searched = true; o.inspected = true; st.history.stats.searches++; st.ui.exploreObj = o.id;
    bs.noise = clamp(bs.noise + o.sound * .3);
    const items = Object.entries(o.loot).filter(([, q]) => q > 0);
    ctx.lines.push(items.length ? '📦 발견: ' + items.map(([k, q]) => ITEMS[k].name + ' ×' + q).join(', ') + ' — [회수]로 가져갈 수 있다.' : '📦 쓸 만한 것이 없다.');
    if (o.name.includes('기록') || o.name.includes('서류') || o.name.includes('연구')) documentClues(st.player.loc.b, o, ctx);
    if (r.infected) maybeRoomEncounter(r, 'search', ctx); } });
defAction('takeLoot', { name:'회수', title:a => ITEMS[a.item]?.name + ' 회수', time:2, quiet:true,
  cond:a => { const o = hereS().objects[a.obj]; return !o?.searched || !(o.loot[a.item] > 0) ? '가져갈 물건이 없다.' : null; },
  run:(a, ctx) => { const o = hereS().objects[a.obj], n = a.all ? o.loot[a.item] : 1; let got = 0, dst = null;
    for (let i = 0; i < n; i++){ const d = stash(a.item, 1); if (!d) break; dst = d; got++; o.loot[a.item]--; }
    if (!o.loot[a.item]) delete o.loot[a.item];
    if (!got){ ctx.lines.push('무게·보관 공간이 부족해 가져오지 못했다. 물건은 그대로 남아 있다.'); return false; }
    ctx.lines.push(ITEMS[a.item].name + ' ×' + got + ' → ' + dst); onItemGained(a.item, ctx); } });
defAction('unlock', { name:'잠금 해제', title:a => hereS().objects[a.obj]?.name + ' 열기',
  cond:a => { const o = hereS().objects[a.obj]; if (!o?.locked) return '잠겨 있지 않다.'; if (a.how === 'key' && !(o.key && nearby(o.key))) return '맞는 열쇠가 없다.'; if (a.how === 'crowbar' && !nearby('crowbar')) return '쇠지렛대가 없다.'; if (a.how === 'tool' && !(nearby('toolkit') && (st.player.skill.mechanic >= 4 || companionsAt(st.player.loc.b).some(n => n.id === 'tae')))) return '공구함과 정비 실력(Lv.4 또는 김태훈의 도움)이 필요하다.'; return null; },
  time:a => ({ key:1, crowbar:15, tool:25 }[a.how]), activity:'labor',
  run:(a, ctx) => { const bs = hereS(), o = bs.objects[a.obj];
    if (a.how === 'tool' && !chance(84 - st.player.pain * .2)){ bs.noise = clamp(bs.noise + 8); ctx.lines.push('잠금장치를 열지 못했다.'); return; }
    o.locked = false; ctx.lines.push('🔓 ' + o.name + ': 잠김 → 열림' + (a.how === 'crowbar' ? ' (강제 개방: 큰 소음, 시설 손상)' : ''));
    if (a.how === 'crowbar'){ o.condition = Math.max(10, o.condition - 50); bs.noise = clamp(bs.noise + o.sound + 14); st.player.weaponWear.crowbar = (st.player.weaponWear.crowbar ?? 100) - 4; const r = bs.rooms[o.room]; if (r.infected || (st.world.started && chance(bs.noise * .25))){ if (!r.infected) r.infected = 1; maybeRoomEncounter(r, 'search', ctx); } } } });
function onItemGained(id, ctx){
  if (id === 'documents'){ st.world.national.research += 0; addResearch(1, ctx); }
  if (id === 'pwrdata'){ learnFact('relayData', '종이 문서', '도운산 중계소 통신기록 — 구조 신호의 출처'); addResearch(1, ctx); }
  if (id === 'keycard'){ learnFact('labAccess', '열쇠·출입증', '북령 연구단지 출입 가능'); ctx.lines.push('🪪 연구단지 출입증을 손에 넣었다.'); }
}
function documentClues(bid, o, ctx){
  if (bid === 'POLICE' && !knows('route:R10')){ learnRoute('R10', st.routes.R10.status, now(), '경찰 문서', 90, '검문 계획서에 표시된 국도 우회로'); ctx.lines.push('📄 검문 계획서: 하천→원주 국도 우회로(R10)가 표시돼 있다.'); }
  if (bid === 'HOSP' && o.name.includes('환자')){ learnFact('hospRecords', '종이 문서', '최초 이상 환자들의 이송 기록 — ' + B[st.world.originB].name + ' 경유'); advanceChain('hospital', 4, { via:'records' }); }
  if (bid === 'DAM'){ learnFact('damManual', '종이 문서', '소수력 발전기 재가동 절차 — 공구함·전선 필요'); }
}
function addResearch(n, ctx){ st.goals.research.progress = (st.goals.research.progress || 0) + n; activateGoal('research'); ctx?.lines.push('🧪 연구 단서 +' + n + ' (누적 ' + st.goals.research.progress + ')'); }
function shopLabel(m){ return { OPEN:'정상 영업', LIMITED:'제한 영업 (단축·수량 제한)', CLOSED:'영업 중단', LOOTED:'약탈된 폐점' }[m] || '—'; }
function pickLine(arr, salt){ const recent = st.mono.recent; const opts = arr.filter(x => !recent.includes(x)); const pool = opts.length ? opts : arr; return pool[hashStr(salt + now()) % pool.length]; }
function setMono(text){ if (!text) return; st.mono.text = text; st.mono.at = now(); st.mono.recent.unshift(text); if (st.mono.recent.length > 14) st.mono.recent.length = 14; }
