#!/usr/bin/env python3
"""DAY ZERO 단일 HTML 빌드: src/ 의 CSS·JS·데이터·이미지를 하나의 오프라인 HTML로 합친다."""
import json, os, glob, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = lambda *p: os.path.join(ROOT, 'src', *p)
def read(p): return open(p, encoding='utf-8').read()
legacy = read(src('data', 'legacy.json'))
images = read(src('data', 'images.json'))
js_files = sorted(glob.glob(src('js', '*.js')))
engine = [f for f in js_files if os.path.basename(f)[:2] < '20']
ui = [f for f in js_files if os.path.basename(f)[:2] >= '20']
def bundle(files): return '\n'.join('/* ---- %s ---- */\n%s' % (os.path.basename(f), read(f)) for f in files)
engine_js = 'const LEGACY = ' + legacy + ';\n' + bundle(engine)
os.makedirs(os.path.join(ROOT, 'build'), exist_ok=True)
open(os.path.join(ROOT, 'build', 'engine.js'), 'w', encoding='utf-8').write(engine_js)
tpl = read(src('template.html'))
css = read(src('styles.css'))
script = engine_js + '\nconst IMAGES = ' + images + ';\n' + bundle(ui)
html = tpl.replace('/*__CSS__*/', css).replace('/*__SCRIPT__*/', script.replace('</script', '<\\/script'))
out = os.path.join(ROOT, 'DAY_ZERO_LAST_SHELTER_v11.html')
open(out, 'w', encoding='utf-8').write(html)
print('built', out, len(html.encode('utf-8')), 'bytes;', len(engine), 'engine files,', len(ui), 'ui files')
