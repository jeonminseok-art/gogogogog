// QA 보고서 생성: 실제 테스트 결과 JSON + 환경 정보 + 화면 목록 → ui3/DAY_ZERO_3_0_UI_QA.md
// 사용법: node ui3/tools/make_qa.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, p))).digest('hex');
const size = p => fs.statSync(path.join(ROOT, p)).size;

(async () => {
  const data = JSON.parse(read('tests/results/ui3_e2e_results.json'));
  const results = data.results;
  const browser = await chromium.launch();
  const chromiumVersion = browser.version();
  await browser.close();
  const pw = require('playwright/package.json').version;
  const by = prefix => results.filter(r => r.test.startsWith(prefix));
  const verdict = prefix => { const r = by(prefix); if (!r.length) return 'UNTESTED'; if (r.some(x => x.status === 'FAIL')) return 'FAIL'; if (r.every(x => x.status === 'UNTESTED')) return 'UNTESTED'; return 'PASS'; };
  const count = prefix => { const r = by(prefix); return r.filter(x => x.status === 'PASS').length + '/' + r.length; };

  const summary = [
    '| 항목 | 값 |', '|---|---|',
    '| 실행 시각 | ' + data.summary.at + ' |',
    '| 대상 | `DAY_ZERO_3_0_UI_INTEGRATED.html` (' + size('DAY_ZERO_3_0_UI_INTEGRATED.html').toLocaleString('en') + ' B, SHA-256 `' + sha('DAY_ZERO_3_0_UI_INTEGRATED.html') + '`) |',
    '| 기준 엔진 | `source/DAY_ZERO_2_0_1_UI_ROADSIDE_PATCH.html` (SHA-256 `' + sha('source/DAY_ZERO_2_0_1_UI_ROADSIDE_PATCH.html') + '`) — 엔진 구간 1,920,506 B 바이트 동일 (빌드 시 검사) |',
    '| 결과 | **PASS ' + data.summary.pass + ' · FAIL ' + data.summary.fail + ' · UNTESTED ' + data.summary.untested + '** |'
  ].join('\n');
  const env = [
    '| 항목 | 값 |', '|---|---|',
    '| OS | ' + os.type() + ' ' + os.release() + ' (' + os.arch() + ') |',
    '| Node.js | ' + process.version + ' |',
    '| Playwright | ' + pw + ' |',
    '| 브라우저 | Chromium ' + chromiumVersion + ' (headless) |',
    '| 명령 | `python3 -I ui3/tools/build_ui3.py` → `node ui3/tests/ui3_e2e.js` → `node ui3/tests/capture_screens.js` → `node ui3/tools/make_qa.js` |'
  ].join('\n');

  const acc = [
    ['Day 0 자택 → 출근 → 회사 도착: 시간·장소·본문·선택지가 회사로, 알람 문구 없음', 'T03'],
    ['출근 → 근무 → 급여 정산 → 장보기: 돈·시간·재고 실제 변경, 마지막 재고 재구매 불가', 'T04', 'T05'],
    ['도로 고장 → 하차 → 이동 → 차량 복귀 → 조건 검사 → 응급 수리(시간·내구도) → 재탑승, 멀면 수리 불가', 'T07 ', 'T08'],
    ['집에 둔 공구는 국도 수리에 적용되지 않고 들고 간(트렁크) 공구만 사용', 'T07b', 'T07 '],
    ['정전 + 태양광 0 W + 배터리 + 기기 켜짐: 배터리 선만 발광, Wh 감소·방전 W 정확, 0 Wh 시 정지·차단, 복구 시 전환', 'T09'],
    ['태양광 발전량과 실제 부하 일치 (남는 전력만 충전)', 'T10'],
    ['설치하지 않은 설비를 설치된 것처럼 표시하지 않음, 단수와 원수·식수 저장 구분', 'T11'],
    ['사태 직전 일상·수면·차량 이동 중단 시 중단 사건이 중심 장면, 필수 행동 접근 가능', 'T08', 'T12 ', 'T12b'],
    ['통신 두절 후 웹 기사 차단, 라디오·위성은 장비·전원·서비스가 있을 때만, 중복 없음', 'T22'],
    ['기존 세이브 불러오기 → 계속 → 저장 → 다시 열어 위치·날짜·장비·차량·전력·NPC 유지', 'T13', 'T14', 'T15'],
    ['모바일 긴 문구·좁은 화면·확대 글자에서 가로 스크롤 없음, 버튼·서랍·하단 메뉴 정상', 'T16'],
    ['외부 네트워크 요청 0, 단일 HTML 자체 실행, file:// 검증', 'T01']
  ];
  const accRows = ['| 수용 테스트 | 실행한 테스트 | 판정 |', '|---|---|---|', ...acc.map(([name, ...ids]) => {
    const vs = ids.map(id => verdict(id));
    const v = vs.includes('FAIL') ? 'FAIL' : vs.every(x => x === 'PASS') ? 'PASS' : vs.includes('PASS') ? 'PASS (일부 UNTESTED)' : 'UNTESTED';
    return '| ' + name + ' | ' + ids.map(id => id.trim() + ' (' + count(id) + ')').join(', ') + ' | **' + v + '** |';
  })].join('\n');

  const gates = [
    ['P0', '게임 시작 불가', 'T01, T02 (새 게임·이어하기)'], ['P0', '기존 정상 게임 루프 파손', 'T03~T06, T20 (4개 빌드 31일 자동 플레이)'],
    ['P0', '차량/아이템 원격 접근 가능', 'T06, T07, T07b'], ['P0', '가짜 성공 표시', 'T07 (수리 실패 재시도), T21 (실패·중단 결과 표시)'],
    ['P0', '전력 표시와 실제 상태 불일치', 'T09, T10 (화면 값 = 엔진 baseTick 결과)'], ['P0', '필수 행동 숨김', 'T12b, T08 (긴급 대응), T16 (하단 탭이 선택지를 가리지 않음)'],
    ['P0', '모바일 UI 파손', 'T16, T20 (모바일 장기 플레이)'], ['P0', '저장 데이터 손상', 'T13, T14 (2.0.1 ↔ 3.0 전체 JSON 일치), T15'],
    ['P0', '외부 인터넷 필수', 'T01 (요청 0건)'],
    ['P1', '시간 가독성 부족', 'T03 (시계 = 엔진 시각, 변화 강조), T16 (34px / 28px)'], ['P1', '고정 HUD가 본문을 덮음', 'T16 (겹침 없음)'],
    ['P1', '필드마다 다른 표현', 'UI 문구를 "배터리"로 통일, T09에서 HUD·흐름도·타일 문구 확인 (엔진이 만드는 설치 이름 "축전 배터리 +500Wh"는 엔진 문구라 그대로)'],
    ['P1', '동일한 사건의 무의미한 반복', 'T22 (같은 기사 중복 없음), 선택지 중복 제거(uniqueChoices) — 사건 발생 규칙 자체는 엔진 범위'],
    ['P1', '중복 상태 표시', '장면 종류 칩과 머리글 중복 제거 — 화면 검토만 함'],
    ['P1', '맥락 없는 버튼 홍수', '기본 3개(긴급 5개) + 묶음 접기, 강제 사건 중 메뉴 칩 숨김 — 화면 검토만 함'],
    ['P1', '방/설비 UI 접근 경로 혼란', '메뉴 레일·장면 칩·HUD 버튼에서 같은 집 관리 화면, 돌아가기 버튼이 돌아갈 탭을 표시 (T13)']
  ];
  const testOf = s => (s.match(/T\d+b?/g) || []);
  const gateRows = ['| 등급 | 게이트 | 근거 테스트 | 판정 |', '|---|---|---|---|', ...gates.map(([lvl, g, ev]) => {
    const ids = testOf(ev).map(id => id.length === 3 && id !== 'T07' && id !== 'T12' ? id : id === 'T07' || id === 'T12' ? id + ' ' : id);
    const vs = ids.map(id => verdict(id));
    const v = !ids.length ? 'UNTESTED (자동 검사 없음, 화면 검토)' : vs.includes('FAIL') ? 'FAIL' : vs.every(x => x === 'PASS') ? 'PASS' : 'UNTESTED';
    return '| ' + lvl + ' | ' + g + ' | ' + ev + ' | **' + v + '** |';
  })].join('\n');

  const rows = ['| 테스트 | 검사 | 판정 | 비고 |', '|---|---|---|---|', ...results.map(r => '| ' + r.test + ' | ' + r.name.replace(/\|/g, '/') + ' | ' + r.status + ' | ' + (r.status === 'PASS' ? '' : String(r.detail).replace(/\|/g, '/').slice(0, 160)) + ' |')].join('\n');
  const idx = JSON.parse(read('screenshots/deliverable/index.json'));
  const groups = {};
  for (const f of idx.shots) { const k = f.split('_').slice(0, 2).join('_'); (groups[k] ||= []).push(f); }
  const shots = Object.entries(groups).map(([k, list]) => '- **' + k + '** (' + list.length + '장): ' + list.map(f => '`' + f + '`').join(', ')).join('\n')
    + '\n\n캡처 중 페이지 오류: ' + (idx.errors.length ? idx.errors.join('; ') : '없음') + ' · 캡처 시각 ' + idx.at;
  const untested = results.filter(r => r.status === 'UNTESTED');
  const untestedText = untested.length ? untested.map(r => '- ' + r.test + ' · ' + r.name + ' — ' + r.detail + ' **UNTESTED**').join('\n') : '- 자동 테스트 안에서 UNTESTED로 남은 검사는 없다.';
  let out = read('docs/QA_TEMPLATE.md');
  out = out.replace('{{SUMMARY}}', summary).replace('{{ENV}}', env).replace('{{ACCEPTANCE}}', accRows).replace('{{GATES}}', gateRows)
    .replace('{{COUNT}}', String(results.length)).replace('{{RESULTS}}', rows).replace('{{SHOTS}}', shots).replace('{{UNTESTED}}', untestedText);
  fs.writeFileSync(path.join(ROOT, 'DAY_ZERO_3_0_UI_QA.md'), out);
  console.log('QA written', results.length, 'checks');
})();
