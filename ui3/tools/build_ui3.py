#!/usr/bin/env python3
"""DAY ZERO 3.0 UI 빌드: 2.0.1 정본 HTML의 엔진 코드는 바이트 단위로 그대로 두고,
<style>, 셸 마크업, 브라우저 UI 구간(/* DZ browser UI */ ~ 스크립트 끝)만 3.0 UI로 교체한다.

사용법: python3 -I ui3/tools/build_ui3.py [--source PATH] [--out PATH]
"""
import argparse
import hashlib
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'source' / 'DAY_ZERO_2_0_1_UI_ROADSIDE_PATCH.html'
OUT = ROOT / 'DAY_ZERO_3_0_UI_INTEGRATED.html'
SOURCE_SHA256 = '625dc991d78ad9f710a9901a4c49fe86aaf3568e4020da894a0faeb24050a923'
UI_MARK = '/* DZ browser UI */'
JS_PARTS = ['ui3_model.js', 'ui3_views_a.js', 'ui3_views_b.js', 'ui3_app.js']

SHELL = '''<body>
<div id="dz-app" class="u3" data-screen="title">
  <a class="dz-skip" href="#dz-main">본문으로 이동</a>
  <header id="dz-top" class="u3-top"></header>
  <div class="u3-body">
    <nav id="dz-rail" class="u3-rail" aria-label="게임 메뉴" hidden></nav>
    <main id="dz-main" class="u3-main" tabindex="-1"></main>
    <aside id="dz-hud" class="u3-hud" aria-label="생존 상태와 현재 상황" hidden></aside>
  </div>
  <nav id="dz-nav" class="u3-bottom" aria-label="게임 메뉴" hidden></nav>
  <p id="dz-announcement" class="dz-sr" aria-live="polite"></p>
  <p id="dz-alert" class="dz-sr" aria-live="assertive"></p>
  <dialog id="dz-sheet" class="u3-sheet" aria-labelledby="dz-sheet-title">
    <div class="u3-sheet-head">
      <h2 id="dz-sheet-title"></h2>
      <button type="button" class="u3-icon-btn" data-action="close" aria-label="닫기">×</button>
    </div>
    <div id="dz-sheet-content" class="u3-sheet-content"></div>
  </dialog>
  <input id="dz-save-file" type="file" accept=".json,application/json" hidden>
</div>
'''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--source', default=str(SOURCE))
    ap.add_argument('--out', default=str(OUT))
    ap.add_argument('--skip-hash', action='store_true', help='정본 해시 검사를 건너뛴다 (권장하지 않음)')
    args = ap.parse_args()
    src_path = pathlib.Path(args.source)
    raw = src_path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != SOURCE_SHA256 and not args.skip_hash:
        sys.exit('정본 2.0.1 파일의 SHA-256이 다릅니다: ' + digest)
    html = raw.decode('utf-8')

    # 1) 제목
    html, n = re.subn(r'<title>[^<]*</title>', '<title>DAY ZERO: LAST SHELTER 3.0</title>', html, count=1)
    assert n == 1, 'title not found'

    # 2) 스타일: <head> 안의 첫 <style> 블록 전체
    css = (ROOT / 'src' / 'ui3.css').read_text(encoding='utf-8')
    s0 = html.index('<style>')
    s1 = html.index('</style>', s0) + len('</style>')
    html = html[:s0] + '<style>\n' + css + '\n</style>' + html[s1:]

    # 3) 셸 마크업: <body> ~ 첫 <script> 직전
    b0 = html.index('<body>')
    b1 = html.index('<script>', b0)
    html = html[:b0] + SHELL + '\n' + html[b1:]

    # 4) UI 구간: '/* DZ browser UI */' ~ 마지막 </script> 직전
    u0 = html.index(UI_MARK)
    u1 = html.rindex('</script>')
    engine_before = raw.decode('utf-8')
    e0 = engine_before.index('<script>')
    e1 = engine_before.index(UI_MARK)
    engine = engine_before[e0:e1]
    assert engine in html, 'engine block changed during build'
    parts = []
    for name in JS_PARTS:
        parts.append('/* ---- ' + name + ' ---- */\n' + (ROOT / 'src' / name).read_text(encoding='utf-8'))
    ui = ('/* DZ browser UI — DAY ZERO 3.0 (2.0.1 엔진 위 통합 UI). 엔진 행동은 runAction()/actionReason()으로만 실행한다. */\n'
          '(() => {\n\'use strict\';\n' + '\n'.join(parts) + '\n})();\n')
    html = html[:u0] + ui + html[u1:]

    out = pathlib.Path(args.out)
    out.write_text(html, encoding='utf-8')
    built = out.read_bytes()
    # 엔진 바이트 동일성 재확인
    assert engine.encode('utf-8') in built, 'engine bytes differ in output'
    print('source', src_path.name, digest)
    print('engine bytes preserved:', len(engine.encode('utf-8')))
    print('output', out, len(built), 'bytes', hashlib.sha256(built).hexdigest())


if __name__ == '__main__':
    main()
