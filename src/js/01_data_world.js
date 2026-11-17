/* ===================== 정적 데이터: 아이템 · 광역 지도 · 도시 · 경로 · 건물 =====================
   LEGACY(빌드 시 주입)는 원본 v1.0에서 추출한 콘텐츠다. 여기서 새 구조로 재배치한다. */

/* ---------- 아이템 ---------- */
const ITEMS = deep(LEGACY.items);
Object.assign(ITEMS, {
  prescription:{name:'처방약 봉투',type:'key',weight:.1,price:8000,desc:'이수진 어머니의 처방약. 약국에서 대리 수령했다.'},
  seeds:{name:'채소 종자 묶음',type:'parts',weight:.1,price:4500,desc:'텃밭에 파종할 수 있는 종자.'},
  crop:{name:'수확 채소',type:'food',weight:.5,price:0,hunger:15,desc:'직접 기른 채소. 오래 두면 상한다.'},
  preserved:{name:'저장 식품 병조림',type:'food',weight:.6,price:0,hunger:26,desc:'열원으로 가공해 오래 보관하는 식량.'},
  antibiotic:{name:'항생제',type:'med',weight:.05,price:12000,desc:'게임 내 상처 감염 위험을 낮춘다. 실제 의료 조언이 아니다.'},
  binoculars:{name:'쌍안경',type:'gear',weight:.6,price:42000,desc:'관측 정확도 상승. 원거리 경로·도시 정찰에 사용.'},
  carparts:{name:'차량 정비 부품',type:'parts',weight:2.2,price:18000,desc:'배터리 단자·벨트·호스 등 차량 응급 수리 부품.'},
  noisemaker:{name:'소음 유인기',type:'gear',weight:.4,price:0,desc:'건전지와 금속 부품으로 만든 알람 장치. 감염자를 다른 곳으로 유인한다.'},
  pass:{name:'임시 통행증',type:'key',weight:.01,price:0,desc:'정부 대피 등록자에게 발급되는 검문소 통과 증명.'},
  ration:{name:'구호 식량 배급품',type:'food',weight:.45,price:0,hunger:30,desc:'대피소에서 배급받은 식량 꾸러미.'}
});
ITEMS.pistol.name = '권총'; ITEMS.rifle.name = '소총';
const FOOD_IDS = Object.keys(ITEMS).filter(k => ITEMS[k].type === 'food');
const WEAPON_ORDER = ['axe','crowbar','baton'];

/* ---------- 날씨 (원본 8종 유지) ---------- */
const WEATHER = deep(LEGACY.weatherList).map((w, i) => Object.assign(w, { snow: ['가벼운 눈','폭설','진눈깨비'].includes(w.name), heavy: ['폭설','폭우'].includes(w.name), id: i }));

/* ---------- 광역 지역 → 도시 → 구역 ---------- */
const REGION = { name:'북령 광역권 (강원 북부)', desc:'북령시를 중심으로 하천시·백산군·도운산 권역이 도로와 전력·상수도망으로 연결된 생활권.' };
const CITIES = {
  BUKRYEONG:{ name:'북령시', type:'중심 도시', pop:182000, density:1.0, xy:[440,320], color:'#9fe2a8',
    desc:'게임의 시작 도시. 아파트·직장·대형마트·병원·경찰서·역·산업단지가 밀집해 있다. 인구 밀도가 높아 초기 교통·의료 문제가 크다.',
    grid:'BR_GRID', water:'DAM_WTP', telecom:'BR_TEL', station:'BRFM',
    districts:{ RES:'주거구역', CTR:'중심가', OLD:'구도심', MED:'의료지구', IND:'북령산업단지', TRN:'역세권', EAST:'동부 외곽', RIV:'북령천 수변' } },
  HACHEON:{ name:'하천시', type:'중소 도시', pop:96000, density:.78, xy:[230,470], color:'#84adb6',
    desc:'북령시와 국도로 연결된 중소도시. 버스터미널·물류센터·주거단지·대형 상업시설이 있다. 간선도로가 지나 피난 차량이 몰릴 수 있다.',
    grid:'HC_GRID', water:'DAM_WTP', telecom:'HC_TEL', station:'KBS',
    districts:{ TERM:'터미널권', LOGI:'물류지구', RESI:'푸른마을 주거단지', MALL:'상업지구', MED:'의료원 일대' } },
  BAEKSAN:{ name:'백산군', type:'농촌·산간 군', pop:21000, density:.26, xy:[640,470], color:'#e3b96b',
    desc:'북령시 외곽의 농촌·산간 지역. 농가·창고·보건지소·물류단지가 있다. 인구 밀도는 낮지만 의료·물류 접근성이 떨어진다.',
    grid:'BR_GRID', water:'WELL', telecom:'RELAY_TEL', station:'BRFM',
    districts:{ LOG:'백산 물류단지', TOWN:'백산읍내', FARM:'남부 농촌마을' } },
  DOUNSAN:{ name:'도운산 권역', type:'산악 권역', pop:2400, density:.06, xy:[470,120], color:'#c9d4ff',
    desc:'북령시 북부의 산악 지역. 산장·북부초소·중계소·댐 관리소·계곡이 있다. 감염자는 적지만 추위와 보급이 큰 문제다.',
    grid:'DAM_HYDRO', water:'SPRING', telecom:'RELAY_TEL', station:'BRFM',
    districts:{ SOUTH:'도운산 남록', PEAK:'정상 능선', VALLEY:'도운계곡' } },
  WONJU:{ name:'원주 통제선', type:'외부 · 군 관리 안전구역', pop:0, density:.2, xy:[70,585], color:'#df756d', external:true,
    desc:'광역권 밖 남서쪽. 군이 관리하는 안전구역의 검문 접수소가 설치될 수 있다. 상황에 따라 폐쇄되거나 통과 조건이 바뀐다.',
    grid:'EXT', water:'EXT', telecom:'EXT', station:'KBS', districts:{ GATE:'통제선 검문소' } },
  COAST:{ name:'동해안 대피권역', type:'외부 · 해안 대피거점', pop:0, density:.2, xy:[930,170], color:'#df756d', external:true,
    desc:'광역권 밖 동쪽. 해안 대피거점과 선박 이송 계획이 소문으로 돈다. 산악 고개를 넘어야 한다.',
    grid:'EXT', water:'EXT', telecom:'EXT', station:'KBS', districts:{ PORT:'해안 대피거점' } }
};
const CORE_CITIES = ['BUKRYEONG','HACHEON','BAEKSAN','DOUNSAN'];

/* ---------- 기반시설 노드 (도시 간 상호 영향) ---------- */
const INFRA = {
  BR_GRID:{ name:'북령 변전소', feeds:{BUKRYEONG:1, BAEKSAN:.7}, kind:'power' },
  HC_GRID:{ name:'하천 변전소', feeds:{HACHEON:1}, kind:'power' },
  DAM_HYDRO:{ name:'북령댐 소수력 발전', feeds:{DOUNSAN:1, BUKRYEONG:.15, BAEKSAN:.15}, kind:'power' },
  DAM_WTP:{ name:'북령댐 정수장', feeds:{BUKRYEONG:1, HACHEON:.8}, kind:'water' },
  BR_TEL:{ name:'북령 통신국', feeds:{BUKRYEONG:1}, kind:'telecom' },
  HC_TEL:{ name:'하천 통신국', feeds:{HACHEON:1}, kind:'telecom' },
  RELAY_TEL:{ name:'도운산 중계소', feeds:{DOUNSAN:1, BAEKSAN:.8, BUKRYEONG:.15}, kind:'telecom' }
};

/* ---------- 도시 간 도로망 ---------- */
// wp: [km, 지점 이름]. gate: 도착 시 위치하는 건물. hidden: 정보로만 발견되는 경로.
const ROUTES = {
  R1:{ a:'BUKRYEONG', b:'HACHEON', name:'국도 5호선 (주요 간선도로)', kind:'highway', km:38, traffic:46, gateA:'STATION', gateB:'HC_TERMINAL',
       wp:[[0,'북령 IC'],[9,'북령 외곽 요금소'],[19,'하천 분기점'],[30,'하천 IC'],[38,'하천 버스터미널']], car:true, walk:true },
  R2:{ a:'BUKRYEONG', b:'HACHEON', name:'북령천 강변 지방도 (우회)', kind:'local', km:47, traffic:18, gateA:'RIVER', gateB:'HC_LOGI',
       wp:[[0,'북령천 하천변'],[14,'강변 농로 교차점'],[29,'구 철교'],[40,'하천 북부 물류로'],[47,'하천 물류센터']], car:true, walk:true },
  R3:{ a:'BUKRYEONG', b:'HACHEON', name:'강변 자전거길 (도보·자전거 전용)', kind:'trail', km:35, traffic:4, gateA:'RIVER', gateB:'HC_APT',
       wp:[[0,'북령천 산책로'],[12,'갈대숲 쉼터'],[24,'하천 체육공원'],[35,'푸른마을 아파트']], car:false, walk:true },
  R4:{ a:'BUKRYEONG', b:'BAEKSAN', name:'백산로 (지방도 21호)', kind:'local', km:24, traffic:24, gateA:'FUEL', gateB:'BS_OFFICE',
       wp:[[0,'동부 주유소'],[8,'백산 고개 입구'],[17,'백산 삼거리'],[24,'백산읍내']], car:true, walk:true },
  R5:{ a:'BUKRYEONG', b:'BAEKSAN', name:'산업단지 뒷길 농로', kind:'local', km:29, traffic:5, gateA:'OFFICE', gateB:'WAREHOUSE', hidden:true,
       wp:[[0,'사무동 후문'],[10,'배수로 옆 농로'],[21,'과수원 길'],[29,'백산 물류창고 뒷문']], car:true, walk:true },
  R6:{ a:'BUKRYEONG', b:'DOUNSAN', name:'도운산 관리도로 (산악도로)', kind:'mountain', km:31, traffic:9, gateA:'HOME', gateB:'LODGE',
       wp:[[0,'주거구역 북쪽 진입로'],[10,'북령댐 갈림길'],[22,'도운령 구간'],[31,'도운산 산장']], car:true, walk:true },
  R7:{ a:'BUKRYEONG', b:'DOUNSAN', name:'도운산 등산로 (도보 전용)', kind:'trail', km:15, traffic:2, gateA:'HOME', gateB:'LODGE',
       wp:[[0,'등산로 입구'],[6,'약수터'],[11,'능선 쉼터'],[15,'도운산 산장']], car:false, walk:true, steep:true },
  R8:{ a:'HACHEON', b:'BAEKSAN', name:'군도 3호선', kind:'local', km:22, traffic:14, gateA:'HC_LOGI', gateB:'BS_OFFICE',
       wp:[[0,'하천 물류센터'],[9,'저수지 둑길'],[22,'백산읍내']], car:true, walk:true },
  R9:{ a:'HACHEON', b:'WONJU', name:'중앙고속도로 남행', kind:'highway', km:92, traffic:52, gateA:'HC_TERMINAL', gateB:'WONJU',
       wp:[[0,'하천 IC'],[30,'남하천 휴게소'],[66,'치악 터널'],[92,'원주 통제선 검문소']], car:true, walk:true },
  R10:{ a:'HACHEON', b:'WONJU', name:'국도 우회로 (19호선)', kind:'local', km:109, traffic:15, gateA:'HC_LOGI', gateB:'WONJU', hidden:true,
       wp:[[0,'하천 남부'],[38,'산골 면소재지'],[80,'옛 검문소 터'],[109,'원주 통제선 검문소']], car:true, walk:true },
  R11:{ a:'DOUNSAN', b:'COAST', name:'도운령 고갯길', kind:'mountain', km:76, traffic:6, gateA:'LODGE', gateB:'GANGNEUNG',
       wp:[[0,'도운산 산장'],[20,'도운령 정상'],[48,'동해 방향 내리막'],[76,'해안 대피거점']], car:true, walk:true },
  R12:{ a:'BAEKSAN', b:'COAST', name:'영동 산간국도', kind:'local', km:88, traffic:20, gateA:'BS_OFFICE', gateB:'GANGNEUNG',
       wp:[[0,'백산읍내'],[31,'산간 휴게소'],[64,'해안 진입 교차로'],[88,'해안 대피거점']], car:true, walk:true },
  R13:{ a:'BAEKSAN', b:'DOUNSAN', name:'도운산 임도 (산림도로)', kind:'mountain', km:26, traffic:2, gateA:'FARMLAND', gateB:'DAM', hidden:true,
       wp:[[0,'남부 농촌마을'],[11,'임도 차단기'],[19,'계곡 다리'],[26,'북령댐 관리소']], car:true, walk:true }
};
const ROUTE_KIND = { highway:{label:'간선도로', car:70, walk:4.5, fuel:.075}, local:{label:'지방도', car:48, walk:4.3, fuel:.085}, mountain:{label:'산악도로', car:32, walk:3.4, fuel:.11}, trail:{label:'도보길', car:0, walk:3.6, fuel:0} };

/* ---------- 건물 정의 ----------
   rooms: [층, 방 이름, [수납·오브젝트], [시설 ID]] */
const B = {};
function bdef(id, o){ B[id] = Object.assign({ id, store:null, loot:{}, rooms:[], facilities:{}, base:null, power:'grid', water:'tap', tv:false, infest:1, risk:20 }, o); }
const L = LEGACY.locs;
// --- 북령시 ---
bdef('HOME',{city:'BUKRYEONG',district:'RES',name:'소나무아파트 자택',kind:'home',img:'HOME',xy:[0,0],risk:4,desc:L.HOME.desc,loot:L.HOME.loot,tv:true,infest:.5,residence:true,
  rooms:[['1F','거실',['책장','거실 서랍'],['homeDoor','homeTV']],['1F','부엌',['냉장고','주방 수납장'],['homeTap','homeHeat']],['1F','욕실',['욕실 수납장'],[]],['1F','침실',['옷장','침대'],[]]],
  base:LEGACY.BASE_PRESETS.HOME});
bdef('APT_B',{city:'BUKRYEONG',district:'RES',name:'소나무아파트 105동',kind:'home',img:'HOME',xy:[.2,.15],risk:6,desc:'같은 단지의 다른 동. 동료 이수진이 산다.',loot:{water05:2,can:1,cloth:1},infest:.7,
  rooms:[['1F','공동현관',['우편함'],[]],['5F','이수진 집',['거실 서랍','약 상자'],[]],['5F','계단실',['소화전함'],[]]]});
bdef('CONV',{city:'BUKRYEONG',district:'RES',name:'동네 편의점',kind:'shop',img:'CONV',xy:L.CONV&&LEGACY.locXY.CONV,risk:16,desc:L.CONV.desc,store:L.CONV.store,loot:L.CONV.loot,tv:false,infest:.6,
  rooms:LEGACY.ROOM_PLANS.CONV.map(r=>[r[0],r[1],r[2],[]])});
bdef('BIKE',{city:'BUKRYEONG',district:'RES',name:'북령 자전거 상점',kind:'shop',img:'OUTDOOR',xy:LEGACY.locXY.BIKE,risk:17,desc:L.BIKE.desc,store:[...new Set(L.BIKE.store)],loot:L.BIKE.loot,infest:.4,
  rooms:[['1F','매장',['자전거 거치대','부품 진열대'],[]],['1F','정비실',['공구함'],[]]]});
bdef('MART',{city:'BUKRYEONG',district:'CTR',name:'북령 대형마트',kind:'shop',img:'MART',xy:LEGACY.locXY.MART,risk:22,desc:L.MART.desc,store:L.MART.store,loot:L.MART.loot,tv:true,infest:1.6,
  rooms:[['1F','식료품 매장',['식품 진열대','냉장 진열대'],[]],['2F','생활용품 매장',['공구 진열대','생활용품 서랍'],[]],['B1','창고',['창고 문','포장 상자'],[]],['1F','경비실',['출입 기록부'],['martCCTV','martGate','martAlarm']],['B1','기계실',['기계실 설비함'],['martGen']]],
  base:LEGACY.BASE_PRESETS.MART});
bdef('OUTDOOR',{city:'BUKRYEONG',district:'CTR',name:'산악 장비점',kind:'shop',img:'OUTDOOR',xy:LEGACY.locXY.OUTDOOR,risk:28,desc:L.OUTDOOR.desc,store:L.OUTDOOR.store.concat(['binoculars']),loot:L.OUTDOOR.loot,infest:.6,
  rooms:LEGACY.ROOM_PLANS.OUTDOOR.map(r=>[r[0],r[1],r[2],[]])});
bdef('GYM',{city:'BUKRYEONG',district:'CTR',name:'중앙체육관',kind:'shelter',img:'GYM',xy:LEGACY.locXY.GYM,risk:37,desc:'평소엔 시민 체육관. 정부가 대피소로 지정하면 배급과 등록이 이루어진다.',loot:L.GYM.loot,infest:1.2,
  rooms:[['1F','체육관',['이동식 침구'],['gymDesk','gymRation']],['2F','관리실',['관리 서류','문서 캐비닛'],[]],['B1','비축실',['잠긴 비축실'],[]]],base:LEGACY.BASE_PRESETS.GYM});
bdef('PHARM',{city:'BUKRYEONG',district:'OLD',name:'북령 약국',kind:'medical',img:'PHARM',xy:LEGACY.locXY.PHARM,risk:26,desc:L.PHARM.desc,store:L.PHARM.store.concat(['antibiotic']),loot:L.PHARM.loot,infest:.7,
  rooms:LEGACY.ROOM_PLANS.PHARM.map(r=>[r[0],r[1],r[2],[]])});
bdef('TOOL',{city:'BUKRYEONG',district:'OLD',name:'북령 철물점',kind:'shop',img:'TOOL',xy:LEGACY.locXY.TOOL,risk:30,desc:L.TOOL.desc,store:L.TOOL.store.concat(['seeds','woodStove']),loot:L.TOOL.loot,infest:.6,
  rooms:LEGACY.ROOM_PLANS.TOOL.map(r=>[r[0],r[1],r[2],[]])});
bdef('POLICE',{city:'BUKRYEONG',district:'OLD',name:'북령 경찰서',kind:'gov',img:'POLICE',xy:LEGACY.locXY.POLICE,risk:58,desc:L.POLICE.desc,loot:L.POLICE.loot,tv:true,infest:1.1,
  rooms:[['1F','민원실',['민원 접수대'],['policeGate']],['2F','사무실',['책상 서랍','사물함'],[]],['2F','무기고',['무기고 철문','탄약 보관함'],[]],['3F','무전실',['기록함'],['policeRadio']],['B1','비상물품 보관실',['비상물품 상자'],[]]],
  base:LEGACY.BASE_PRESETS.POLICE});
bdef('TAE_HOME',{city:'BUKRYEONG',district:'OLD',name:'구도심 연립주택',kind:'home',img:'HOME',xy:[2.6,1.75],risk:12,desc:'동료 김태훈이 가족과 사는 연립주택.',loot:{can:2,water:1,toolkit:0},infest:.6,
  rooms:[['1F','현관',['신발장'],[]],['2F','김태훈 집',['공구 서랍','부엌 수납장','아이 방 서랍'],[]]]});
bdef('HOSP',{city:'BUKRYEONG',district:'MED',name:'북령 종합병원',kind:'hospital',img:'HOSP',xy:LEGACY.locXY.HOSP,risk:60,desc:'응급실과 병동을 갖춘 지역 거점 병원. 처음 감염자의 기록이 남아 있을지도 모른다.',loot:L.HOSP.loot,tv:true,infest:2.2,
  rooms:[['B1','의료 물류창고',['의료 캐비닛','기계실 문'],['hospMedStore']],['1F','응급실',['응급카트','접수대'],['hospTreat']],['2F','진료실',['진찰용 서랍','서류함'],[]],['3F','간호사실',['약품 보관함','환자 서류'],['hospRecords']],['3F','병동 복도',['잠긴 병실','비상구'],[]],['4F','수술실',['멸균 보관함','장비함'],['hospFridge']],['5F','시설 관리실',['연구자료 보관함','전산실'],['hospGen']],['RF','옥상',['통신 장치'],[]]],
  base:{title:'북령 종합병원 일부 병동',insulation:2,defense:30,comfort:30,size:260,chimney:false,rooms:8,noise:50,feature:'의료 설비·예비전력; 감염 위험이 매우 큼'}});
bdef('OFFICE',{city:'BUKRYEONG',district:'IND',name:'북령산업 사무동 · 직장',kind:'office',img:'OFFICE',xy:LEGACY.locXY.OFFICE,risk:15,desc:L.OFFICE.desc,loot:L.OFFICE.loot,tv:true,infest:.8,
  rooms:[['1F','로비',['안내대'],['officeDoor']],['2F','사무실',['직원 책상','사물함'],[]],['2F','탕비실',['식수대'],['officeSupply']],['B1','시설실',['관리실 서랍'],['officeGen']],['RF','옥상',[],['officeRoof']]],
  base:LEGACY.BASE_PRESETS.OFFICE});
bdef('STATION',{city:'BUKRYEONG',district:'TRN',name:'북령역',kind:'transit',img:'STATION',xy:LEGACY.locXY.STATION,risk:68,desc:L.STATION.desc,loot:L.STATION.loot,tv:true,infest:1.8,
  rooms:LEGACY.ROOM_PLANS.STATION.map(r=>[r[0],r[1],r[2],[]]).concat([['OUT','화물 승강장',['방치된 보급 화물'],[]]])});
bdef('FUEL',{city:'BUKRYEONG',district:'EAST',name:'동부 주유소',kind:'fuel',img:'FUEL',xy:LEGACY.locXY.FUEL,risk:24,desc:L.FUEL.desc,store:L.FUEL.store.concat(['carparts']),loot:L.FUEL.loot,infest:.5,
  rooms:[['1F','편의시설',['식품 선반','카운터'],[]],['OUT','차고',['공구함','연료 보관함'],['fuelPump','carService']]]});
bdef('LAB',{city:'BUKRYEONG',district:'EAST',name:'북령 연구단지',kind:'lab',img:'HOSP',xy:LEGACY.locXY.LAB,risk:74,desc:L.LAB.desc,loot:L.LAB.loot,infest:1.4,locked:'keycard',
  rooms:[['1F','접수실',['서류 보관함'],[]],['2F','연구실',['전산실','잠긴 연구 캐비닛'],[]],['B1','격리 구역',['보안 격리실 문','연구자료 보관함'],['labServer']]]});
bdef('RIVER',{city:'BUKRYEONG',district:'RIV',name:'북령천 하천변',kind:'outdoor',img:'DAM',xy:LEGACY.locXY.RIVER,risk:28,desc:L.RIVER.desc,loot:L.RIVER.loot,power:'none',water:'river',infest:.3,
  rooms:[['OUT','하천 둔치',['떠내려온 상자','버려진 텐트'],['riverWater']]]});
// --- 하천시 ---
bdef('HC_TERMINAL',{city:'HACHEON',district:'TERM',name:'하천 버스터미널',kind:'transit',img:'STATION',xy:[0,0],risk:40,desc:'시외버스가 모이는 터미널. 대피령이 내려지면 대피 버스가 이곳에서 출발한다.',store:['water05','bar','ramen','bat'],loot:{water05:4,bar:2,radio:1},tv:true,infest:1.4,
  rooms:[['1F','대합실',['매점 진열대','분실물함'],['busBoard']],['1F','정비고',['공구함','연료 드럼'],[]],['2F','배차 사무실',['배차 기록함','책상 서랍'],[]]]});
bdef('HC_LOGI',{city:'HACHEON',district:'LOGI',name:'하천 물류센터',kind:'warehouse',img:'WAREHOUSE',xy:[1.6,-.8],risk:30,desc:'하천시 생필품이 모였다가 흩어지는 물류센터. 물류가 멈추면 도시 상점 재고도 줄어든다.',loot:{water:5,can:6,rice:4,cable:2,scrap:4},infest:.9,
  rooms:[['1F','하역장',['화물 선반','포장 상자'],[]],['2F','관리 사무실',['사무 책상','잠긴 서랍'],[]],['B1','기계실',['공구함'],['hcLogiGen']]],
  base:{title:'하천 물류센터',insulation:0,defense:35,comfort:14,size:240,chimney:false,rooms:3,noise:40,feature:'넓은 저장 공간·하역장; 열손실이 큼'}});
bdef('HC_APT',{city:'HACHEON',district:'RESI',name:'푸른마을 아파트',kind:'home',img:'HOME',xy:[-1.2,.9],risk:14,desc:'하천시 주거단지. 동료 박지연이 어머니와 산다.',loot:{water05:3,can:2,rice:2,cloth:2},infest:.8,
  rooms:[['1F','관리사무소',['관리 서랍','열쇠함'],[]],['7F','박지연 집',['거실 서랍','부엌 수납장'],[]],['7F','복도',['소화전함'],[]]]});
bdef('HC_MALL',{city:'HACHEON',district:'MALL',name:'하천 스타몰',kind:'shop',img:'MART',xy:[.8,1.2],risk:26,desc:'대형 상업시설. 식품관·생활관·아웃도어관이 있다. 피난민이 몰리면 가장 먼저 비어 간다.',
  store:['water','water05','can','rice','bar','ramen','cereal','meal','bat','torch','jacket','bag','canister','filter','kettle','bedding','tarp'],loot:{water:6,can:6,bar:4,jacket:1},tv:true,infest:1.5,
  rooms:[['1F','식품관',['식품 진열대','냉장 진열대'],[]],['2F','생활관',['생활용품 서랍','공구 진열대'],[]],['3F','아웃도어관',['캠핑용품 진열대'],[]],['B1','하역장',['포장 상자','창고 문'],[]],['1F','보안실',['출입 기록부'],['mallCCTV','mallGate']]],
  base:{title:'하천 스타몰 보안구역',insulation:1,defense:20,comfort:26,size:300,chimney:false,rooms:5,noise:66,feature:'저장 공간이 넓지만 출입구가 많음'}});
bdef('HC_HOSP',{city:'HACHEON',district:'MED',name:'하천 의료원',kind:'hospital',img:'HOSP',xy:[1.9,1.1],risk:40,desc:'하천시 공공병원. 북령 종합병원이 무너지면 환자와 피난민이 이곳으로 몰린다.',loot:{bandage:4,disinf:2,medkit:1,antibiotic:1},tv:true,infest:1.6,
  rooms:[['1F','응급실',['응급카트','접수대'],['hcTreat']],['2F','약제실',['약품 보관함','서류함'],[]],['3F','병동',['환자 서류','비상구'],[]],['B1','기계실',['공구함'],['hcHospGen']]]});
// --- 백산군 ---
bdef('WAREHOUSE',{city:'BAEKSAN',district:'LOG',name:'백산 물류창고',kind:'warehouse',img:'WAREHOUSE',xy:[-2,1],risk:40,desc:'북령권 식료품이 거쳐 가는 물류창고. 생존자 집단이 물자를 노린다.',loot:L.WAREHOUSE.loot,infest:.8,
  rooms:LEGACY.ROOM_PLANS.WAREHOUSE.map(r=>[r[0],r[1],r[2],[]]),base:LEGACY.BASE_PRESETS.WAREHOUSE});
bdef('BS_OFFICE',{city:'BAEKSAN',district:'TOWN',name:'백산읍 행정복지센터',kind:'shelter',img:'GYM',xy:[0,0],risk:14,desc:'읍내 행정 중심. 대피령이 내려지면 군 단위 임시대피소가 된다.',loot:{water:2,meal:2,bandage:1},tv:true,infest:.5,
  rooms:[['1F','민원실',['민원 접수대'],['bsDesk']],['2F','회의실',['이동식 침구'],['bsRation']],['1F','비축창고',['잠긴 비축실'],[]]]});
bdef('BS_MART',{city:'BAEKSAN',district:'TOWN',name:'백산 농협마트',kind:'shop',img:'CONV',xy:[.3,.2],risk:12,desc:'읍내의 작은 마트. 농자재와 기본 식료품을 판다.',store:['water','water05','can','rice','ramen','bat','wood','seeds','gas'],loot:{can:4,rice:3,seeds:2},infest:.4,
  rooms:[['1F','매장',['식품 진열대','계산대'],[]],['1F','창고',['포장 상자','농자재 선반'],[]]]});
bdef('BS_CLINIC',{city:'BAEKSAN',district:'TOWN',name:'백산 보건지소',kind:'medical',img:'PHARM',xy:[-.3,.3],risk:15,desc:'공중보건의 한 명이 지키는 작은 보건지소. 의약품이 적다.',loot:{bandage:3,disinf:2,pain:1,ors:2},infest:.4,
  rooms:[['1F','진료실',['진찰용 서랍','약품 상자'],['bsTreat']],['1F','사무실',['환자 기록'],[]]]});
bdef('FARMLAND',{city:'BAEKSAN',district:'FARM',name:'남부 농촌 단독주택',kind:'farm',img:'FARMLAND',xy:[2,-2],risk:18,desc:'비어 있는 농가. 화목난로·텃밭·빗물 저장이 가능하다. 외부 침입을 막기는 어렵다.',loot:L.FARMLAND.loot,water:'well',infest:.3,
  rooms:[['1F','주택',['부엌 수납장','침대'],['farmStove','farmPreserve']],['1F','농기구실',['공구함','종자함'],['woodpile']],['1F','별채',['잠긴 농가 창고'],[]],['OUT','텃밭',[],['farmField','farmWell']]],
  base:LEGACY.BASE_PRESETS.FARMLAND});
bdef('BS_PARENTS',{city:'BAEKSAN',district:'FARM',name:'부모님 댁',kind:'home',img:'FARMLAND',xy:[2.4,-1.6],risk:10,desc:'주인공의 부모님이 사는 시골집.',loot:{can:2,rice:3,wood:2},water:'well',infest:.2,
  rooms:[['1F','안채',['부엌 수납장','장롱'],[]],['1F','사랑방',[],['parentsStove']],['OUT','마당',['헛간'],[]]]});
// --- 도운산 권역 ---
bdef('LODGE',{city:'DOUNSAN',district:'SOUTH',name:'도운산 산장',kind:'mountain',img:'LODGE',xy:[0,0],risk:16,desc:L.LODGE.desc,loot:L.LODGE.loot,power:'grid',water:'rain',infest:.3,
  rooms:[['1F','공용실',['낡은 책장'],['lodgeStove']],['1F','침실',['침구 보관함'],[]],['B1','저장고',['나무 상자','잠긴 창고문'],['woodpile']],['RF','옥외 지붕',[],['lodgeRain']]],
  base:LEGACY.BASE_PRESETS.LODGE});
bdef('DAM',{city:'DOUNSAN',district:'SOUTH',name:'북령댐 관리소',kind:'infra',img:'DAM',xy:[-3,-2],risk:24,desc:'북령시·하천시 상수도와 소수력 전력의 핵심 시설. 유지관리 인력이 떠나면 하류 도시의 물 공급이 흔들린다.',loot:L.DAM.loot,infest:.5,
  rooms:[['1F','관리실',['책상 서랍'],['damLevel','damRadio']],['B1','수질 관리실',['정수장 제어실 문','정수부품'],['damGate','damWater']],['B1','발전실',['기계실 설비함'],['damHydro']],['2F','옥상 관측실',[],[]]],
  base:LEGACY.BASE_PRESETS.DAM});
bdef('RELAY',{city:'DOUNSAN',district:'PEAK',name:'북부초소 · 도운산 중계소',kind:'mountain',img:'RELAY',xy:[2,3],risk:30,desc:'능선 위 산악초소와 통신 중계소. 화목난로·관측 장비·무전 설비가 있다. 혹독하게 춥다.',loot:L.RELAY.loot,water:'rain',infest:.4,
  rooms:[['1F','출입구',['잠긴 철문','경계 장비함'],['outpostDoor']],['1F','생활실',['침구 보관함'],['outpostStove']],['2F','통신실',['보안 캐비닛'],['relayRadio']],['RF','옥상',['안테나 보수함'],['relayLook']]],
  base:LEGACY.BASE_PRESETS.RELAY});
bdef('DS_VALLEY',{city:'DOUNSAN',district:'VALLEY',name:'도운계곡 취수지',kind:'outdoor',img:'DAM',xy:[1,-1],risk:12,desc:'계곡 물이 고이는 웅덩이와 등산객 쉼터. 깨끗해 보여도 처리해야 마실 수 있다.',loot:{wood:3,cloth:1},power:'none',water:'river',infest:.2,
  rooms:[['OUT','계곡 쉼터',['버려진 배낭','바위 틈 상자'],['valleyWater','woodpile']]]});
// --- 외부 ---
bdef('WONJU',{city:'WONJU',district:'GATE',name:'원주 통제선 검문소',kind:'safezone',img:'HOSP',xy:[0,0],risk:30,desc:'군이 관리하는 안전구역 접수소. 검사와 등록을 통과해야 들어갈 수 있다.',loot:{water05:2},infest:.2,
  rooms:[['OUT','검문 천막',['구호품 상자'],['wonjuGate']]]});
bdef('GANGNEUNG',{city:'COAST',district:'PORT',name:'강릉 해안 대피거점',kind:'safezone',img:'LODGE',xy:[0,0],risk:20,desc:'해안의 대피거점. 선박 이송 명단이 운영될 수 있다.',loot:{water:2,meal:1},infest:.2,
  rooms:[['1F','접수처',['구호품 상자'],['coastDesk']],['OUT','부두 창고',['방수 상자'],[]]]});

// 열쇠 배치 (원본 v0.6 구조 유지)
const KEY_PLACEMENT = { PHARM:'pharmKey', POLICE:'policeKey', LODGE:'lodgeKey', RELAY:'relayKey', HOSP:'researchKey', TOOL:'toolKey', FARMLAND:'farmKey', WAREHOUSE:'whKey', GYM:'gymKey', DAM:'damKey', BS_OFFICE:'gymKey', HC_LOGI:'whKey' };
// 추가 오브젝트 특성
const OBJ = deep(LEGACY.OBJ_SPECIAL);
Object.assign(OBJ, {
  '식수대':{loot:{water05:2}}, '비상물품 상자':{locked:true,key:'policeKey',loot:{bandage:2,meal:2,torch:1}},
  '방치된 보급 화물':{loot:{}}, '약 상자':{loot:{pain:1}}, '공구 서랍':{loot:{toolkit:1,scrap:1}},
  '연료 드럼':{loot:{gas:2}}, '전산실':{powered:true,loot:{documents:1}}, '환자 기록':{loot:{documents:1}},
  '출입 기록부':{loot:{}}, '안테나 보수함':{loot:{cable:1,bat:2}}, '헛간':{loot:{wood:3,rope:1}}
});
for (const n of ['통신 콘솔','CCTV 모니터','게이트 제어반','비상방송 장치','비상발전기','장작난로','화목난로']) delete OBJ[n];

/* ---------- 시설 (방에 부착, 실제 조건과 상태를 가진다) ---------- */
// kind: door | cctv | alarm | gen | stove | radio | lookout | supply | pump | water | garden | woodpile | preserve | treat | records | fridge | tap | heat | tv | dam* | desk | ration | busboard | gate(외부) | server | carsvc
const FAC = {
  homeDoor:{name:'자택 현관 잠금',kind:'door'}, homeTV:{name:'거실 TV',kind:'tv'}, homeTap:{name:'수도꼭지',kind:'tap'}, homeHeat:{name:'중앙난방 (도시가스)',kind:'heat'},
  martCCTV:{name:'CCTV 모니터',kind:'cctv',power:true}, martGate:{name:'출입 게이트 제어반',kind:'door',power:true,manual:35}, martAlarm:{name:'경보·비상방송 설비',kind:'alarm',power:true}, martGen:{name:'마트 비상발전기',kind:'gen',rated:1500},
  mallCCTV:{name:'보안실 CCTV',kind:'cctv',power:true}, mallGate:{name:'셔터 게이트',kind:'door',power:true,manual:40},
  gymDesk:{name:'대피소 등록 데스크',kind:'desk'}, gymRation:{name:'배급대',kind:'ration'},
  bsDesk:{name:'임시대피소 접수',kind:'desk'}, bsRation:{name:'배급 테이블',kind:'ration'},
  policeGate:{name:'경찰서 보안문',kind:'door'}, policeRadio:{name:'경찰 무전실',kind:'radio',power:true,net:'police'},
  hospMedStore:{name:'의약품 보관시설',kind:'supply',items:['bandage','medkit','antibiotic'],key:'pharmKey'}, hospTreat:{name:'응급 처치 장비',kind:'treat',power:true}, hospRecords:{name:'환자 기록 열람',kind:'records'},
  hospFridge:{name:'의약품 냉장시설',kind:'fridge',power:true}, hospGen:{name:'병원 비상발전기',kind:'gen',rated:3000},
  officeDoor:{name:'사무동 보안 출입문',kind:'door'}, officeSupply:{name:'직원 비상비축함',kind:'supply',items:['water05','water05','bar','bar','bandage']}, officeGen:{name:'사무동 비상발전기',kind:'gen',rated:900}, officeRoof:{name:'옥상 관측',kind:'lookout',view:['BUKRYEONG'],routes:['R1','R4','R5']},
  fuelPump:{name:'주유기',kind:'pump',power:true,manual:26}, carService:{name:'차량 정비 공간',kind:'carsvc'},
  labServer:{name:'격리 구역 연구 서버',kind:'server',power:true},
  riverWater:{name:'하천 원수 채취',kind:'water',raw:4,needs:'canister'}, valleyWater:{name:'계곡 원수 채취',kind:'water',raw:5,needs:'canister'},
  busBoard:{name:'운행·대피 버스 안내판',kind:'busboard'},
  hcLogiGen:{name:'물류센터 발전기',kind:'gen',rated:1200}, hcTreat:{name:'의료원 처치실',kind:'treat',power:true}, hcHospGen:{name:'의료원 비상발전기',kind:'gen',rated:2500},
  bsTreat:{name:'보건지소 진료',kind:'treat',power:false},
  farmStove:{name:'농가 화목난로',kind:'stove',chimney:true}, farmPreserve:{name:'식량 보존 (병조림)',kind:'preserve'}, woodpile:{name:'장작 패기',kind:'woodpile'}, farmField:{name:'농가 텃밭',kind:'garden'}, farmWell:{name:'농가 우물·빗물통',kind:'water',raw:5,base:true},
  parentsStove:{name:'사랑방 화목난로',kind:'stove',chimney:true},
  lodgeStove:{name:'산장 장작난로',kind:'stove',chimney:true}, lodgeRain:{name:'산장 집수 시설',kind:'water',raw:5,base:true,rain:true},
  damLevel:{name:'수위 정보',kind:'damlevel'}, damRadio:{name:'댐 시설 통신',kind:'radio',power:true,net:'infra'}, damGate:{name:'수문 제어 상태 확인',kind:'damgate'}, damWater:{name:'정수 설비',kind:'water',raw:5,base:true,power:true}, damHydro:{name:'소수력 발전 설비',kind:'hydro'},
  outpostDoor:{name:'초소 철문',kind:'door'}, outpostStove:{name:'초소 화목난로',kind:'stove',chimney:true}, relayRadio:{name:'초소 무전 설비',kind:'radio',power:true,net:'military'}, relayLook:{name:'고지대 관측 장비',kind:'lookout',view:['DOUNSAN','BUKRYEONG','BAEKSAN'],routes:['R6','R7','R11','R13','R4']},
  wonjuGate:{name:'안전구역 접수·검사',kind:'safegate'}, coastDesk:{name:'해안 대피 명단 등록',kind:'safegate'}
};

/* ---------- 생존자 집단 ---------- */
const GROUP_DEF = {
  farmers:{ name:'백산 농민 자율방범대', city:'BAEKSAN', building:'BS_MART', attitude:'neutral', trade:['can','rice','wood','water','seeds'] },
  terminal:{ name:'하천 터미널 생존자 모임', city:'HACHEON', building:'HC_TERMINAL', attitude:'neutral', trade:['water05','bar','bandage','bat'] },
  raiders:{ name:'창고 점거 무리', city:'BAEKSAN', building:'WAREHOUSE', attitude:'hostile', trade:['water','can','toolkit','cable','gas'] },
  shelterBR:{ name:'중앙체육관 대피민', city:'BUKRYEONG', building:'GYM', attitude:'friendly', trade:['water05','bar','bandage','meal'] }
};

/* ---------- NPC ---------- */
const NPC_DEF = {
  yun:{ name:'박지연', role:'총무팀', skill:'logistics', skillLabel:'물자 관리·기록·협상', home:'HC_APT', trust:20,
        goal:'하천시에 사는 어머니 곁으로 가기', style:'차분하게 사실을 정리한다' },
  tae:{ name:'김태훈', role:'시설관리', skill:'mechanic', skillLabel:'발전기·전력·출입시설 정비', home:'TAE_HOME', trust:15,
        goal:'아내와 딸 하은이를 지키기', style:'눈으로 확인한 것부터 이야기한다' },
  soo:{ name:'이수진', role:'업무지원', skill:'medical', skillLabel:'병원·주민 정보, 연락망, 응급 지원', home:'APT_B', trust:25,
        goal:'북령 종합병원에 입원한 어머니 확인', style:'걱정을 숨기지 않지만 섣불리 단정하지 않는다' },
  seoa:{ name:'윤서아', role:'응급구조사', skill:'medical', skillLabel:'응급처치', home:'HOSP', trust:0, hidden:true,
        goal:'환자들을 안전한 곳으로 옮기기', style:'짧고 단호하게 말한다' },
  minho:{ name:'정민호', role:'떠돌이 생존자', skill:'scavenge', skillLabel:'수색·우회로 정보', home:null, trust:0, hidden:true,
        goal:'살아남을 곳 찾기', style:'경계심이 많다' },
  parents:{ name:'부모님', role:'가족 (백산군)', skill:'farming', skillLabel:'농사·식량 보존', home:'BS_PARENTS', trust:80,
        goal:'집과 밭을 지키기', style:'걱정이 많지만 침착하다' }
};
