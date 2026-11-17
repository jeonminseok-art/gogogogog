/* ===================== 일상 독백 · 상황별 주요 행동 목록 ===================== */
const MONO = {
  wake:{ 평일:['벌써 아침이네. 오늘은 회사에 가야겠다.','알람이 두 번째로 울렸다. 이제 진짜 일어나야 해.','{w} 아침이다. 출근 준비를 하자.','어제 뉴스가 좀 이상했는데… 일단 출근부터 할까?','커피 한 잔 마시고 나가야겠다. 오늘 할 일이 많다.','창밖 출근 차량이 벌써 많다. 서두르자.'],
         주말:['주말이다. 밀린 장을 볼까, 그냥 쉴까.','오랜만에 늦잠을 잤다. 부모님께 전화라도 드려야겠다.','주말 아침. 시간이 있을 때 필요한 물건을 사 둘까?','{w}이니 회사는 쉰다. 하천시 스타몰에나 다녀올까.'] },
  noon:['점심시간이 지나간다. 남은 하루를 어떻게 쓸까.','배가 슬슬 고프다. 뭐라도 먹어야겠다.','{w} 낮이다. 할 일을 정리해 보자.','오후 햇살이 길다. 장 볼 목록을 다시 확인하자.'],
  evening:['퇴근하고 장을 좀 봐야 할 것 같은데.','하루가 저문다. 내일 일도 생각해야지.','저녁이다. 집에 가서 쉬고 싶다.','오늘도 무사히 지나간다. 저녁은 뭘 먹지?'],
  night:['밤이 깊었다. 이제 자야 내일 버틸 수 있다.','조용한 밤이다. 휴대전화 알림만 계속 울린다.','잠들기 전에 내일 일정을 떠올려 본다.'],
  office:['사무실 공기가 평소와 같다. 일단 일부터 하자.','동료들 표정이 조금 굳어 보인다. 뉴스 때문일까.','오늘 처리할 서류가 쌓여 있다.'],
  shop:['필요한 것만 사자. 무게도 생각해야 한다.','진열대가 평소보다 조금 비어 보인다.','현금과 카드 잔액을 확인해 두자.'],
  prelude:['요즘 뉴스가 이상하긴 한데… 다들 평소처럼 지내니까.','병원 이야기가 자꾸 들린다. 별일 아니겠지.','사람들이 생수를 조금씩 더 사는 것 같다. 나도 사 둘까?','뉴스와 커뮤니티 이야기가 서로 다르다. 뭘 믿어야 할까.','구급차 소리가 어제보다 잦은 것 같다. 기분 탓일까.'],
  snow:['눈이 쌓인다. 산길은 오늘 위험하겠다.','미끄러운 길이다. 운전은 천천히 하자.'], rain:['비가 온다. 우산 챙겨야지.','빗소리가 지붕을 두드린다.'],
  promise:['오늘 김태훈 씨 보고서를 마무리해 주기로 했다. 잊지 말자.','이수진 씨 어머니 약을 받아다 주기로 했지. 약국에 들러야 한다.'],
  rich:['통장에 돈이 좀 모였다. 필요한 걸 미리 사 둘까.'], poor:['현금이 많이 줄었다. 아껴 써야 한다.'],
  post_home:['밤새 상황이 바뀌었을 수 있다. 물과 식량부터 점검하자.','밖에서 사이렌이 끊이지 않는다. 문단속부터 확인하자.','남은 전력과 식수가 얼마나 버틸까.','창문 너머가 너무 조용하다. 오히려 불안하다.'],
  post_out:['여기서 얻을 수 있는 게 있을까? 일단 주변부터 살펴보자.','소리를 줄여야 한다. 들키면 끝이다.','가장 최근에 확인한 정보가 언제였지?','해가 지기 전에 돌아갈 길을 정해 두자.'],
  post_base:['이곳이 이제 우리 집이다. 지킬 수 있을 만큼만 지키자.','장작과 연료가 얼마나 남았는지 확인해야겠다.','동료들이 지쳐 보인다. 먹을 것부터 챙기자.','출입문 상태를 한 번 더 확인하자.'],
  travel:['길이 생각보다 길다. 연료와 물을 계속 확인해야 한다.','다음 지점까지만 가 보자. 무리하지 말고.'],
  hungry:['배가 너무 고프다. 뭐라도 먹어야 한다.','속이 쓰리다. 마지막으로 먹은 게 언제지?'], thirsty:['목이 탄다. 물이 필요하다.','입술이 바싹 말랐다. 물부터.'], tired:['눈꺼풀이 무겁다. 조금이라도 쉬어야 한다.','다리가 후들거린다. 잠깐 쉬자.'], cold:['손끝이 얼어붙는다. 따뜻한 곳이 필요하다.']
};
function situationMonologue(){
  const p = st.player, part = partOfDay(), w = WEATHER[st.world.weather];
  const key = dayOf() + ':' + part + ':' + (p.travel ? 'travel' : p.loc.b) + ':' + st.world.started + ':' + (p.hunger > 75) + (p.thirst > 75) + (p.fatigue > 80) + ':' + (st.lastResult?.at ?? '');
  if (st.mono.key === key && st.mono.text) return st.mono.text;
  st.mono.key = key;
  const pre = !st.world.started, h = hashStr(key);
  let pool;
  if (p.thirst > 75) pool = MONO.thirsty; else if (p.hunger > 75) pool = MONO.hungry; else if (p.fatigue > 80) pool = MONO.tired; else if (p.cold > 60) pool = MONO.cold;
  else if (p.travel) pool = MONO.travel;
  else if (pre){
    const promise = (st.npcs.tae.favor?.state === 'accepted' && st.npcs.tae.favor.day === dayOf()) || st.npcs.soo.favor?.state === 'accepted';
    const cands = [];
    if (promise) cands.push(MONO.promise.filter((x, i) => i === 0 ? st.npcs.tae.favor?.state === 'accepted' : st.npcs.soo.favor?.state === 'accepted'));
    if (w.snow && h % 3 === 0) cands.push(MONO.snow); if ((w.rainMM || 0) > 0 && h % 3 === 0) cands.push(MONO.rain);
    if (preludePhase() >= 2 && h % 2 === 0) cands.push(MONO.prelude);
    if (p.loc.b === 'OFFICE') cands.push(MONO.office); else if (B[p.loc.b].store) cands.push(MONO.shop);
    if (p.cash + p.bank > 900000 && h % 4 === 0) cands.push(MONO.rich); if (p.cash + p.bank < 200000 && h % 2 === 0) cands.push(MONO.poor);
    cands.push(part === '아침' || part === '새벽' ? MONO.wake[isWeekend() ? '주말' : '평일'] : part === '낮' ? MONO.noon : part === '저녁' ? MONO.evening : MONO.night);
    pool = cands.find(c => c.length) || MONO.noon;
  } else pool = baseHere()?.designated ? MONO.post_base : p.loc.b === 'HOME' ? MONO.post_home : MONO.post_out;
  setMono(pickLine(pool, key).replace('{w}', WEEKDAYS[weekday()] + '요일'));
  return st.mono.text;
}

/* ---------- 메인 화면의 상황별 행동 (실행 가능 여부와 사유를 함께 반환) ---------- */
function A(label, act, args = {}, sub = '', primary = false){ const a = ACTIONS[act]; const why = a?.cond ? a.cond(args) : null; return { label, act, args, sub, disabled:why, primary }; }
function U(label, open, sub = '', primary = false){ return { label, open, sub, primary }; }
function mainChoices(){
  const p = st.player, out = [];
  if (st.ending?.final) return [U('↻ 새 게임', 'newgame', '', true), U('▤ 생존일지', 'journal')];
  if (!p.alive) return [U('↻ 새 게임', 'newgame', '', true)];
  if (p.travel) return [U('🛣 이동 화면 열기', 'travel', ROUTES[p.travel.rid].name, true), U('📡 통신·뉴스', 'comm'), U('🎒 인벤토리', 'inventory')];
  const bid = p.loc.b, d = B[bid], bs = st.buildings[bid], pre = !st.world.started;
  if (pre && bid === 'HOME'){
    const why = canWorkToday();
    out.push(A('🏢 출근한다', 'moveTo', { b:'OFFICE' }, why ? why : '회사로 이동 → 09:00~18:00 근무 → 급여', !why));
    out.push(U('🛒 장을 보러 나간다', 'map', '[건물] 탭에서 상점 선택'));
  }
  if (pre && bid === 'OFFICE'){ out.push(A('💼 근무한다', 'work', {}, (st.work.minutes[dayOf()] ? '이어서 근무 · 오늘 ' + durText(st.work.minutes[dayOf()]) + ' 누적' : '18:00까지 · 근무 중 사태가 나면 즉시 중단'), true)); out.push(U('💬 동료들과 대화', 'people', '동료마다 아는 분야가 다르다')); out.push(A('🏡 퇴근한다', 'moveTo', { b:'HOME' }, '자택으로 이동')); }
  if (d.store) out.push(U(pre ? '🛍 매장에서 구매' : '🏪 상점 (' + shopLabel(bs.shopMode) + ')', 'shop', shopReason(bid) || (cardOK(d.city) ? '카드·현금 결제' : '현금만 가능')));
  if (!pre && st.events.crisis == null){
    const b = baseHere();
    if (b?.designated) out.push(U('⌂ 거점 운영', 'base', b.name + ' · 방어 ' + baseDefense(b) + ' · 식수 ' + r1(b.water) + 'L', true));
    else if (d.base) out.push(U('🧹 거점 확보 절차', 'base', claimSteps(bid, st.ui.claimRoom || Object.keys(bs.rooms)[0]).filter(s => s[1]).length + '/8 단계'));
  }
  out.push(A('👁 현장 조사', 'survey', {}, '정보만 얻는다 · 10분'));
  out.push(U('🔎 건물 내부 탐험·수색', 'explore', Object.keys(bs.rooms).length + '개 구역 · 층별 탐색'));
  if (Object.values(bs.rooms).some(r => r.facs.length)) out.push(U('⚙ 장소 특화 시설', 'facilities', Object.values(bs.rooms).flatMap(r => r.facs).map(f => FAC[f].name).slice(0, 3).join(', ')));
  if (npcVisibleHere().length && !(pre && bid === 'OFFICE')) out.push(U('👥 이곳의 사람들', 'people', npcVisibleHere().map(n => npcName(n.id)).join(', ')));
  if (groupHere()) out.push(U('🔁 물물교환', 'barter', GROUP_DEF[groupHere()].name));
  out.push(U('🗺 지도 · 이동', 'map', '[도시] 도시 간 이동 · [건물] 시내 이동'));
  if (st.events.sleepLeft > 0) out.push(A('😴 남은 수면 이어 자기', 'sleep', { resume:true }, durText(st.events.sleepLeft)));
  else if (!(pre && bid === 'OFFICE' && !isWeekend() && minOfDay() < 1080)) out.push(A('🛏 잠자기 · 8시간', 'sleep', { hours:8 }, st.world.started ? '수면 안전도 ' + sleepSafety() + '/100' : ''));
  if (pre && bid !== 'HOME' && bid !== 'OFFICE') out.push(A('🏡 집으로 돌아간다', 'moveTo', { b:'HOME' }, ''));
  return out;
}
function quickActions(){ return [A('💧 물 마시기', 'drink'), A('🍲 식사', 'eat'), A('⏸ 휴식 2시간', 'rest', { hours:2 })]; }

/* ---------- 통신 확인 행동 (매체마다 접근 조건과 정보 성격이 다르다) ---------- */
defAction('commCheck', { name:'통신 확인', title:a => ({ web:'인터넷 뉴스·커뮤니티 확인', radio:'라디오 주파수 스캔', sat:'위성 인터넷 해외 보도 수신' }[a.ch]),
  cond:a => { const s = signals(); if (a.ch === 'web' && !s.web) return st.player.phone <= 3 ? '휴대전화 배터리가 없다.' : '현재 위치의 인터넷이 끊겼다. 국내 기사·지역 커뮤니티를 새로 받을 수 없다.'; if (a.ch === 'radio' && !s.radio) return hasRadio() ? '라디오 배터리가 없다 (AA 건전지 필요).' : '라디오가 없다.'; if (a.ch === 'sat' && !s.sat) return '위성 단말이 설치·전원 공급된 거점에서만 가능하다.'; return null; },
  time:a => ({ web:8, radio:12, sat:14 }[a.ch]),
  run:(a, ctx) => { const p = st.player, s = signals();
    if (a.ch === 'web'){ p.phone = Math.max(0, p.phone - 4); if (st.world.started) rumorPost(s.city); }
    if (a.ch === 'radio'){ if (p.radioCharge <= 0 && takeNearby('bat')) p.radioCharge = 70; p.radioCharge = Math.max(0, p.radioCharge - 6); if (st.world.started && !st.news.items.some(x => x.channel === 'radio' && x.city === s.city && now() - x.at < 360)) situationBrief(s.city); }
    if (a.ch === 'sat'){ const b = baseHere(); b.battery = Math.max(0, b.battery - 12); if (st.world.started) satDigest(); }
    const chs = a.ch === 'web' ? ['web','forum','gov'] : [a.ch];
    const items = st.news.items.filter(x => chs.includes(x.channel) && !x.read && canRead(x));
    ctx.lines.push(items.length ? '📰 새로 받은 소식 ' + items.length + '건 — [통신] 화면에서 읽으면 정보 수첩에 반영된다.' : '새로운 소식이 없다.');
    if (a.ch === 'radio') ctx.lines.push('수신 방송: ' + Object.entries(s.stations).filter(([, v]) => v).map(([k]) => ({ KBS:'KBS 재난방송', BRFM:'북령 FM 89.3', SURV:'생존자 주파수' }[k])).join(', '));
    st.ui.commFilter = a.ch === 'web' ? 'web' : a.ch; } });
defAction('readNews', { name:'기사 읽기', quiet:true, title:'기사 읽기', custom:(a, ctx) => { const r = readNewsItem(a.id); if (!r.ok && r.msg){ HOOK.toast(r.msg); return false; } st.ui.commSel = a.id; if (r.item?.claims.length) ctx.lines.push('📓 정보 수첩·지도에 반영: ' + r.item.title); } });
defAction('chargePhone', { name:'휴대전화 충전', title:'휴대전화 충전', time:30,
  cond:() => { const b = baseHere(); const pw = buildingPower(st.player.loc.b); if (st.player.phone >= 99) return '이미 충전되어 있다.'; if (!(pw.grid || pw.gen || (b && b.battery > 10))) return '전원이 없다.'; return null; },
  run:(a, ctx) => { const b = baseHere(), pw = buildingPower(st.player.loc.b); if (!pw.grid && !pw.gen && b) b.battery = Math.max(0, b.battery - 10); st.player.phone = Math.min(100, st.player.phone + 45); ctx.lines.push('🔋 휴대전화 ' + Math.round(st.player.phone) + '%'); } });
const RECIPES = { noisemaker:{ label:'소음 유인기', req:[['bat',2],['scrap',1],['cable',1]], min:20, out:'noisemaker' }, bandage:{ label:'천 붕대', req:[['cloth',2]], min:15, out:'bandage' }, torch:{ label:'임시 횃불 대용 손전등 수리', req:[['bat',2],['scrap',1]], min:25, out:'torch' } };
defAction('craft', { name:'제작', title:a => RECIPES[a.k].label + ' 제작', activity:'labor',
  cond:a => { const r = RECIPES[a.k]; return r.req.every(([i, n]) => nearby(i) >= n) ? null : '재료 부족: ' + r.req.map(([i, n]) => ITEMS[i].name + '×' + n).join(', '); },
  time:a => RECIPES[a.k].min, run:(a, ctx) => { const r = RECIPES[a.k]; for (const [i, n] of r.req) takeNearby(i, n); const d = stash(r.out, 1); ctx.lines.push('⚒ ' + ITEMS[r.out].name + ' 제작 → ' + (d || '공간 부족(바닥에 둠)')); } });
