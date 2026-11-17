/* ===================== NPC: 위치 · 일정 · 목표 기반 행동 · 기억 · 신뢰 · 동료 =====================
   신뢰는 대화 횟수가 아니라 실질적 도움·약속 이행·공동 위험 경험으로만 크게 변한다. */

const MEMORY_EFFECT = { covered_shift:15, declined_shift:-3, broken_promise:-18, kept_promise:10, helped_inventory:12, delivered_medicine:18,
  escaped_together:12, left_behind:-14, gave_item:4, rescued:30, fed_poorly:-6, shared_info:3, refused_help:-6, saved_family:22, visited:2 };
function addMemory(id, key, text, delta = null, at = now()){
  const n = st.npcs[id]; if (!n) return;
  const d = delta ?? MEMORY_EFFECT[key] ?? 0;
  n.memories.unshift({ key, text, at, day:dayOf(at), delta:d }); if (n.memories.length > 40) n.memories.length = 40;
  if (d) n.trust = clamp(n.trust + d, -50, 100);
}
function hasMem(id, key){ return !!st.npcs[id]?.memories.some(m => m.key === key); }
function npcName(id){ return NPC_DEF[id]?.name || id; }
function npcsAt(bid){ return Object.values(st.npcs).filter(n => n.alive && !n.travel && n.loc.b === bid && n.known !== false); }
function npcVisibleHere(){ const p = st.player; if (p.travel) return []; return Object.values(st.npcs).filter(n => n.alive && !n.travel && n.loc.b === p.loc.b && (n.known || n.met || st.world.started)); }
function companions(){ return Object.values(st.npcs).filter(n => n.alive && n.group === 'player'); }
function companionsAt(bid){ return companions().filter(n => n.loc.b === bid && !n.travel); }
function companionMorale(){ return companionsAt(st.player.loc.b).length * .03; }
function partyMembers(){ return (st.player.party || []).map(id => st.npcs[id]).filter(n => n && n.alive && n.group === 'player'); }

/* ---------- 이동 (NPC도 실제 도로를 이용하며 막히면 멈춘다) ---------- */
function routePassableForNpc(rid){ const r = st.routes[rid]; return !r.closed && !(r.block && !r.block.clearable) && !r.snowClosed; }
function npcPath(from, to){
  if (from === to) return [];
  const q = [[from, []]], seen = new Set([from]);
  while (q.length){ const [c, path] = q.shift(); for (const { rid, other } of neighbors(c)){ if (seen.has(other) || !routePassableForNpc(rid)) continue; if (ROUTES[rid].hidden && !NPC_ROUTES_KNOWN.includes(rid)) continue; const np = [...path, rid]; if (other === to) return np; seen.add(other); q.push([other, np]); } }
  return null;
}
const NPC_ROUTES_KNOWN = ['R5','R13'];
function npcGo(n, targetB){
  if (!targetB || n.loc.b === targetB || n.travel) return;
  const toCity = B[targetB].city;
  if (toCity === n.loc.city){ n.travel = { to:targetB, eta:now() + rint(20, 50), rid:null }; return; }
  const path = npcPath(n.loc.city, toCity);
  if (!path){ n.status = '이동 경로가 막혀 ' + (B[n.loc.b]?.name || CITIES[n.loc.city].name) + '에 머무는 중'; return; }
  const km = sum(path, r => ROUTES[r].km);
  n.travel = { to:targetB, eta:now() + Math.round(km / 40 * 60) + 30 + (Object.keys(st.routes[path[0]].checkpoints).length ? 60 : 0), rid:path[0], path };
  n.status = CITIES[toCity].name + '(으)로 이동 중 (' + path.map(r => ROUTES[r].name).join(' → ') + ')';
}
function npcArrive(n){
  const t = n.travel; n.travel = null; n.loc = { city:B[t.to].city, b:t.to };
  // 이동 중 위험: 경유 도로 주변 도시의 감염 압력
  if (st.world.started && t.path){ const risk = Math.max(...t.path.map(r => Math.max(cityPressure(ROUTES[r].a), cityPressure(ROUTES[r].b)))) * .06;
    if (chance(risk)){ n.injured = true; n.health = clamp(n.health - 30); } }
}

/* ---------- 일정 (사태 이전) ---------- */
function scheduledPlace(n){
  const id = n.id, h = minOfDay(), wk = !isWeekend(), home = NPC_DEF[id].home;
  if (id === 'seoa') return 'HOSP'; if (id === 'parents') return 'BS_PARENTS'; if (id === 'minho') return n.loc.b;
  if (wk){
    const leaveAt = id === 'tae' && ['accepted','done'].includes(n.favor?.state) && n.favor.day === dayOf() ? 960 : 1080;
    if (h >= 530 && h < leaveAt) return 'OFFICE';
    if (id === 'soo' && [0, 2, 4].includes(weekday()) && h >= 1110 && h < 1230) return 'HOSP';
    return home;
  }
  if (id === 'soo' && h >= 840 && h < 1020) return 'HOSP';
  return home;
}
function npcHour(n){
  if (!n.alive) return;
  if (n.travel && now() >= n.travel.eta) npcArrive(n);
  if (n.travel) return;
  if (!st.world.started){
    const target = scheduledPlace(n);
    if (target && target !== n.loc.b){ n.loc = { city:B[target].city, b:target }; }
    n.activity = n.loc.b === 'OFFICE' ? 'work' : n.loc.b === 'HOSP' && n.id !== 'seoa' ? 'visit' : 'home';
    n.status = { work:'회사에서 근무 중', visit:'병원 문병 중', home:'집에서 지내는 중' }[n.activity] || '일상';
    return;
  }
  if (n.group === 'player'){ npcCompanionHour(n); return; }
  if (n.missing){ n.missingSince = n.missingSince ?? now(); if (now() - n.missingSince > 72 * 60 && chance(3)){ n.alive = false; n.diedAt = now(); n.status = '사망 (고립 중 탈수)'; } return; }
  const plan = npcPlan(n);
  if (plan && plan !== n.loc.b) npcGo(n, plan);
  npcSurvivalRisk(n, 1);
}
function npcPlan(n){
  const id = n.id, dz = b => dangerEstimate(b), BR = st.cities.BUKRYEONG;
  if (id === 'tae'){
    if (!n.story.withFamily){ if (n.loc.b === 'TAE_HOME'){ n.story.withFamily = true; n.status = '가족과 함께 연립주택에 머무는 중'; } else return 'TAE_HOME'; }
    if (dz('TAE_HOME') > 50 || BR.failed){ n.status = '가족과 함께 백산군으로 피신 중'; return BR.shelterOpen && !BR.failed && dz('GYM') < 45 ? 'GYM' : 'BS_OFFICE'; }
    return n.loc.b;
  }
  if (id === 'yun'){
    if (st.cities.HACHEON.stage >= 8 && st.cities.WONJU.safeOpen && n.loc.b === 'HC_APT' && !n.story.evacuated && chance(8)){ n.story.evacuated = true; n.status = '어머니와 대피 버스로 원주 통제선 이동'; return 'WONJU'; }
    if (n.story.evacuated) return 'WONJU';
    n.status = n.loc.b === 'HC_APT' ? '하천시 집에서 어머니와 함께 지내는 중' : '하천시로 돌아갈 길을 찾는 중';
    return 'HC_APT';
  }
  if (id === 'soo'){
    const hosp = st.buildings.HOSP;
    if (n.story.transfer) return 'HC_HOSP';
    if (n.loc.b === 'HOSP' && hosp.infestation >= 6 && !n.story.trappedChecked){ n.story.trappedChecked = true;
      if (chance(70)){ n.missing = true; n.status = '병원 3층 병동 복도에 고립 (생사 불명)'; const r = Object.values(hosp.rooms).find(x => x.name === '병동 복도'); if (r){ n.story.room = r.id; r.infected = Math.max(r.infected, 2); }
        if (signals().phone && st.cities.BUKRYEONG.mobile > 25 && n.trust >= 5) soosSOS(); return null; } }
    n.status = n.loc.b === 'HOSP' ? '어머니 곁에서 병원에 머무는 중' : '어머니가 있는 병원으로 가는 중';
    return 'HOSP';
  }
  if (id === 'seoa'){
    if (st.buildings.HOSP.infestation >= 6 || BR.hospital < 6){ if (!n.story.fled){ n.story.fled = true; n.status = '병원을 탈출해 동쪽으로 이동 중'; } return n.loc.b === 'FUEL' && chance(30) ? 'BS_CLINIC' : n.loc.b === 'BS_CLINIC' ? 'BS_CLINIC' : 'FUEL'; }
    n.status = '응급실에서 환자를 돌보는 중'; return 'HOSP';
  }
  if (id === 'parents'){
    const bs = st.cities.BAEKSAN;
    if ((cityPressure('BAEKSAN') > 45 || st.buildings.BS_PARENTS.infestation > 0) && bs.shelterOpen){ n.status = '읍내 임시대피소로 피신'; return 'BS_OFFICE'; }
    n.status = n.loc.b === 'BS_PARENTS' ? '집 문을 걸어 잠그고 지내는 중' : '대피소에 머무는 중'; return n.loc.b;
  }
  if (id === 'minho'){ n.status = '거처를 옮겨 다니는 중'; return n.loc.b; }
  return n.loc.b;
}
function npcSurvivalRisk(n, mult){
  const b = n.loc.b; if (!b) return; const bs = st.buildings[b];
  const safe = st.bases[b]?.designated || ['GYM','BS_OFFICE','WONJU','GANGNEUNG'].includes(b) && st.cities[B[b].city].shelterOpen !== false;
  const p = Math.min(3.5, bs.infestation * .22 * mult * (safe ? .25 : 1) * (n.injured ? 1.5 : 1));
  if (chance(p)){ if (n.injured || chance(35)){ n.alive = false; n.diedAt = now(); n.status = '사망'; n.deathPlace = b; } else { n.injured = true; n.health = clamp(n.health - 35); } }
}
function npcDaily(){ for (const n of Object.values(st.npcs)) if (n.alive && n.injured && chance(25)){ n.injured = false; n.health = clamp(n.health + 20); } }
function soosSOS(){ const n = st.npcs.soo;
  pushNews({ key:'sos-soo', channel:'sms', personal:true, city:'BUKRYEONG', title:'이수진: "병원 3층 복도에 갇혔어요. 문 밖에 그것들이…"', rel:100,
    paras:['이수진에게서 문자가 왔다. "어머니를 옮기려다 3층 병동 복도에 갇혔어요. 비상구 쪽 문은 잠겨 있어요. 배터리가 얼마 없어요."'],
    claims:[{ t:'npc', id:'soo', city:'BUKRYEONG', b:'HOSP', note:'3층 병동 복도에 고립' }, { t:'fact', key:'soo_trapped', text:'이수진 — 북령 종합병원 3층 병동 복도에 고립' }] });
  activateGoal('missing_soo'); }

/* ---------- 사태 발생 시 반응 ---------- */
function npcOnOutbreak(n){
  if (!n.alive) return;
  n.activity = 'react';
  const atOffice = n.loc.b === 'OFFICE';
  if (n.id === 'tae') n.status = atOffice ? '사무동 출입문을 점검하고 있다' : '가족에게 가는 중';
  if (n.id === 'yun') n.status = atOffice ? '직원들을 비상계단으로 안내하고 있다' : '집에 머무는 중';
  if (n.id === 'soo') n.status = atOffice ? '어머니에게 계속 전화를 걸고 있다' : '병원으로 향하려 한다';
  // 기억에 따른 즉시 연락 (이동통신이 살아 있을 때만 도착)
  if (n.id === 'tae' && hasMem('tae', 'covered_shift')) st.events.threads.push({ kind:'tae_route', at:now() + rint(90, 240) });
  if (n.id === 'yun' && hasMem('yun', 'helped_inventory')) st.events.threads.push({ kind:'yun_code', at:now() + rint(60, 180) });
  if (n.id === 'soo' && hasMem('soo', 'delivered_medicine')) st.events.threads.push({ kind:'soo_back', at:now() + rint(120, 300) });
  if (n.id === 'parents') st.events.threads.push({ kind:'parents_call', at:now() + rint(30, 120) });
}

/* ---------- 동료 (플레이어 거점 합류) ---------- */
function npcCompanionHour(n){
  if (n.base && n.loc.b !== n.base && !n.travel && !st.player.party.includes(n.id)) npcGo(n, n.base);
  if (st.player.party.includes(n.id) && !st.player.travel){ n.loc = { city:st.player.loc.city, b:st.player.loc.b }; n.travel = null; }
  const b = st.bases[n.loc.b];
  n.status = st.player.party.includes(n.id) ? '플레이어와 동행 중' : b ? b.name + '에서 ' + ({ mechanic:'시설 정비', logistics:'물자 관리', medical:'부상자 돌봄', farming:'식량 생산', scavenge:'주변 경계' }[NPC_DEF[n.id].skill] || '거점 유지') + ' 담당' : '이동 중';
  if (b && b.designated){
    const sk = NPC_DEF[n.id].skill;
    if (sk === 'mechanic' && hourOf() === 10){ b.barricade = clamp(b.barricade + 1, 0, 40); if (b.gen.installed && b.gen.on) b.gen.fuel += .05; }
    if (sk === 'farming' && hourOf() === 15){ const g = st.buildings[b.id].fac.farmField; if (g && g.planted) g.water = Math.min(3, (g.water || 0) + 1); }
  }
}
function companionUpkeep(b){
  const cs = companionsAt(b.id).filter(n => !st.player.party.includes(n.id)); if (!cs.length) return;
  for (const n of cs){
    let ate = false, drank = false;
    for (const f of ['ration','preserved','crop','can','rice','meal','bar','jerky','cereal','ramen']) if ((b.storage[f] || 0) > 0){ b.storage[f]--; if (!b.storage[f]) delete b.storage[f]; ate = true; break; }
    if (b.water >= 1.5){ b.water -= 1.5; drank = true; } else for (const w of ['water','water05']) if ((b.storage[w] || 0) > 0){ b.storage[w]--; if (!b.storage[w]) delete b.storage[w]; drank = true; break; }
    if (!ate || !drank){ addMemory(n.id, 'fed_poorly', b.name + '에서 ' + (!ate ? '먹을 것' : '마실 물') + '이 부족했다'); record(npcName(n.id) + ': "' + b.name + '에 ' + (!ate ? '식량' : '물') + '이 없어요. 이대로는 오래 못 버텨요."', 'warn'); }
    if (n.trust < -5 && !n.leaving){ n.leaving = true; n.group = null; n.base = null; record(npcName(n.id) + '이(가) 거점을 떠났다. "미안해요. 여기서는 살 수 없을 것 같아요."', 'danger'); addMemory(n.id, 'left_base', '거점을 떠남', 0); }
  }
}
function joinThreshold(id){ let t = 30; if (hasMem(id, 'covered_shift') || hasMem(id, 'delivered_medicine') || hasMem(id, 'helped_inventory')) t -= 10; if (hasMem(id, 'rescued') || hasMem(id, 'escaped_together')) t -= 10; if (hasMem(id, 'broken_promise') || hasMem(id, 'left_behind')) t += 20; return t; }
function npcGoalBlocksJoin(n){
  if (n.id === 'tae') return !(n.story.withFamily && ['GYM','BS_OFFICE'].includes(n.loc.b)) && !n.story.familySafe ? '가족을 안전한 곳에 두기 전에는 떠날 수 없어요.' : null;
  if (n.id === 'yun') return n.loc.b === 'HC_APT' && st.cities.HACHEON.control > 40 ? '어머니 곁에 있어야 해요. 하천시가 버티는 동안은요.' : null;
  if (n.id === 'soo') return n.missing ? '…' : null;
  if (n.id === 'parents') return '우리는 이 집과 밭을 떠날 수 없다. 대신 언제든 와서 쉬다 가라.';
  return null;
}
