const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const warnings = [];
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [1366, 768],
    [1920, 1080],
    [768, 1024],
    [320, 640],
    [844, 390],
    [940, 762],
    [680, 420],
  ]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 700 });
    p.on('pageerror', (e) => {
      console.log(e.message);
      warnings.push(e.message);
    });
    await p.goto(pathToFileURL(process.cwd() + '/index.html').href);
    await p.waitForTimeout(w === 1440 || w === 390 ? 660 : 250);
    for (const k of ['stage', 'eyes', 'uses', 'code']) {
      if (k === 'code') await p.click('#embed');
      else if (k !== 'stage') await p.locator('nav [data-mode=' + k + ']').click();
      await p.waitForTimeout(85);
      if (w === 1440 || w === 390 || w === 320 || w === 844 || k === 'stage')
        await p.screenshot({ path: 'qa/' + k + w + '.png', fullPage: true });
      const z = await p.evaluate(() => {
        const root = document.documentElement;
        const visible = [...document.querySelectorAll('button, .rack,.side, #star, #uses')].filter(
          (x) => x.offsetWidth > 0,
        );
        return {
          width: root.scrollWidth,
          height: root.scrollHeight,
          off: visible
            .filter(
              (e) =>
                e.getBoundingClientRect().right > innerWidth + 2 || e.getBoundingClientRect().left < -2,
            )
            .map((e) => e.id || e.innerText),
          star: document.querySelector('#star').clientWidth,
        };
      });
      if (z.width > w || z.off.length || z.height > h + 2) warnings.push({ w, h, k, ...z });
    }
    await p.close();
  }
  await b.close();
  fs.writeFileSync('qa/layout.json', JSON.stringify(warnings, null, 2));
  console.log(warnings.slice(0, 7));
  if(warnings.length) process.exitCode=1;
})();
