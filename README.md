# DAY ZERO: LAST SHELTER (v1.1)

> **3.0 UI 통합판**은 [`ui3/`](ui3/README.md)에 있다: 2.0.1 엔진을 그대로 두고 UI를 다시 만든 `ui3/DAY_ZERO_3_0_UI_INTEGRATED.html`, 검증 보고서 `ui3/DAY_ZERO_3_0_UI_QA.md`, 변경 내역 `ui3/DAY_ZERO_3_0_UI_CHANGELOG.md`.

오프라인 단일 HTML 생존 시뮬레이션. 평범한 직장인으로 일상을 보내다가 무작위 시점(DAY 0~10)에 시작되는 감염 사태를 맞고, 정보를 모으고, 도시를 오가며, 사람들과 협력하고, 건물을 확보해 살아남는다.

- **플레이**: `DAY_ZERO_LAST_SHELTER_v11.html`을 브라우저로 연다 (설치·서버 불필요). 이전 버전(v0.3~v1.0) 브라우저 저장은 자동 변환된다.
- **보고서**: [`docs/REPORT.md`](docs/REPORT.md) — 원본 분석, 변경 사항, 테스트 결과, 남은 문제
- **빌드**: `python3 tools/build.py` (소스: `src/`)
- **테스트**: `bash tests/run_all.sh` (Node 18+, Playwright + Chromium)

| 경로 | 내용 |
|---|---|
| `src/js/00~13_*.js` | 엔진 (상태·시간·세계 시뮬레이션·정보·NPC·행동·이동·전투·거점·사건·목표) |
| `src/js/20~23_*.js` | UI (메인 화면·지도 [도시]/[건물]·패널·긴급 화면) |
| `src/data/` | 원본 v1.0에서 추출한 콘텐츠와 장면 이미지 |
| `tests/` | 시나리오 테스트(A~H, M, X1~X8), 자동 플레이, 브라우저 종단 테스트, 이전 저장 픽스처 |
| `tools/original_v10_reference.html` | 원본 v1.0 (변환 테스트용 픽스처 생성에 사용) |
