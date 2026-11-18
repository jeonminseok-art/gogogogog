/* ===== DAY ZERO 3.0 UI · 3/3 · 그리기, 행동 실행(runAction), 입력, 시작 ===== */
let insideAction = false;
function say(message, error = false){
  view.message = String(message ?? '');
  view.error = error;
  if (view.message){ polite.textContent = ''; polite.textContent = view.message; }
}
function alertKind(){
  if (!st) return null;
  const e = st.events;
  if (!st.player.alive) return 'death';
  return e.crisis ? 'crisis' : e.combat ? 'combat' : e.encounter ? 'encounter' : e.night ? 'night' : e.travelEvent ? 'travelEvent' : null;
}
function alertMessage(kind){
  return { death:'사망했습니다.', crisis:'긴급 상황이 발생했습니다. 이야기 화면에서 대응을 고르세요.', combat:'전투가 시작됐습니다.',
    encounter:'위협과 마주쳤습니다.', night:'한밤중에 사건이 일어났습니다.', travelEvent:'도로 위에서 상황이 생겼습니다.' }[kind] || '';
}
const FOCUS_ATTRS = ['id', 'data-choice', 'data-args', 'data-tab', 'data-value', 'data-item', 'data-action', 'data-select-job', 'data-select-vehicle', 'data-toggle-trait', 'data-toggle-asset', 'data-destination'];
function captureFocus(){
  const current = document.activeElement;
  if (!current || !current.closest || !current.closest('#dz-app')) return null;
  const matched = FOCUS_ATTRS.filter(a => current.hasAttribute(a));
  if (!matched.length) return null;
  return { scope:current.closest('#dz-sheet') ? sheet : appEl, selector:current.localName + matched.map(a => '[' + a + '="' + CSS.escape(current.getAttribute(a)) + '"]').join(''), inMain:!!current.closest('#dz-main') };
}
function applyInventoryFilter(){
  const q = view.filter.trim().toLowerCase();
  for (const list of mainEl.querySelectorAll('[data-filter-list]')){
    let any = false;
    for (const li of list.children){
      const ok = (!q || (li.dataset.filterName || '').includes(q)) && (view.cat === 'all' || li.dataset.filterCat === view.cat)
        && (view.state === 'all' || (li.dataset.filterState || '').split(' ').includes(view.state));
      li.hidden = !ok;
      any ||= ok;
    }
    const empty = list.nextElementSibling;
    if (empty?.hasAttribute('data-filter-empty')){
      empty.hidden = any;
      if (!any && list.children.length) empty.textContent = '검색·분류 조건에 맞는 물품이 없습니다.';
    }
  }
}
function focusHeading(){
  const target = mainEl.querySelector('#u3-scene-title') || mainEl.querySelector('#u3-page-title') || mainEl;
  target.focus({ preventScroll:true });
}
function vehiclePanelView(){
  return backButtonHTML()
    + pageHead('VEHICLE', '차량 상태와 진단', '위치·연료·고장·수리·재탑승. 모든 값은 지금의 차량 상태입니다.') + messageHTML() + resultHTML() + vehicleHTML();
}
function render(){
  const focus = captureFocus();
  const game = view.screen === 'game' && !!st;
  appEl.dataset.screen = view.screen;
  topEl.innerHTML = topView();
  railEl.hidden = !game;
  hudEl.hidden = !game;
  navEl.hidden = !game;
  bodyEl.classList.toggle('is-solo', !game);
  if (view.screen === 'title') mainEl.innerHTML = titleView();
  else if (view.screen === 'creator') mainEl.innerHTML = creatorView();
  else if (game){
    if (view.panel === 'vehicle' && !st.vehicles.car.owned && !st.vehicles.bike?.owned) view.panel = null;
    railEl.innerHTML = railView();
    navEl.innerHTML = navView();
    hudEl.innerHTML = hudView();
    const views = { story:storyView, inventory:inventoryView, character:characterView, map:mapView, log:logView };
    mainEl.innerHTML = view.panel === 'home' ? homeView() : view.panel === 'vehicle' ? vehiclePanelView() : (views[view.tab] || storyView)();
    applyInventoryFilter();
  }
  if (view.sheet) renderSheet();
  view.clockFlash = false;
  if (view.focusScene){
    view.focusScene = false;
    window.scrollTo(0, 0);
    focusHeading();
    return;
  }
  const same = focus && focus.scope.querySelector(focus.selector);
  if (same) same.focus({ preventScroll:true });
  else if (focus?.inMain) focusHeading();
}
function renderSheet(){
  if (!view.sheet) return;
  const { name, value } = view.sheet;
  const [title, body] = sheetBody(name, value);
  const top = sheetContent.scrollTop;
  sheetTitle.textContent = title;
  sheetContent.innerHTML = body;
  sheetContent.scrollTop = top;
  if (name === 'market'){
    const q = view.marketFilter.toLowerCase();
    let any = false;
    for (const li of sheetContent.querySelectorAll('[data-market-name]')){ li.hidden = !li.dataset.marketName.includes(q); any ||= !li.hidden; }
    const empty = $('u3-market-empty');
    if (empty) empty.hidden = any;
  }
}
function showSheet(name, value = null){
  if (!sheet.open) view.focusBack = document.activeElement;
  view.sheet = { name, value };
  renderSheet();
  if (!sheet.open) sheet.showModal();
  sheetContent.scrollTop = 0;
}
function dismissSheet(restore = true){
  view.sheet = null;
  if (sheet.open) sheet.close();
  if (restore && view.focusBack?.isConnected) view.focusBack.focus();
  view.focusBack = null;
}
function enter(screen){
  view.screen = screen;
  view.tab = 'story';
  view.panel = null;
  view.message = '';
  view.destination = null;
  view.route = null;
  view.city = st?.player.loc.city ?? null;
  view.storyPin = null;
  view.routineKey = null;
  view.clockDelta = 0;
  dismissSheet(false);
  view.focusScene = true;
  render();
}
function changeTab(tab, sub = null){
  if (view.screen !== 'game' || !TABS.some(([id]) => id === tab)) return;
  view.tab = tab;
  view.panel = null;
  if (sub) view.sub[tab] = sub;
  view.message = '';
  dismissSheet(false);
  view.focusScene = true;
  render();
}
function openPanel(value){
  if (value === 'power'){ view.panel = 'home'; view.sub.home = 'power'; }
  else if (value === 'home'){ view.panel = 'home'; if (view.sub.home === 'power') view.sub.home = 'rooms'; }
  else view.panel = value;
  view.message = '';
  dismissSheet(false);
  view.focusScene = true;
  render();
}
function perform(id, args){
  if (!st) return;
  view.message = '';
  view.error = false;
  const before = { m:now(), b:st.player.loc.b, road:onRoad(), alert:alertKind(), result:st.lastResult, ending:!!st.ending };
  insideAction = true;
  let result;
  try { result = runAction(id, args); }
  catch (error){ console.error(error); result = { ok:false, msg:'처리 중 오류가 발생했습니다: ' + error.message }; }
  finally { insideAction = false; }
  if (id === 'moveTo' && (result.ok || st.player.localTravel)) view.destination = null;
  if (id === 'depart' && (result.ok || st.player.travel || st.player.localTravel)) view.route = null;
  if (id === 'mainStoryChoice' && result.ok && !(safe(() => storyCards(), []) || []).some(card => card.id === view.storyPin)) view.storyPin = null;
  if (result.ok === false && result.msg) say(result.msg, true);
  const delta = now() - before.m;
  view.clockDelta = delta;
  view.clockFlash = delta > 0;
  if (st.lastResult && st.lastResult !== before.result){
    polite.textContent = '';
    polite.textContent = plain(st.lastResult.title) + '. ' + plain((st.lastResult.lines || [])[0] || '') + (delta > 0 ? ' 지금 ' + hhmm() + ', ' + durText(delta) + ' 경과.' : '');
  }
  const alertNow = alertKind();
  if (alertNow && alertNow !== before.alert){ assertive.textContent = ''; assertive.textContent = alertMessage(alertNow); }
  const moved = st.player.loc.b !== before.b || onRoad() !== before.road;
  const travelAction = ['moveTo', 'depart', 'commuteBus', 'resumeLocal', 'retreatLocal', 'travelStep'].includes(id);
  if ((alertNow && alertNow !== before.alert) || !st.player.alive || (!!st.ending && !before.ending) || (travelAction && (moved || result.ok))){
    if (view.sheet?.name !== 'settings') dismissSheet(false);
    view.panel = null;
    view.tab = 'story';
    view.focusScene = true;
  } else if (moved) view.focusScene = view.tab === 'story' && !view.panel;
  render();
}
function createDraft(){
  const jobs = Object.keys(CREATOR.jobs);
  return { name:'', job:jobs.includes('office') ? 'office' : jobs[0], mode:'walk', traits:[], assets:[] };
}
function beginDraft(){
  view.draft = createDraft();
  view.open = new Set(['job', 'mode']);
  enter('creator');
}
function startDraft(){
  const check = creatorCheck(view.draft);
  if (!check.ok){ say(check.errors.join(' '), true); render(); return; }
  if (view.saved && !view.overwrite) return showSheet('overwrite');
  const result = start20(view.draft);
  view.overwrite = false;
  if (!result.ok){ say(result.errors.join(' '), true); render(); return; }
  view.saved = canStore() && !!localStorage.getItem(SAVE_KEY);
  view.loadProblem = '';
  enter('game');
}
function restoreGame(){
  const result = load20();
  if (result.ok){
    view.saved = true;
    view.loadProblem = '';
    enter('game');
    if (result.recovered || result.error){ say('저장 데이터에 문제가 있어 이전 기록을 복구했습니다.'); render(); }
    return;
  }
  const problem = result.error || '저장된 진행이 없습니다.';
  if (view.screen === 'title') view.loadProblem = problem;
  else say(problem, true);
  render();
}
function exportGame(){
  if (!st) return;
  const file = new Blob([JSON.stringify(st, null, 2)], { type:'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'DAY_ZERO_3_0_DAY_' + dayOf() + '_' + hhmm().replace(':', '') + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const SIMPLE_SHEETS = new Set(['settings', 'market', 'people', 'search', 'facilities', 'barter', 'craft', 'hud']);
function uiAction(key, element){
  const value = element.dataset.value;
  if (SIMPLE_SHEETS.has(key)) return showSheet(key);
  switch (key){
    case 'close': dismissSheet(); return;
    case 'new': beginDraft(); return;
    case 'resume':
    case 'load': restoreGame(); return;
    case 'title': enter('title'); return;
    case 'start': startDraft(); return;
    case 'confirm-start': view.overwrite = true; dismissSheet(false); startDraft(); return;
    case 'save':
      if (save(true)){ view.saved = true; say('이 기기에 진행을 저장했습니다.'); }
      else if (!view.message) say('이 기기에 저장할 수 없습니다. JSON으로 내보낼 수 있습니다.', true);
      render();
      return;
    case 'export': exportGame(); return;
    case 'import': saveInput.click(); return;
    case 'journal': changeTab('log', 'activity'); return;
    case 'news': changeTab('log', 'news'); return;
    case 'travel': changeTab('map'); return;
    case 'tab': changeTab(value); return;
    case 'panel': openPanel(value); return;
    case 'close-panel': view.panel = null; view.focusScene = true; render(); return;
    case 'sub': { const [area, id] = String(value).split(':'); view.sub[area] = id; render(); return; }
    case 'cat': view.cat = value; render(); return;
    case 'state': view.state = value; render(); return;
    case 'stat-help': view.statHelp = view.statHelp === value ? null : value; render(); return;
    case 'article':
    case 'person':
    case 'slot':
    case 'room':
    case 'object':
    case 'daily': showSheet(key, value); return;
    case 'item': showSheet('item', { id:element.dataset.item, source:value }); return;
    case 'journal-travel': view.destination = value; view.city = B[value]?.city || view.city; changeTab('map'); return;
    case 'plan-route': view.route = value; view.destination = null; changeTab('story'); return;
    case 'clear-travel': view.route = null; view.destination = null; view.focusScene = true; render(); return;
    case 'story-card': view.storyPin = value; view.routineKey = null; changeTab('story'); return;
    case 'routine-mode': view.storyPin = null; view.routineKey = sceneKey(); view.focusScene = true; render(); return;
  }
}
appEl.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
  const data = button.dataset;
  if (data.tab) return changeTab(data.tab);
  if (data.choice) return perform(data.choice, JSON.parse(data.args || '{}'));
  if (data.action) return uiAction(data.action, button);
  if (data.destination){
    view.destination = data.destination;
    render();
    $('u3-map-plan')?.scrollIntoView({ block:'nearest' });
    return;
  }
  if (view.screen !== 'creator') return;
  if (data.selectJob) view.draft.job = data.selectJob;
  if (data.selectVehicle) view.draft.mode = data.selectVehicle;
  for (const [id, key] of [[data.toggleTrait, 'traits'], [data.toggleAsset, 'assets']]){
    if (!id) continue;
    const old = view.draft[key];
    view.draft[key] = old.includes(id) ? old.filter(x => x !== id) : [...old, id];
  }
  view.message = '';
  render();
});
appEl.addEventListener('toggle', event => {
  const key = event.target.dataset?.remember;
  if (!key || !event.target.isConnected) return;
  if (event.target.open) view.open.add(key);
  else view.open.delete(key);
}, true);
appEl.addEventListener('input', event => {
  const id = event.target.id;
  if (id === 'u3-name' && view.draft) view.draft.name = event.target.value;
  else if (id === 'u3-filter'){ view.filter = event.target.value; applyInventoryFilter(); }
  else if (id === 'u3-market-filter'){
    view.marketFilter = event.target.value;
    const q = view.marketFilter.toLowerCase();
    let any = false;
    for (const li of sheetContent.querySelectorAll('[data-market-name]')){ li.hidden = !li.dataset.marketName.includes(q); any ||= !li.hidden; }
    const empty = $('u3-market-empty');
    if (empty) empty.hidden = any;
  }
});
appEl.addEventListener('change', event => {
  if (event.target.id === 'u3-map-city'){ view.city = event.target.value; view.destination = null; render(); }
});
document.addEventListener('keydown', event => {
  if (view.screen !== 'game' || sheet.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName || '')) return;
  if (!/^[1-9]$/.test(event.key) || view.tab !== 'story' || view.panel) return;
  const list = mainEl.querySelector('[data-choice-list]');
  const choice = list?.querySelectorAll(':scope > .u3-choice')[Number(event.key) - 1];
  if (choice && choice.getAttribute('aria-disabled') !== 'true'){ event.preventDefault(); choice.focus(); choice.click(); }
});
sheet.addEventListener('cancel', event => { event.preventDefault(); dismissSheet(); });
sheet.addEventListener('click', event => {
  if (event.target !== sheet) return;
  const r = sheet.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dismissSheet();
});
saveInput.addEventListener('change', async () => {
  const file = saveInput.files[0];
  saveInput.value = '';
  if (!file) return;
  try {
    const result = importJSON(await file.text());
    if (!result.ok){ say(result.error || '저장 파일을 읽을 수 없습니다.', true); if (view.screen === 'title') view.loadProblem = view.message; render(); return; }
    st = result.state;
    view.saved = save();
    view.loadProblem = '';
    enter('game');
    say('JSON 저장을 불러왔습니다.' + (result.notes?.length ? ' ' + result.notes.join(' ') : ''));
    render();
  } catch (error){
    say('저장 파일을 읽을 수 없습니다. ' + error.message, true);
    render();
  }
});
const reflow = window.matchMedia('(max-width: 899px)');
reflow.addEventListener?.('change', () => { if (view.screen === 'game') render(); });
HOOK.toast = message => say(message, true);
HOOK.render = () => { if (!insideAction && view.screen === 'game') render(); };
const resume = load20();
view.saved = resume.ok;
if (resume.error) view.loadProblem = resume.ok ? '손상된 저장 대신 이전 기록을 복구했습니다.' : '저장 데이터 오류. ' + resume.error;
render();
