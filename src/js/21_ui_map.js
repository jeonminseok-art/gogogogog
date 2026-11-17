/* ===================== 지도: [도시] 광역 지도·경로 / [건물] 도시 내부 건물 ===================== */
const STATUS_COLOR = { open:'#7fd18b', congested:'#e3b96b', checkpoint:'#8fb7ff', closed:'#df756d', blocked:'#df756d', snow:'#b9d6f2', unknown:'#5d6b68' };
function routeGeom(rid){
  const d = ROUTES[rid], a = CITIES[d.a].xy, b = CITIES[d.b].xy;
  const sibs = Object.keys(ROUTES).filter(r => (ROUTES[r].a === d.a && ROUTES[r].b === d.b) || (ROUTES[r].a === d.b && ROUTES[r].b === d.a));
  const idx = sibs.indexOf(rid) - (sibs.length - 1) / 2;
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const off = idx * 46; const cx = mx - dy / L * off, cy = my + dx / L * off;
  return { a, b, cx, cy, point:t => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * cx + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * cy + t * t * b[1]] };
}
function mapSVG(){
  const p = st.player, sel = st.ui.selCity || p.loc.city, here = p.travel ? null : p.loc.city;
  let s = '<svg class="regionmap" viewBox="0 0 1000 620" role="img" aria-label="북령 광역권 지도">';
  s += '<defs><radialGradient id="glow"><stop offset="0" stop-color="#9fe2a8" stop-opacity=".5"/><stop offset="1" stop-color="#9fe2a8" stop-opacity="0"/></radialGradient></defs>';
  s += '<rect width="1000" height="620" fill="#0d1716"/>';
  s += '<path d="M300 40 L380 90 L470 60 L560 100 L640 70 L700 130 L620 200 L520 190 L430 210 L340 170 Z" fill="#1b2a27" stroke="#2c403a"/><text x="560" y="88" class="maplbl">도운산 산악지대</text>';
  s += '<path d="M380 345 C320 380 280 420 230 470 C190 510 150 540 120 600" stroke="#24485a" stroke-width="9" fill="none" opacity=".7"/><text x="285" y="408" class="maplbl">북령천</text>';
  s += '<path d="M960 0 C930 120 975 260 940 380 C920 470 960 560 950 620 L1000 620 L1000 0 Z" fill="#132a35"/><text x="955" y="300" class="maplbl" transform="rotate(90 955 300)">동해</text>';
  s += '<rect x="20" y="525" width="190" height="88" fill="#241718" stroke="#5a3432" stroke-dasharray="5 4"/><text x="30" y="545" class="maplbl">광역권 밖 (남서)</text>';
  for (const rid of Object.keys(ROUTES)){
    if (!routeKnown(rid)) continue;
    const d = ROUTES[rid], g = routeGeom(rid), it = routeIntel(rid), col = STATUS_COLOR[it.status] || STATUS_COLOR.unknown;
    const w = d.kind === 'highway' ? 6 : d.kind === 'trail' ? 2.5 : 4; const dash = d.kind === 'trail' ? '3 6' : d.kind === 'mountain' ? '10 5' : '';
    s += '<path d="M' + g.a + ' Q' + g.cx + ' ' + g.cy + ' ' + g.b + '" stroke="' + col + '" stroke-width="' + w + '" fill="none" opacity="' + (it.stale ? .45 : .9) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '><title>' + esc(d.name + ' · ' + it.label + ' (' + it.age + ')') + '</title></path>';
    const m = g.point(.5); s += '<text x="' + m[0] + '" y="' + (m[1] - 6) + '" class="routelbl">' + rid + (it.status !== 'open' && it.status !== 'unknown' ? ' ' + ({ congested:'정체', checkpoint:'검문', closed:'통제', blocked:'차단', snow:'적설' }[it.status]) : '') + '</text>';
  }
  if (p.travel){ const t = p.travel, g = routeGeom(t.rid), pt = g.point(t.km / ROUTES[t.rid].km); s += '<circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="22" fill="url(#glow)"/><circle cx="' + pt[0] + '" cy="' + pt[1] + '" r="8" fill="#ffe08a" stroke="#000"/><text x="' + (pt[0] + 12) + '" y="' + (pt[1] + 4) + '" class="youlbl">나 (' + Math.round(t.km) + 'km)</text>'; }
  for (const [id, c] of Object.entries(CITIES)){
    const [x, y] = c.xy, visited = Object.keys(B).some(b => B[b].city === id && st.buildings[b].visited), ci = st.intel.cities[id];
    const r = c.external ? 15 : 14 + Math.sqrt(c.pop) / 28;
    const fill = !st.world.started ? '#2c5a3e' : ci ? (ci.stage === '통제 실패' || ci.stage === '장기 봉쇄' ? '#6b2b2b' : (ci.infection || 0) > 50 ? '#6a4a25' : (ci.infection || 0) > 10 ? '#5b5a2b' : '#2c5a3e') : '#2f3a38';
    s += '<g class="citynode" data-set="' + J({ selCity:id }) + '" style="cursor:pointer">';
    if (id === here) s += '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 16) + '" fill="url(#glow)"/>';
    s += c.external ? '<rect x="' + (x - r) + '" y="' + (y - r) + '" width="' + r * 2 + '" height="' + r * 2 + '" transform="rotate(45 ' + x + ' ' + y + ')" fill="' + fill + '" stroke="' + (id === sel ? '#fff' : '#9a6b68') + '" stroke-width="' + (id === sel ? 3 : 1.5) + '"/>' :
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" stroke="' + (id === sel ? '#fff' : visited ? '#9fe2a8' : '#5d6b68') + '" stroke-width="' + (id === sel ? 3.5 : 2) + '"' + (visited ? '' : ' stroke-dasharray="4 3"') + '/>';
    s += '<text x="' + x + '" y="' + (y + r + 18) + '" class="citylbl">' + esc(c.name) + (id === here ? ' ●' : '') + '</text>';
    s += '<text x="' + x + '" y="' + (y + r + 33) + '" class="citysub">' + esc(!visited ? '미방문' : st.world.started && ci?.stage ? ci.stage : c.type) + '</text></g>';
  }
  s += '</svg>';
  const leg = Object.entries({ open:'통행 가능', congested:'정체', checkpoint:'검문', closed:'통제/차단', snow:'적설', unknown:'미확인' }).map(([k, v]) => '<span><i style="background:' + STATUS_COLOR[k] + '"></i>' + v + '</span>').join('');
  return '<div class="mapwrap">' + s + '</div><div class="legend">' + leg + '<span>— 굵은 선: 간선 · 점선: 산악/도보 · 흐린 선: 오래된 정보 · 점선 원: 미방문</span></div>';
}
function cityIntelHTML(id){
  const ci = st.intel.cities[id], c = CITIES[id];
  if (!ci) return '<p class="dim">이 지역에 대한 정보가 없습니다. 뉴스·무전·현장 관측으로 확인해야 합니다.</p>';
  const stale = now() - ci.at > STALE.city;
  return kv([['단계', esc(ci.stage || (st.world.started ? '미확인' : '평시'))], st.world.started && ['감염 압력(추정)', (ci.infection ?? '미확인') + (ci.officialCases ? ' · 공식 확인 ' + nfmt(ci.officialCases) + '명' : '')], ci.power != null && ['전력', ci.power + '%'], ci.water != null && ['상수도', ci.water + '%'], ci.shelter != null && ['보호시설', ci.shelter ? '운영' : '없음'], c.external && ['안전구역', ci.safeOpen ? '운영 중' : ci.safeOpen === false ? '접수 중단' : '미확인'],
    ['출처', esc(ci.source) + ' · ' + ago(ci.at) + (stale ? ' <span class="amber">(오래된 정보)</span>' : '') + ' ' + relTag(ci.rel)]]);
}
function routeCard(rid){
  const d = ROUTES[rid], it = routeIntel(rid), from = st.player.loc.city, to = routeOtherEnd(rid, from);
  const modes = ['car','bike','walk'].filter(m => m === 'walk' || (m === 'car' ? d.car : true));
  const est = m => travelEstimate(rid, m);
  return '<div class="route-card"><h4>' + esc(d.name) + ' <small>' + rid + ' · ' + ROUTE_KIND[d.kind].label + ' · ' + d.km + 'km</small></h4>' +
    '<div class="wps">' + d.wp.map(w => '<span>' + esc(w[1]) + '</span>').join('<i>›</i>') + '</div>' +
    kv([['알려진 상태', '<span style="color:' + STATUS_COLOR[it.status] + '">' + esc(it.label) + '</span>' + (it.detail ? ' — ' + esc(it.detail) : '')], ['마지막 확인', esc(it.age) + (it.source ? ' · ' + esc(it.source) : '') + ' ' + (it.rel ? relTag(it.rel) : '') + (it.stale ? ' <span class="amber">⚠ 오래된 정보</span>' : '')],
      ['예상 소요', modes.map(m => MODE_LABEL[m] + ' ' + durText(est(m).min)).join(' · ')], d.car && ['예상 연료', r1(est('car').fuel) + 'L (보유 ' + r1(st.vehicles.car.fuel) + 'L)'], ['도착 지점', esc(B[d.a === from ? d.gateB : d.gateA].name)]]) +
    '<div class="btnrow">' + modes.map(m => btn(MODE_LABEL[m] + '(으)로 출발', 'depart', { rid, mode:m }, CITIES[to].name + '행')).join('') + '</div></div>';
}
function cityPathHint(target){
  const from = st.player.loc.city; const q = [[from, []]], seen = new Set([from]);
  while (q.length){ const [c, path] = q.shift(); for (const { rid, other } of neighbors(c)){ if (seen.has(other) || !routeKnown(rid)) continue; const np = [...path, rid]; if (other === target) return np; seen.add(other); q.push([other, np]); } }
  return null;
}
MODALS.map = { title:'지도 · 이동', kicker:'REGION → CITY → DISTRICT → BUILDING',
  html(){
    const tab = st.ui.mapTab || 'city';
    let h = '<div class="tabs"><button class="tab ' + (tab === 'city' ? 'sel' : '') + '" data-set="' + J({ mapTab:'city' }) + '">🏙 도시 (광역 이동)</button><button class="tab ' + (tab === 'bld' ? 'sel' : '') + '" data-set="' + J({ mapTab:'bld' }) + '">🏢 건물 (도시 내부)</button></div>';
    const p = st.player;
    h += '<div class="whereami">📍 ' + (p.travel ? '이동 중: ' + esc(ROUTES[p.travel.rid].name) + ' ' + Math.round(p.travel.km) + 'km' : esc(REGION.name) + ' › <b>' + esc(CITIES[p.loc.city].name) + '</b> › ' + esc(CITIES[p.loc.city].districts[B[p.loc.b].district]) + ' › <b>' + esc(B[p.loc.b].name) + '</b>' + (curRoom() ? ' › ' + esc(curRoom().floor + ' ' + curRoom().name) : '')) + '</div>';
    return h + (tab === 'city' ? cityTab() : buildingTab());
  } };
function cityTab(){
  const p = st.player, sel = st.ui.selCity || p.loc.city, c = CITIES[sel];
  let h = mapSVG();
  h += '<div class="cityinfo"><h3>' + esc(c.name) + ' <small>' + esc(c.type) + (c.pop ? ' · 인구 ' + nfmt(c.pop) : '') + '</small></h3><p class="modaltext">' + esc(c.desc) + '</p>' + cityIntelHTML(sel) + '</div>';
  if (p.travel){ h += '<div class="v7-warning">이동 중에는 [이동 화면]에서 진행한다.</div>' + obtn('🛣 이동 화면 열기', 'travel'); return h; }
  if (sel === p.loc.city){
    h += '<h3>' + esc(c.name) + '에서 출발하는 도로</h3><div class="routes">' + routesFrom(sel).filter(routeKnown).map(routeCard).join('') + '</div>';
    const hidden = routesFrom(sel).filter(r => !routeKnown(r)).length; if (hidden) h += '<p class="mini-note">알려지지 않은 길이 ' + hidden + '개 더 있을 수 있다. 동료·무전·현장 관측·문서로 발견할 수 있다.</p>';
  } else {
    const direct = routesFrom(p.loc.city).filter(r => routeOtherEnd(r, p.loc.city) === sel && routeKnown(r));
    if (direct.length) h += '<h3>' + esc(CITIES[p.loc.city].name) + ' → ' + esc(c.name) + ' 경로</h3><div class="routes">' + direct.map(routeCard).join('') + '</div>';
    else { const path = cityPathHint(sel); h += '<div class="v7-warning">' + (path ? '직접 가는 길이 없다. 경유: ' + path.map(r => ROUTES[r].name).join(' → ') + '. 먼저 가까운 도시로 이동하라.' : '알고 있는 경로가 없다. 정보를 더 모아야 한다.') + '</div>'; }
    h += '<button class="abtn" data-set="' + J({ mapTab:'bld', selCity:sel }) + '"><b>🏢 ' + esc(c.name) + '의 건물 정보 보기</b><small>알려진 정보만 표시</small></button>';
  }
  return h;
}
function buildingTab(){
  const p = st.player, city = st.ui.selCity && CITIES[st.ui.selCity] ? st.ui.selCity : p.loc.city, here = !p.travel && city === p.loc.city;
  let h = '<div class="chips">' + Object.keys(CITIES).map(cid => '<button class="chip ' + (cid === city ? 'sel' : '') + '" data-set="' + J({ selCity:cid, district:'ALL' }) + '">' + esc(CITIES[cid].name) + (cid === p.loc.city && !p.travel ? ' ●' : '') + '</button>').join('') + '</div>';
  if (!here) h += '<div class="v7-warning">현재 ' + esc(p.travel ? '이동 중' : CITIES[p.loc.city].name + '에 있다') + '. ' + esc(CITIES[city].name) + '의 건물은 정보만 볼 수 있고, 들어가려면 [도시] 탭에서 먼저 이동해야 한다.</div>';
  const dists = CITIES[city].districts, dsel = st.ui.district || 'ALL';
  h += '<div class="chips sub"><button class="chip ' + (dsel === 'ALL' ? 'sel' : '') + '" data-set="' + J({ district:'ALL' }) + '">전체 구역</button>' + Object.entries(dists).map(([k, v]) => '<button class="chip ' + (dsel === k ? 'sel' : '') + '" data-set="' + J({ district:k }) + '">' + esc(v) + '</button>').join('') + '</div>';
  const list = Object.keys(B).filter(b => B[b].city === city && (dsel === 'ALL' || B[b].district === dsel));
  h += '<div class="bgrid">' + list.map(b => buildingCard(b, here)).join('') + '</div>';
  return h;
}
function buildingCard(bid, sameCity){
  const d = B[bid], bs = st.buildings[bid], k = st.intel.buildings[bid], cur = !st.player.travel && st.player.loc.b === bid, base = st.bases[bid];
  const known = bs.visited || k;
  const rows = [];
  rows.push(['용도', esc({ home:'주거', shop:'상점', shelter:'공공시설·대피소', medical:'의료', gov:'관공서', hospital:'병원', office:'직장', transit:'교통', fuel:'주유소', lab:'연구시설', outdoor:'야외', warehouse:'물류', farm:'농가', mountain:'산악 시설', infra:'기반시설', safezone:'안전구역' }[d.kind] || d.kind)]);
  if (d.store) rows.push(['운영 상태', k?.shop ? shopLabel(k.shop) + ' <small>(' + ago(k.at) + ')</small>' : bs.visited && !st.world.started ? shopLabel(bs.shopMode) : '미확인']);
  if (st.world.started) rows.push(['위험 정보', k?.danger != null ? k.danger + '/100 <small>(' + esc(k.source) + ', ' + ago(k.at) + ')</small>' + (k.rumor ? ' <span class="amber">소문</span>' : '') : '미확인']);
  rows.push(['탐험', bs.visited ? Object.values(bs.rooms).filter(r => r.visited).length + '/' + Object.keys(bs.rooms).length + '개 구역 방문 · 마지막 ' + ago(bs.lastVisit) : '미방문']);
  rows.push(['특수시설', bs.surveyed ? (Object.values(bs.rooms).flatMap(r => r.facs).map(f => FAC[f].name).join(', ') || '없음') : '미확인 (현장 조사 필요)']);
  rows.push(['거점', base?.designated ? '✓ 확보한 거점' : d.base ? (st.world.started ? '거점화 가능 · ' + claimSteps(bid, Object.keys(bs.rooms)[0]).filter(s => s[1]).length + '/8단계' : '사태 이후 거점화 가능') : '부적합']);
  if (k?.occupied || (bs.surveyed && bs.occupiedBy)) rows.push(['점유', esc(GROUP_DEF[k?.occupied || bs.occupiedBy].name)]);
  const npcs = Object.values(st.npcs).filter(n => n.alive && (cur ? n.loc.b === bid && !n.travel : st.intel.npcs[n.id]?.b === bid));
  rows.push(['사람', npcs.length ? npcs.map(n => npcName(n.id) + (cur ? '' : ' <small>(' + ago(st.intel.npcs[n.id].at) + ' 정보)</small>')).join(', ') : cur ? '없음' : '미확인']);
  if (k?.note) rows.push(['메모', esc(k.note)]);
  let actions = '';
  if (cur) actions = obtn('🔎 내부 탐험', 'explore') + obtn('⚙ 시설', 'facilities') + (st.world.started && d.base ? obtn('⌂ 거점', 'base') : '');
  else if (sameCity){ const pl = intraPlan(bid); actions = btn('➡ 이동 (' + MODE_LABEL[pl.mode] + ' ' + pl.min + '분)', 'moveTo', { b:bid }, r1(pl.km) + 'km' + (st.world.started ? ' · 이동 중 조우 가능' : '')); }
  return '<div class="bcard ' + (cur ? 'cur' : '') + (known ? '' : ' unknown') + '"><div class="bimg" style="background-image:url(' + (IMAGES[d.img] || '') + ')"></div><div class="bbody"><h4>' + esc(d.name) + (cur ? ' <span class="green">● 현재 위치</span>' : '') + '</h4><small>' + esc(CITIES[d.city].districts[d.district]) + '</small>' + kv(rows) + '<div class="btnrow">' + actions + '</div></div></div>';
}
