/* ===== DAY ZERO 3.0 UI · 2/3 (나) · 인벤토리, 캐릭터·차량, 거주지·전기·수도, 지도, 기록, 생성, 시트 ===== */
function accessiblePools(){ return { inv:st.player.inv, base:baseHere()?.storage || null, car:carHere()?.inv || null }; }
function poolLabel(key){ return { inv:'소지품', base:baseHere()?.id === 'HOME' ? '자택 보관함' : '거점 보관함', car:'차량 트렁크' }[key] || key; }
function countOf(pool){ return Object.entries(pool || {}).filter(([id, q]) => ITEMS[id] && q > 0).reduce((n, [, q]) => n + q, 0); }
const CAT_LABEL = Object.fromEntries(ITEM_CATS);
function itemRowHTML(id, qty, pool, interactive){
  const item = ITEMS[id];
  if (!item) return '';
  const state = interactive ? itemState(id, pool) : { tags:[], equipped:false, damaged:false, empty:false };
  const cat = itemCategory(id);
  const wearable = !!(item.slot || ITEM2_LEGACY_SLOTS[id]);
  const data = ' data-filter-name="' + esc(item.name.toLowerCase()) + '" data-filter-cat="' + cat + '" data-filter-state="'
    + [state.equipped ? 'equipped' : '', state.damaged ? 'damaged' : '', state.empty ? 'empty' : ''].join(' ').trim() + '"';
  const inner = '<strong>' + esc(item.name) + '</strong><span class="u3-item-qty">×' + qty + ' · ' + num(item.weight * qty) + ' kg</span>'
    + '<small>' + esc(CAT_LABEL[cat] + (wearable ? ' · 착용 가능' : '')) + '</small>'
    + (state.tags.length ? '<span class="u3-chips">' + state.tags.map(([tone, text]) => chip(text, tone)).join('') + '</span>' : '');
  return interactive
    ? '<li' + data + '><button type="button" class="u3-item" data-action="item" data-item="' + esc(id) + '" data-value="' + pool + '" aria-label="' + esc(item.name + ' ' + qty + '개 상세') + '">' + inner + '</button></li>'
    : '<li' + data + '><div class="u3-item is-readonly">' + inner + '</div></li>';
}
function itemListHTML(pool, key, interactive, empty = '표시할 물품이 없습니다.'){
  const rows = Object.entries(pool || {}).filter(([id, q]) => ITEMS[id] && q > 0)
    .sort((a, b) => itemCategory(a[0]).localeCompare(itemCategory(b[0])) || ITEMS[a[0]].name.localeCompare(ITEMS[b[0]].name, 'ko'))
    .map(([id, q]) => itemRowHTML(id, q, key, interactive)).join('');
  return '<ul class="u3-items" data-filter-list>' + rows + '</ul><p class="u3-empty" data-filter-empty' + (rows ? ' hidden' : '') + '>' + esc(empty) + '</p>';
}
function filtersHTML(){
  const pressed = (name, id, label) => '<button type="button" class="u3-chip-btn" data-action="' + name + '" data-value="' + id + '" aria-pressed="' + (view[name] === id) + '">' + esc(label) + '</button>';
  return '<div class="u3-filters"><label class="u3-search">물품 검색<input class="u3-input" id="u3-filter" type="search" value="' + esc(view.filter) + '" placeholder="이름으로 찾기" autocomplete="off"></label>'
    + '<div class="u3-chips" role="group" aria-label="분류">' + ITEM_CATS.map(([id, label]) => pressed('cat', id, label)).join('') + '</div>'
    + '<div class="u3-chips" role="group" aria-label="상태">' + [['all', '모든 상태'], ['equipped', '장착 중'], ['damaged', '손상'], ['empty', '방전']].map(([id, label]) => pressed('state', id, label)).join('') + '</div></div>';
}
function slotsHTML(){
  const eq = equippedMap();
  return '<div class="u3-slots">' + SLOT_ORDER.map(([slot, label]) => {
    const id = equippedItemId(eq[slot]);
    const candidates = Object.keys(st.player.inv).filter(item => st.player.inv[item] > 0 && ITEMS[item] && String(ITEMS[item].slot || ITEM2_LEGACY_SLOTS[item] || '').split('+').includes(slot));
    const tags = id ? itemState(id, 'inv').tags.filter(t => t[1] !== '장착 중').map(t => t[1]).join(' · ') : '';
    return '<button type="button" class="u3-slot ' + (id ? 'is-filled' : 'is-empty') + '" data-action="' + (id ? 'item' : 'slot') + '" '
      + (id ? 'data-item="' + esc(id) + '" data-value="inv"' : 'data-value="' + esc(slot) + '"') + ' aria-label="' + esc(label + ': ' + (id ? ITEMS[id].name : '비어 있음')) + '">'
      + '<small>' + esc(label) + '</small><strong>' + esc(id ? ITEMS[id].name : '비어 있음') + '</strong><span>' + esc(id ? tags || '장착 중' : candidates.length ? '소지품 중 후보 ' + candidates.length + '개' : '후보 없음') + '</span></button>';
  }).join('') + '</div>';
}
function weightHTML(){
  const w = weightOf(st.player.inv), max = maxLoad(), tone = w > max ? 'bad' : w > max * .85 ? 'warn' : 'ok';
  return '<div class="u3-weight"><div class="u3-stat-line"><span>소지 무게</span><strong>' + num(w) + ' / ' + num(max) + ' kg</strong></div><div class="u3-meter is-' + tone + '"><b style="--pct:' + pct(w, max) + '%"></b></div>'
    + (w > max ? '<p class="u3-bad" style="font-size:.8rem;margin-top:4px">무게 한도를 넘었습니다. 걷는 속도가 느려집니다.</p>' : '') + '</div>';
}
function inventoryView(){
  const p = st.player, base = baseHere(), car = st.vehicles.car;
  const home = st.bases.HOME;
  const remote = Object.values(st.bases).filter(b => b !== base && b !== home && b.designated);
  const segs = [['carried', '소지·장착', countOf(p.inv)], car.owned ? ['trunk', '차량 트렁크', countOf(car.inv)] : null,
    ['home', base ? (base.id === 'HOME' ? '자택 보관함' : '거점 보관함') : '자택 보관함 (원격)', countOf(base ? base.storage : home?.storage)],
    remote.length || (base && base.id !== 'HOME') ? ['remote', '다른 장소', remote.length + (base && base.id !== 'HOME' ? 1 : 0)] : null];
  const valid = segs.filter(Boolean).map(s => s[0]);
  if (!valid.includes(view.sub.inventory)) view.sub.inventory = 'carried';
  const sub = view.sub.inventory;
  let body = '';
  if (sub === 'carried') body = weightHTML() + '<section class="u3-section"><h2 class="u3-h2">장착 부위 <small>누르면 장착·해제</small></h2>' + slotsHTML() + '</section>'
    + '<section class="u3-section"><h2 class="u3-h2">소지품 <small>' + countOf(p.inv) + '개</small></h2>' + filtersHTML() + itemListHTML(p.inv, 'inv', true, '소지한 물품이 없습니다.') + '</section>';
  else if (sub === 'trunk') body = trunkHTML();
  else if (sub === 'home') body = base ? storeHTML(base, true) : storeHTML(home, false);
  else body = (base && base.id !== 'HOME' ? storeHTML(home, false) : '') + remote.map(b => storeHTML(b, false)).join('');
  return pageHead('INVENTORY', '인벤토리', '소지 ' + num(weightOf(p.inv)) + ' / ' + num(maxLoad()) + ' kg · 위치에 따라 쓸 수 있는 물건이 달라집니다.')
    + messageHTML() + resultHTML() + segHTML('inventory', segs, sub) + body;
}
function trunkHTML(){
  const m = carModel();
  if (!m.owned) return '<p class="u3-empty">차량이 없습니다.</p>';
  const here = carHere();
  const near = !here && supplyCar();
  const head = '<div class="u3-store-head"><div><strong>차량 트렁크</strong><br><small>' + esc(m.where) + ' · ' + num(m.trunkKg) + ' / 150 kg</small></div>' + btn('차량 상태', 'panel', 'vehicle', 'is-small') + '</div>';
  if (here) return head + '<p class="u3-note" style="margin-bottom:10px">차가 이곳에 있어 물건을 꺼내고 넣을 수 있습니다.</p>' + filtersHTML() + itemListHTML(m.car.inv, 'car', true, '트렁크가 비어 있습니다.');
  if (near) return head + '<p class="u3-note is-warn" style="margin-bottom:10px">도로 위 차량 곁입니다. 수리·보급에 필요한 트렁크 물품은 사용할 수 있지만, 옮기기는 차를 세운 장소(건물)에서만 할 수 있습니다.</p>' + itemListHTML(m.car.inv, 'car', false, '트렁크가 비어 있습니다.');
  const at = m.car.at;
  const goChoice = at?.b && B[at.b]?.city === st.player.loc.city && !onRoad() && at.b !== st.player.loc.b ? choicesHTML(arrange([act('moveTo', B[at.b].name + '(으)로 간다', { b:at.b, mode:'walk' })], { showAll:true }).primary) : '';
  return head + '<p class="u3-note is-bad" style="margin-bottom:10px">차량이 다른 곳에 있습니다. 이 목록은 마지막으로 넣어 둔 내용이며 지금은 꺼낼 수 없습니다.</p>' + itemListHTML(m.car.inv, 'car', false, '트렁크가 비어 있습니다.') + goChoice;
}
function storeHTML(base, interactive){
  if (!base) return '';
  const cap = safe(() => storageCap(base), 0);
  const head = '<div class="u3-store-head"><div><strong>' + esc(base.name) + ' 보관함</strong><br><small>' + num(weightOf(base.storage)) + (interactive ? ' / ' + num(cap) + ' kg' : ' kg · 원격 (읽기 전용)') + '</small></div>'
    + (interactive ? btn('집 관리', 'panel', 'home', 'is-small') : '') + '</div>';
  if (interactive) return head + filtersHTML() + itemListHTML(base.storage, 'base', true, '보관함이 비어 있습니다.');
  const goHome = B[base.id].city === st.player.loc.city && !onRoad() ? choicesHTML(arrange([act('moveTo', base.name + '(으)로 간다', { b:base.id, mode:preferredMode20() })], { showAll:true }).primary) : '';
  return '<section class="u3-section">' + head + '<p class="u3-note is-warn" style="margin-bottom:10px">다른 장소의 보관함입니다. 직접 가야 꺼내 쓸 수 있습니다.</p>'
    + itemListHTML(base.storage, 'remote', false, '비어 있습니다.') + goHome + '</section>';
}

/* ---------- 캐릭터 · 차량 ---------- */
function characterView(){
  const c = st.character || {};
  const job = jobInfo();
  const segs = [['body', '몸 상태'], ['vehicle', '이동수단'], ['job', '직업·기술'], ['people', '사람들']];
  const sub = view.sub.character;
  const body = sub === 'vehicle' ? vehicleHTML() : sub === 'job' ? jobHTML() : sub === 'people' ? peopleHTML() : bodyHTML();
  return pageHead('CHARACTER', c.name || '나의 상태', [job?.name, modeLabel(st.player.mode)].filter(Boolean).join(' · '))
    + messageHTML() + resultHTML() + segHTML('character', segs, sub) + body;
}
function bodyHTML(){
  const p = st.player, max = p.maxHp || 100;
  const stats = statButton('hp', '체력', p.hp, max, hpTone(p.hp, max), hpWord(p.hp, max), pct(p.hp, max))
    + NEEDS.map(([key, label]) => statButton(key, label, p[key], 100, needTone(p[key]), needWord(key, p[key]), pct(p[key]))).join('');
  const rows = [['부상', p.injury || '없음'], ['출혈', p.bleeding > 0 ? num(p.bleeding) : '없음'], ['통증', num(p.pain, 0)], ['추위 노출', num(p.cold, 0)],
    ['질병', num(p.illness, 0)], ['감염', p.infected ? 'N-17 확인됨' : p.exposure ? '노출 의심 · 경과 관찰 중' : '확인된 것 없음'],
    ['체감 온도', num(safe(() => effectiveTemp(), st.world.temp), 0) + '℃'], ['옷의 보온', '+' + num(safe(() => clothingWarmth20(false), 0)) + '℃'],
    ['사기', num(p.morale, 0)], st.world.started ? ['이곳 수면 안전도', safe(() => sleepSafety(), '?') + ' / 100'] : null];
  const actions = arrange([act('drink', '물을 마신다'), act('eat', '먹을 것을 먹는다'), act('rest', '잠시 쉰다', { hours:1 }, { cost:'1시간' }), act('sleep', '잠을 잔다', { hours:8 }, { cost:'8시간' }),
    ...['bandage', 'medkit', 'pain', 'disinf', 'antibiotic', 'ors'].filter(id => safe(() => nearby(id), 0) > 0).map(id => act('useItem', ITEMS[id].name + ' 사용', { item:id }))], { keepOrder:true, showAll:true });
  return '<div class="u3-card u3-pad">' + stats + '</div>'
    + '<section class="u3-section"><h2 class="u3-h2">세부 상태</h2><dl class="u3-kv">' + rows.filter(Boolean).map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl></section>'
    + '<section class="u3-section"><h2 class="u3-h2">회복 행동</h2>' + choicesHTML(actions.primary) + '</section>';
}
function carSVG(model){
  const body = model.fault ? '#a8625a' : model.state === 'driving' ? '#7fb08a' : '#7f9c84';
  return '<svg viewBox="0 0 400 150" role="img" aria-label="' + esc('차량 상태 그림: ' + model.label) + '"><path d="M38 108 L48 76 Q54 62 72 60 L130 56 L166 26 Q174 20 186 20 L262 20 Q276 20 286 30 L318 60 L350 66 Q366 70 368 86 L368 108 Z" fill="' + body + '" opacity=".9"/>'
    + '<path d="M176 30 L256 30 Q266 30 272 38 L294 60 L150 60 Z" fill="#1d2a2c"/>'
    + '<circle cx="110" cy="110" r="24" fill="#141a16" stroke="#b9c4b5" stroke-width="5"/><circle cx="300" cy="110" r="24" fill="#141a16" stroke="#b9c4b5" stroke-width="5"/>'
    + (model.fault ? '<text x="200" y="96" text-anchor="middle" fill="#fff" font-size="15" font-weight="700">점검 필요</text>' : '') + '</svg>';
}
function vehicleHTML(){
  const m = carModel(), bike = st.vehicles.bike, p = st.player;
  let html = '';
  if (!m.owned && !bike?.owned) return '<p class="u3-empty">이동수단: 도보. 자전거는 북령 자전거 상점에서 살 수 있습니다.</p>';
  if (m.owned){
    const car = m.car;
    const actions = [];
    const t = p.travel, l = p.localTravel;
    if (t && m.reachable && t.mode !== 'car') actions.push(act('takeCar', '차량에 다시 탄다'));
    if (l && m.reachable && l.mode === 'walk') actions.push(act('takeLocalCar', '세워 둔 차에 다시 탄다'));
    if (m.reachable && (car.broken || car.condition < 85)) actions.push(act('repairCar', '차량을 응급 수리한다', {}, { reqs:repairFactors(), sub:'성공 여부는 정비 기술·부품·도움에 따라 달라진다' }));
    if (t?.mode === 'car') actions.push(act('abandonCar', '차를 길가에 두고 걷는다'));
    if (l && l.mode === 'car') actions.push(act('walkLocal', '차를 세워 두고 걷는다'));
    if (carHere()){
      const kind = m.ev ? 'charge' : 'refuel';
      const plan = safe(() => vehicleServicePlan20(kind), { error:'보급 정보를 확인할 수 없습니다.' });
      actions.push(act('vehicleService', m.ev ? '차량을 충전한다' : '연료를 보충한다', { kind }, { cost:plan.error ? '' : [durText(plan.time), num(plan.amount) + ' ' + m.unit, won(plan.price)].join(' · ') }));
      if (nearby('gas') && !m.ev) actions.push(act('useItem', '예비 연료 5 L를 넣는다', { item:'gas' }));
    }
    if (!m.reachable && car.at?.b && B[car.at.b]?.city === p.loc.city && !onRoad()) actions.push(act('moveTo', B[car.at.b].name + '(으)로 간다', { b:car.at.b, mode:'walk' }));
    html += '<section class="u3-card u3-pad"><span class="u3-kicker">VEHICLE · ' + esc(m.kindLabel) + '</span><div class="u3-store-head" style="margin-top:4px"><h2 style="font-size:1.15rem">자동차</h2>'
      + chip(m.label, m.fault ? 'bad' : m.state === 'repaired' ? 'ok' : m.state === 'driving' ? 'warn' : 'ok') + '</div>'
      + '<div class="u3-vehicle-art">' + carSVG(m) + '</div><p class="u3-muted" style="text-align:center">' + esc(m.where) + (m.reachable ? ' · 지금 곁에 있음' : onRoad() ? '' : ' · 이곳에 없음') + '</p>'
      + '<div class="u3-tiles" style="margin-top:12px">' + tile(m.ev ? '주행 배터리' : '연료', num(m.energy) + ' ' + m.unit, '용량 ' + num(m.capacity, 0) + ' ' + m.unit, m.energy < m.capacity * .15 ? 'bad' : '')
      + tile('차체 상태', num(car.condition, 0) + '%', car.broken ? '고장' : car.condition < 85 ? '정비 권장' : '양호', car.broken || car.condition <= 15 ? 'bad' : car.condition < 85 ? 'warn' : 'ok')
      + (m.ev ? '' : tile('시동 배터리', num(car.battery, 0) + '%', '', car.battery <= 0 ? 'bad' : car.battery < 25 ? 'warn' : ''))
      + tile('트렁크', num(m.trunkKg) + ' / 150 kg', countOf(car.inv) + '개') + tile('주행 거리', num(car.odometer || 0, 0) + ' km', car.key ? '열쇠 있음' : '열쇠 없음') + '</div>'
      + '<h3 class="u3-h2" style="margin-top:16px">진단 <small>엔진 상태값 기준</small></h3><ul class="u3-diag">' + m.issues.map(([tone, text]) => '<li class="is-' + tone + '">' + esc(text) + '</li>').join('') + '</ul>'
      + (actions.length ? '<h3 class="u3-h2" style="margin-top:16px">할 수 있는 일</h3>' + choicesHTML(arrange(actions, { keepOrder:true, showAll:true }).primary) : '')
      + '</section>';
  }
  if (bike?.owned){
    html += '<section class="u3-card u3-pad u3-section"><span class="u3-kicker">BICYCLE</span><h2 style="font-size:1.1rem;margin-top:4px">자전거</h2><div class="u3-tiles" style="margin-top:10px">'
      + tile('위치', vehicleWhere(bike)) + tile('상태', num(bike.condition, 0) + '%', bike.condition <= 8 ? '운행 불가' : '', bike.condition <= 8 ? 'bad' : '')
      + (bike.pannier ? tile('짐가방', num(bike.pannier.capacity) + ' kg') : '') + tile('주행 거리', num(bike.odometer || 0, 0) + ' km') + '</div></section>';
  }
  return html;
}
function jobHTML(){
  const p = st.player, job = jobInfo(), c = st.character || {};
  const today = dayOf();
  const traits = (c.traits || []).map(id => CREATOR.traits[id]).filter(Boolean);
  const work = job ? [['직업', job.name], ['근무지', B[job.place]?.name || '—'], ['근무 시간', pad2(job.hours[0]) + ':00–' + pad2(job.hours[1]) + ':00'], ['일당', job.pay ? won(job.pay) : '없음'],
    ['오늘', st.world.started ? '비상 상황으로 일정 중단' : st.work.paid[today] != null ? '정산 완료 · ' + won(st.work.paid[today]) : st.work.minutes[today] ? durText(st.work.minutes[today]) + ' 근무' : '아직 시작하지 않음']] : [];
  return '<section class="u3-card u3-pad"><dl class="u3-kv">' + work.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl></section>'
    + '<section class="u3-section"><h2 class="u3-h2">기술</h2><div class="u3-tiles">' + Object.entries(SKILLS).map(([id, label]) => tile(label, num(p.skill[id]))).join('') + '</div></section>'
    + '<section class="u3-section"><h2 class="u3-h2">특성</h2>' + (traits.length ? '<ul class="u3-list">' + traits.map(t => '<li class="u3-row"><div><strong>' + esc(t.name) + '</strong><small>' + esc(t.desc) + '</small></div>' + chip(t.cost < 0 ? '약점' : '강점', t.cost < 0 ? 'bad' : 'ok') + '</li>').join('') + '</ul>' : '<p class="u3-empty">선택한 특성이 없습니다.</p>') + '</section>'
    + '<section class="u3-section"><h2 class="u3-h2">돈</h2><div class="u3-tiles">' + tile('현금', won(p.cash)) + tile('통장', won(p.bank)) + (st.life?.arrears ? tile('미납', won(st.life.arrears), '', 'bad') : '') + '</div></section>';
}
function peopleHTML(){
  const present = safe(() => npcVisibleHere(), []);
  const known = Object.values(st.npcs).filter(npc => !present.includes(npc) && (npc.known || npc.met));
  const row = (npc, here) => {
    const intel = st.intel.npcs[npc.id];
    return '<li class="u3-row"><div><strong>' + esc(npcLabel(npc.id)) + '</strong><small>' + esc((NPC_DEF[npc.id]?.role || '') + ' · 신뢰 ' + num(npc.trust, 0)
      + (here ? ' · 이곳에 있음' : intel?.b ? ' · 마지막 확인 ' + (B[intel.b]?.name || '') : ' · 위치 미확인')) + '</small></div>' + btn(here ? '대화' : '연락', 'person', npc.id, 'is-small') + '</li>';
  };
  return '<section><h2 class="u3-h2">이곳에 있는 사람</h2>' + (present.length ? '<ul class="u3-list">' + present.map(n => row(n, true)).join('') + '</ul>' : '<p class="u3-empty">지금은 아무도 없습니다.</p>') + '</section>'
    + '<section class="u3-section"><h2 class="u3-h2">연락처</h2>' + (known.length ? '<ul class="u3-list">' + known.map(n => row(n, false)).join('') + '</ul>' : '<p class="u3-empty">등록된 연락처가 없습니다.</p>') + '</section>';
}

/* ---------- 거주지 · 전기 · 수도 ---------- */
function backButtonHTML(){
  const label = (TABS.find(([id]) => id === view.tab) || TABS[0])[1];
  return '<div class="u3-btns" style="margin-bottom:12px">' + btn('← ' + label + ' 화면으로', 'close-panel', null, 'is-small is-quiet') + '</div>';
}
function installedList(base){
  const list = [];
  if (base.batteryCap) list.push('배터리 ' + num(base.batteryCap, 0) + ' Wh');
  if (base.solarW) list.push('태양광 ' + num(base.solarW, 0) + ' W');
  if (base.gen?.installed) list.push('발전기 ' + num(base.gen.rated, 0) + ' W');
  if (base.rain) list.push('빗물 집수 ' + num(base.rawCap, 0) + ' L');
  if (base.purifier) list.push('정수기');
  if (base.stove?.installed) list.push('화목난로');
  for (const [k, on] of Object.entries(base.installed || {})) if (on) list.push(INSTALLS[k]?.label || k);
  return list;
}
function homeStatusChips(base){
  const rooms = Object.values(st.buildings[base.id].rooms);
  const cleaned = rooms.filter(r => r.cleaned).length;
  const usable = rooms.filter(r => !(r.hazard && r.hazardKnown) && !(r.infected > 0 && r.investigated)).length;
  const f = powerFlow(base), w = waterFlow(base);
  const people = 1 + safe(() => companionsAt(base.id).length, 0);
  return [[cleaned === rooms.length ? 'ok' : 'warn', '정리 ' + cleaned + '/' + rooms.length], [base.designated || base.id === 'HOME' ? 'ok' : 'warn', base.designated ? '거점 지정' : base.id === 'HOME' ? '자택' : '미지정'],
    ['', '사용 가능한 방 ' + usable + '/' + rooms.length], ['', '설치 설비 ' + installedList(base).length], [f.grid ? 'ok' : 'bad', f.grid ? '전기 정상' : '정전'],
    [w.mains ? 'water' : 'bad', w.mains ? '수도 정상' : w.tapBuilding ? '단수' : '수도 없음'], ['', '거주 ' + people + '명'], ['', '방어 ' + safe(() => baseDefense(base), 0) + '/100']];
}
function facilityState(fid, base){
  const f = st.buildings[base.id].fac[fid] || {}, F = FAC[fid] || {}, power = buildingPower(base.id), city = st.cities[B[base.id].city] || {};
  switch (F.kind){
    case 'door': return f.closed ? ['ok', '잠김'] : ['', '열림'];
    case 'tv': return power.grid || power.gen ? ['ok', '시청 가능'] : ['off', '전원 없음'];
    case 'tap': return waterFlow(base).mains ? ['ok', '물 나옴'] : ['bad', '단수'];
    case 'heat': return base.heatOn ? (city.gas > 40 && power.grid ? ['ok', '가동 중'] : ['bad', '켜짐 · 가스/전기 끊김']) : ['off', '꺼짐'];
    case 'gen': return f.on ? ['ok', '가동 · 연료 ' + num(f.fuel) + ' L'] : ['off', '정지 · 연료 ' + num(f.fuel || 0) + ' L'];
    default: return ['', '사용 가능'];
  }
}
function roomCardHTML(room, base){
  const bs = st.buildings[base.id];
  const flow = powerFlow(base);
  const devices = deviceRows(base, flow).filter(d => d.installed && d.room === room.name);
  const state = [room.cleaned ? ['ok', '정리됨'] : ['warn', '정리 필요'], room.secured ? ['ok', '확보'] : null, room.hazard && room.hazardKnown ? ['bad', '위험 요소'] : null,
    room.infected > 0 && room.investigated ? ['bad', '감염자 흔적'] : null].filter(Boolean);
  const facs = room.facs.map(fid => { const [tone, text] = facilityState(fid, base); return '<li><span>' + esc(FAC[fid]?.name || fid) + '</span><b class="is-' + tone + '">' + esc(text) + '</b></li>'; });
  const devs = devices.map(d => '<li><span>' + esc(d.name) + ' · ' + d.w + ' W</span><b class="is-' + (d.supplied ? 'ok' : d.on ? 'bad' : 'off') + '">' + (d.supplied ? '작동' : d.on ? '전원 부족' : '꺼짐') + '</b></li>');
  const storage = room.objects.map(oid => bs.objects[oid]?.name).filter(Boolean);
  return '<article class="u3-room"><h3>' + esc(room.name) + '<small>' + esc(room.floor) + '</small></h3><div class="u3-chips">' + state.map(([tone, text]) => chip(text, tone)).join('') + '</div>'
    + (facs.length || devs.length ? '<ul>' + facs.join('') + devs.join('') + '</ul>' : '<p class="u3-dim" style="font-size:.8rem">설비 없음</p>')
    + (storage.length ? '<p class="u3-dim" style="font-size:.78rem">수납: ' + esc(storage.join(', ')) + '</p>' : '') + '</article>';
}
function homeView(){
  const base = baseHere();
  const back = backButtonHTML();
  if (!base) return back + remoteHomeHTML();
  const segs = [['rooms', '방과 설비'], ['power', '전기·수도'], ['build', '설치·관리']];
  const sub = view.sub.home;
  const body = sub === 'power' ? powerHTML(base) : sub === 'build' ? buildHTML(base) : '<div class="u3-rooms">' + Object.values(st.buildings[base.id].rooms).map(r => roomCardHTML(r, base)).join('') + '</div>'
    + '<section class="u3-section"><h2 class="u3-h2">자원</h2><div class="u3-tiles">' + tile('실내 온도', num(base.temp, 0) + '℃', base.heatSource || '')
    + tile('식수', num(base.water) + ' / ' + num(base.cleanCap, 0) + ' L', '', base.water < 2 ? 'warn' : '') + tile('원수', num(base.raw || 0) + ' / ' + num(base.rawCap || 0) + ' L')
    + tile('저장 전력', base.batteryCap ? num(base.battery, 0) + ' / ' + num(base.batteryCap, 0) + ' Wh' : '미설치', '', '') + tile('장작', num(base.stove?.wood || 0) + ' kg')
    + tile('청결', num(base.cleanliness, 0)) + tile('편안함', num(base.comfort, 0)) + '</div></section>';
  return back + pageHead('거주지 · ' + (st.world.started && base.designated ? '거점' : '집'), base.name, B[base.id].desc || '')
    + '<div class="u3-chips" style="margin-bottom:14px">' + homeStatusChips(base).map(([tone, text]) => chip(text, tone)).join('') + '</div>'
    + messageHTML() + resultHTML() + segHTML('home', segs, sub) + body;
}
function remoteHomeHTML(){
  const home = st.bases.HOME;
  const others = Object.values(st.bases).filter(b => b.designated && b.id !== 'HOME');
  const card = base => '<section class="u3-card u3-pad u3-section"><h2 class="u3-h2">' + esc(base.name) + ' <small>원격 · 조작 불가</small></h2>'
    + '<p class="u3-muted">설치한 설비: ' + esc(installedList(base).join(', ') || '없음') + '</p>'
    + '<p class="u3-dim" style="font-size:.82rem;margin-top:6px">전력·식수 잔량은 현장에서 직접 확인해야 합니다. 보관함 목록은 인벤토리의 원격 보관에서 볼 수 있습니다.</p>'
    + (B[base.id].city === st.player.loc.city && !onRoad() ? choicesHTML(arrange([act('moveTo', base.name + '(으)로 간다', { b:base.id, mode:preferredMode20() })], { showAll:true }).primary) : '') + '</section>';
  return pageHead('거주지 · 원격', '지금은 거주지에 있지 않습니다', '설비 조작·보관함 사용·전기와 수도 확인은 그 장소에 있을 때만 할 수 있습니다.')
    + messageHTML() + resultHTML() + (home ? card(home) : '') + others.map(card).join('');
}
function buildHTML(base){
  const ops = Object.keys(BASE_OPS).map(k => act('baseRes', BASE_OPS[k], { k }));
  const installs = Object.entries(INSTALLS).map(([k, s]) => act('install', s.label, { k }, { reqs:s.req.map(([id, n]) => ({ text:(ITEMS[id]?.name || id) + ' ×' + n + ' (보유 ' + safe(() => nearby(id), 0) + ')', state:safe(() => nearby(id), 0) >= n ? 'met' : 'missing' })) }));
  const ups = Object.entries(UPGRADES).map(([k, u]) => act('upgrade', u.label, { k }, { reqs:u.item ? [{ text:(ITEMS[u.item]?.name || u.item) + ' ×' + u.n, state:safe(() => nearby(u.item), 0) >= u.n ? 'met' : 'missing' }] : [] }));
  const a = arrange(ops), b = arrange(installs), c = arrange(ups);
  return '<section><h2 class="u3-h2">자원 관리</h2>' + choicesHTML(a.primary) + moreHTML(a.rest, '다른 자원 관리') + '</section>'
    + '<section class="u3-section"><h2 class="u3-h2">설비 설치 <small>재료는 소지품·보관함·곁의 차량에서 씀</small></h2>' + choicesHTML(b.primary) + moreHTML(b.rest, '다른 설비') + '</section>'
    + '<section class="u3-section"><h2 class="u3-h2">거점 개선</h2>' + choicesHTML(c.primary) + moreHTML(c.rest, '다른 개선') + '</section>';
}
function svgNode(x, y, w, h, title, sub, cls, subCls = ''){
  const t = Math.round(h * .44), u = Math.round(h * .78);
  return '<g class="node ' + cls + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"/><text x="' + (x + 12) + '" y="' + (y + t) + '">' + esc(title) + '</text>'
    + '<text class="sub ' + subCls + '" x="' + (x + 12) + '" y="' + (y + u) + '">' + esc(sub) + '</text></g>';
}
function powerNodes(base, f){
  const sources = [
    { key:'grid', title:'도시 전력망', sub:f.grid ? '수전 정상' : '정전 · 공급 중단', live:f.grid && f.loadW > 0, flowW:f.gridW, kind:'grid' },
    { key:'solar', title:'태양광', sub:base.solarW ? num(f.solarW, 0) + ' W 생산' + (base.solarSnow ? ' · 눈 덮임' : '') : '미설치', live:!f.grid && f.solarUseW > 0, flowW:f.solarUseW, kind:'solar', charge:f.grid ? 0 : 0 },
    { key:'gen', title:'발전기', sub:base.gen?.installed ? (f.genOn ? num(f.genW, 0) + ' W · 연료 ' + num(base.gen.fuel) + ' L' : '정지 · 연료 ' + num(base.gen.fuel) + ' L') : '미설치', live:!f.grid && f.genUseW > 0, flowW:f.genUseW, kind:'gen' },
    { key:'battery', title:'배터리', sub:f.cap ? num(f.stored, 0) + ' / ' + num(f.cap, 0) + ' Wh' : '미설치', live:f.dischargeW > 0, flowW:f.dischargeW, kind:'battery', charge:f.chargeW }
  ];
  return sources;
}
function powerSVG(base, f, devices, narrow){
  const sources = powerNodes(base, f);
  const shown = devices.filter(d => d.installed).slice(0, 6);
  const panelSub = f.loadW === 0 ? '켜진 기기 없음' : f.panelLive ? sourceLabel(f.supplying) + ' ' + num(f.loadW, 0) + ' W' : '공급 없음 · 정지';
  const panelCls = f.panelLive ? (f.supplying === 'battery' ? 'is-battery-live' : 'is-live') : 'is-down';
  const wire = (d, kind, live, charge = false) => '<path class="wire is-' + kind + (live ? ' is-live' : charge ? ' is-charge' : '') + '" d="' + d + '"/>';
  const label = (x, y, text, kind, anchor = 'middle') => '<text class="flow-label is-' + kind + '" x="' + x + '" y="' + y + '" text-anchor="' + anchor + '">' + esc(text) + '</text>';
  let out = '';
  if (!narrow){
    const W = 760, H = 64 + Math.max(4, shown.length) * 58;
    const sy = i => 14 + i * ((H - 78) / 3), py = H / 2 - 40;
    sources.forEach((s, i) => {
      const y = sy(i) + 31, d = 'M214 ' + y + ' C258 ' + y + ' 256 ' + (py + 40) + ' 300 ' + (py + 40);
      out += wire(d, s.kind, s.live, s.key === 'battery' && s.charge > 0);
      if (s.live) out += label(258, y - 8, num(s.flowW, 0) + ' W', s.kind);
      else if (s.key === 'battery' && s.charge > 0) out += label(258, y - 8, '충전 +' + num(s.charge, 0) + ' W', 'battery');
      out += svgNode(14, sy(i), 200, 62, s.title, s.sub, s.live ? (s.key === 'battery' ? 'is-battery-live' : 'is-live') : 'is-down', s.key === 'grid' && !f.grid ? 'is-bad' : '');
    });
    out += svgNode(300, py, 160, 80, '분전함', panelSub, panelCls, f.unmetW ? 'is-bad' : '');
    shown.forEach((d, i) => {
      const y = 14 + i * 58 + 22, from = py + 40;
      out += wire('M460 ' + from + ' C500 ' + from + ' 500 ' + y + ' 540 ' + y, f.supplying === 'none' ? 'grid' : f.supplying, d.supplied);
      out += svgNode(540, 14 + i * 58, 206, 46, d.name, d.on ? (d.supplied ? '작동 · ' + d.w + ' W' : '전원 부족') : '꺼짐 · ' + d.w + ' W', d.supplied ? 'is-live' : 'is-down', d.on && !d.supplied ? 'is-bad' : '');
    });
    if (!shown.length) out += '<text class="flow-label" x="560" y="' + (py + 44) + '">설치된 기기 없음</text>';
    return '<svg class="u3-flow-wide" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">' + out + '</svg>';
  }
  const W = 360, rows = Math.ceil(Math.max(1, shown.length) / 2), H = 290 + rows * 64;
  const pos = [[10, 10], [186, 10], [10, 84], [186, 84]];
  const px = 105, py = 178;
  sources.forEach((s, i) => {
    const [x, y] = pos[i], cx = x + 82, cy = y + 60;
    out += wire('M' + cx + ' ' + cy + ' C' + cx + ' ' + (py - 10) + ' ' + (px + 75) + ' ' + (py - 30) + ' ' + (px + 75) + ' ' + py, s.kind, s.live, s.key === 'battery' && s.charge > 0);
  });
  sources.forEach((s, i) => { const [x, y] = pos[i]; out += svgNode(x, y, 164, 60, s.title, s.sub, s.live ? (s.key === 'battery' ? 'is-battery-live' : 'is-live') : 'is-down', s.key === 'grid' && !f.grid ? 'is-bad' : ''); });
  const liveSource = sources.find(s => s.live);
  if (liveSource) out += label(px + 75, py - 8, sourceLabel(f.supplying) + ' ' + num(liveSource.key === 'grid' ? f.gridW : f.supplying === 'battery' ? f.dischargeW : liveSource.flowW, 0) + ' W', liveSource.kind);
  else if (f.chargeW > 0) out += label(px + 75, py - 8, '배터리 충전 +' + num(f.chargeW, 0) + ' W', 'battery');
  out += svgNode(px, py, 150, 62, '분전함', panelSub, panelCls, f.unmetW ? 'is-bad' : '');
  shown.forEach((d, i) => {
    const x = i % 2 ? 186 : 10, y = 284 + Math.floor(i / 2) * 64;
    out += wire('M' + (px + 75) + ' ' + (py + 62) + ' C' + (px + 75) + ' ' + (y - 20) + ' ' + (x + 82) + ' ' + (y - 24) + ' ' + (x + 82) + ' ' + y, f.supplying === 'none' ? 'grid' : f.supplying, d.supplied);
  });
  shown.forEach((d, i) => {
    const x = i % 2 ? 186 : 10, y = 284 + Math.floor(i / 2) * 64;
    out += svgNode(x, y, 164, 52, d.name, d.on ? (d.supplied ? '작동 · ' + d.w + ' W' : '전원 부족') : '꺼짐 · ' + d.w + ' W', d.supplied ? 'is-live' : 'is-down', d.on && !d.supplied ? 'is-bad' : '');
  });
  return '<svg class="u3-flow-narrow" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">' + out + '</svg>';
}
function powerSummaryText(f){
  if (f.grid) return '도시 전력이 집의 기기 ' + num(f.loadW, 0) + ' W를 모두 공급하고 있습니다.' + (f.chargeW ? ' 배터리는 +' + num(f.chargeW, 0) + ' W로 충전 중입니다.' : '');
  if (f.loadW === 0) return '정전 상태입니다. 켜진 기기가 없어 소비 전력은 0 W입니다.' + (f.chargeW ? ' 자체 발전 +' + num(f.chargeW, 0) + ' W가 배터리를 충전 중입니다.' : '');
  if (f.unmetW > 0) return '정전 상태이며 공급원이 부족합니다. 부족한 ' + num(f.unmetW, 0) + ' W는 공급되지 않아 다음 시간 갱신 때 우선순위가 낮은 기기부터 자동으로 꺼집니다.';
  const parts = [];
  if (f.solarUseW) parts.push('태양광 ' + num(f.solarUseW, 0) + ' W');
  if (f.genUseW) parts.push('발전기 ' + num(f.genUseW, 0) + ' W');
  if (f.dischargeW) parts.push('배터리 방전 ' + num(f.dischargeW, 0) + ' W');
  return '정전 상태입니다. 현재 공급: ' + parts.join(' + ') + '.' + (f.hoursLeft != null ? ' 이 속도라면 배터리는 약 ' + durText(Math.max(1, f.hoursLeft * 60)) + ' 버팁니다.' : '');
}
function powerHTML(base){
  const f = powerFlow(base);
  const devices = deviceRows(base, f);
  const tone = f.grid ? 'ok' : f.supplying === 'battery' ? 'warn' : f.panelLive ? 'warn' : 'bad';
  const deviceList = devices.map(d => {
    const shed = !d.on && d.installed ? lastShed(base, d.key) : null;
    const status = !d.installed ? '미설치' : d.on ? (d.supplied ? '작동 중' : '전원 부족') : '꺼짐' + (shed ? ' · ' + shed + ' 전력 부족으로 자동 차단' : '');
    return '<div class="u3-device' + (d.on ? ' is-on' : '') + '"><div><strong>' + esc(d.name) + '</strong><small>' + esc((d.room ? d.room + ' · ' : '') + status + ' · 차단 우선순위 ' + d.priority) + '</small></div>'
      + '<span class="u3-mono">' + (d.on ? d.w : 0) + ' W</span>'
      + (d.installed ? '<button type="button" class="u3-btn is-small" data-choice="device" data-args="' + enc({ k:d.key }) + '"' + (reasonFor({ id:'device', args:{ k:d.key } }) ? ' aria-disabled="true" title="' + esc(reasonFor({ id:'device', args:{ k:d.key } })) + '"' : '') + ' aria-label="' + esc(d.name + (d.on ? ' 끄기' : ' 켜기')) + '">' + (d.on ? '끄기' : '켜기') + '</button>' : chip('설치 필요')) + '</div>';
  }).join('');
  const controlList = [];
  if (base.gen?.installed) controlList.push(act('baseRes', base.gen.on ? '발전기를 끈다' : '발전기를 켠다', { k:'genToggle' }, { sub:'연료 ' + num(base.gen.fuel) + ' L · 시간당 0.34 L · 가동 중 소음' }), act('baseRes', '발전기에 연료 5 L를 넣는다', { k:'genFuel' }));
  if (base.solarW) controlList.push(act('baseRes', '태양광 패널의 눈을 치운다', { k:'clearSolar' }, { sub:base.solarSnow ? '눈에 덮여 발전량이 12%로 줄었다' : '' }));
  controlList.push(act('chargePhone', '휴대전화를 충전한다', {}, { sub:'휴대전화 ' + num(st.player.phone, 0) + '%' }));
  const controls = arrange(controlList, { keepOrder:true, showAll:true });
  const noGen = !base.gen?.installed && !base.solarW && !base.batteryCap ? '<p class="u3-note" style="margin-bottom:8px">발전기·태양광·배터리가 아직 없습니다. 정전되면 이 집의 기기는 모두 멈춥니다. 설비는 [설치·관리]에서 설치할 수 있습니다.</p>' : '';
  const w = waterFlow(base);
  const wnode = (title, sub, live) => '<div class="u3-wnode' + (live ? ' is-live' : '') + '"><strong>' + esc(title) + '</strong><small>' + esc(sub) + '</small></div>';
  const wire = live => '<span class="u3-wwire' + (live ? ' is-live' : '') + '" aria-hidden="true"></span>';
  const waterActions = arrange(['tap', 'pour', 'purify', 'boil', 'unload', 'filter'].map(k => act('baseRes', BASE_OPS[k], { k })), { showAll:false });
  return '<section class="u3-flow-card"><div class="u3-flow-status">' + chip(f.grid ? '도시 전력 공급' : f.supplying === 'none' ? '정전' : '정전 · ' + sourceLabel(f.supplying), tone)
    + '<strong>' + esc(base.name) + ' 전력</strong></div><p class="u3-muted" style="margin-bottom:10px" role="status">' + esc(powerSummaryText(f)) + '</p>'
    + '<div class="u3-flow">' + powerSVG(base, f, devices, false) + powerSVG(base, f, devices, true) + '</div>'
    + '<div class="u3-legend"><span><i style="--c:var(--grid)"></i>도시 전력</span><span><i style="--c:var(--solar)"></i>태양광</span><span><i style="--c:var(--gen)"></i>발전기</span><span><i style="--c:var(--battery)"></i>배터리 방전</span><span><i style="--c:#39443d"></i>공급 없음(점선)</span></div>'
    + '<div class="u3-tiles" style="margin-top:12px">' + tile('현재 발전량', num(f.generationW, 0) + ' W', '태양광 ' + num(f.solarW, 0) + ' + 발전기 ' + num(f.genW, 0) + ' (도시 전력 제외)')
    + tile('현재 소비량', num(f.loadW, 0) + ' W', '켜진 기기 합계') + tile('배터리 잔량', f.cap ? num(f.stored, 0) + ' Wh' : '미설치', f.cap ? '용량 ' + num(f.cap, 0) + ' Wh' : '', f.cap && f.stored <= 0 ? 'bad' : '')
    + tile(f.dischargeW ? '배터리 방전' : '배터리 충전', f.dischargeW ? num(f.dischargeW, 0) + ' W' : f.chargeW ? '+' + num(f.chargeW, 0) + ' W' : '0 W', f.hoursLeft != null ? '약 ' + durText(Math.max(1, f.hoursLeft * 60)) + ' 지속' : '', f.dischargeW ? 'battery' : '')
    + '</div></section>'
    + '<section class="u3-section"><h2 class="u3-h2">전기를 쓰는 기기 <small>켜고 끄는 데 1분</small></h2><div class="u3-devices">' + deviceList + '</div></section>'
    + '<section class="u3-section"><h2 class="u3-h2">발전·충전</h2>' + noGen + choicesHTML(controls.primary) + '</section>'
    + '<section class="u3-section u3-flow-card"><div class="u3-flow-status">' + chip(w.mains ? '상수도 공급' : w.tapBuilding ? '단수' : '상수도 없음', w.mains ? 'water' : 'bad') + '<strong>수도와 식수</strong></div>'
    + '<div class="u3-wrow">' + wnode('도시 상수도', w.tapBuilding ? '공급률 ' + w.cityWater + '%' : '연결 없음', w.mains) + wire(w.mains) + wnode('수도꼭지', w.mains ? '물 나옴 · 받기 25분/5 L' : '물 안 나옴', w.mains) + wire(w.mains) + wnode('식수 탱크', num(w.water) + ' / ' + num(w.cleanCap, 0) + ' L', w.water > 0) + '</div>'
    + '<div class="u3-wrow">' + wnode('빗물 집수', w.rain ? (w.rainLive ? '집수 중' : w.raining ? '탱크 가득' : '비 대기') : '미설치', w.rainLive) + wire(w.rainLive) + wnode('원수 탱크', num(w.raw) + ' / ' + num(w.rawCap, 0) + ' L', w.raw > 0)
    + wire(false) + wnode('정수기', w.purifier ? '필터 ' + num(w.filterLife, 0) + ' L 남음 · 수동' : '미설치', false) + wire(false) + wnode('식수 탱크', num(w.water) + ' L', w.water > 0) + '</div>'
    + '<p class="u3-dim" style="font-size:.78rem;margin-top:8px">물빛 선은 지금 실제로 물이 들어오는 연결입니다. 정수·끓이기는 아래 행동으로 직접 해야 합니다.</p>'
    + choicesHTML(waterActions.primary) + moreHTML(waterActions.rest, '다른 물 관리') + '</section>';
}

/* ---------- 지도 ---------- */
function mapKnown(id){
  return id === st.player.loc.b || !!st.intel.buildings[id]?.known || !!st.buildings[id]?.visited || jobInfo()?.place === id
    || (safe(() => storyJournal(), []) || []).some(entry => entry.destination === id);
}
function placeChips(id){
  const out = [];
  if (id === st.player.loc.b) out.push(['warn', '현재 위치']);
  if (jobInfo()?.place === id) out.push(['', '직장']);
  if (id === 'HOME' || st.bases[id]?.designated) out.push(['ok', id === 'HOME' ? '자택' : '거점']);
  if (B[id].store) out.push(['', '상점']);
  if (st.vehicles.car.owned && st.vehicles.car.at?.b === id) out.push(['', '내 차량']);
  if (st.vehicles.bike?.owned && st.vehicles.bike.at?.b === id) out.push(['', '자전거']);
  const danger = knownDanger(id);
  if (danger) out.push([danger.value >= 35 ? 'bad' : danger.value >= 15 ? 'warn' : 'ok', '위험 ' + dangerWord(danger.value) + ' · ' + danger.age]);
  if ((safe(() => storyJournal(), []) || []).some(entry => entry.destination === id)) out.push(['warn', '이야기 단서']);
  return out;
}
function mapView(){
  const current = st.player.loc.city;
  const city = view.city || current;
  const dest = view.destination;
  const places = Object.keys(B).filter(id => B[id].city === city && mapKnown(id));
  const pts = places.filter(id => Array.isArray(B[id].xy));
  const xs = pts.map(id => B[id].xy[0]), ys = pts.map(id => B[id].xy[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pos = id => ({ x:maxX === minX ? 50 : 10 + (B[id].xy[0] - minX) / (maxX - minX) * 80, y:maxY === minY ? 50 : 12 + (B[id].xy[1] - minY) / (maxY - minY) * 76 });
  const hubs = new Set(['HOME', 'OFFICE', 'MART', 'HOSP', 'STATION', st.player.loc.b, dest, jobInfo()?.place]);
  const here = st.player.loc.b;
  const line = dest && B[dest]?.city === city && pts.includes(here) && pts.includes(dest)
    ? '<svg class="u3-map-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="' + pos(here).x + '" y1="' + pos(here).y + '" x2="' + pos(dest).x + '" y2="' + pos(dest).y + '" stroke="#8ac8ce" stroke-width=".6" stroke-dasharray="2 1.5"/></svg>' : '';
  const pins = pts.map(id => { const { x, y } = pos(id); return '<button type="button" class="u3-pin" data-destination="' + esc(id) + '" style="--x:' + x + '%;--y:' + y + '%"' + (id === here ? ' data-current="true"' : '')
    + ' aria-pressed="' + (dest === id) + '" aria-label="' + esc(B[id].name + (id === here ? ' (현재 위치)' : '')) + '"><i></i>' + (hubs.has(id) ? '<span>' + esc(B[id].name.replace(/ · .*/, '').slice(0, 9)) + '</span>' : '') + '</button>'; }).join('');
  const options = Object.keys(CITIES).filter(id => id === city || id === current || !!st.intel.cities[id]);
  const selected = dest && B[dest]?.city === city ? selectedPlaceHTML(dest) : '';
  const roads = Object.entries(ROUTES).filter(([id, road]) => safe(() => routeKnown(id), false) && (road.a === current || road.b === current));
  return pageHead('MAP', '지도와 이동', '현재 위치 · ' + hereName()) + messageHTML()
    + '<div class="u3-filters"><label class="u3-search">권역<select id="u3-map-city" class="u3-input">' + options.map(id => '<option value="' + esc(id) + '"' + (id === city ? ' selected' : '') + '>' + esc(cityName(id)) + (id === current ? ' (현재)' : '') + '</option>').join('') + '</select></label></div>'
    + (pts.length ? '<div class="u3-map" role="group" aria-label="' + esc(cityName(city) + '의 확인된 장소') + '">' + line + pins + '</div>' : '<p class="u3-empty">이 권역에서 확인한 장소가 없습니다.</p>')
    + selected
    + '<section class="u3-section"><h2 class="u3-h2">' + esc(cityName(city)) + '의 확인된 장소 <small>' + places.length + '곳</small></h2><div class="u3-places">'
    + places.map(id => '<button type="button" class="u3-place" data-destination="' + esc(id) + '" aria-pressed="' + (dest === id) + '"><strong>' + esc(B[id].name) + '</strong><small>'
      + esc(city === current && id !== here ? '약 ' + num(safe(() => distKm(here, id), 0)) + ' km' : id === here ? '현재 위치' : '다른 권역') + '</small><span class="u3-chips">' + placeChips(id).filter(c => c[1] !== '현재 위치').slice(0, 3).map(([t, x]) => chip(x, t)).join('') + '</span></button>').join('')
    + '</div></section>'
    + '<section class="u3-section"><h2 class="u3-h2">권역을 잇는 도로 <small>' + esc(cityName(current)) + '에서 출발</small></h2>'
    + (roads.length ? '<ul class="u3-list">' + roads.map(([rid, road]) => {
      const other = road.a === current ? road.b : road.a;
      const intel = safe(() => routeIntel(rid), null);
      return '<li class="u3-row"><div><strong>' + esc(road.name) + ' → ' + esc(cityName(other)) + '</strong><small>' + esc(road.km + ' km · ' + (road.car ? '차량 가능' : '도보·자전거 전용') + ' · ' + (intel ? intel.label + ' (' + plural([intel.source, intel.age, intel.stale ? '오래된 정보' : '']) + ')' : '미확인')) + '</small></div>'
        + btn('출발 계획', 'plan-route', rid, 'is-small') + '</li>';
    }).join('') + '</ul>' : '<p class="u3-empty">알려진 도로가 없습니다.</p>') + '</section>';
}
function selectedPlaceHTML(id){
  const here = st.player.loc.b, place = B[id];
  const same = place.city === st.player.loc.city;
  const leads = (safe(() => storyJournal(), []) || []).filter(entry => entry.destination === id).map(entry => entry.title);
  let actions = '';
  if (id === here) actions = '<p class="u3-note">지금 이곳에 있습니다.</p>';
  else if (!same) actions = '<p class="u3-note is-warn">다른 권역입니다. 아래 도로 목록에서 그 권역으로 가는 도로를 고르세요.</p>';
  else if (onRoad()) actions = '<p class="u3-note is-warn">도로 위에서는 새 목적지로 출발할 수 없습니다.</p>';
  else actions = '<h3 class="u3-h2" style="margin-top:12px">이동 방법</h3>' + choicesHTML(arrange(moveChoices(id), { keepOrder:true, showAll:true }).primary);
  return '<section class="u3-card u3-pad u3-section" id="u3-map-plan"><span class="u3-kicker">선택한 장소</span><h2 style="font-size:1.15rem;margin:4px 0 6px">' + esc(place.name) + '</h2>'
    + '<p class="u3-muted">' + esc(place.desc || '') + '</p><div class="u3-chips" style="margin-top:8px">' + placeChips(id).map(([t, x]) => chip(x, t)).join('')
    + (same && id !== here ? chip('약 ' + num(safe(() => distKm(here, id), 0)) + ' km') : '') + '</div>'
    + (leads.length ? '<p class="u3-warn" style="margin-top:8px">이야기 단서: ' + esc(leads.join(', ')) + '</p>' : '') + actions + '</section>';
}

/* ---------- 기록 · 통신 ---------- */
function channelRows(){
  const s = safe(() => signals(), {}), p = st.player, city = st.cities[s.city] || {};
  const base = st.bases[p.loc.b];
  return [
    ['인터넷', s.web, p.phone <= 3 ? '휴대전화 배터리 부족' : (city.internet || 0) <= 35 ? '지역 인터넷 불통' : '연결 가능'],
    ['TV', s.tv, !B[p.loc.b]?.tv || onRoad() ? '이곳에 TV 없음' : s.tv ? '수신 가능' : '전원 없음'],
    ['통화', s.phone, p.phone <= 2 ? '배터리 부족' : (city.mobile || 0) <= 25 ? '이동통신 불통' : '연결 가능'],
    ['재난문자', s.sms, p.phone <= 0 ? '배터리 없음' : (city.mobile || 0) <= 20 ? '수신 불가' : '수신 가능'],
    ['라디오', s.radio, !safe(() => hasRadio(), false) ? '라디오 없음' : s.radio ? '수신 가능' : '라디오 배터리 없음'],
    ['위성', s.sat, !base?.installed?.satellite ? '단말 미설치' : !base.devices?.satellite ? '단말 꺼짐' : s.sat ? '연결 가능' : '전원 없음 또는 통제']
  ];
}
function newsHTML(){
  const articles = (safe(() => world2News(), []) || []).slice(0, 40);
  const checks = arrange([act('commCheck', '인터넷 뉴스를 확인한다', { ch:'web' }), act('commCheck', 'TV 방송을 본다', { ch:'tv' }), act('commCheck', '라디오 주파수를 찾는다', { ch:'radio' }),
    act('commCheck', '위성 인터넷에서 소식을 찾는다', { ch:'sat' }), act('chargePhone', '휴대전화를 충전한다')], { keepOrder:true, showAll:false });
  const rel = r => r >= 80 ? '신뢰도 높음' : r >= 55 ? '신뢰도 보통' : '신뢰도 낮음';
  return '<p class="u3-muted" style="margin-bottom:10px">휴대전화 배터리 ' + num(st.player.phone, 0) + '% · 기사는 해당 매체가 연결될 때만 새로 받을 수 있습니다.</p>'
    + '<div class="u3-channels">' + channelRows().map(([label, on, why]) => '<div class="u3-channel ' + (on ? 'is-on' : 'is-off') + '"><strong>' + esc(label) + '</strong><small>' + esc(why) + '</small></div>').join('') + '</div>'
    + '<section class="u3-section"><h2 class="u3-h2">소식 확인</h2>' + choicesHTML(checks.primary) + moreHTML(checks.rest, '다른 수신 수단') + '</section>'
    + '<section class="u3-section"><h2 class="u3-h2">받은 소식 <small>' + articles.length + '건</small></h2>'
    + (articles.length ? '<div class="u3-news">' + articles.map(a => '<button type="button" class="u3-news-item' + (a.read ? '' : ' is-unread') + '" data-action="article" data-value="' + esc(a.id) + '">'
      + '<strong>' + esc(a.title) + '</strong><small>' + esc([CH[a.channel] || a.channel, a.source && a.source !== CH[a.channel] ? a.source : '', stamp(a.at) + ' (' + ago(a.at) + ')', Number.isFinite(a.rel) ? rel(a.rel) + ' ' + a.rel : '', a.read ? '읽음' : '새 소식'].filter(Boolean).join(' · ')) + '</small></button>').join('') + '</div>'
      : '<p class="u3-empty">지금 받을 수 있는 소식이 없습니다.</p>') + '</section>';
}
function logView(){
  const unread = unreadNews();
  const segs = [['news', '통신·뉴스', unread], ['missions', '이야기 진행'], ['activity', '행동 기록'], ['intel', '정보 수첩']];
  const sub = view.sub.log;
  let body;
  if (sub === 'missions'){
    const chains = safe(() => storyJournal(), []) || [];
    body = chains.length ? '<ul class="u3-list">' + chains.map(entry => '<li class="u3-row"><div><strong>' + esc(entry.title) + '</strong><small>' + esc(plural([entry.stage + '/4 단계', entry.location ? '다음 장소 ' + entry.location : '', entry.summary, entry.outcome ? '결말 기록됨' : ''])) + '</small></div>'
      + (entry.destination ? btn('지도에서 보기', 'journal-travel', entry.destination, 'is-small') : '') + '</li>').join('') + '</ul>' : '<p class="u3-empty">시작한 이야기가 없습니다. 장소를 돌아다니면 이야기 단서를 만날 수 있습니다.</p>';
  } else if (sub === 'intel'){
    body = st.intel.log.length ? '<div class="u3-journal">' + st.intel.log.slice(0, 50).map(e => '<article><time>' + esc(e.t || (Number.isFinite(e.at) ? stamp(e.at) : '')) + '</time><strong>' + esc(e.title || '') + '</strong><p>' + esc(e.body ?? e.text ?? '') + '</p><small class="u3-dim">' + esc(e.source || '') + '</small></article>').join('') + '</div>' : '<p class="u3-empty">정보 수첩이 비어 있습니다.</p>';
  } else if (sub === 'activity'){
    body = '<div class="u3-journal">' + st.history.journal.slice(0, 80).map(e => '<article class="' + (e.kind === 'story' ? 'is-story' : e.kind === 'danger' ? 'is-danger' : '') + '"><time>' + esc(e.t) + '</time><p>' + esc(plain(e.text)) + '</p></article>').join('') + '</div>';
  } else body = newsHTML();
  return pageHead('LOG', '기록', '직접 겪은 일과 전달받은 소식은 출처와 시각이 다릅니다.') + messageHTML() + resultHTML() + segHTML('log', segs, sub) + body;
}

/* ---------- 제목 · 캐릭터 생성 ---------- */
function titleView(){
  const src = imageSource('HOME');
  return '<section class="u3-title">' + (src ? '<img src="' + esc(src) + '" alt="">' : '') + '<div class="u3-title-copy"><span class="u3-kicker">북령 광역권 · 2026</span>'
    + '<h1>DAY ZERO<span>LAST SHELTER ' + UI_VERSION + '</span></h1><p>11월 23일 월요일. 평범한 하루가 시작된다. 출근하고, 장을 보고, 소식을 듣는다 — 무너지기 전까지는.</p>'
    + '<div class="u3-btns">' + btn('새 게임', 'new', null, 'is-primary') + btn('이어하기', 'resume', null, '', view.saved ? '' : 'disabled') + btn('JSON 불러오기', 'import', null, 'is-quiet') + '</div>'
    + (view.loadProblem ? '<p class="u3-message" role="status">' + esc(view.loadProblem) + '</p>' : '') + '</div></section>';
}
function creatorOption(field, key, value, selected, current){
  const draft = view.draft;
  const multi = field === 'traits' || field === 'assets';
  const candidate = { ...draft, [field]:multi ? (selected ? draft[field].filter(id => id !== key) : [...draft[field], key]) : key };
  const check = creatorCheck(candidate);
  const fresh = selected ? null : (check.errors || []).find(error => !(current.errors || []).includes(error));
  const cost = value.cost ?? 0;
  const label = cost < 0 ? '+' + (-cost) + 'P 환급' : cost + 'P';
  const data = { job:'select-job', mode:'select-vehicle', traits:'toggle-trait', assets:'toggle-asset' }[field];
  return '<button type="button" class="u3-option" data-' + data + '="' + esc(key) + '" aria-pressed="' + selected + '"' + (fresh ? ' aria-disabled="true"' : '') + '>'
    + '<strong>' + esc(value.name || key) + '</strong><span class="u3-cost' + (cost < 0 ? ' is-refund' : '') + '">' + esc(label) + '</span>'
    + '<small' + (fresh ? ' class="u3-option-why"' : '') + '>' + esc(fresh || value.desc || '') + '</small></button>';
}
function creatorView(){
  const draft = view.draft;
  const check = creatorCheck(draft);
  const entries = obj => Object.entries(obj);
  const isWeak = ([, t]) => t.cost < 0;
  const section = (id, title, field, list, summary) => '<details class="u3-more" data-remember="' + id + '"' + (view.open.has(id) ? ' open' : '') + '><summary><span>' + esc(title) + '</span><small>' + esc(summary) + '</small></summary>'
    + '<div class="u3-more-body"><div class="u3-options">' + list.map(([key, value]) => creatorOption(field, key, value, Array.isArray(draft[field]) ? draft[field].includes(key) : draft[field] === key, check)).join('') + '</div></div></details>';
  const traitNames = draft.traits.map(id => CREATOR.traits[id]?.name).filter(Boolean);
  const assetNames = draft.assets.map(id => CREATOR.assets[id]?.name).filter(Boolean);
  const side = '<aside class="u3-creator-side u3-card u3-pad" aria-label="선택 요약"><small class="u3-dim">남은 포인트</small><div class="u3-points' + (check.remaining < 0 ? ' is-bad' : '') + '" data-points="' + check.remaining + '">' + check.remaining + 'P</div>'
    + '<p class="u3-dim" style="font-size:.8rem">12P에서 시작 · 약점 환급 ' + (check.refund || 0) + ' / 최대 3P</p>'
    + '<dl class="u3-kv" style="margin-top:12px;font-size:.85rem"><dt>직업</dt><dd>' + esc(CREATOR.jobs[draft.job]?.name || '—') + '</dd><dt>이동</dt><dd>' + esc(CREATOR.modes[draft.mode]?.name || '—') + '</dd>'
    + '<dt>특성</dt><dd>' + esc(traitNames.join(', ') || '없음') + '</dd><dt>자산</dt><dd>' + esc(assetNames.join(', ') || '없음') + '</dd></dl>'
    + (check.errors.length ? '<ul class="u3-diag" style="margin-top:10px">' + check.errors.map(e => '<li class="is-bad">' + esc(e) + '</li>').join('') + '</ul>' : '<p class="u3-ok" style="margin-top:10px;font-size:.85rem">이 구성으로 시작할 수 있습니다.</p>')
    + '<label class="u3-search" style="margin-top:12px">이름<input class="u3-input" id="u3-name" maxlength="24" placeholder="비워 두면 \'주인공\'" value="' + esc(draft.name) + '"></label>'
    + '<div class="u3-btns" style="margin-top:12px">' + btn('이 삶으로 시작', 'start', null, 'is-primary', check.ok ? '' : 'aria-disabled="true"') + btn('취소', 'title', null, 'is-quiet') + '</div></aside>';
  return pageHead('CHARACTER CREATION', '어떤 삶을 살고 있나요?', '12포인트를 직업·이동수단·특성·시작 자산에 나눕니다. 약점을 고르면 최대 3P까지 돌려받습니다.') + messageHTML()
    + '<div class="u3-creator"><div>'
    + section('job', '직업', 'job', entries(CREATOR.jobs), CREATOR.jobs[draft.job]?.name || '')
    + section('mode', '이동수단', 'mode', entries(CREATOR.modes), CREATOR.modes[draft.mode]?.name || '')
    + section('positive', '강점', 'traits', entries(CREATOR.traits).filter(e => !isWeak(e)), traitNames.length + '개 선택')
    + section('negative', '약점', 'traits', entries(CREATOR.traits).filter(isWeak), '환급 ' + (check.refund || 0) + 'P')
    + section('assets', '시작 자산', 'assets', entries(CREATOR.assets), assetNames.join(', ') || '없음')
    + '</div>' + side + '</div>';
}

/* ---------- 시트 (상점·물품·사람·조사·설정 등) ---------- */
function marketHTML(){
  const bid = st.player.loc.b, building = st.buildings[bid];
  if (!building.stock) return '<p>이곳에는 상점이 없습니다.</p>';
  const stock = Object.entries(building.stock).filter(([id]) => ITEMS[id]);
  const reason = safe(() => shopReason(bid), null);
  const filter = view.marketFilter.toLowerCase();
  const sell = Object.entries(st.player.inv).filter(([id, q]) => q > 0 && ITEMS[id]?.price > 0 && Object.hasOwn(building.stock, id)).map(([id]) => act('sell', ITEMS[id].name + ' 1개 판매', { item:id, qty:1, at:bid }, { sub:'매입가 ' + won(Math.floor(priceOf(bid, id) * .45)) }));
  return resultHTML() + messageHTML()
    + '<div class="u3-chips">' + chip(reason || '영업 중 · ' + shopLabel(building.shopMode), reason ? 'bad' : 'ok') + chip(cardOK(B[bid].city) ? '카드 결제 가능' : '현금만 가능') + chip('현금 ' + won(st.player.cash)) + chip('통장 ' + won(st.player.bank)) + '</div>'
    + '<label class="u3-search">상품 검색<input class="u3-input" type="search" id="u3-market-filter" value="' + esc(view.marketFilter) + '" autocomplete="off"></label>'
    + '<ul class="u3-items">' + stock.map(([id, q]) => '<li data-market-name="' + esc(ITEMS[id].name.toLowerCase()) + '"' + (ITEMS[id].name.toLowerCase().includes(filter) ? '' : ' hidden') + '>'
      + choiceButton(act('buy', ITEMS[id].name + ' 구매', { item:id, at:bid }, { cost:won(priceOf(bid, id)), sub:(q > 0 ? '재고 ' + q + '개' : '품절') + ' · ' + num(ITEMS[id].weight) + ' kg', reason:q <= 0 ? '품절' : '' })) + '</li>').join('') + '</ul>'
    + '<p class="u3-empty" id="u3-market-empty"' + (stock.some(([id]) => ITEMS[id].name.toLowerCase().includes(filter)) ? ' hidden' : '') + '>상품이 없습니다.</p>'
    + (sell.length ? '<details class="u3-more"><summary><span>소지품 판매 · ' + sell.length + '종</span></summary><div class="u3-more-body">' + choicesHTML(sell) + '</div></details>' : '')
    + (['MART', 'CONV', 'HC_MALL', 'BS_MART', 'HC_TERMINAL'].includes(bid) ? choicesHTML([act('atm', 'ATM에서 10만 원을 인출한다', { amount:100000 })]) : '');
}
function itemSheetHTML(id, source){
  const item = ITEMS[id];
  if (!item) return '<p>이 물품을 찾을 수 없습니다.</p>';
  const pools = accessiblePools();
  if (!pools[source]?.[id]) return resultHTML() + messageHTML() + '<p class="u3-empty">여기에 이 물품이 없습니다.</p>';
  const choices = (safe(() => item2Actions(id), []) || []).map(c => ({ ...c }));
  if (!item.catalog && ['water', 'food', 'med'].includes(item.type)) choices.unshift(act('useItem', '사용한다', { item:id }));
  if (!item.catalog && ['wood', 'gas'].includes(id)) choices.unshift(act('useItem', '보충에 사용한다', { item:id }));
  for (const key of ['inv', 'base', 'car']) if (key !== source && pools[key]) choices.push(act('transfer', poolLabel(key) + '(으)로 옮긴다', { item:id, from:source, to:key }));
  const s = itemState(id, source);
  const a = arrange(choices, { keepOrder:true, showAll:choices.length <= 6 });
  return resultHTML() + messageHTML()
    + '<div class="u3-chips">' + chip(CAT_LABEL[itemCategory(id)]) + chip(poolLabel(source) + ' · ' + pools[source][id] + '개') + chip(num(item.weight) + ' kg') + s.tags.map(([t, x]) => chip(x, t)).join('') + '</div>'
    + '<p>' + esc(item.desc || '') + '</p>' + choicesHTML(a.primary) + moreHTML(a.rest, '다른 사용법');
}
function slotSheetHTML(slot){
  const options = Object.keys(st.player.inv).filter(id => st.player.inv[id] > 0 && ITEMS[id] && String(ITEMS[id].slot || ITEM2_LEGACY_SLOTS[id] || '').split('+').includes(slot));
  return resultHTML() + messageHTML() + (options.length ? choicesHTML(options.map(id => act('equipItem', ITEMS[id].name + ' 장착', { item:id, equip:true }, { sub:itemState(id, 'inv').tags.map(t => t[1]).join(' · ') })))
    : '<p class="u3-empty">이 부위에 장착할 소지품이 없습니다. 보관함이나 트렁크에 있다면 먼저 소지품으로 옮기세요.</p>');
}
function personHTML(id){
  const npc = st.npcs[id];
  if (!npc || !NPC_DEF[id]) return '<p>이 사람을 찾을 수 없습니다.</p>';
  const present = safe(() => npcVisibleHere(), []).includes(npc);
  const info = NPC_DEF[id], known = st.intel.npcs[id];
  const choices = present ? [act('talk', '근황을 묻는다', { id }), ...(TALK_TOPICS[id] || []).map(([topic, label]) => act('talk', label + '에 대해 묻는다', { id, topic }))] : [act('callNpc', '전화로 안부를 묻는다', { id })];
  if (st.world.started && present){
    choices.push(act('askHelp', '도움을 부탁한다', { id }), act('invite', '함께 지내자고 제안한다', { id }));
    if (npc.group === 'player'){ const on = !st.player.party.includes(id); choices.push(act('party', on ? '동행을 부탁한다' : '거점에서 기다려 달라고 한다', { id, on })); }
    choices.push(...Object.entries(st.player.inv).filter(([item, q]) => q > 0 && ['food', 'water', 'med'].includes(ITEMS[item]?.type)).slice(0, 5).map(([item]) => act('giveNpc', ITEMS[item].name + '을(를) 건넨다', { id, item })));
  }
  const a = arrange(choices, { keepOrder:true, showAll:choices.length <= 6 });
  return resultHTML() + messageHTML() + '<dl class="u3-kv"><dt>하는 일</dt><dd>' + esc(info.role || '') + '</dd><dt>위치</dt><dd>' + esc(present ? hereName() : B[known?.b]?.name || '미확인') + '</dd><dt>신뢰</dt><dd>' + num(npc.trust, 0) + '</dd></dl>'
    + (npc.memories?.length ? '<details class="u3-more"><summary><span>기억하는 일 · ' + npc.memories.length + '</span></summary><div class="u3-more-body"><ul class="u3-list">' + npc.memories.slice(0, 6).map(m => '<li class="u3-row"><div>' + esc(m.text) + '</div></li>').join('') + '</ul></div></details>' : '')
    + choicesHTML(a.primary) + moreHTML(a.rest, '다른 대화') + btn('사람 목록', 'people', null, 'is-small is-quiet');
}
function searchHTML(){
  const bid = st.player.loc.b, place = st.buildings[bid], current = place.rooms[st.player.loc.room];
  const basic = [act('survey', '현장을 조사한다'), act('structure', '건물 구조를 확인한다')];
  if (current) basic.push(act('leaveRoom', '이 구역에서 나온다'));
  let html = resultHTML() + messageHTML() + choicesHTML(arrange(basic, { keepOrder:true, showAll:true }).primary);
  if (!place.surveyed && !current) return html + '<p class="u3-dim">현장을 조사하면 건물 구역이 드러납니다.</p>';
  html += '<h3 class="u3-h2">건물 구역</h3><ul class="u3-list">' + Object.values(place.rooms).map(room => '<li class="u3-row"><div><strong>' + esc(room.floor + ' · ' + room.name) + '</strong><small>'
    + (current === room ? '현재 구역' : room.visited ? '방문함' : '미방문') + (room.hazard && room.hazardKnown ? ' · 위험 요소' : '') + (room.cleared ? ' · 정리됨' : '') + '</small></div>' + btn('살펴보기', 'room', room.id, 'is-small') + '</li>').join('') + '</ul>';
  if (Object.keys(place.fac).length) html += btn('설비 목록', 'facilities', null, 'is-small');
  return html;
}
function roomHTML(id){
  const place = st.buildings[st.player.loc.b], room = place.rooms[id];
  if (!room) return '<p>이 구역을 찾을 수 없습니다.</p>';
  let choices = [act('enterRoom', '구역에 들어간다', { room:id })];
  if (st.player.loc.room === id){
    choices = [act('investigateRoom', '구역의 위험을 점검한다', { room:id }), act('exploreRoom', '구역을 탐색한다', { room:id }), act('leaveRoom', '이 구역에서 나온다')];
    if (st.world.started) choices.push(act('fixHazard', '위험 요소를 처리한다', { room:id }), act('lure', '감염자를 다른 곳으로 유인한다', { room:id }), act('cleanRoom', '주변을 정리한다', { room:id }), act('secureRoom', '구역을 확보한다', { room:id }));
  }
  const a = arrange(choices, { keepOrder:true, showAll:choices.length <= 4 });
  return resultHTML() + messageHTML() + choicesHTML(a.primary) + moreHTML(a.rest, '다른 작업')
    + (st.player.loc.room === id ? '<h3 class="u3-h2">수납공간</h3><ul class="u3-list">' + room.objects.map(oid => { const o = place.objects[oid]; return '<li class="u3-row"><div><strong>' + esc(o.name) + '</strong><small>' + (o.searched ? '수색함' : '미수색') + (o.locked && o.inspected ? ' · 잠김' : '') + '</small></div>' + btn('상세', 'object', oid, 'is-small') + '</li>'; }).join('') + '</ul>' : '')
    + btn('구역 목록', 'search', null, 'is-small is-quiet');
}
function objectHTML(id){
  const b = st.buildings[st.player.loc.b], obj = b.objects[id];
  if (!obj || obj.room !== st.player.loc.room) return '<p>이 수납공간에 접근하려면 그 구역에 들어가세요.</p>';
  const ops = [act('inspectObject', '수납공간을 살핀다', { obj:id }), act('searchObject', '물품을 찾는다', { obj:id })];
  if (obj.inspected && obj.locked) ops.push(...[['key', '열쇠로 연다'], ['crowbar', '쇠지렛대로 연다'], ['tool', '공구로 연다']].map(([how, label]) => act('unlock', label, { obj:id, how })));
  if (obj.searched) ops.push(...Object.entries(obj.loot).filter(([, q]) => q > 0).map(([item, q]) => act('takeLoot', ITEMS[item].name + ' × ' + q + ' 회수', { obj:id, item, all:true })));
  return resultHTML() + messageHTML() + choicesHTML(arrange(ops, { keepOrder:true, showAll:true }).primary) + btn('구역으로', 'room', obj.room, 'is-small is-quiet');
}
function facilitiesHTML(){
  const bid = st.player.loc.b, power = buildingPower(bid);
  const known = Object.values(st.buildings[bid].rooms).filter(room => room.visited || st.buildings[bid].surveyed).flatMap(room => room.facs.map(fid => [fid, room]));
  return resultHTML() + messageHTML() + '<p class="u3-dim">사용 가능한 전원 · ' + esc(power.source) + '</p>'
    + (known.length ? known.map(([fid, room]) => '<section class="u3-section"><h3 class="u3-h2">' + esc(FAC[fid].name) + ' <small>' + esc(room.name) + '</small></h3>'
      + choicesHTML((FACILITY_OPERATIONS[FAC[fid].kind] || []).map(([op, label]) => act('fac', label, { f:fid, op }))) + '</section>').join('') : '<p class="u3-empty">아직 확인한 설비가 없습니다.</p>');
}
function settingsHTML(){
  return messageHTML() + '<div class="u3-btns">' + (view.screen === 'game' ? btn('저장', 'save', null, 'is-primary') + btn('불러오기', 'load') + btn('JSON 내보내기', 'export') : '')
    + btn('JSON 불러오기', 'import') + (view.screen === 'game' ? btn('제목 화면', 'title', null, 'is-quiet') : '') + '</div>'
    + '<p class="u3-dim" style="font-size:.84rem">진행은 행동할 때마다 이 브라우저에 자동 저장됩니다 (키 ' + esc(SAVE_KEY) + '). 2.0.1과 같은 저장 형식이라 두 버전에서 서로 이어 할 수 있습니다. 기기를 옮길 때는 JSON으로 내보내세요.</p>'
    + '<p class="u3-dim" style="font-size:.8rem">UI ' + UI_VERSION + ' · 엔진 ' + esc(BUILD) + ' (2.0.1 도로변 패치 포함)</p>';
}
function sheetBody(name, value){
  const bid = st?.player?.loc?.b;
  const map = {
    settings:() => ['설정 · 저장', settingsHTML()],
    overwrite:() => ['새로 시작할까요?', '<p>새로 시작하면 이어하기 슬롯이 새 캐릭터로 바뀝니다. 지금 진행을 보관하려면 먼저 JSON으로 내보내세요.</p><div class="u3-btns">' + btn('취소', 'close') + btn('새 게임 시작', 'confirm-start', null, 'is-primary') + '</div>'],
    hud:() => ['생존 상태', hudView()],
    market:() => [B[bid].name + ' 상점', marketHTML()],
    article:() => { const a = st.news.items.find(x => x.id === value); return [a?.title || '기사', articleHTML(value)]; },
    item:() => [ITEMS[value.id]?.name || '물품 상세', itemSheetHTML(value.id, value.source)],
    slot:() => [(SLOT_LABEL[value] || value) + ' · 장착 후보', slotSheetHTML(value)],
    people:() => ['사람들', resultHTML() + messageHTML() + peopleHTML()],
    person:() => [npcLabel(value), personHTML(value)],
    search:() => [B[bid].name + ' 조사', searchHTML()],
    room:() => [st.buildings[bid].rooms[value]?.name || '건물 구역', roomHTML(value)],
    object:() => [st.buildings[bid].objects[value]?.name || '수납공간', objectHTML(value)],
    facilities:() => ['장소 설비', facilitiesHTML()],
    barter:() => { const g = GROUP_DEF[safe(() => groupHere(), null)]; return ['물물교환', g ? resultHTML() + messageHTML() + choicesHTML(g.trade.map(item => act('barter', ITEMS[item].name + '을(를) 교환한다', { item }))) : '<p>교환할 사람이 없습니다.</p>']; },
    craft:() => ['제작', resultHTML() + messageHTML() + choicesHTML(Object.entries(RECIPES).map(([k, r]) => act('craft', r.label + ' 제작', { k }, { reqs:r.req.map(([i, n]) => ({ text:(ITEMS[i]?.name || i) + ' ×' + n, state:safe(() => nearby(i), 0) >= n ? 'met' : 'missing' })) })))],
    daily:() => {
      const event = safe(() => world2DailyHere(), null);
      if (!event || event.id !== value) return ['일상 사건', resultHTML() + messageHTML() + '<p>이 일은 이미 지나갔습니다.</p>'];
      return [event.title, resultHTML() + messageHTML() + '<p>' + esc(event.body) + '</p>' + choicesHTML(event.choices.map(o => act('worldDaily', o.label, { id:event.id, choice:o.id }, { minutes:o.time, reason:o.reason || '' })))];
    }
  };
  return map[name]?.() || ['', ''];
}
function articleHTML(id){
  const a = st.news.items.find(x => x.id === id && (x.read || x.received || safe(() => canRead(x), false)));
  if (!a) return '<p>현재 이 기사를 수신할 수 없습니다.</p>' + btn('뉴스 목록', 'news', null, 'is-small');
  return messageHTML() + '<div class="u3-chips">' + chip(CH[a.channel] || a.channel) + (a.source ? chip(a.source) : '') + chip(stamp(a.at)) + (Number.isFinite(a.rel) ? chip('신뢰도 ' + a.rel, a.rel >= 80 ? 'ok' : a.rel >= 55 ? '' : 'warn') : '') + '</div>'
    + (a.read ? '<p class="u3-article-body">' + esc(a.body) + '</p>' : choicesHTML([act('readNews', '기사 본문을 읽는다', { id })])) + btn('뉴스 목록', 'news', null, 'is-small is-quiet');
}
