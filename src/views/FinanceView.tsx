import { useState, type FormEvent } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AppData,
  CategoryBudget,
  FinanceCategory,
  RecurringBill,
  Transaction,
  TransactionType,
} from '../types/app';
import {
  EXPENSE_CATEGORIES,
  FINANCE_CATEGORY_LABELS,
  INCOME_CATEGORIES,
  computeMonthlyFinanceSummary,
  computeSixMonthTrend,
  generateId,
} from '../utils/analytics';
import {
  JALALI_MONTH_NAMES,
  formatDigits,
  formatJalaliDate,
  formatNumber,
  getJalaliMonthKey,
  isoToJalali,
  pad2,
  shiftJalaliMonth,
} from '../utils/jalali';
import { JalaliDateInput } from '../components/JalaliDateInput';
import { Modal } from '../components/Modal';

interface FinanceViewProps {
  data: AppData;
  todayIso: string;
  onSaveTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onSaveBudget: (budget: CategoryBudget) => void;
  onToggleBillPaid: (billId: string, monthKey: string) => void;
  onSaveBill: (bill: RecurringBill) => void;
  onDeleteBill: (billId: string) => void;
}

export function FinanceView({
  data,
  todayIso,
  onSaveTransaction,
  onDeleteTransaction,
  onSaveBudget,
  onToggleBillPaid,
  onSaveBill,
  onDeleteBill,
}: FinanceViewProps) {
  const pd = data.settings.persianDigits;
  const todayJ = isoToJalali(todayIso);

  const [viewMonth, setViewMonth] = useState({ jy: todayJ.jy, jm: todayJ.jm });
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [search, setSearch] = useState('');

  // Transaction Modal
  const [txOpen, setTxOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [txTitle, setTxTitle] = useState('');
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState<FinanceCategory>('food');
  const [txDate, setTxDate] = useState(todayIso);
  const [txNote, setTxNote] = useState('');
  const [txError, setTxError] = useState('');

  // Budget Modal
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetCat, setBudgetCat] = useState<FinanceCategory>('food');
  const [budgetLimit, setBudgetLimit] = useState('');

  // Bill Modal
  const [billOpen, setBillOpen] = useState(false);
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDay, setBillDay] = useState('1');

  const monthKey = `${viewMonth.jy}-${pad2(viewMonth.jm)}`;
  const summary = computeMonthlyFinanceSummary(data.transactions, data.budgets, monthKey);
  const trend = computeSixMonthTrend(data.transactions, monthKey);
  const maxTrendValue = Math.max(
    1,
    ...trend.map((t) => Math.max(t.income, t.expense))
  );

  const visibleTx = [...data.transactions]
    .filter((tx) => getJalaliMonthKey(tx.date) === monthKey)
    .filter((tx) => (typeFilter === 'all' ? true : tx.type === typeFilter))
    .filter((tx) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        tx.title.toLowerCase().includes(q) ||
        FINANCE_CATEGORY_LABELS[tx.category].includes(q)
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  function openNewTx(defaultType: TransactionType = 'expense') {
    setEditingTx(null);
    setTxTitle('');
    setTxType(defaultType);
    setTxAmount('');
    setTxCategory(defaultType === 'income' ? 'salary' : 'food');
    setTxDate(todayIso);
    setTxNote('');
    setTxError('');
    setTxOpen(true);
  }

  function openEditTx(tx: Transaction) {
    setEditingTx(tx);
    setTxTitle(tx.title);
    setTxType(tx.type);
    setTxAmount(String(tx.amount));
    setTxCategory(tx.category);
    setTxDate(tx.date);
    setTxNote(tx.note ?? '');
    setTxError('');
    setTxOpen(true);
  }

  function submitTx(e: FormEvent) {
    e.preventDefault();
    const num = Number(txAmount);
    if (!txTitle.trim()) {
      setTxError('عنوان رو بنویس.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setTxError('یه مبلغ درست (بیشتر از صفر) بنویس.');
      return;
    }
    onSaveTransaction({
      id: editingTx?.id ?? generateId('tx'),
      title: txTitle.trim(),
      type: txType,
      amount: Math.round(num),
      category: txCategory,
      date: txDate,
      note: txNote.trim() || undefined,
    });
    setTxOpen(false);
  }

  function submitBudget(e: FormEvent) {
    e.preventDefault();
    const num = Number(budgetLimit);
    if (!Number.isFinite(num) || num <= 0) return;
    onSaveBudget({ category: budgetCat, limit: Math.round(num) });
    setBudgetOpen(false);
  }

  function submitBill(e: FormEvent) {
    e.preventDefault();
    const num = Number(billAmount);
    const day = Number(billDay);
    if (!billTitle.trim() || !Number.isFinite(num) || num <= 0) return;
    onSaveBill({
      id: generateId('rb'),
      title: billTitle.trim(),
      amount: Math.round(num),
      category: 'bills',
      dueDayOfJalaliMonth: Math.max(1, Math.min(30, day || 1)),
      paidMonths: [],
    });
    setBillTitle('');
    setBillAmount('');
    setBillDay('1');
    setBillOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            خرج و دخل
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftJalaliMonth(m.jy, m.jm, -1))}
              aria-label="ماه قبل"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {JALALI_MONTH_NAMES[viewMonth.jm - 1]} {formatDigits(viewMonth.jy, pd)}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftJalaliMonth(m.jy, m.jm, 1))}
              aria-label="ماه بعد"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openNewTx('income')}
            className="btn-3d-secondary min-h-[40px] whitespace-nowrap rounded-xl px-4 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
          >
            + ثبت درآمد
          </button>
          <button
            type="button"
            onClick={() => openNewTx('expense')}
            className="btn-3d-primary flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            ثبت هزینه
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="surface-3d rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">پول اومده</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatNumber(summary.income, pd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">تومان</div>
        </div>
        <div className="surface-3d rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">خرج این ماه</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums text-red-600 dark:text-red-400">
            {formatNumber(summary.expense, pd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">تومان</div>
        </div>
        <div className="surface-3d rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">مونده</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums text-slate-900 dark:text-slate-50">
            {formatNumber(summary.net, pd)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">تومان</div>
        </div>
        <div className="surface-3d rounded-2xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">چقدر مونده؟</div>
          <div className="mt-1 text-xl font-extrabold tabular-nums text-teal-700 dark:text-teal-400">
            {formatDigits(summary.savingsRate, pd)}٪
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">از کل درآمد</div>
        </div>
      </section>

      {/* Trend Chart + Category Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="surface-3d rounded-3xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              روند ۶ ماه اخیر (درآمد در برابر هزینه)
            </h2>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <span className="bar-3d-income h-2.5 w-2.5 rounded-sm" />
                درآمد
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="bar-3d-expense h-2.5 w-2.5 rounded-sm" />
                هزینه
              </span>
            </div>
          </div>

          <div className="mt-6 grid h-48 grid-cols-6 items-end gap-3">
            {trend.map((item) => {
              const incH = Math.round((item.income / maxTrendValue) * 100);
              const expH = Math.round((item.expense / maxTrendValue) * 100);
              return (
                <div key={item.monthKey} className="flex h-full flex-col items-center justify-end gap-2">
                  <div className="flex h-36 w-full items-end justify-center gap-1.5">
                    <div
                      title={`درآمد ${JALALI_MONTH_NAMES[item.jm - 1]}: ${formatNumber(item.income, pd)} تومان`}
                      className="bar-3d-income w-4 rounded-t-md transition-all duration-300"
                      style={{ height: `${Math.max(item.income > 0 ? 4 : 0, incH)}%` }}
                    />
                    <div
                      title={`هزینه ${JALALI_MONTH_NAMES[item.jm - 1]}: ${formatNumber(item.expense, pd)} تومان`}
                      className="bar-3d-expense w-4 rounded-t-md transition-all duration-300"
                      style={{ height: `${Math.max(item.expense > 0 ? 4 : 0, expH)}%` }}
                    />
                  </div>
                  <span className="whitespace-nowrap text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {JALALI_MONTH_NAMES[item.jm - 1]}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="surface-3d rounded-3xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              حد خرج ماهانه
            </h2>
            <button
              type="button"
              onClick={() => {
                setBudgetCat('food');
                setBudgetLimit(
                  String(data.budgets.find((b) => b.category === 'food')?.limit ?? 5000000)
                );
                setBudgetOpen(true);
              }}
              className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              تعیین حد خرج
            </button>
          </div>
          <div className="mt-4 space-y-3.5">
            {summary.budgetStatuses.map((b) => (
              <div key={b.category}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {FINANCE_CATEGORY_LABELS[b.category]}
                  </span>
                  <span
                    className={`tabular-nums ${
                      b.status === 'over'
                        ? 'font-semibold text-red-600 dark:text-red-400'
                        : b.status === 'warning'
                          ? 'font-semibold text-amber-700 dark:text-amber-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {formatNumber(b.spent, pd)} از {formatNumber(b.limit, pd)}
                    {b.status === 'over' ? ' (از حد گذشته)' : b.status === 'warning' ? ' (نزدیک به حد)' : ''}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      b.status === 'over'
                        ? 'bg-red-600 dark:bg-red-400'
                        : b.status === 'warning'
                          ? 'bg-amber-500 dark:bg-amber-400'
                          : 'bg-teal-700 dark:bg-teal-400'
                    }`}
                    style={{ width: `${Math.min(100, b.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Transactions Ledger + Recurring Bills */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="surface-3d overflow-hidden rounded-3xl lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              لیست خرج و دخل
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="جست‌وجو در خرج و دخل"
                placeholder="جست‌وجو..."
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <div className="flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                {(
                  [
                    { id: 'all', label: 'همه' },
                    { id: 'income', label: 'درآمد' },
                    { id: 'expense', label: 'هزینه' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTypeFilter(t.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                      typeFilter === t.id
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {visibleTx.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              این ماه چیزی ثبت نشده.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-right text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="px-5 py-2.5 font-semibold">عنوان</th>
                    <th className="px-3 py-2.5 font-semibold">دسته</th>
                    <th className="px-3 py-2.5 font-semibold">تاریخ</th>
                    <th className="px-3 py-2.5 text-left font-semibold">مبلغ (تومان)</th>
                    <th className="w-20 px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleTx.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                        {tx.title}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {FINANCE_CATEGORY_LABELS[tx.category]}
                      </td>
                      <td className="px-3 py-3 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatJalaliDate(tx.date, { withYear: false, persianDigits: pd })}
                      </td>
                      <td
                        dir="ltr"
                        className={`px-3 py-3 text-left font-semibold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '−'}
                        {formatNumber(tx.amount, pd)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditTx(tx)}
                            aria-label={`ویرایش ${tx.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx)}
                            aria-label={`حذف ${tx.title}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="surface-3d rounded-3xl p-5 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              قبض‌ها و قسط‌ها
            </h2>
            <button
              type="button"
              onClick={() => setBillOpen(true)}
              className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
            >
              + افزودن
            </button>
          </div>
          {data.recurringBills.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              هنوز قبض یا قسطی اضافه نکردی.
            </div>
          ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.recurringBills.map((bill) => {
              const paid = bill.paidMonths.includes(monthKey);
              return (
                <li key={bill.id} className="flex items-center justify-between gap-2 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onToggleBillPaid(bill.id, monthKey)}
                      aria-label={paid ? `برگردوندن پرداخت ${bill.title}` : `پرداخت شد: ${bill.title}`}
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                        paid
                          ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-slate-950'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {paid && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </button>
                    <div className="min-w-0">
                      <div
                        className={`truncate text-sm font-medium ${
                          paid
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {bill.title}
                      </div>
                      <div className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        موعد: روز {formatDigits(bill.dueDayOfJalaliMonth, pd)} ماه ·{' '}
                        {formatNumber(bill.amount, pd)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteBill(bill.id)}
                    aria-label={`حذف قبض ${bill.title}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
          )}
        </section>
      </div>

      {/* Transaction Modal */}
      <Modal
        open={txOpen}
        onClose={() => setTxOpen(false)}
        title={editingTx ? 'ویرایش' : 'ثبت خرج یا درآمد'}
      >
        <form onSubmit={submitTx} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setTxType('expense');
                if (!EXPENSE_CATEGORIES.includes(txCategory)) setTxCategory('food');
              }}
              className={`min-h-[38px] rounded-md text-xs font-semibold ${
                txType === 'expense'
                  ? 'bg-white text-red-600 shadow-sm dark:bg-slate-700 dark:text-red-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              هزینه
            </button>
            <button
              type="button"
              onClick={() => {
                setTxType('income');
                if (!INCOME_CATEGORIES.includes(txCategory)) setTxCategory('salary');
              }}
              className={`min-h-[38px] rounded-md text-xs font-semibold ${
                txType === 'income'
                  ? 'bg-white text-emerald-700 shadow-sm dark:bg-slate-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              درآمد
            </button>
          </div>

          <div>
            <label htmlFor="tx-title" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              عنوان *
            </label>
            <input
              id="tx-title"
              type="text"
              value={txTitle}
              onChange={(e) => {
                setTxTitle(e.target.value);
                if (txError) setTxError('');
              }}
              placeholder="مثلاً: خرید سوپرمارکت یا واریز حقوق"
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-amount" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                مبلغ (تومان) *
              </label>
              <input
                id="tx-amount"
                type="number"
                min={1}
                value={txAmount}
                onChange={(e) => {
                  setTxAmount(e.target.value);
                  if (txError) setTxError('');
                }}
                placeholder="مثلاً: 500000"
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="tx-cat" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                دسته‌بندی
              </label>
              <select
                id="tx-cat"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value as FinanceCategory)}
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {(txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c}>
                    {FINANCE_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <JalaliDateInput
            id="tx-date"
            label="تاریخ (شمسی)"
            value={txDate}
            onChange={setTxDate}
            allowClear={false}
            persianDigits={pd}
          />

          {txError && <p className="text-xs text-red-600 dark:text-red-400">{txError}</p>}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setTxOpen(false)}
              className="min-h-[42px] rounded-lg border border-slate-200 px-4 text-sm font-medium dark:border-slate-700 dark:text-slate-200"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950"
            >
              {editingTx ? 'ذخیره' : 'ثبت کن'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Budget Modal */}
      <Modal open={budgetOpen} onClose={() => setBudgetOpen(false)} title="تعیین حد خرج ماهانه" maxWidth="sm">
        <form onSubmit={submitBudget} className="space-y-4">
          <div>
            <label htmlFor="budget-cat" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              دسته خرج
            </label>
            <select
              id="budget-cat"
              value={budgetCat}
              onChange={(e) => {
                const c = e.target.value as FinanceCategory;
                setBudgetCat(c);
                const existing = data.budgets.find((b) => b.category === c);
                setBudgetLimit(existing ? String(existing.limit) : '');
              }}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {FINANCE_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="budget-limit" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              حداکثر در ماه (تومان)
            </label>
            <input
              id="budget-limit"
              type="number"
              min={1}
              value={budgetLimit}
              onChange={(e) => setBudgetLimit(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBudgetOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-200 px-4 text-sm dark:border-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white dark:bg-teal-500 dark:text-slate-950"
            >
              ذخیره
            </button>
          </div>
        </form>
      </Modal>

      {/* Recurring Bill Modal */}
      <Modal open={billOpen} onClose={() => setBillOpen(false)} title="اضافه کردن قبض یا قسط" maxWidth="sm">
        <form onSubmit={submitBill} className="space-y-4">
          <input
            type="text"
            value={billTitle}
            onChange={(e) => setBillTitle(e.target.value)}
            placeholder="عنوان (مثلاً: شارژ ساختمان)"
            aria-label="عنوان قبض"
            className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min={1}
              value={billAmount}
              onChange={(e) => setBillAmount(e.target.value)}
              placeholder="مبلغ (تومان)"
              aria-label="مبلغ قبض"
              className="min-h-[42px] rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="number"
              min={1}
              max={30}
              value={billDay}
              onChange={(e) => setBillDay(e.target.value)}
              placeholder="روز پرداخت (۱ تا ۳۰)"
              aria-label="روز پرداخت ماه شمسی"
              className="min-h-[42px] rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBillOpen(false)}
              className="min-h-[40px] rounded-lg border border-slate-200 px-4 text-sm dark:border-slate-700"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white dark:bg-teal-500 dark:text-slate-950"
            >
              ثبت قبض
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
