/* ===================== 사건 엔진: 긴급 상황 · 연속 사건(체인) · 부탁 · 야간 사건 · 후속 연락 =====================
   모든 사건은 고유 ID · 최초/마지막 발생 · 진행 단계 · 선택 · 재발생 조건을 기록한다 (st.events.chains / seen). */

const STORY = {};
function seen(id){ return st.events.seen[id]?.count || 0; }
function markSeen(id){ const s = st.events.seen[id] || (st.events.seen[id] = { count:0, first:now(), lastAt:0 }); s.count++; s.lastAt = now(); }
function canRecur(id, cooldownMin){ const s = st.events.seen[id]; return !s || now() - s.lastAt >= cooldownMin; }
function showStory(id, ctx = {}, urgent = true){
  if (!STORY[id]) return false;
  if (st.events.current || !urgent){ if (!st.events.queue.some(q => q.id === id)) st.events.queue.push({ id, ctx }); return false; }
  st.events.current = { id, ctx, at:now() }; markSeen(id); record('사건: ' + storyTitle(st.events.current), 'story'); return true;
}
function storyTitle(ev){ const s = STORY[ev.id]; return typeof s.title === 'function' ? s.title(ev.ctx) : s.title; }
function popQueue(){
  while (!st.events.current && st.events.queue.length && !blockingState()){
    const q = st.events.queue.shift();
    if (q.ctx?.b && (st.player.travel || q.ctx.b !== st.player.loc.b)) continue;   // 그 장소를 떠났다면 장소 사건은 사라진다
    if (q.ctx?.until && now() > q.ctx.until) continue;
    st.events.current = { id:q.id, ctx:q.ctx, at:now() }; markSeen(q.id); record('사건: ' + storyTitle(st.events.current), 'story');
  }
}
function chain(id){ return st.events.chains[id] || (st.events.chains[id] = { stage:0, history:[], started:now(), last:now() }); }
function advanceChain(id, stage, info = {}){ const c = chain(id); if (stage <= c.stage) return false; c.stage = stage; c.last = now(); c.history.push(Object.assign({ stage, at:now() }, info)); return true; }
defAction('storyChoice', { name:'선택', allowBlocked:true, title:a => storyTitle(st.events.current || { id:'intro', ctx:{} }),
  cond:() => !st.events.current ? '진행 중인 사건이 없다.' : null,
  custom:(a, ctx) => {
    const ev = st.events.current, S = STORY[ev.id], opt = S.options(ev.ctx)[a.i]; if (!opt) return false;
    const why = opt.cond ? opt.cond(ev.ctx) : null; if (why){ HOOK.toast(why); return false; }
    st.events.current = null; ctx.title = storyTitle(ev) + ' — ' + opt.label;
    const c = chain('story:' + ev.id); c.history.push({ at:now(), choice:opt.label });
    opt.run(ev.ctx, ctx);
  } });

/* ---------- 감염 발생 순간 (현재 위치·행동 기준) ---------- */
defAction('crisisChoice', { name:'긴급 대응', allowBlocked:true, title:'감염 사태 발생 — 첫 대응',
  cond:() => !st.events.crisis ? '긴급 상황이 아니다.' : null,
  custom:(a, ctx) => {
    const cr = st.events.crisis, p = st.player; st.events.crisis = null;
    const present = (cr.present || []).filter(id => st.npcs[id]?.alive);
    const spend = m => !advanceTime(m, { activity:'idle' }).interrupted;
    switch (a.c){
      case 'stairs': spend(20); for (const id of present){ addMemory(id, 'escaped_together', 'DAY ' + dayOf() + ' 사태 첫날, 함께 비상계단으로 대피했다'); } st.npcs.yun.alive && present.includes('yun') && learnFact('officeCode', '박지연', '사무동 비상비축함 비밀번호');
        ctx.lines.push('🏢 동료 ' + present.map(npcName).join(', ') + '와(과) 비상계단으로 내려가 1층 로비를 봉쇄했다. (함께한 동료 신뢰 상승)'); st.buildings.OFFICE.fac.officeDoor.closed = true; break;
      case 'alone': spend(8); for (const id of present) addMemory(id, 'left_behind', '사태 첫날 혼자 먼저 빠져나갔다'); ctx.lines.push('🏃 동료들을 두고 먼저 건물을 빠져나왔다. (동료 신뢰 하락)'); break;
      case 'share': spend(15); if (present.includes('yun')){ addMemory('yun', 'shared_info', '비상물자를 공평하게 나누자고 제안했다', 6); learnFact('officeCode', '박지연', '사무동 비상비축함 비밀번호'); }
        st.buildings.OFFICE.fac.officeSupply.taken = true; const g = [stash('water05', 1), stash('bar', 1)].filter(Boolean).length; ctx.lines.push('📦 비축함을 열어 모두에게 나눴다. 내 몫: 생수·에너지바 (' + g + '개)'); break;
      case 'roof': spend(20); observeCity(p.loc.city, '옥상 관측'); observeBuilding(st.world.originB, '원거리 관측'); for (const rid of ['R1','R4','R5'].filter(routeKnown)) observeRoute(rid, '옥상 관측'); ctx.lines.push('🔭 ' + B[st.world.originB].name + ' 방향에서 연기가 오른다. 주요 도로: ' + ['R1','R4'].map(r => ROUTES[r].name + ' ' + ROUTE_STATUS[st.routes[r].status]).join(', ')); break;
      case 'lock': spend(5); if (st.buildings[p.loc.b].fac.homeDoor) st.buildings[p.loc.b].fac.homeDoor.closed = true; ctx.lines.push('🔒 현관문을 잠그고 체인을 걸었다.'); break;
      case 'water': if (B[p.loc.b].water === 'tap' && baseHere()){ spend(25); const b = baseHere(); const n = Math.min(10, b.cleanCap - b.water); b.water += n; ctx.lines.push('🚰 단수에 대비해 물 ' + r1(n) + 'L를 받아 두었다.'); } else ctx.lines.push('여기서는 물을 받을 수 없다.'); break;
      case 'call': spend(10); callAround(ctx); break;
      case 'tv': spend(10); const its = st.news.items.filter(x => !x.read && canRead(x)).slice(0, 3); for (const it of its){ it.read = true; applyClaims(it, CH[it.channel]); } ctx.lines.push(its.length ? '📰 ' + its.map(x => x.title).join(' / ') : '수신되는 뉴스가 없다.'); break;
      case 'grab': spend(10); const pool = Object.keys(st.buildings[p.loc.b].stock || {}).filter(k => st.buildings[p.loc.b].stock[k] > 0); let got = 0; const stk = st.buildings[p.loc.b].stock || {}; for (let i = 0; i < 2; i++){ const avail = pool.filter(k => stk[k] > 0); if (!avail.length) break; const k = pick(avail); if (stash(k, 1)){ stk[k]--; got++; } } p.stress = clamp(p.stress + 8); ctx.lines.push('🛒 혼란 속에 진열대에서 물건 ' + got + '개를 챙겼다. 계산대는 이미 비어 있었다.'); break;
      case 'shutter': spend(15); setShopMode(p.loc.b, 'CLOSED'); ctx.lines.push('🛡 직원과 함께 셔터를 내렸다. 매장은 영업을 멈췄고 당신은 안에 있다.'); break;
      case 'shelter': spend(10); ctx.lines.push('가까운 건물 안으로 몸을 피했다.'); break;
      case 'continue': ctx.lines.push('라디오를 켠 채 계속 이동하기로 했다.'); if (hasRadio()){ const its2 = st.news.items.filter(x => x.channel === 'radio' && !x.read && canRead(x)).slice(0, 2); for (const it of its2){ it.read = true; applyClaims(it, '라디오'); } } break;
      case 'back': if (p.travel){ p.travel.dir = -p.travel.dir; const t = p.travel.from; p.travel.from = p.travel.to; p.travel.to = t; ctx.lines.push('↩ 출발지로 되돌아가기로 했다.'); } break;
      case 'look': spend(10); observeCity(p.travel ? routeCityNear() : p.loc.city, '창밖 관측'); ctx.lines.push('👁 멀리서 사이렌과 비명이 이어진다. 상황을 기록했다.'); break;
    }
    record('사태 첫 대응: ' + ctx.lines.join(' '), 'story'); activateGoal('survive'); HOOK.closeBlocking?.('crisis');
  } });
function crisisOptions(){
  const cr = st.events.crisis; if (!cr) return [];
  const present = (cr.present || []).filter(id => st.npcs[id]?.alive && ['yun','tae','soo'].includes(id));
  const O = (c, label, sub) => ({ c, label, sub });
  if (cr.ctx === 'work') return [O('stairs','🏢 동료들과 함께 비상계단으로 대피한다', present.length ? present.map(npcName).join('·') + '와(과) 공동 대응 (신뢰 상승)' : '로비 봉쇄'), O('share','📦 비상물자를 공평하게 나누자고 제안한다','박지연과 협력 · 비축함 개방'), O('roof','🔭 옥상에서 상황을 살핀다','도로·발생지 정보 확보'), O('alone','🏃 혼자 먼저 빠져나간다','빠르지만 동료가 기억한다')];
  if (cr.ctx === 'travel') return [O('continue','🛣 라디오를 켜고 계속 이동한다',''), O('back','↩ 출발지로 되돌아간다',''), O('look','👁 차를 세우고 상황을 살핀다','')];
  if (cr.ctx === 'shop') return [O('grab','🛒 진열대에서 필요한 것을 챙긴다','혼란 속 2개 확보, 스트레스 증가'), O('shutter','🛡 직원과 함께 셔터를 내린다','매장 안에서 버팀'), O('call','📱 가족·동료에게 연락한다',''), O('shelter','🏃 밖으로 나가 상황을 본다','')];
  if (cr.ctx === 'home' || cr.ctx === 'sleep') return [O('lock','🔒 현관문을 잠근다','출입 통제'), O('water','🚰 물부터 받아 둔다','단수 대비'), O('tv','📺 뉴스를 확인한다','공식 발표'), O('call','📱 가족·동료에게 연락한다','통신이 살아 있을 때')];
  return [O('shelter','🏢 가까운 건물로 피신한다',''), O('call','📱 가족·동료에게 연락한다',''), O('look','👁 주변 상황을 살핀다','')];
}
function crisisText(){
  const cr = st.events.crisis, w = st.world; if (!cr) return '';
  const where = B[w.originB].name + '(' + CITIES[w.originCity].name + ')';
  const head = { work:'근무 중 경보가 울렸다. 동료들의 휴대전화가 동시에 울린다. "' + where + ' 주변에서 사람들이 서로 공격하고 있대요!"',
    home:'집에서 휴대전화가 요란하게 울린다. 긴급재난문자: ' + where + ' 일대 폭력·이상행동 신고 급증.',
    sleep:'사이렌 소리에 잠에서 깼다. 창밖으로 구급차와 경찰차가 쉴 새 없이 지나간다.',
    travel:'운전 중 라디오가 끊기고 긴급 방송이 흘러나온다. 앞쪽 차들이 갑자기 속도를 줄인다.',
    shop:'계산대 앞에서 누군가 소리친다. 사람들이 물건을 내던지고 출구로 몰린다.',
    outside:'거리 저편에서 비명이 터졌다. 사람들이 흩어진다.' }[cr.ctx] || '';
  return head + '\n\n현재 위치: ' + placeName() + ' · ' + stamp(cr.at) + (cr.present?.length ? '\n함께 있는 사람: ' + cr.present.map(npcName).join(', ') : '');
}
function callAround(ctx){
  const sg = signals(); if (!sg.phone){ ctx.lines.push('📵 통화가 연결되지 않는다. 이동통신망이 마비됐다.'); return; }
  for (const n of Object.values(st.npcs)){ if (!n.alive || !n.known && n.id !== 'parents') continue; const city = n.travel ? n.loc.city : n.loc.city; if ((st.cities[city]?.mobile ?? 0) < 25){ ctx.lines.push('☎ ' + npcName(n.id) + ': 연결되지 않음'); continue; }
    learnNpc(n.id, city, n.travel ? null : n.loc.b, now(), '전화 통화', 95, n.status); n.lastContact = now(); ctx.lines.push('☎ ' + npcName(n.id) + ': ' + (n.status || '무사하다')); }
  p_phone(-4);
}
function p_phone(d){ st.player.phone = clamp(st.player.phone + d); }
defAction('callNpc', { name:'전화하기', title:a => npcName(a.id) + '에게 전화', time:4,
  cond:a => { if (!signals().phone) return '이동통신이 연결되지 않는다 (휴대전화 배터리·기지국 상태 확인).'; return null; },
  run:(a, ctx) => { const n = st.npcs[a.id]; p_phone(-2);
    if (!n.alive || (st.cities[n.loc.city]?.mobile ?? 0) < 25 || n.missing && !n.story.room){ ctx.lines.push('☎ 신호는 가지만 받지 않는다.'); n.missedCalls = (n.missedCalls || 0) + 1; return; }
    learnNpc(n.id, n.loc.city, n.travel ? null : n.loc.b, now(), '전화 통화', 95, n.status); n.lastContact = now();
    ctx.lines.push('☎ ' + npcName(n.id) + ': "' + npcPhoneLine(n) + '"'); ctx.lines.push('📍 현재: ' + (n.travel ? '이동 중' : B[n.loc.b].name) + ' · ' + n.status);
    if (n.id === 'parents') activateGoal('family'); } });
function npcPhoneLine(n){
  if (!st.world.started) return { yun:'네, 무슨 일이에요? 내일 회사에서 봬요.', tae:'응, 왜? 무슨 일 있어?', soo:'어머니 병원 가는 길이에요. 무슨 일이세요?', parents:'밥은 잘 챙겨 먹고 다니니? 주말에 한번 내려와라.', seoa:'…', minho:'…' }[n.id] || '여보세요?';
  if (n.missing) return '…살려… 3층… (통화가 끊겼다)';
  if (n.injured) return '다쳤어요. 그래도 아직은 버틸 수 있어요.';
  return { yun:'저는 ' + (n.loc.b === 'HC_APT' ? '집에 왔어요. 어머니랑 같이 있어요.' : '아직 하천시로 못 갔어요. 길이 막혔대요.'), tae:n.story.withFamily ? '가족이랑 같이 있어. 여긴 아직 괜찮다.' : '집으로 가는 중이야. 너도 조심해.', soo:'병원은 아수라장이에요. 어머니를 찾고 있어요.', parents:'여기는 아직 조용하다. 너는 괜찮니? 올 수 있으면 와라.', seoa:'환자들을 옮기고 있어요. 바빠요.', minho:'살아 있어요. 신세 진 건 잊지 않았어요.' }[n.id] || '아직 살아 있어요.';
}

/* ---------- 정시 처리: 후속 연락 · 체인 진행 · 집단 · 대기 사건 ---------- */
function eventsHour(){
  const h = hourOf(), started = st.world.started;
  // 후속 연락 스레드 (통신이 살아 있어야 도착)
  for (const t of st.events.threads){ if (t.done || now() < t.at) continue; if (now() - t.at > 1440){ t.done = true; t.lost = true; continue; } if (threadFire(t)) t.done = true; }
  st.events.threads = st.events.threads.filter(t => !t.done || now() - t.at < 2880);
  // 사태 이전 부탁의 기한
  const sf = st.npcs.soo.favor; if (sf?.state === 'accepted' && now() > sf.deadline){ sf.state = 'broken'; addMemory('soo', 'broken_promise', '어머니 약을 받아 주겠다는 약속을 지키지 못했다'); record('이수진과의 약속(처방약 대리 수령) 기한이 지났다.', 'warn'); }
  if (!started){ preludeEvents(); hospitalChainPre(); return; }
  hospitalChainPost(); convoyChain(); groupsUpdate(); relayChain(); shelterChain();
}
function threadFire(t){
  const sg = signals(), mob = c => (st.cities[c]?.mobile ?? 0) > 25;
  const n = { tae_route:'tae', yun_code:'yun', soo_back:'soo', parents_call:'parents' }[t.kind];
  if (n){ const npc = st.npcs[n]; if (!npc.alive) return true; if (!sg.phone || !mob(npc.loc.city)) return false; }
  if (t.kind === 'tae_route'){ pushNews({ key:'msg-tae', channel:'sms', personal:true, city:'BUKRYEONG', title:'김태훈: "산업단지 뒷길 농로로 백산까지 빠질 수 있어"', rel:95, paras:['김태훈에게서 문자가 왔다. "전에 보고서 대신 써준 거 고마웠다. 큰길은 곧 막힐 거야. 사무동 후문에서 배수로 옆 농로를 타면 백산 물류창고 뒤로 나온다. 나는 가족한테 간다. 몸조심해."'],
      claims:[{ t:'route', id:'R5', status:st.routes.R5.status, detail:'김태훈이 알려준 농로' }, { t:'npc', id:'tae', city:st.npcs.tae.loc.city, b:st.npcs.tae.loc.b, note:'가족에게 가는 중' }] }); addMemory('tae', 'shared_info', '사태 직후 우회로를 알려줬다', 0); return true; }
  if (t.kind === 'yun_code'){ pushNews({ key:'msg-yun', channel:'sms', personal:true, city:'BUKRYEONG', title:'박지연: "비축함 비밀번호 0427이에요"', rel:95, paras:['박지연에게서 문자가 왔다. "같이 재고 정리했던 탕비실 비축함 비밀번호 0427이에요. 필요한 사람한테 나눠 주세요. 저는 하천으로 가볼게요."'],
      claims:[{ t:'fact', key:'officeCode', text:'사무동 비상비축함 비밀번호 0427' }, { t:'npc', id:'yun', city:st.npcs.yun.loc.city, b:st.npcs.yun.loc.b }] }); return true; }
  if (t.kind === 'soo_back'){ pushNews({ key:'msg-soo', channel:'sms', personal:true, city:'BUKRYEONG', title:'이수진: "병원 직원 통로는 B1 물류창고 쪽이에요"', rel:92, paras:['이수진에게서 문자가 왔다. "약 대신 받아 주셔서 정말 고마웠어요. 병원 정문은 위험해요. B1 의료 물류창고 쪽 직원 통로로 들어가면 덜 붐벼요."'],
      claims:[{ t:'fact', key:'hospStaffRoute', text:'북령 종합병원 B1 직원 통로 — 실내 조우 위험 감소' }] }); return true; }
  if (t.kind === 'parents_call'){ pushNews({ key:'msg-parents', channel:'sms', personal:true, city:'BAEKSAN', title:'부모님: "여긴 아직 괜찮다. 너는 어디냐"', rel:100, paras:['어머니에게서 문자가 왔다. "뉴스 봤다. 여기 백산은 아직 조용하다. 아버지가 장작이랑 쌀은 넉넉히 있다고 하신다. 길이 막히기 전에 올 수 있으면 와라."'],
      claims:[{ t:'npc', id:'parents', city:'BAEKSAN', b:st.npcs.parents.loc.b }] }); activateGoal('family'); return true; }
  if (t.kind === 'baseFollow'){ if (blockingState()) return false; return showStory('baseMessage', { b:t.b }, false) || true; }
  if (t.kind === 'gratitude'){ return showStory('gratitude', {}, false) || true; }
  if (t.kind === 'visitorTrace'){ return showStory('visitorTrace', {}, false) || true; }
  if (t.kind === 'gunEcho'){ return showStory('gunEcho', {}, false) || true; }
  return true;
}
function dayEvents(d){
  const tf = st.npcs.tae.favor; if (tf?.state === 'accepted' && tf.day < d){ if (st.world.started && st.world.startedAt < absAt(tf.day, 19, 0)) tf.state = 'void'; else { tf.state = 'broken'; addMemory('tae', 'broken_promise', '보고서를 대신 마무리하겠다는 약속을 지키지 않았다'); record('김태훈과의 약속을 지키지 못했다.', 'warn'); } }
  if (!st.world.started && !isWeekend() && !st.work.paid[d - 1] && d - 1 >= 0 && !isWeekend(absAt(d - 1, 12, 0))){ st.work.absent[d - 1] = true; if (Object.keys(st.work.absent).length === 2) addMemory('yun', 'absence', '결근이 잦다는 걸 총무팀에서 알고 있다', -3); }
  if (d === 30) showStory('day30', {}, false);
}

/* ---------- 사태 이전: 일상 속 이상 징후 ---------- */
function preludeEvents(){
  const ph = preludePhase(), h = hourOf(), b = st.player.loc.b;
  if (st.player.travel || blockingState()) return;
  // 첫날 저녁 친구 약속 (일상 이벤트)
  if (dayOf() === 0 && h === 17 && !seen('friend_msg') && !st.events.queue.some(q => q.id === 'friend_msg')) showStory('friend_msg', { until:now() + 180 }, false);
  if (ph < 1 || h < 10 || h > 20 || st.events.lastMinor === dayOf()) return;
  const map = { OFFICE:['v09officeRumor','v09delivery'], MART:['v09marketRumor'], PHARM:['v09clinic'], HOME:['v09familyCall'] };
  const cands = (map[b] || []).filter(id => !seen(id) && (id !== 'v09officeRumor' || ph >= 2));
  if (!cands.length || !chance(30 + ph * 8)) return;
  st.events.lastMinor = dayOf(); showStory(pick(cands), { b, until:now() + 120 }, false);
}
function favorCheck(){
  if (st.world.started || st.player.loc.b !== 'OFFICE' || isWeekend()) return false;
  const d = dayOf(), h = minOfDay(); if (now() - (st.events.lastFavorAt ?? -1e9) < 100) return false;
  const here = id => st.npcs[id].alive && st.npcs[id].loc.b === 'OFFICE';
  let id = null;
  // 동료마다 자기 사정이 생기는 시각이 다르다. 한 번 지나간 부탁은 다시 오지 않는다.
  if (h >= 840 && h < 930 && !seen('favor_tae') && d >= 1 && here('tae')) id = 'favor_tae';
  else if (h >= 720 && h < 790 && !seen('favor_yun') && d >= 1 && here('yun')) id = 'favor_yun';
  else if (h >= 990 && h < 1060 && !seen('favor_soo') && d >= 2 && here('soo')) id = 'favor_soo';
  else if (h >= 600 && h < 700 && preludePhase() >= 2 && !seen('hosp_soo') && here('soo')) id = 'hosp_soo';
  if (!id) return false;
  st.events.lastFavorAt = now(); return showStory(id, {}, true);
}

/* ---------- 연속 사건: 북령 종합병원의 이상 환자 ---------- */
function hospitalChainPre(){
  const ph = preludePhase();
  if (ph >= 1 && advanceChain('hospital', 1)) pushNews({ key:'hosp-1', channel:'web', city:'BUKRYEONG', title:'북령 종합병원 응급실 내원 환자 증가… "계절성 요인 추정"', rel:88, topic:'chain',
    paras:['북령 종합병원 응급실을 찾는 환자가 최근 사흘간 평소보다 30%가량 늘었다. 병원 측은 기온 하강에 따른 호흡기 질환과 낙상 환자가 많다고 설명했다.','다만 일부 환자는 고열과 함께 심한 혼란 증세를 보여 별도 관찰실로 옮겨졌다는 직원 증언도 나왔다. 병원은 개인 의료정보라 확인해 줄 수 없다고 밝혔다.','응급실 대기 시간이 길어질 수 있으니 경증 환자는 의원급 의료기관을 이용해 달라는 당부가 이어졌다.'],
    claims:[{ t:'building', id:'HOSP', f:{ note:'응급실 혼잡' } }] });
  if (ph >= 3 && advanceChain('hospital', 3)) pushNews({ key:'hosp-3', channel:'tv', city:'BUKRYEONG', title:'북령 종합병원, 3층 병동 일부 출입 제한', rel:92, official:true, topic:'chain',
    paras:['북령 종합병원이 3층 병동 일부에 대해 보호자 출입을 제한했다. 병원 측은 "감염 관리 강화 차원의 예방 조치"라고 밝혔다.','앞서 응급실에서 별도 관찰실로 옮겨진 환자들이 해당 병동에 입원한 것으로 알려졌다. 보건당국은 아직 특정 감염병과의 연관성을 확인하지 않았다.','면회를 원하는 보호자는 사전에 병원에 연락해야 한다.'],
    claims:[{ t:'building', id:'HOSP', f:{ note:'3층 병동 출입 제한' } }] });
}
function hospitalChainPost(){
  const c = chain('hospital'), hs = st.buildings.HOSP, BR = st.cities.BUKRYEONG;
  if (c.stage < 5){
    let outcome = null;
    if (hs.infestation >= 6 || BR.hospital < 8) outcome = 'lost';
    else if (now() - st.world.startedAt > 3 * 1440 && BR.medTeams > 0 && BR.control > 60 && BR.hospital > 40) outcome = 'normal';
    else if (now() - st.world.startedAt > 4 * 1440 && BR.hospital < 40) outcome = 'partial';
    if (!outcome) return;
    advanceChain('hospital', 5, { outcome }); c.outcome = outcome;
    const T = { lost:['북령 종합병원 통제 상실… 의료진·환자 대피', '병원 내부에서 이상 행동 환자가 급증하며 의료진이 병동을 포기하고 철수했다. 일부 환자와 보호자의 행방이 확인되지 않는다.', '남은 환자들은 하천 의료원으로 이송되고 있다. 하천 의료원의 혼잡이 커질 전망이다.'],
      normal:['북령 종합병원 진료 정상화 단계… 의료지원팀 성과', '의료지원팀이 투입된 뒤 응급실 혼잡이 크게 줄었다. 병원은 격리 병동을 분리 운영하며 일반 진료를 재개했다.', '다만 주변 지역 상황에 따라 다시 통제될 수 있다.'],
      partial:['북령 종합병원 응급실만 제한 운영', '병원이 병동 대부분을 폐쇄하고 응급실만 제한 운영한다. 의약품과 인력이 부족하다는 호소가 나온다.', '중증 환자는 하천 의료원으로 보내지고 있다.'] }[outcome];
    pushNews({ key:'hosp-5', channel:outcome === 'lost' ? 'radio' : 'tv', city:'BUKRYEONG', title:T[0], rel:85, topic:'chain', paras:[T[1], T[2], '병원 상황은 북령시 전체의 의료 수용 능력과 피난민 이동에 영향을 준다.'], claims:[{ t:'building', id:'HOSP', f:{ danger:outcome === 'lost' ? 90 : 45, note:T[0] } }] });
    if (outcome === 'normal') hs.infestation = 0;
  } else if (c.stage === 5 && advanceChain('hospital', 6)){
    if (c.outcome !== 'normal'){ st.cities.HACHEON.hospital = clamp(st.cities.HACHEON.hospital - 25); st.cities.HACHEON.refugees += 1500; st.cities.HACHEON.I = clamp(st.cities.HACHEON.I + .004, 0, .85);
      if (st.npcs.soo.alive && !st.npcs.soo.missing && chance(50)) st.npcs.soo.story.transfer = true; }
  }
}
function convoyChain(){
  const BR = st.cities.BUKRYEONG, c = chain('convoy');
  if (c.stage === 0 && BR.stage >= 7 && !BR.failed){ advanceChain('convoy', 1); pushNews({ key:'convoy-1', channel:'tv', city:'BUKRYEONG', title:'긴급 보급 차량, 하천에서 북령 중앙체육관으로 출발', rel:92, official:true, paras:['정부 긴급대응단이 의약품과 식수를 실은 보급 차량을 북령 중앙체육관 대피소로 보냈다. 국도 5호선을 따라 북령역 방면으로 진입할 예정이다.','도착 예정 시각은 출발 후 약 6시간이다.','도로 상황에 따라 일정이 바뀔 수 있다.'], claims:[] }); c.eta = now() + 360; }
  if (c.stage === 1 && now() > c.eta){
    const r = st.routes.R1, ok = !r.block && BR.control > 40 && st.buildings.STATION.infestation < 5;
    if (ok){ advanceChain('convoy', 9, { outcome:'arrived' }); BR.food = clamp(BR.food + 25); BR.hospital = clamp(BR.hospital + 10); record('보급 차량이 중앙체육관에 도착했다는 방송이 나온다.', 'good'); }
    else { advanceChain('convoy', 2, { outcome:'missing' }); const o = Object.values(st.buildings.STATION.objects).find(x => x.name === '방치된 보급 화물'); if (o){ Object.assign(o.loot, { medkit:2, water:6, meal:4, antibiotic:2, bandage:3 }); }
      pushNews({ key:'convoy-2', channel:'radio', city:'BUKRYEONG', title:'보급 차량 연락 두절… 마지막 무전은 북령역 근처', rel:84, paras:['중앙체육관으로 향하던 보급 차량이 예정 시각을 넘겨도 도착하지 않았다. 마지막 무전은 북령역 화물 승강장 부근이었다.','차량에는 의약품과 식수가 실려 있었다. 대응단은 추가 인력을 보낼 여력이 없다고 밝혔다.','누군가 화물을 회수해 대피소로 전달해 주기를 바라는 목소리가 나온다.'], claims:[{ t:'fact', key:'convoyLead', text:'사라진 보급 차량 — 북령역 화물 승강장' }, { t:'building', id:'STATION', f:{ note:'보급 화물 방치 추정' } }] }); }
  }
}
function groupsUpdate(){
  const BS = st.cities.BAEKSAN, HC = st.cities.HACHEON, since = (now() - st.world.startedAt) / 60;
  const g = st.groups;
  if (!g.raiders.active && since > 40 && BS.control < 80){ g.raiders.active = true; g.raiders.size = rint(5, 9); st.buildings.WAREHOUSE.occupiedBy = 'raiders'; record('백산 물류창고를 무장한 무리가 점거했다는 소문이 돈다.', 'warn'); pushNews({ key:'raiders', channel:'forum', city:'BAEKSAN', title:'백산 물류창고에 무장한 사람들… "접근하지 마세요"', rel:70, paras:['물류창고 앞에 차량으로 바리케이드가 쳐졌다. 접근하는 사람에게 물자를 요구한다는 증언이 이어진다.','일부는 물자를 주면 지나가게 해 준다고 하지만 확인되지 않았다.'], claims:[{ t:'building', id:'WAREHOUSE', f:{ occupied:'raiders', danger:70 } }] }); }
  if (!g.farmers.active && BS.stage >= 3){ g.farmers.active = true; g.farmers.size = rint(10, 20); }
  if (!g.terminal.active && (HC.stage >= 8 || HC.failed)){ g.terminal.active = true; g.terminal.size = rint(12, 30); if (HC.failed) st.buildings.HC_TERMINAL.occupiedBy = 'terminal'; }
  if (st.cities.BUKRYEONG.shelterOpen) g.shelterBR.active = true;
}
function relayChain(){
  const since = (now() - st.world.startedAt) / 1440;
  if (since > 3 && !seen('radio') && hasRadio() && !blockingState() && chance(8)) showStory('radio', {}, false);
}
function shelterChain(){
  const BR = st.cities.BUKRYEONG; const gym = st.buildings.GYM;
  if (BR.shelterOpen && (BR.failed || gym.infestation >= 4) && !chain('gym').fell && chance(BR.failed ? 6 : 3)){ chain('gym').fell = now(); BR.shelterOpen = false;
    pushNews({ key:'gym-fall', channel:'radio', city:'BUKRYEONG', title:'중앙체육관 대피소 붕괴… 대피민 흩어져', rel:80, paras:['중앙체육관 대피소의 출입 통제가 무너졌다. 대피민들은 주변 건물과 외곽으로 흩어졌다.','등록 명단과 배급 체계도 사실상 중단됐다.'], claims:[{ t:'building', id:'GYM', f:{ danger:85, shelter:false } }, { t:'city', id:'BUKRYEONG', f:{ shelter:false } }] });
    if (st.player.registered === 'BUKRYEONG') record('등록했던 중앙체육관 대피소가 무너졌다. 공식 대피 경로가 끊겼다.', 'danger'); }
}
function onArrive(bid, ctx){
  if (bid === 'HOSP' && chain('hospital').stage >= 1 && !seen('hosp_visit')) showStory('hosp_visit', { b:'HOSP' }, false);
  if (bid === 'WAREHOUSE' && st.groups.raiders.active && !seen('raider_gate')) showStory('raider_gate', {}, true);
  if (st.npcs.seoa.alive && st.npcs.seoa.loc.b === bid && st.npcs.seoa.story.fled && !seen('doctor')) showStory('doctor', { b:bid }, false);
  if (bid === 'MART' && st.events.dinner && !st.events.dinner.done && st.events.dinner.day === dayOf() && hourOf() >= 18 && hourOf() <= 21) showStory('dinner', { b:'MART' }, false);
  if (st.npcs.soo.missing && bid === 'HOSP' && st.npcs.soo.alive) ctx?.lines.push('📱 이수진은 3층 병동 복도에 있다. 그 구역의 감염자를 처리해야 구출할 수 있다.');
}

/* ---------- 야간 사건 (원본 v0.6 유지·확장) ---------- */
function startNightEvent(){
  const p = st.player, b = baseHere(); const k = p.illness > 35 || p.exposure ? 'medical' : (b && !buildingPower(b.id).any && st.world.temp < 0 && chance(30)) ? 'power' : wpick([['knock', 4],['gunfire', 2],['intruder', 3]]);
  st.events.night = { kind:k, at:p.loc.b, identity:pick(['real','real','scavenger','raider','infected']), observed:false, clock:hhmm() };
  p.fatigue = clamp(p.fatigue + 7); record('수면 중단: ' + LEGACY.NIGHT_KINDS[k].title, 'danger'); HOOK.openBlocking('night');
}
defAction('nightChoice', { name:'야간 대응', allowBlocked:true, title:a => '야간 사건 — ' + LEGACY.NIGHT_KINDS[st.events.night?.kind]?.title,
  cond:() => !st.events.night ? '야간 사건이 없다.' : null,
  custom:(a, ctx) => {
    const e = st.events.night, b = baseHere(), p = st.player; const spend = m => advanceTime(m, { activity:'idle', interruptible:false });
    const done = () => { st.events.night = null; HOOK.closeBlocking?.('night'); };
    if (a.c === 'observe'){ if (e.observed) return; spend(6); e.observed = true; e.info = e.kind === 'knock' ? (e.identity === 'real' ? '초췌한 얼굴의 생존자가 한 명 보인다.' : e.identity === 'infected' ? '문 앞의 사람은 대답 없이 문에 머리를 박고 있다.' : '인기척이 두 명 이상이다. 누군가 뒤쪽에 몸을 숨겼다.') : e.kind === 'intruder' ? (e.identity === 'infected' ? '감염자 하나가 출입문을 계속 밀고 있다.' : '누군가 잠금장치를 공구로 시험하고 있다.') : '주변의 빛과 움직임을 확인했다.'; ctx.lines.push('👁 ' + e.info); return; }
    if (a.c === 'open'){ spend(4);
      if (e.kind === 'knock' && e.identity === 'real' && st.npcs.minho.met){ takeNearby('water05'); observeCity(p.loc.city, '방문자 증언'); p.stress = clamp(p.stress - 3); ctx.lines.push('🚪 지친 생존자 가족에게 물을 나눠 줬다. 그들은 ' + CITIES[p.loc.city].name + ' 외곽 상황을 알려 주고 새벽에 떠났다.'); }
      else if (e.kind === 'knock' && e.identity === 'real'){ addMemory('minho', 'rescued', '한밤중 문을 열어 물과 쉴 곳을 내줬다', 25); const m = st.npcs.minho; m.met = m.known = true; m.loc = { city:p.loc.city, b:p.loc.b }; takeNearby('water05'); st.events.threads.push({ kind:'gratitude', at:now() + 2 * 1440 }); ctx.lines.push('🚪 문 앞의 생존자 정민호를 들였다. 물을 나눠 주자 그는 며칠 뒤 꼭 보답하겠다며 새벽에 떠났다.'); m.loc = { city:p.loc.city, b:'CONV' }; }
      else if (e.kind === 'knock' && e.identity === 'infected'){ st.events.night = null; startEncounter({ kind:'zombie', source:'room', b:p.loc.b, count:1, noticed:true }); return; }
      else if (e.kind === 'knock'){ playerDamage(12); p.stress = clamp(p.stress + 15); if (b) b.barricade = Math.max(0, b.barricade - 6); const lost = Object.keys(b?.storage || {}).filter(k => ITEMS[k].type === 'food').slice(0, 2); for (const k of lost) addTo(b.storage, k, -1); ctx.lines.push('⚠ 숨어 있던 사람들이 밀고 들어와 식량을 빼앗았다. 몸싸움 중 다쳤다.'); }
      else ctx.lines.push('문밖을 확인하고 다시 잠갔다.');
      return done(); }
    if (a.c === 'refuse'){ spend(8); if (e.kind === 'knock' && e.identity === 'real'){ if (!seen('visitorTrace') && !st.events.threads.some(t => t.kind === 'visitorTrace')) st.events.threads.push({ kind:'visitorTrace', at:now() + 2 * 1440 }); ctx.lines.push('도움을 청한 사람을 돌려보냈다. 문밖에서 잠시 울음소리가 들리다 사라졌다.'); p.stress = clamp(p.stress + 4); } else ctx.lines.push('숨을 죽이고 소리가 사라질 때까지 기다렸다.'); return done(); }
    if (a.c === 'reinforce'){ if (!b) return; spend(18); b.barricade = clamp(b.barricade + 5, 0, 40); ctx.lines.push('🛠 출입문을 보강했다. 방어력 ' + baseDefense(b)); return done(); }
    if (a.c === 'hide'){ spend(20); const safe = clamp(50 + (b ? baseDefense(b) * .4 : 0) - (st.buildings[p.loc.b]?.noise || 0) * .2, 15, 93);
      if (!chance(safe)){ if (b) b.barricade = Math.max(0, b.barricade - 8); p.stress = clamp(p.stress + 9); ctx.lines.push('⚠ 한동안 문이 공격당했다. 문틀이 손상됐다.'); if (e.kind === 'intruder' && e.identity === 'infected' && chance(35)){ st.events.night = null; startEncounter({ kind:'zombie', source:'room', b:p.loc.b, count:1, noticed:true }); return; } }
      else ctx.lines.push('불을 끄고 기다리자 움직임이 사라졌다.'); return done(); }
    if (a.c === 'shot'){ if (!hasItem('pistol') || !hasItem('ammo9')) return; addTo(p.inv, 'ammo9', -1); spend(2); const bs = st.buildings[p.loc.b]; bs.noise = clamp(bs.noise + 60); st.events.threads.push({ kind:'gunEcho', at:now() + 1440 }); p.stress = clamp(p.stress + 10); ctx.lines.push('💥 경고사격. 위협은 물러났지만 총성이 멀리 퍼졌다.'); return done(); }
    if (a.c === 'medical'){ spend(15); ctx.lines.push('몸 상태를 확인했다. 열이 있다. ' + (p.exposure ? '상처 주변이 붉게 부어 있다.' : '')); return done(); }
    if (a.c === 'power'){ spend(15); if (b?.gen.installed && b.gen.fuel > 0){ b.gen.on = true; ctx.lines.push('⚡ 발전기를 돌렸다.'); } else if (b?.stove.installed && b.stove.wood > 0){ b.stove.on = true; ctx.lines.push('🔥 난로에 불을 붙였다.'); } else ctx.lines.push('담요를 덮고 버텼다.'); return done(); }
  } });
function playerDamage(n){ st.player.hp = clamp(st.player.hp - n); st.player.pain = clamp(st.player.pain + n * .5); checkDeath(); }
function nightOptions(){
  const e = st.events.night; if (!e) return []; const b = baseHere(); const gun = hasItem('pistol') && hasItem('ammo9');
  const O = (c, label, on = true) => ({ c, label, on });
  if (e.kind === 'knock') return [O('observe','👁 문구멍으로 관찰한다 (6분)', !e.observed), O('open','🚪 문을 연다 (위험)'), O('refuse','✋ 거절하고 문을 잠근다'), O('hide','🌘 불을 끄고 조용히 기다린다'), O('reinforce','🛠 출입문을 보강한다', !!b), O('shot','🔫 경고사격 (탄약 1발·큰 소음)', gun)];
  if (e.kind === 'medical') return [O('medical','🩺 상처·체온을 확인한다 (15분)'), O('hide','😴 눈을 감고 기다린다')];
  if (e.kind === 'power') return [O('power','⚡ 예비 열원·전원을 가동한다'), O('hide','😴 담요를 덮고 버틴다')];
  return [O('observe','👁 소리의 출처를 확인한다', !e.observed), O('hide','🌘 불을 끄고 기다린다'), O('reinforce','🛠 문을 보강한다', !!b), O('shot','🔫 경고사격 (큰 소음)', gun), O('refuse','🔒 문을 잠그고 지켜본다')];
}
