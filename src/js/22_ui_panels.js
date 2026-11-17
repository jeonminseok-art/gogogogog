/* ===================== 패널: 탐험 · 시설 · 거점 · 제작 · 인벤토리 · 신체 · 상점 · 통신 · 인물 · 수첩 · 목표 · 일지 · 설정 ===================== */
function needHere(){ return st.player.travel ? '<div class="v7-warning">이동 중에는 사용할 수 없다.</div>' : null; }

/* ---------- 건물 탐험 ---------- */
MODALS.explore = { title:() => '탐험 — ' + B[st.player.loc.b].name, kicker:'BUILDING → FLOOR → ROOM → OBJECT',
  html(){
    const nh = needHere(); if (nh) return nh;
    const bid = st.player.loc.b, bs = st.buildings[bid], d = B[bid], r = curRoom();
    let h = '<div class="v8-guide"><b>조사</b>는 정보만 얻고(위험 점검·구역 탐색·상태 조사), <b>수색</b>은 수납을 열어 물품을 찾고, <b>회수</b>로 실제로 가져간다. 한 번 수색한 곳의 물품은 다시 생기지 않는다.</div>';
    h += '<div class="btnrow">' + btn('👁 현장 조사', 'survey', {}, '건물 구조·시설·위험 개요 (10분)') + (bs.surveyed ? btn('🧱 구조 확인', 'structure', {}, '단열·굴뚝·거점 적합성 (25분)') : '') + '</div>';
    const floors = [...new Set(Object.values(bs.rooms).map(x => x.floor))];
    h += '<div class="floors">' + floors.map(f => '<div class="floor"><div class="floor-chip">' + esc(f) + '</div><div class="roomrow">' + Object.values(bs.rooms).filter(x => x.floor === f).map(x => {
      const status = x.secured ? '⌂ 확보' : !x.visited ? '미방문' : !x.investigated ? '위험 미확인' : x.infected ? '🧟 ' + x.infected : x.hazard ? '⚠ ' + x.hazard.name : x.explored ? '✓ 탐색됨' : '점검됨';
      const cls = (r && r.id === x.id ? 'sel ' : '') + (x.investigated && x.infected ? 'bad' : x.secured ? 'good' : '');
      return '<button class="room ' + cls + '" data-act="enterRoom" data-args="' + J({ room:x.id }) + '"><b>' + esc(x.name) + '</b><small>' + esc(status) + (x.facs.length ? ' · ⚙' + x.facs.length : '') + '</small></button>'; }).join('') + '</div></div>').join('') + '</div>';
    if (!r) return h + '<p class="mini-note">방을 선택해 들어가라. 처음 들어가는 방은 시간이 더 걸리고, 사태 이후에는 감염자와 마주칠 수 있다.</p>';
    h += '<div class="roompanel"><div class="section-tools"><strong>' + esc(r.floor + ' / ' + r.name) + '</strong>' + btn('← 구역에서 나오기', 'leaveRoom') + '</div>';
    h += '<div class="btnrow">' + btn('⚠ 위험 점검', 'investigateRoom', { room:r.id }, '감염자·위험 요소 확인 (10분)') + btn('🔦 구역 탐색', 'exploreRoom', { room:r.id }, '모든 수납·설비 확인 (15분)') +
      (r.hazard && r.hazardKnown ? btn('🛠 ' + r.hazard.name + ' 처리', 'fixHazard', { room:r.id }, r.hazard.min + '분') : '') +
      (r.investigated && r.infected ? btn('📢 감염자 유인', 'lure', { room:r.id }, '소음 유인기 또는 경보 설비') : '') +
      (st.npcs.soo.missing && st.npcs.soo.story.room === r.id ? btn('🫂 이수진 구출', 'rescue', {}, '복도의 감염자를 처리해야 한다', { cls:'primary' }) : '') + '</div>';
    if (r.facs.length) h += '<div class="facrow">⚙ 이 구역의 시설: ' + r.facs.map(f => '<button class="chip" data-open="facilities" data-p="' + J({ f }) + '">' + esc(FAC[f].name) + '</button>').join('') + '</div>';
    h += '<div class="objgrid">' + r.objects.map(oid => { const o = bs.objects[oid]; const loot = Object.entries(o.loot).filter(([, q]) => q > 0);
      const st2 = o.locked ? '🔒 잠김' : o.powered && !powered(bid) ? '⚡ 전원 필요' : o.searched ? (loot.length ? '📦 물품 있음' : '✓ 비어 있음') : o.inspected ? '◌ 미수색' : '? 미확인';
      let b2 = btn('👁 상태 조사', 'inspectObject', { obj:oid }, '3분 · 획득 없음');
      if (o.locked) b2 += btn('🔑 열쇠', 'unlock', { obj:oid, how:'key' }, o.key ? ITEMS[o.key].name : '') + btn('🛠 쇠지렛대', 'unlock', { obj:oid, how:'crowbar' }, '큰 소음·손상') + btn('🔧 정비 개방', 'unlock', { obj:oid, how:'tool' }, '공구함·정비 Lv.4');
      else if (!o.searched) b2 += btn('📦 수색', 'searchObject', { obj:oid }, '20분 · 물품 발견');
      const lootH = o.searched && loot.length ? '<div class="lootline">' + loot.map(([k, q]) => '<button data-act="takeLoot" data-args="' + J({ obj:oid, item:k }) + '">' + esc(ITEMS[k].name) + ' ×' + q + ' 회수</button>' + (q > 1 ? '<button data-act="takeLoot" data-args="' + J({ obj:oid, item:k, all:true }) + '">모두</button>' : '')).join('') + '</div>' : '';
      return '<div class="obj"><h4>▸ ' + esc(o.name) + '</h4><small>' + st2 + (o.condition < 100 ? ' · 상태 ' + o.condition + '%' : '') + '</small><div class="btnrow">' + b2 + '</div>' + lootH + '</div>'; }).join('') + '</div></div>';
    return h;
  } };

/* ---------- 특화 시설 ---------- */
const FAC_OPS = { door:[['toggle','열기/닫기'],['manual','수동 조작']], tv:[['watch','방송 시청']], tap:[], heat:[['toggle','켜기/끄기']], cctv:[['view','화면 확인']], alarm:[['lure','경보 송출 (유인)']], gen:[['fuel','연료 5L 보충'],['toggle','가동/정지']],
  supply:[['take','열고 확보'],['force','강제 개방']], radio:[['listen','교신 청취']], lookout:[['observe','관측']], pump:[['refuel','주유 10L']], carsvc:[['service','차량 정비']], water:[['collect','원수 확보']], garden:[['plant','파종'],['water','물주기'],['harvest','수확']],
  woodpile:[['chop','장작 패기 (60분)']], preserve:[['can','병조림 만들기']], treat:[['treat','치료']], records:[['read','기록 열람']], fridge:[['take','약품 꺼내기']], hydro:[['repair','설비 복구'],['toggle','가동/정지']],
  damlevel:[['check','수위·공급 확인']], damgate:[['maintain','수문·여과 점검']], desk:[['register','보호시설 등록']], ration:[['receive','배급 받기']], busboard:[['check','안내판 확인'],['board','대피 버스 탑승']], server:[['download','자료 내려받기']], safegate:[['enter','접수·검사 받기']], stove:[] };
function facStatus(fid){
  const bid = st.player.loc.b, f = st.buildings[bid].fac[fid], F = FAC[fid], b = st.bases[bid];
  return { door:() => f.closed ? '🔒 폐쇄' : '🔓 개방', gen:() => (f.on ? '가동 중' : '정지') + ' · 연료 ' + r1(f.fuel) + 'L', supply:() => f.taken ? '비었음' : '미개봉', garden:() => f.planted ? '재배 중 · 수확 ' + (now() >= f.ready ? '가능' : stamp(f.ready)) : '빈 밭', fridge:() => '보관 약품 ' + f.stock + (f.unpoweredHours > 0 ? ' · 전원 끊김 ' + f.unpoweredHours + '시간' : ''),
    hydro:() => f.repaired ? (f.on ? '가동' : '정지') : '고장', stove:() => b ? '장작 ' + r1(b.stove.wood) + 'kg · ' + (b.stove.on ? '점화' : '꺼짐') + ' · 그을음 ' + Math.round(b.stove.soot) : '거점 확보 필요', pump:() => '저장탱크 ' + Math.round(f.tank ?? 1800) + 'L' }[F.kind]?.() || '';
}
MODALS.facilities = { title:() => '장소 특화 시설 — ' + B[st.player.loc.b].name, kicker:'LOCATION-SPECIFIC FACILITIES',
  html(params){
    const nh = needHere(); if (nh) return nh;
    const bid = st.player.loc.b, bs = st.buildings[bid]; const pw = buildingPower(bid);
    const all = Object.values(bs.rooms).flatMap(r => r.facs.map(f => [f, r]));
    if (!all.length) return '<div class="v7-lead">이 장소에는 별도로 조작할 시설이 없다.</div>';
    let h = '<div class="v7-lead">⚡ 건물 전원: <b>' + esc(pw.source) + '</b>' + (pw.any ? '' : ' — 전기가 필요한 시설은 작동하지 않는다. 발전기·축전지를 확보하라.') + '<br>시설은 해당 방에 들어가야 조작할 수 있고, 감염자가 있는 방에서는 조작할 수 없다.</div><div class="v7-fac-grid">';
    for (const [fid, r] of all){
      const F = FAC[fid]; const ops = FAC_OPS[F.kind] || [];
      const inRoom = st.player.loc.room === r.id || bid === 'HOME';
      h += '<div class="v7-fac-card ' + (params.f === fid ? 'v06focus' : '') + '"><h3>' + esc(F.name) + '</h3><small>구역: ' + esc(r.floor + ' ' + r.name) + (F.power ? ' · ⚡ 전원 필요' : '') + '</small><p>' + esc(facStatus(fid)) + '</p>';
      if (!inRoom) h += btn('🚪 ' + r.name + '(으)로 이동', 'enterRoom', { room:r.id });
      if (F.kind === 'stove') h += st.bases[bid]?.designated ? obtn('🔥 난로 관리 (거점 화면)', 'base') : '<small class="amber">이 건물을 거점으로 확보해야 사용할 수 있다.</small>';
      else if (F.kind === 'tap') h += '<small>[거점 → 수돗물 저장]에서 사용</small>';
      h += '<div class="v7-fac-buttons">' + ops.filter(([op]) => !(op === 'manual' && !F.manual)).map(([op, label]) => btn(label, 'fac', { f:fid, op })).join('') + '</div></div>';
    }
    return h + '</div>';
  } };

/* ---------- 거점 ---------- */
MODALS.base = { title:() => '거점 — ' + B[st.player.loc.b].name, kicker:'BASE CLAIM & OPERATIONS',
  html(){
    const nh = needHere(); if (nh) return nh;
    const bid = st.player.loc.b, d = B[bid], bs = st.buildings[bid], b = st.bases[bid];
    let h = '';
    if (!st.world.started){
      h += '<div class="v9-locked"><h3>🏠 아직은 평범한 일상</h3><p>지금은 출근하고 장을 보는 평상시다. 건물을 생존 거점으로 확보하는 것은 감염 사태가 실제로 시작된 뒤에만 가능하다.</p>' + (bid === 'HOME' ? '<p>다만 자택에는 구입한 설비(식수 탱크·정수기·축전지·태양광 등)를 미리 설치해 둘 수 있다.</p>' : '') + '</div>';
      if (bid === 'HOME') h += baseOps(st.bases.HOME);
      return h;
    }
    if (!d.base) return '<div class="v9-guide">이 건물은 장기 거점으로 쓰기 어렵다. 다른 장소를 찾아라.</div>';
    const rooms = Object.values(bs.rooms); const target = st.ui.claimRoom && bs.rooms[st.ui.claimRoom] ? bs.rooms[st.ui.claimRoom] : rooms.find(r => !r.secured) || rooms[0];
    if (!b?.designated || rooms.some(r => !r.secured)){
      h += '<div class="v9-guide"><h3>⌂ 구역 확보 절차 — ' + esc(d.name) + '</h3><p>건물 전체를 한 번에 확보할 필요는 없다. 구역(방)을 하나씩 확보하면 그 구역의 시설을 거점 기능으로 쓸 수 있다.</p></div>';
      h += '<div class="chips">' + rooms.map(r => '<button class="chip ' + (r.id === target.id ? 'sel' : '') + (r.secured ? ' good' : '') + '" data-set="' + J({ claimRoom:r.id }) + '">' + esc(r.floor + ' ' + r.name) + (r.secured ? ' ✓' : '') + '</button>').join('') + '</div>';
      const steps = bid === 'HOME' ? [['현장 조사', true], ['구조 확인', true], ['내부 위험 점검', true], ['최초 구역 탐험', true], ['위험 요소 제거', true], ['정리·청소', true], ['점유 상태 확인', true], ['확보', !!b?.designated]] : claimSteps(bid, target.id);
      h += '<div class="v9-step-list">' + steps.map(([l, ok], i) => '<div class="' + (ok ? 'done' : '') + '"><b>' + (ok ? '✓' : '○') + ' ' + (i + 1) + '. ' + l + '</b><small>' + (ok ? '완료' : '미완료') + '</small></div>').join('') + '</div>';
      h += '<div class="btnrow">' + btn('① 현장 조사', 'survey') + btn('② 구조 확인', 'structure') + '<button class="abtn" data-act="enterRoom" data-args="' + J({ room:target.id }) + '"><b>🚪 ' + esc(target.name) + ' 들어가기</b></button>' +
        btn('③ 위험 점검', 'investigateRoom', { room:target.id }) + btn('④ 구역 탐색', 'exploreRoom', { room:target.id }) + (target.hazard && target.hazardKnown ? btn('⑤ ' + target.hazard.name + ' 처리', 'fixHazard', { room:target.id }) : '') +
        (target.infected && target.investigated ? obtn('⑤ 감염자 처리 → 탐험 화면', 'explore', {}, '전투 또는 유인') : '') + btn('⑥ 정리·청소', 'cleanRoom', { room:target.id }) + btn('⑦ 점유 상태 확인', 'checkOccupancy') + (bs.occupiedBy ? btn('🤝 점유자와 협상', 'negotiate') : '') +
        btn('⑧ 이 구역 확보', 'secureRoom', { room:target.id }, '', { cls:'primary' }) + '</div>';
    }
    if (b?.designated) h += baseOps(b);
    return h;
  } };
function baseOps(b){
  const bs = st.buildings[b.id], d = B[b.id], pw = buildingPower(b.id);
  let h = '<div class="v06statusgrid"><div>🛡 방어력 <strong>' + baseDefense(b) + '/100</strong></div><div>🧊 단열 <strong>' + b.insulation + '/5</strong></div><div>🏕 실내 <strong>' + r1(b.temp) + '℃ · ' + esc(b.heatSource) + '</strong></div><div>🧹 위생 <strong>' + Math.round(b.cleanliness) + '</strong></div>' +
    '<div>💧 식수 / 원수 <strong>' + r1(b.water) + '/' + b.cleanCap + 'L · ' + r1(b.raw) + 'L</strong></div><div>⚡ 축전 <strong>' + Math.round(b.battery) + '/' + b.batteryCap + 'Wh · ' + esc(pw.source) + '</strong></div><div>🔋 부하 <strong>' + b.powerLast.loadW + 'W · 태양광 ' + b.powerLast.solarW + 'W</strong></div><div>📦 보관 <strong>' + r1(weightOf(b.storage)) + '/' + storageCap(b) + 'kg</strong></div>' +
    '<div>🔥 난로 <strong>' + (b.stove.installed ? r1(b.stove.wood) + 'kg · 그을음 ' + Math.round(b.stove.soot) : '없음') + '</strong></div><div>⛽ 발전기 <strong>' + (b.gen.installed ? (b.gen.on ? '가동 ' : '정지 ') + r1(b.gen.fuel) + 'L' : '없음') + '</strong></div><div>👥 동료 <strong>' + (companionsAt(b.id).map(n => npcName(n.id)).join(', ') || '없음') + '</strong></div><div>🌘 암막 <strong>' + (b.lightCurtain ? '설치' : '없음') + '</strong></div></div>';
  h += '<h3>💧 식수</h3><div class="btnrow">' + btn('🚰 수돗물 저장', 'baseRes', { k:'tap' }, '25분 · 도시 상수도 ' + Math.round(st.cities[d.city].water) + '%') + btn('생수 2L 붓기', 'baseRes', { k:'pour' }) + btn('정수기로 원수 1L', 'baseRes', { k:'purify' }) + btn('원수 끓이기', 'baseRes', { k:'boil' }, '주전자+불') + btn('운반 원수 하역', 'baseRes', { k:'unload' }, r1(st.player.carriedRaw) + 'L 운반 중') + btn('필터 교체', 'baseRes', { k:'filter' }) + '</div>';
  h += '<h3>🔥 난방·전력</h3><div class="btnrow">' + (b.centralHeat ? btn('중앙난방 ' + (b.heatOn ? 'OFF' : 'ON'), 'baseRes', { k:'heat' }, '도시가스 ' + Math.round(st.cities[d.city].gas) + '%') : '') + btn('장작 투입 (5kg)', 'baseRes', { k:'woodAdd' }) + btn('난로 점화', 'baseRes', { k:'ignite' }) + btn('난로 소화', 'baseRes', { k:'extinguish' }) + btn('연통 점검·청소', 'baseRes', { k:'chimney' }, '그을음 제거') +
    btn('발전기 연료 5L', 'baseRes', { k:'genFuel' }) + btn('발전기 ' + (b.gen.on ? '정지' : '가동'), 'baseRes', { k:'genToggle' }) + btn('태양광 패널 청소', 'baseRes', { k:'clearSolar' }) + btn('🔋 휴대전화 충전', 'chargePhone') + '</div>';
  h += '<h3>💡 장비 전원</h3><div class="btnrow">' + Object.entries(DEVICES).map(([k, x]) => btn(x.name + ' ' + (b.devices[k] ? 'ON→OFF' : 'OFF→ON'), 'device', { k }, x.w + 'W')).join('') + '</div>';
  h += '<h3>⛏ 거점 개선</h3><div class="btnrow">' + Object.entries(UPGRADES).map(([k, u]) => btn(u.label, 'upgrade', { k }, (u.item ? ITEMS[u.item].name + '×' + u.n + ' · ' : '') + u.time + '분')).join('') + '</div>';
  h += '<p class="mini-note">거점마다 물자·전력·물은 따로 관리된다. 플레이어가 없어도 연료와 장작은 계속 소모되고, 동료는 매일 식량과 물을 소비한다.</p>' + obtn('⚒ 설비 설치 화면', 'craft') + obtn('🎒 이 거점의 보관함', 'inventory');
  return h;
}
MODALS.craft = { title:'설치 · 제작', kicker:'INSTALL & CRAFT',
  html(){
    const b = baseHere();
    let h = '<div class="v7-lead">설비는 배낭·현재 거점 보관함·차량 트렁크의 재료를 사용한다. 자택은 평시에도 설치할 수 있고, 다른 건물은 거점으로 확보해야 한다.</div>';
    h += '<h3>⚙ 설비 설치 ' + (b ? '— ' + esc(b.name) : '') + '</h3><div class="btnrow">' + Object.entries(INSTALLS).map(([k, x]) => btn(x.label, 'install', { k }, x.req.map(([i, n]) => ITEMS[i].name + '×' + n + '(' + nearby(i) + ')').join(', ') + ' · ' + x.min + '분')).join('') + '</div>';
    h += '<h3>⚒ 간단한 제작</h3><div class="btnrow">' + Object.entries(RECIPES).map(([k, r]) => btn(r.label, 'craft', { k }, r.req.map(([i, n]) => ITEMS[i].name + '×' + n + '(' + nearby(i) + ')').join(', '))).join('') + '</div>';
    return h;
  } };

/* ---------- 인벤토리 ---------- */
function poolCards(pool, from, targets){
  const rows = Object.entries(pool || {}).filter(([k, q]) => q > 0 && ITEMS[k]);
  if (!rows.length) return '<p class="dim">비어 있음</p>';
  return '<div class="invgrid">' + rows.map(([k, q]) => { const it = ITEMS[k]; const use = ['food','water','med'].includes(it.type) || ['gas','wood'].includes(k);
    return '<div class="invitem"><b>' + esc(it.name) + ' ×' + q + '</b><small>' + it.weight + 'kg · ' + esc(it.desc || '') + '</small><div class="btnrow">' + (use && (from === 'inv' || baseHere()) ? btn('사용', 'useItem', { item:k }) : '') + targets.map(([to, l]) => btn(l, 'transfer', { item:k, from, to, n:1 }) + (q > 1 ? btn(l + ' 전부', 'transfer', { item:k, from, to, n:q }) : '')).join('') + '</div></div>'; }).join('') + '</div>';
}
MODALS.inventory = { title:'인벤토리 · 보관함', kicker:'BACKPACK / BASE / VEHICLE',
  html(){
    const p = st.player, b = baseHere(), c = carHere();
    let h = '<div class="infobox">🎒 배낭 ' + r1(weightOf(p.inv)) + ' / ' + maxLoad() + 'kg · 💵 ' + nfmt(p.cash) + '원 · 💳 ' + nfmt(p.bank) + '원 · 개봉 생수 ' + r1(p.openWater) + 'L · 운반 원수 ' + r1(p.carriedRaw) + '/10L<br>' + (b ? '⌂ ' + esc(b.name) + ' 보관함 접근 가능' : '현재 위치에는 보관함이 없다. 다른 거점의 물자는 그곳에 가야 쓸 수 있다.') + (c ? ' · 🚗 차량 트렁크 접근 가능' : '') + '</div>';
    h += '<div class="btnrow">' + btn('💧 물 마시기', 'drink') + btn('🍲 식사', 'eat') + '</div>';
    h += '<h3>🎒 배낭</h3>' + poolCards(p.inv, 'inv', [b && ['base', '보관'], c && ['car', '트렁크']].filter(Boolean));
    if (b) h += '<h3>⌂ ' + esc(b.name) + ' 보관함 (' + r1(weightOf(b.storage)) + '/' + storageCap(b) + 'kg)</h3>' + poolCards(b.storage, 'base', [['inv', '배낭으로'], c && ['car', '트렁크']].filter(Boolean));
    if (c) h += '<h3>🚗 차량 트렁크 (' + r1(weightOf(c.inv)) + '/150kg)</h3>' + poolCards(c.inv, 'car', [['inv', '배낭으로'], b && ['base', '보관']].filter(Boolean));
    const others = Object.values(st.bases).filter(x => x !== b && (x.designated || x.id === 'HOME') && Object.keys(x.storage).length);
    if (others.length) h += '<h3>다른 거점 (원격 확인만 가능)</h3>' + others.map(x => '<p class="mini-note">⌂ ' + esc(x.name) + ': ' + Object.entries(x.storage).map(([k, q]) => ITEMS[k].name + '×' + q).join(', ') + '</p>').join('');
    const car = st.vehicles.car; h += '<h3>🚗 차량 · 🚲 자전거</h3>' + kv([['차량 위치', car.at?.b ? esc(B[car.at.b].name) : car.at?.rid ? esc(ROUTES[car.at.rid].name) + ' ' + Math.round(car.at.km) + 'km 지점' : '—'], ['연료 / 상태', r1(car.fuel) + 'L · ' + Math.round(car.condition) + '%' + (car.broken ? ' <span class="red">고장</span>' : '')], ['자전거', st.vehicles.bike.owned ? (st.vehicles.bike.at?.b ? esc(B[st.vehicles.bike.at.b].name) : '도로 위') + ' · ' + Math.round(st.vehicles.bike.condition) + '%' : '없음'], ['기본 이동수단', MODE_LABEL[p.mode]]]) +
      '<div class="btnrow"><button class="chip ' + (p.mode === 'car' ? 'sel' : '') + '" data-set="' + J({}) + '" onclick="st.player.mode=\'car\'">🚗 차량 우선</button><button class="chip ' + (p.mode === 'bike' ? 'sel' : '') + '" onclick="st.player.mode=\'bike\'" data-set="' + J({}) + '">🚲 자전거 우선</button><button class="chip ' + (p.mode === 'walk' ? 'sel' : '') + '" onclick="st.player.mode=\'walk\'" data-set="' + J({}) + '">🚶 도보</button>' + btn('🔧 차량 응급 수리', 'repairCar') + '</div>';
    return h;
  } };

/* ---------- 신체 ---------- */
MODALS.body = { title:'신체 · 의료', kicker:'BODY & MEDICAL',
  html(){
    const p = st.player;
    let h = kv([['체력', Math.round(p.hp) + '/100'], ['부상', esc(p.injury) + (p.bleeding ? ' · <span class="red">출혈 ' + r1(p.bleeding) + '</span>' : '')], ['통증', Math.round(p.pain)], ['질병 중증도', Math.round(p.illness)],
      ['감염', p.infected ? '<span class="red">N-17 감염 — 시간이 지날수록 악화</span>' : p.exposure ? '<span class="amber">노출 의심 (' + stamp(p.exposure.resolveAt) + '경 판정, 위험 ' + Math.round(p.exposure.risk * 100) + '%)</span>' : '없음'],
      ['추위 노출', Math.round(p.cold) + ' · 체감 ' + Math.round(effectiveTemp()) + '℃'], ['스트레스 / 사기', Math.round(p.stress) + ' / ' + Math.round(p.morale)], ['기술', '정비 ' + p.skill.mechanic + ' · 관찰 ' + p.skill.observation + ' · 근력 ' + p.skill.strength + ' · 생존 ' + p.skill.survival]]);
    h += '<h3>의료품</h3><div class="btnrow">' + ['bandage','disinf','antibiotic','pain','ors','medkit'].map(k => btn(ITEMS[k].name + ' (' + nearby(k) + ')', 'useItem', { item:k })).join('') + '</div>';
    h += '<p class="mini-note">감염자에게 긁히면 노출 의심 상태가 된다. 2~3시간 안에 소독하면 위험이 크게 줄어든다(게임 규칙). 의약품 효과는 게임용 수치이며 실제 의료 조언이 아니다.</p>';
    return h;
  } };

/* ---------- 상점 · 물물교환 ---------- */
MODALS.shop = { title:() => '상점 — ' + B[st.player.loc.b].name, kicker:'LOCAL ECONOMY',
  html(){
    const nh = needHere(); if (nh) return nh;
    const bid = st.player.loc.b, bs = st.buildings[bid], d = B[bid]; if (!bs.stock) return '<p>상점이 아니다.</p>';
    const why = shopReason(bid), card = cardOK(d.city);
    let h = '<div class="infobox">🏪 ' + esc(shopLabel(bs.shopMode)) + ' · ' + (why ? '<span class="amber">' + esc(why) + '</span>' : '영업 중') + '<br>결제: ' + (card ? '💳 카드 가능 (통장 ' + nfmt(st.player.bank) + '원)' : '💵 <span class="amber">카드 결제 중단 — 현금만</span>') + ' · 현금 ' + nfmt(st.player.cash) + '원' + (bs.shopMode === 'LIMITED' ? '<br>⚠ 품목당 하루 2개 제한 · 가격 상승' : '') + '</div>';
    if (['MART','CONV','HC_MALL','BS_MART','HC_TERMINAL'].includes(bid)) h += '<div class="btnrow">' + btn('🏧 10만원 인출', 'atm', { amount:100000 }) + btn('🏧 30만원 인출', 'atm', { amount:300000 }) + '</div>';
    h += '<div class="invgrid">' + Object.entries(bs.stock).filter(([k]) => ITEMS[k]).map(([k, q]) => { const pr = priceOf(bid, k);
      return '<div class="invitem"><b>' + esc(ITEMS[k].name) + '</b><small>' + nfmt(pr) + '원' + (pr > ITEMS[k].price ? ' (평소 ' + nfmt(ITEMS[k].price) + ')' : '') + ' · 재고 ' + q + ' · ' + ITEMS[k].weight + 'kg<br>' + esc(ITEMS[k].desc || '') + '</small>' + btn('구매', 'buy', { item:k }) + '</div>'; }).join('') + '</div>';
    return h;
  } };
MODALS.barter = { title:'물물교환', kicker:'SURVIVOR TRADE',
  html(){ const gid = groupHere(); if (!gid) return '<p>거래할 상대가 없다.</p>'; const g = GROUP_DEF[gid];
    return '<div class="infobox">👥 ' + esc(g.name) + ' · 내 교환 가치 ' + tradeWealth() + '<br>현금은 받지 않는다. 배낭의 실제 물자로 교환한다.</div><div class="invgrid">' + g.trade.map(k => '<div class="invitem"><b>' + esc(ITEMS[k].name) + '</b><small>교환가 ' + (barterValue(k) + 2) + '</small>' + btn('교환', 'barter', { item:k }) + '</div>').join('') + '</div>' + (g.attitude === 'hostile' ? btn('🤝 협상', 'negotiate') : ''); } };

/* ---------- 통신 ---------- */
MODALS.comm = { title:'통신 · 뉴스 · 정보', kicker:'INFORMATION & COMMUNICATIONS',
  html(){
    const s = signals(), f = st.ui.commFilter || 'all';
    let h = '<div class="signal-status">' + [['TV', s.tv], ['인터넷·SNS', s.web], ['재난문자', s.sms], ['통화', s.phone], ['라디오', s.radio], ['위성', s.sat]].map(([n, ok]) => '<span class="signal-pill ' + (ok ? 'active' : 'off') + '">' + n + ' ' + (ok ? '가능' : '불가') + '</span>').join('') + '<span class="signal-pill">폰 ' + Math.round(st.player.phone) + '% · 라디오 ' + (hasRadio() ? Math.round(st.player.radioCharge) + '%' : '없음') + '</span></div>';
    h += '<div class="comminfo">실제 상황과 내가 아는 정보는 다르다. 기사를 <b>읽어야</b> 정보 수첩·지도에 반영된다. 공식 발표는 늦거나 축소될 수 있고, 커뮤니티 제보는 빠르지만 틀릴 수 있다. 지역 인터넷이 끊기면 그 지역 커뮤니티 글은 더 올라오지 않는다. 위성망은 해외 보도만 받는다.</div>';
    h += '<div class="btnrow">' + btn('🌐 인터넷·커뮤니티 확인', 'commCheck', { ch:'web' }, '8분 · 배터리 -4%') + btn('📻 라디오 스캔', 'commCheck', { ch:'radio' }, '12분') + btn('🛰 위성 수신', 'commCheck', { ch:'sat' }, '14분 · 축전 12Wh') + (B[st.player.loc.b]?.tv && !st.player.travel ? btn('📺 TV 시청', 'fac', { f:Object.values(st.buildings[st.player.loc.b].rooms).flatMap(r => r.facs).find(x => FAC[x].kind === 'tv') || 'homeTV', op:'watch' }) : '') + btn('🔋 충전', 'chargePhone') + '</div>';
    const cats = [['all','전체'],['unread','새 소식'],['sms','재난문자'],['tv','TV·정부'],['web','인터넷'],['forum','커뮤니티'],['radio','라디오'],['sat','위성'],['read','저장됨']];
    h += '<div class="comm-tabs">' + cats.map(([k, n]) => '<button class="comm-tab ' + (f === k ? 'sel' : '') + '" data-set="' + J({ commFilter:k }) + '">' + n + '</button>').join('') + '</div>';
    const items = st.news.items.filter(x => { const vis = x.read || x.received || canRead(x); if (!vis) return false; if (f === 'all') return true; if (f === 'unread') return !x.read; if (f === 'read') return x.read; if (f === 'tv') return ['tv','gov'].includes(x.channel); return x.channel === f; }).slice(0, 80);
    const sel = items.find(x => x.id === st.ui.commSel) || items[0];
    h += '<div class="commgrid"><div class="articlelist">' + (items.length ? items.map(x => '<button class="articlecard ' + (sel && x.id === sel.id ? 'focused' : '') + '" data-set="' + J({ commSel:x.id }) + '"><div><small>' + esc(CH[x.channel]) + ' · ' + stamp(x.at) + '</small><span>' + (x.read ? '✓ 저장' : '● 새') + '</span></div><strong>' + esc(x.title) + '</strong><small>' + esc(x.source) + ' · 신뢰 ' + x.rel + (x.official ? ' · 공식' : '') + '</small></button>').join('') : '<div class="infobox">지금 볼 수 있는 소식이 없다. 통신 수단을 확인하거나 다른 매체를 써 보라.</div>') + '</div>';
    if (sel) h += '<div class="article-detail"><div class="article-tag">' + esc(CH[sel.channel]) + ' · ' + esc(CITIES[sel.city]?.name || '') + ' · ' + stamp(sel.at) + ' (' + ago(sel.at) + ')</div><h2>' + esc(sel.title) + '</h2><p class="article-source">출처: ' + esc(sel.source) + ' · ' + relTag(sel.rel) + (sel.official ? ' · 정부 공식 발표' : '') + '</p>' + (sel.read ? '<div class="article-body">' + esc(sel.body) + '</div><div class="v7-success">✓ 읽음 · 정보 수첩에 반영됨' + (sel.claims.length ? ' (' + sel.claims.length + '개 정보)' : '') + '</div>' : '<div class="article-body dim">' + esc(sel.body.slice(0, 60)) + '…</div>' + btn('기사 읽기', 'readNews', { id:sel.id }, '읽으면 지식이 갱신된다')) + '</div>';
    return h + '</div>';
  } };

/* ---------- 인물 ---------- */
MODALS.people = { title:'인물 · 관계', kicker:'PEOPLE / MEMORY / TRUST',
  html(){
    const here = npcVisibleHere(), p = st.player;
    let h = '';
    if (here.length) h += '<h3>이곳에 있는 사람</h3><div class="v10-people">' + here.map(n => personCard(n, true)).join('') + '</div>';
    const others = Object.values(st.npcs).filter(n => (n.known || n.met) && !here.includes(n));
    h += '<h3>알고 있는 사람 (마지막으로 알려진 정보)</h3><div class="v10-people">' + others.map(n => personCard(n, false)).join('') + '</div>';
    h += '<p class="mini-note">신뢰는 실질적인 도움·약속 이행·함께 겪은 위험으로 변한다. 같은 대화를 반복한다고 오르지 않는다. 사람들은 당신이 보지 않는 동안에도 스스로 움직인다.</p>';
    return h;
  } };
function personCard(n, present){
  const d = NPC_DEF[n.id], k = st.intel.npcs[n.id];
  let h = '<article class="v10-person"><div class="v10-person-head"><span class="v10-avatar">' + esc(d.name.slice(0, 1)) + '</span><div><strong>' + esc(d.name) + '</strong><small>' + esc(d.role) + ' · ' + esc(d.skillLabel) + '<br>신뢰 ' + Math.round(n.trust) + (n.group === 'player' ? ' · ⌂ 동료' : '') + (present && n.injured ? ' · 부상' : '') + '</small></div></div>';
  h += '<p class="v10-last">' + (present ? '현재: ' + esc(n.status || '') : k ? '마지막 정보: ' + esc(k.b ? B[k.b].name : CITIES[k.city]?.name || '?') + ' · ' + esc(k.note || '') + ' <small>(' + esc(k.source) + ', ' + ago(k.at) + ')</small>' : '현재 위치 미확인') + '</p>';
  const mem = n.memories.filter(m => m.delta).slice(0, 3); if (mem.length) h += '<p class="mini-note">기억: ' + mem.map(m => esc(m.text) + ' (' + (m.delta > 0 ? '+' : '') + m.delta + ')').join(' · ') + '</p>';
  h += '<p class="mini-note">개인 목표: ' + esc(d.goal) + '</p><div class="v10-topics">';
  if (present){
    for (const [t, l] of (TALK_TOPICS[n.id] || [])) h += btn('💬 ' + l, 'talk', { id:n.id, topic:t }, '8분');
    if (!TALK_TOPICS[n.id] || st.world.started) h += btn('💬 근황 묻기', 'talk', { id:n.id }, '8분');
    const give = ['prescription','water05','bar','can','bandage','medkit','water'].filter(i => nearby(i)); if (give.length) h += '<div class="btnrow">' + give.slice(0, 4).map(i => btn('🎁 ' + ITEMS[i].name, 'giveNpc', { id:n.id, item:i })).join('') + '</div>';
    if (st.world.started) h += btn('🤝 거점 합류 제안', 'invite', { id:n.id }) + btn('🙏 도움 요청', 'askHelp', { id:n.id }, d.skillLabel) + (n.group === 'player' ? btn(st.player.party.includes(n.id) ? '동행 해제' : '🚶 동행', 'party', { id:n.id }) : '');
  } else if (n.alive || !k) h += btn('☎ 전화하기', 'callNpc', { id:n.id }, '이동통신이 양쪽 모두 살아 있어야 한다');
  return h + '</div></article>';
}

/* ---------- 정보 수첩 ---------- */
MODALS.notebook = { title:'정보 수첩', kicker:'PLAYER KNOWLEDGE (실제 상태와 다를 수 있음)',
  html(){
    const I = st.intel;
    let h = '<div class="v9-guide"><p>여기 있는 것은 <b>내가 아는 정보</b>다. 출처·확인 시각·신뢰도를 함께 보라. 오래된 정보는 현재와 다를 수 있다.</p></div>';
    h += '<h3>🛣 도로</h3><div class="v9-known">' + Object.keys(ROUTES).filter(routeKnown).map(rid => { const it = routeIntel(rid); return '<article><b>' + esc(ROUTES[rid].name) + '</b><small>' + esc(CITIES[ROUTES[rid].a].name) + '↔' + esc(CITIES[ROUTES[rid].b].name) + '</small><p style="color:' + STATUS_COLOR[it.status] + '">' + esc(it.label) + '</p><span>' + esc(it.detail || '') + '<br>' + esc(it.source || '') + ' · ' + esc(it.age) + (it.stale ? ' ⚠ 오래됨' : '') + ' · 신뢰 ' + (it.rel || 0) + '</span></article>'; }).join('') + '</div>';
    h += '<h3>🏙 도시</h3><div class="v9-known">' + Object.keys(CITIES).filter(c => I.cities[c]).map(c => '<article><b>' + esc(CITIES[c].name) + '</b>' + cityIntelHTML(c) + '</article>').join('') + '</div>';
    h += '<h3>👥 사람</h3><div class="v9-known">' + Object.entries(I.npcs).map(([id, x]) => '<article><b>' + esc(npcName(id)) + '</b><p>' + esc(x.b ? B[x.b].name : CITIES[x.city]?.name || '?') + '</p><span>' + esc(x.note || '') + ' · ' + esc(x.source) + ' · ' + ago(x.at) + '</span></article>').join('') + '</div>';
    const facts = Object.keys(I.facts); if (facts.length) h += '<h3>🔑 확보한 단서</h3><p class="mini-note">' + facts.length + '개 · ' + facts.map(f => f.startsWith('route:') ? ROUTES[f.slice(6)].name : f).join(', ') + '</p>';
    h += '<h3>📝 기록</h3><div class="v9-notes">' + (I.log.slice(0, 60).map(n => '<details><summary><small>' + esc(n.source) + ' · ' + stamp(n.at) + ' · 신뢰 ' + Math.round(n.rel || 0) + '</small><b>' + esc(n.title) + '</b></summary><p>' + esc(n.body) + '</p></details>').join('') || '<p class="dim">아직 기록이 없다.</p>') + '</div>';
    return h;
  } };

/* ---------- 목표 · 일지 · 설정 ---------- */
MODALS.goals = { title:'목표 · 결말', kicker:'OBJECTIVES / ENDINGS',
  html(){
    const G = st.goals; const row = k => '<div class="v9-step-list"><div class="' + (G[k].state === 'done' ? 'done' : '') + '"><b>' + ({ active:'🎯', done:'✅', failed:'✖' }[G[k].state] || '○') + ' ' + esc(GOAL_DEF[k].title) + '</b><small>' + esc(GOAL_DEF[k].desc) + (G[k].state === 'active' ? ' — ' + esc(goalProgressText(k)) : '') + '</small></div></div>';
    let h = '<h3>진행 중</h3>' + (Object.keys(G).filter(k => G[k].state === 'active').map(row).join('') || '<p class="dim">없음</p>');
    h += '<h3>완료·실패</h3>' + (Object.keys(G).filter(k => ['done','failed'].includes(G[k].state)).map(row).join('') || '<p class="dim">없음</p>');
    h += '<p class="mini-note">목표는 사건·정보·사람을 통해 새로 발견된다. 결말은 날짜가 아니라 실제로 한 일과 세계 상태로 결정된다 — 안전구역 합류, 정부 대피, 타 지역 탈출, 독립 거점 생존, 공동체 생존, 장기 고립, 구조 실패, 사망.</p>';
    if (st.endingsSeen.length) h += '<p>도달한 결말 조건: ' + st.endingsSeen.map(e => ENDINGS[e].title).join(', ') + '</p>';
    return h;
  } };
MODALS.journal = { title:'생존일지', kicker:'JOURNAL', html(){ const s = st.history.stats; return kv([['생존', dayOf() + '일'], ['이동 거리', Math.round(s.km) + 'km'], ['수색', s.searches + '회'], ['제압', s.kills], ['근무일', s.workDays], ['도움', s.helped + '회']]) + '<div class="log">' + st.history.journal.slice(0, 200).map(j => '<div class="j-' + j.kind + '"><span class="green">' + esc(j.t) + '</span> · ' + esc(j.text) + '</div>').join('') + '</div>'; } };
MODALS.help = { title:'안내 · 저장 · 설정', kicker:'HELP & SAVE',
  html(params){
    let h = params.intro ? '<div class="v7-lead"><h2>DAY ZERO: LAST SHELTER</h2><p>당신은 강원 북부 북령시의 평범한 회사원이다. 오늘은 ' + dateStr() + '. 출근하고, 급여를 받고, 장을 보고, 동료와 이야기하는 평범한 날들이 이어진다.</p><p>그러나 언젠가 — 며칠 안에, 예고 없이 — 감염 사태가 시작된다. 그 순간 무엇을 하고 있었는지가 이후를 바꾼다.</p></div>' : '';
    h += '<div class="v8-guide"><b>조작 요약</b><br>• 메인 화면의 선택지와 아래 ‘즉시 행동’으로 하루를 보낸다. 모든 행동은 시간이 흐르고 결과가 표시된다.<br>• <b>🗺 지도</b>: [도시] 탭은 도시 간 이동(경로·연료·검문), [건물] 탭은 현재 도시 안의 건물 이동·탐험.<br>• <b>조사</b>는 정보, <b>수색</b>은 물품. 한 번 비운 곳은 다시 채워지지 않는다(상점은 물류가 살아 있으면 재입고).<br>• <b>📡 통신</b>의 기사를 읽어야 정보 수첩과 지도가 갱신된다. 정보에는 시각과 신뢰도가 있다.<br>• 사태 이후에는 건물의 구역을 하나씩 확보해 거점을 만든다.</div>';
    h += '<div class="btnrow"><button class="abtn" data-ui="save"><b>💾 지금 저장</b><small>이 기기 브라우저에 저장</small></button><button class="abtn" data-ui="backup"><b>⬇ JSON 백업</b><small>파일로 내려받기</small></button><button class="abtn" data-ui="import"><b>⬆ JSON 불러오기</b><small>v0.3~v1.1 저장 파일 지원</small></button><button class="abtn" data-ui="load"><b>↺ 마지막 저장 불러오기</b></button><button class="abtn danger" data-ui="newgame"><b>＋ 새 게임</b></button></div>';
    h += kv([['빌드', BUILD], ['시드', st.meta.seed], ['시작일', st.meta.startDate], ['변환 출처', st.meta.migratedFrom || '새 게임'], ['마지막 저장', st.meta.savedAt ? new Date(st.meta.savedAt).toLocaleString('ko-KR') : '—']]);
    h += '<p class="mini-note">이 게임은 외부 서버 없이 단일 HTML로 작동한다. 브라우저 정책에 따라 로컬 파일의 저장소가 지워질 수 있으니 중요한 진행은 JSON으로 백업하라. 게임 속 의료·정수·난방 수치는 밸런스용 가상 값이다.</p>';
    return h;
  } };
