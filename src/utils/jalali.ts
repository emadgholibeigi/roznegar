import type { GregorianDate, JalaliDate } from '../types/app';

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const GREGORIAN_MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

// Iranian week starts on Saturday (index 0) and ends on Friday (index 6)
export const PERSIAN_WEEKDAYS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
] as const;

export const PERSIAN_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192,
  2262, 2324, 2394, 2456, 3178,
];

function div(a: number, b: number): number {
  return Math.trunc(a / b);
}

function mod(a: number, b: number): number {
  return a - Math.trunc(a / b) * b;
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;

  if (jy < jp || jy >= BREAKS[bl - 1]) {
    throw new Error(`Invalid Jalali year: ${jy}`);
  }

  for (let i = 1; i < bl; i += 1) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) {
      break;
    }
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): GregorianDate {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) {
      k += 1;
    }
  }
  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function isLeapJalaliYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalaliYear(jy) ? 30 : 29;
}

export function isValidJalaliDate(jy: number, jm: number, jd: number): boolean {
  return (
    Number.isInteger(jy) &&
    Number.isInteger(jm) &&
    Number.isInteger(jd) &&
    jy >= 1200 &&
    jy <= 1600 &&
    jm >= 1 &&
    jm <= 12 &&
    jd >= 1 &&
    jd <= jalaliMonthLength(jy, jm)
  );
}

export function isValidGregorianDate(gy: number, gm: number, gd: number): boolean {
  if (!Number.isInteger(gy) || !Number.isInteger(gm) || !Number.isInteger(gd)) return false;
  if (gm < 1 || gm > 12 || gd < 1 || gd > 31) return false;
  const d = new Date(gy, gm - 1, gd);
  return d.getFullYear() === gy && d.getMonth() === gm - 1 && d.getDate() === gd;
}

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(jy: number, jm: number, jd: number): GregorianDate {
  return d2g(j2d(jy, jm, jd));
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayIso(): string {
  return toIsoDate(new Date());
}

export function parseIsoDate(iso: string): GregorianDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const gy = Number(m[1]);
  const gm = Number(m[2]);
  const gd = Number(m[3]);
  if (!isValidGregorianDate(gy, gm, gd)) return null;
  return { gy, gm, gd };
}

export function gregorianToIso(g: GregorianDate): string {
  return `${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}`;
}

export function isoToJalali(iso: string): JalaliDate {
  const parsed = parseIsoDate(iso) ?? {
    gy: new Date().getFullYear(),
    gm: new Date().getMonth() + 1,
    gd: new Date().getDate(),
  };
  return toJalali(parsed.gy, parsed.gm, parsed.gd);
}

export function jalaliToIso(jy: number, jm: number, jd: number): string {
  const g = toGregorian(jy, jm, jd);
  return gregorianToIso(g);
}

export function addDaysIso(iso: string, delta: number): string {
  const p = parseIsoDate(iso);
  if (!p) return getTodayIso();
  const d = new Date(p.gy, p.gm - 1, p.gd);
  d.setDate(d.getDate() + delta);
  return toIsoDate(d);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  if (!a || !b) return 0;
  const utcA = Date.UTC(a.gy, a.gm - 1, a.gd);
  const utcB = Date.UTC(b.gy, b.gm - 1, b.gd);
  return Math.round((utcB - utcA) / 86_400_000);
}

/**
 * Returns Iranian weekday index: 0 = شنبه (Saturday), 6 = جمعه (Friday)
 */
export function getIranianWeekdayIndex(iso: string): number {
  const p = parseIsoDate(iso);
  if (!p) return 0;
  const jsDay = new Date(p.gy, p.gm - 1, p.gd).getDay(); // 0=Sun..6=Sat
  return (jsDay + 1) % 7;
}

export function getJalaliMonthKey(iso: string): string {
  const { jy, jm } = isoToJalali(iso);
  return `${jy}-${pad2(jm)}`;
}

export function shiftJalaliMonth(jy: number, jm: number, delta: number): { jy: number; jm: number } {
  const total = jy * 12 + (jm - 1) + delta;
  const nextJy = Math.floor(total / 12);
  const nextJm = (total % 12 + 12) % 12 + 1;
  return { jy: nextJy, jm: nextJm };
}

export function getJalaliWeekDates(referenceIso: string): string[] {
  const weekdayIdx = getIranianWeekdayIndex(referenceIso);
  const saturdayIso = addDaysIso(referenceIso, -weekdayIdx);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(saturdayIso, i));
}

export interface CalendarGridCell {
  iso: string;
  jalali: JalaliDate;
  gregorian: GregorianDate;
  inCurrentMonth: boolean;
  weekdayIndex: number; // 0=Sat .. 6=Fri
  holiday?: { title: string; official: boolean };
}

export const SOLAR_OCCASIONS: Record<string, { title: string; official: boolean }> = {
  '01-01': { title: 'جشن نوروز', official: true },
  '01-02': { title: 'عید نوروز', official: true },
  '01-03': { title: 'عید نوروز', official: true },
  '01-04': { title: 'عید نوروز', official: true },
  '01-12': { title: 'روز جمهوری اسلامی', official: true },
  '01-13': { title: 'روز طبیعت (سیزده‌بدر)', official: true },
  '01-25': { title: 'روز بزرگداشت عطار نیشابوری', official: false },
  '02-01': { title: 'روز بزرگداشت سعدی', official: false },
  '02-12': { title: 'روز معلم', official: false },
  '02-25': { title: 'روز بزرگداشت فردوسی', official: false },
  '02-28': { title: 'روز بزرگداشت خیام', official: false },
  '03-14': { title: 'رحلت امام خمینی', official: true },
  '03-15': { title: 'قیام ۱۵ خرداد', official: true },
  '04-13': { title: 'جشن تیرگان', official: false },
  '05-14': { title: 'سالروز صدور فرمان مشروطیت', official: false },
  '06-01': { title: 'روز پزشک', official: false },
  '06-05': { title: 'روز داروساز', official: false },
  '07-08': { title: 'روز بزرگداشت مولانا', official: false },
  '07-16': { title: 'جشن مهرگان', official: false },
  '07-20': { title: 'روز بزرگداشت حافظ', official: false },
  '08-13': { title: 'روز دانش‌آموز', official: false },
  '09-16': { title: 'روز دانشجو', official: false },
  '09-25': { title: 'روز پژوهش', official: false },
  '09-30': { title: 'شب یلدا (چله)', official: false },
  '10-10': { title: 'جشن سده', official: false },
  '11-22': { title: 'پیروزی انقلاب اسلامی', official: true },
  '12-05': { title: 'روز مهندس', official: false },
  '12-15': { title: 'روز درختکاری', official: false },
  '12-29': { title: 'روز ملی شدن صنعت نفت', official: true },
};

export function getSolarOccasion(jm: number, jd: number): { title: string; official: boolean } | undefined {
  return SOLAR_OCCASIONS[`${pad2(jm)}-${pad2(jd)}`];
}

export function buildJalaliMonthGrid(jy: number, jm: number): CalendarGridCell[] {
  const firstIso = jalaliToIso(jy, jm, 1);
  const startWeekday = getIranianWeekdayIndex(firstIso); // 0=Sat
  const daysInMonth = jalaliMonthLength(jy, jm);
  const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarGridCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const offset = i - startWeekday;
    const iso = addDaysIso(firstIso, offset);
    const jalali = isoToJalali(iso);
    const gregorian = parseIsoDate(iso)!;
    const inCurrentMonth = jalali.jy === jy && jalali.jm === jm;
    cells.push({
      iso,
      jalali,
      gregorian,
      inCurrentMonth,
      weekdayIndex: i % 7,
      holiday: getSolarOccasion(jalali.jm, jalali.jd),
    });
  }
  return cells;
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function formatDigits(value: string | number, usePersian = true): string {
  const str = String(value);
  if (!usePersian) return str;
  return str.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatNumber(value: number, usePersian = true): string {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
  return formatDigits(formatted.replace(/,/g, '٬'), usePersian);
}

export function formatToman(amount: number, usePersian = true): string {
  return `${formatNumber(amount, usePersian)} تومان`;
}

export function formatJalaliDate(
  iso: string,
  options: { withWeekday?: boolean; withYear?: boolean; persianDigits?: boolean } = {}
): string {
  if (!iso) return 'بدون تاریخ';
  const { withWeekday = false, withYear = true, persianDigits = true } = options;
  const j = isoToJalali(iso);
  const monthName = JALALI_MONTH_NAMES[j.jm - 1];
  const day = formatDigits(j.jd, persianDigits);
  const year = formatDigits(j.jy, persianDigits);
  const weekday = PERSIAN_WEEKDAYS[getIranianWeekdayIndex(iso)];
  const core = withYear ? `${day} ${monthName} ${year}` : `${day} ${monthName}`;
  return withWeekday ? `${weekday}، ${core}` : core;
}

export function formatJalaliNumeric(iso: string, persianDigits = true): string {
  const j = isoToJalali(iso);
  return formatDigits(`${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`, persianDigits);
}

export function formatGregorianShort(iso: string): string {
  const p = parseIsoDate(iso);
  if (!p) return '';
  return `${p.gd} ${GREGORIAN_MONTH_SHORT[p.gm - 1]}`;
}

export function formatGregorianFull(iso: string): string {
  const p = parseIsoDate(iso);
  if (!p) return '';
  return `${p.gd} ${GREGORIAN_MONTH_SHORT[p.gm - 1]} ${p.gy}`;
}

export function getRelativeDayLabel(iso: string, todayIso: string, persianDigits = true): string {
  if (!iso) return 'بدون تاریخ';
  const diff = diffDaysIso(todayIso, iso);
  if (diff === 0) return 'امروز';
  if (diff === 1) return 'فردا';
  if (diff === -1) return 'دیروز';
  if (diff > 1 && diff <= 6) return `${formatDigits(diff, persianDigits)} روز دیگر`;
  if (diff < -1 && diff >= -6) return `${formatDigits(Math.abs(diff), persianDigits)} روز پیش`;
  return formatJalaliDate(iso, { withYear: false, persianDigits });
}
