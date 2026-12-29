// Kijkt de klok van het vuurwerk na (`src/blokken/vuurwerk.ts`): het moment komt maar één keer per jaar,
// dus een fout hier merk je pas als het te laat is. Draait mee met `npm run contract:check`.
import assert from 'node:assert/strict';

const v = await import('../../src/blokken/vuurwerk.ts');

// Middernacht in Brussel, nagerekend met Intl, tien jaar lang.
const brussel = new Intl.DateTimeFormat('nl-BE', { timeZone: 'Europe/Brussels', dateStyle: 'short', timeStyle: 'medium' });
for (let year = 2027; year < 2037; year += 1) {
  const at = v.newYearAt(year);
  assert.match(brussel.format(at), /^0?1\/0?1\/.*00:00:00$/, `middernacht van ${year}`);
  assert.equal(v.newYearOn(at), year);
  assert.equal(v.newYearOn(at - 1), year - 1);
  // Ervoor en tot het einde hoort het bij dit jaar, daarna is het volgende aan de beurt.
  assert.equal(v.nearestNewYear(at - 1000).year, year);
  assert.equal(v.nearestNewYear(at + 29 * 60_000).year, year);
  assert.equal(v.nearestNewYear(at + 31 * 60_000).year, year + 1);
}

const at = v.newYearAt(2027);
const phase = (seconds) => v.phaseAt(at + seconds * 1000, at).phase;
assert.deepEqual([-61, -60, -10, -0.001, 0, 10, 1799, 1810].map(phase), ['off', 'soon', 'soon', 'soon', 'show', 'show', 'show', 'off']);
// Telkens wachten tot `next` brengt je precies in de volgende fase.
let now = at - 3_600_000;
const seen = [];
for (let step = 0; step < 4; step += 1) {
  const { phase: name, next } = v.phaseAt(now, at);
  seen.push(name);
  if (!Number.isFinite(next)) break;
  now += next;
}
assert.deepEqual(seen, ['off', 'soon', 'show', 'off']);

// Het aftellen: 10 tot 1, elk een seconde, en niets op middernacht zelf.
assert.deepEqual(Array.from({ length: 12 }, (_, index) => v.countdownAt(index - 10.5)), [0, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
assert.equal(v.countdownAt(0), 0);

// Niets knalt voor middernacht, op de slag wel, en na het einde komt er niets meer bij.
const burning = (t) => v.SLOTS.map((_, slot) => v.shotAt(slot, t)).filter((shot) => shot.on && shot.age >= 0).length;
for (let t = -60; t < 0; t += 0.05) assert.equal(burning(t), 0, `knal op ${t}`);
assert.ok(burning(0.3) >= 3, 'drie knallen op middernacht');
for (let t = v.SHOW_SECONDS + 3; t < v.SHOW_SECONDS + 30; t += 0.1) assert.equal(burning(t), 0, `knal op ${t}`);
let quiet = 0;
let longest = 0;
for (let t = 0; t < v.SHOW_SECONDS; t += 0.1) {
  quiet = burning(t) === 0 ? quiet + 0.1 : 0;
  longest = Math.max(longest, quiet);
  for (let slot = 0; slot < v.SLOTS.length; slot += 1) {
    const { x, y } = v.shotAt(slot, t);
    assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1, `buiten de lucht op ${t}`);
  }
  const light = v.flashAt(t);
  assert.ok(light >= 0 && light <= 1);
}
assert.ok(longest < 15, `de lucht bleef ${longest.toFixed(1)} s leeg`);

// Het licht van een knal is een flits over de hele stad. Meer dan drie per seconde is gevaarlijk voor wie
// gevoelig is voor epilepsie (WCAG 2.3.1), dus dat mag het hele halfuur nergens gebeuren, en hier
// blijft het met marge op twee. Een flits is licht dat minstens een tiende stijgt, en daarvoor evenveel zakte.
const FLITS = 0.1;
const flashes = [];
let rising = false;
let low = 0;
let high = 0;
for (let step = 0; step < (v.SHOW_SECONDS + 5) * 100; step += 1) {
  const light = v.flashAt(step / 100);
  low = Math.min(low, light);
  high = Math.max(high, light);
  if (!rising && light - low >= FLITS) {
    flashes.push(step / 100);
    rising = true;
    high = light;
  } else if (rising && high - light >= FLITS) {
    rising = false;
    low = light;
  }
}
assert.ok(flashes.length > 100, 'de stad licht op bij een knal');
flashes.forEach((start, index) => {
  const within = flashes.slice(index).filter((t) => t < start + 1).length;
  assert.ok(within <= 2, `${within} flitsen in een seconde op ${start}`);
});

// Elk beeld bestaat op zijn blad.
for (let t = -12; t < 400; t += 0.01) {
  assert.ok(v.digitFrame(v.yearAge(t)) >= -1 && v.digitFrame(v.yearAge(t)) < v.DIGIT.frames);
}
assert.ok(v.yearAge(2) >= 0 && v.yearAge(18) >= 0 && v.yearAge(62) >= 0 && v.yearAge(-1) === -1, 'het jaar komt terug');
assert.equal(v.BURST_SHEETS.length, v.BURST_KINDS.length);
for (const sheet of v.BURST_SHEETS) {
  assert.equal(v.burstFrame(sheet, 0), 0);
  assert.equal(v.burstFrame(sheet, sheet.life), sheet.frames - 1);
}
console.log(`Het vuurwerk klopt: middernacht in Brussel, dertig minuten, hoogstens ${longest.toFixed(0)} s stil.`);
