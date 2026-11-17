/* ===================== 사건 대본 · NPC 상호작용 · 목표 · 결말 ===================== */
const LS = LEGACY.storyText;
function legacyStory(id, results){
  STORY[id] = { tag:LS[id].tag, title:LS[id].title, body:() => LS[id].body,
    options:() => LS[id].options.map((label, i) => ({ label, run:(c, ctx) => results[i](ctx) })) };
}
function minorResult(msg, loc, conf, min = 10){ return ctx => { advanceTime(min, { activity:'idle' }); intelLog('일상에서 확인한 단서 · ' + B[loc].name, msg, '직접 대화·현장', conf, loc); learnBuilding(loc, { note:msg.slice(0, 40) }, now(), '직접 확인', conf); ctx.lines.push('📓 ' + msg); }; }
legacyStory('v09clinic', [minorResult('약국 운영은 정상이며, 최근 이상 증상에 관한 문의가 늘었다는 이야기를 들었다. 진단이나 집단감염 확인은 아니다.', 'PHARM', 82), ctx => ctx.lines.push('약국 앞을 지나갔다. 평소 생활에는 큰 변화가 없다.')]);
legacyStory('v09officeRumor', [minorResult('출처가 확인되지 않은 영상이다. 동료의 말만으로 주변 지역 위험도를 확정할 수 없다는 점을 확인했다.', 'OFFICE', 64, 12), ctx => { st.player.stress = clamp(st.player.stress - 1); ctx.lines.push('조용히 업무에 집중했다.'); }]);
legacyStory('v09marketRumor', [minorResult('마트 직원은 일부 품목의 주문량이 늘었지만 정기 납품과 카드 결제는 정상이라고 말했다.', 'MART', 88), ctx => ctx.lines.push('매장은 정상 영업 중이다. 확인되지 않은 소문에 휩쓸리지 않았다.')]);
legacyStory('v09patrol', [minorResult('일부 긴급차량 출동은 확인됐지만 해당 도로는 정상 통행 중이다.', 'STATION', 90), ctx => ctx.lines.push('교차로를 지나 계속 이동했다.')]);
legacyStory('v09familyCall', [ctx => { st.player.stress = clamp(st.player.stress - 2); minorResult('부모님이 사는 백산군은 평소처럼 지낸다. 주말에 한번 내려오라고 하신다.', 'BS_PARENTS', 80)(ctx); learnNpc('parents', 'BAEKSAN', 'BS_PARENTS', now(), '전화 통화', 100); }, ctx => ctx.lines.push('가족에게 괜찮다고 답했다.')]);
legacyStory('v09delivery', [minorResult('배송기사는 주요 간선도로는 정상 운행하지만 일부 교차로에 응급차량이 늘었다고 말했다.', 'WAREHOUSE', 74, 12), ctx => ctx.lines.push('늦게 도착한 소모품을 정리했다.')]);
for (const id of ['radio','gratitude','visitorTrace','gunEcho','baseMessage','day30','doctor']) if (!LS[id]) console.warn('missing legacy story', id);
STORY.radio = { tag:LS.radio.tag, title:LS.radio.title, body:() => LS.radio.body, options:() => [
  { label:'신호를 기록한다', run:(c, ctx) => { learnFact('relayKnown', '라디오', '도운산 중계소 방향의 구조 신호'); learnBuilding('RELAY', { note:'구조 신호 발신지' }, now(), '라디오', 70); activateGoal('research'); ctx.lines.push('📓 도운산 북부초소·중계소를 신호 출처로 기록했다.'); } },
  { label:'라디오를 끈다', run:(c, ctx) => ctx.lines.push('신호의 의미를 알지 못했다.') }] };
STORY.gratitude = { tag:LS.gratitude.tag, title:LS.gratitude.title, body:() => LS.gratitude.body.replace('북쪽 산장으로 가는 안전한 길을 표시해 뒀어요.', '도운산 임도로 백산까지 가는 길을 표시해 뒀어요.'), options:() => [
  { label:'꾸러미를 확인한다', run:(c, ctx) => { stash('water05', 1); learnRoute('R13', st.routes.R13.status, now(), '정민호의 쪽지', 85, '임도 차단기 우회'); addMemory('minho', 'kept_promise', '보답을 받아들였다', 4); ctx.lines.push('식수와 임도 지도를 얻었다.'); } },
  { label:'함께 거점을 지키자고 제안한다', cond:() => !Object.values(st.bases).some(b => b.designated) ? '먼저 거점을 확보해야 한다.' : null, run:(c, ctx) => { const m = st.npcs.minho; const b = Object.values(st.bases).find(x => x.designated); m.group = 'player'; m.base = b.id; m.joinedAt = now(); m.trust = Math.max(m.trust, 35); addMemory('minho', 'joined', '거점에 합류했다', 5); ctx.lines.push('정민호가 ' + b.name + '에 합류했다. 경계와 수색을 맡는다.'); activateGoal('community'); } },
  { label:'경계하며 손대지 않는다', run:(c, ctx) => ctx.lines.push('상대를 완전히 믿지는 않았다.') }] };
STORY.visitorTrace = { tag:LS.visitorTrace.tag, title:LS.visitorTrace.title, body:() => LS.visitorTrace.body, options:() => [
  { label:'흔적을 조사한다 (30분)', run:(c, ctx) => { advanceTime(30); learnFact('visitorFollowup', '현장 흔적', '다른 생존자들이 남긴 지도 표시'); observeCity(st.player.loc.city, '흔적 추적'); ctx.lines.push('발자국 끝에서 다른 생존자가 남긴 지도 표시를 발견했다.'); } },
  { label:'외부에 관심을 두지 않는다', run:(c, ctx) => ctx.lines.push('위험한 흔적에 개입하지 않았다.') }] };
STORY.gunEcho = { tag:LS.gunEcho.tag, title:LS.gunEcho.title, body:() => LS.gunEcho.body, options:() => [
  { label:'출입문을 점검한다', run:(c, ctx) => { const b = baseHere(); if (b) b.barricade = clamp(b.barricade + 4, 0, 40); advanceTime(20); ctx.lines.push('출입문 상태를 확인하고 보강했다.'); } },
  { label:'조용히 소리가 잦아들기를 기다린다', run:(c, ctx) => { advanceTime(60); const bs = st.buildings[st.player.loc.b]; bs.noise = Math.max(0, bs.noise - 20); ctx.lines.push('불을 끄고 숨죽여 지냈다.'); } }] };
STORY.baseMessage = { tag:LS.baseMessage.tag, title:LS.baseMessage.title, body:() => LS.baseMessage.body, options:() => [
  { label:'기록을 조사한다 (20분)', run:(c, ctx) => { advanceTime(20); const rid = ['R13','R10','R5'].find(r => !routeKnown(r)); if (rid){ learnRoute(rid, st.routes[rid].status, now(), '이전 거주자의 기록', 70, '오래된 보급 경로'); ctx.lines.push('오래된 보급 경로를 기록했다: ' + ROUTES[rid].name); } else ctx.lines.push('이미 아는 경로들뿐이다.'); } },
  { label:'흔적을 숨긴다', run:(c, ctx) => { advanceTime(25); const bs = st.buildings[st.player.loc.b]; bs.noise = Math.max(0, bs.noise - 12); ctx.lines.push('거점의 흔적을 정리했다.'); } }] };
STORY.day30 = { tag:LS.day30.tag, title:LS.day30.title, body:() => LS.day30.body, options:() => [
  { label:'30일 생존을 기록하고 계속한다', run:(c, ctx) => { record('DAY 30 생존 기록.', 'good'); ctx.lines.push('한 달을 버텼다. 아직 끝나지 않았다. 목표 화면에서 다음 길을 정하자.'); } }] };
STORY.doctor = { tag:'ENCOUNTER / 응급구조사', title:'병원을 빠져나온 응급구조사', body:() => '병원 작업복을 입은 여성이 지친 얼굴로 앉아 있다. "윤서아, 응급구조사예요. 병원은… 끝났어요. 환자 몇 명이라도 데리고 나오려 했는데."\n\n가방은 비어 있고 입술이 말라 있다.',
  options:() => [
    { label:'식량과 물을 나눈다', cond:() => foodTotal() < 1 || waterTotal() < .5 ? '나눌 식량·물이 부족하다.' : null, run:(c, ctx) => { const f = FOOD_IDS.find(x => nearby(x)); takeNearby(f); takeNearby('water05') || null; const n = st.npcs.seoa; n.met = n.known = true; addMemory('seoa', 'gave_item', '굶주릴 때 식량을 나눠 줬다', 18); ctx.lines.push('윤서아: "고마워요. 이 은혜는 치료로 갚을게요." (신뢰 상승, 합류 가능)'); } },
    { label:'병원 상황을 묻는다', run:(c, ctx) => { const n = st.npcs.seoa; n.met = n.known = true; learnBuilding('HOSP', { danger:90, infestation:st.buildings.HOSP.infestation, note:'윤서아 증언' }, now(), '윤서아 증언', 95); ctx.lines.push('"3층 병동 복도에 사람들이 갇혀 있어요. B1 직원 통로가 그나마 안전해요."'); learnFact('hospStaffRoute', '윤서아', '병원 B1 직원 통로'); } },
    { label:'갈 길을 간다', run:(c, ctx) => { st.npcs.seoa.met = true; ctx.lines.push('그녀는 동쪽으로 걸어갔다.'); } }] };
STORY.friend_msg = { tag:'DAILY LIFE / 약속', title:'친구의 저녁 약속 메시지', body:() => '"오늘 저녁 7시 중심가 마트 푸드코트 어때? 오랜만에 밥 먹자."\n\n대학 동창의 메시지다. 요즘 뉴스 이야기도 하고 싶다고 한다.',
  options:() => [{ label:'좋아, 7시에 보자', run:(c, ctx) => { st.events.dinner = { day:dayOf(), done:false }; ctx.lines.push('약속: 오늘 19~21시 북령 대형마트 푸드코트.'); } }, { label:'오늘은 피곤해서 다음에', run:(c, ctx) => ctx.lines.push('다음에 보자고 답장했다.') }] };
STORY.dinner = { tag:'DAILY LIFE / 저녁', title:'푸드코트에서 친구와 저녁', body:() => '친구가 손을 흔든다. 떡볶이와 국밥을 시켰다. 친구는 병원 관련 영상을 봤다며 걱정하다가도 금세 회사 이야기로 화제를 돌린다.',
  options:() => [{ label:'밥을 먹으며 이야기를 나눈다 (1시간 · 25,000원)', cond:() => st.player.cash < 25000 && st.player.bank < 25000 ? '돈이 부족하다.' : null, run:(c, ctx) => { advanceTime(60); if (st.player.bank >= 25000) st.player.bank -= 25000; else st.player.cash -= 25000; st.player.hunger = clamp(st.player.hunger - 45); st.player.stress = clamp(st.player.stress - 10); st.events.dinner.done = true; intelLog('친구의 이야기', '친구는 하천시 물류센터 야간 근무자들이 바빠졌다고 했다. 별일 아니길 바란다며 웃었다.', '지인', 60, 'HC_LOGI'); ctx.lines.push('오랜만에 웃었다. 스트레스가 줄었다.'); } },
    { label:'급한 일이 생겼다며 먼저 일어난다', run:(c, ctx) => { st.events.dinner.done = true; ctx.lines.push('친구는 아쉬워했다.'); } }] };
STORY.favor_yun = { tag:'OFFICE / 동료의 부탁', title:'박지연: "점심시간에 재고 정리 좀 도와주실래요?"', body:() => '박지연이 서류철을 안고 다가온다.\n"총무팀에 비상물품 재고를 다시 세라는 공문이 왔는데 혼자 하기엔 양이 많아서요. 점심시간 45분이면 될 것 같은데…"',
  options:() => [{ label:'도와준다 (45분, 점심을 거른다)', run:(c, ctx) => { advanceTime(45); st.player.hunger = clamp(st.player.hunger + 6); addMemory('yun', 'helped_inventory', '점심을 거르고 비상물품 재고 정리를 도왔다'); learnFact('officeStock', '박지연', '사무동 탕비실 비상비축함 위치와 수량'); ctx.lines.push('탕비실 비상비축함 위치와 수량을 함께 확인했다. 박지연이 고마워한다. (신뢰 상승)'); } },
    { label:'오늘은 어렵다고 말한다', run:(c, ctx) => ctx.lines.push('"아니에요, 괜찮아요. 혼자 해볼게요."') }] };
STORY.favor_tae = { tag:'OFFICE / 동료의 부탁', title:'김태훈: "오늘 딸 학예회라… 보고서 좀 부탁해도 될까?"', body:() => '김태훈이 머쓱하게 웃는다.\n"하은이 학예회가 오늘 5시거든. 시설 점검 보고서를 오늘까지 내야 하는데, 퇴근 후에 한 시간만 대신 마무리해 줄 수 있을까?"',
  options:() => [{ label:'약속한다 (오늘 퇴근 후 60분 무급 연장)', run:(c, ctx) => { st.npcs.tae.favor = { state:'accepted', day:dayOf() }; ctx.lines.push('📝 약속: 오늘 근무를 18시까지 마치면 60분 더 남아 보고서를 마무리한다. 근무를 끝내지 않으면 약속을 어기게 된다.'); } },
    { label:'내일 아침에 같이 하자고 한다', run:(c, ctx) => { addMemory('tae', 'kind_reply', '대안을 제안해 줬다', 1); ctx.lines.push('"그래, 그럼 내일 일찍 나올게."'); } },
    { label:'오늘은 나도 어렵다고 거절한다', run:(c, ctx) => { addMemory('tae', 'declined_shift', '부탁을 거절했다'); ctx.lines.push('"아, 그렇지… 미안." 김태훈은 결국 학예회에 늦었다.'); } }] };
STORY.favor_soo = { tag:'OFFICE / 동료의 부탁', title:'이수진: "어머니 약을 대신 받아 주실 수 있을까요?"', body:() => '이수진이 조심스럽게 말을 꺼낸다.\n"어머니가 종합병원에 입원 중이신데, 오늘 야근이라 약국에서 처방약을 못 찾을 것 같아요. 북령 약국에서 대신 받아서 내일 아침에 주실 수 있을까요? 약값은 제가 드릴게요."',
  options:() => [{ label:'받아다 주겠다고 약속한다', run:(c, ctx) => { st.npcs.soo.favor = { state:'accepted', day:dayOf(), deadline:absAt(dayOf() + 1, 12, 0) }; const ph = st.buildings.PHARM; ph.stock.prescription = 1; ph.baseStock.prescription = 0; ctx.lines.push('📝 약속: 북령 약국에서 [처방약 봉투]를 사서 내일 12시까지 이수진에게 전달 (회사 또는 105동).'); } },
    { label:'미안하지만 어렵다고 한다', run:(c, ctx) => ctx.lines.push('"아니에요, 제가 어떻게든 해볼게요."') }] };
STORY.hosp_soo = { tag:'OFFICE / 연속 사건', title:'이수진: "어머니 병원 연락이 계속 늦어요"', body:() => '이수진이 휴대전화를 내려다본다.\n"병원 간호사실에 전화했는데 한참 뒤에야 받더라고요. 응급실이 너무 바쁘대요. 뉴스에 나온 그 환자들 때문일까요?"',
  options:() => [{ label:'기사를 같이 찾아본다 (10분)', run:(c, ctx) => { advanceTime(10); advanceChain('hospital', 2, { via:'soo' }); intelLog('이수진의 걱정', '북령 종합병원 간호사실 연락이 지연된다. 응급실 혼잡 때문이라고 한다.', '동료', 70, 'HOSP'); ctx.lines.push('📓 병원 상황이 정보 수첩에 기록됐다.'); } },
    { label:'"별일 없을 거예요"라고 위로한다', run:(c, ctx) => { advanceChain('hospital', 2, { via:'soo' }); st.player.stress = clamp(st.player.stress + 1); ctx.lines.push('이수진은 고개를 끄덕였지만 표정이 어둡다.'); } }] };
STORY.hosp_visit = { tag:'연속 사건 / 북령 종합병원', title:'직접 확인한 병원 안', body:() => {
    const pre = !st.world.started; const c = chain('hospital');
    return pre ? '응급실 대기석이 꽉 차 있다. 기사에서 본 대로 3층으로 가는 엘리베이터 앞에 "보호자 출입 제한" 안내문이 붙어 있다.' + (c.stage >= 3 ? '\n\n경비원이 출입증을 하나하나 확인한다. 관찰실에서 고함이 한 번 들렸다.' : '') : '병원 로비는 엉망이다. 접수대 모니터가 깨져 있고, 바닥에 들것이 버려져 있다. 기사와 무전으로 들은 이야기가 사실이었다.'; },
  options:() => [{ label:'안내데스크에 상황을 묻는다 (10분)', run:(c, ctx) => { advanceTime(10); advanceChain('hospital', 4, { via:'visit' }); observeBuilding('HOSP', '직접 방문', true); intelLog('북령 종합병원 현장', st.world.started ? '로비 통제가 무너졌다. 병동 쪽에서 소음이 들린다.' : '응급실 혼잡, 3층 병동 보호자 출입 제한. 관찰실 환자들이 공격적이었다는 직원 귀띔.', '직접 확인', 100, 'HOSP'); ctx.lines.push('📓 기사 내용과 현장 상황을 대조해 기록했다.'); } },
    { label:'조용히 돌아선다', run:(c, ctx) => { advanceChain('hospital', 4, { via:'visit' }); ctx.lines.push('병원 분위기만 확인하고 돌아섰다.'); } }] };
STORY.raider_gate = { tag:'생존자 집단', title:'창고 앞 바리케이드', body:() => '물류창고 정문 앞에 차량들이 겹겹이 세워져 있다. 위에서 누군가 외친다.\n"멈춰! 여긴 우리 구역이다. 물자를 놓고 가든지, 돌아가."',
  options:() => [{ label:'물러난다', run:(c, ctx) => ctx.lines.push('정문에서 물러났다. 이 건물은 무단으로 확보할 수 없다.') },
    { label:'거래를 제안한다', run:(c, ctx) => { st.groups.raiders.met = true; ctx.lines.push('"물이나 연료를 가져오면 생각해 보지." (협상으로 일부 구역 사용 가능)'); } },
    { label:'정면으로 들어간다 (전투)', run:(c, ctx) => { startEncounter({ kind:'raider', source:'move', b:'WAREHOUSE', noticed:true }); } }] };

/* ---------- NPC 대면 상호작용 ---------- */
const TALK_TOPICS = { yun:[['routine','근무·회사 소식'],['supplies','회사 물품·생활비']], tae:[['roads','출퇴근길·교통'],['building','사무동·안전시설']], soo:[['health','병원·보건 이야기'],['family','가족·주변 안부']] };
function talkStage(){ const p = preludePhase(); return st.world.started ? 4 : p <= 1 ? 0 : p <= 2 ? 1 : p <= 4 ? 2 : 3; }
defAction('talk', { name:'대화', title:a => npcName(a.id) + '와(과) 대화', time:8,
  cond:a => { const n = st.npcs[a.id]; if (!n?.alive || n.travel || n.loc.b !== st.player.loc.b) return '그 사람은 여기 없다.'; const s = talkStage(); if (a.topic && n.talks[a.topic + ':' + s] !== undefined) return '이 단계의 이야기는 이미 들었다. 상황이 바뀌면 새로운 이야기가 나온다.'; return null; },
  run:(a, ctx) => {
    const n = st.npcs[a.id], s = talkStage(); let quote, summary, place, conf;
    if (a.topic && LEGACY.V10_DIALOGUE[a.id + ':' + a.topic]){ [quote, summary, place, conf] = LEGACY.V10_DIALOGUE[a.id + ':' + a.topic][s]; n.talks[a.topic + ':' + s] = now(); }
    else { quote = npcPhoneLine(n); summary = n.status; place = n.loc.b; conf = 90; n.talks['status:' + dayOf()] = now(); }
    if (!Object.keys(n.talks).some(k => k.endsWith(':' + s) && k !== a.topic + ':' + s)) n.trust = clamp(n.trust + 1, -50, 100);
    intelLog(npcName(a.id) + ' · ' + (TALK_TOPICS[a.id]?.find(t => t[0] === a.topic)?.[1] || '근황'), npcName(a.id) + ': “' + quote + '”\n\n확인한 내용: ' + summary, '동료 · ' + npcName(a.id), conf, place);
    if (B[place]) learnBuilding(place, { note:summary }, now(), npcName(a.id) + '의 이야기', conf);
    if (a.topic === 'roads' && s >= 2 && conf > 70 && !knows('route:R5') && hasMem('tae', 'covered_shift')) learnRoute('R5', st.routes.R5.status, now(), '김태훈', 85, '산업단지 뒷길');
    ctx.lines.push('💬 ' + npcName(a.id) + ': “' + quote + '”'); ctx.lines.push('📓 ' + summary + (conf < 80 ? ' (재확인 필요)' : ''));
  } });
defAction('giveNpc', { name:'물품 건네기', title:a => npcName(a.id) + '에게 ' + ITEMS[a.item].name + ' 건네기', time:3,
  cond:a => { const n = st.npcs[a.id]; if (!n?.alive || n.loc.b !== st.player.loc.b || n.travel) return '그 사람은 여기 없다.'; if (!nearby(a.item)) return '그 물품이 없다.'; return null; },
  run:(a, ctx) => { const n = st.npcs[a.id], it = ITEMS[a.item]; takeNearby(a.item); addTo(n.inv, a.item, 1);
    if (a.item === 'prescription' && a.id === 'soo' && n.favor?.state === 'accepted'){ n.favor.state = 'done'; addMemory('soo', 'delivered_medicine', '어머니 처방약을 약속대로 받아다 줬다'); ctx.lines.push('이수진: "정말 고마워요. 이 은혜 꼭 갚을게요." (신뢰 크게 상승)'); st.player.cash += 8000; ctx.lines.push('약값 8,000원을 돌려받았다.'); return; }
    const need = st.world.started && (['food','water'].includes(it.type) || (it.type === 'med' && n.injured));
    const given = n.memories.filter(m => m.key === 'gave_item' && m.day === dayOf()).length;
    if (need && given < 2){ addMemory(a.id, 'gave_item', it.name + '을(를) 나눠 받았다'); if (it.type === 'med' && n.injured){ n.injured = false; n.health = clamp(n.health + 25); ctx.lines.push(npcName(a.id) + '의 상처를 치료했다.'); } ctx.lines.push(npcName(a.id) + ': "고마워요."'); }
    else ctx.lines.push(npcName(a.id) + '이(가) 물건을 받았다. ' + (st.world.started ? '' : '"이걸 왜 저한테…?"'));
  } });
function inviteReason(id){
  const n = st.npcs[id]; if (!st.world.started) return '사태 이전에는 함께 지낼 이유가 없다.';
  if (!n?.alive || n.loc.b !== st.player.loc.b || n.travel) return '그 사람은 여기 없다.'; if (n.group === 'player') return '이미 동료다.';
  const bases = Object.values(st.bases).filter(b => b.designated); if (!bases.length) return '함께 지낼 거점이 없다. 먼저 거점을 확보하라.';
  const block = npcGoalBlocksJoin(n); if (block) return npcName(id) + ': "' + block + '"';
  if (n.trust < joinThreshold(id)) return npcName(id) + ': "아직은 당신을 믿고 따라가기 어려워요." (신뢰 ' + Math.round(n.trust) + ' / 필요 ' + joinThreshold(id) + ')';
  return null;
}
defAction('invite', { name:'거점 합류 제안', title:a => npcName(a.id) + ' 합류 제안', time:10, cond:a => inviteReason(a.id),
  run:(a, ctx) => { const n = st.npcs[a.id]; const b = baseHere()?.designated ? baseHere() : Object.values(st.bases).find(x => x.designated);
    n.group = 'player'; n.base = b.id; n.joinedAt = now(); n.missing = false; addMemory(a.id, 'joined', b.name + ' 거점에 합류했다', 3);
    if (a.id === 'tae' && n.story.withFamily){ n.story.familySafe = true; ctx.lines.push('김태훈의 가족도 함께 온다. 식량 소비가 늘어난다.'); }
    ctx.lines.push('🤝 ' + npcName(a.id) + '이(가) ' + b.name + '에 합류했다. 역할: ' + NPC_DEF[a.id].skillLabel); ctx.lines.push('동료는 매일 거점 보관함의 식량 1개·물 1.5L를 소비한다.');
    activateGoal('coworkers'); activateGoal('community'); } });
defAction('party', { name:'동행 설정', quiet:true, title:a => npcName(a.id) + ' 동행', time:1,
  cond:a => { const n = st.npcs[a.id]; if (n?.group !== 'player') return '동료만 동행할 수 있다.'; if (n.loc.b !== st.player.loc.b) return '같은 장소에 있어야 한다.'; if (!st.player.party.includes(a.id) && st.player.party.length >= 1) return '한 번에 한 명만 동행할 수 있다.'; return null; },
  run:(a, ctx) => { const p = st.player; if (p.party.includes(a.id)){ p.party = p.party.filter(x => x !== a.id); ctx.lines.push(npcName(a.id) + '은(는) 거점에 남는다.'); } else { p.party.push(a.id); ctx.lines.push(npcName(a.id) + '이(가) 동행한다. (전투 지원, 소지 한도 +8kg)'); } } });
defAction('askHelp', { name:'도움 요청', title:a => npcName(a.id) + '에게 도움 요청', time:30,
  cond:a => { const n = st.npcs[a.id]; if (!n?.alive || n.loc.b !== st.player.loc.b || n.travel) return '그 사람은 여기 없다.'; if (n.lastHelp === dayOf()) return '오늘은 이미 도움을 받았다.'; if (n.trust < 15 && n.group !== 'player') return '아직 부탁할 사이가 아니다.'; return null; },
  run:(a, ctx) => { const n = st.npcs[a.id], p = st.player, sk = NPC_DEF[a.id].skill; n.lastHelp = dayOf();
    if (sk === 'medical'){ p.hp = clamp(p.hp + 12); p.bleeding = 0; p.pain = clamp(p.pain - 25); if (p.exposure) p.exposure.risk *= .75; ctx.lines.push('🩺 ' + npcName(a.id) + '이(가) 상처를 치료했다.'); }
    else if (sk === 'mechanic'){ const c = carHere(); const b = baseHere(); if (c){ c.condition = clamp(c.condition + 25); c.broken = false; ctx.lines.push('🔧 김태훈이 차량을 손봤다 (상태 ' + Math.round(c.condition) + '%).'); } if (b){ b.barricade = clamp(b.barricade + 6, 0, 40); ctx.lines.push('🛠 출입문 경첩을 보강했다.'); } }
    else if (sk === 'logistics'){ const b = baseHere(); if (b){ b.cleanliness = clamp(b.cleanliness + 10); ctx.lines.push('📋 박지연이 보관함을 정리했다. 저장 효율이 올라간다 (동료로 있으면 저장 한도 +20%).'); } else ctx.lines.push('박지연이 근처 상황을 정리해 알려 준다.'); observeCity(st.player.loc.city, '박지연의 정리'); }
    else if (sk === 'farming'){ const g = ['crop','preserved','rice'].find(x => true); stash('preserved', 1); stash('rice', 1); ctx.lines.push('부모님이 저장 식품과 쌀을 챙겨 주셨다.'); }
    else { const rid = ['R13','R10','R5'].find(r => !routeKnown(r)); if (rid){ learnRoute(rid, st.routes[rid].status, now(), npcName(a.id), 80, '떠돌며 알게 된 길'); ctx.lines.push('🧭 정민호가 ' + ROUTES[rid].name + '을(를) 알려줬다.'); } else ctx.lines.push('주변을 함께 살폈다.'); }
  } });
defAction('rescue', { name:'구출', title:'이수진 구출',
  cond:() => { const n = st.npcs.soo, r = curRoom(); if (!n.alive || !n.missing) return '구출할 사람이 없다.'; if (!r || r.id !== n.story.room) return '이수진이 갇힌 3층 병동 복도에 있어야 한다.'; if (r.infected) return '복도의 감염자부터 처리해야 한다.'; return null; },
  time:20, run:(a, ctx) => { const n = st.npcs.soo; n.missing = false; n.loc = { city:'BUKRYEONG', b:'HOSP' }; addMemory('soo', 'rescued', '병원에 갇혔을 때 구하러 와 줬다'); n.injured = true; ctx.lines.push('🫂 이수진을 구출했다. "어머니는… 지키지 못했어요. 그래도 와 줘서 고마워요."'); setGoal('missing_soo', 'done'); learnNpc('soo', 'BUKRYEONG', 'HOSP', now(), '직접 구출', 100); } });

/* ---------- 물물교환 ---------- */
function barterValue(id){ return LEGACY.BARTER_VALUES[id] || Math.max(2, Math.round((ITEMS[id].price || 5000) / 1200)); }
defAction('barter', { name:'물물교환', title:a => ITEMS[a.item].name + ' 물물교환', time:15,
  cond:a => { const gid = groupHere(); if (!gid) return '거래할 생존자 집단이 없다.'; if (GROUP_DEF[gid].attitude === 'hostile' && !st.groups[gid].deal) return '적대적인 집단이다. 먼저 협상해야 한다.'; const cost = barterValue(a.item) + 2; if (tradeWealth() < cost) return '교환할 물자의 가치가 부족하다 (필요 ' + cost + ').'; return null; },
  run:(a, ctx) => { const cost = barterValue(a.item) + 2; let due = cost; const spent = [];
    for (const id of ['cloth','bat','scrap','bar','water05','rice','can','wood','cable','bandage','disinf','pain','water','gas']){ while (due > 0 && (st.player.inv[id] || 0) > 0 && id !== a.item){ addTo(st.player.inv, id, -1); spent.push(ITEMS[id].name); due -= barterValue(id); } }
    const d = stash(a.item, 1); ctx.lines.push('🔁 ' + spent.join(', ') + ' → ' + ITEMS[a.item].name + ' (' + (d || '공간 부족') + ')'); st.groups[groupHere()].trust += 2; } });
function groupHere(){ const bid = st.player.loc.b; return Object.keys(GROUP_DEF).find(g => st.groups[g].active && GROUP_DEF[g].building === bid) || null; }
function tradeWealth(){ return sum(Object.entries(st.player.inv), ([k, q]) => LEGACY.BARTER_VALUES[k] ? LEGACY.BARTER_VALUES[k] * q : 0); }

/* ---------- 목표 ---------- */
const GOAL_DEF = {
  prep:{ title:'정전·단수에 대비한다', desc:'자택에 식수 20L 이상(또는 정수기)과 독립 전원(축전지·발전기·태양광)을 갖춘다.' },
  survive:{ title:'살아남는다', desc:'사태가 시작됐다. 하루하루 살아남는다.' },
  family:{ title:'백산군의 부모님 안부 확인', desc:'백산군 부모님 댁(또는 대피소)에 직접 가서 만난다.' },
  coworkers:{ title:'직장 동료들의 생사 확인·구조', desc:'박지연·김태훈·이수진의 위치를 확인하고, 가능하면 거점에 합류시키거나 안전한 곳에 있음을 확인한다.' },
  missing_soo:{ title:'실종된 이수진 수색', desc:'북령 종합병원 3층 병동 복도에 갇혔다는 문자. 감염자를 처리하고 구출한다.' },
  shelter:{ title:'정부 지정 대피시설에 합류', desc:'운영 중인 보호시설에 등록해 배급과 통행증을 받는다.' },
  safezone:{ title:'군 관리 안전구역으로 이동', desc:'원주 통제선 안전구역에 도착해 검사를 통과한다.' },
  escape:{ title:'광역권 밖으로 탈출', desc:'동해안 대피권역의 해안 대피거점에 도착해 이송 명단에 오른다.' },
  self:{ title:'자급자족 거점 구축', desc:'확보한 거점에 식수(정수·우물), 열원, 전원, 식량 생산을 갖추고 7일 이상 유지한다.' },
  community:{ title:'생존자 공동체 건설', desc:'동료 3명 이상이 한 거점에 모이고, 방어력 50 이상·비축 식량 20개 이상을 유지한다.' },
  research:{ title:'N-17 감염 단서 조사', desc:'병원 기록·연구단지 자료·중계소 통신기록 등 단서 4개를 모아 안전구역이나 북부초소 무전으로 전달한다.' },
  infra:{ title:'지역 기반시설 복구 지원', desc:'북령댐 수문 점검과 소수력 발전기 복구로 하류 도시의 물·전력을 지탱한다.' }
};
function initGoals(){ st.goals = {}; for (const k of Object.keys(GOAL_DEF)) st.goals[k] = { state:'hidden', progress:0, at:null }; st.goals.prep.state = 'active'; st.goals.prep.at = 0; }
function activateGoal(k){ const g = st.goals[k]; if (g && g.state === 'hidden'){ g.state = 'active'; g.at = now(); record('🎯 새 목표: ' + GOAL_DEF[k].title, 'goal'); } }
function setGoal(k, s){ const g = st.goals[k]; if (g && g.state !== s){ g.state = s; g.at = now(); record((s === 'done' ? '✅ 목표 달성: ' : s === 'failed' ? '✖ 목표 실패: ' : '🎯 ') + GOAL_DEF[k].title, 'goal'); } }
function updateGoals(){
  if (!st.goals?.prep) return; const G = st.goals, H = st.bases.HOME;
  if (G.prep.state === 'active' && (H.water + nearbyAt('HOME', 'water') * 2 >= 20 || H.purifier) && (H.batteryCap > 0 || H.gen.installed || H.solarW > 0)) setGoal('prep', 'done');
  if (!st.world.started) return;
  activateGoal('survive'); G.survive.progress = Math.floor((now() - st.world.startedAt) / 1440);
  activateGoal('coworkers');
  const cw = ['yun','tae','soo'].map(id => st.npcs[id]);
  G.coworkers.progress = cw.filter(n => n.alive && (n.group === 'player' || ['GYM','BS_OFFICE','WONJU','HC_APT','TAE_HOME'].includes(n.loc.b) && st.intel.npcs[n.id] && now() - st.intel.npcs[n.id].at < 2880)).length;
  if (G.coworkers.progress >= 3) setGoal('coworkers', 'done'); if (cw.every(n => !n.alive)) setGoal('coworkers', 'failed');
  if (G.missing_soo.state === 'active' && !st.npcs.soo.alive) setGoal('missing_soo', 'failed');
  if (st.cities.WONJU.safeOpen && knows('safe:WONJU')) activateGoal('safezone'); if (st.cities.COAST.safeOpen && knows('safe:COAST')) activateGoal('escape');
  if (Object.keys(st.intel.facts).some(k => k.startsWith('shelter:'))) activateGoal('shelter');
  if (st.player.registered && G.shelter.state === 'active') setGoal('shelter', 'done');
  if (knows('hospRecords') || knows('relayData') || knows('labData')) activateGoal('research');
  if (G.family.state === 'active' && st.npcs.parents.alive && st.player.loc.b === st.npcs.parents.loc.b) setGoal('family', 'done');
  if (G.family.state === 'active' && !st.npcs.parents.alive) setGoal('family', 'failed');
  if (G.infra.state === 'active' && (G.infra.progress || 0) >= 2 && st.buildings.DAM.fac.damHydro?.repaired) setGoal('infra', 'done');
  // 자급자족: 조건을 갖춘 상태로 7일 유지
  const best = Object.values(st.bases).filter(b => b.designated).map(b => ({ b, ok:selfSufficient(b) })).find(x => x.ok);
  if (best){ activateGoal('self'); G.self.since = G.self.since ?? now(); G.self.progress = Math.floor((now() - G.self.since) / 1440); if (G.self.progress >= 7) setGoal('self', 'done'); } else if (G.self.state === 'active') G.self.since = null;
  const comm = Object.values(st.bases).filter(b => b.designated).find(b => companionsAt(b.id).length >= 3 && baseDefense(b) >= 50 && sum(FOOD_IDS, f => b.storage[f] || 0) >= 20);
  if (companions().length) activateGoal('community'); G.community.progress = Math.max(0, ...Object.values(st.bases).filter(b => b.designated).map(b => companionsAt(b.id).length));
  if (comm && G.community.state === 'active'){ G.community.since = G.community.since ?? now(); if (now() - G.community.since > 3 * 1440) setGoal('community', 'done'); } else if (!comm) G.community.since = null;
}
function nearbyAt(bid, id){ return st.bases[bid]?.storage[id] || 0; }
function selfSufficient(b){ const bs = st.buildings[b.id], d = B[b.id];
  const water = b.purifier || d.water === 'well' || (b.rain && b.rawCap > 0) || bs.fac.damWater; const heat = b.stove.installed || b.gen.installed || b.centralHeat && st.cities[d.city].gas > 40;
  const power = b.batteryCap > 0 || b.gen.installed || b.solarW > 0 || bs.fac.damHydro?.repaired; const food = Object.values(bs.fac).some(f => f.planted || f.planted === false && f.plantedAt) || companionsAt(b.id).some(n => n.id === 'parents');
  return !!(water && heat && power && food); }

/* ---------- 결말 ---------- */
const ENDINGS = {
  safezone:{ title:'안전구역 합류', text:'원주 통제선의 검문을 통과했다. 군 천막 안의 간이침대에 눕자 처음으로 깊이 잠들었다. 북령 광역권의 불빛은 이제 여기서 보이지 않는다.' },
  gov_evac:{ title:'정부 대피 행렬', text:'대피 버스가 통제선을 넘었다. 창밖으로 멀어지는 도시를 보며, 남겨진 사람들의 얼굴을 떠올렸다.' },
  escape:{ title:'타 지역 탈출', text:'해안 대피거점에서 이송 명단에 이름이 올랐다. 새벽 배가 출항한다. 고개 너머의 겨울은 이제 뒤에 있다.' },
  self:{ title:'독립 거점 생존', text:'물은 필터를 거쳐 흐르고, 난로는 꺼지지 않는다. 정부도 구조대도 오지 않았지만, 이곳은 스스로 버티는 집이 되었다.' },
  community:{ title:'공동체 생존', text:'거점에는 이제 혼자가 아닌 목소리들이 있다. 교대로 경계를 서고, 식량을 나누고, 다음 봄을 이야기한다.' },
  isolation:{ title:'장기 고립', text:'아무도 오지 않았다. 아무 곳에도 가지 않았다. 살아 있다는 것 외에는 아무것도 확실하지 않은 날들이 이어진다.' },
  rescue_fail:{ title:'구조 실패', text:'등록 명단도, 통행증도 의미를 잃었다. 마지막 대피 차량은 오지 않았고, 통제선은 닫혔다.' },
  research:{ title:'단서를 전한 사람', text:'모아 온 기록이 군 연구팀에 전달됐다. 당신이 북령에서 본 것들이 언젠가 누군가를 살릴지도 모른다.' },
  death:{ title:'플레이어 사망', text:'더 이상 움직일 수 없다. 이번에는 다른 선택이 다른 이야기를 만들 것이다.' }
};
function setEnding(id, extra = {}){
  if (st.ending?.final) return;
  if (st.endingsSeen.includes(id) && id !== 'death') return;
  st.ending = Object.assign({ id, at:now(), title:ENDINGS[id].title, text:ENDINGS[id].text, final:id === 'death' }, extra);
  st.endingsSeen.push(id); record('🏁 결말 조건 도달: ' + ENDINGS[id].title, 'goal'); HOOK.openBlocking('ending');
}
defAction('endingChoice', { name:'결말 선택', allowBlocked:true, quiet:true, time:0, cond:() => !st.ending ? '결말이 없다.' : null,
  run:(a, ctx) => { if (a.c === 'final'){ st.ending.final = true; record('이 기록으로 이야기를 마쳤다: ' + st.ending.title, 'goal'); } else { st.ending = null; record('여기서 멈추지 않기로 했다. 생존을 계속한다.', 'story'); } HOOK.closeBlocking?.('ending'); } });
function checkEndingTriggers(){
  if (!st.world.started || st.ending || !st.player.alive) return;
  const since = (now() - st.world.startedAt) / 1440, G = st.goals;
  if (G.self.state === 'done' && since >= 21 && !st.endingsSeen.includes('self')) setEnding('self');
  else if (G.community.state === 'done' && since >= 21 && !st.endingsSeen.includes('community')) setEnding('community');
  else if (since >= 40 && !companions().length && !Object.values(st.bases).some(b => b.designated) && !st.endingsSeen.includes('isolation')) setEnding('isolation');
  else if (st.player.registered && chain('gym').fell && !st.cities.WONJU.safeOpen && since >= 14 && !st.endingsSeen.includes('rescue_fail')) setEnding('rescue_fail');
}
function enterSafeZone(bid, ctx){
  const zone = B[bid].city, p = st.player;
  ctx.lines.push('🪪 접수와 건강검사 대기 (' + (hasItem('pass') ? '통행증 소지: 우선 처리' : '일반 대기열') + ')');
  advanceTime(hasItem('pass') ? 60 : 240, { activity:'idle', interruptible:false });
  if (p.infected){ if ((st.goals.research.progress || 0) >= 4){ ctx.lines.push('🧪 감염 판정. 그러나 가져온 연구 자료 덕분에 연구 격리동에 협력자로 수용됐다.'); setGoal('research', 'done'); return setEnding('research', { cause:'감염자 협력' }); } ctx.lines.push('⛔ 감염 판정으로 입소가 거부됐다. 격리 텐트로 이송된다…'); return setEnding('rescue_fail', { cause:'감염 판정' }); }
  if (p.exposure){ ctx.lines.push('🧪 감염 노출 의심 — 48시간 격리 관찰 후 결정된다.'); advanceTime(48 * 60, { activity:'rest', interruptible:false }); if (p.infected) return enterSafeZone(bid, ctx); }
  if ((st.goals.research.progress || 0) >= 4){ setGoal('research', 'done'); ctx.lines.push('📂 연구 자료를 군 의무대에 넘겼다.'); }
  ctx.lines.push('✅ 입소 허가.'); setGoal(zone === 'WONJU' ? 'safezone' : 'escape', 'done');
  setEnding(zone === 'WONJU' ? 'safezone' : 'escape');
}
function boardEvacBus(ctx){
  ctx.lines.push('🚌 대피 버스에 올랐다. 중앙고속도로 남행.'); const t = advanceTime(150, { activity:'idle', interruptible:false });
  if (st.routes.R9.block || !st.cities.WONJU.safeOpen){ ctx.lines.push('⛔ 버스가 중간에서 회차했다. 도로가 막혔다.'); return; }
  st.player.loc = { city:'WONJU', b:'WONJU', room:null }; arriveAt('WONJU', ctx); setGoal('safezone', 'done'); setEnding('gov_evac');
}
