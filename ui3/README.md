# DAY ZERO: LAST SHELTER 3.0 — UI 통합판

2.0.1 게임 엔진을 그대로 두고 UI를 3.0으로 다시 만든 오프라인 단일 HTML 게임.

- **플레이**: `DAY_ZERO_3_0_UI_INTEGRATED.html`을 브라우저에서 연다 (설치·서버·인터넷 불필요). 2.0.1과 같은 브라우저 저장을 쓰므로 2.0.1에서 하던 진행을 그대로 이어 할 수 있다.
- **변경 내역**: [`DAY_ZERO_3_0_UI_CHANGELOG.md`](DAY_ZERO_3_0_UI_CHANGELOG.md)
- **검증 보고서**: [`DAY_ZERO_3_0_UI_QA.md`](DAY_ZERO_3_0_UI_QA.md)
- **기준선 감사**: [`docs/BASELINE_AUDIT_2_0_1.md`](docs/BASELINE_AUDIT_2_0_1.md)

## 폴더

| 경로 | 내용 |
|---|---|
| `source/` | 정본 2.0.1 HTML (수정하지 않음, SHA-256 `625dc991…a923`) |
| `src/ui3.css` | 3.0 디자인 토큰·레이아웃 |
| `src/ui3_model.js` | 엔진 상태 해석 (생존 수치, 전력·수도 흐름, 차량 진단, 선택지 모델, 장면 정체성) |
| `src/ui3_views_a.js` | 상단 시간, 메뉴, HUD, 이야기 장면, 선택지, 결과 |
| `src/ui3_views_b.js` | 인벤토리, 캐릭터·차량, 거주지·전기·수도, 지도, 기록, 캐릭터 생성, 시트 |
| `src/ui3_app.js` | 그리기, 행동 실행(`runAction`), 입력, 시작 |
| `tools/build_ui3.py` | 빌드 (엔진 바이트 보존 검사 포함) |
| `tests/ui3_e2e.js` | 실제 게임 브라우저 종단 테스트 (T01~T21) |
| `tests/capture_screens.js` | 산출물 화면 캡처 (PC·태블릿·모바일 5개 해상도) |
| `tests/baseline_2_0_1.js` | 원본 2.0.1 기준선 캡처 |
| `tests/results/` | 테스트 결과 JSON·로그 |
| `screenshots/deliverable/` | 실제 게임 화면 (해상도별) |
| `screenshots/ui3/` | 테스트 과정에서 찍은 화면 |
| `screenshots/baseline_2_0_1/` | 수정 전 2.0.1 화면 |

## 다시 빌드하고 검증하기

필요한 것: Python 3.8+, Node.js 18+, Playwright(Chromium 포함).

```bash
# 저장소 최상위에서
python3 -I ui3/tools/build_ui3.py          # → ui3/DAY_ZERO_3_0_UI_INTEGRATED.html
node ui3/tests/ui3_e2e.js                    # 전체 테스트 (약 10분, T20 장기 플레이 포함)
ONLY=t03,t09 node ui3/tests/ui3_e2e.js       # 일부만 (t06은 T03~T06 일상 흐름 전체를 실행)
node ui3/tests/capture_screens.js            # 산출물 화면 다시 캡처
bash ui3/tests/run_all.sh                    # 빌드 + 전체 테스트 + 캡처
```

Playwright가 없다면 `npm i -D playwright && npx playwright install chromium`으로 설치한다. 테스트는 `file://`로 실제 HTML을 연다.
