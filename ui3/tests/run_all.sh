#!/usr/bin/env bash
# DAY ZERO 3.0 UI: 빌드 → 전체 브라우저 테스트 → 산출물 화면 캡처
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 -I ui3/tools/build_ui3.py
node ui3/tests/ui3_e2e.js
node ui3/tests/capture_screens.js
echo "결과: ui3/tests/results/ui3_e2e_results.json · 화면: ui3/screenshots/deliverable/"
