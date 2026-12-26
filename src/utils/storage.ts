import type { AppData, AppSettings, EnabledFeatures } from '../types/app';
import { normalizePriority } from './analytics';
import {
  addDaysIso,
  getJalaliMonthKey,
  getTodayIso,
  isoToJalali,
  jalaliToIso,
  shiftJalaliMonth,
} from './jalali';

export const STORAGE_KEY = 'rooznegar_life_os_v1';

export const DEFAULT_ENABLED_FEATURES: EnabledFeatures = {
  calendar: true,
  tasks: true,
  habits: true,
  finance: true,
  goals: true,
  notes: true,
  focus: true,
  wellness: true,
};

export const DEFAULT_SETTINGS: AppSettings = {
  userName: 'سارا محمدی',
  theme: 'light',
  persianDigits: true,
  dailyWaterGoal: 8,
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  soundEnabled: true,
  enabledFeatures: { ...DEFAULT_ENABLED_FEATURES },
  customCategories: [],
};

function daysAgoList(today: string, offsets: number[]): string[] {
  return offsets.map((n) => addDaysIso(today, -n));
}

export function createSeedData(today = getTodayIso()): AppData {
  const monthKey = getJalaliMonthKey(today);
  const todayJ = isoToJalali(today);
  const day1ThisMonth = jalaliToIso(todayJ.jy, todayJ.jm, 1);
  const day2ThisMonth = todayJ.jd >= 2 ? jalaliToIso(todayJ.jy, todayJ.jm, 2) : today;
  const prev1 = shiftJalaliMonth(todayJ.jy, todayJ.jm, -1);
  const prev2 = shiftJalaliMonth(todayJ.jy, todayJ.jm, -2);
  const prev3 = shiftJalaliMonth(todayJ.jy, todayJ.jm, -3);
  const prev4 = shiftJalaliMonth(todayJ.jy, todayJ.jm, -4);
  const prev5 = shiftJalaliMonth(todayJ.jy, todayJ.jm, -5);
  const nowIso = new Date().toISOString();

  return {
    version: 1,
    tasks: [
      {
        id: 't-1',
        title: 'نهایی‌کردن گزارش عملکرد فصل پاییز',
        description: 'بررسی شاخص‌های کلیدی و آماده‌سازی فایل ارائه برای جلسه مدیران.',
        dueDate: today,
        dueTime: '14:00',
        priority: 'p1',
        status: 'in_progress',
        category: 'work',
        project: 'پروژه آفتاب',
        recurrence: 'none',
        subtasks: [
          { id: 'st-1', title: 'جمع‌آوری آمار فروش ماهانه', done: true },
          { id: 'st-2', title: 'طراحی نمودارهای مقایسه‌ای', done: true },
          { id: 'st-3', title: 'ارسال پیش‌نویس برای تیم', done: false },
        ],
        createdAt: nowIso,
      },
      {
        id: 't-2',
        title: 'خرید میوه، سبزیجات و اقلام هفتگی خانه',
        description: 'سیب، موز، اسفناج تازه، نان سنگک و لبنیات.',
        dueDate: today,
        dueTime: '18:30',
        priority: 'p2',
        status: 'todo',
        category: 'home',
        project: 'خرید خانه',
        recurrence: 'weekly',
        recurrenceRule: { type: 'weekly', interval: 1, weekdays: [5], times: ['18:30'] },
        subtasks: [
          { id: 'st-4', title: 'نان سنگک و پنیر', done: false },
          { id: 'st-5', title: 'میوه فصل و گردو', done: false },
        ],
        createdAt: nowIso,
      },
      {
        id: 't-3',
        title: 'تماس با دندانپزشک برای وقت چکاپ',
        description: 'هماهنگی برای شنبه یا دوشنبه آینده ساعت صبح.',
        dueDate: today,
        dueTime: '11:00',
        priority: 'p3',
        status: 'todo',
        category: 'health',
        project: 'سلامتی',
        recurrence: 'none',
        subtasks: [],
        createdAt: nowIso,
      },
      {
        id: 't-4',
        title: 'مرور ۳۰ دقیقه کتاب «عادت‌های اتمی»',
        description: 'فصل چهارم و یادداشت‌برداری از نکات کلیدی.',
        dueDate: today,
        dueTime: '21:00',
        priority: 'p4',
        status: 'done',
        category: 'learning',
        project: 'مطالعه',
        recurrence: 'daily',
        recurrenceRule: { type: 'daily', interval: 1, times: ['21:00'] },
        subtasks: [],
        createdAt: nowIso,
        completedAt: nowIso,
      },
      {
        id: 't-5',
        title: 'پرداخت قبض اینترنت و شارژ ساختمان',
        description: 'ثبت رسید پرداخت در بخش مالی روزنگار.',
        dueDate: addDaysIso(today, 1),
        priority: 'p2',
        status: 'todo',
        category: 'finance',
        project: 'امور مالی',
        recurrence: 'monthly',
        recurrenceRule: { type: 'monthly', interval: 1, monthDays: [1] },
        subtasks: [],
        createdAt: nowIso,
      },
      {
        id: 't-6',
        title: 'برنامه‌ریزی سفر آخر هفته به شمال',
        description: 'بررسی اقامتگاه، وضعیت آب‌وهوا و لیست وسایل.',
        dueDate: addDaysIso(today, 3),
        priority: 'p3',
        status: 'in_progress',
        category: 'personal',
        project: 'سفر',
        recurrence: 'none',
        subtasks: [
          { id: 'st-6', title: 'رزرو اقامتگاه بومگردی', done: true },
          { id: 'st-7', title: 'چک‌کردن فشار باد لاستیک‌ها', done: false },
        ],
        createdAt: nowIso,
      },
      {
        id: 't-7',
        title: 'مرتب‌سازی فایل‌ها و بکاپ لپ‌تاپ',
        description: 'پاکسازی پوشه دانلودها و انتقال عکس‌ها به هارد اکسترنال.',
        dueDate: addDaysIso(today, 5),
        priority: 'p5',
        status: 'todo',
        category: 'personal',
        project: 'نظم شخصی',
        recurrence: 'monthly',
        recurrenceRule: { type: 'monthly', interval: 1, monthDays: [15] },
        subtasks: [],
        createdAt: nowIso,
      },
      {
        id: 't-8',
        title: 'پیگیری تمدید بیمه خودرو',
        description: 'مقایسه قیمت دو شرکت بیمه قبل از سررسید.',
        dueDate: addDaysIso(today, -1),
        priority: 'p1',
        status: 'todo',
        category: 'finance',
        project: 'امور مالی',
        recurrence: 'yearly',
        recurrenceRule: { type: 'yearly', interval: 1, yearMonths: [todayJ.jm], monthDays: [todayJ.jd] },
        subtasks: [],
        createdAt: nowIso,
      },
    ],
    events: [
      {
        id: 'ev-1',
        title: 'جلسه هفتگی تیم طراحی و محصول',
        date: today,
        startTime: '10:00',
        endTime: '11:15',
        location: 'اتاق جلسه طبقه ۳ / گوگل میت',
        description: 'بررسی اسپرینت جدید و تقسیم وظایف.',
        category: 'meeting',
      },
      {
        id: 'ev-2',
        title: 'تمرین پیاده‌روی سریع در پارک',
        date: today,
        startTime: '17:00',
        endTime: '17:45',
        location: 'پارک ملت',
        description: '۴۵ دقیقه هوازی سبک.',
        category: 'health',
      },
      {
        id: 'ev-3',
        title: 'شام خانوادگی منزل مادر',
        date: addDaysIso(today, 1),
        startTime: '20:00',
        endTime: '22:30',
        location: 'منزل مادری',
        description: 'دورهمی آخر هفته.',
        category: 'family',
      },
      {
        id: 'ev-4',
        title: 'تولد مینا',
        date: addDaysIso(today, 4),
        startTime: '19:00',
        endTime: '21:30',
        location: 'کافه گالری',
        description: 'تهیه هدیه و کارت تبریک.',
        category: 'birthday',
      },
      {
        id: 'ev-5',
        title: 'مهلت ارسال پروپوزال مشتری جدید',
        date: addDaysIso(today, 6),
        startTime: '16:00',
        endTime: '17:00',
        description: 'ارسال نسخه نهایی PDF و زمان‌بندی اجرا.',
        category: 'deadline',
      },
    ],
    habits: [
      {
        id: 'h-1',
        title: 'مطالعه روزانه',
        description: 'حداقل ۲۰ صفحه کتاب غیرداستانی',
        category: 'learning',
        targetPerWeek: 7,
        unit: 'صفحه',
        targetAmount: 20,
        reminderTime: '21:30',
        completedDates: daysAgoList(today, [
          0, 1, 2, 3, 4, 6, 7, 9, 10, 11, 13, 14, 16, 17, 18, 20, 21, 23, 24, 26, 28, 30, 31, 33,
          35, 38, 40, 42, 44,
        ]),
        createdAt: nowIso,
      },
      {
        id: 'h-2',
        title: 'ورزش و کشش صبحگاهی',
        description: '۳۰ دقیقه تمرین بدنی یا پیاده‌روی',
        category: 'health',
        targetPerWeek: 5,
        unit: 'دقیقه',
        targetAmount: 30,
        reminderTime: '07:30',
        completedDates: daysAgoList(today, [
          1, 2, 4, 5, 8, 9, 11, 12, 15, 17, 19, 22, 24, 26, 29, 32, 36, 39, 43,
        ]),
        createdAt: nowIso,
      },
      {
        id: 'h-3',
        title: 'مدیتیشن و تنفس عمیق',
        description: '۱۰ دقیقه آرامش ذهنی پیش از شروع کار',
        category: 'personal',
        targetPerWeek: 6,
        unit: 'دقیقه',
        targetAmount: 10,
        reminderTime: '08:00',
        completedDates: daysAgoList(today, [
          0, 1, 2, 4, 5, 6, 7, 10, 11, 13, 15, 18, 19, 21, 25, 27, 29, 34, 37, 41,
        ]),
        createdAt: nowIso,
      },
      {
        id: 'h-4',
        title: 'ثبت هزینه‌های روزانه',
        description: 'مرور و ثبت تمام تراکنش‌های مالی روز',
        category: 'finance',
        targetPerWeek: 7,
        unit: 'مرتبه',
        targetAmount: 1,
        reminderTime: '22:00',
        completedDates: daysAgoList(today, [
          0, 1, 3, 4, 5, 7, 8, 9, 10, 12, 14, 16, 17, 20, 22, 23, 27, 30, 31, 35, 39, 40,
        ]),
        createdAt: nowIso,
      },
      {
        id: 'h-5',
        title: 'تمرین زبان انگلیسی',
        description: 'پادکست و مرور لغات جدید',
        category: 'learning',
        targetPerWeek: 5,
        unit: 'دقیقه',
        targetAmount: 20,
        reminderTime: '19:30',
        completedDates: daysAgoList(today, [
          2, 3, 6, 7, 10, 13, 16, 19, 23, 26, 28, 33, 36, 41, 45,
        ]),
        createdAt: nowIso,
      },
    ],
    wellnessLogs: {
      [today]: { date: today, waterGlasses: 5, sleepHours: 7.5, mood: 'good' },
      [addDaysIso(today, -1)]: { date: addDaysIso(today, -1), waterGlasses: 7, sleepHours: 7, mood: 'great' },
      [addDaysIso(today, -2)]: { date: addDaysIso(today, -2), waterGlasses: 6, sleepHours: 6.5, mood: 'neutral' },
      [addDaysIso(today, -3)]: { date: addDaysIso(today, -3), waterGlasses: 8, sleepHours: 8, mood: 'great' },
      [addDaysIso(today, -4)]: { date: addDaysIso(today, -4), waterGlasses: 4, sleepHours: 6, mood: 'tired' },
    },
    transactions: [
      {
        id: 'tx-1',
        title: 'دریافت حقوق ماهانه',
        type: 'income',
        amount: 38000000,
        category: 'salary',
        date: day1ThisMonth,
        note: 'واریز حقوق اصلی',
      },
      {
        id: 'tx-2',
        title: 'پروژه مشاوره طراحی رابط کاربری',
        type: 'income',
        amount: 12500000,
        category: 'freelance',
        date: day2ThisMonth,
        note: 'پیش‌پرداخت فاز اول',
      },
      {
        id: 'tx-3',
        title: 'خرید سوپرمارکت و میوه',
        type: 'expense',
        amount: 2450000,
        category: 'food',
        date: today,
        note: 'خرید هفتگی',
      },
      {
        id: 'tx-4',
        title: 'کافه و ناهار کاری',
        type: 'expense',
        amount: 1680000,
        category: 'food',
        date: day1ThisMonth,
      },
      {
        id: 'tx-5',
        title: 'شارژ ساختمان و اینترنت فیبرنوری',
        type: 'expense',
        amount: 1750000,
        category: 'bills',
        date: day1ThisMonth,
      },
      {
        id: 'tx-6',
        title: 'اسنپ و بنزین هفته',
        type: 'expense',
        amount: 920000,
        category: 'transport',
        date: day2ThisMonth,
      },
      {
        id: 'tx-7',
        title: 'خرید کتاب و دوره آنلاین',
        type: 'expense',
        amount: 1850000,
        category: 'education',
        date: day1ThisMonth,
      },
      {
        id: 'tx-8',
        title: 'اجاره خانه',
        type: 'expense',
        amount: 14500000,
        category: 'housing',
        date: day1ThisMonth,
      },
      {
        id: 'tx-9',
        title: 'بلیط سینما و دورهمی',
        type: 'expense',
        amount: 1100000,
        category: 'entertainment',
        date: day2ThisMonth,
      },
      { id: 'tx-p1i', title: 'درآمد ماه گذشته', type: 'income', amount: 46000000, category: 'salary', date: jalaliToIso(prev1.jy, prev1.jm, 10) },
      { id: 'tx-p1e', title: 'هزینه‌های ماه گذشته', type: 'expense', amount: 28500000, category: 'housing', date: jalaliToIso(prev1.jy, prev1.jm, 12) },
      { id: 'tx-p2i', title: 'درآمد دو ماه پیش', type: 'income', amount: 44000000, category: 'salary', date: jalaliToIso(prev2.jy, prev2.jm, 10) },
      { id: 'tx-p2e', title: 'هزینه‌های دو ماه پیش', type: 'expense', amount: 26200000, category: 'housing', date: jalaliToIso(prev2.jy, prev2.jm, 15) },
      { id: 'tx-p3i', title: 'درآمد سه ماه پیش', type: 'income', amount: 41500000, category: 'salary', date: jalaliToIso(prev3.jy, prev3.jm, 10) },
      { id: 'tx-p3e', title: 'هزینه‌های سه ماه پیش', type: 'expense', amount: 29800000, category: 'housing', date: jalaliToIso(prev3.jy, prev3.jm, 14) },
      { id: 'tx-p4i', title: 'درآمد چهار ماه پیش', type: 'income', amount: 39000000, category: 'salary', date: jalaliToIso(prev4.jy, prev4.jm, 10) },
      { id: 'tx-p4e', title: 'هزینه‌های چهار ماه پیش', type: 'expense', amount: 24900000, category: 'housing', date: jalaliToIso(prev4.jy, prev4.jm, 18) },
      { id: 'tx-p5i', title: 'درآمد پنج ماه پیش', type: 'income', amount: 42000000, category: 'salary', date: jalaliToIso(prev5.jy, prev5.jm, 10) },
      { id: 'tx-p5e', title: 'هزینه‌های پنج ماه پیش', type: 'expense', amount: 27400000, category: 'housing', date: jalaliToIso(prev5.jy, prev5.jm, 11) },
    ],
    budgets: [
      { category: 'food', limit: 7500000 },
      { category: 'housing', limit: 15000000 },
      { category: 'transport', limit: 2500000 },
      { category: 'education', limit: 2000000 },
      { category: 'entertainment', limit: 2500000 },
      { category: 'bills', limit: 2000000 },
    ],
    recurringBills: [
      {
        id: 'rb-1',
        title: 'اجاره ماهانه آپارتمان',
        amount: 14500000,
        category: 'housing',
        dueDayOfJalaliMonth: 1,
        paidMonths: [monthKey],
      },
      {
        id: 'rb-2',
        title: 'اینترنت فیبرنوری',
        amount: 550000,
        category: 'bills',
        dueDayOfJalaliMonth: 10,
        paidMonths: [],
      },
      {
        id: 'rb-3',
        title: 'شهریه باشگاه ورزشی',
        amount: 1800000,
        category: 'health',
        dueDayOfJalaliMonth: 15,
        paidMonths: [],
      },
    ],
    notes: [
      {
        id: 'n-1',
        title: 'ایده‌های بهینه‌سازی برنامه روزانه',
        content:
          '۱. شروع روز با ۹۰ دقیقه کار عمیق بدون چک‌کردن شبکه‌های اجتماعی.\n۲. دسته‌بندی پیام‌ها و ایمیل‌ها فقط در دو بازه ۱۲ و ۱۷.\n۳. آماده‌کردن لیست سه کار اصلی فردا شب قبل از خواب.',
        folder: 'ideas',
        tags: ['بهره‌وری', 'برنامه‌ریزی'],
        pinned: true,
        updatedAt: nowIso,
        date: today,
      },
      {
        id: 'n-2',
        title: 'لیست کتاب‌های فصل زمستان',
        content:
          '- عادت‌های اتمی (جیمز کلیر)\n- کار عمیق (کال نیوپورت)\n- ملت عشق (الیف شافاک)\n- روان‌شناسی پول (مورگان هاوزل)',
        folder: 'lists',
        tags: ['کتاب', 'مطالعه'],
        pinned: false,
        updatedAt: nowIso,
        date: addDaysIso(today, -1),
      },
      {
        id: 'n-3',
        title: 'جمع‌بندی جلسه طراحی',
        content:
          'تاکید بر سادگی رابط کاربری در نسخه موبایل، افزایش خوانایی فونت فارسی و بهبود سرعت دسترسی به تقویم شمسی. تا آخر هفته نمونه اولیه بازبینی می‌شود.',
        folder: 'work',
        tags: ['جلسه', 'طراحی'],
        pinned: false,
        updatedAt: nowIso,
        date: addDaysIso(today, -2),
      },
    ],
    journalEntries: {
      [today]: {
        date: today,
        gratitude: [
          'سلامتی خانواده و آرامش خانه',
          'پیشرفت خوب در گزارش فصلی',
          'یک فنجان چای تازه در هوای خنک',
        ],
        highlight: 'توانستم قبل از ظهر بخش اصلی کارهای عمیق امروز را تمام کنم.',
        tomorrowFocus: 'شروع ورزش صبحگاهی و هماهنگی با دندانپزشک.',
        freeform: 'امروز تمرکز خوبی داشتم و احساس کنترل بیشتری روی زمانم می‌کنم.',
        updatedAt: nowIso,
      },
    },
    goals: [
      {
        id: 'g-1',
        title: 'مطالعه ۱۲ کتاب در سال جاری',
        description: 'هر ماه یک کتاب تخصصی یا توسعه فردی به همراه یادداشت خلاصه.',
        category: 'learning',
        targetDate: addDaysIso(today, 90),
        milestones: [
          { id: 'm-1', title: 'اتمام کتاب سوم فصل پاییز', done: true },
          { id: 'm-2', title: 'خلاصه‌نویسی نکات کلیدی در بخش یادداشت‌ها', done: true },
          { id: 'm-3', title: 'شروع کتاب «کار عمیق»', done: false },
          { id: 'm-4', title: 'خواندن ۱۵۰ صفحه اول کتاب روان‌شناسی پول', done: false },
        ],
        createdAt: nowIso,
      },
      {
        id: 'g-2',
        title: 'ایجاد صندوق اضطراری ۶ ماهه',
        description: 'پس‌انداز منظم ۲۰ درصد از درآمد ماهانه تا رسیدن به سقف هدف.',
        category: 'finance',
        targetDate: addDaysIso(today, 150),
        milestones: [
          { id: 'm-5', title: 'رسیدن به ۲ ماه هزینه زندگی', done: true },
          { id: 'm-6', title: 'رسیدن به ۴ ماه هزینه زندگی', done: false },
          { id: 'm-7', title: 'تکمیل سقف ۶ ماهه', done: false },
        ],
        createdAt: nowIso,
      },
      {
        id: 'g-3',
        title: 'تثبیت روتین ورزش ۴ روز در هفته',
        description: 'ترکیب پیاده‌روی سریع و تمرینات قدرتی در خانه یا باشگاه.',
        category: 'health',
        targetDate: addDaysIso(today, 60),
        milestones: [
          { id: 'm-8', title: 'پایبندی دو هفته پیوسته', done: true },
          { id: 'm-9', title: 'رسیدن به ۴۰ دقیقه تمرین در هر جلسه', done: false },
          { id: 'm-10', title: 'ثبت رکورد ۱۰۰ هزار قدم هفتگی', done: false },
        ],
        createdAt: nowIso,
      },
    ],
    focusSessions: [
      {
        id: 'fs-1',
        date: today,
        durationMinutes: 25,
        mode: 'focus',
        taskId: 't-1',
        taskTitle: 'نهایی‌کردن گزارش عملکرد فصل پاییز',
        completedAt: nowIso,
      },
      {
        id: 'fs-2',
        date: today,
        durationMinutes: 25,
        mode: 'focus',
        taskId: 't-1',
        taskTitle: 'نهایی‌کردن گزارش عملکرد فصل پاییز',
        completedAt: nowIso,
      },
      {
        id: 'fs-3',
        date: addDaysIso(today, -1),
        durationMinutes: 25,
        mode: 'focus',
        taskId: 't-4',
        taskTitle: 'مرور ۳۰ دقیقه کتاب «عادت‌های اتمی»',
        completedAt: nowIso,
      },
    ],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tasks)) {
      return createSeedData();
    }
    const migratedTasks = parsed.tasks.map((t) => ({
      ...t,
      priority: normalizePriority(t.priority),
      recurrence: t.recurrenceRule?.type ?? t.recurrence ?? 'none',
    }));
    return {
      ...createSeedData(),
      ...parsed,
      tasks: migratedTasks,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        enabledFeatures: {
          ...DEFAULT_ENABLED_FEATURES,
          ...(parsed.settings?.enabledFeatures ?? {}),
        },
        customCategories: Array.isArray(parsed.settings?.customCategories)
          ? parsed.settings.customCategories
          : [],
      },
    };
  } catch {
    return createSeedData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
