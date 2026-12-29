/* global __dirname */
// Maakt de omslagen in assets/spel/ uit de spelletjes zelf: per spel een beeld van het scherm,
// uitgesneden waar het voorwerp staat en zonder tekst, zodat het in twee talen klopt.
//   node scripts/spel/proef/bouw.mjs [map] && node scripts/spel/proef/omslagen.cjs [map] [spel,spel]
// Schrijft png's in <map>/omslagen; omslagen.py maakt er webp's van 900 bij 780 van. Playwright
// komt uit vtk-website-new (VTK_WEBSITE_DIR).
const { mkdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const root = resolve(__dirname, '../../..');
const { chromium } = require(join(process.env.VTK_WEBSITE_DIR ?? resolve(root, '../vtk-website-new'), 'node_modules/playwright'));
const map = resolve(process.argv[2] ?? join(root, 'dist/spelproef'));

const typ = (...woorden) => async (p) => {
  for (const woord of woorden) {
    const veld = p.locator('input').first();
    await veld.fill(woord);
    await veld.press('Enter');
    await p.waitForTimeout(90);
  }
};
const tik = (naam, nr = 0) => (p) => p.getByRole('button', { name: naam }).nth(nr).click();
const wacht = (ms) => (p) => p.waitForTimeout(ms);
const sleep = (...punten) => async (p) => {
  await p.mouse.move(...punten[0]);
  await p.mouse.down();
  for (const punt of punten.slice(1)) await p.mouse.move(...punt);
  await p.mouse.up();
};
const antwoorden = (n) => async (p) => {
  for (let i = 0; i < n; i += 1) {
    await p.locator('[role=button]').nth(1).click();
    await p.waitForTimeout(530);
  }
};

/** De potjes die je niet koos, met een vraagteken: een omslag is in beide talen dezelfde. */
const anoniem = (p) =>
  p.evaluate(() => {
    for (const e of document.querySelectorAll('div[dir=auto],span')) if (!e.children.length && e.textContent && !/^(Newton|Watt|Ohm)$/.test(e.textContent)) e.textContent = '?';
  });
const zonderKaartje = (p) =>
  p.evaluate(() => {
    for (const e of document.querySelectorAll('div')) {
      const q = e.getBoundingClientRect();
      const [r, g, b, a = '1'] = getComputedStyle(e).backgroundColor.match(/[\d.]+/g);
      if (q.y > 380 && q.height < 60 && r > 235 && g > 200 && b > 0 && +a) e.style.visibility = 'hidden';
    }
  });
const kroegentocht = async (p) => {
  const plekken = await p.evaluate(() =>
    [...document.querySelectorAll('[data-testid^="kroeg"]')]
      .sort((a, b) => a.dataset.testid.localeCompare(b.dataset.testid, 'nl', { numeric: true }))
      .map((kroeg) => kroeg.getBoundingClientRect())
      .map((q) => [q.x + q.width / 2, q.y + q.height / 2]),
  );
  for (const [x, y] of plekken.slice(1, 5)) {
    await p.mouse.click(x, y);
    await p.waitForTimeout(60);
  }
};

/** Zaadje, wat er eerst gebeurt, en het stuk van het scherm (390 bij 760): links, boven, breedte. `kaal` verbergt de tekst (`cijfers`: behalve getallen). */
const SPEL = {
  rekenen: { z: 5, x: 4, y: 74, b: 382 },
  eenheden: { z: 5, x: 0, y: 118 },
  poorten: { z: 7, x: 0, y: 160 },
  binair: { z: 5, x: 0, y: 118 },
  elementen: { z: 5, x: 0, y: 114 },
  grafiek: { z: 7, doe: [antwoorden(5)], x: 14, y: 84, b: 362 },
  tandwielen: { z: 5, x: 0, y: 74 },
  hefboom: { z: 5, x: 0, y: 172 },
  netwerk: { z: 7, doe: [antwoorden(6)], x: 0, y: 110 },
  afgeleiden: { z: 5, x: 30, y: 140, b: 330 },
  matrix: { z: 5, x: 0, y: 128 },
  complex: { z: 5, x: 0, y: 124 },
  reeksen: { z: 5, x: 0, y: 116, b: 390 },
  reacties: { z: 5, x: 0, y: 136 },
  katrol: { z: 5, x: 0, y: 84 },
  draaien: { z: 5, x: 0, y: 92 },
  kraan: { z: 5, doe: [async (p) => { for (let i = 0; i < 5; i += 1) { await p.mouse.click(195, 420); await p.waitForTimeout(1500); } }], x: 0, y: 372 },
  sorteerband: { z: 5, x: 0, y: 180 },
  relais: { z: 5, doe: [(p) => p.waitForFunction(() => document.body.innerText.includes('NU'), null, { timeout: 12000 })], x: 10, y: 214, b: 370, kaal: true, snel: true },
  leidingen: { z: 5, x: 20, y: 128, b: 350 },
  zekeringen: { z: 5, x: 24, y: 172, b: 342 },
  magazijn: { z: 5, x: 8, y: 150, b: 374 },
  geheugen: { z: 5, doe: [wacht(100)], x: 0, y: 190, snel: true },
  blijde: { z: 5, x: 0, y: 270 },
  binairo: { z: 5, x: 0, y: 176 },
  laser: { z: 5, x: 0, y: 176 },
  robot: { z: 5, x: 16, y: 148, b: 358 },
  si: { z: 5, x: 0, y: 116, kaal: true },
  stopwatch: { z: 5, x: 0, y: 104 },
  robotica: { z: 5, x: 40, y: 138, b: 250, kaal: true },
  douane: { z: 4, x: 72, y: 66, b: 200 },
  puzzelstuk: { z: 7, doe: [sleep([195, 520], [250, 420], [255, 330])], x: 0, y: 84 },
  vlaggenverf: { z: 3, doe: [async (p) => { const d = await p.getByLabel('Het doek').boundingBox(); for (const [i, x] of [[4, 0.15], [2, 0.5]]) { await p.getByRole('radio').nth(i).click(); await p.mouse.click(d.x + d.width * x, d.y + d.height * 0.4); } }], x: 0, y: 122, kaal: true },
  rij: { z: 3, doe: [async (p) => { for (let i = 0; i < 3; i += 1) await p.getByRole('button', { name: /^(Voor|Tussen|Na)/ }).nth(1).click(); }], x: 0, y: 196, b: 176, kaal: true },
  pintje: { z: 3, x: 0, y: 196, kaal: true },
  pixelvlag: { z: 3, doe: [typ('italie')], x: 0, y: 200, kaal: true },
  duim: { z: 3, doe: [typ('frankrijk')], x: 28, y: 400, b: 336 },
  ver: { z: 3, doe: [typ('fiji', 'tonga'), wacht(2500)], x: 30, y: 178, b: 330, kaal: true },
  lift: { z: 3, doe: [typ('zweden', 'portugal')], x: 0, y: 286, b: 240, kaal: true },
  lief: { z: 3, x: 45, y: 172, b: 300, kaal: true },
  boor: { z: 3, doe: [typ('bal', 'wiel'), wacht(900), zonderKaartje], x: 0, y: 338, b: 300, kaal: true },
  kliekjes: { z: 3, doe: [tik('Newton'), tik('Watt'), tik('Ohm'), anoniem], x: 70, y: 246, b: 250 },
  kroegen: { z: 5, doe: [kroegentocht], x: 0, y: 110 },
  delen: { z: 4, doe: [sleep([150, 220], [200, 400], [235, 570])], x: 0, y: 232 },
  wipper: { z: 3, doe: [tik('Binnen'), wacht(2600)], x: 24, y: 337, b: 350 },
  vinger: { z: 3, x: 60, y: 470, b: 280 },
  schatten: { z: 5, x: 95, y: 60, b: 200, kaal: true },
  top10: { z: 3, doe: [typ('antwerpen', 'gent', 'leuven', 'hasselt')], x: 0, y: 330, kaal: true, cijfers: true },
};

(async () => {
  const browser = await chromium.launch();
  const uit = join(map, 'omslagen');
  mkdirSync(uit, { recursive: true });
  const rij = (process.argv[3] ? process.argv[3].split(',') : Object.keys(SPEL)).slice();
  const werk = async () => {
    for (let spel; (spel = rij.shift()); ) {
      const { z, doe = [], x, y, b = 390, kaal, snel, cijfers } = SPEL[spel];
      const p = await browser.newPage({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 3 });
      p.on('pageerror', (fout) => console.log(spel, fout.message));
      await p.goto(`file://${map}/index.html?s=${spel}&z=${z}`);
      await p.waitForTimeout(700);
      try {
        for (const stap of doe) await stap(p);
      } catch (fout) {
        console.log(spel, fout.message.slice(0, 160));
      }
      await p.evaluate(() => document.activeElement?.blur());
      if (kaal)
        await p.evaluate(
          (getallen) => {
            for (const e of document.querySelectorAll('div[dir=auto],h1,h2,span,input')) {
              if (getallen && /^\d+$/.test(e.textContent)) continue;
              e.style.setProperty('color', 'transparent', 'important');
              if (e.placeholder) e.placeholder = '';
            }
          },
          cijfers,
        );
      if (!snel) await p.waitForTimeout(500);
      await p.screenshot({ path: join(uit, `${spel}.png`), clip: { x, y, width: b, height: (b * 780) / 900 } });
      await p.close();
    }
  };
  await Promise.all(Array.from({ length: 5 }, werk));
  await browser.close();
})();
