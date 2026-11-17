const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport:{ width:1360, height:900 } });
  const errs = []; p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto('file://' + process.cwd() + '/DAY_ZERO_LAST_SHELTER_v11.html'); await p.waitForTimeout(500);
  await p.screenshot({ path: process.argv[2] + '/s1.png' });
  await p.click('#closeMod'); await p.waitForTimeout(200);
  await p.screenshot({ path: process.argv[2] + '/s2.png' });
  for (const m of ['map','inventory','body','base','craft','comm','people','notebook','goals','journal','help']){ await p.click('#dock [data-open="' + m + '"]'); await p.waitForTimeout(150); const t = await p.textContent('#modtitle'); if (m === 'map') await p.screenshot({ path: process.argv[2] + '/map.png' }); await p.click('#closeMod'); }
  console.log('errors', errs);
  await b.close();
})();
