/* ===================== UI 핵심: 렌더링 · 모달 · 클릭 위임 · 오류 표시 =====================
   모든 버튼은 data-act(행동)/data-open(화면)/data-set(선택)/data-ui(시스템)로 위임 처리한다. */
const $ = id => document.getElementById(id);
const UI = { modal:null, params:{}, stack:[], dismissed:{}, showResult:false, lastErr:null };
const J = o => esc(JSON.stringify(o));

/* ---------- 알림 ---------- */
function toast(msg, kind = 'info'){
  const box = $('toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast ' + kind; el.textContent = msg; box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.classList.add('out'), 3600); setTimeout(() => el.remove(), 4200);
}
HOOK.toast = m => toast(m, 'warn');
HOOK.notify = (text, kind) => { if (['sms','goal','danger'].includes(kind) && !UI.silent) toast(text, kind); };
HOOK.render = () => render();
HOOK.openBlocking = () => { UI.wantBlock = true; };
HOOK.closeBlocking = name => { if (UI.modal === name) closeModal(true); };
function showError(msg){
  UI.lastErr = msg; const bar = $('errbar'); if (!bar) return;
  bar.innerHTML = '<b>⚠ 오류가 발생했습니다</b> <span>' + esc(msg) + '</span> <button data-ui="backup">JSON 백업 받기</button><button data-ui="errclose">닫기</button>';
  bar.classList.add('show');
}
window.addEventListener('error', e => showError((e.message || '알 수 없는 오류') + (e.lineno ? ' (줄 ' + e.lineno + ')' : '')));
window.addEventListener('unhandledrejection', e => showError(String(e.reason?.message || e.reason)));

/* ---------- 공통 조각 ---------- */
function bar(v, bad = false){ const x = clamp(v); return '<span class="prog ' + (bad ? (x > 76 ? 'bad' : x > 48 ? 'warn' : '') : (x < 25 ? 'bad' : x < 50 ? 'warn' : '')) + '"><i style="width:' + x + '%"></i></span>'; }
function btn(label, act, args = {}, sub = '', opt = {}){
  const a = ACTIONS[act]; const why = opt.skipCond ? null : (blockingState() && !a?.allowBlocked ? blockingState() : a?.cond ? a.cond(args) : null);
  return '<button class="abtn ' + (opt.cls || '') + '" data-act="' + act + '" data-args="' + J(args) + '"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '><b>' + esc(label) + '</b>' + (sub || why ? '<small>' + esc(why ? '⛔ ' + why : sub) + '</small>' : '') + '</button>';
}
function obtn(label, open, params = {}, sub = '', cls = ''){ return '<button class="abtn ' + cls + '" data-open="' + open + '" data-p="' + J(params) + '"><b>' + esc(label) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>'; }
function kv(rows){ return '<div class="kvs">' + rows.filter(Boolean).map(([k, v]) => '<div><span>' + esc(k) + '</span><b>' + v + '</b></div>').join('') + '</div>'; }
function relTag(rel){ return rel >= 90 ? '<span class="rel hi">신뢰 ' + Math.round(rel) + '</span>' : rel >= 60 ? '<span class="rel mid">신뢰 ' + Math.round(rel) + '</span>' : '<span class="rel lo">⚠ 신뢰 ' + Math.round(rel) + '</span>'; }
function resultCard(r){ if (!r) return ''; return '<div class="result-card ' + (r.interrupted ? 'int' : r.ok === false ? 'fail' : '') + '"><div class="rc-head"><b>' + (r.interrupted ? '⚠ ' : r.ok === false ? '✖ ' : '✓ ') + esc(r.title) + '</b><small>' + stamp(r.at) + '</small><button class="rc-x" data-ui="clearResult">×</button></div>' + r.lines.map(l => '<div>' + esc(l) + '</div>').join('') + '</div>'; }

/* ---------- 메인 화면 ---------- */
function preludeLabel(){ const p = preludePhase(); return p === 0 ? '정상 일상' : p < 3 ? '일부 이상 징후' : p < 5 ? '원인 불명 사건 보도' : '불안 고조'; }
function blockingModal(){ const e = st.events; if (st.ending && !st.ending.final) return 'ending'; if (e.crisis) return 'crisis'; if (e.combat) return 'combat'; if (e.encounter) return 'encounter'; if (e.night) return 'night'; if (e.travelEvent || st.player.travel) return 'travel'; return null; }
function blockKey(){ const e = st.events; return (e.crisis?.at || '') + '|' + (e.encounter?.at || '') + '|' + (e.combat ? 'c' : '') + '|' + (e.night?.clock || '') + '|' + (e.travelEvent?.at || '') + '|' + (st.player.travel?.startedAt || '') + '|' + (st.ending?.at || ''); }
function render(){
  if (!st) return;
  try { renderMain(); } catch(e){ console.error(e); showError('화면 갱신 오류: ' + e.message); }
  const bm = blockingModal();
  if (bm && UI.wantBlock !== false && !UI.dismissed[blockKey()] && UI.modal !== bm){ openModal(bm); }
  else if (UI.modal) refreshModal();
  UI.wantBlock = null;
}
function renderMain(){
  const p = st.player, c = st.cities[p.loc.city], tr = p.travel, d = B[p.loc.b];
  $('hudDay').textContent = 'DAY ' + dayOf() + ' · ' + hhmm();
  $('hudDate').textContent = dateStr() + ' · ' + partOfDay();
  const w = WEATHER[st.world.weather]; $('hudWeather').textContent = w.icon + ' ' + w.name;
  const base = baseHere();
  $('hudTemp').textContent = '외부 ' + (st.world.temp > 0 ? '+' : '') + st.world.temp + '℃' + (base ? ' · 실내 ' + Math.round(base.temp) + '℃' : '') + (st.world.snow > 5 ? ' · 적설 ' + Math.round(st.world.snow) + 'cm' : '');
  if (tr){ $('hudLoc').textContent = '🛣 ' + ROUTES[tr.rid].name; $('hudLoc2').textContent = CITIES[tr.from].name + ' → ' + CITIES[tr.to].name + ' · ' + wpName(tr.rid, tr.km); }
  else { $('hudLoc').textContent = CITIES[p.loc.city].name + ' · ' + d.name; const r = curRoom(); $('hudLoc2').textContent = CITIES[p.loc.city].districts[d.district] + (r ? ' · ' + r.floor + ' ' + r.name : ''); }
  const city = tr ? routeCityNear() : p.loc.city, cc = st.cities[city];
  if (!st.world.started){ $('hudStage').textContent = '● ' + preludeLabel(); $('hudStage').className = 'value safe'; $('hudStage2').textContent = '정부 기능 정상 · 출근·상점 운영'; }
  else { $('hudStage').textContent = '⚠ ' + stageLabel(cc); $('hudStage').className = 'value ' + (cc.failed ? 'bad' : cc.stage >= 6 ? 'warn' : ''); $('hudStage2').textContent = CITIES[city].name + ' · 국가 경계 ' + st.world.national.alert + '/5'; }
  const pw = tr ? null : buildingPower(p.loc.b);
  $('hudInfra').innerHTML = (pw ? (pw.any ? '⚡ ' + pw.source : '⚡ <span class="red">정전</span>') : '⚡ —') + ' · ' + (cc.water > 40 ? '🚰 정상' : '🚰 <span class="red">단수</span>');
  const sg = signals(); $('hudComm').innerHTML = '📶 ' + (sg.phone ? '통화' : '<span class="red">통화 불가</span>') + ' · 🌐 ' + (sg.web ? '인터넷' : '<span class="amber">인터넷 끊김</span>') + ' · 📻 ' + (sg.radio ? '라디오' : '—') + ' · 🔋 ' + Math.round(p.phone) + '%';
  // 상태 띠
  const unread = unreadCount(); const active = Object.entries(st.goals).filter(([, g]) => g.state === 'active').map(([k]) => GOAL_DEF[k].title);
  $('statusStrip').innerHTML = '<span class="' + (st.world.started ? 'v7-live' : 'v7-safe') + '">' + (st.world.started ? '● 감염 사태 ' + (Math.floor((now() - st.world.startedAt) / 1440) + 1) + '일째' : '● ' + preludeLabel() + ' · 정상 근무 가능') + '</span><span>💵 ' + nfmt(p.cash) + '원 · 💳 ' + nfmt(p.bank) + '원</span><span>🎯 ' + esc(active[0] || '목표 없음') + '</span>' + (unread ? '<button data-open="comm">📰 새 정보 ' + unread + '건</button>' : '') + '<button data-open="notebook">📓 정보수첩</button>';
  $('newsBadge').textContent = unread ? unread : '';
  // 장면 이미지
  const img = $('locPhoto'), key = tr ? (ROUTES[tr.rid].kind === 'mountain' ? 'LODGE' : 'STATION') : d.img;
  if (img.dataset.k !== key && IMAGES[key]){ img.src = IMAGES[key]; img.dataset.k = key; }
  const night = isNight(); img.style.filter = 'brightness(' + (night ? (pw && !pw.any ? .38 : .58) : st.world.started ? .8 : 1.05) + ') saturate(' + (st.world.started ? .7 : 1) + ')';
  $('artCaption').textContent = tr ? 'ROUTE / ' + ROUTE_KIND[ROUTES[tr.rid].kind].label : 'SECTOR / ' + CITIES[p.loc.city].districts[d.district];
  $('artMeta').textContent = (tr ? ROUTES[tr.rid].name : CITIES[p.loc.city].name + ' · ' + d.name) + ' · ' + (st.world.started ? 'OUTBREAK' : 'BEFORE THE FALL');
  // 독백 · 결과 · 서사
  $('mono').innerHTML = '<span class="v8-avatar">◉</span><div><small>PLAYER THOUGHTS · ' + (st.world.started ? 'SURVIVAL' : 'DAILY LIFE') + '</small><div>' + esc(situationMonologue()) + '</div></div>';
  $('resultCard').innerHTML = UI.hideResult === st.lastResult ? '' : resultCard(st.lastResult);
  renderNarrative();
  // 오른쪽 위젯
  const stats = [['체력', p.hp, false], ['허기', p.hunger, true], ['갈증', p.thirst, true], ['피로', p.fatigue, true], ['스트레스', p.stress, true]];
  $('stats').innerHTML = stats.map(([l, v, inv]) => '<div class="stat"><div class="statrow"><span>' + l + '</span><strong>' + Math.round(v) + ' / 100</strong></div>' + bar(inv ? 100 - v : v, false) + '</div>').join('');
  $('healthNote').innerHTML = '부상: <strong>' + esc(p.injury) + '</strong>' + (p.bleeding > 0 ? ' │ <span class="red">🩸 출혈</span>' : '') + ' │ 감염: <strong>' + (p.infected ? '<span class="red">N-17 감염</span>' : p.exposure ? '<span class="amber">노출 의심</span>' : '없음') + '</strong> │ 추위 ' + Math.round(p.cold) + ' │ 통증 ' + Math.round(p.pain);
  const goals = Object.entries(st.goals).filter(([, g]) => g.state === 'active').slice(0, 4);
  $('goalsW').innerHTML = goals.length ? goals.map(([k, g]) => '<div class="goal-row" data-open="goals"><b>🎯 ' + esc(GOAL_DEF[k].title) + '</b><small>' + esc(goalProgressText(k)) + '</small></div>').join('') : '<small class="dim">진행 중인 목표가 없습니다.</small>';
  const car = st.vehicles.car;
  const res = [['식량', foodTotal() + '개'], ['식수', r1(waterTotal()) + 'L'], ['차량', car.at?.b ? (car.at.b === p.loc.b ? '여기 · ' : B[car.at.b].name.slice(0, 8) + ' · ') + r1(car.fuel) + 'L' : car.at?.rid ? '도로 위 · ' + r1(car.fuel) + 'L' : '—'], ['소지 무게', r1(weightOf(p.inv)) + '/' + maxLoad() + 'kg']];
  if (base) res.push(['⌂ ' + base.name.slice(0, 7), '물 ' + r1(base.water) + 'L · ⚡' + Math.round(base.battery) + 'Wh'], ['⌂ 난방', base.heatSource + ' · ' + Math.round(base.temp) + '℃']);
  else res.push(['휴대전화', Math.round(p.phone) + '%'], ['라디오', hasRadio() ? Math.round(p.radioCharge) + '%' : '없음']);
  $('resources').innerHTML = res.map(([k, v]) => '<div class="resource"><div class="rk">' + esc(k) + '</div><div class="rv">' + esc(v) + '</div></div>').join('');
  const ci = st.intel.cities[city];
  $('worldNote').innerHTML = ci ? esc(CITIES[city].name) + ' 정보: ' + (st.world.started ? '감염 압력 ' + (ci.infection ?? '?') + ' · ' + esc(ci.stage || '') : '평상시') + ' <small>(' + esc(ci.source || '') + ', ' + ago(ci.at) + ')</small>' : '현재 도시 정보 미확인';
  $('recent').innerHTML = st.history.journal.slice(0, 7).map(j => '<div class="j-' + j.kind + '"><small>' + esc(j.t) + '</small> ' + esc(j.text) + '</div>').join('');
  document.querySelectorAll('#dock [data-open="base"]').forEach(b => { b.classList.toggle('dimmed', !st.world.started); b.title = st.world.started ? '거점 확보·운영' : '사태 이전: 자택 설비·보관만 가능'; });
}
function renderNarrative(){
  const p = st.player, ev = st.events.current, bm = blockingModal();
  let tag, title, body, choices = '';
  if (ev){ const S = STORY[ev.id]; tag = (typeof S.tag === 'function' ? S.tag(ev.ctx) : S.tag) || 'EVENT'; title = storyTitle(ev); body = S.body(ev.ctx);
    choices = S.options(ev.ctx).map((o, i) => { const why = o.cond ? o.cond(ev.ctx) : null; return '<button class="choice v8-primary-choice" data-act="storyChoice" data-args="' + J({ i }) + '"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '><span class="index">' + String(i + 1).padStart(2, '0') + '</span><span><b>' + esc(o.label) + '</b>' + (why ? '<small>⛔ ' + esc(why) + '</small>' : o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span></button>'; }).join(''); }
  else if (bm){ const T = { crisis:['⚠ OUTBREAK', '감염 사태 발생 — 대응이 필요하다', crisisText()], combat:['⚔ COMBAT', '전투 중', '교전을 마무리하거나 도주해야 한다.'], encounter:['⚠ ENCOUNTER', '눈앞의 위협', st.events.encounter?.desc || ''], night:['⏰ NIGHT', LEGACY.NIGHT_KINDS[st.events.night?.kind]?.title || '야간 사건', LEGACY.NIGHT_KINDS[st.events.night?.kind]?.body || ''], travel:['🛣 TRAVEL', p.travel ? ROUTES[p.travel.rid].name + ' 이동 중' : '이동', p.travel ? CITIES[p.travel.from].name + ' → ' + CITIES[p.travel.to].name + ' · ' + wpName(p.travel.rid, p.travel.km) + (st.events.travelEvent ? '\n\n⚠ ' + travelEventTitle(st.events.travelEvent) : '\n\n다음 지점까지 진행하거나 되돌아갈 수 있다.') : ''], ending:['🏁 ENDING', st.ending?.title || '', st.ending?.text || ''] }[bm];
    [tag, title, body] = T; choices = '<button class="choice v8-primary-choice" data-open="' + bm + '"><span class="index">!</span><span><b>' + (bm === 'travel' ? '이동 화면 열기' : '상황에 대응하기') + '</b></span></button>'; }
  else {
    const d = B[p.loc.b], bs = st.buildings[p.loc.b], pre = !st.world.started;
    tag = (pre ? 'DAY ' + dayOf() + ' · ' + WEEKDAYS[weekday()] + '요일 · ' + partOfDay() : '생존 DAY ' + dayOf() + ' · ' + partOfDay()) + ' · ' + CITIES[p.loc.city].name;
    title = d.name + (curRoom() ? ' — ' + curRoom().name : '');
    const lines = [d.desc];
    if (d.store) lines.push('🏪 ' + shopLabel(bs.shopMode) + (shopIsOpenNow(p.loc.b) ? ' · 영업 중' : ' · 지금은 영업하지 않음') + (pre ? '' : ' · ' + (cardOK(d.city) ? '카드 가능' : '현금만')));
    const here = npcVisibleHere(); if (here.length) lines.push('👥 이곳에 있는 사람: ' + here.map(n => npcName(n.id) + (n.injured ? '(부상)' : '')).join(', '));
    const b = st.bases[p.loc.b]; if (b?.designated) lines.push('⌂ 거점 · 방어력 ' + baseDefense(b) + ' · 확보 구역 ' + Object.values(bs.rooms).filter(r => r.secured).length + '/' + Object.keys(bs.rooms).length);
    if (st.world.started){ const k = st.intel.buildings[p.loc.b]; lines.push('⚠ 추정 위험 ' + (k?.danger ?? '미확인') + '/100' + (k ? ' (' + ago(k.at) + ')' : '') + (bs.noise > 20 ? ' · 🔊 이 일대 소음 ' + Math.round(bs.noise) : '')); }
    if (pre && p.loc.b === 'OFFICE') lines.push('💼 오늘 근무: ' + (canWorkToday() || '가능 · 09:00~18:00') + (st.work.minutes[dayOf()] ? ' · 누적 ' + durText(st.work.minutes[dayOf()]) : ''));
    body = lines.join('\n');
    choices = mainChoices().map((c, i) => { const attrs = c.open ? 'data-open="' + c.open + '"' : 'data-act="' + c.act + '" data-args="' + J(c.args) + '"'; return '<button class="choice ' + (c.primary ? 'v8-primary-choice' : '') + '" ' + attrs + (c.disabled ? ' disabled title="' + esc(c.disabled) + '"' : '') + '><span class="index">' + String(i + 1).padStart(2, '0') + '</span><span><b>' + esc(c.label) + '</b>' + (c.disabled ? '<small>⛔ ' + esc(c.disabled) + '</small>' : c.sub ? '<small>' + esc(c.sub) + '</small>' : '') + '</span></button>'; }).join('');
  }
  $('incident').textContent = '● ' + tag; $('storytitle').textContent = title; $('storybody').textContent = body; $('choices').innerHTML = choices;
  $('quick').innerHTML = ev || bm ? '' : '<div class="v06quicktitle">◈ 즉시 행동</div><div class="v06quickactions">' + quickActions().map(q => btn(q.label, q.act, q.args, '', { cls:'qbtn' })).join('') + '</div>';
}
function goalProgressText(k){ const g = st.goals[k];
  return { survive:'사태 ' + (g.progress || 0) + '일째', coworkers:'확인·구조 ' + (g.progress || 0) + '/3', research:'단서 ' + (g.progress || 0) + '/4', self:g.since ? '조건 유지 ' + (g.progress || 0) + '/7일' : '조건 미충족', community:'동료 ' + (g.progress || 0) + '/3', infra:'작업 ' + (g.progress || 0) + '/2' }[k] || GOAL_DEF[k].desc.slice(0, 40) + '…'; }

/* ---------- 모달 ---------- */
const MODALS = {};
function openModal(name, params = {}, push = true){
  if (!MODALS[name]){ toast('화면을 찾을 수 없습니다: ' + name); return; }
  if (push && UI.modal && UI.modal !== name) UI.stack.push({ name:UI.modal, params:UI.params });
  UI.modal = name; UI.params = params || {}; UI.showResult = false;
  $('overlay').classList.add('show'); document.body.classList.add('modal-open'); refreshModal(true);
}
function refreshModal(top = false){
  const M = MODALS[UI.modal]; if (!M) return;
  const body = $('modbody'), sc = body.scrollTop;
  try {
    $('modtitle').textContent = typeof M.title === 'function' ? M.title(UI.params) : M.title;
    $('modkicker').textContent = M.kicker || UI.modal.toUpperCase();
    body.innerHTML = (UI.showResult && st.lastResult ? resultCard(st.lastResult) : '') + M.html(UI.params);
  } catch(e){ console.error(e); body.innerHTML = '<div class="v7-warning">화면을 그리는 중 오류가 발생했습니다: ' + esc(e.message) + '</div>'; showError('화면 오류(' + UI.modal + '): ' + e.message); }
  $('modBack').style.display = UI.stack.length ? '' : 'none';
  if (!top) body.scrollTop = sc; else body.scrollTop = 0;
  if (M.after) M.after(UI.params);
}
function closeModal(force = false){
  const bm = blockingModal();
  if (!force && bm && UI.modal === bm) UI.dismissed[blockKey()] = true;
  UI.modal = null; UI.stack = []; $('overlay').classList.remove('show'); document.body.classList.remove('modal-open'); renderMain();
}
function backModal(){ const prev = UI.stack.pop(); if (prev) openModal(prev.name, prev.params, false); else closeModal(); }

/* ---------- 클릭 위임 ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act],[data-open],[data-ui],[data-set]'); if (!t || t.disabled) return;
  if (t.dataset.set){ const kv2 = JSON.parse(t.dataset.set); Object.assign(st.ui, kv2); if (UI.modal) refreshModal(); else renderMain(); return; }
  if (t.dataset.open){ const p = t.dataset.p ? JSON.parse(t.dataset.p) : {}; if (t.dataset.open === 'newgame') return uiNewGame(); openModal(t.dataset.open, p, !!UI.modal); return; }
  if (t.dataset.ui) return uiCommand(t.dataset.ui, t);
  if (t.dataset.act){
    const args = t.dataset.args ? JSON.parse(t.dataset.args) : {}; const before = blockKey();
    const r = runAction(t.dataset.act, args);
    if (UI.modal && r.ok !== undefined){ UI.showResult = !!st.lastResult && !ACTIONS[t.dataset.act]?.quiet; }
    if (blockKey() !== before) UI.dismissed = {};
    const bm = blockingModal();
    if (UI.modal && !bm && ['crisis','combat','encounter','night','travel','ending'].includes(UI.modal)) closeModal(true);
    else if (bm && UI.modal !== bm) openModal(bm, {}, false);
    else if (UI.modal) refreshModal();
  }
});
$('closeMod').onclick = () => closeModal(); $('modBack').onclick = backModal;
$('overlay').addEventListener('click', e => { if (e.target === $('overlay')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && UI.modal) (UI.stack.length ? backModal() : closeModal()); });
function uiCommand(cmd, el){
  if (cmd === 'save'){ save(true); return; }
  if (cmd === 'load'){ const r = loadGame(); if (r.ok){ UI.dismissed = {}; closeModal(true); render(); toast('저장된 게임을 불러왔습니다.'); } else toast(r.error || '저장 기록이 없습니다.'); return; }
  if (cmd === 'backup') return exportSave();
  if (cmd === 'import') return $('saveFile').click();
  if (cmd === 'newgame') return uiNewGame();
  if (cmd === 'clearResult'){ UI.hideResult = st.lastResult; UI.showResult = false; renderMain(); if (UI.modal) refreshModal(); return; }
  if (cmd === 'errclose'){ $('errbar').classList.remove('show'); return; }
  if (cmd === 'close') return closeModal();
}
function uiNewGame(){ if (!confirm('현재 진행을 지우고 DAY 0부터 새로 시작할까요? (감염 발생 시점은 새로 무작위로 정해집니다)')) return; newGame(); UI.dismissed = {}; UI.stack = []; save(); closeModal(true); openModal('help', { intro:true }); render(); }
function exportSave(){ try { save(); const blob = new Blob([JSON.stringify(st, null, 1)], { type:'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'DAY_ZERO_v11_DAY' + dayOf() + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); toast('저장 파일을 내려받았습니다.'); } catch(e){ showError('백업 실패: ' + e.message); } }
$('saveFile').addEventListener('change', async e => {
  const f = e.target.files?.[0]; if (!f) return;
  try { const res = importJSON(await f.text()); if (!res.ok) throw new Error(res.error || '형식 오류');
    if (!confirm('현재 진행을 이 저장 파일로 바꿀까요?')) return; st = res.state; save(); UI.dismissed = {}; closeModal(true); render();
    toast('저장 파일을 불러왔습니다.' + (res.notes?.length ? ' (변환 안내 ' + res.notes.length + '건 — 일지 확인)' : '')); for (const n of res.notes || []) record('변환 안내: ' + n, 'system');
  } catch(err){ showError('불러오기 실패: ' + err.message); } finally { e.target.value = ''; }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
window.addEventListener('beforeunload', () => save());
