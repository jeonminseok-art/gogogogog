# DAY ZERO 2.0.1 기준선 감사 (Phase A)

## 입력 파일

| 파일 | 크기 (B) | SHA-256 |
|---|---:|---|
| `source/DAY_ZERO_2_0_1_UI_ROADSIDE_PATCH.html` (정본 엔진) | 2,017,475 | `625dc991d78ad9f710a9901a4c49fe86aaf3568e4020da894a0faeb24050a923` |
| `design/DAY_ZERO_UI_10_SCREEN_PROTOTYPE.html` (디자인 참고 전용) | 54,124 | `1002d1012dd935cfada64c44de9225363861c0670e24fd0975ad75650a366adc` |
| `design/DAY_ZERO_UI_DESIGN_SPEC.md` | 21,082 | `89bade883a28fc934554d215e35f1cbefefb69d8026421fb106c8234979c5daf` |
| `design/UI_3_0_OVERVIEW.jpg` | — | `2c49f22edc0a22566f7c50888e07cf1d743d3306d8052aa50467775614c3bb99` |
| `CLAUDE_MASTER_PROMPT.md` | 21,976 | `5cc0cd3fa572ce39bf109cfec2b4064f242c856f9917532e8229af5538b3169c` |
| `README_FIRST.md` | 564 | `58dc2127d42fba57b1db4c1fe864915752a59799741eb2b842098960589ee237` |

정본 사본은 `ui3/source/`에 그대로 보존했다 (해시 동일). 빌드 스크립트는 빌드 전에 이 해시를 검사한다.

## 파일 구조 (10,370행)

| 행 | 내용 |
|---|---|
| 8–360 | `<style>` 2.0.1 CSS |
| 362–378 | 셸 마크업 `#dz-app` (`#dz-top`, `#dz-main`, `#dz-hud`, `#dz-nav`, `#dz-sheet`) |
| 380 | `LEGACY` 데이터 (원본 v1.0 콘텐츠) |
| 381–3802 | v1.1 통합 엔진 모듈 00_core ~ 13_life |
| 3803 | `ITEM_CATALOG` (2.0 카탈로그 200종) |
| 3805–4458 | 2.0 core.js — `CREATOR`, `creatorCheck`, `init20`, `start20`, 저장(`hydrate20`/`load20`), `actionReason`, 직업·일과(`routineCards`, `commute20`) |
| 4459–4900 | 2.0 travel.js — 차량 종류(내연/전기), 에너지, 도로 장애, 주유·충전, 통근 버스 |
| 4901–6359 | 2.0 item-notes.js / items.js — 물품 인스턴스·장착·행동 계획 |
| 6360–7215 | 2.0 world.js — 사건·뉴스·일상 사건(`world2Daily*`) |
| 7216–8129 | 2.0 story.js — 메인 이야기 12개 × 4장면 = 48장면 |
| 8130–9129 | 2.0 followup.js — 후속 효과(충돌, 눈길, 위생 등) |
| 9130 | `IMAGES` (장소 이미지 17종, base64 webp) |
| 9132–9181 | 2.0.1 도로변 차량 회수 패치 (`carReachable201`, `takeLocalCar`) |
| 9183–10367 | **브라우저 UI IIFE** — UI 3.0에서 교체하는 유일한 스크립트 구간 |

## 데이터 규모 (Node vm으로 실제 로드해 확인)

- 아이템 280종 (카탈로그 200종 포함), 건물 34곳, 도시 6곳, 도로 13개, 행동 72종
- 메인 이야기 12개 (각 4장면)
- 장착 슬롯: main, off, main+off, back, outer, mid, base, legs, feet, hands, head.hat, head.face, belt, quick
- 설비 설치 12종 (`INSTALLS`), 거점 개선 7종 (`UPGRADES`), 전력 소비 기기 6종 (`DEVICES`: LED 12 W, 냉장고 55 W, 공유기 14 W, 전기매트 90 W, 전기히터 750 W, 위성 단말 55 W)

## 실제 함수 대응표 (설계서 표기 → 2.0.1 실존 여부)

| 설계서/지시문 | 2.0.1 | 비고 |
|---|---|---|
| `topView()` / `.dz-clockbox` | 있음 (UI) | 3.0에서 교체 |
| `hudView()` / `#dz-hud` | 있음 (UI) | 1260px 이상에서만 표시, 모바일 미표시 |
| `storyView()`, `interruptCard()`, `choiceGroup()` | 있음 (UI) | 우선순위 로직은 3.0에서 재작성(동일 순서 + 이야기 우선) |
| `routineCards()` | 있음 (엔진, core.js) | 그대로 사용 |
| `inventoryView()`, `supplies()`, `itemInfo()`, `displayItem()` | 있음 (UI) | 3.0에서 교체 |
| `utilitySchematic(base)` | 있음 (UI) | 3.0 전력 흐름도로 교체 (엔진 `baseTick` 계산식 기준) |
| `baseView()` | 있음 (UI) | 방 단위 화면으로 교체 |
| `baseHere()` | 있음 (엔진) | 그대로 사용 |
| `mapView()`, `mapMarkers()` | 있음 (UI) | 교체 |
| `newsView()`, `articleView()`, `journalView()` | 있음 (UI) | 교체 |
| `creatorView()` (UI), `creatorCheck()` (엔진) | 있음 | 검증은 엔진 함수 그대로 |
| `carReachable201()`, `takeLocalCar`, `takeCar`, `repairCar` | 있음 (엔진) | 그대로 사용 |
| `repairVehicle20` | **없음** | 실제 수리 행동은 `repairCar` |
| `roadBranch()` | 있음 (UI) | 3.0에서 동일 행동 구성으로 재작성 |
| `parkedCar` 장애물 | 있음 (`travelBarrier20`) | 엔진 |
| `render()`, `renderSheet()` | 있음 (UI) | 교체 |
| `act()` | **없음** | 실제 행동 실행은 `runAction(id,args)`(+`actionReason`) |

## 상태 의미 (스키마에서 확인)

- `hunger`, `thirst`, `fatigue`, `stress`: **누적형** (0 = 좋음, 100 = 나쁨). `bodyTick`이 시간에 따라 증가시키고 식사·음수가 감소시킨다. 96 초과 시 체력 감소.
- `hp`: 수준형 (`maxHp` 85/100/115).
- 2.0.1 HUD는 허기 17%를 거의 가득 찬 막대(83%)로 그려 의미가 뒤집혀 보였다 → 3.0은 값 그대로 막대를 채우고 75 이상을 위험으로 표시한다. 체력만 25% 이하 경고.

## 기준선에서 확인한 문제 (브라우저 실측, `screenshots/baseline_2_0_1/`)

1. **출근 후 집 알람 문구 잔존** — 사무동 도착 후에도 장면 본문이 "알람이 울렸다. 월요일, 창밖의 아파트에는…"로 남는다 (PC·모바일 모두 재현). 원인: `routineCards()`가 `st.mono.text`를 본문으로 쓰는데, 2.0.1 UI는 독백을 갱신하는 `situationMonologue()`를 한 번도 호출하지 않는다.
2. 모바일(≤1259px)에서 생존 상태가 전혀 보이지 않는다 (`#dz-hud` display:none, 대체 표시 없음).
3. 허기·갈증 막대가 값과 반대로 그려진다 (위 참조).
4. 엔진에 실재하는 `device`(가전 전원 ON/OFF) 행동이 UI 어디에도 연결되어 있지 않다.
5. `utilitySchematic`은 부하가 0 W여도 정전 시 "배터리 방전 중"으로 표시할 수 있다 (`needsBackup` 계산이 `!gen && !solar`만으로 참).
6. 메인 이야기 카드는 평시에 시설 버튼들 뒤(접힌 목록)에 놓여 "진행 중인 중요한 사건 > 장소 일과" 우선순위가 지켜지지 않는다.
