/* ===================== 긴급 화면: 사태 발생 · 조우 · 전투 · 야간 · 이동 · 결말 + 부팅 ===================== */
MODALS.crisis = { title:'⚠ 감염 사태 발생', kicker:'WORLD EVENT · 진행 중이던 행동이 중단됨',
  html(){
    const cr = st.events.crisis; if (!cr) return '<p>상황이 정리됐다.</p>';
    return '<div class="v7-crisis"><b>⚠ BREAKING / ' + stamp(cr.at) + '</b><h2>' + ({ work:'근무 중 긴급 사태', home:'집에서 맞은 긴급 사태', sleep:'잠결에 울린 사이렌', travel:'이동 중 긴급 방송', shop:'매장 안의 혼란', outside:'거리의 비명' }[cr.ctx] || '감염 사태') + '</h2><p>' + esc(crisisText()).replace(/\n/g, '<br>') + '</p><p class="v7-warning">공식 발표, 뉴스, 커뮤니티 제보의 신뢰도는 서로 다르다. 첫 대응이 동료와의 관계, 확보한 정보, 이후 이동에 영향을 준다.</p></div>' +
      '<div class="v7-actiongrid">' + crisisOptions().map(o => '<button data-act="crisisChoice" data-args="' + J({ c:o.c }) + '">' + esc(o.label) + '<span>' + esc(o.sub || '') + '</span></button>').join('') + '</div>';
  } };
MODALS.encounter = { title:'돌발 조우', kicker:'FIELD ENCOUNTER · 싸우지 않고 피할 수도 있다',
  html(){
    const e = st.events.encounter; if (!e) return '<p>위협이 사라졌다.</p>';
    const p = st.player, w = bestWeapon();
    const src = e.source === 'travel' ? '🛣 ' + (p.travel ? ROUTES[p.travel.rid].name + ' ' + Math.round(p.travel.km) + 'km' : '이동 중') : e.source === 'room' ? '🏢 ' + B[e.b].name + ' · ' + (st.buildings[e.b].rooms[e.room]?.name || '') : '📍 ' + B[e.b].name + ' 가는 길';
    const O = (c, l, s, on = true) => '<button data-act="encChoice" data-args="' + J({ c }) + '"' + (on ? '' : ' disabled') + '>' + l + '<span>' + s + '</span></button>';
    let opts = '';
    if (e.kind === 'zombie') opts = O('observe', '👁 움직임과 지형 관찰', '5분 · 우회 성공률 상승', !e.observed) + O('hide', '🌫 숨을 죽이고 지나간다', '12분 · 성공 ' + Math.round(encChance('hide')) + '%') + O('detour', '↪ 멀리 돌아간다', '22분 · 성공 ' + Math.round(encChance('detour')) + '%') + O('distract', '📢 소리 나는 물건을 던진다', nearby('noisemaker') ? '소음 유인기 사용' : nearby('bat') ? '건전지 1개 소모' : '던질 물건 없음', nearby('noisemaker') || nearby('bat')) + O('fight', '⚔ 맞서 싸운다', '턴제 전투') + O('retreat', '↩ 물러난다', '행동 중단');
    else if (e.kind === 'survivor') opts = O('talk', '💬 멀리서 말을 건다', '10분') + O('observe', '👁 주변을 살핀다', '', !e.observed) + O('hide', '🌫 피해서 지나간다', '') + O('retreat', '↩ 물러난다', '');
    else if (e.kind === 'raider') opts = O('talk', '💬 설득한다', '사교 능력·동료에 따라') + O('give', '🎁 물자를 내준다', '식량·물·약 2개') + O('fight', '⚔ 맞선다', '위험') + O('retreat', '↩ 도망친다', '');
    else opts = O('observe', '👁 소리의 출처를 확인한다', '', !e.observed) + O('hide', '🌫 숨어서 지난다', '') + O('detour', '↪ 돌아간다', '') + O('retreat', '↩ 철수한다', '');
    return '<div class="encounter-top"><span>⚠ ' + esc(src) + '</span><strong>' + esc(encName(e)) + '</strong></div><div class="encounter-scene"><div class="encounter-symbol">' + ({ zombie:'🧟', survivor:'🧍', raider:'🔪', noise:'👂' }[e.kind]) + '</div><div><h3>' + esc(encName(e)) + '</h3><p>' + esc(e.desc) + '</p><small>체력 ' + Math.round(p.hp) + ' · 피로 ' + Math.round(p.fatigue) + ' · 무기 ' + (w ? esc(ITEMS[w].name) : '맨손') + (partyMembers().length ? ' · 동행 ' + partyMembers().map(n => npcName(n.id)).join(', ') : '') + '</small></div></div>' + (e.info ? '<div class="infobox">👁 ' + esc(e.info) + '</div>' : '') + '<div class="v7-actiongrid">' + opts + '</div>';
  } };
MODALS.combat = { title:'전투', kicker:'TURN-BASED COMBAT · 거리 · 엄폐 · 소음',
  html(){
    const c = st.events.combat; if (!c) return '<p>전투가 끝났다.</p>';
    const p = st.player, w = bestWeapon(), env = combatEnv();
    const B2 = (a, l, s, on = true) => '<button data-act="fight" data-args="' + J({ c:a }) + '"' + (on ? '' : ' disabled') + '>' + l + '<span>' + s + '</span></button>';
    return '<div class="v7-combat-banner"><b>⚔ TURN ' + (c.turn + 1) + ' · 적 ' + c.enemies.filter(x => x.hp > 0).length + '</b><span>무기 ' + (w ? esc(ITEMS[w].name) + ' (' + Math.round(p.weaponWear[w] ?? 100) + '%)' : '맨손') + ' · 엄폐물: ' + esc(env.cover) + ' · 탈출로 ' + env.exits + ' · 소음 ' + Math.round(c.noise) + '</span></div>' +
      '<div class="v7-combat-scene"><div class="v7-enemies">' + c.enemies.map((e, i) => e.hp > 0 ? '<button class="v7-enemy ' + (c.target === i ? 'target' : '') + '" onclick="st.events.combat.target=' + i + '" data-set="{}"><span class="v7-zombie">' + (e.human ? '🔪' : '🧟') + '</span><strong>' + esc(e.type) + '</strong><span class="v7-battle-hp"><i style="width:' + Math.max(0, e.hp / e.max * 100) + '%"></i></span><small>HP ' + Math.round(e.hp) + ' · 거리 ' + r1(e.dist) + 'm</small></button>' : '').join('') + '</div>' +
      '<div class="v7-player"><span class="v7-player-icon">🧍</span><div><strong>나' + (c.cover ? ' 🧱엄폐 중' : '') + '</strong><span class="v7-battle-hp"><i style="width:' + p.hp + '%"></i></span><small>HP ' + Math.round(p.hp) + ' · 피로 ' + Math.round(p.fatigue) + (p.bleeding ? ' · 🩸출혈' : '') + '</small></div></div></div>' +
      '<div class="v7-actiongrid battle">' + B2('attack', '⚔ 공격', '근접 · 2초') + B2('heavy', '💥 강공격', '피해↑ 피로↑ 소음↑') + B2('push', '🦵 밀쳐내기', '거리 확보') + B2('guard', '🛡 방어', '이번 턴 피해↓') + B2('cover', '🧱 엄폐', env.cover + ' 뒤로') + B2('distract', '📢 유인물 던지기', '적을 떼어놓기', nearby('noisemaker') || nearby('bat')) +
      B2('pistol', '🔫 권총 (' + (p.inv.ammo9 || 0) + ')', '큰 소음', hasItem('pistol') && hasItem('ammo9')) + B2('rifle', '🔫 소총 (' + (p.inv.ammo556 || 0) + ')', '매우 큰 소음', hasItem('rifle') && hasItem('ammo556')) + B2('bandage', '🩹 붕대', '출혈 정지', nearby('bandage')) + B2('medkit', '🩹 응급키트', '체력 회복', nearby('medkit')) + B2('flee', '🏃 도주', '실패 시 피격') + '</div>' +
      '<div class="v7-battlelog"><h3>전투 기록</h3>' + c.log.map(x => '<p>' + esc(x) + '</p>').join('') + '</div>';
  } };
MODALS.night = { title:'한밤중의 사건', kicker:'SLEEP INTERRUPTED',
  html(){ const e = st.events.night; if (!e) return '<p>다시 조용해졌다.</p>'; const k = LEGACY.NIGHT_KINDS[e.kind]; const b = baseHere();
    return '<div class="night-head"><span>⏰ ' + e.clock + ' · ' + esc(B[e.at].name) + '</span><strong>남은 수면 ' + durText(st.events.sleepLeft) + '</strong></div><div class="interaction-card"><h2>' + esc(k.title) + '</h2><p class="nightscript">' + esc(k.body) + '</p>' + (e.info ? '<div class="infobox">👁 ' + esc(e.info) + '</div>' : '') + '<p class="mini-note">체력 ' + Math.round(st.player.hp) + ' · 방어력 ' + (b ? baseDefense(b) : '—') + '</p><div class="choicepanel">' +
      nightOptions().map(o => '<button data-act="nightChoice" data-args="' + J({ c:o.c }) + '"' + (o.on ? '' : ' disabled') + '>' + esc(o.label) + '</button>').join('') + '</div></div>'; } };
MODALS.travel = { title:() => st.player.travel ? '이동 — ' + ROUTES[st.player.travel.rid].name : '이동', kicker:'INTERCITY TRAVEL · 위치와 진행 상황이 저장된다',
  html(){
    const t = st.player.travel; if (!t) return '<p>이동이 끝났다.</p>' + obtn('🗺 지도', 'map');
    const d = ROUTES[t.rid], e = st.events.travelEvent, pct = (t.dir === 1 ? t.km : d.km - t.km) / d.km * 100, it = routeIntel(t.rid);
    let h = '<div class="travelhead"><b>' + esc(CITIES[t.from].name) + ' → ' + esc(CITIES[t.to].name) + '</b><span>' + MODE_LABEL[t.mode] + ' · 경과 ' + durText(t.minutes) + ' · ' + Math.round(t.kmDone) + 'km 주행</span></div>';
    h += '<div class="travelbar"><i style="width:' + pct + '%"></i>' + d.wp.map(w => '<span class="wp" style="left:' + ((t.dir === 1 ? w[0] : d.km - w[0]) / d.km * 100) + '%" title="' + esc(w[1]) + '"></span>').join('') + '<span class="me" style="left:' + pct + '%">●</span></div>';
    h += '<div class="wps">' + (t.dir === 1 ? d.wp : [...d.wp].reverse()).map(w => '<span class="' + (Math.abs(w[0] - t.km) < 1 ? 'here' : '') + '">' + esc(w[1]) + '</span>').join('<i>›</i>') + '</div>';
    h += kv([['현재 위치', esc(wpName(t.rid, t.km)) + ' (' + Math.round(t.km) + '/' + d.km + 'km)'], ['도로 정보', esc(it.label) + ' — ' + esc(it.detail || '') + ' · ' + esc(it.age)], t.mode === 'car' && ['차량', '연료 ' + r1(st.vehicles.car.fuel) + 'L · 상태 ' + Math.round(st.vehicles.car.condition) + '%' + (st.vehicles.car.broken ? ' <span class="red">고장</span>' : '')], ['시각', stamp() + (isNight() ? ' · 🌑 야간' : '')]]);
    if (e){
      const T = (c, l, s, on = true, extra = {}) => '<button data-act="travelChoice" data-args="' + J(Object.assign({ c }, extra)) + '"' + (on ? '' : ' disabled') + '>' + l + '<span>' + s + '</span></button>';
      const dets = detourOptions().filter(x => x.known);
      const detBtns = dets.map(x => T('detour', '↪ ' + ROUTES[x.other].name + '(으)로 우회', x.link.name + ' · ' + Math.round(x.dist) + 'km', true, { to:x.other })).join('');
      let o = '';
      switch (e.kind){
        case 'checkpoint': o = T('cp_pass', '🪪 검문을 받는다', '대기·건강 확인 · 상처가 보이면 거부될 수 있다') + (e.offerQuarantine ? T('quarantine', '🧪 격리 검사를 받는다', (e.cp?.mode === 'cordon' ? 12 : 6) + '시간') : '') + T('observe', '👁 주변을 살핀다', '우회로 탐색') + detBtns; break;
        case 'closed': o = T('closed_pass', '🪪 통행증을 제시한다', hasItem('pass') ? '임시 통행증 소지' : '통행증 없음', hasItem('pass')) + T('observe', '👁 우회로를 찾는다', '관찰·지도 확인') + detBtns; break;
        case 'block': o = (t.mode === 'car' ? T('block_clear', '🛠 장애물을 치운다', '30~55분 · 피로·소음') + T('offroad', '↪ 갓길·농로로 돌아간다', '차량 손상 위험') + T('walkpast', '🚶 차를 두고 걸어서 통과', '차량은 이곳에 남는다') : T('walkpast', '🚶 틈으로 걸어서 지나간다', '12분')) + T('wait', '⏳ 정리될 때까지 기다린다', '1시간', true, { min:60 }) + T('observe', '👁 주변을 살핀다', '') + detBtns; break;
        case 'snow': o = T('walkpast', '🚶 차를 두고 걸어간다', '눈길 도보') + T('wait', '⏳ 제설을 기다린다', '2시간', true, { min:120 }) + detBtns; break;
        case 'fuel': o = T('gascan', '⛽ 예비 연료를 넣는다', '차량용 연료 5L', nearby('gas') > 0) + T('siphon', '⛽ 버려진 차량에서 연료를 찾는다', '35분 · 사태 이후') + btn('🚶 차를 두고 걷기', 'abandonCar'); break;
        case 'breakdown': o = btn('🔧 응급 수리', 'repairCar', {}, '공구·부품·김태훈') + btn('🚶 차를 두고 걷기', 'abandonCar') + T('wait', '⏳ 지나가는 차를 기다린다', '1시간', true, { min:60 }); break;
        case 'accident': o = T('help', '🚑 부상자를 돕는다', '20분 · 도로 정보') + T('ignore', '지나친다', '') + T('wait', '⏳ 견인을 기다린다', '40분', true, { min:40 }); break;
        case 'convoy': o = T('wait', '⏳ 행렬에 섞여 기다린다', '90분', true, { min:90 }) + T('offroad', '↪ 갓길로 빠져나간다', '차량 손상 위험') + detBtns; break;
        default: o = T('help', '🤝 돕는다', '20분 · 물자 1개') + T('ignore', '지나친다', '') + T('observe', '👁 먼저 살핀다', '');
      }
      h += '<div class="v7-crisis small"><b>⚠ ' + esc(travelEventTitle(e)) + '</b>' + (e.kind === 'checkpoint' && e.cp ? '<p>' + esc(CITIES[e.cid].name) + ' 측 · ' + (e.cp.by === 'army' ? '군' : '경찰') + ' 운영</p>' : '') + '</div><div class="v7-actiongrid">' + o + '</div>';
      h += '<div class="btnrow">' + btn('↩ 되돌아가기', 'travelTurnBack') + '</div>';
    } else {
      h += '<div class="btnrow">' + btn('➡ 다음 지점까지 이동', 'travelStep', {}, '사건이 생기면 그 자리에서 멈춘다', { cls:'primary' }) + btn('↩ 되돌아가기', 'travelTurnBack', {}, CITIES[t.from].name + ' 방향') + btn('⏸ 길가에서 1시간 휴식', 'travelRest') + (t.mode === 'car' ? btn('🚗 차를 두고 걷기', 'abandonCar') : '') + (st.vehicles.car.at?.rid === t.rid && Math.abs(st.vehicles.car.at.km - t.km) < 1 && t.mode !== 'car' ? btn('🚗 세워 둔 차 타기', 'takeCar') : '') + '</div>';
      h += '<div class="btnrow">' + btn('💧 물', 'drink') + btn('🍲 식사', 'eat') + obtn('📡 라디오·통신', 'comm') + obtn('🗺 지도', 'map') + '</div>';
    }
    return h;
  } };
MODALS.ending = { title:() => '결말 — ' + (st.ending?.title || ''), kicker:'ENDING',
  html(){ const e = st.ending; if (!e) return '<p>…</p>'; const s = st.history.stats;
    const comp = companions().map(n => npcName(n.id)).join(', ') || '없음';
    let h = '<div class="v7-lead"><h2>🏁 ' + esc(e.title) + '</h2><p>' + esc(e.text) + '</p>' + (e.cause ? '<p>원인: ' + esc(e.cause) + '</p>' : '') + '</div>' + kv([['기록', stamp()], ['사태 경과', st.world.started ? Math.floor((now() - st.world.startedAt) / 1440) + '일' : '사태 이전'], ['동료', esc(comp)], ['달성 목표', Object.keys(st.goals).filter(k => st.goals[k].state === 'done').map(k => GOAL_DEF[k].title).join(', ') || '없음'], ['이동 거리 / 수색 / 제압', Math.round(s.km) + 'km / ' + s.searches + ' / ' + s.kills]]);
    if (e.final) h += '<div class="btnrow"><button class="abtn primary" data-ui="newgame"><b>↻ 새 게임</b></button>' + obtn('▤ 생존일지', 'journal') + '</div>';
    else h += '<div class="btnrow">' + btn('🏁 이 결말로 기록하고 마친다', 'endingChoice', { c:'final' }, '', { cls:'primary' }) + btn('▶ 아직 끝나지 않았다 — 계속한다', 'endingChoice', { c:'continue' }) + '</div>';
    return h; } };

/* ---------- 부팅 ---------- */
function boot(){
  let r = { ok:false };
  try { r = loadGame(); } catch(e){ r = { ok:false, error:e.message }; }
  if (!r.ok){ if (r.error) showError(r.error + ' — 새 게임으로 시작합니다. (설정에서 JSON 불러오기를 시도할 수 있습니다)'); newGame(); save(); }
  render();
  if (!r.ok) openModal('help', { intro:true });
  else if (r.notes?.length) { openModal('journal'); toast('이전 버전 저장을 변환했습니다. 변환 안내는 일지에 기록되었습니다.'); }
}
boot();
