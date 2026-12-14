import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  CheckSquare,
  Clock,
  Hourglass,
  Plus,
} from 'lucide-react';
import {
  CALENDAR_CATEGORY_LABELS,
  type CalendarEvent,
  type CalendarSection,
  type CalendarTodo,
  type CalendarWorkspaceData,
  type TimetableWeekday,
} from '../../types/vault';
import {
  MONTH_NAMES_PT,
  WEEKDAY_FULL_PT,
  formatDateShortPt,
  getEffectiveEndDate,
  parseIsoDate,
  toIsoDate,
} from '../../utils/calendarLogic';
import { generateId } from '../../utils/vaultLogic';
import { useCustomization } from '../CustomizationProvider';
import { ReorderableItem } from '../common/Reorderable';
import { ModuleFormatConverterButton } from '../common/ModuleFormatConverter';

interface CalendarHomeViewProps {
  workspaceName: string;
  data: CalendarWorkspaceData;
  onUpdateData: (updater: (prev: CalendarWorkspaceData) => CalendarWorkspaceData) => void;
  onNavigate: (section: CalendarSection) => void;
}

const JS_DAY_TO_WEEKDAY: Record<number, TimetableWeekday | null> = {
  0: null,
  1: 'seg',
  2: 'ter',
  3: 'qua',
  4: 'qui',
  5: 'sex',
  6: null,
};

function diffIsoDays(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  return Math.round(
    (Date.UTC(b.year, b.monthIndex, b.day) - Date.UTC(a.year, a.monthIndex, a.day)) / 86400000
  );
}

function getCountdownMeta(daysLeft: number): {
  label: string;
  toneClass: string;
} {
  if (daysLeft <= 0) {
    return {
      label: 'Hoje!',
      toneClass: 'bg-rose-500/18 text-rose-300 border-rose-400/35',
    };
  }
  if (daysLeft === 1) {
    return {
      label: 'Amanhã',
      toneClass: 'bg-amber-500/18 text-amber-300 border-amber-400/35',
    };
  }
  if (daysLeft <= 3) {
    return {
      label: `Faltam ${daysLeft} dias`,
      toneClass: 'bg-amber-500/12 text-amber-200 border-amber-400/25',
    };
  }
  return {
    label: `Faltam ${daysLeft} dias`,
    toneClass: 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border-[var(--cg-accent)]/25',
  };
}

function isCountdownEvent(ev: CalendarEvent): boolean {
  return ev.category === 'prova' || ev.category === 'entrega';
}

export function CalendarHomeView({
  workspaceName,
  data,
  onUpdateData,
  onNavigate,
}: CalendarHomeViewProps) {
  const customization = useCustomization();
  const [quickTodo, setQuickTodo] = useState('');

  const now = new Date();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  const weekdayLabel = WEEKDAY_FULL_PT[now.getDay()];
  const monthLabel = MONTH_NAMES_PT[now.getMonth()];
  const todayWeekday = JS_DAY_TO_WEEKDAY[now.getDay()];

  const todayEvents = useMemo(() => {
    return data.events
      .filter((e) => {
        const end = e.endDate || e.date;
        return e.date <= todayIso && end >= todayIso;
      })
      .sort((a, b) => (a.startTime || '00:00').localeCompare(b.startTime || '00:00'));
  }, [data.events, todayIso]);

  const upcomingEvents = useMemo(() => {
    return data.events
      .filter((e) => e.date > todayIso)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || '').localeCompare(b.startTime || ''))
      .slice(0, 6);
  }, [data.events, todayIso]);

  const upcomingCountdowns = useMemo(() => {
    return data.events
      .filter((e) => isCountdownEvent(e) && getEffectiveEndDate(e) >= todayIso)
      .map((ev) => ({
        ev,
        daysLeft: Math.max(0, diffIsoDays(todayIso, ev.date)),
      }))
      .sort(
        (a, b) =>
          a.daysLeft - b.daysLeft ||
          a.ev.date.localeCompare(b.ev.date) ||
          (a.ev.startTime || '').localeCompare(b.ev.startTime || '')
      )
      .slice(0, 4);
  }, [data.events, todayIso]);

  const todayClasses = useMemo(() => {
    if (!todayWeekday) return [];
    const slotMap = new Map(data.timeSlots.map((s) => [s.id, s]));
    const profMap = new Map(data.professors.map((p) => [p.id, p]));
    return data.timetable
      .filter((entry) => entry.day === todayWeekday)
      .map((entry) => ({
        entry,
        slot: slotMap.get(entry.slotId),
        prof: entry.professorId ? profMap.get(entry.professorId) : undefined,
      }))
      .sort((a, b) => (a.slot?.start || '').localeCompare(b.slot?.start || ''));
  }, [data.professors, data.timeSlots, data.timetable, todayWeekday]);

  const pendingTodos = useMemo(() => {
    const prioRank = { alta: 0, media: 1, baixa: 2 };
    return data.todos
      .filter((t) => !t.checked)
      .sort((a, b) => {
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
        return prioRank[a.priority] - prioRank[b.priority];
      });
  }, [data.todos]);

  const completedTodayCount = useMemo(
    () => data.todos.filter((t) => t.checked).length,
    [data.todos]
  );

  const toggleTodo = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.id === id ? { ...t, checked: !t.checked } : t)),
    }));
  };

  const handleQuickAddTodo = (e: FormEvent) => {
    e.preventDefault();
    const text = quickTodo.trim();
    if (!text) return;
    const item: CalendarTodo = {
      id: generateId('todo'),
      text,
      checked: false,
      dueDate: todayIso,
      priority: 'media',
      createdAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({ ...prev, todos: [item, ...prev.todos] }));
    setQuickTodo('');
  };

  const totalTodos = data.todos.length;
  const todoPercent = totalTodos > 0 ? Math.round((completedTodayCount / totalTodos) * 100) : 0;
  const ringCircumference = 2 * Math.PI * 18;
  const ringDashOffset = ringCircumference * (1 - todoPercent / 100);

  const weekStrip = useMemo(() => {
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const labels = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    return labels.map((lbl, idx) => {
      const d = new Date(startOfWeek.getFullYear(), startOfWeek.getMonth(), startOfWeek.getDate() + idx);
      const iso = toIsoDate(d.getFullYear(), d.getMonth(), d.getDate());
      const hasEv = data.events.some((ev) => ev.date <= iso && (ev.endDate || ev.date) >= iso);
      return { lbl, day: d.getDate(), iso, isToday: iso === todayIso, hasEv };
    });
  }, [data.events, todayIso]);

  return (
    <div className="h-full overflow-y-auto bg-transparent">
      <div className="max-w-6xl mx-auto px-5 py-6 md:px-8 md:py-8 space-y-6 odira-view-enter">
        {/* Transparent Editorial Header + Enlarged Day Tile + Completion Ring */}
        <header className="odira-plain-header flex flex-wrap items-center justify-between gap-5 bg-transparent py-1">
          <div className="flex items-center gap-5 min-w-0">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden flex flex-col shrink-0 shadow-md">
              <div className="bg-[#38BDF8] text-zinc-950 text-xs font-extrabold uppercase tracking-[0.16em] text-center py-1">
                {monthLabel.slice(0, 3)}
              </div>
              <div className="flex-1 flex flex-col items-center justify-center leading-none">
                <span className="font-editorial text-4xl sm:text-5xl font-extrabold text-[var(--cg-ink)] tabular-nums leading-none">
                  {now.getDate()}
                </span>
                <span className="text-[10px] font-mono text-[var(--cg-ink-muted)] mt-1">
                  {now.getFullYear()}
                </span>
              </div>
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--cg-ink-muted)] font-mono">
                {workspaceName} · Pontual
              </p>
              <h1 className="font-editorial text-3xl sm:text-5xl font-extrabold text-[var(--cg-ink)] tracking-tight leading-[1.08]">
                {weekdayLabel}, <span className="text-[#38BDF8]">{now.getDate()} de {monthLabel}</span>
              </h1>
              <p className="text-xs sm:text-sm text-[var(--cg-ink-muted)] font-mono tabular-nums pt-0.5">
                {todayEvents.length} {todayEvents.length === 1 ? 'evento hoje' : 'eventos hoje'} · {todayClasses.length} {todayClasses.length === 1 ? 'aula' : 'aulas'} · {pendingTodos.length} {pendingTodos.length === 1 ? 'tarefa aberta' : 'tarefas abertas'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <ModuleFormatConverterButton
              domain="document"
              accentHex="#38BDF8"
              existingDocs={(data.studyDocs || []).slice(0, 25).map((d) => ({
                id: d.id,
                title: d.title,
                content: d.blocks.map((b) => b.content).filter(Boolean).join('\n\n'),
              }))}
            />
            <div className="flex items-center gap-4 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] px-5 py-3.5 shrink-0 shadow-sm">
              <svg viewBox="0 0 44 44" className="w-14 h-14 sm:w-16 sm:h-16 -rotate-90 shrink-0" aria-hidden="true">
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="var(--cg-border)"
                  strokeWidth="4"
                />
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <div className="font-mono tabular-nums">
                <div className="text-lg sm:text-xl font-bold text-[var(--cg-ink)] leading-tight">
                  {todoPercent}% feito
                </div>
                <div className="text-xs text-[var(--cg-ink-muted)] mt-0.5">
                  {completedTodayCount} de {totalTodos} concluídas
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* 3 Visual Portal Cards (Agenda, Tarefas, Estudos) */}
        {(() => {
          const portalCards = [
            {
              id: 'cal_agenda',
              label: 'Agenda',
              node: (
                <button
                  type="button"
                  onClick={() => onNavigate('cal_agenda')}
                  aria-label="Abrir Agenda"
                  className="odira-surface-card group w-full h-full rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#38BDF8]/60 p-3.5 text-left transition-all cursor-pointer flex flex-col gap-3"
                >
                  <div className="grid grid-cols-7 gap-1 rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]/70 p-2">
                    {weekStrip.map((d) => (
                      <div
                        key={d.iso}
                        className={`flex flex-col items-center py-1 rounded-lg text-[10px] font-mono tabular-nums ${
                          d.isToday
                            ? 'bg-[#38BDF8] text-zinc-950 font-bold'
                            : 'text-[var(--cg-ink-muted)]'
                        }`}
                      >
                        <span className="opacity-75 text-[9px]">{d.lbl}</span>
                        <span>{d.day}</span>
                        <span
                          className={`mt-0.5 w-1 h-1 rounded-full ${
                            d.hasEv
                              ? d.isToday
                                ? 'bg-zinc-950'
                                : 'bg-[#38BDF8]'
                              : 'bg-transparent'
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center shrink-0">
                        <CalendarDays className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--cg-ink)] group-hover:text-[#38BDF8] transition-colors truncate">
                          Agenda
                        </div>
                        <div className="text-[11px] text-[var(--cg-ink-muted)] font-mono tabular-nums">
                          {data.events.length} eventos
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--cg-ink-muted)] group-hover:text-[#38BDF8] shrink-0 transition-colors" />
                  </div>
                </button>
              ),
            },
            {
              id: 'cal_tarefas',
              label: 'Tarefas',
              node: (
                <button
                  type="button"
                  onClick={() => onNavigate('cal_tarefas')}
                  aria-label="Abrir Tarefas"
                  className="odira-surface-card group w-full h-full rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#38BDF8]/60 p-3.5 text-left transition-all cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]/70 p-3 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-[var(--cg-ink-muted)]">Progresso geral</span>
                      <span className="font-semibold text-[#38BDF8]">
                        {completedTodayCount}/{totalTodos}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[var(--cg-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#38BDF8] transition-all"
                        style={{ width: `${Math.max(todoPercent, totalTodos > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center shrink-0">
                        <CheckSquare className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--cg-ink)] group-hover:text-[#38BDF8] transition-colors truncate">
                          Tarefas
                        </div>
                        <div className="text-[11px] text-[var(--cg-ink-muted)] font-mono tabular-nums">
                          {pendingTodos.length} pendentes
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--cg-ink-muted)] group-hover:text-[#38BDF8] shrink-0 transition-colors" />
                  </div>
                </button>
              ),
            },
            {
              id: 'cal_estudos',
              label: 'Estudos',
              node: (
                <button
                  type="button"
                  onClick={() => onNavigate('cal_estudos')}
                  aria-label="Abrir Estudos"
                  className="odira-surface-card group w-full h-full rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#38BDF8]/60 p-3.5 text-left transition-all cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]/70 p-3 grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
                    <div>
                      <div className="text-base font-bold text-[var(--cg-ink)]">{data.professors.length}</div>
                      <div className="text-[10px] text-[var(--cg-ink-muted)]">profs</div>
                    </div>
                    <div className="border-x border-[var(--cg-border)]">
                      <div className="text-base font-bold text-[#38BDF8]">{data.studyDocs.length}</div>
                      <div className="text-[10px] text-[var(--cg-ink-muted)]">materiais</div>
                    </div>
                    <div>
                      <div className="text-base font-bold text-[var(--cg-ink)]">
                        {data.timeSlots.length}
                      </div>
                      <div className="text-[10px] text-[var(--cg-ink-muted)]">horários</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--cg-ink)] group-hover:text-[#38BDF8] transition-colors truncate">
                          Estudos
                        </div>
                        <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                          Horários, matérias e aulas
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--cg-ink-muted)] group-hover:text-[#38BDF8] shrink-0 transition-colors" />
                  </div>
                </button>
              ),
            },
          ];
          const orderedPortals = customization
            ? customization.orderItems('pontual_home_cards', portalCards, (c) => c.id)
            : portalCards;
          const orderedIds = orderedPortals.map((c) => c.id);
          return (
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {orderedPortals.map((p) => (
                <ReorderableItem
                  key={p.id}
                  groupKey="pontual_home_cards"
                  itemId={p.id}
                  orderedIds={orderedIds}
                  label={p.label}
                  className="h-full"
                >
                  {p.node}
                </ReorderableItem>
              ))}
            </section>
          );
        })()}

        {/* Contador Regressivo — Provas & Entregas */}
        {upcomingCountdowns.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                <Hourglass className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Contagem regressiva · Provas &amp; Entregas</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('cal_agenda')}
                className="text-xs text-[#38BDF8] hover:underline cursor-pointer"
              >
                Ver na agenda
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {upcomingCountdowns.map(({ ev, daysLeft }) => {
                const badge = getCountdownMeta(daysLeft);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onNavigate('cal_agenda')}
                    className="odira-surface-card group rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[#38BDF8]/55 px-3.5 py-3 text-left transition-all flex flex-col justify-between gap-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-[var(--cg-ink-muted)]">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: ev.color || '#38BDF8' }}
                        />
                        {CALENDAR_CATEGORY_LABELS[ev.category]}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold tabular-nums border ${badge.toneClass}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--cg-ink)] truncate group-hover:text-[#38BDF8] transition-colors">
                        {ev.title}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[var(--cg-ink-muted)] truncate">
                        {formatDateShortPt(ev.date)}
                        {ev.subject ? ` · ${ev.subject}` : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Main 2-column layout: Compromissos & Tarefas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Compromissos de hoje + Próximos */}
          <section className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--cg-ink)]">
                  <CalendarDays className="w-4 h-4 text-[#38BDF8]" />
                  <span>Compromissos de hoje</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('cal_agenda')}
                  className="text-xs text-[var(--cg-ink-muted)] hover:text-[#38BDF8] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Agenda</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {todayEvents.length === 0 ? (
                <div className="px-4 py-7 text-xs text-[var(--cg-ink-muted)] text-center">
                  Nenhum compromisso marcado para hoje.
                </div>
              ) : (
                <div className="divide-y divide-[var(--cg-border)]">
                  {todayEvents.map((ev) => {
                    const showBadge = isCountdownEvent(ev);
                    const badge = showBadge ? getCountdownMeta(0) : null;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onNavigate('cal_agenda')}
                        className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-[var(--cg-surface-soft)] transition-colors cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ev.color || '#38BDF8' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-medium text-[var(--cg-ink)] truncate">
                              {ev.title}
                            </span>
                            {badge && (
                              <span
                                className={`shrink-0 px-1.5 py-0.5 rounded-lg text-[10px] font-mono font-medium border ${badge.toneClass}`}
                              >
                                {CALENDAR_CATEGORY_LABELS[ev.category]} · {badge.label}
                              </span>
                            )}
                          </div>
                          {ev.location && (
                            <div className="text-xs text-[var(--cg-ink-muted)] truncate">
                              {ev.location}
                            </div>
                          )}
                        </div>
                        <span className="font-mono text-xs tabular-nums text-[var(--cg-ink-muted)] shrink-0">
                          {ev.allDay
                            ? 'Dia todo'
                            : ev.startTime
                              ? `${ev.startTime}${ev.endTime ? `–${ev.endTime}` : ''}`
                              : '—'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Aulas de hoje (se houver horário cadastrado) */}
            {todayClasses.length > 0 && (
              <div className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--cg-ink)]">
                    <Clock className="w-4 h-4 text-[#38BDF8]" />
                    <span>Aulas de hoje</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('cal_estudos')}
                    className="text-xs text-[var(--cg-ink-muted)] hover:text-[#38BDF8] flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>Estudos</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="divide-y divide-[var(--cg-border)]">
                  {todayClasses.map(({ entry, slot, prof }) => (
                    <div key={entry.id} className="px-4 py-2.5 flex items-center gap-3">
                      <span className="font-mono text-xs tabular-nums text-[var(--cg-ink-muted)] w-24 shrink-0">
                        {slot ? `${slot.start}–${slot.end}` : '—'}
                      </span>
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: entry.color || '#38BDF8' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-[var(--cg-ink)] truncate">{entry.subject}</div>
                        {(prof || entry.room) && (
                          <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                            {[prof?.name, entry.room].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Próximos compromissos */}
            {upcomingEvents.length > 0 && (
              <div className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
                    Próximos dias
                  </span>
                </div>
                <div className="divide-y divide-[var(--cg-border)]">
                  {upcomingEvents.map((ev) => {
                    const badge = isCountdownEvent(ev)
                      ? getCountdownMeta(Math.max(0, diffIsoDays(todayIso, ev.date)))
                      : null;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => onNavigate('cal_agenda')}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--cg-surface-soft)] transition-colors cursor-pointer"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: ev.color || '#38BDF8' }}
                        />
                        <span className="text-sm text-[var(--cg-ink)] truncate flex-1">
                          {ev.title}
                        </span>
                        {badge && (
                          <span
                            className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-mono tabular-nums border ${badge.toneClass}`}
                          >
                            {badge.label}
                          </span>
                        )}
                        <span className="font-mono text-[11px] tabular-nums text-[var(--cg-ink-muted)] shrink-0">
                          {formatDateShortPt(ev.date)}
                          {!ev.allDay && ev.startTime ? ` · ${ev.startTime}` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Right: Tarefas a fazer */}
          <section className="lg:col-span-5">
            <div className="rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--cg-ink)]">
                  <CheckSquare className="w-4 h-4 text-[#38BDF8]" />
                  <span>Afazeres rápidos</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('cal_tarefas')}
                  className="text-xs text-[var(--cg-ink-muted)] hover:text-[#38BDF8] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Ver todos</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <form
                onSubmit={handleQuickAddTodo}
                className="px-3 py-2.5 border-b border-[var(--cg-border)] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={quickTodo}
                  onChange={(e) => setQuickTodo(e.target.value)}
                  placeholder="Adicionar tarefa para hoje..."
                  className="flex-1 bg-transparent text-xs text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)] focus:outline-none px-1"
                />
                <button
                  type="submit"
                  disabled={!quickTodo.trim()}
                  aria-label="Adicionar tarefa"
                  className="p-1.5 rounded-lg bg-[#38BDF8] text-zinc-950 disabled:opacity-40 hover:brightness-105 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>

              {pendingTodos.length === 0 ? (
                <div className="px-4 py-7 text-xs text-[var(--cg-ink-muted)] text-center">
                  Tudo em dia por aqui.
                </div>
              ) : (
                <div className="divide-y divide-[var(--cg-border)]">
                  {pendingTodos.slice(0, 10).map((t) => {
                    const isOverdue = Boolean(t.dueDate && t.dueDate < todayIso);
                    return (
                      <div
                        key={t.id}
                        className="px-4 py-2.5 flex items-start gap-2.5 hover:bg-[var(--cg-surface-soft)] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTodo(t.id)}
                          aria-label={`Concluir ${t.text}`}
                          className="mt-0.5 w-4 h-4 rounded border border-[var(--cg-border-strong)] hover:border-[#38BDF8] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                        >
                          {t.checked && <Check className="w-3 h-3 text-[#38BDF8]" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-[var(--cg-ink)] leading-snug break-words">
                            {t.text}
                          </div>
                          {(t.dueDate || t.subject) && (
                            <div className="mt-0.5 flex items-center gap-2 text-[10px] font-mono tabular-nums text-[var(--cg-ink-muted)]">
                              {t.dueDate && (
                                <span className={isOverdue ? 'text-rose-400' : ''}>
                                  {t.dueDate === todayIso ? 'Hoje' : formatDateShortPt(t.dueDate)}
                                </span>
                              )}
                              {t.subject && <span className="truncate">{t.subject}</span>}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
