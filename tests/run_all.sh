#!/usr/bin/env bash
# 전체 빌드 + 회귀 테스트. 사용: bash tests/run_all.sh
set -u
cd "$(dirname "$0")/.."
python3 tools/build.py || exit 1
node --check build/engine.js || exit 1
echo "== 엔진 시나리오 A~H, M =="; node tests/scenarios.js; a=$?
echo "== 추가 시스템 X1~X8 =="; node tests/scenarios_extra.js; b=$?
echo "== 무작위 자동 플레이 (10시드, Day 35) =="; node tests/autoplay.js 1,2,3,4,5,6,7,8,9,10 35; 
echo "== 브라우저 종단 테스트 =="; node tests/ui_e2e.js tests/results; c=$?
echo "exit: scenarios=$a extra=$b ui=$c"; exit $((a+b+c))
