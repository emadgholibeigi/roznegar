import { useState } from 'react';
import { Pin, Plus, Search, Trash2 } from 'lucide-react';
import type { AppData, JournalEntry, NoteItem } from '../types/app';
import { generateId } from '../utils/analytics';
import { formatDigits, formatJalaliDate } from '../utils/jalali';
import { JalaliDateInput } from '../components/JalaliDateInput';

interface NotesViewProps {
  data: AppData;
  todayIso: string;
  onSaveNote: (note: NoteItem) => void;
  onDeleteNote: (note: NoteItem) => void;
  onSaveJournal: (entry: JournalEntry) => void;
}

const FOLDER_LABELS: Record<NoteItem['folder'], string> = {
  personal: 'شخصی',
  work: 'کاری',
  ideas: 'ایده‌ها',
  lists: 'فهرست‌ها',
};

export function NotesView({
  data,
  todayIso,
  onSaveNote,
  onDeleteNote,
  onSaveJournal,
}: NotesViewProps) {
  const pd = data.settings.persianDigits;
  const [tab, setTab] = useState<'notes' | 'journal'>('notes');
  const [folderFilter, setFolderFilter] = useState<'all' | NoteItem['folder']>('all');
  const [search, setSearch] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string>(data.notes[0]?.id ?? '');

  // Journal date
  const [journalDate, setJournalDate] = useState(todayIso);
  const journalEntry: JournalEntry = data.journalEntries[journalDate] ?? {
    date: journalDate,
    gratitude: ['', '', ''],
    highlight: '',
    tomorrowFocus: '',
    freeform: '',
    updatedAt: new Date().toISOString(),
  };

  const filteredNotes = [...data.notes]
    .filter((n) => (folderFilter === 'all' ? true : n.folder === folderFilter))
    .filter((n) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const activeNote =
    filteredNotes.find((n) => n.id === selectedNoteId) ?? filteredNotes[0] ?? null;

  function handleCreateNote() {
    const nowIso = new Date().toISOString();
    const note: NoteItem = {
      id: generateId('n'),
      title: 'یادداشت جدید',
      content: '',
      folder: folderFilter === 'all' ? 'personal' : folderFilter,
      tags: [],
      pinned: false,
      updatedAt: nowIso,
      date: todayIso,
    };
    onSaveNote(note);
    setSelectedNoteId(note.id);
    setTab('notes');
  }

  function updateActiveNote(patch: Partial<NoteItem>) {
    if (!activeNote) return;
    onSaveNote({
      ...activeNote,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  }

  function updateJournal(patch: Partial<JournalEntry>) {
    onSaveJournal({
      ...journalEntry,
      ...patch,
      date: journalDate,
      updatedAt: new Date().toISOString(),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            یادداشت‌ها و روزنوشت
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            هر چی تو ذهنته بنویس — لیست، ایده یا خاطره روزانه
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="well-inset-3d flex items-center gap-1 rounded-xl p-1"
            role="tablist"
            aria-label="یادداشت یا روزنوشت"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'notes'}
              onClick={() => setTab('notes')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                tab === 'notes'
                  ? 'keycap-active-3d'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              یادداشت‌ها ({formatDigits(data.notes.length, pd)})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'journal'}
              onClick={() => setTab('journal')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                tab === 'journal'
                  ? 'keycap-active-3d'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              روزنوشت
            </button>
          </div>
          {tab === 'notes' && (
            <button
              type="button"
              onClick={handleCreateNote}
              className="btn-3d-primary flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              یادداشت جدید
            </button>
          )}
        </div>
      </div>

      {tab === 'notes' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Sidebar list */}
          <aside className="surface-3d flex flex-col overflow-hidden rounded-3xl lg:col-span-4">
            <div className="space-y-2 border-b border-slate-100 p-3 dark:border-slate-800">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="جست‌وجو در یادداشت‌ها"
                  placeholder="جست‌وجو..."
                  className="min-h-[38px] w-full rounded-lg border border-slate-200 bg-slate-50 pr-9 pl-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {(['all', 'personal', 'work', 'ideas', 'lists'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFolderFilter(f)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                      folderFilter === f
                        ? 'bg-teal-700 text-white dark:bg-teal-400 dark:text-slate-950'
                        : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {f === 'all' ? 'همه' : FOLDER_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[480px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {filteredNotes.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-slate-400">
                  یادداشتی پیدا نشد.
                </div>
              ) : (
                filteredNotes.map((n) => {
                  const selected = activeNote?.id === n.id;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSelectedNoteId(n.id)}
                      className={`block w-full px-4 py-3.5 text-right transition-colors ${
                        selected
                          ? 'bg-teal-50/80 dark:bg-teal-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {n.title || 'بدون عنوان'}
                        </span>
                        {n.pinned && (
                          <Pin className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden="true" />
                        )}
                      </div>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                        {n.content || 'متنی هنوز نوشته نشده...'}
                      </p>
                      <div className="mt-1.5 text-[11px] text-slate-400">
                        {FOLDER_LABELS[n.folder]} · {formatJalaliDate(n.date, { withYear: false, persianDigits: pd })}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Editor */}
          <section className="surface-3d flex flex-col rounded-3xl p-5 lg:col-span-8">
            {activeNote ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="پوشه یادداشت"
                      value={activeNote.folder}
                      onChange={(e) =>
                        updateActiveNote({ folder: e.target.value as NoteItem['folder'] })
                      }
                      className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {(Object.keys(FOLDER_LABELS) as NoteItem['folder'][]).map((f) => (
                        <option key={f} value={f}>
                          {FOLDER_LABELS[f]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => updateActiveNote({ pinned: !activeNote.pinned })}
                      aria-label={activeNote.pinned ? 'برداشتن پین' : 'سنجاق کردن یادداشت'}
                      className={`flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                        activeNote.pinned
                          ? 'border-teal-600 bg-teal-50 text-teal-700 dark:border-teal-400 dark:bg-teal-950/40 dark:text-teal-300'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                      {activeNote.pinned ? 'پین شده' : 'پین'}
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs tabular-nums text-slate-400">
                      {formatDigits(
                        activeNote.content.trim()
                          ? activeNote.content.trim().split(/\s+/).length
                          : 0,
                        pd
                      )}{' '}
                      کلمه
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(activeNote)}
                      aria-label={`حذف یادداشت ${activeNote.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => updateActiveNote({ title: e.target.value })}
                  aria-label="عنوان یادداشت"
                  placeholder="عنوان یادداشت..."
                  className="mt-4 w-full bg-transparent text-xl font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
                />

                <input
                  type="text"
                  value={activeNote.tags.join('، ')}
                  onChange={(e) =>
                    updateActiveNote({
                      tags: e.target.value
                        .split(/[،,]/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  aria-label="برچسب‌ها"
                  placeholder="برچسب‌ها (با ویرگول جدا کنید)..."
                  className="mt-2 w-full bg-transparent text-xs text-slate-500 placeholder:text-slate-400 focus:outline-none dark:text-slate-400"
                />

                <textarea
                  value={activeNote.content}
                  onChange={(e) => updateActiveNote({ content: e.target.value })}
                  aria-label="متن یادداشت"
                  placeholder="شروع به نوشتن کنید..."
                  rows={12}
                  className="mt-4 w-full flex-1 resize-y bg-transparent text-sm leading-7 text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-slate-200"
                />
              </>
            ) : (
              <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  یه یادداشت انتخاب کن یا یکی جدید بساز.
                </p>
                <button
                  type="button"
                  onClick={handleCreateNote}
                  className="mt-3 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                >
                  ساخت یادداشت جدید
                </button>
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="surface-3d mx-auto max-w-3xl space-y-5 rounded-3xl p-6">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                روزنوشت {formatJalaliDate(journalDate, { withWeekday: true, persianDigits: pd })}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                هر چی بنویسی خودکار ذخیره می‌شه.
              </p>
            </div>
            <div className="w-full sm:w-56">
              <JalaliDateInput
                label="کدوم روز؟"
                value={journalDate}
                onChange={setJournalDate}
                allowClear={false}
                persianDigits={pd}
              />
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-200">
              ۳ تا چیز خوب که امروز اتفاق افتاد
            </h3>
            <div className="space-y-2">
              {[0, 1, 2].map((idx) => (
                <input
                  key={idx}
                  type="text"
                  value={journalEntry.gratitude[idx] ?? ''}
                  onChange={(e) => {
                    const next = [...(journalEntry.gratitude ?? ['', '', ''])];
                    next[idx] = e.target.value;
                    updateJournal({ gratitude: next });
                  }}
                  aria-label={`چیز خوب شماره ${idx + 1}`}
                  placeholder={`${formatDigits(idx + 1, pd)}. بابت چی امروز خوشحالی؟`}
                  className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="journal-highlight"
              className="mb-2 block text-sm font-bold text-slate-800 dark:text-slate-200"
            >
              بهترین اتفاق امروز
            </label>
            <textarea
              id="journal-highlight"
              rows={2}
              value={journalEntry.highlight}
              onChange={(e) => updateJournal({ highlight: e.target.value })}
              placeholder="امروز چی حالتو خوب کرد؟"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="journal-tomorrow"
              className="mb-2 block text-sm font-bold text-slate-800 dark:text-slate-200"
            >
              مهم‌ترین کار فردا
            </label>
            <input
              id="journal-tomorrow"
              type="text"
              value={journalEntry.tomorrowFocus}
              onChange={(e) => updateJournal({ tomorrowFocus: e.target.value })}
              placeholder="اگه فردا فقط یه کار مهم باشه، چیه؟"
              className="min-h-[42px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="journal-freeform"
              className="mb-2 block text-sm font-bold text-slate-800 dark:text-slate-200"
            >
              هر چی دلت می‌خواد
            </label>
            <textarea
              id="journal-freeform"
              rows={4}
              value={journalEntry.freeform}
              onChange={(e) => updateJournal({ freeform: e.target.value })}
              placeholder="هر فکر یا حسی که دوست داری بنویسی..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm leading-7 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </section>
      )}
    </div>
  );
}
