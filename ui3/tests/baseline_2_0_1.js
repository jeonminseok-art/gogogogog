// Baseline capture of the untouched DAY ZERO 2.0.1 build (file://).
// Usage: node ui3/tests/baseline_2_0_1.js [path-to-2.0.1.html] [out-dir]
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const file = path.resolve(process.argv[2] || path.join(__dirname, '../source/DAY_ZERO_2_0_1_UI_ROADSIDE_PATCH.html'));
const out = path.resolve(process.argv[3] || path.join(__dirname, '../screenshots/baseline_2_0_1'));
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const report = [];
  const errors = [];
  for (const vp of [{ name: 'pc', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(vp.name + ': ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(vp.name + ' console: ' + m.text()); });
    await page.goto('file://' + file);
    await page.screenshot({ path: path.join(out, vp.name + '_01_title.png') });
    await page.click('[data-action="new"]');
    await page.screenshot({ path: path.join(out, vp.name + '_02_creator.png'), fullPage: true });
    await page.click('[data-action="start"]');
    await page.waitForSelector('.dz-scene');
    await page.screenshot({ path: path.join(out, vp.name + '_03_story_home.png'), fullPage: true });
    const homeText = await page.textContent('.dz-scene-copy');
    // commute: pick the choice that moves to the workplace
    const commute = page.locator('.dz-choice', { hasText: '으로 간다' }).first();
    const label = (await commute.count()) ? await commute.textContent() : null;
    if (label) await commute.click();
    await page.waitForTimeout(200);
    const officeTitle = await page.textContent('.dz-scene-copy h1');
    const officeText = await page.textContent('.dz-scene-copy p');
    await page.screenshot({ path: path.join(out, vp.name + '_04_story_after_commute.png'), fullPage: true });
    const hud = await page.evaluate(() => {
      const el = document.getElementById('dz-hud');
      return { hidden: el.hidden, display: getComputedStyle(el).display, text: el.innerText.slice(0, 200) };
    });
    for (const tab of ['inventory', 'character', 'map', 'log']) {
      await page.click('#dz-nav [data-tab="' + tab + '"]');
      await page.screenshot({ path: path.join(out, vp.name + '_05_' + tab + '.png'), fullPage: true });
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    report.push({ viewport: vp.name, homeText: homeText.trim().slice(0, 160), commuteChoice: label && label.trim(), officeTitle, officeText,
      alarmResidue: /알람이 울렸다/.test(officeText || ''), hud, horizontalOverflowPx: overflow });
    await context.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(out, 'baseline_report.json'), JSON.stringify({ file, report, errors }, null, 2));
  console.log(JSON.stringify({ report, errors }, null, 2));
})();
