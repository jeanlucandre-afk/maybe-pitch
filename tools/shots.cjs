// Captures of the trial screens for design review (not part of the app). Uses a Playwright install found on this machine.
// node tools/shots.cjs <outDir> <route,route,...> [widths=1440,375] [themes=light] [base=http://localhost:3011/app/trial/] [sim=1]
const path = require('node:path');
const PW = process.env.PW || 'C:/Users/boris/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright';
const { chromium } = require(PW);
const [out, routes, widths = '1440,375', themes = 'light', base = 'http://localhost:3011/app/trial/', sim = '1'] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  for (const theme of themes.split(',')) for (const w of widths.split(',').map(Number)) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 900 }, deviceScaleFactor: w < 500 ? 2 : 1, colorScheme: theme });
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') errors.push(`${theme} ${w}: ${m.text()}`); });
    page.on('pageerror', e => errors.push(`${theme} ${w}: ${e.message}`));
    await page.addInitScript(t => { try { localStorage.setItem('maybe-trial-theme', t); } catch (e) { } }, theme);
    await page.goto(base + '#onboarding');
    await page.waitForTimeout(800);
    if (sim === '1') { await page.evaluate(() => window.MAYBE_HOUR && MAYBE_HOUR.simulate && MAYBE_HOUR.simulate('good', { audio: true })); await page.waitForTimeout(2500); }
    for (const r of routes.split(',')) {
      const [hash, view] = r.split(':');
      await page.evaluate(h => { location.hash = h; }, hash);
      await page.waitForTimeout(1500);
      if (view) { await page.click(view === 'deal' ? '[data-view="deal"][data-deal="kranich"]' : `.side [data-view="${view}"]`); await page.waitForTimeout(900); }
      await page.waitForTimeout(300);
      await page.addStyleTag({ content: '*{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}' });
      await page.waitForTimeout(300);
      const f = path.join(out, `${r.replace(':', '-').replace(/[^a-z0-9-]/gi, '')}-${w}-${theme}.png`);
      await page.screenshot({ path: f, fullPage: true });
      const over = await page.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('#app *')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > W + 1 && getComputedStyle(e).position !== 'fixed'; }).slice(0, 5).map(e => e.className || e.tagName); });
      console.log(f, over.length ? 'OVERFLOW: ' + over.join(' | ') : '');
    }
    await ctx.close();
  }
  await browser.close();
  console.log(errors.length ? 'CONSOLE ERRORS:\n' + errors.join('\n') : 'no console errors');
})().catch(e => { console.error(e); process.exit(1); });
