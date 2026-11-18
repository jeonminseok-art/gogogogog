/* ===== DAY ZERO 3.0 UI · 2/3 (가) · 상단 시간, 메뉴, HUD, 이야기 장면, 선택지 ===== */
function imageSource(key){ return typeof IMAGES !== 'undefined' && typeof IMAGES[key] === 'string' ? IMAGES[key] : ''; }
function btn(label, action, value = null, cls = '', extra = ''){
  return '<button type="button" class="u3-btn ' + cls + '" data-action="' + esc(action) + '"' + (value != null ? ' data-value="' + esc(value) + '"' : '') + ' ' + extra + '>' + esc(label) + '</button>';
}
function chip(text, tone = ''){ return '<span class="u3-chip' + (tone ? ' is-' + tone : '') + '">' + esc(text) + '</span>'; }
function factsHTML(rows){
  return '<div class="u3-facts">' + rows.filter(Boolean).map(([k, v, cls]) => '<div class="u3-fact"><span>' + esc(k) + '</span><strong' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(v) + '</strong></div>').join('') + '</div>';
}
function tile(label, value, sub = '', tone = ''){
  return '<div class="u3-tile' + (tone ? ' is-' + tone : '') + '"><small>' + esc(label) + '</small><strong>' + esc(value) + '</strong>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>';
}
function segHTML(name, items, current){
  return '<div class="u3-seg" role="group" aria-label="' + esc(name) + '">' + items.filter(Boolean).map(([id, label, count]) =>
    '<button type="button" data-action="sub" data-value="' + esc(name + ':' + id) + '" aria-pressed="' + (current === id) + '">' + esc(label)
    + (count ? '<span class="u3-count">' + esc(count) + '</span>' : '') + '</button>').join('') + '</div>';
}
function pageHead(kicker, title, text = ''){
  return '<header class="u3-page-head"><span class="u3-kicker">' + esc(kicker) + '</span><h1 id="u3-page-title" tabindex="-1">' + esc(title) + '</h1>' + (text ? '<p>' + esc(text) + '</p>' : '') + '</header>';
}
function messageHTML(){
  return view.message ? '<div class="u3-message' + (view.error ? '' : ' is-info') + '" role="status">' + esc(view.message) + '</div>' : '';
}

/* ---------- 상단: 큰 날짜·시간 ---------- */
function clockHTML(){
  const changed = view.clockFlash;
  const delta = view.clockDelta > 0 ? '직전 행동 +' + durText(view.clockDelta) : '';
  return '<div class="u3-clock" role="group" aria-label="게임 내 날짜와 시간">'
    + '<span class="u3-clock-date">DAY ' + pad2(dayOf()) + ' · ' + esc(dateStr()) + ' · ' + esc(partOfDay()) + '</span>'
    + '<time class="u3-clock-time' + (changed ? ' is-changed' : '') + '" id="u3-clock">' + esc(hhmm()) + '</time>'
    + '<span class="u3-clock-delta' + (changed ? ' is-changed' : '') + '">' + esc(delta) + '</span></div>';
}
function topView(){
  const game = view.screen === 'game' && st;
  let html = '<div class="u3-top-row"><div class="u3-brand"><span class="u3-brand-mark" aria-hidden="true">DZ</span><div><strong>DAY ZERO</strong><small>LAST SHELTER · ' + UI_VERSION + '</small></div></div>';
  html += game ? clockHTML() : '<div></div>';
  html += '<div class="u3-top-tools">';
  if (game) html += '<span class="u3-pill" title="날씨와 기온">' + esc(weatherText()) + '</span><span class="u3-pill" title="소지 현금">' + esc(won(st.player.cash)) + '</span>';
  html += '<button type="button" class="u3-icon-btn" data-action="settings" aria-label="설정과 저장"><span aria-hidden="true">⚙</span><span class="u3-hide-sm">설정</span></button></div></div>';
  if (game) html += mstatusHTML();
  return html;
}
function mstatusHTML(){
  const p = st.player, max = p.maxHp || 100;
  const items = [['체력', p.hp, hpTone(p.hp, max), pct(p.hp, max)], ...NEEDS.map(([key, label]) => [label, p[key], needTone(p[key]), pct(p[key])])];
  return '<div class="u3-mstatus"><button type="button" class="u3-mstatus-btn" data-action="hud" aria-label="생존 상태 자세히 보기: '
    + esc(items.map(([label, value]) => label + ' ' + Math.round(value)).join(', ')) + '">'
    + items.map(([label, value, tone, fill]) => '<span class="u3-mini is-' + tone + '" aria-hidden="true"><span>' + esc(label) + '<b>' + num(Math.round(value), 0)
      + '</b></span><i style="--pct:' + fill + '%"></i></span>').join('') + '</button></div>';
}

/* ---------- 메뉴: PC 왼쪽 레일 / 모바일 하단 탭 ---------- */
function contextLinks(){
  const links = [];
  const car = st.vehicles.car;
  if (car?.owned){ const m = carModel(); links.push(['vehicle', '차량', '⛟', m.fault ? '고장' : m.driving ? '운행' : '', m.fault]); }
  const base = baseHere();
  links.push(['home', base ? (st.world.started && base.designated ? '거점 관리' : '집 관리') : '자택 (원격)', '⌂', '', false]);
  if (base){ const f = powerFlow(base); links.push(['power', '전기·수도', 'ϟ', f.supplying === 'battery' ? '방전' : f.supplying === 'none' && f.loadW > 0 ? '정전' : '', f.supplying !== 'grid']); }
  return links;
}
function railView(){
  const unread = unreadNews();
  const tabs = TABS.map(([id, label, icon]) => '<button type="button" class="u3-rail-item" data-tab="' + id + '"' + (view.tab === id && !view.panel ? ' aria-current="page"' : '') + '>'
    + '<span class="u3-rail-icon" aria-hidden="true">' + icon + '</span><span class="u3-rail-text">' + label + '</span>'
    + (id === 'log' && unread ? '<span class="u3-rail-badge" aria-label="새 소식 ' + unread + '건">' + unread + '</span>' : '<span></span>') + '</button>').join('');
  const panelKey = view.panel === 'home' && view.sub.home === 'power' ? 'power' : view.panel;
  const ctx = contextLinks().map(([id, label, icon, badge, bad]) => '<button type="button" class="u3-rail-item" data-action="panel" data-value="' + id + '"'
    + (panelKey === id ? ' aria-current="page"' : '') + '><span class="u3-rail-icon" aria-hidden="true">' + icon + '</span><span class="u3-rail-text">' + esc(label) + '</span>'
    + (badge ? '<span class="u3-rail-badge' + (bad ? ' is-bad' : '') + '">' + esc(badge) + '</span>' : '<span></span>') + '</button>').join('');
  return '<p class="u3-rail-title">MENU</p><div class="u3-rail-list">' + tabs + '</div>'
    + '<p class="u3-rail-title">CONTEXT</p><div class="u3-rail-list">' + ctx + '</div>'
    + '<p class="u3-rail-note">숫자 키 1–9로 이야기 화면의 선택지를 고를 수 있습니다.</p>';
}
function navView(){
  const unread = unreadNews();
  return '<div class="u3-bottom-inner">' + TABS.map(([id, label, icon]) => '<button type="button" data-tab="' + id + '"' + (view.tab === id ? ' aria-current="page"' : '') + '>'
    + '<span class="u3-rail-icon" aria-hidden="true">' + icon + '</span>' + label + (id === 'log' && unread ? '<span class="dz-sr">, 새 소식 ' + unread + '건</span>' : '') + '</button>').join('') + '</div>';
}

/* ---------- HUD (PC 오른쪽 고정, 모바일은 서랍) ---------- */
function statButton(key, label, value, max, tone, word, fill){
  return '<button type="button" class="u3-stat is-' + tone + '" data-action="stat-help" data-value="' + key + '" aria-expanded="' + (view.statHelp === key) + '">'
    + '<span class="u3-stat-line"><span>' + esc(label) + ' <span class="u3-stat-word">' + esc(word) + '</span></span><strong>' + num(Math.round(value), 0) + ' / ' + max + '</strong></span>'
    + '<span class="u3-meter" aria-hidden="true"><b style="--pct:' + fill + '%"></b></span></button>'
    + (view.statHelp === key ? statHelpHTML(key) : '');
}
function statHelpHTML(key){
  const p = st.player;
  let text = '';
  let actions = [];
  if (key === 'hp'){
    text = plural(['부상 ' + (p.injury || '없음'), p.bleeding > 0 ? '출혈 ' + num(p.bleeding) : '', p.pain > 0 ? '통증 ' + num(p.pain, 0) : '',
      p.illness > 0 ? '질병 ' + num(p.illness, 0) : '', p.infected ? 'N-17 감염 확인됨' : p.exposure ? '감염 노출 의심' : '', p.cold > 30 ? '추위 노출 ' + num(p.cold, 0) : '']);
    actions = ['bandage', 'medkit', 'pain', 'disinf', 'antibiotic'].filter(id => safe(() => nearby(id), 0) > 0).map(id => act('useItem', ITEMS[id].name + ' 사용', { item:id }));
    actions.push(act('rest', '잠시 쉰다', { hours:1 }, { cost:'1시간' }));
  } else if (key === 'hunger'){
    text = '허기는 시간이 지날수록 오른다 (0 든든함 → 100 굶주림). 지금 손이 닿는 식량 ' + num(safe(() => foodTotal(), 0), 0) + '개 (소지품·이곳 보관함·곁의 차량).';
    actions = [act('eat', '먹을 것을 먹는다')];
  } else if (key === 'thirst'){
    text = '갈증은 시간이 지날수록 오른다 (0 충분함 → 100 탈수). 지금 마실 수 있는 물 약 ' + num(safe(() => waterTotal(), 0)) + ' L.';
    actions = [act('drink', '물을 마신다')];
  } else if (key === 'fatigue'){
    text = '피로는 활동할수록 오르고 휴식·수면으로 내려간다.' + (st.world.started ? ' 이곳 수면 안전도 ' + safe(() => sleepSafety(), '?') + '/100.' : '');
    actions = [act('rest', '잠시 쉰다', { hours:1 }, { cost:'1시간' }), act('sleep', '잠을 잔다', { hours:8 }, { cost:'8시간' })];
  } else {
    text = '휴식·식사·안전한 잠자리가 도움이 된다. 현재 사기 ' + num(p.morale, 0) + '.';
    actions = [act('rest', '잠시 쉰다', { hours:1 }, { cost:'1시간' })];
  }
  return '<div class="u3-stat-help">' + esc(text) + choicesHTML(arrange(actions, { keepOrder:true, showAll:true }).primary, { compact:true }) + '</div>';
}
function hudStatusCard(){
  const p = st.player, max = p.maxHp || 100;
  const needs = NEEDS.map(([key, label]) => statButton(key, label, p[key], 100, needTone(p[key]), needWord(key, p[key]), pct(p[key]))).join('');
  const alerts = [p.hp / max <= .25 ? 1 : 0, ...NEEDS.map(([key]) => p[key] >= 75 ? 1 : 0)].reduce((a, b) => a + b, 0);
  return '<section class="u3-hud-card" aria-labelledby="u3-hud-title"><div class="u3-hud-head"><h2 id="u3-hud-title">생존 상태</h2><small>' + (alerts ? '주의 ' + alerts : 'LIVE') + '</small></div>'
    + statButton('hp', '체력', p.hp, max, hpTone(p.hp, max), hpWord(p.hp, max), pct(p.hp, max)) + needs
    + '<p class="u3-dim" style="font-size:.72rem;margin-top:8px">허기·갈증·피로·스트레스는 높을수록 나쁩니다. 항목을 누르면 원인과 회복 행동이 보입니다.</p></section>';
}
function hudContextCard(){
  const p = st.player, e = st.events;
  const card = (kicker, title, body, link = '') => '<section class="u3-hud-card"><span class="u3-ctx-kicker">' + esc(kicker) + '</span><h3 class="u3-ctx-title">' + esc(title) + '</h3>' + body + (link ? '<div class="u3-btns" style="margin-top:10px">' + link + '</div>' : '') + '</section>';
  const max = p.maxHp || 100;
  if (e.combat){
    const enemies = e.combat.enemies.filter(x => x.hp > 0);
    const weapon = safe(() => bestWeapon(), null);
    return card('COMBAT · 전투', '대치 중 · 상대 ' + enemies.length, factsHTML([...enemies.slice(0, 4).map(x => [x.type, '약 ' + num(x.dist) + ' m']),
      ['장착 무기', weapon ? ITEMS[weapon]?.name : '맨손'], ['체력', num(p.hp, 0) + ' / ' + max, hpTone(p.hp, max) === 'ok' ? '' : 'u3-bad']]));
  }
  if (e.encounter){
    return card('ENCOUNTER · 조우', safe(() => encName(e.encounter), '조우'), factsHTML([['움직임 확인', e.encounter.observed ? '살펴봄' : '아직 모름'],
      ['체력', num(p.hp, 0) + ' / ' + max, hpTone(p.hp, max) === 'ok' ? '' : 'u3-bad'], ['소음', num(st.buildings[p.loc.b]?.noise || 0, 0)]]));
  }
  if (p.travel || p.localTravel){
    const t = p.travel, l = p.localTravel, m = carModel();
    const rows = t ? [['도로', ROUTES[t.rid].name], ['위치', safe(() => wpName(t.rid, t.km), '') + ' · ' + num(t.km) + ' / ' + ROUTES[t.rid].km + ' km'], ['방향', cityName(t.to) + ' 방면']]
      : [['구간', B[l.from].name + ' → ' + B[l.to].name], ['진행', num(safe(() => localProgress20(l), 0) * 100, 0) + '%' + (l.returning ? ' · 회차 중' : '')]];
    rows.push(['이동 수단', modeLabel(t ? t.mode : l.mode)]);
    if (m.owned) rows.push([m.ev ? '주행 배터리' : '연료', num(m.energy) + ' / ' + num(m.capacity, 0) + ' ' + m.unit, m.energy < m.capacity * .15 ? 'u3-warn' : ''],
      ['차량 상태', num(m.car.condition, 0) + '%' + (m.fault ? ' · 고장' : ''), m.fault ? 'u3-bad' : ''], ['차량 위치', m.reachable ? '곁에 있음' : m.where]);
    return card('ON THE ROAD · 이동 중', t ? '도시 간 도로' : '시내도로', factsHTML(rows), m.owned ? btn('차량 상태', 'panel', 'vehicle', 'is-small') : '');
  }
  const base = baseHere();
  if (base){
    const f = powerFlow(base), w = waterFlow(base);
    return card('HOME · 거주지', base.name, factsHTML([
      ['현재 공급', sourceLabel(f.supplying), f.supplying === 'battery' ? 'u3-battery' : f.supplying === 'none' && f.loadW > 0 ? 'u3-bad' : f.grid ? 'u3-ok' : ''],
      ['발전량', num(f.generationW, 0) + ' W'], ['소비량', num(f.loadW, 0) + ' W'],
      ['배터리', f.cap ? num(f.stored, 0) + ' / ' + num(f.cap, 0) + ' Wh' : '미설치'],
      f.dischargeW ? ['배터리 방전', num(f.dischargeW, 0) + ' W', 'u3-battery'] : f.chargeW ? ['배터리 충전', '+' + num(f.chargeW, 0) + ' W', 'u3-ok'] : null,
      ['상수도', w.mains ? '공급 정상' : w.tapBuilding ? '단수' : '연결 없음', w.mains ? 'u3-ok' : 'u3-bad'],
      ['식수 저장', num(w.water) + ' / ' + num(w.cleanCap, 0) + ' L'], ['실내 온도', num(base.temp, 0) + '℃']
    ]), btn('전기·수도', 'panel', 'power', 'is-small') + btn('집 관리', 'panel', 'home', 'is-small'));
  }
  const bid = p.loc.b, bs = st.buildings[bid], rows = [];
  const job = jobInfo();
  if (job?.place === bid && !st.world.started) rows.push(['근무 시간', pad2(job.hours[0]) + ':00–' + pad2(job.hours[1]) + ':00'], ['오늘 근무', st.work.paid[dayOf()] != null ? '정산 ' + won(st.work.paid[dayOf()]) : durText(st.work.minutes[dayOf()] || 0)]);
  if (bs.stock){ const why = safe(() => shopReason(bid), null); rows.push(['상점', why || shopLabel(bs.shopMode), why ? 'u3-bad' : 'u3-ok'], ['결제', cardOK(B[bid].city) ? '카드·현금' : '현금만']); }
  const danger = knownDanger(bid);
  if (danger) rows.push(['위험 추정', dangerWord(danger.value) + ' · ' + danger.age, danger.value >= 35 ? 'u3-bad' : '']);
  const people = safe(() => npcVisibleHere(), []);
  if (people.length) rows.push(['이곳의 사람', people.map(n => npcLabel(n.id)).join(', ')]);
  if (!rows.length) rows.push(['장소 유형', B[bid].kind || '—']);
  return card('PLACE · 현재 장소', B[bid].name, factsHTML(rows));
}
function hudFactsCard(){
  const p = st.player;
  return '<section class="u3-hud-card">' + factsHTML([
    ['위치', hereName()], ['날씨', weatherText()], ['체감 온도', num(safe(() => effectiveTemp(), st.world.temp), 0) + '℃'],
    ['현금 · 통장', won(p.cash) + ' · ' + won(p.bank)], ['휴대전화', num(p.phone, 0) + '%', p.phone <= 10 ? 'u3-bad' : ''],
    ['소지 무게', num(weightOf(p.inv)) + ' / ' + num(maxLoad()) + ' kg', weightOf(p.inv) > maxLoad() ? 'u3-bad' : '']
  ]) + '</section>';
}
function hudView(){ return hudStatusCard() + hudContextCard() + hudFactsCard(); }

/* ---------- 선택지 ---------- */
function choiceButton(c){
  const reason = c._reason ?? reasonFor(c);
  const cost = costFor(c, reason);
  const attrs = c.id ? 'data-choice="' + esc(c.id) + '" data-args="' + enc(c.args || {}) + '"'
    : 'data-action="' + esc(c.open) + '"' + (c.value != null ? ' data-value="' + esc(c.value) + '"' : '');
  const cls = ['u3-choice', c.urgent && !reason ? 'is-urgent' : '', c.story ? 'is-story' : '', c.open ? 'is-nav' : ''].filter(Boolean).join(' ');
  const reqs = (c.reqs || []).map(r => '<span class="u3-req is-' + r.state + '">' + (r.state === 'met' ? '✓ ' : r.state === 'missing' ? '✕ ' : '! ') + esc(r.text) + '</span>').join('');
  return '<button type="button" class="' + cls + '" ' + attrs + (reason ? ' aria-disabled="true"' : '') + '>'
    + '<span class="u3-choice-label">' + esc(plain(c.label)) + '</span>'
    + (cost ? '<span class="u3-choice-cost">' + esc(cost) + '</span>' : '<span class="u3-choice-cost" aria-hidden="true">›</span>')
    + (c.sub ? '<span class="u3-choice-sub">' + esc(plain(c.sub)) + '</span>' : '')
    + (reqs ? '<span class="u3-choice-req">' + reqs + '</span>' : '')
    + (reason ? '<span class="u3-choice-reason">불가 · ' + esc(plain(reason)) + '</span>' : '') + '</button>';
}
function choicesHTML(list, { compact = false } = {}){
  return list.length ? '<div class="u3-choices' + (compact ? ' is-compact' : '') + '" data-choice-list>' + list.map(choiceButton).join('') + '</div>' : '';
}
function arrange(list, { alert = false, keepOrder = false, showAll = false } = {}){
  const unique = uniqueChoices(list);
  for (const c of unique) c._reason = reasonFor(c);
  let ordered = unique;
  if (!keepOrder){
    const rank = c => c.urgent && !c._reason ? 0 : c.lead ? 1 : !c._reason ? 2 : 3;
    ordered = unique.map((c, i) => [c, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
  }
  const limit = showAll ? ordered.length : alert ? 5 : 3;
  const primary = ordered.slice(0, limit);
  for (const c of ordered.slice(limit)) if (c.urgent && !c._reason) primary.push(c);   // 위급한 행동은 접지 않는다
  const rest = ordered.filter(c => !primary.includes(c));
  return { primary, rest };
}
function moreHTML(rest, label = '다른 행동'){
  if (!rest.length) return '';
  const groups = new Map();
  for (const c of rest){ const g = groupOf(c); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); }
  const enabled = rest.filter(c => !c._reason).length;
  return '<details class="u3-more" data-remember="more-' + esc(view.tab) + '"' + (view.open.has('more-' + view.tab) ? ' open' : '') + '><summary><span>' + esc(label) + ' · ' + rest.length + '개</span><small>가능 '
    + enabled + ' · ' + esc([...groups.keys()].join('·')) + '</small></summary><div class="u3-more-body">'
    + [...groups.entries()].map(([g, items]) => '<div class="u3-more-group"><h3>' + esc(g) + '</h3>' + choicesHTML(items) + '</div>').join('') + '</div></details>';
}

/* ---------- 결과: 무엇이 바뀌었나 ---------- */
const CHANGE_RE = /^(⏱|🎒|⌂|🚗|🔊)|^(체력|허기|갈증|피로|스트레스|통증) [+-]|^(현금|통장) [+-]/u;
function resultHTML(){
  const r = st.lastResult;
  if (!r || r.at !== now()) return '';
  const lines = [...new Set(r.lines || [])].filter(Boolean);
  const changes = lines.filter(line => CHANGE_RE.test(line)).map(line => plain(line).replace('축전 전력', '배터리 전력'));
  const story = lines.filter(line => !CHANGE_RE.test(line)).map(plain).filter(Boolean);
  const cls = r.ok === false ? ' is-fail' : r.interrupted ? ' is-interrupt' : '';
  const status = r.ok === false ? '실패·중단' : r.interrupted ? '중단됨 · ' + safe(() => interruptLabel(r.interrupted), r.interrupted) : '완료';
  return '<section class="u3-result' + cls + '" aria-labelledby="u3-result-title"><div class="u3-result-head"><strong id="u3-result-title">' + esc(plain(r.title) || '행동 결과') + '</strong><small>' + esc(status + ' · ' + stamp(r.at)) + '</small></div>'
    + story.slice(0, 3).map(line => '<p>' + esc(line) + '</p>').join('')
    + (story.length > 3 ? '<details><summary class="u3-dim">나머지 ' + (story.length - 3) + '줄</summary>' + story.slice(3).map(line => '<p>' + esc(line) + '</p>').join('') + '</details>' : '')
    + (changes.length ? '<div class="u3-changes" aria-label="변화">' + changes.map(line => chip(line, /[+]\d/.test(line) && /허기|갈증|피로|스트레스|통증/.test(line) ? 'warn' : /-\d/.test(line) && /체력/.test(line) ? 'bad' : '')).join('') + '</div>' : '')
    + '</section>';
}

/* ---------- 장면 모델: 강제 사건 > 도로·전투 > 진행 중인 이야기 > 장소 일과 ---------- */
function sceneModel(){
  const p = st.player, e = st.events;
  if (!p.alive || st.ending?.final){
    return { kind:'end', alert:true, kicker:p.alive ? '결말' : '사망', title:st.ending?.title || '여기서 생존이 끝났다', text:[st.ending?.text || p.injury || ''],
      choices:[go('new', '새 게임을 시작한다'), go('journal', '지나온 기록을 본다')], keepOrder:true, showAll:true };
  }
  if (e.crisis){
    return { kind:'crisis', alert:true, kicker:'긴급 상황', title:'긴급 상황', text:[safe(() => crisisText(), '')],
      choices:safe(() => crisisOptions(), []).map(o => act('crisisChoice', o.label, { c:o.c }, { sub:o.sub })), keepOrder:true };
  }
  if (e.combat) return combatScene();
  if (e.encounter) return encounterScene();
  if (e.night){
    const text = LEGACY.NIGHT_KINDS[e.night.kind];
    return { kind:'night', alert:true, kicker:'한밤중', title:text?.title || '한밤중의 일', text:[text?.body, e.night.info].filter(Boolean),
      choices:safe(() => nightOptions(), []).map(o => act('nightChoice', o.label, { c:o.c }, { reason:o.on ? '' : '현재 조건으로는 할 수 없습니다.' })), keepOrder:true };
  }
  if (e.current && STORY[e.current.id]){
    const node = STORY[e.current.id], ctx = e.current.ctx;
    return { kind:'event', kicker:'진행 중인 사건', title:safe(() => storyTitle(e.current), '사건'), text:[safe(() => node.body(ctx), '')],
      choices:safe(() => node.options(ctx), []).map((o, i) => act('storyChoice', o.label, { i }, { reason:safe(() => o.cond?.(ctx), '') || '' })), keepOrder:true, showAll:true };
  }
  if (p.travel || p.localTravel) return roadScene();
  if (st.ending && !st.ending.final){
    return { kind:'ending', kicker:'결말', title:st.ending.title, text:[st.ending.text], keepOrder:true, showAll:true,
      choices:[act('endingChoice', '이 결말을 기록하고 마친다', { c:'final' }), act('endingChoice', '살아가는 이야기를 계속한다', { c:'continue' })] };
  }
  if (view.route && ROUTES[view.route]) return routePlanScene(view.route);
  if (view.destination && view.destination !== p.loc.b && B[view.destination]?.city === p.loc.city) return movePlanScene(view.destination);
  const cards = safe(() => storyCards(), []) || [];
  const pinned = view.storyPin && cards.find(card => card.id === view.storyPin);
  const ongoing = cards.find(card => (st.mainStory?.chains?.[card.chain]?.history?.length || 0) > 0);
  const chosen = pinned || (ongoing && view.routineKey !== sceneKey() ? ongoing : null);
  if (chosen) return mainStoryScene(chosen, cards);
  return routineScene(cards);
}
function combatScene(){
  const battle = st.events.combat;
  const opponents = battle.enemies.filter(x => x.hp > 0);
  const weapon = safe(() => bestWeapon(), null);
  const name = weapon ? ITEMS[weapon]?.name : '맨손';
  const p = st.player;
  const options = [
    act('fight', '도주한다', { c:'flee' }), act('fight', '몸을 가린다', { c:'cover' }), act('fight', '밀쳐 거리를 벌린다', { c:'push' }),
    act('fight', name + '(으)로 공격한다', { c:'attack' }), act('fight', '방어 자세를 취한다', { c:'guard' }), act('fight', '강하게 공격한다', { c:'heavy' }),
    act('fight', '다른 쪽으로 유인한다', { c:'distract' }),
    ...['bandage', 'medkit'].filter(id => safe(() => nearby(id), 0)).map(id => act('fight', ITEMS[id].name + '을(를) 사용한다', { c:id }))
  ];
  for (const id of ['pistol', 'rifle']) if (safe(() => item2IsEquipped(id), false)) options.push(act('fight', ITEMS[id].name + '을(를) 사용한다', { c:id }));
  const nearest = opponents.length ? Math.min(...opponents.map(x => x.dist)) : null;
  const wear = weapon ? safe(() => item2Condition(weapon)) : null;
  return { kind:'combat', alert:true, kicker:'전투', title:'눈앞의 위협과 대치 중이다',
    text:[opponents.map(x => x.type + ' · 약 ' + num(x.dist) + 'm').join('\n'), ...battle.log.slice(0, 2).map(plain)].filter(Boolean),
    risk:{ title:'알려진 위험', note:'상대의 남은 힘과 다음 움직임은 알 수 없습니다.', lanes:[
      ['상대', opponents.length + '명', nearest != null ? '가장 가까운 거리 ' + num(nearest) + ' m' : ''],
      ['장착 무기', name, Number.isFinite(wear?.condition) ? '내구 ' + num(wear.condition, 0) : ''],
      ['내 체력', num(p.hp, 0) + ' / ' + (p.maxHp || 100), plural([p.bleeding > 0 ? '출혈 중' : '', p.pain > 30 ? '통증 ' + num(p.pain, 0) : ''])]] },
    choices:options, keepOrder:true };
}
function encounterScene(){
  const e = st.events.encounter;
  const option = (c, label, reason = '') => act('encChoice', label, { c }, { reason });
  const options = [option('observe', '먼저 움직임을 살핀다', e.observed ? '이미 살펴봤습니다.' : ''), option('hide', '숨어서 지나간다'),
    option('detour', '멀리 돌아서 지나간다'), option('retreat', '왔던 길로 물러난다')];
  if (e.kind === 'survivor' || e.kind === 'raider') options.unshift(option('talk', '멀리서 말을 건다'));
  if (e.kind === 'raider') options.push(option('give', '물자를 내준다'));
  if (e.kind === 'zombie') options.push(option('distract', '다른 쪽으로 유인한다', safe(() => nearby('bat'), 0) || safe(() => nearby('noisemaker'), 0) ? '' : '던질 물건이 없습니다.'));
  if (e.kind !== 'noise') options.push(option('fight', '맞선다'));
  return { kind:'encounter', alert:true, kicker:'조우', title:safe(() => encName(e), '조우'), text:[e.info || e.desc || '무언가가 길을 가로막았다.'],
    risk:{ title:'알려진 위험', note:e.observed ? '움직임을 살펴본 내용만 표시합니다.' : '아직 상대의 수와 상태를 확실히 모릅니다.', lanes:[
      ['상대', safe(() => encName(e), '미확인'), e.observed ? '살펴봄' : '미확인'], ['체력', num(st.player.hp, 0) + ' / ' + (st.player.maxHp || 100), ''],
      ['주변 소음', num(st.buildings[st.player.loc.b]?.noise || 0, 0), '높을수록 주의를 끈다']] },
    choices:options, keepOrder:true };
}
function roadScene(){
  const p = st.player, t = p.travel, m = carModel();
  if (!t){
    const local = p.localTravel;
    const carAtRoad = m.owned && m.reachable;
    const broken = carAtRoad && (st.vehicles.car.broken || st.vehicles.car.condition < 85);
    const progress = Math.round(safe(() => localProgress20(local), 0) * 100);
    return { kind:'road', kicker:'시내도로 · ' + progress + '%', title:'시내도로에서 멈췄다', art:'STATION',
      text:[B[local.from].name + '에서 ' + B[local.to].name + '(으)로 향하는 길이다. 이동을 ' + progress + '% 진행했다.' + (local.returning ? ' 지금은 출발지로 되돌아가는 중이다.' : ''),
        carAtRoad ? '곁에 세워 둔 차량이 있다. 상태 ' + num(st.vehicles.car.condition, 0) + '%' + (st.vehicles.car.broken ? ' · 고장' : '') + '.' : ''].filter(Boolean),
      vehicle:carAtRoad,
      choices:[...(broken ? [act('repairCar', '차량을 수리한다', {}, { reqs:repairFactors(), sub:'성공 여부는 정비 기술·부품·도움에 따라 달라진다' })] : []),
        ...(carAtRoad && local.mode === 'walk' ? [act('takeLocalCar', '세워 둔 차에 다시 탄다')] : []),
        act('resumeLocal', local.returning ? '출발지로 계속 돌아간다' : '이동을 계속한다'), act('retreatLocal', '출발지로 돌아간다'),
        ...(local.mode === 'walk' ? [] : [act('walkLocal', '이동수단을 두고 걷는다')])], keepOrder:true, alert:true };
  }
  const road = ROUTES[t.rid];
  const e = st.events.travelEvent;
  const progress = safe(() => wpName(t.rid, t.km), '') + ' · ' + num(t.km) + ' / ' + road.km + ' km';
  const carAtRoad = m.owned && m.reachable;
  const carNeedsRepair = carAtRoad && (st.vehicles.car.broken || st.vehicles.car.condition < 85);
  const recoverCar = carAtRoad && t.mode !== 'car';
  const repair = label => act('repairCar', label, {}, { reqs:repairFactors(), sub:'성공 여부는 정비 기술·부품·도움에 따라 달라진다' });
  const intel = safe(() => routeIntel(t.rid), null);
  const base = { kind:'road', art:'STATION', vehicle:carAtRoad, keepOrder:true, alert:!!e,
    facts:[['', modeLabel(t.mode)], ['', cityName(t.to) + ' 방면'], intel ? [intel.stale ? 'warn' : '', '도로 정보 ' + intel.label + ' · ' + intel.age] : null].filter(Boolean) };
  if (!e){
    return { ...base, kicker:'도시 간 이동', title:road.name, text:[progress, carAtRoad && t.mode !== 'car' ? '세워 둔 차량이 이 지점에 있다. 상태 ' + num(st.vehicles.car.condition, 0) + '%.' : ''].filter(Boolean),
      choices:[...(carNeedsRepair ? [repair('차량을 응급 수리한다')] : []), ...(recoverCar ? [act('takeCar', '차량에 다시 탄다')] : []),
        act('travelStep', '다음 지점까지 이동한다'), act('travelTurnBack', '되돌아간다'), act('travelRest', '길가에서 휴식한다'), act('drink', '물을 마신다')] };
  }
  const option = (c, label, args = {}, reason = '') => act('travelChoice', label, { c, ...args }, { reason });
  const detours = () => safe(() => detourOptions(), []).filter(link => link.known).map(link => option('detour', ROUTES[link.other].name + '(으)로 우회한다', { to:link.other }));
  let choices;
  switch (e.kind){
    case 'checkpoint': choices = [option('cp_pass', '검문을 받는다'), option('observe', '주변을 살핀다')]; if (e.offerQuarantine) choices.push(option('quarantine', '격리 검사를 받는다')); break;
    case 'closed': choices = [option('closed_pass', '통행증을 제시한다', {}, hasItem('pass') ? '' : '임시 통행증이 필요합니다.'), option('observe', '우회로를 찾는다'), ...detours()]; break;
    case 'block': choices = t.mode === 'car' ? [option('block_clear', '장애물을 치운다'), option('offroad', '갓길로 돌아간다'), option('walkpast', '차를 두고 걸어서 통과한다')] : [option('walkpast', '걸어서 통과한다')]; choices.push(...detours()); break;
    case 'snow': choices = [option('walkpast', '걸어서 이동한다'), option('wait', '제설을 기다린다', { min:120 }), ...detours()]; break;
    case 'fuel': choices = [option('gascan', '예비 연료를 보충한다', {}, safe(() => nearby('gas'), 0) ? '' : '예비 연료가 없습니다.'), option('siphon', '주변에서 연료를 찾는다'), act('abandonCar', '차를 두고 걷는다')]; break;
    case 'breakdown': choices = [repair('응급 수리를 시도한다'), act('abandonCar', '차를 두고 걷는다'), option('wait', '도움을 기다린다', { min:60 })]; break;
    case 'convoy': choices = [option('wait', '행렬에서 기다린다', { min:90 }), option('offroad', '갓길로 빠져나간다'), ...detours()]; break;
    case 'accident': choices = [option('help', '부상자를 돕는다'), option('ignore', '지나간다'), option('wait', '견인을 기다린다', { min:40 })]; break;
    default: choices = [option('help', '도움을 준다'), option('observe', '상황을 살핀다'), option('ignore', '지나간다')];
  }
  if (carNeedsRepair && e.kind !== 'breakdown') choices.unshift(repair('차량을 응급 수리한다'));
  if (recoverCar) choices.unshift(act('takeCar', '차량에 다시 탄다'));
  choices.push(act('travelTurnBack', '왔던 길을 되돌아간다'));
  return { ...base, kicker:'도로 위 상황', title:safe(() => travelEventTitle(e), '도로 위 상황'), text:[progress], choices };
}
function moveFacts(dest){
  const facts = [['', '직선 약 ' + num(safe(() => distKm(st.player.loc.b, dest), 0)) + ' km']];
  const danger = knownDanger(dest);
  if (danger) facts.push([danger.value >= 35 ? 'bad' : danger.value >= 15 ? 'warn' : 'ok', '위험 추정 ' + dangerWord(danger.value) + ' · ' + danger.age + ' · ' + danger.source]);
  else if (st.world.started) facts.push(['warn', '최근 위험 정보 없음']);
  if (st.vehicles.car.at?.b === dest) facts.push(['', '내 차량이 그곳에 있음']);
  return facts;
}
function moveChoices(dest){
  return ['car', 'bike', 'walk'].map(mode => {
    const args = { b:dest, mode };
    const reason = reasonFor({ id:'moveTo', args });
    let sub = '';
    if (mode === 'car' && st.vehicles.car.owned && !reason){
      const plan = safe(() => intraPlan(dest, 'car'));
      if (plan) sub = (st.vehicles.car.kind === 'ev' ? '주행 배터리 ' : '연료 ') + num(plan.fuel) + ' ' + energyUnit20() + ' 사용 · 남은 ' + num(energy20()) + ' ' + energyUnit20();
    }
    if (mode === 'walk' && st.world.started) sub = '걷는 동안 피로와 조우 위험이 커진다';
    return act('moveTo', modeLabel(mode) + (mode === 'walk' ? '로 걷는다' : '(으)로 이동한다'), args, { sub, reason });
  });
}
function movePlanScene(dest){
  const here = B[st.player.loc.b], target = B[dest];
  return { kind:'plan', kicker:'이동 계획', title:target.name + '(으)로 이동', art:target.img,
    text:[here.name + '에서 출발한다. 어느 수단을 이용할까?', target.desc].filter(Boolean), facts:moveFacts(dest),
    choices:[...moveChoices(dest), go('clear-travel', '계획을 접고 현재 장소에 머문다')], keepOrder:true, showAll:true };
}
function routeChoices(rid){
  return ['car', 'bike', 'walk'].map(mode => {
    const args = { rid, mode };
    const reason = reasonFor({ id:'depart', args });
    let sub = '';
    if (mode === 'car' && st.vehicles.car.owned && !reason) sub = (st.vehicles.car.kind === 'ev' ? '주행 배터리 ' : '연료 ') + '약 ' + num(safe(() => energyCost20(ROUTES[rid].km, ROUTES[rid].kind), 0)) + ' ' + energyUnit20() + ' 필요 · 보유 ' + num(energy20()) + ' ' + energyUnit20();
    return act('depart', modeLabel(mode) + '로 출발한다', args, { sub, reason });
  });
}
function routeFacts(rid){
  const road = ROUTES[rid], intel = safe(() => routeIntel(rid), null);
  const facts = [['', road.km + ' km · ' + (ROUTE_KIND[road.kind]?.label || road.kind)], [road.car ? '' : 'warn', road.car ? '차량 통행 가능' : '도보·자전거 전용']];
  if (intel) facts.push([intel.status === 'open' ? 'ok' : intel.status === 'unknown' ? 'warn' : 'bad', intel.label + ' · ' + intel.age + (intel.source ? ' · ' + intel.source : '') + (intel.stale ? ' · 오래된 정보' : '')]);
  if (intel?.detail && intel.detail !== '특이사항 없음') facts.push(['warn', intel.detail]);
  return facts;
}
function routePlanScene(rid){
  const road = ROUTES[rid], here = st.player.loc.city, other = road.a === here ? road.b : road.a;
  return { kind:'plan', kicker:'도시 간 이동 계획', title:cityName(other) + '(으)로 출발', art:'STATION', text:[road.name + ' · ' + road.km + ' km'],
    facts:routeFacts(rid), choices:[...routeChoices(rid), go('clear-travel', '계획을 접고 현재 장소에 머문다')], keepOrder:true, showAll:true };
}
function mainStoryScene(card, cards){
  const others = cards.filter(c => c.id !== card.id);
  return { kind:'story', kicker:'이야기 · ' + card.stage + ' / 4 단계', title:card.title, text:[card.body], keepOrder:true, showAll:true,
    note:'선택의 결과는 미리 공개되지 않습니다. 화면에는 이미 알고 있는 조건과 걸리는 시간만 표시합니다.',
    stories:others.map(c => ({ name:c.title, sub:c.stage + '/4 단계', action:go('story-card', '이야기 보기', c.id) })),
    choices:[...card.choices.map(ch => act('mainStoryChoice', ch.label, ch.args, { reason:ch.reason || '', minutes:ch.minutes, story:true, reqs:storyReqs(ch.args) })),
      go('routine-mode', '이 장소의 평소 일을 먼저 본다')] };
}
function routineFacts(){
  const p = st.player, bid = p.loc.b, bs = st.buildings[bid], facts = [['', weatherText()]];
  const job = jobInfo();
  if (job && job.place === bid && !st.world.started){
    const paid = st.work.paid[dayOf()];
    facts.push([paid != null ? 'ok' : '', '근무 ' + pad2(job.hours[0]) + ':00–' + pad2(job.hours[1]) + ':00' + (paid != null ? ' · 오늘 정산 ' + won(paid) : st.work.minutes[dayOf()] ? ' · 오늘 ' + durText(st.work.minutes[dayOf()]) : '')]);
  }
  if (bs.stock){ const why = safe(() => shopReason(bid), null); facts.push([why ? 'bad' : 'ok', why || '영업 중 · ' + shopLabel(bs.shopMode)]); }
  const base = baseHere();
  if (base){
    const f = powerFlow(base);
    facts.push([f.grid ? 'ok' : f.supplying === 'none' ? 'bad' : 'warn', '전기 ' + (f.grid ? '정상' : f.supplying === 'none' ? (f.loadW ? '정전' : '정전 · 켜진 기기 없음') : sourceLabel(f.supplying))]);
    facts.push(['water', '식수 ' + num(base.water) + ' L'], ['', '실내 ' + num(base.temp, 0) + '℃']);
  }
  const danger = knownDanger(bid);
  if (danger) facts.push([danger.value >= 35 ? 'bad' : danger.value >= 15 ? 'warn' : 'ok', '위험 추정 ' + dangerWord(danger.value) + ' · ' + danger.age]);
  const people = safe(() => npcVisibleHere(), []);
  if (people.length) facts.push(['', '이곳: ' + people.map(n => npcLabel(n.id)).join(', ')]);
  const promise = st.life?.appointments?.[dayOf()];
  if (promise?.status === 'planned') facts.push(['warn', '약속 18:00 · ' + (B[promise.where]?.name || '') + ' · ' + npcLabel(promise.npc)]);
  return facts;
}
function routineScene(cards){
  const p = st.player, bid = p.loc.b, place = B[bid], bs = st.buildings[bid], started = st.world.started;
  const routine = safe(() => routineCards(), null) || { title:place.name, actions:[] };
  const fresh = !started && dayOf() === 0 && bid === 'HOME' && !st.lastResult;
  const needs = urgentNeeds();
  const choices = [];
  if (needs.thirst) choices.push(act('drink', '물을 마신다', {}, { urgent:true }));
  if (needs.hunger) choices.push(act('eat', '먹을 것을 먹는다', {}, { urgent:true }));
  if (needs.fatigue) choices.push(act('sleep', '잠을 잔다', { hours:8 }, { urgent:true, cost:'8시간' }));
  if (st.events.sleepLeft > 0) choices.push(act('sleep', '남은 잠을 이어 잔다', { resume:true }, { cost:durText(st.events.sleepLeft), lead:true }));
  if (bs.stock) choices.push(go('market', '상점에서 물건을 고른다', null, { sub:safe(() => shopReason(bid), null) || ('영업 중 · ' + (cardOK(place.city) ? '카드·현금 결제' : '현금만 가능')), lead:true }));
  for (const a of routine.actions || []) choices.push(act(a.id, a.label, a.args || {}));
  if (!started){
    if (hourOf() >= 18 && bid !== 'HOME' && B.HOME.city === place.city) choices.push(act('moveTo', '집으로 돌아간다', { b:'HOME', mode:preferredMode20() }));
    if (bid === 'HOME' && hourOf() >= 18) choices.push(act('sleep', '하루를 마치고 잠을 잔다', { hours:8 }, { cost:'8시간' }));
    choices.push(act('rest', '잠시 쉰다', { hours:1 }, { cost:'1시간' }));
  } else {
    if (!bs.surveyed) choices.push(act('survey', '현장을 조사한다'));
    choices.push(act('drink', '물을 마신다'), act('eat', '먹을 것을 먹는다'),
      act('sleep', '잠을 잔다', { hours:8 }, { cost:'8시간', sub:'수면 안전도 ' + safe(() => sleepSafety(), '?') + '/100' }), act('rest', '잠시 쉰다', { hours:1 }, { cost:'1시간' }));
    choices.push(...(safe(() => item2WorldActions(), []) || []).map(c => ({ ...c })));
    if (groupHere()) choices.push(go('barter', '생존자들과 물자를 바꾼다'));
    choices.push(go('craft', '지닌 물자로 장비를 만든다'));
  }
  const daily = !started ? safe(() => world2DailyHere(), null) : null;
  const leads = daily ? [{ label:'지금 이곳에서', name:daily.title, action:go('daily', '살펴본다', daily.id) }] : [];
  const stories = cards.map(c => ({ name:c.title, sub:c.stage > 1 ? c.stage + '/4 단계 · 이어서 진행' : '새로운 이야기 · ' + c.choices.length + '가지 선택', action:go('story-card', '이야기 보기', c.id) }));
  return { kind:'routine', kicker:started ? '생존' : '일상', title:routine.title || place.name, art:place.img,
    text:fresh ? [st.mono.text || place.desc] : [place.desc].filter(Boolean), mono:fresh ? '' : sceneMono(), facts:routineFacts(), leads, stories, choices };
}

/* ---------- 이야기 화면 ---------- */
const FORCED = new Set(['crisis', 'combat', 'encounter', 'night', 'end']);
function contextChipsHTML(scene){
  if (FORCED.has(scene.kind)) return '';   // 강제 사건 중에는 선택에 집중시킨다 (메뉴·HUD는 그대로 사용 가능)
  const p = st.player, bid = p.loc.b, chips = [];
  const travelling = onRoad();
  if (!travelling) chips.push(['travel', '', '이동·지도', 0]);
  chips.push(['news', '', '통신·뉴스', unreadNews()]);
  if (!travelling && scene.kind !== 'crisis'){
    const people = safe(() => npcVisibleHere().length, 0);
    if (people) chips.push(['people', '', '사람들', people]);
    if (st.world.started || st.buildings[bid].surveyed) chips.push(['search', '', '건물 조사', 0]);
    const rooms = Object.values(st.buildings[bid].rooms);
    if (rooms.some(room => room.facs.length && (room.visited || st.buildings[bid].surveyed))) chips.push(['facilities', '', '장소 설비', 0]);
    if (baseHere()){ chips.push(['panel', 'home', st.world.started && baseHere().designated ? '거점 관리' : '집 관리', 0]); chips.push(['panel', 'power', '전기·수도', 0]); }
  }
  if (st.vehicles.car.owned) chips.push(['panel', 'vehicle', '차량', 0]);
  chips.push(['tab', 'inventory', '인벤토리', 0]);
  return '<div class="u3-context ' + (scene.placement || '') + '" aria-label="이곳에서 볼 수 있는 것">' + chips.map(([action, value, label, count]) => '<button type="button" data-action="' + action + '"'
    + (value ? ' data-value="' + value + '"' : '') + '>' + esc(label) + (count ? ' <b>' + count + '</b>' : '') + '</button>').join('') + '</div>';
}
function riskHTML(risk){
  if (!risk) return '';
  return '<section class="u3-risk" aria-label="' + esc(risk.title) + '"><span class="u3-kicker">' + esc(risk.title) + '</span><div class="u3-risk-lanes">'
    + risk.lanes.map(([label, value, sub]) => '<article><small>' + esc(label) + '</small><strong>' + esc(value) + '</strong>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</article>').join('')
    + '</div>' + (risk.note ? '<p class="u3-dim" style="margin-top:8px;font-size:.8rem">' + esc(risk.note) + '</p>' : '') + '</section>';
}
function roadStripHTML(){
  // 도로 위 위치를 실제 경로 데이터(ROUTES.wp, 현재 km, 차량 위치)로 그린다.
  const p = st.player, car = st.vehicles.car;
  const mark = (cls, x, text) => '<span class="' + cls + '" style="--x:' + Math.max(0, Math.min(100, x)).toFixed(2) + '%">' + esc(text) + '</span>';
  if (p.travel){
    const t = p.travel, road = ROUTES[t.rid];
    const at = km => km / road.km * 100;
    const carHere = car.owned && car.at?.rid === t.rid;
    const from = t.dir === 1 ? road.wp[0][1] : road.wp[road.wp.length - 1][1];
    const to = t.dir === 1 ? road.wp[road.wp.length - 1][1] : road.wp[0][1];
    return '<div class="u3-road" role="img" aria-label="' + esc(road.name + ' ' + num(t.km) + ' / ' + road.km + ' km 지점' + (carHere ? ', 차량 ' + num(car.at.km) + ' km 지점' : '')) + '">'
      + '<div class="u3-road-track"><div class="u3-road-line"><i style="--pct:' + at(t.km).toFixed(2) + '%"></i></div>'
      + road.wp.map(([km]) => '<span class="u3-road-tick" style="--x:' + at(km).toFixed(2) + '%"></span>').join('')
      + mark('u3-road-me', at(t.km), t.dir === 1 ? '나 →' : '← 나') + (carHere ? mark('u3-road-car', at(car.at.km), t.mode === 'car' ? '탑승' : '내 차') : '') + '</div>'
      + '<div class="u3-road-ends"><span>' + esc(road.wp[0][1]) + '</span><span class="u3-road-now">' + esc(safe(() => wpName(t.rid, t.km), '')) + ' · ' + esc(from) + ' → ' + esc(to) + '</span><span>' + esc(road.wp[road.wp.length - 1][1]) + '</span></div></div>';
  }
  const l = p.localTravel;
  if (!l) return '';
  const progress = safe(() => localProgress20(l), 0) * 100;
  const carHere = car.owned && car.at?.local && car.at.from === l.from && car.at.to === l.to;
  return '<div class="u3-road" role="img" aria-label="' + esc(B[l.from].name + '에서 ' + B[l.to].name + '까지 ' + num(progress, 0) + '% 지점') + '">'
    + '<div class="u3-road-track"><div class="u3-road-line"><i style="--pct:' + progress.toFixed(2) + '%"></i></div>'
    + mark('u3-road-me', progress, l.returning ? '← 나' : '나 →') + (carHere ? mark('u3-road-car', car.at.progress * 100, l.mode === 'car' ? '탑승' : '내 차') : '') + '</div>'
    + '<div class="u3-road-ends"><span>' + esc(B[l.from].name) + '</span><span class="u3-road-now">시내도로 · ' + num(l.km * progress / 100) + ' / ' + num(l.km) + ' km</span><span>' + esc(B[l.to].name) + '</span></div></div>';
}
function vehicleStripHTML(){
  const m = carModel();
  if (!m.owned) return '';
  return '<section class="u3-note' + (m.fault ? ' is-bad' : '') + '" style="margin-top:12px"><strong>차량 · ' + esc(m.label) + '</strong> — ' + esc(m.where)
    + ' · ' + esc((m.ev ? '주행 배터리 ' : '연료 ') + num(m.energy) + ' ' + m.unit) + ' · 상태 ' + num(m.car.condition, 0) + '%'
    + '<div class="u3-btns" style="margin-top:8px">' + btn('차량 진단 보기', 'panel', 'vehicle', 'is-small') + '</div></section>';
}
function storyView(){
  const scene = sceneModel();
  const place = B[st.player.loc.b];
  const art = scene.art !== undefined ? scene.art : place.img;
  const src = art ? imageSource(art) : '';
  const tag = { end:['bad', '종료'], crisis:['bad', '긴급'], combat:['bad', '전투'], encounter:['bad', '조우'], night:['bad', '한밤중'], event:['warn', '사건'],
    road:['warn', '이동 중'], plan:['', '계획'], story:['warn', '이야기'], ending:['warn', '결말'], routine:['ok', st.world.started ? '생존' : '일상'] }[scene.kind] || ['', ''];
  const arranged = arrange(scene.choices || [], { alert:scene.alert, keepOrder:scene.keepOrder, showAll:scene.showAll });
  view.lastSceneKey = sceneKey();
  return '<div class="u3-scene-meta"><span class="u3-kicker">' + esc(scene.kicker || '') + '</span>' + (tag[1] && tag[1] !== scene.kicker ? chip(tag[1], tag[0]) : '') + '<span>' + esc(hereName()) + '</span></div>'
    + '<article class="u3-scene' + (scene.alert ? ' is-alert' : '') + '" aria-labelledby="u3-scene-title">'
    + (scene.kind === 'road' ? roadStripHTML() : src ? '<div class="u3-scene-art"><img src="' + esc(src) + '" alt="" decoding="async"><span class="u3-scene-place">' + esc(cityName(st.player.loc.city) + ' · ' + place.name) + '</span></div>' : '')
    + '<div class="u3-scene-copy"><h1 id="u3-scene-title" tabindex="-1">' + esc(scene.title) + '</h1><div class="u3-scene-text">'
    + (scene.text || []).filter(Boolean).map(t => '<p>' + esc(plain(t)) + '</p>').join('')
    + (scene.mono ? '<p class="u3-mono-line">' + esc(scene.mono) + '</p>' : '') + '</div>'
    + (scene.facts?.length ? '<div class="u3-scene-facts">' + scene.facts.map(([tone, text]) => chip(text, tone)).join('') + '</div>' : '')
    + (scene.note ? '<p class="u3-dim" style="margin-top:12px;font-size:.82rem">' + esc(scene.note) + '</p>' : '')
    + (scene.leads || []).map(lead => '<div class="u3-banner"><div><small>' + esc(lead.label) + '</small><strong>' + esc(lead.name) + '</strong></div>'
      + btn(lead.action.label, lead.action.open, lead.action.value, 'is-small') + '</div>').join('')
    + contextChipsHTML({ ...scene, placement:'is-in-card' }) + '</div></article>'
    + riskHTML(scene.risk) + (scene.vehicle ? vehicleStripHTML() : '')
    + messageHTML() + (FORCED.has(scene.kind) ? '' : resultHTML())
    + '<p class="u3-choices-label">' + (FORCED.has(scene.kind) ? '지금 바로 정해야 한다' : '무엇을 할까') + '</p>' + choicesHTML(arranged.primary)
    + (FORCED.has(scene.kind) ? resultHTML() : '')
    + (scene.stories?.length ? '<section class="u3-leads" aria-labelledby="u3-leads-title"><h2 id="u3-leads-title">이곳의 이야기</h2>' + scene.stories.map(s => '<div class="u3-lead"><div><strong>' + esc(s.name) + '</strong><small>' + esc(s.sub) + '</small></div>'
      + btn(s.action.label, s.action.open, s.action.value, 'is-small') + '</div>').join('') + '</section>' : '')
    + moreHTML(arranged.rest) + contextChipsHTML({ ...scene, placement:'is-after' });
}
