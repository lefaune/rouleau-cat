import assert from 'node:assert/strict';
import test from 'node:test';
import { GREETINGS, addSection, formatGreeting, sectionsOf } from '../src/modules/morning-model.js';
import { airQuality, aqiLevel, pollenLevel, uvLevel } from '../src/services/air.js';
import { daysBetween, parseCustomLines, parseTargetDate, resolveAllCountdowns, resolveCountdown } from '../src/services/countdown.js';
import { daylightMinutes, dayOfYear, ephemeride, formatDuration, isoWeek, seasonInfo } from '../src/services/ephemeride.js';
import { FETES, feteOf } from '../src/services/fete.js';
import { toRepublican, toRoman } from '../src/services/republicain.js';
import { produceForMonth, SEASONS_DATA } from '../src/services/saison.js';
import { CONSTELLATIONS, projectSky, visibleSky } from '../src/services/sky.js';

test('ephemeride: day of year, week, daylight and seasons', () => {
  assert.equal(dayOfYear(new Date(2026, 0, 1)), 1);
  assert.equal(dayOfYear(new Date(2026, 11, 31)), 365);
  assert.equal(isoWeek(new Date(2026, 0, 1)), 1);

  const winterDay = daylightMinutes(new Date(2026, 11, 21), 48.85);
  const summerDay = daylightMinutes(new Date(2026, 5, 21), 48.85);
  assert.ok(winterDay > 470 && winterDay < 520, `winter daylight ~8h: ${winterDay}`);
  assert.ok(summerDay > 940 && summerDay < 990, `summer daylight ~16h: ${summerDay}`);
  assert.equal(formatDuration(499), '8h 19');

  const s = seasonInfo(new Date(2026, 11, 27));
  assert.equal(s.season, 'Hiver');
  assert.equal(s.nextEvent, 'Équinoxe de printemps');
  assert.ok(s.daysUntil > 75 && s.daysUntil < 90);

  const e = ephemeride(new Date(2026, 5, 21), 48.85);
  assert.equal(e.season, 'Été');
  assert.equal(e.daysInYear, 365);
});

test('republicain: historical epoch, modern date, Roman numerals, and Sans-culottides', () => {
  assert.equal(toRoman(235), 'CCXXXV');
  assert.equal(toRoman(1), 'I');

  const epoch = toRepublican(new Date(1792, 8, 22));
  assert.equal(epoch.year, 1);
  assert.equal(epoch.month, 'Vendémiaire');
  assert.equal(epoch.day, 1);
  assert.equal(epoch.weekday, 'Primidi');
  assert.equal(epoch.symbol, 'Raisin');

  const d = toRepublican(new Date(2026, 11, 27));
  assert.equal(d.year, 235);
  assert.equal(d.roman, 'CCXXXV');
  assert.equal(d.month, 'Nivôse');
  assert.ok(d.day >= 1 && d.day <= 30);
  assert.ok(d.symbol.length > 0);

  // Sans-culottides fall right before 22 September.
  const sc = toRepublican(new Date(2026, 8, 18));
  assert.equal(sc.complementary, true);
  assert.equal(sc.kind, 'Fête');
});

test('sky: projects cardinal directions and finds visible northern constellations', () => {
  const north = projectSky(0, 0);
  assert.ok(Math.abs(north.x) < 1e-9 && Math.abs(north.y + 1) < 1e-9);
  const east = projectSky(0, 90);
  assert.ok(Math.abs(east.x + 1) < 1e-9 && Math.abs(east.y) < 1e-9);

  // Winter evening in France: Orion and Grande Ourse/Cassiopée should be visible.
  const sky = visibleSky(new Date(2026, 11, 27, 22, 0, 0), { lat: 48.85, lon: 2.35 });
  assert.ok(CONSTELLATIONS.length >= 15);
  assert.ok(sky.stars.length > 30);
  assert.ok(sky.segments.length > 20);
  assert.ok(sky.prominent.length >= 3);
  assert.ok(sky.prominent.every((c) => c.name && c.star));
});

test('air: classifies AQI, UV, pollens and parses Open-Meteo payload', async () => {
  assert.equal(aqiLevel(15).label, 'Bon');
  assert.equal(aqiLevel(55).label, 'Moyen');
  assert.equal(uvLevel(1.5).label, 'Faible');
  assert.equal(uvLevel(7).label, 'Élevé');
  assert.equal(pollenLevel(0).level, 0);
  assert.equal(pollenLevel(35).label, 'Modéré');

  const fake = async () => ({
    ok: true,
    json: async () => ({
      current: { european_aqi: 28, pm2_5: 8.4, pm10: 14.2, uv_index: 2.1 },
      hourly: {
        uv_index: [0, 2.1, 4.6, 1.2],
        grass_pollen: [0, 12, 34, 8],
        birch_pollen: [0, 0, 0, 0],
        alder_pollen: [0, 0, 0, 0],
        mugwort_pollen: [0, 0, 0, 0],
        olive_pollen: [0, 0, 0, 0],
        ragweed_pollen: [0, 0, 0, 0],
      },
    }),
  });

  const data = await airQuality({ lat: 48.85, lon: 2.35 }, { fetcher: fake });
  assert.equal(data.aqi, 28);
  assert.equal(data.uvMax, 4.6);
  assert.equal(data.pm25, 8);
  assert.equal(data.pm10, 14);
  assert.equal(data.pollens[0].name, 'Graminées');
  assert.equal(data.pollens[0].peak, 34);
  assert.equal(data.pollens[0].severity, 'Modéré');
});

test('saison: covers all 12 months with fruits, vegetables, and herbs', () => {
  assert.equal(SEASONS_DATA.length, 12);
  for (let m = 0; m < 12; m++) {
    const p = produceForMonth(m);
    assert.ok(p.month.length > 0);
    assert.ok(p.fruits.length >= 3);
    assert.ok(p.legumes.length >= 8);
    assert.ok(p.herbes.length >= 3);
  }
  assert.equal(produceForMonth(11).month, 'Décembre');
});

test('countdown: resolves presets, weekend, and custom dates', () => {
  const from = new Date(2026, 11, 27); // Sunday Dec 27, 2026
  const ny = resolveCountdown('nouvel_an', { from });
  assert.equal(ny.daysLeft, 5);
  assert.equal(ny.targetDate.getFullYear(), 2027);

  // Christmas already passed in 2026 -> rolls over to Dec 25, 2027
  const xmas = resolveCountdown('noel', { from });
  assert.equal(xmas.targetDate.getFullYear(), 2027);
  assert.equal(xmas.daysLeft, 363);

  // Sunday is already the weekend -> 0 days left
  assert.equal(resolveCountdown('weekend', { from }).daysLeft, 0);
  // Wednesday Dec 23 -> Saturday Dec 26 (3 days left)
  assert.equal(resolveCountdown('weekend', { from: new Date(2026, 11, 23) }).daysLeft, 3);

  // Custom date
  const custom = resolveCountdown('custom', { from, customTitle: 'Vacances', customDate: '10/01/2027' });
  assert.equal(custom.label, 'Vacances');
  assert.equal(custom.daysLeft, 14);
  assert.equal(parseTargetDate('invalid'), null);
  assert.equal(daysBetween(new Date(2026, 2, 28), new Date(2026, 2, 30)), 2); // across DST

  // Multi-event countdown: multiple presets + multiple custom lines sorted soonest first
  const parsed = parseCustomLines('Vacances | 15/01/2027\nAnniversaire : 2027-01-03\nligne invalide', from);
  assert.equal(parsed.length, 2);
  const all = resolveAllCountdowns(
    { presets: ['noel', 'nouvel_an'], custom: 'Vacances | 15/01/2027\nAnniversaire | 03/01/2027' },
    from,
  );
  assert.deepEqual(
    all.map((e) => e.label),
    ['Nouvel An', 'Anniversaire', 'Vacances', 'Noël'],
  );
});

test('fete: covers all 366 days with known name days', () => {
  const monthDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  assert.equal(FETES.length, 12);
  FETES.forEach((m, i) => {
    assert.equal(m.length, monthDays[i], `month ${i + 1}`);
    assert.ok(m.every((name) => typeof name === 'string' && name.length > 0));
  });
  assert.equal(feteOf(new Date(2026, 11, 27)), 'Jean');
  assert.equal(feteOf(new Date(2026, 1, 14)), 'Valentin');
  assert.equal(feteOf(new Date(2024, 1, 29)), 'Auguste');
});

test('morning-model: prevents duplicate sections in addSection and sectionsOf', () => {
  const defaultsOf = (id) => ({ weather: {}, fete: {}, rebours: {} }[id] ?? null);
  let sections = sectionsOf(
    {
      sections: [
        { uid: 'a', module: 'weather', values: {} },
        { uid: 'b', module: 'weather', values: {} },
        { uid: 'c', module: 'fete', values: {} },
      ],
    },
    defaultsOf,
  );
  assert.deepEqual(
    sections.map((s) => s.module),
    ['weather', 'fete'],
  );

  // Adding an already-present module is a no-op
  const same = addSection(sections, 'weather', {});
  assert.equal(same, sections);

  // Adding a new module succeeds once
  const added = addSection(sections, 'rebours', {});
  assert.deepEqual(
    added.map((s) => s.module),
    ['weather', 'fete', 'rebours'],
  );
});

test('morning-model: rotating, classic, custom, and disabled greetings', () => {
  const d1 = new Date(2026, 11, 27);
  const d2 = new Date(2026, 11, 28);
  assert.equal(formatGreeting({ greeting: 'off', name: 'Joe' }, d1), '');
  assert.equal(formatGreeting({ greeting: 'bonjour', name: 'Joe' }, d1), 'Bonjour Joe');
  assert.equal(formatGreeting({ greeting: 'bonjour', name: '' }, d1), 'Bonjour');
  assert.equal(formatGreeting({ greeting: 'custom', greetingText: 'Miaou', name: 'Joe' }, d1), 'Miaou Joe');

  const g1 = formatGreeting({ greeting: 'rotate', name: 'Joe' }, d1);
  const g2 = formatGreeting({ greeting: 'rotate', name: 'Joe' }, d2);
  assert.ok(g1.includes('Joe') && g2.includes('Joe'));
  assert.notEqual(g1, g2);
  assert.ok(GREETINGS.length >= 10);
});
