// 원본 v1.0 HTML을 실제로 실행해 이전 형식 저장 파일을 만든다 (변환 테스트용).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto('file://' + path.join(__dirname, '..', 'tools', 'original_v10_reference.html')); await p.waitForTimeout(600);
  const pre = await p.evaluate(() => {
    st = fresh(); st.v07.outbreakAt = 3 * 1440; save();
    st.v07.routeGoal = 'OFFICE'; v07StartTravel('main');
    if (st.location !== 'OFFICE'){ setLocation('OFFICE'); }
    v10Talk('yun', 'routine'); v10Talk('tae', 'roads');
    buy && null; st.inv.water = 3; st.cash -= 6600;
    save(); return JSON.stringify(st);
  });
  fs.writeFileSync(path.join(__dirname, 'fixtures', 'v10_save_pre.json'), pre);
  const post = await p.evaluate(() => {
    st.v07.outbreakAt = st.minutes + 20; advance(40); if (st.v07.crisis) v07HandleCrisis('stay');
    v08Survey(); scoutBase(); exploreRoom(st.buildings[st.location].rooms[0].id); closeModal(); v09CleanupBase(); captureBase();
    advance(120); save(); return JSON.stringify(st);
  });
  fs.writeFileSync(path.join(__dirname, 'fixtures', 'v10_save_post.json'), post);
  const o = JSON.parse(post); console.log('pre/post saved; post version', o.version, 'loc', o.location, 'outbreak', o.v07.outbreakStarted, 'bases', Object.entries(o.bases).filter(([k, v]) => v.secured).map(([k]) => k), 'errors', errs);
  await b.close();
})();
