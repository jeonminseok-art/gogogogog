/* ===================== 거점 확보 · 운영 · 시설 =====================
   확보 절차: ①현장 조사 ②구조 확인 ③내부 위험 점검 ④최초 구역 탐험 ⑤위험 요소 제거 ⑥정리·청소 ⑦점유 상태 확인 ⑧확보
   건물 전체가 아니라 구역(방) 단위로 확보하며, 확보한 구역의 시설만 거점 기능으로 쓸 수 있다. */

function securedRatio(bid){ const rs = Object.values(st.buildings[bid].rooms); return rs.length ? rs.filter(r => r.secured).length / rs.length : 0; }
function baseDefense(b){
  const bs = st.buildings[b.id]; let d = b.defBase + b.barricade;
  for (const [fid, f] of Object.entries(bs.fac)) if (FAC[fid]?.kind === 'door' && f.closed) d += 9;
  d += Object.values(bs.rooms).filter(r => r.secured).length * 2 + b.watch * 8;
  if (companionsAt(b.id).some(n => NPC_DEF[n.id].skill === 'mechanic')) d += 5;
  return Math.round(clamp(d));
}
function claimSteps(bid, rid){
  const bs = st.buildings[bid], r = rid ? bs.rooms[rid] : null, home = bid === 'HOME';
  const occ = bs.claim?.occupancy;
  return [
    ['현장 조사', bs.surveyed], ['구조 확인', bs.structure], ['내부 위험 점검', !!r?.investigated], ['최초 구역 탐험', !!r?.explored],
    ['위험 요소 제거', !!r && r.infected === 0 && !r.hazard && r.investigated], ['정리·청소', !!r?.cleaned], ['점유 상태 확인', home || occ === 'clear' || occ === 'negotiated'], ['확보', !!r?.secured]
  ];
}
function claimReason(bid, rid){
  if (!st.world.started) return '거점화는 감염 사태가 시작된 뒤에만 가능하다. 평시에는 집과 직장에서 생활한다.';
  if (!B[bid].base) return '이 건물은 장기 거점으로 쓰기 어려운 구조다.';
  const steps = claimSteps(bid, rid); const miss = steps.slice(0, 7).find(s => !s[1]);
  return miss ? '먼저 [' + miss[0] + '] 단계를 완료해야 한다.' : null;
}
defAction('checkOccupancy', { name:'점유 상태 확인', title:'점유 상태 확인', time:15,
  cond:() => !st.world.started ? '평시에는 필요 없다.' : !hereS().surveyed ? '먼저 현장 조사를 해야 한다.' : null,
  run:(a, ctx) => { const bs = hereS(); bs.claim = bs.claim || {}; if (bs.occupiedBy){ const g = GROUP_DEF[bs.occupiedBy]; st.groups[bs.occupiedBy].met = true; bs.claim.occupancy = bs.claim.occupancy === 'negotiated' ? 'negotiated' : 'occupied'; ctx.lines.push('👥 ' + g.name + '이(가) 이 건물을 쓰고 있다. 무단으로 확보할 수 없다. 협상하거나 다른 곳을 찾아야 한다.'); }
    else { bs.claim.occupancy = 'clear'; ctx.lines.push('✓ 다른 생존자가 점유한 흔적은 없다.'); } } });
defAction('negotiate', { name:'점유자와 협상', title:'점유 집단과 협상', time:30,
  cond:() => { const bs = hereS(); if (!bs.occupiedBy) return '협상할 상대가 없다.'; return null; },
  run:(a, ctx) => { const bs = hereS(), gid = bs.occupiedBy, g = st.groups[gid], def = GROUP_DEF[gid], p = st.player;
    const offer = ['water','can','meal','bandage','gas','medkit'].filter(k => nearby(k) > 0);
    const yun = partyMembers().some(n => n.id === 'yun') || hasMem('yun', 'helped_inventory') && companions().some(n => n.id === 'yun');
    const need = def.attitude === 'hostile' ? 4 : 2;
    if (offer.length < (yun ? need - 1 : need)){ ctx.lines.push('"그걸로는 안 돼. 물이나 식량, 약을 더 가져와." (교환 물자 ' + need + '종 필요' + (yun ? ', 박지연 덕분에 1종 감면' : '') + ')'); g.trust -= 2; return; }
    for (const k of offer.slice(0, yun ? need - 1 : need)) takeNearby(k);
    if (def.attitude === 'hostile' && chance(30 - p.skill.social * 3)){ ctx.lines.push('⚠ 물자만 챙긴 뒤 무기를 겨눴다. 협상이 결렬됐다.'); startEncounter({ kind:'raider', source:'move', b:bs.id }); return; }
    bs.claim = bs.claim || {}; bs.claim.occupancy = 'negotiated'; g.trust += 15; g.deal = true;
    ctx.lines.push('🤝 ' + def.name + '과(와) 합의했다. 건물 일부 구역을 함께 쓰기로 했다 (점유 상태: 협상 완료).'); } });
defAction('fixHazard', { name:'위험 요소 처리', title:a => hereS().rooms[a.room].hazard?.name + ' 처리',
  cond:a => { const r = hereS().rooms[a.room]; if (!r?.hazard) return '처리할 위험 요소가 없다.'; if (!r.hazardKnown) return '먼저 위험 점검을 해야 한다.'; if (r.hazard.fix === 'tool' && !nearby('toolkit') && !companionsAt(st.player.loc.b).concat(partyMembers()).some(n => n.id === 'tae')) return '공구함(또는 김태훈)이 필요하다.'; if (r.infected) return '감염자가 있는 상태에서는 작업할 수 없다.'; return null; },
  time:a => hereS().rooms[a.room].hazard.min, activity:'labor',
  run:(a, ctx) => { const r = hereS().rooms[a.room]; ctx.lines.push('🛠 ' + r.hazard.name + ' → 처리 완료'); r.hazard = null; r.cleared = r.infected === 0; st.player.fatigue = clamp(st.player.fatigue + 4); } });
defAction('cleanRoom', { name:'정리·청소', title:a => hereS().rooms[a.room].name + ' 정리·청소', time:40, activity:'labor',
  cond:a => { const r = hereS().rooms[a.room]; if (!r.investigated) return '먼저 위험 점검을 해야 한다.'; if (r.infected) return '감염자부터 처리해야 한다.'; if (r.hazard) return '위험 요소를 먼저 처리해야 한다.'; if (r.cleaned) return '이미 정리했다.'; return null; },
  run:(a, ctx) => { const bs = hereS(), r = bs.rooms[a.room]; r.cleaned = true; r.cleared = true; st.player.fatigue = clamp(st.player.fatigue + 6); bs.noise = clamp(bs.noise + 6); const b = st.bases[bs.id]; if (b) b.cleanliness = clamp(b.cleanliness + 6);
    ctx.lines.push('🧹 ' + r.name + ': 잔해·오염물 정리 완료 (피로 +6, 소음 +6)'); } });
defAction('lure', { name:'감염자 유인', title:a => hereS().rooms[a.room].name + '의 감염자 유인',
  cond:a => { const r = hereS().rooms[a.room]; if (!r.infected) return '유인할 감염자가 없다.'; if (!r.investigated) return '먼저 위험 점검으로 감염자 위치를 파악해야 한다.'; if (!nearby('noisemaker') && !(hereS().lureUntil > now())) return '소음 유인기나 작동 중인 경보 설비가 필요하다.'; return null; },
  time:15, run:(a, ctx) => { const bs = hereS(), r = bs.rooms[a.room]; const alarm = bs.lureUntil > now(); if (!alarm) takeNearby('noisemaker');
    let out = 0; for (let i = r.infected; i > 0; i--) if (chance(alarm ? 60 : 72)){ r.infected--; out++; }
    bs.infestation = sum(Object.values(bs.rooms), x => x.infected); bs.noise = clamp(bs.noise + 14);
    ctx.lines.push('📢 감염자 ' + out + '명이 소리를 따라 건물 밖으로 빠져나갔다. 남은 감염자 ' + r.infected + '명'); if (!r.infected && !r.hazard) r.cleared = true;
    if (st.world.started) st.cities[B[bs.id].city].I += 0; } });
defAction('secureRoom', { name:'구역 확보', title:a => hereS().rooms[a.room].name + ' 확보',
  cond:a => { const bid = st.player.loc.b; if (bid === 'HOME' && st.world.started && !st.bases.HOME.designated) return null; const r = hereS().rooms[a.room]; if (r.secured) return '이미 확보한 구역이다.'; return claimReason(bid, a.room); },
  time:a => st.player.loc.b === 'HOME' && !st.bases.HOME.designated ? 40 : st.bases[st.player.loc.b]?.designated ? 35 : 60, activity:'labor',
  run:(a, ctx) => {
    const bid = st.player.loc.b, bs = hereS(); let b = st.bases[bid];
    if (!b) b = st.bases[bid] = makeBase(bid);
    const first = !b.designated;
    if (bid === 'HOME' && first){ for (const r of Object.values(bs.rooms)) r.secured = true; }
    else bs.rooms[a.room].secured = true;
    if (first){ b.designated = true; b.since = now(); b.heatOn = bid === 'HOME'; record('⌂ 새 거점 확보: ' + b.name, 'good');
      ctx.lines.push('⌂ ' + b.name + '을(를) 거점으로 확보했다. 이 건물의 확보 구역에서 수면·보관·설비를 이용할 수 있다.');
      st.events.threads.push({ kind:'baseFollow', at:now() + 4 * 1440, b:bid }); activateGoal('self'); }
    else ctx.lines.push('⌂ ' + bs.rooms[a.room].name + ' 구역을 거점에 추가했다 (확보 ' + Object.values(bs.rooms).filter(r => r.secured).length + '/' + Object.keys(bs.rooms).length + ').');
    const facs = (bid === 'HOME' && first ? Object.values(bs.rooms).flatMap(r => r.facs) : bs.rooms[a.room].facs).map(f => FAC[f].name);
    if (facs.length) ctx.lines.push('⚙ 거점 시설로 사용 가능: ' + facs.join(', '));
    ctx.lines.push('🛡 거점 방어력 ' + baseDefense(b) + '/100 · 저장 한도 ' + storageCap(b) + 'kg');
  } });

/* ---------- 거점 개선 · 설비 설치 ---------- */
const UPGRADES = { curtain:{ label:'암막커튼 설치', item:'blackout', n:1, time:45 }, insulation:{ label:'단열 보강 (+1)', item:'insulation', n:1, time:100 }, bedding:{ label:'보온 침구 설치', item:'bedding', n:1, time:25 },
  security:{ label:'문과 창 보강 (바리케이드)', item:'scrap', n:2, time:65 }, clean:{ label:'거점 전체 청소·위생 정리', item:null, time:65 }, stove:{ label:'연통형 화목난로 설치', item:'woodStove', n:1, time:110 }, watch:{ label:'경계 교대 편성', item:null, time:15 } };
function upgradeReason(k){
  const b = baseHere(), u = UPGRADES[k]; if (!b) return '거점에서만 할 수 있다.';
  if (!b.designated && b.id === 'HOME' && ['security','watch'].includes(k) && !st.world.started) return '평시에 현관을 바리케이드로 막을 이유는 없다.';
  if (!b.designated && b.id !== 'HOME') return '거점으로 확보해야 한다.';
  if (u.item && nearby(u.item) < u.n) return ITEMS[u.item].name + ' ×' + u.n + '이(가) 필요하다.';
  if (k === 'curtain' && b.lightCurtain) return '이미 설치했다.'; if (k === 'insulation' && b.insulation >= 5) return '단열이 최대다.';
  if (k === 'stove' && (!b.chimney || b.stove.installed)) return b.stove.installed ? '이미 난로가 있다.' : '안전한 굴뚝·배기시설이 없는 건물이다.';
  if (k === 'watch' && companionsAt(b.id).length < 1) return '경계를 맡길 동료가 없다.';
  if (k === 'security' && b.barricade >= 40) return '더 보강할 곳이 없다.';
  return null;
}
defAction('upgrade', { name:'거점 개선', title:a => UPGRADES[a.k].label, cond:a => upgradeReason(a.k), time:a => UPGRADES[a.k].time, activity:'labor',
  run:(a, ctx) => { const b = baseHere(), u = UPGRADES[a.k]; if (u.item) takeNearby(u.item, u.n);
    if (a.k === 'curtain'){ b.lightCurtain = true; ctx.lines.push('🌘 빛 노출 감소 → 야간 사건 위험 감소'); }
    if (a.k === 'insulation') b.insulation++; if (a.k === 'bedding'){ b.bedReady = true; b.comfort = clamp(b.comfort + 14); }
    if (a.k === 'security'){ b.barricade = clamp(b.barricade + 12, 0, 40); }
    if (a.k === 'clean'){ b.cleanliness = clamp(b.cleanliness + 28); b.comfort = clamp(b.comfort + 4); }
    if (a.k === 'stove'){ b.stove.installed = true; } if (a.k === 'watch'){ b.watch = Math.min(2, companionsAt(b.id).length); }
    st.player.fatigue = clamp(st.player.fatigue + u.time / 20); } });
const INSTALLS = { battery:{ label:'축전 배터리 +500Wh', req:[['power',1]], min:45 }, solar:{ label:'태양광 패널 +100W', req:[['panel',1],['cable',1]], min:90 }, rain:{ label:'빗물 집수·원수 탱크 80L', req:[['rainbarrel',1],['tarp',1],['hose',1]], min:90 },
  tank:{ label:'식수 탱크 +40L', req:[['watertank',1]], min:20 }, purifier:{ label:'중력식 정수기', req:[['filter',1]], min:40 }, generator:{ label:'옥외 휘발유 발전기', req:[['generator',1]], min:60 },
  led:{ label:'LED 조명', req:[['led',1]], min:15 }, heatmat:{ label:'전기매트', req:[['heatmat',1]], min:20 }, eheater:{ label:'전기 히터', req:[['eheater',1]], min:20 },
  stove:{ label:'연통형 장작난로', req:[['stove',1]], min:120 }, satellite:{ label:'위성 인터넷 단말', req:[['sat',1],['cable',1]], min:90 }, radio:{ label:'거점 라디오 수신 시설', req:[['radio',1],['bat',1]], min:30 } };
function installReason(k){
  const b = baseHere(), s = INSTALLS[k]; if (!b) return '거점(자택 포함)에서만 설치할 수 있다.';
  if (!b.designated && b.id !== 'HOME') return '거점으로 확보해야 설치할 수 있다.';
  if (!s.req.every(([i, n]) => nearby(i) >= n)) return '재료 부족: ' + s.req.map(([i, n]) => ITEMS[i].name + '×' + n).join(', ');
  if (k === 'stove' && !b.chimney) return '굴뚝·배기시설이 없어 난로를 안전하게 설치할 수 없다.';
  if ((k === 'purifier' && b.purifier) || (k === 'rain' && b.rain) || (k === 'generator' && b.gen.installed) || (k === 'stove' && b.stove.installed) || (['led','heatmat','eheater','satellite','radio'].includes(k) && b.installed[k])) return '이미 설치되어 있다.';
  return null;
}
defAction('install', { name:'설비 설치', title:a => INSTALLS[a.k].label + ' 설치', cond:a => installReason(a.k), time:a => INSTALLS[a.k].min, activity:'labor',
  run:(a, ctx) => { const b = baseHere(), k = a.k; for (const [i, n] of INSTALLS[k].req) takeNearby(i, n);
    if (k === 'battery'){ b.batteryCap += 500; } else if (k === 'solar') b.solarW += 100; else if (k === 'rain'){ b.rain = true; b.rawCap += 80; } else if (k === 'tank') b.cleanCap += 40;
    else if (k === 'purifier'){ b.purifier = true; b.filterLife += 70; } else if (k === 'generator') b.gen.installed = true; else if (k === 'stove') b.stove.installed = true;
    else { b.installed[k] = true; if (k === 'satellite') b.devices.satellite = true; }
    ctx.lines.push('⚙ ' + b.name + ': ' + INSTALLS[k].label + ' 설치 완료'); } });
defAction('device', { name:'장비 전원', quiet:true, title:a => (DEVICES[a.k]?.name || a.k) + ' 전원',
  cond:a => { const b = baseHere(); if (!b) return '거점에서만 조작할 수 있다.'; const x = DEVICES[a.k]; if (x.requires && !b.installed[x.requires] && !(a.k === 'satellite' && b.installed.satellite)) return '먼저 장비를 설치해야 한다.'; if (!b.devices[a.k] && !buildingPower(b.id).any && !(b.solarW && sunlight() > .15)) return '전원이 없다.'; return null; },
  time:1, run:(a, ctx) => { const b = baseHere(); b.devices[a.k] = !b.devices[a.k]; ctx.lines.push(DEVICES[a.k].name + ': ' + (b.devices[a.k] ? 'ON' : 'OFF')); } });
function hasHeatSource(b){ return (b.stove.installed && b.stove.on) || powered(b.id, true); }
defAction('baseRes', { name:'거점 자원 관리', title:a => ({ tap:'수돗물 저장', pour:'생수를 식수 탱크로', purify:'원수 정수', boil:'원수 끓이기', unload:'운반한 원수 하역', genFuel:'발전기 연료 보충', genToggle:'발전기 작동 전환', woodAdd:'장작 투입', ignite:'난로 점화', extinguish:'난로 소화', chimney:'연통 점검·청소', clearSolar:'태양광 패널 청소', filter:'정수 필터 교체', heat:'중앙난방 전환' }[a.k]),
  cond:a => { const b = baseHere(); if (!b) return '거점(또는 자택)에서만 할 수 있다.'; const c = st.cities[B[b.id].city], k = a.k;
    if (k === 'tap'){ if (B[b.id].water !== 'tap') return '이 건물에는 쓸 수 있는 수도가 없다.'; if (c.water < 40) return '단수 상태다. 수도에서 물이 나오지 않는다.'; if (b.water >= b.cleanCap) return '식수 탱크가 가득 찼다.'; }
    if (k === 'pour' && (nearby('water') < 1 || b.water + 2 > b.cleanCap)) return '생수 2L가 없거나 탱크 공간이 부족하다.';
    if (k === 'purify' && (!b.purifier || b.filterLife <= 0 || b.raw < 1 || b.water + .9 > b.cleanCap)) return '정수기·필터 수명·원수 1L·탱크 공간이 필요하다.';
    if (k === 'boil' && (!nearby('kettle') || b.raw < 1 || !hasHeatSource(b))) return '주전자, 원수, 그리고 불(난로) 또는 전력이 필요하다.';
    if (k === 'unload' && (st.player.carriedRaw <= 0 || b.rawCap - b.raw <= 0)) return b.rawCap <= 0 ? '원수를 담을 탱크(빗물 집수시설)가 없다.' : '하역할 원수가 없다.';
    if (k === 'genFuel' && (!b.gen.installed || nearby('gas') < 1 || b.gen.fuel + 5 > 20)) return '발전기·연료 5L·탱크 여유가 필요하다.';
    if (k === 'genToggle' && (!b.gen.installed || (!b.gen.on && b.gen.fuel <= 0))) return '발전기가 없거나 연료가 없다.';
    if (k === 'woodAdd' && (!b.stove.installed || nearby('wood') < 1)) return '난로와 장작이 필요하다.';
    if (k === 'ignite' && (!b.stove.installed || b.stove.on || b.stove.wood < .3)) return '난로에 넣은 장작이 필요하다.';
    if (k === 'extinguish' && !b.stove.on) return '난로가 꺼져 있다.';
    if (k === 'chimney' && !b.stove.installed) return '난로가 없다.';
    if (k === 'clearSolar' && !b.solarW) return '태양광 설비가 없다.';
    if (k === 'filter' && nearby('filter') < 1) return '교체용 필터가 없다.';
    if (k === 'heat' && !b.centralHeat) return '중앙난방이 없는 건물이다.';
    return null; },
  time:a => ({ tap:25, pour:3, purify:25, boil:30, unload:10, genFuel:10, genToggle:3, woodAdd:5, ignite:8, extinguish:3, chimney:30, clearSolar:20, filter:15, heat:1 }[a.k]),
  activity:'labor', run:(a, ctx) => { const b = baseHere(), k = a.k, c = st.cities[B[b.id].city];
    if (k === 'tap'){ const n = Math.min(5, b.cleanCap - b.water); b.water += n; ctx.lines.push('🚰 수돗물 ' + r1(n) + 'L 저장 (도시 상수도 ' + Math.round(c.water) + '%)'); }
    if (k === 'pour'){ takeNearby('water'); b.water += 2; }
    if (k === 'purify'){ b.raw -= 1; b.water += .9; b.filterLife -= 1; ctx.lines.push('필터 잔여 처리량 ' + Math.round(b.filterLife) + 'L'); }
    if (k === 'boil'){ const n = Math.min(2, b.raw, b.cleanCap - b.water); b.raw -= n; b.water += n * .95; if (!b.stove.on) b.battery = Math.max(0, b.battery - 40); ctx.lines.push('🔥 원수 ' + r1(n) + 'L를 끓여 식수로 만들었다.'); }
    if (k === 'unload'){ const n = Math.min(st.player.carriedRaw, b.rawCap - b.raw); st.player.carriedRaw -= n; b.raw += n; }
    if (k === 'genFuel'){ takeNearby('gas'); b.gen.fuel += 5; }
    if (k === 'genToggle'){ b.gen.on = !b.gen.on; ctx.lines.push('⚡ 발전기: ' + (b.gen.on ? '정지 → 가동 (시간당 연료 0.34L, 소음 발생)' : '가동 → 정지')); if (b.gen.on) st.buildings[b.id].noise = clamp(st.buildings[b.id].noise + 15); }
    if (k === 'woodAdd'){ takeNearby('wood'); b.stove.wood += 5; }
    if (k === 'ignite'){ b.stove.on = true; ctx.lines.push('🔥 난로 점화. 장작 소비 시작 (시간당 약 0.6kg)'); }
    if (k === 'extinguish') b.stove.on = false;
    if (k === 'chimney'){ const s0 = b.stove.soot; b.stove.soot = nearby('toolkit') ? 0 : Math.max(0, b.stove.soot - 60); ctx.lines.push('🧯 연통 그을음 ' + Math.round(s0) + ' → ' + Math.round(b.stove.soot) + ' (난방 효율·연기 위험 개선)'); }
    if (k === 'clearSolar') b.solarSnow = false; if (k === 'filter'){ takeNearby('filter'); b.purifier = true; b.filterLife += 70; }
    if (k === 'heat'){ b.heatOn = !b.heatOn; ctx.lines.push('중앙난방 ' + (b.heatOn ? 'ON' : 'OFF') + (c.gas < 40 ? ' (도시가스 공급 중단 상태라 작동하지 않는다)' : '')); }
  } });

/* ---------- 장소별 특화 시설 ---------- */
function facRoomOf(bid, fid){ return Object.values(st.buildings[bid].rooms).find(r => r.facs.includes(fid)); }
function facAccess(fid){
  const bid = st.player.loc.b, r = facRoomOf(bid, fid), f = FAC[fid]; if (!r) return '이 건물의 시설이 아니다.';
  if (st.player.loc.room !== r.id && !(bid === 'HOME')) return r.name + '에 들어가야 조작할 수 있다.';
  if (st.world.started && r.infected > 0) return '감염자가 있는 구역이다. 먼저 처리해야 한다.';
  return null;
}
const FAC_TIME = { door:5, tv:15, tap:25, heat:1, cctv:8, alarm:4, gen:6, supply:12, radio:15, lookout:20, pump:12, carsvc:60, water:35, garden:60, woodpile:60, preserve:40, treat:30, records:20, fridge:5, hydro:120, damlevel:10, damgate:60, desk:20, ration:10, busboard:5, server:25, safegate:30, stove:5 };
defAction('fac', { name:'시설 조작', title:a => FAC[a.f].name + ' — ' + (a.op || '조작'),
  cond:a => facAccess(a.f) || facReason(a.f, a.op),
  time:a => a.op === 'manual' ? (FAC[a.f].manual || 35) : a.op === 'plant' ? 90 : a.op === 'harvest' ? 55 : a.op === 'water' && FAC[a.f].kind === 'garden' ? 15 : a.op === 'board' ? 5 : FAC_TIME[FAC[a.f].kind] ?? 10,
  activity:'labor', run:(a, ctx) => facRun(a.f, a.op, ctx) });
const FAC_DEFAULT_OP = { gen:'toggle', door:'toggle', garden:'plant', hydro:'toggle', busboard:'check', supply:'take' };
function facReason(fid, op){
  op = op || FAC_DEFAULT_OP[FAC[fid]?.kind];
  const bid = st.player.loc.b, F = FAC[fid], f = st.buildings[bid].fac[fid], pw = buildingPower(bid), c = st.cities[B[bid].city], b = baseHere();
  const needPow = F.power && op !== 'manual' && !(pw.grid || pw.gen || (pw.battery && F.kind !== 'pump'));
  switch (F.kind){
    case 'door': if (needPow) return '전원이 없다. 수동 조작(공구함 필요)을 선택하라.'; if (op === 'manual' && !nearby('toolkit')) return '수동 조작에는 공구함이 필요하다.'; return null;
    case 'tv': return !(pw.grid || pw.gen) ? 'TV를 켤 전력이 없다.' : null;
    case 'tap': return B[bid].residence ? null : '여기서는 쓸 수 없다.';
    case 'heat': return bid !== 'HOME' ? null : null;
    case 'cctv': case 'alarm': case 'radio': case 'server': case 'treat': return needPow ? '전원이 없어 작동하지 않는다. 발전기나 축전지를 확보하라.' : (F.kind === 'server' && !knows('labAccess') && !hasItem('keycard') ? '보안 출입증이 필요하다.' : null);
    case 'gen': if (op === 'fuel' && nearby('gas') < 1) return '차량용 연료 5L가 필요하다.'; if (op === 'toggle' && !f.on && f.fuel <= 0) return '발전기에 연료가 없다.'; return null;
    case 'supply': if (f.taken) return '이미 비웠다.'; if (!st.world.started && fid !== 'hospMedStore') return '평시에 회사 비상비축함을 열 수는 없다.'; if (F.key && !nearby(F.key) && op !== 'force') return ITEMS[F.key].name + '이(가) 필요하다 (또는 쇠지렛대로 강제 개방).'; if (fid === 'officeSupply' && !knows('officeCode') && op !== 'force') return '비밀번호를 모른다. 박지연이 알고 있다. (또는 쇠지렛대로 강제 개방)'; if (op === 'force' && !nearby('crowbar')) return '쇠지렛대가 필요하다.'; return null;
    case 'pump': { const c2 = carHere(); if (!c2) return '주유소에 차를 가져와야 한다.'; if (c2.fuel >= 58) return '연료탱크가 가득 찼다.'; const open = st.buildings[bid].shopMode === 'OPEN' || st.buildings[bid].shopMode === 'LIMITED';
      if (open && shopIsOpenNow(bid)){ const price = 1750 * (st.buildings[bid].shopMode === 'LIMITED' ? 2 : 1) * 10; if (st.player.cash < price && !(cardOK(B[bid].city) && st.player.bank >= price)) return '연료값(10L ' + nfmt(price) + '원)이 부족하다.'; return null; }
      if ((f.tank ?? 1800) < 10) return '주유소 저장탱크가 비었다.'; if (!(pw.grid || pw.gen) && !nearby('toolkit')) return '정전으로 주유기가 멈췄다. 공구함으로 수동 펌프를 써야 한다.'; return null; }
    case 'carsvc': { if (!carHere()) return '차가 여기 없다.'; const open = ['OPEN','LIMITED'].includes(st.buildings[bid].shopMode) && shopIsOpenNow(bid); if (open) return st.player.cash + st.player.bank < 40000 ? '정비비 40,000원이 필요하다.' : null; return !nearby('toolkit') && !nearby('carparts') ? '정비소가 문을 닫았다. 공구나 부품이 필요하다.' : null; }
    case 'water': if (F.needs && !nearby(F.needs)) return ITEMS[F.needs].name + '를 가지고 있어야 원수를 운반할 수 있다.'; if (F.needs && st.player.carriedRaw >= 10) return '운반 용기가 가득 찼다.'; if (F.base && !b?.designated) return '이 장소를 거점으로 확보해야 저장할 수 있다.'; if (F.base && b.raw >= Math.max(20, b.rawCap)) return '원수를 더 담을 곳이 없다 (빗물 집수시설로 용량 확장).'; if (F.power && !pw.any) return '정수 설비 펌프에 전원이 없다.'; if (F.rain && !(WEATHER[st.world.weather].rainMM > 0 || WEATHER[st.world.weather].snow)) return '비나 눈이 와야 모을 수 있다.'; return null;
    case 'garden': { if (!b?.designated) return '농가를 거점으로 확보해야 텃밭을 운영할 수 있다.'; if (op === 'plant'){ if (f.planted) return '이미 파종했다.'; if (!nearby('seeds')) return '종자가 필요하다.'; if (st.world.temp < -6) return '땅이 얼어 파종할 수 없다.'; }
      if (op === 'water' && (!f.planted || b.raw + b.water < 2)) return '물(원수 또는 식수 2L)이 필요하다.'; if (op === 'harvest' && (!f.planted || now() < f.ready)) return '아직 수확할 때가 아니다' + (f.planted ? ' (예상 ' + stamp(f.ready) + ')' : '') + '.'; return null; }
    case 'woodpile': return !nearby('axe') ? '손도끼가 필요하다.' : null;
    case 'preserve': return nearby('crop') < 3 ? '수확 채소 3개가 필요하다.' : !(b && hasHeatSource(b)) ? '불(난로) 또는 전력이 필요하다.' : null;
    case 'records': return st.buildings[bid].fac[fid].read ? '이미 열람했다.' : null;
    case 'fridge': return f.stock <= 0 ? '남은 약품이 없다.' : null;
    case 'hydro': if (op === 'repair'){ if (f.repaired) return '이미 복구했다.'; if (!nearby('toolkit') || !nearby('cable')) return '공구함과 전선이 필요하다.'; if (st.player.skill.mechanic < 4 && !knows('damManual') && !companionsAt(bid).concat(partyMembers()).some(n => n.id === 'tae')) return '정비 지식이 부족하다 (재가동 절차 문서 또는 김태훈 필요).'; } else if (!f.repaired) return '먼저 설비를 복구해야 한다.'; return null;
    case 'damgate': return !st.world.started ? '관리 직원들이 정상 근무 중이다.' : null;
    case 'desk': return !c.shelterOpen ? '아직(또는 더 이상) 대피소가 운영되지 않는다.' : st.player.registered === B[bid].city ? '이미 등록했다.' : null;
    case 'ration': return st.player.registered !== B[bid].city ? '대피소에 등록해야 배급을 받을 수 있다.' : st.player.lastRation === dayOf() ? '오늘 배급은 이미 받았다.' : !c.shelterOpen ? '배급이 중단됐다.' : null;
    case 'busboard': if (op === 'board'){ if (!(st.cities.HACHEON.evacOrder && st.cities.WONJU.safeOpen)) return '대피 버스가 운행되지 않는다.'; if (!hasItem('pass') && st.player.registered !== 'HACHEON') return '대피 등록(통행증)이 필요하다.'; if (st.routes.R9.block) return '고속도로가 막혀 버스가 출발하지 못한다.'; } return null;
    case 'safegate': { const zone = B[bid].city; if (!st.cities[zone].safeOpen) return '접수가 열려 있지 않다.'; return null; }
  }
  return null;
}
function facRun(fid, op, ctx){
  op = op || FAC_DEFAULT_OP[FAC[fid]?.kind];
  const bid = st.player.loc.b, bs = st.buildings[bid], F = FAC[fid], f = bs.fac[fid], c = st.cities[B[bid].city], b = baseHere(), p = st.player;
  switch (F.kind){
    case 'door': { const before = f.closed; f.closed = !f.closed; ctx.lines.push('🚪 ' + F.name + ': ' + (before ? '폐쇄' : '개방') + ' → ' + (f.closed ? '폐쇄' : '개방'));
      ctx.lines.push(f.closed ? '출입구: 통행 제한 · 외부 감염자 유입 감소' : '출입구: 개방 · 외부 유입 위험 증가'); if (op === 'manual') ctx.lines.push('수동 크랭크로 작동 (' + (F.manual || 35) + '분)'); else if (F.power) ctx.lines.push('전력 0.02kWh 소비 (' + buildingPower(bid).source + ')');
      if (st.bases[bid]?.designated) ctx.lines.push('🛡 거점 방어력 ' + (f.closed ? '+9' : '-9')); bs.noise = clamp(bs.noise + 3); ctx.lines.push('🔊 소음 소폭 증가'); break; }
    case 'tv': { const items = st.news.items.filter(x => (x.channel === 'tv' || x.channel === 'gov') && !x.read && canRead(x)).slice(0, 4);
      if (st.world.started && !items.some(x => x.city === p.loc.city)){ situationBrief(p.loc.city); items.unshift(st.news.items[0]); }
      for (const it of items){ it.read = true; applyClaims(it, 'TV · ' + it.source); }
      ctx.lines.push(items.length ? '📺 시청: ' + items.map(x => x.title).join(' / ') : '📺 새로 방송된 소식이 없다.'); break; }
    case 'heat': { const bb = st.bases[bid]; bb.heatOn = !bb.heatOn; ctx.lines.push('중앙난방 ' + (bb.heatOn ? 'ON' : 'OFF')); break; }
    case 'tap': { ctx.lines.push('수도는 [거점 → 수돗물 저장]으로 사용한다.'); break; }
    case 'cctv': { const rs = Object.values(bs.rooms); for (const r of rs){ r.investigated = r.investigated || r.infected === 0; }
      learnBuilding(bid, { infestation:bs.infestation, danger:dangerEstimate(bid) }, now(), 'CCTV', 100);
      ctx.lines.push('📹 CCTV 화면: ' + rs.map(r => r.name + (r.infected ? ' 🧟' + r.infected : ' ✓')).join(' · '));
      if (bs.occupiedBy) ctx.lines.push('👥 화면에 ' + GROUP_DEF[bs.occupiedBy].name + ' 사람들이 비친다.');
      const lg = Object.values(bs.objects).find(o => o.name === '출입 기록부'); if (lg && st.world.started) ctx.lines.push('📋 출입 기록: 사태 이후 ' + rint(2, 9) + '명이 비상문으로 드나들었다. 마지막 기록은 ' + ago(now() - rint(60, 600)) + '.'); break; }
    case 'alarm': { bs.lureUntil = now() + 180; bs.noise = clamp(bs.noise + 35); ctx.lines.push('📢 경보 송출: 3시간 동안 건물 내부 감염자가 정문 쪽으로 몰린다 (실내 조우 확률 감소)'); ctx.lines.push('🔊 소음 +35 · 외부에서 감염자가 몰려들 수 있다'); for (const r of Object.values(bs.rooms)) if (r.infected && chance(40)){ r.infected--; } bs.infestation = sum(Object.values(bs.rooms), r => r.infected); break; }
    case 'gen': if (op === 'fuel'){ takeNearby('gas'); f.fuel += 5; ctx.lines.push('⛽ ' + F.name + ' 연료 ' + r1(f.fuel) + 'L'); } else { f.on = !f.on; ctx.lines.push('⚡ ' + F.name + ': ' + (f.on ? '가동 (시간당 0.6L, 소음)' : '정지') + ' → 건물 전원 ' + buildingPower(bid).source); if (f.on) bs.noise = clamp(bs.noise + 20); } break;
    case 'supply': { if (op === 'force'){ bs.noise = clamp(bs.noise + 25); ctx.lines.push('🔨 쇠지렛대로 강제 개방 (큰 소음)'); } else if (F.key) ctx.lines.push('🔑 ' + ITEMS[F.key].name + '로 열었다.'); else if (fid === 'officeSupply') ctx.lines.push('🔢 박지연이 알려준 비밀번호로 열었다.');
      const got = []; for (const it of F.items){ if (stash(it, 1)) got.push(ITEMS[it].name); } f.taken = true; ctx.lines.push('📦 확보: ' + (got.join(', ') || '공간 부족')); break; }
    case 'radio': radioListen(F.net, ctx); break;
    case 'lookout': { const bonus = hasItem('binoculars') ? 10 : 0; for (const cid of F.view){ learnCity(cid, { infection:cityPressure(cid), power:Math.round(st.cities[cid].power) }, now(), '고지대 관측', 78 + bonus); }
      for (const rid of F.routes){ learnRoute(rid, st.routes[rid].status, now(), '고지대 관측', 85 + bonus, routeDetail(rid)); }
      ctx.lines.push('🔭 관측: ' + F.routes.filter(routeKnown).map(r => ROUTES[r].name + ' ' + ROUTE_STATUS[st.routes[r].status]).join(' · '));
      ctx.lines.push('🏙 ' + F.view.map(cid => CITIES[cid].name + ' — 불빛 ' + (st.cities[cid].power > 60 ? '많음' : st.cities[cid].power > 25 ? '드문드문' : '거의 없음') + ', 연기 ' + (st.cities[cid].I > .15 ? '여러 곳' : '거의 없음')).join(' / ')); break; }
    case 'pump': { const c2 = carHere(); const open = ['OPEN','LIMITED'].includes(bs.shopMode) && shopIsOpenNow(bid); const n = Math.min(10, 60 - c2.fuel);
      if (open){ const price = Math.round(1750 * (bs.shopMode === 'LIMITED' ? 2 : 1) * n); if (cardOK(B[bid].city) && p.bank >= price) p.bank -= price; else p.cash -= price; ctx.lines.push('⛽ 주유 ' + r1(n) + 'L · ' + nfmt(price) + '원'); }
      else { f.tank = (f.tank ?? 1800) - n; ctx.lines.push('⛽ 저장탱크에서 ' + r1(n) + 'L 주유 (' + (buildingPower(bid).grid || buildingPower(bid).gen ? '전동 펌프' : '수동 펌프') + ')'); }
      c2.fuel += n; break; }
    case 'carsvc': { const c2 = carHere(); const open = ['OPEN','LIMITED'].includes(bs.shopMode) && shopIsOpenNow(bid);
      if (open){ if (p.bank >= 40000 && cardOK(B[bid].city)) p.bank -= 40000; else p.cash -= 40000; c2.condition = clamp(c2.condition + 30); c2.broken = false; c2.battery = clamp(c2.battery + 20); ctx.lines.push('🔧 정비소 점검 완료: 차량 상태 ' + Math.round(c2.condition) + '%'); }
      else { if (nearby('carparts')) takeNearby('carparts'); c2.condition = clamp(c2.condition + 20); c2.broken = false; ctx.lines.push('🔧 직접 정비: 차량 상태 ' + Math.round(c2.condition) + '%'); } break; }
    case 'water': if (F.needs){ const n = Math.min(F.raw, 10 - p.carriedRaw); p.carriedRaw += n; ctx.lines.push('💧 미처리 원수 ' + n + 'L 채취 (운반 중 ' + r1(p.carriedRaw) + '/10L) — 거점에서 정수·끓여야 마실 수 있다.'); }
      else { const n = Math.min(F.raw, Math.max(20, b.rawCap) - b.raw); b.raw += n; ctx.lines.push('💧 원수 +' + n + 'L (정수 전 음용 금지)'); } break;
    case 'garden': if (op === 'plant'){ takeNearby('seeds'); f.planted = true; f.plantedAt = now(); f.ready = now() + 6 * 1440; f.water = 0; ctx.lines.push('🌱 파종 완료. 물을 주면 생장이 빨라진다. 예상 수확 ' + stamp(f.ready)); }
      else if (op === 'water'){ if (b.raw >= 2) b.raw -= 2; else b.water -= 2; f.water = (f.water || 0) + 1; f.ready -= 600; ctx.lines.push('💧 텃밭에 물 2L · 수확 예정 ' + stamp(f.ready)); }
      else { const n = rint(3, 4) + Math.min(2, f.water || 0); let got = 0; for (let i = 0; i < n; i++) if (stash('crop', 1)) got++; f.planted = false; ctx.lines.push('🥬 수확: 채소 ' + got + '개. 종자가 있으면 다시 파종할 수 있다.'); if (chance(60)) { stash('seeds', 1); ctx.lines.push('종자 일부를 다시 받아 두었다.'); } } break;
    case 'woodpile': { const d = stash('wood', 1); p.fatigue = clamp(p.fatigue + 12); p.weaponWear.axe = (p.weaponWear.axe ?? 100) - 1; ctx.lines.push(d ? '🪓 장작 묶음 1개 (5kg) → ' + d : '보관 공간이 없다.'); break; }
    case 'preserve': { takeNearby('crop', 3); let g = 0; for (let i = 0; i < 2; i++) if (stash('preserved', 1)) g++; ctx.lines.push('🫙 병조림 ' + g + '개 완성 (장기 보관 식량)'); break; }
    case 'treat': { const used = takeNearby('bandage') ? '붕대' : takeNearby('disinf') ? '소독용품' : null;
      p.hp = clamp(p.hp + (used ? 15 : 6)); p.bleeding = 0; p.pain = clamp(p.pain - 30); if (p.exposure && now() - p.exposure.at < 360) p.exposure.risk *= .55;
      ctx.lines.push('🩺 ' + F.name + '에서 치료' + (used ? ' (' + used + ' 사용)' : '') + ': 체력 회복, 출혈 정지' + (p.exposure ? ', 감염 노출 위험 감소' : '')); break; }
    case 'records': { f.read = true; ctx.lines.push('📁 환자 기록: 최초 이상 환자 ' + rint(4, 9) + '명은 ' + B[st.world.originB].name + ' 인근에서 이송됐다. 증상 발현까지 평균 ' + rint(6, 30) + '시간.'); learnFact('hospRecords', '병원 기록', '최초 환자 이송 경로 확인'); addResearch(1, ctx); advanceChain('hospital', 4, { via:'records' }); break; }
    case 'fridge': { const fresh = f.unpoweredHours < 24; f.stock--; if (fresh && stash('antibiotic', 1)) ctx.lines.push('💊 냉장 보관 항생제 1개 확보'); else ctx.lines.push('냉장 전원이 끊겨 약품이 상해 있었다.'); break; }
    case 'hydro': if (op === 'repair'){ takeNearby('cable'); f.repaired = true; st.world.infra.DAM_HYDRO.health = clamp(st.world.infra.DAM_HYDRO.health + 25); ctx.lines.push('⚙ 소수력 발전기 복구 → 북령댐 소수력 노드 +25'); activateGoal('infra'); st.goals.infra.progress = (st.goals.infra.progress || 0) + 1; }
      else { f.on = !f.on; ctx.lines.push('⚡ 소수력 발전 ' + (f.on ? '가동: 댐 관리소 전력 공급, 하류 전력망 지원' : '정지')); } break;
    case 'damlevel': { for (const cid of ['BUKRYEONG','HACHEON']) learnCity(cid, { water:Math.round(st.cities[cid].water) }, now(), '댐 수위·정수 정보', 95);
      ctx.lines.push('📈 저수율 ' + rint(58, 74) + '% · 정수장 가동 ' + Math.round(st.world.infra.DAM_WTP.health) + '% · 하류 공급: 북령 ' + Math.round(st.cities.BUKRYEONG.water) + '%, 하천 ' + Math.round(st.cities.HACHEON.water) + '%'); break; }
    case 'damgate': { f.lastCheck = now(); st.world.infra.DAM_WTP.health = clamp(st.world.infra.DAM_WTP.health + 6); activateGoal('infra'); st.goals.infra.progress = (st.goals.infra.progress || 0) + 1; ctx.lines.push('🔧 수문·여과 설비 점검 완료 → 정수장 상태 +6, 이틀간 열화 둔화'); break; }
    case 'desk': { p.registered = B[bid].city; const got = stash('pass', 1); ctx.lines.push('📝 ' + CITIES[B[bid].city].name + ' 보호시설 등록 완료. 임시 통행증 ' + (got ? '발급' : '(공간 부족)')); ctx.lines.push('배급을 받을 수 있고, 대피 차량 이송 대상이 된다.'); activateGoal('shelter'); learnFact('registered', '대피소', '정부 보호시설 등록'); break; }
    case 'ration': { p.lastRation = dayOf(); const got = stash('ration', 1) && stash('water05', 1); ctx.lines.push('🍱 구호 식량과 생수를 받았다.'); c.food = clamp(c.food - .3); break; }
    case 'busboard': if (op === 'board'){ boardEvacBus(ctx); } else { const ev = st.cities.HACHEON.evacOrder; ctx.lines.push(ev ? '🚌 대피 버스: 원주 통제선행, ' + (st.routes.R9.block ? '도로 차단으로 운행 지연' : '2~4시간 간격 출발') + '. 대피 등록자 우선.' : '🚌 평소 시외버스 시간표만 붙어 있다.'); learnRoute('R9', st.routes.R9.status, now(), '터미널 안내판', 90, routeDetail('R9')); } break;
    case 'server': { if (bs.fac[fid].done){ ctx.lines.push('이미 자료를 내려받았다.'); break; } bs.fac[fid].done = true; addResearch(2, ctx); learnFact('labData', '연구 서버', 'N-17 감염 연구 원본 자료 확보'); ctx.lines.push('💾 격리 구역 서버에서 연구 자료를 내려받았다.'); break; }
    case 'safegate': enterSafeZone(bid, ctx); break;
  }
}
function radioListen(net, ctx){
  const lines = []; const rel = 96;
  const routes = net === 'police' ? routesFrom('BUKRYEONG') : net === 'infra' ? ['R6','R13','R4'] : Object.keys(ROUTES);
  for (const rid of routes){ if (!routeKnown(rid) && net !== 'military') continue; learnRoute(rid, st.routes[rid].status, now(), CH[net], rel, routeDetail(rid)); if (st.routes[rid].status !== 'open') lines.push(ROUTES[rid].name + ': ' + routeDetail(rid)); }
  if (net === 'military'){ for (const cid of CORE_CITIES) learnCity(cid, { stage:stageLabel(st.cities[cid]), control:Math.round(st.cities[cid].control) }, now(), CH.military, 90); if (st.cities.WONJU.safeOpen) learnFact('safe:WONJU', CH.military, '원주 통제선 안전구역 운영 중');
    if (!knows('route:R10') && chance(50)) learnRoute('R10', st.routes.R10.status, now(), CH.military, 90, '보급 차량용 국도 우회로'); }
  if (net === 'infra') for (const [nid, n] of Object.entries(st.world.infra)) lines.push(INFRA[nid].name + ' ' + Math.round(n.health) + '%');
  ctx.lines.push('📻 ' + CH[net] + ' 청취 · ' + (lines.length ? lines.slice(0, 6).join(' / ') : '특이 교신 없음'));
  intelLog(CH[net] + ' 교신 기록', lines.join('\n') || '특이 교신 없음', CH[net], rel, st.player.loc.b);
}
