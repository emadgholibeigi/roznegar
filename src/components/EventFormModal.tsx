import { useEffect, useState, type FormEvent } from 'react';
import type { CalendarEvent, EventCategory } from '../types/app';
import { generateId } from '../utils/analytics';
import { getTodayIso } from '../utils/jalali';
import { JalaliDateInput } from './JalaliDateInput';
import { Modal } from './Modal';

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  meeting: 'جلسه کاری',
  personal: 'شخصی',
  health: 'سلامتی و ورزش',
  family: 'خانوادگی',
  deadline: 'مهلت مهم',
  birthday: 'تولد و مناسبت',
};

interface EventFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (event: CalendarEvent) => void;
  initialEvent?: CalendarEvent | null;
  defaultDate?: string;
  defaultTime?: string;
  persianDigits: boolean;
}

export function EventFormModal({
  open,
  onClose,
  onSave,
  initialEvent,
  defaultDate,
  defaultTime,
  persianDigits,
}: EventFormModalProps) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [allDay, setAllDay] = useState(false);
  const [category, setCategory] = useState<EventCategory>('meeting');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialEvent) {
      setTitle(initialEvent.title);
      setDate(initialEvent.date);
      setStartTime(initialEvent.startTime);
      setEndTime(initialEvent.endTime);
      setAllDay(Boolean(initialEvent.allDay));
      setCategory(initialEvent.category);
      setLocation(initialEvent.location ?? '');
      setDescription(initialEvent.description ?? '');
    } else {
      const start = defaultTime ?? '10:00';
      const [hStr] = start.split(':');
      const endH = Math.min(23, (Number.isFinite(Number(hStr)) ? Number(hStr) : 10) + 1);
      const end = `${endH < 10 ? '0' : ''}${endH}:00`;
      setTitle('');
      setDate(defaultDate ?? getTodayIso());
      setStartTime(start);
      setEndTime(end);
      setAllDay(false);
      setCategory('meeting');
      setLocation('');
      setDescription('');
    }
    setError('');
  }, [open, initialEvent, defaultDate, defaultTime]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('اسم برنامه رو بنویس.');
      return;
    }
    if (!date) {
      setError('تاریخ برنامه رو انتخاب کن.');
      return;
    }
    onSave({
      id: initialEvent?.id ?? generateId('ev'),
      title: trimmed,
      date,
      startTime: allDay ? '00:00' : startTime,
      endTime: allDay ? '23:59' : endTime,
      allDay,
      category,
      location: location.trim() || undefined,
      description: description.trim() || undefined,
    });
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialEvent ? 'ویرایش برنامه' : 'برنامه جدید'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="event-title-input"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            اسم برنامه *
          </label>
          <input
            id="event-title-input"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="مثلاً: جلسه با مشتری، تولد دوست"
            className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          />
          {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <JalaliDateInput
            id="event-date"
            label="تاریخ شمسی *"
            value={date}
            onChange={setDate}
            allowClear={false}
            persianDigits={persianDigits}
          />
          <div>
            <label
              htmlFor="event-category"
              className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              نوع برنامه
            </label>
            <select
              id="event-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as EventCategory)}
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
            >
              {(Object.keys(EVENT_CATEGORY_LABELS) as EventCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {EVENT_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="h-4 w-4 accent-teal-700 dark:accent-teal-400"
          />
          همه‌ی روز
        </label>

        {!allDay && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="event-start"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                ساعت شروع
              </label>
              <input
                id="event-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="event-end"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                ساعت پایان
              </label>
              <input
                id="event-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="event-location"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            مکان یا لینک جلسه
          </label>
          <input
            id="event-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="مثلاً: دفتر مرکزی، پارک ملت یا گوگل میت"
            className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="event-desc"
            className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            توضیحات
          </label>
          <textarea
            id="event-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="توضیح یا نکته درباره این برنامه..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] whitespace-nowrap rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            انصراف
          </button>
          <button
            type="submit"
            className="min-h-[42px] whitespace-nowrap rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white hover:bg-teal-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            {initialEvent ? 'ذخیره' : 'اضافه کن'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
