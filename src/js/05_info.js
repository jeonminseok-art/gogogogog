/* ===================== 정보 · 통신 · 뉴스 =====================
   실제 세계 상태 ↔ 플레이어 지식(st.intel) 분리. 정보는 출처·시각·신뢰도·유효기간을 가진다.
   뉴스는 실제 상태 변화에서 생성되고, 기사에 담긴 '주장(claims)'을 읽어야 지식이 갱신된다. */

const CH = { tv:'TV 뉴스', web:'인터넷 뉴스', forum:'지역 커뮤니티·SNS', sms:'재난문자', gov:'정부 공식 발표', radio:'라디오', police:'경찰 무전', military:'군 무전', infra:'시설 무전',
             sat:'위성 인터넷 (해외)', scout:'현장 관측', people:'동료·지인', doc:'종이 문서', archive:'이전 기록' };
const STALE = { route:360, city:1440, building:720, npc:720 };

/* ---------- 지식 갱신 ---------- */
function intelLog(title, body, source, rel = 70, place = null, at = now()){
  st.intel.log.unshift({ at, title, body, source, rel, place }); if (st.intel.log.length > 260) st.intel.log.length = 260;
}
function learnRoute(rid, status, at, source, rel, detail = ''){
  const cur = st.intel.routes[rid];
  if (cur && cur.at > at && cur.rel >= rel) return false;   // 더 최신·신뢰도 높은 정보 유지
  st.intel.routes[rid] = { status, at, source, rel, detail };
  if (ROUTES[rid].hidden && !(('route:' + rid) in st.intel.facts)){ st.intel.facts['route:' + rid] = now(); record('새 경로 발견: ' + ROUTES[rid].name + ' (' + source + ')', 'good'); }
  return true;
}
function learnCity(cid, fields, at, source, rel){
  const cur = st.intel.cities[cid] || {}; if (cur.at > at && cur.rel >= rel) return false;
  st.intel.cities[cid] = Object.assign({}, cur, fields, { at, source, rel }); return true;
}
function learnBuilding(bid, fields, at, source, rel){
  const cur = st.intel.buildings[bid] || {}; if (cur.at > at && cur.rel >= rel && !fields.force) return false;
  st.intel.buildings[bid] = Object.assign({}, cur, fields, { known:true, at, source, rel }); return true;
}
function learnNpc(nid, city, b, at, source, rel, note = ''){
  const cur = st.intel.npcs[nid]; if (cur && cur.at > at) return false;
  st.intel.npcs[nid] = { city, b, at, source, rel, note }; return true;
}
function learnFact(key, source, text){
  if (key in st.intel.facts) return false; st.intel.facts[key] = now();
  if (text) intelLog('단서: ' + text, text, source, 90); return true;
}
function knows(key){ return key in st.intel.facts; }
function routeKnown(rid){ return !ROUTES[rid].hidden || knows('route:' + rid); }
function intelAge(x){ return x ? now() - x.at : Infinity; }
function routeIntel(rid){
  const x = st.intel.routes[rid];
  if (!x) return { label:'미확인', status:'unknown', age:'—', rel:0, stale:true };
  const stale = intelAge(x) > STALE.route;
  return { label:ROUTE_STATUS[x.status] || x.status, status:x.status, age:ago(x.at), rel:x.rel, stale, source:x.source, detail:x.detail };
}
// 현장에서 직접 확인 (신뢰도 100)
function observeCity(cid, source = '현장 관측'){
  const c = st.cities[cid]; if (!c) return;
  learnCity(cid, { infection:cityPressure(cid), control:Math.round(c.control), power:Math.round(c.power), water:Math.round(c.water), mobile:Math.round(c.mobile), stage:stageLabel(c), food:Math.round(c.food), shelter:c.shelterOpen }, now(), source, 92);
}
function observeBuilding(bid, source = '현장 확인', deep = false){
  const bs = st.buildings[bid]; const f = { danger:dangerEstimate(bid), shop:bs.shopMode, occupied:bs.occupiedBy, visitedAt:now() };
  if (deep) f.infestation = bs.infestation;
  learnBuilding(bid, f, now(), source, deep ? 100 : 85);
}
function observeRoute(rid, source = '현장 관측'){ const r = st.routes[rid]; learnRoute(rid, r.status, now(), source, 100, routeDetail(rid)); }
function routeDetail(rid){
  const r = st.routes[rid], d = ROUTES[rid], parts = [];
  if (r.closed) parts.push(r.closed.reason);
  if (r.block) parts.push(r.block.reason + ' (' + r.block.km + 'km 지점)');
  if (r.snowClosed) parts.push('적설로 차량 통행 불가');
  for (const [cid, cp] of Object.entries(r.checkpoints)) parts.push((cp.by === 'army' ? '군' : '경찰') + ' ' + ({ inspect:'검문소', evac:'대피 유도 검문', cordon:'봉쇄선', safegate:'안전구역 접수 검문' }[cp.mode]) + ' (' + CITIES[cid].name + ' 측)');
  if (r.traffic > 70) parts.push('교통량 ' + Math.round(r.traffic) + '/100');
  return parts.join(' · ') || '특이사항 없음';
}
function dangerEstimate(bid){ const d = B[bid], bs = st.buildings[bid]; if (!st.world.started) return 0; return Math.round(clamp(cityPressure(d.city) * .45 + bs.infestation * 9 + bs.noise * .2 + d.risk * .25)); }

/* ---------- 통신 채널 접근 조건 ---------- */
function hasRadio(){ const p = st.player; const base = st.bases[p.loc.b]; return (p.inv.radio || 0) > 0 || (!p.travel && base && (base.designated || p.loc.b === 'HOME') && ((base.storage.radio || 0) > 0 || base.installed.radio)); }
function signals(){
  const p = st.player, city = p.travel ? routeCityNear() : p.loc.city, c = st.cities[city] || {};
  const bid = p.travel ? null : p.loc.b; const base = bid ? st.bases[bid] : null;
  const pw = bid ? buildingPower(bid) : { any:false, grid:false, gen:false };
  return {
    city,
    tv: !!bid && !!B[bid]?.tv && (pw.grid || pw.gen),
    web: p.phone > 3 && (c.internet || 0) > 35,
    sms: p.phone > 0 && (c.mobile || 0) > 20,
    phone: p.phone > 2 && (c.mobile || 0) > 25,
    radio: hasRadio() && (p.radioCharge > 0 || (base?.installed.radio && pw.any)),
    sat: !!base && base.installed.satellite && base.devices.satellite && pw.any && st.world.national.alert < 6,
    stations:{ KBS:true, BRFM:st.world.radio.BRFM && ['BUKRYEONG','BAEKSAN','HACHEON','DOUNSAN'].includes(city), SURV:st.world.radio.SURV }
  };
}
function routeCityNear(){ const t = st.player.travel; if (!t) return st.player.loc.city; const d = ROUTES[t.rid]; const fromA = t.dir === 1; const nearA = fromA ? t.km < d.km / 2 : t.km > d.km / 2; return nearA ? d.a : d.b; }

/* ---------- 기사 생성 ---------- */
function pushNews(o){
  // o: {key, channel, title, paras[], city, rel, claims, official, ttl, at}
  if (o.key && o.key in st.news.keys) return null;
  const id = 'N' + (++st.news.seq);
  const it = { id, key:o.key || id, at:o.at ?? now(), channel:o.channel, source:o.source || CH[o.channel], city:o.city || 'BUKRYEONG', title:o.title,
    body:(o.paras || []).join('\n\n'), rel:o.rel ?? 70, claims:o.claims || [], official:!!o.official, read:false, received:false, expires:(o.at ?? now()) + (o.ttl ?? 1440), topic:o.topic || 'general' };
  if (o.key) st.news.keys[o.key] = now();
  st.news.items.unshift(it);
  if (st.news.items.length > 420){ const i = st.news.items.map(x => !x.read && !x.received).lastIndexOf(true); st.news.items.splice(i >= 0 ? i : st.news.items.length - 1, 1); }
  // 재난문자는 그 순간 해당 지역 이동통신이 살아 있어야 수신된다
  if (o.channel === 'sms' && !o.personal){ const sg = signals(); if (sg.sms && (!o.cityOnly || sg.city === it.city)){ it.received = true; HOOK.notify('📲 재난문자: ' + it.title, 'sms'); } else it.missed = true; }
  if (o.personal){ it.received = true; it.read = true; it.source = o.source || '개인 문자'; applyClaims(it, '개인 문자'); HOOK.notify('📱 ' + it.title, 'sms'); }
  return it;
}
function canRead(it){
  if (it.read || it.received) return true;
  if (now() > it.expires) return false;
  const s = signals();
  if (it.channel === 'tv' || it.channel === 'gov') return s.tv || (it.channel === 'gov' && (s.web || s.radio));
  if (it.channel === 'web') return s.web;
  if (it.channel === 'forum') return s.web && (st.cities[it.city]?.internet ?? 0) > 35;
  if (it.channel === 'radio') return s.radio && (it.station ? s.stations[it.station] : true);
  if (it.channel === 'sat') return s.sat;
  return false;
}
function applyClaims(it, sourceLabel){
  for (const c of it.claims){
    if (c.t === 'route') learnRoute(c.id, c.status, it.at, sourceLabel, it.rel, c.detail || '');
    else if (c.t === 'city') learnCity(c.id, c.f, it.at, sourceLabel, it.rel);
    else if (c.t === 'building') learnBuilding(c.id, c.f, it.at, sourceLabel, it.rel);
    else if (c.t === 'npc') learnNpc(c.id, c.city, c.b, it.at, sourceLabel, it.rel, c.note || '');
    else if (c.t === 'fact') learnFact(c.key, sourceLabel, c.text);
  }
}
function readNewsItem(id){
  const it = st.news.items.find(x => x.id === id); if (!it) return { ok:false, msg:'기사를 찾을 수 없습니다.' };
  if (!canRead(it)) return { ok:false, msg:'현재 이 매체를 수신할 수 없습니다. 이미 저장한 기사만 볼 수 있습니다.' };
  if (it.read) return { ok:true, already:true };
  const r = advanceTime(it.channel === 'sat' ? 4 : it.channel === 'radio' ? 3 : 2, { activity:'idle' });
  if (r.interrupted) return { ok:false, interrupted:r.interrupted };
  if (['web','forum'].includes(it.channel)) st.player.phone = Math.max(0, st.player.phone - 1);
  it.read = true; applyClaims(it, CH[it.channel] + ' · ' + it.source);
  if (it.claims.length) intelLog(it.title, it.body.slice(0, 400), CH[it.channel] + ' · ' + it.source, it.rel, null, it.at);
  return { ok:true, item:it };
}
function unreadCount(){ return st.news.items.filter(x => !x.read && (x.received || canRead(x))).length; }

/* ---------- 사태 이전: 서서히 쌓이는 이상 징후 ---------- */
function rowToNews(row, at, key){
  const [channel, section, title, body, loc, conf] = row;
  const city = B[loc]?.city || 'BUKRYEONG';
  return pushNews({ key, at, channel:channel === 'sms' ? 'sms' : channel, title, city, rel:conf, topic:'prelude',
    paras:['[' + section + ']', ...String(body).split('\n\n')], claims:[], ttl:4320 });
}
function publishPrelude(initial = false){
  const ph = preludePhase();
  if (initial){ // 이전 며칠의 배경 기사 (보관 기록)
    const rows = [LEGACY.V09_PRELUDE[0][1], LEGACY.V09_PRELUDE[0][2], LEGACY.V09_PRELUDE[0][0]];
    rows.forEach((r, i) => rowToNews(r, -((4 - i) * 400), 'prelude-arch-' + i));
  }
  for (let k = 1; k <= Math.min(5, ph); k++) LEGACY.V09_PRELUDE[k].forEach((r, i) => rowToNews(r, now(), 'prelude-' + k + '-' + i));
}
function preludeSlotArticle(){
  const pool = [...LEGACY.V09_PRE_NEWSROOM.map(([ch, cat, t, p1, p2, loc]) => [ch, cat, t, p1 + '\n\n' + p2, loc, ch === 'forum' ? 52 : 90]), ...LEGACY.V10_EXTRA_ARTICLES];
  const slot = 'slot:' + dayOf() + ':' + (hourOf() < 12 ? 'am' : hourOf() < 17 ? 'pm' : 'ev');
  if (slot in st.news.keys) return;
  st.news.keys[slot] = now();
  const idx = pool.findIndex((r, i) => !st.news.poolUsed.includes(i));
  if (idx >= 0){ st.news.poolUsed.push(idx); rowToNews(pool[idx], now(), 'pool-' + idx); }
  else weatherArticle();
}
function weatherArticle(){
  const w = WEATHER[st.world.weather], key = 'weather:' + dayOf(); if (key in st.news.keys) return;
  pushNews({ key, channel:'web', title:'[' + dateStr() + '] 북령 광역권 날씨 — ' + w.icon + ' ' + w.name + ', 낮 기온 ' + (st.world.baseTemp > 0 ? '+' : '') + st.world.baseTemp + '℃', city:'BUKRYEONG', rel:95, topic:'weather',
    paras:['기상센터는 오늘 북령 광역권에 ' + w.name + ' 날씨가 이어진다고 밝혔다. 산악 지역의 체감 온도는 도심보다 4~7℃ 낮다.',
           st.world.snow > 10 ? '도운산 관리도로 등 산악 구간에는 적설이 ' + Math.round(st.world.snow) + 'cm가량 쌓였다. 체인을 준비하지 않은 차량의 통행을 자제해 달라는 당부가 나왔다.' : '주요 도로의 노면 상태는 대체로 양호하지만 일교차가 커 새벽 결빙에 주의해야 한다.',
           '기상 정보는 발표 시각 기준이며, 이동 전 다시 확인하는 것이 좋다.'], claims:st.world.snow > 26 ? ['R6','R11','R13'].map(id => ({ t:'route', id, status:'snow', detail:'적설로 차량 통행 곤란' })) : [] });
}

/* ---------- 사태 이후: 상태 변화가 기사가 된다 ---------- */
function officialCases(cid){ const c = st.cities[cid]; const h = c.histI || []; const lagged = h.length > 6 ? h[h.length - 7] : c.I; const factor = c.stage >= 6 ? .8 : c.stage >= 4 ? .55 : .35; return Math.max(c.I > 0 ? 3 : 0, Math.round(lagged * CITIES[cid].pop * factor)); }
function publishOutbreakNews(){
  const w = st.world, cn = CITIES[w.originCity].name, bn = B[w.originB].name;
  pushNews({ key:'ob-sms', channel:'sms', city:w.originCity, title:'[긴급재난문자] ' + cn + ' ' + bn + ' 일대 폭력·이상행동 신고 급증', rel:96, official:true,
    paras:['[' + cn + '] ' + bn + ' 주변에서 연쇄 폭력 사건이 발생하고 있습니다. 해당 지역 접근을 삼가고 실내에 머무르며 공식 안내를 확인하십시오.'],
    claims:[{ t:'building', id:w.originB, f:{ danger:80, note:'최초 신고 집중 지역' } }, { t:'city', id:w.originCity, f:{ stage:'원인불명 환자 조사' } }] });
  pushNews({ key:'ob-web', channel:'web', city:w.originCity, title:'"사람들이 서로 공격하고 있다"… ' + bn + ' 주변 신고 쇄도', rel:74,
    paras:[bn + ' 주변에 경찰과 구급차가 잇따라 출동했다. 현장 목격자들은 극도로 흥분한 사람들이 주변 사람에게 달려들었다고 전했다. 정확한 부상자 수는 확인되지 않았다.',
           '관계기관은 원인을 파악 중이라며 확인되지 않은 영상의 공유를 자제해 달라고 당부했다. 일부 도로에서는 긴급차량 통행을 위한 임시 통제가 이뤄지고 있다.',
           '이 기사는 사건 초기의 제보를 바탕으로 작성됐으며, 현장 상황은 빠르게 바뀔 수 있다.'],
    claims:[{ t:'building', id:w.originB, f:{ danger:75 } }] });
  pushNews({ key:'ob-forum', channel:'forum', city:w.originCity, title:'지금 ' + bn + ' 쪽 절대 가지 마세요', rel:45,
    paras:['"방금 ' + bn + ' 앞을 지나왔는데 사람들이 뛰어다니고 비명이 들려요." 작성자는 사진을 올리지 못했다.', '댓글에는 테러라는 주장과 집단 난동이라는 주장이 엇갈린다. 어떤 이용자는 ' + pick(['국도 5호선이 막혔다','북령역 셔터가 내려갔다','병원 응급실이 닫혔다']) + '고 주장했지만 확인되지 않았다.'], claims:[] });
}
function newsCityFirstCase(cid, rid){
  pushNews({ key:'first:' + cid, channel:'web', city:cid, title:CITIES[cid].name + '에서도 이상 행동 환자 발생… "' + ROUTES[rid].name + ' 경유 유입 추정"', rel:80,
    paras:[CITIES[cid].name + ' 보건당국은 관내에서 처음으로 북령시와 유사한 증상의 환자가 확인됐다고 밝혔다. 환자는 최근 ' + ROUTES[rid].name + '을(를) 통해 이동한 것으로 조사됐다.',
           '당국은 접촉자를 확인하고 있으며, 지역 의료기관에 이상 증상 신고 요령을 다시 안내했다. 아직 지역 전체의 이동 제한은 결정되지 않았다.',
           '지역 간 이동량이 많은 도로를 따라 환자가 늘어날 수 있다는 전문가 우려도 나온다.'],
    claims:[{ t:'city', id:cid, f:{ stage:'원인불명 환자 조사', infection:Math.max(3, cityPressure(cid)) } }] });
}
function newsStageChange(cid, before){
  const c = st.cities[cid], nm = CITIES[cid].name, cases = officialCases(cid);
  const routes = neighbors(cid).map(x => x.rid);
  const cityClaim = { t:'city', id:cid, f:{ stage:stageLabel(c), infection:Math.min(cityPressure(cid), pressure(cases / CITIES[cid].pop)), officialCases:cases } };
  const routeClaims = routes.map(rid => ({ t:'route', id:rid, status:st.routes[rid].status, detail:routeDetail(rid) })).filter(x => routeKnown(x.id));
  let title, paras, ch = 'tv', official = true;
  if (c.failed){ title = nm + ' 행정 기능 사실상 마비… 경찰·군 외곽으로 철수'; ch = 'radio'; official = false;
    paras = [nm + '에서 치안 인력이 외곽 방어선으로 재배치되고 있다는 무전과 제보가 잇따른다. 정부는 공식적으로 "재정비"라고 표현했지만, 도심의 통제는 사실상 사라진 것으로 보인다.',
             '남아 있는 주민들은 스스로 문을 걸어 잠그고 있다. 외곽 도로에는 군 봉쇄선이 설치될 수 있으며, 도시 안으로 들어가거나 나오는 이동은 엄격히 제한될 전망이다.',
             '공식 확인 환자 수는 ' + nfmt(cases) + '명이지만 현장에서는 이보다 훨씬 많다는 증언이 나온다.']; }
  else if (c.recovered){ title = nm + ', 신규 감염 사례 급감… 단계적 일상 회복 검토'; paras = [nm + ' 대책본부는 최근 신규 환자가 크게 줄었다고 발표했다. 통금이 해제되고 일부 상점의 제한 영업이 허용될 예정이다.', '다만 주변 지역의 상황에 따라 다시 통제가 강화될 수 있다고 덧붙였다.', '전력·상수도 복구 인력도 순차적으로 현장에 복귀하고 있다.']; }
  else {
    const lines = {
      1:['원인불명 환자 조사 착수', '보건당국이 ' + nm + '에서 발생한 이상 행동 환자들에 대한 역학조사에 착수했다.', '현재까지 공식 확인된 사례는 ' + nfmt(cases) + '명이다. 당국은 아직 감염병으로 단정할 수 없다는 입장이다.'],
      2:['관계기관 합동 대응 체계 가동', nm + '에 경찰·소방·보건 합동 상황실이 설치됐다. 신고가 몰리는 지역에 출동 인력이 집중 배치된다.', '공식 확인 환자는 ' + nfmt(cases) + '명. 시민들에게는 불필요한 외출을 삼가 달라는 권고가 나왔다.'],
      3:['감염 의심 지역 격리 시작… 시 경계 검문', nm + ' 일부 구역이 감염 의심 지역으로 지정돼 출입이 통제된다. 도시를 오가는 주요 도로에 검문소가 설치됐다.', '검문소에서는 발열·외상 여부를 확인하며, 증상이 의심되면 격리 대기를 요구할 수 있다.'],
      4:['의료 지원팀 투입… 병원 수용능력 일시 확대', '정부 의료지원팀이 ' + nm + '에 도착해 임시 병상을 설치했다. 병원 혼잡이 일시적으로 완화될 것으로 보인다.', '다만 의료진은 환자 증가 속도가 지원 규모를 넘어설 수 있다고 우려했다.'],
      5:['경찰 통제 확대… 22시~06시 통행금지', nm + ' 전역에 야간 통행금지가 시행된다. 밤사이 거리에 있는 시민은 귀가 조치되거나 검문을 받을 수 있다.', '경찰은 주요 상업시설과 병원 주변 순찰을 강화했다.'],
      6:['군 병력 지원 투입', nm + '에 군 병력이 투입돼 주요 도로와 기반시설 방어를 맡는다. 도시 경계의 검문은 군이 인계받는다.', '군 당국은 민간인 보호와 질서 유지가 목적이라며 검문 지시에 협조해 달라고 요청했다.'],
      7:['광역 교통 제한 — 간선도로 민간 통행 금지', nm + '를 지나는 간선도로에서 민간 차량 통행이 금지됐다. 통행증을 소지한 대피 차량과 긴급 차량만 통과할 수 있다.', '지방도와 우회로에도 검문이 확대될 예정이어서 이동 시간이 크게 늘어날 전망이다.'],
      8:['주민 대피령 발령… 보호시설 운영', nm + '에 대피령이 내려졌다. ' + (cid === 'BUKRYEONG' ? '중앙체육관' : cid === 'BAEKSAN' ? '백산읍 행정복지센터' : cid === 'HACHEON' ? '하천 버스터미널(대피 버스 집결지)' : '지정 대피소') + '이(가) 보호시설로 운영된다.', '대피소에 등록한 주민은 대피 차량으로 안전구역 이송 대상이 될 수 있다. 피난 차량이 몰리며 외곽 도로가 극심하게 정체되고 있다.'],
      9:['통제 유지 국면… "확산세 둔화"', nm + ' 대책본부는 확산 속도가 둔화했다고 발표했다. 통제선과 검문은 그대로 유지된다.', '공식 확인 환자는 ' + nfmt(cases) + '명. 대피소 운영과 배급도 계속된다.']
    }[c.stage] || ['상황 변화', nm + '의 대응 단계가 조정됐다.', ''];
    title = nm + ' — ' + lines[0]; paras = [lines[1], lines[2], '정부 발표는 집계 시점이 늦을 수 있으며, 현장 상황과 차이가 날 수 있다. 실제 위험은 지역과 시각에 따라 다르다.'];
    if (c.stage >= 3) ch = 'tv';
  }
  pushNews({ key:'stage:' + cid + ':' + c.stage + ':' + (c.failed ? 'f' : c.recovered ? 'r' : 'n'), channel:ch, city:cid, title, paras, rel:official ? 92 : 70, official, claims:[cityClaim, ...routeClaims], ttl:2880, topic:'gov' });
  if (c.stage >= 3 && !c.failed) pushNews({ key:'stage-sms:' + cid + ':' + c.stage, channel:'sms', city:cid, cityOnly:true, title:'[' + nm + '] ' + stageLabel(c) + ' 단계 시행', rel:96, official:true,
    paras:[{ 3:'감염 의심 지역 출입 통제 및 시 경계 검문 시행. 이동을 자제하십시오.', 4:'의료 지원팀 운영. 증상자는 지정 의료기관으로 연락하십시오.', 5:'22:00~06:00 통행금지. 야간 외출 금지.', 6:'군 병력 투입. 검문 지시에 따르십시오.', 7:'간선도로 민간 통행 금지. 지방도 검문 확대.', 8:'대피령 발령. 지정 보호시설로 이동하거나 안전한 실내에 머무르십시오.', 9:'통제 유지 중. 외출 자제.', 10:'통제 완화. 단계적 일상 회복.' }[c.stage] || '공식 안내를 확인하십시오.'],
    claims:[cityClaim, ...routeClaims] });
  if (c.stage >= 8 && c.shelterOpen) learnFact('shelter:' + cid, '정부 발표', CITIES[cid].name + ' 보호시설 운영');
}
function newsRouteChange(rid, prevStatus){
  const quiet = ['open','congested'];
  if (quiet.includes(st.routes[rid].status) && quiet.includes(prevStatus)) return;
  const r = st.routes[rid], d = ROUTES[rid], status = r.status, det = routeDetail(rid);
  if (!routeKnown(rid) && status !== 'open') return pushNews({ key:'rt-hidden:' + rid, channel:'forum', city:d.a, title:'"' + d.wp[1][1] + ' 근처로 빠지는 샛길이 있다"', rel:55,
    paras:['한 이용자가 ' + d.name + '에 관한 글을 올렸다. 주요 도로를 피해 ' + CITIES[d.a].name + '와 ' + CITIES[d.b].name + '를 잇는 길이라는 설명이다.', '현재 상태: ' + ROUTE_STATUS[status] + '. 작성자는 "' + det + '"라고 썼지만 확인되지 않았다.'],
    claims:[{ t:'route', id:rid, status, detail:det }] });
  const titles = { open:d.name + ' 통행 재개', congested:d.name + ' 극심한 정체', checkpoint:d.name + '에 검문소 설치', closed:d.name + ' 민간 통행 금지', blocked:d.name + ' 차단 — ' + (r.block?.reason || '도로 차단'), snow:d.name + ' 적설로 차량 통제' };
  const ch = status === 'closed' ? 'sms' : r.block ? 'radio' : status === 'checkpoint' ? 'radio' : 'web';
  pushNews({ key:'rt:' + rid + ':' + status + ':' + Math.floor(now() / 180), channel:ch, city:d.a, title:(ch === 'sms' ? '[교통 통제] ' : '[교통정보] ') + titles[status], rel:ch === 'radio' ? 88 : 93, official:ch === 'sms', station:'BRFM', cityOnly:false,
    paras:[stamp() + ' 기준 ' + d.name + '(' + CITIES[d.a].name + '↔' + CITIES[d.b].name + ', ' + d.km + 'km) 상황: ' + det + '.' + (r.snowClosed ? ' 산악 구간 적설 약 ' + Math.round(st.world.snow) + 'cm.' : '') + (prevStatus && prevStatus !== status ? ' (직전 상태: ' + (ROUTE_STATUS[prevStatus] || prevStatus) + ')' : ''),
           status === 'open' ? '통행은 가능하지만 상황이 빠르게 변할 수 있으니 출발 전 다시 확인하십시오.' : status === 'blocked' ? '해당 구간은 차량 통행이 어렵습니다. 우회로를 이용하거나 정리될 때까지 기다려야 합니다.' : status === 'closed' ? '통행증 소지자와 긴급차량 외에는 회차 조치됩니다.' : '검문으로 인해 통과 시간이 크게 늘어날 수 있습니다.',
           '교통정보는 발표 시각 기준입니다.'], claims:[{ t:'route', id:rid, status, detail:det }], ttl:720, topic:'route' });
}
function newsShopChange(bid, prev, mode){
  if (!st.world.started && mode === 'OPEN') return;
  const d = B[bid], lbl = { OPEN:'정상 영업', LIMITED:'구매 수량 제한·단축 영업', CLOSED:'영업 중단', LOOTED:'약탈 피해' }[mode];
  pushNews({ key:'shop:' + bid + ':' + mode, channel:'forum', city:d.city, title:d.name + ' ' + lbl + ' 소식', rel:62,
    paras:[d.name + '이(가) ' + lbl + ' 상태라는 글이 올라왔다. ' + (mode === 'LIMITED' ? '생수와 통조림은 1인당 2개까지만 살 수 있고, 카드 결제가 ' + (cardOK(d.city) ? '아직 가능하다' : '막혀 현금만 받는다') + '고 한다.' : mode === 'CLOSED' ? '셔터가 내려졌고 직원들은 떠났다. 안에 물건이 남아 있을 수 있다는 댓글이 달렸다.' : mode === 'LOOTED' ? '유리문이 깨지고 진열대가 비어 있다는 목격담이 이어진다.' : '평소처럼 운영 중이다.'),
           '작성 시각 이후 상황이 달라졌을 수 있다.'], claims:[{ t:'building', id:bid, f:{ shop:mode } }], topic:'shop' });
}
function newsSafeZone(cid){
  const nm = CITIES[cid].name;
  pushNews({ key:'safe:' + cid, channel:'tv', city:'BUKRYEONG', title:cid === 'WONJU' ? '정부, 원주 통제선에 군 관리 안전구역 운영 시작' : '동해안 해안 대피거점 운영… 선박 이송 명단 접수', rel:93, official:true,
    paras:[cid === 'WONJU' ? '정부는 원주 통제선에 군이 관리하는 안전구역을 열고 피난민을 접수한다고 발표했다. 입소 전 건강검사와 등록 절차를 거친다.' : '해안 대피거점이 운영을 시작했다. 접수한 주민은 순차적으로 선박을 통해 남부 지역으로 이송될 예정이다.',
           cid === 'WONJU' ? '하천시에서 중앙고속도로를 따라 접근할 수 있으나, 광역 교통 제한이 시행되면 통행증이 필요할 수 있다.' : '도운령 고갯길과 영동 산간국도가 주요 접근로다. 산악 구간은 적설 상황을 확인해야 한다.',
           '안전구역 수용 인원에는 한계가 있으며, 상황에 따라 접수가 중단될 수 있다.'],
    claims:[{ t:'fact', key:'safe:' + cid, text:nm + ' 안전구역 운영 정보' }, { t:'city', id:cid, f:{ safeOpen:true } }] });
}
function newsSafeClosed(cid){ pushNews({ key:'safeclosed:' + cid, channel:'radio', city:'HACHEON', title:CITIES[cid].name + ' 민간인 접수 중단', rel:85, paras:['수용 한계와 경계선 재조정으로 신규 접수를 중단했다는 방송이다.', '이미 이동 중인 피난민은 인근 대피소로 우회하라는 안내가 반복된다.'], claims:[{ t:'city', id:cid, f:{ safeOpen:false } }] }); }
function newsNationalAlert(level){
  pushNews({ key:'alert:' + level, channel:'tv', city:'BUKRYEONG', title:'정부, 국가 위기 경계 단계 ' + level + '/5로 격상', rel:95, official:true, topic:'gov',
    paras:['정부는 관계부처 상황회의를 열고 국가 위기 경계 단계를 ' + level + '단계로 올렸다. 감염 상황, 주민 이동량, 의료기관 수용 능력, 통신시설 가동률을 함께 평가했다고 밝혔다.',
           '군 예비 병력 ' + st.world.national.army + '개 부대와 의료지원팀 ' + st.world.national.medical + '개 팀이 추가 배치 대기 중이다. 지원은 상황이 가장 심각한 지역부터 배정된다.',
           '정부 발표가 모든 지역의 현장 안전을 보장하지는 않는다.'], claims:[] });
}
function newsHour(){
  const h = hourOf();
  if (!st.world.started){
    publishPrelude();
    if ([7, 13, 19].includes(h)) preludeSlotArticle();
    if (h === 6) weatherArticle();
    return;
  }
  for (const cid of CORE_CITIES){ const c = st.cities[cid]; (c.histI = c.histI || []).push(c.I); if (c.histI.length > 72) c.histI.shift(); }
  if (h === 6) weatherArticle();
  // 6시간마다 도시별 공식 상황 브리핑 (방송이 살아 있을 때만)
  if (h % 6 === 0) for (const cid of CORE_CITIES){ const c = st.cities[cid]; if (c.I <= 0 && !c.recovered) continue; situationBrief(cid); }
  // 지역 커뮤니티 제보: 해당 도시 인터넷이 살아 있을 때만 올라온다
  if (h % 6 === 1) for (const cid of CORE_CITIES){ if (st.cities[cid].internet > 35 && st.cities[cid].I > 0 && chance(55)) rumorPost(cid); }
  if (h === 21) satDigest();
  legacyFlavor();
}
function situationBrief(cid){
  const c = st.cities[cid], nm = CITIES[cid].name, cases = officialCases(cid);
  const key = 'brief:' + cid + ':' + stageLabel(c) + ':' + Math.round(pressure(c.I) / 12) + ':' + Math.round(c.power / 25) + Math.round(c.water / 25); const ch = c.failed ? 'radio' : 'tv';
  if (c.failed && !st.world.radio.SURV) return;
  const shops = Object.keys(B).filter(b => B[b].city === cid && B[b].store);
  const open = shops.filter(b => ['OPEN','LIMITED'].includes(st.buildings[b].shopMode)).length;
  pushNews({ key, channel:ch, city:cid, station:c.failed ? 'SURV' : 'KBS', title:nm + ' 상황 브리핑 — ' + stageLabel(c), rel:c.failed ? 55 : 90, official:!c.failed, topic:'brief',
    paras:[(c.failed ? '생존자 주파수에 전해진 ' + nm + ' 소식이다. ' : '대책본부 정례 브리핑. ') + '공식 확인 환자 ' + nfmt(cases) + '명, 의료기관 여유 병상은 ' + Math.round(c.hospital) + '% 수준으로 집계됐다.',
           '전력 공급은 ' + (c.power > 70 ? '대체로 정상' : c.power > 40 ? '일부 지역 순환 정전' : '대부분 중단') + ', 수돗물은 ' + (c.water > 60 ? '정상 공급' : c.water > 30 ? '수압 저하·간헐 단수' : '단수') + ' 상태다. 영업 중인 상점은 ' + open + '/' + shops.length + '곳이다.',
           (c.shelterOpen ? '보호시설이 운영 중이며 등록 시 배급을 받을 수 있다. ' : '') + (c.curfew ? '야간 통행금지가 유지된다. ' : '') + '발표 수치는 몇 시간 전 집계 기준이다.'],
    claims:[{ t:'city', id:cid, f:{ stage:stageLabel(c), officialCases:cases, infection:pressure(Math.min(c.I, cases / CITIES[cid].pop * 1.2)), power:Math.round(c.power), water:Math.round(c.water), shelter:c.shelterOpen } },
            ...shops.map(b => ({ t:'building', id:b, f:{ shop:st.buildings[b].shopMode } }))] });
}
function rumorPost(cid){
  const nm = CITIES[cid].name; const key = 'rumor:' + cid + ':' + Math.floor(now() / 180); if (key in st.news.keys) return;
  const last = st.news.lastRumor || (st.news.lastRumor = {});
  const fresh = (subject, value) => { if (last[subject] === value) return false; last[subject] = value; return true; };
  const routes = neighbors(cid).map(x => x.rid); const rid = pick(routes); const r = st.routes[rid];
  // 소문: 일부는 오래되었거나 틀린 정보다 (다른 도로의 상황을 섞거나 과장). 같은 대상에 같은 내용은 다시 올라오지 않는다.
  const wrong = chance(30); const shown = wrong ? pick(['open','blocked','closed','checkpoint']) : r.status;
  const bids = Object.keys(B).filter(b => B[b].city === cid && !B[b].residence); const bid = pick(bids); const bs = st.buildings[bid];
  const exagg = Math.round(bs.infestation * (wrong ? rint(2, 4) : 1));
  const topic = pick(['route','building','npc']);
  const npcHere = Object.values(st.npcs).filter(n => n.alive && n.known && n.loc.city === cid && !n.travel);
  const T = [['방금', '조금 전에', '새벽에', '오늘'][hashStr(key) % 4], ['봤어요', '목격했어요', '확인했어요'][hashStr(key + 'v') % 3]];
  if (topic === 'npc' && npcHere.length && !wrong){ const n = pick(npcHere); if (!fresh('npc:' + n.id, n.loc.b + (n.injured ? 'i' : ''))) return;
    return pushNews({ key, channel:'forum', city:cid, title:'"' + B[n.loc.b].name + '에서 ' + NPC_DEF[n.id].role + ' ' + NPC_DEF[n.id].name.slice(0, 1) + '○○ 씨를 ' + T[1] + '"', rel:58,
      paras:['한 이용자가 ' + T[0] + ' ' + B[n.loc.b].name + ' 근처에서 ' + NPC_DEF[n.id].name.slice(0, 1) + '○○ 씨를 봤다는 글을 올렸다. ' + (n.injured ? '다친 것 같았다고 한다.' : '무사해 보였다고 한다.'), '게시 ' + stamp() + ' · 목격 시각은 적혀 있지 않다.'],
      claims:[{ t:'npc', id:n.id, city:cid, b:n.loc.b, note:'커뮤니티 목격담' }] }); }
  if (topic === 'building'){ const val = (exagg > 0 ? 'inf' + Math.min(3, Math.ceil(exagg / 3)) : 'empty') + ':' + bs.shopMode; if (!fresh('b:' + bid, val)) return;
    return pushNews({ key, channel:'forum', city:cid, title:'[' + nm + '] ' + B[bid].name + ' 안에 ' + (exagg ? '감염자 ' + exagg + '명 이상' : '아무도 없음') + '?', rel:wrong ? 30 : 60,
    paras:['"' + T[0] + ' ' + B[bid].name + ' 앞을 지나는데 ' + (exagg ? '안에서 움직이는 사람이 여럿 보였어요."' : '불이 꺼져 있고 조용했어요."'), '댓글: "' + (bs.shopMode ? ({ OPEN:'아직 장사한대요', LIMITED:'몇 개씩만 판대요', CLOSED:'문 닫았어요', LOOTED:'다 털렸어요' }[bs.shopMode]) : '들어가지 마세요') + '"', '작성 ' + stamp() + ' · 작성자 위치는 확인되지 않는다.'],
    claims:[{ t:'building', id:bid, f:{ danger:clamp(exagg * 9 + 10), shop:bs.shopMode, rumor:true } }] }); }
  if (!fresh('r:' + rid, shown)) return;
  return pushNews({ key, channel:'forum', city:cid, title:'[' + nm + '] ' + ROUTES[rid].name + ' 지금 ' + ROUTE_STATUS[shown] + '?', rel:wrong ? 28 : 62,
    paras:['"' + T[0] + ' ' + ROUTES[rid].name + '을(를) 지나온 사람 있나요? ' + (shown === 'open' ? '생각보다 뚫려 있어요."' : shown === 'checkpoint' ? '검문 때문에 한참 걸렸어요."' : shown === 'closed' ? '아예 못 지나가게 해요."' : shown === 'snow' ? '눈 때문에 차가 못 올라가요."' : shown === 'congested' ? '차가 엄청 밀려요."' : '차들이 버려져서 막혔어요."'),
           '다른 이용자는 "' + (wrong ? '그건 아침 얘기고 지금은 다르다던데요' : '저도 비슷하게 봤어요') + '"라고 답했다.', '작성 ' + stamp() + ' · 확인되지 않은 커뮤니티 제보다.'],
    claims:routeKnown(rid) ? [{ t:'route', id:rid, status:shown, detail:'커뮤니티 제보' }] : [] });
}
function satDigest(){
  const lines = CORE_CITIES.map(c => CITIES[c].name + ' ' + (st.cities[c].failed ? '통제 상실' : st.cities[c].recovered ? '진정' : st.cities[c].I > .1 ? '심각' : st.cities[c].I > 0 ? '확산 중' : '사례 없음')).join(', ');
  const key = 'sat:' + lines + ':' + st.cities.WONJU.safeOpen + st.cities.COAST.safeOpen; if (key in st.news.keys) return;
  pushNews({ key, channel:'sat', city:'BUKRYEONG', title:'[해외 보도] 한국 강원 북부 상황 — ' + lines, rel:78, topic:'intl',
    paras:['해외 통신사들은 위성사진과 현지 교신을 근거로 한국 강원 북부의 상황을 전했다. ' + lines + '.',
           '원주 통제선 안전구역은 ' + (st.cities.WONJU.safeOpen ? '운영 중이며 수용 인원을 늘리고 있다' : '아직 확인되지 않았다') + '. 동해안 대피거점은 ' + (st.cities.COAST.safeOpen ? '선박 이송을 진행 중이다' : '운영 정보가 없다') + '.',
           '해외 보도는 국내 지역 커뮤니티나 실시간 도로 정보를 대신하지 못한다. 현지 사정은 하루 정도 늦게 반영된다.'],
    claims:[{ t:'city', id:'WONJU', f:{ safeOpen:st.cities.WONJU.safeOpen } }, { t:'city', id:'COAST', f:{ safeOpen:st.cities.COAST.safeOpen } }, ...CORE_CITIES.map(c => ({ t:'city', id:c, f:{ stage:stageLabel(st.cities[c]) } }))] });
}
// 원본 v0.5의 88개 방송·게시글: 실제 상태 조건을 만족할 때만 발행 (사태 경과일 + 키워드 조건)
function legacyReq(it){
  const t = it.title + ' ' + it.body, c = st.cities.BUKRYEONG, req = [];
  if (/정전|전력/.test(t) && /끊|중단|정전/.test(t)) req.push(() => c.power < 55);
  if (/단수|수돗물|급수/.test(t)) req.push(() => c.water < 60);
  if (/체육관|대피소/.test(t)) req.push(() => c.shelterOpen || st.cities.BAEKSAN.shelterOpen);
  if (/군|검문|병력/.test(t)) req.push(() => c.stage >= 6 || c.failed);
  if (/인터넷|통신/.test(t) && /끊|두절|장애/.test(t)) req.push(() => c.internet < 50);
  if (/보급 차량|보급차/.test(t)) req.push(() => knows('convoyLead') || c.stage >= 8);
  if (/봄|농사/.test(t)) req.push(() => dayOf() >= 40);
  return req;
}
function legacyFlavor(){
  if (!st.world.started) return;
  const since = (now() - st.world.startedAt) / 1440 + 1;
  const cand = LEGACY.COMM_FEED.filter(it => it.day >= 1 && !st.news.legacyUsed.includes(it.id) && since >= it.day && ['radio','forum','sat'].includes(it.channel));
  let n = 0;
  for (const it of cand){
    if (n >= 2) break;
    if (!legacyReq(it).every(f => f())){ if (since > it.last + 3) st.news.legacyUsed.push(it.id); continue; }
    st.news.legacyUsed.push(it.id); n++;
    pushNews({ key:'legacy:' + it.id, channel:it.channel === 'sat' ? 'sat' : it.channel, city:'BUKRYEONG', station:'SURV', title:it.title, rel:it.trust === '확인된 공지' ? 85 : it.trust === '현장 제보' ? 65 : 40,
      paras:[it.body, '출처: ' + it.source + ' · ' + it.trust], claims:[], topic:'flavor' });
  }
}
