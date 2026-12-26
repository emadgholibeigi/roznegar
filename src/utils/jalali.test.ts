import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysIso,
  buildJalaliMonthGrid,
  diffDaysIso,
  formatDigits,
  formatJalaliDate,
  formatToman,
  getIranianWeekdayIndex,
  getJalaliWeekDates,
  getRelativeDayLabel,
  getSolarOccasion,
  isLeapJalaliYear,
  isValidJalaliDate,
  isoToJalali,
  jalaliMonthLength,
  jalaliToIso,
  shiftJalaliMonth,
  toGregorian,
  toJalali,
} from './jalali';

test('known Gregorian to Jalali conversions are exact', () => {
  // Nowruz 1403 = 2024-03-20 (leap year 1403)
  assert.deepEqual(toJalali(2024, 3, 20), { jy: 1403, jm: 1, jd: 1 });
  // Nowruz 1404 = 2025-03-21
  assert.deepEqual(toJalali(2025, 3, 21), { jy: 1404, jm: 1, jd: 1 });
  // Nowruz 1405 = 2026-03-21
  assert.deepEqual(toJalali(2026, 3, 21), { jy: 1405, jm: 1, jd: 1 });
  // 2026-12-23 = 1405-10-02 (2 Dey 1405)
  assert.deepEqual(toJalali(2026, 12, 23), { jy: 1405, jm: 10, jd: 2 });
  // Yalda 1405 = 2026-12-21 = 30 Azar 1405
  assert.deepEqual(toJalali(2026, 12, 21), { jy: 1405, jm: 9, jd: 30 });
});

test('round-trip Jalali <-> Gregorian conversion across 365+ days', () => {
  let iso = '2024-01-01';
  for (let i = 0; i < 1200; i += 1) {
    const j = isoToJalali(iso);
    const back = jalaliToIso(j.jy, j.jm, j.jd);
    assert.equal(back, iso, `Mismatch at ${iso} -> ${JSON.stringify(j)} -> ${back}`);
    const g = toGregorian(j.jy, j.jm, j.jd);
    assert.deepEqual(toJalali(g.gy, g.gm, g.gd), j);
    iso = addDaysIso(iso, 1);
  }
});

test('Jalali leap year and Esfand length detection', () => {
  assert.equal(isLeapJalaliYear(1403), true);
  assert.equal(jalaliMonthLength(1403, 12), 30);
  assert.equal(isValidJalaliDate(1403, 12, 30), true);

  assert.equal(isLeapJalaliYear(1404), false);
  assert.equal(jalaliMonthLength(1404, 12), 29);
  assert.equal(isValidJalaliDate(1404, 12, 30), false);

  assert.equal(isLeapJalaliYear(1405), false);
  assert.equal(jalaliMonthLength(1405, 1), 31);
  assert.equal(jalaliMonthLength(1405, 6), 31);
  assert.equal(jalaliMonthLength(1405, 7), 30);
  assert.equal(jalaliMonthLength(1405, 11), 30);
});

test('Iranian weekday index starts on Saturday = 0 and ends on Friday = 6', () => {
  // 2026-12-19 is Saturday
  assert.equal(getIranianWeekdayIndex('2026-12-19'), 0);
  // 2026-12-23 is Wednesday
  assert.equal(getIranianWeekdayIndex('2026-12-23'), 4);
  // 2026-12-25 is Friday
  assert.equal(getIranianWeekdayIndex('2026-12-25'), 6);

  const week = getJalaliWeekDates('2026-12-23');
  assert.equal(week.length, 7);
  assert.equal(week[0], '2026-12-19');
  assert.equal(week[6], '2026-12-25');
});

test('buildJalaliMonthGrid covers full month with aligned weeks', () => {
  const grid = buildJalaliMonthGrid(1405, 10);
  assert.ok(grid.length === 35 || grid.length === 42);
  assert.equal(grid[0].weekdayIndex, 0);
  assert.equal(grid[grid.length - 1].weekdayIndex, 6);
  const inMonth = grid.filter((c) => c.inCurrentMonth);
  assert.equal(inMonth.length, 30);
  assert.equal(inMonth[0].jalali.jd, 1);
  assert.equal(inMonth[inMonth.length - 1].jalali.jd, 30);
});

test('shiftJalaliMonth wraps across year boundaries cleanly', () => {
  assert.deepEqual(shiftJalaliMonth(1405, 12, 1), { jy: 1406, jm: 1 });
  assert.deepEqual(shiftJalaliMonth(1405, 1, -1), { jy: 1404, jm: 12 });
  assert.deepEqual(shiftJalaliMonth(1405, 10, 0), { jy: 1405, jm: 10 });
});

test('Persian digits, formatting, relative labels, and solar holidays', () => {
  assert.equal(formatDigits('1405/10/02', true), '۱۴۰۵/۱۰/۰۲');
  assert.equal(formatDigits('1405/10/02', false), '1405/10/02');
  assert.equal(formatToman(1250000, true), '۱٬۲۵۰٬۰۰۰ تومان');
  assert.equal(formatJalaliDate('2026-12-23', { withWeekday: true }), 'چهارشنبه، ۲ دی ۱۴۰۵');
  assert.equal(diffDaysIso('2026-12-23', '2026-12-25'), 2);
  assert.equal(getRelativeDayLabel('2026-12-23', '2026-12-23'), 'امروز');
  assert.equal(getRelativeDayLabel('2026-12-24', '2026-12-23'), 'فردا');
  assert.equal(getRelativeDayLabel('2026-12-22', '2026-12-23'), 'دیروز');
  assert.equal(getSolarOccasion(1, 1)?.official, true);
  assert.equal(getSolarOccasion(9, 30)?.title, 'شب یلدا (چله)');
});
