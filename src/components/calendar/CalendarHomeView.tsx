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

  return (
    <div className="h-full overflow-y-auto bg-transparent">
      <div className="max-w-5xl mx-auto px-4 sm:px-5 py-5 space-y-5">
        {/* Header: Today's date */}
        <header className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-[var(--cg-border)] bg-[var(--cg-surface)]/85 p-5 sm:p-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--cg-text-muted)]">
              {workspaceName} · Hoje
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--cg-text)] mt-0.5 tracking-tight">
              {weekdayLabel}, {now.getDate()} de {monthLabel}
            </h1>
          </div>
          <div className="flex items-center gap-4 text-xs text-[var(--cg-text-muted)] font-mono tabular-nums">
            <span>{todayEvents.length} hoje</span>
            <span>{pendingTodos.length} pendentes</span>
            <span>{completedTodayCount} concluídas</span>
          </div>
        </header>

        {/* Contador Regressivo — Provas & Entregas */}
        {upcomingCountdowns.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--cg-text-muted)]">
                <Hourglass className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
                <span>Contagem regressiva · Provas &amp; Entregas</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('cal_agenda')}
                className="text-[11px] text-[var(--cg-text-muted)] hover:text-[var(--cg-accent-text)] transition-colors"
              >
                Ver no calendário
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {upcomingCountdowns.map(({ ev, daysLeft }) => {
                const badge = getCountdownMeta(daysLeft);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onNavigate('cal_agenda')}
                    className="group rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:border-[var(--cg-accent)]/50 px-3 py-2.5 text-left transition-all flex flex-col justify-between gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-[var(--cg-text-muted)]">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: ev.color || '#EF4444' }}
                        />
                        {CALENDAR_CATEGORY_LABELS[ev.category]}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold tabular-nums border ${badge.toneClass}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--cg-text)] truncate group-hover:text-[var(--cg-accent-text)] transition-colors">
                        {ev.title}
                      </div>
                      <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[var(--cg-text-muted)] truncate">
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
            <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--cg-text)]">
                  <CalendarDays className="w-4 h-4 text-[var(--cg-accent-text)]" />
                  <span>Compromissos de hoje</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('cal_agenda')}
                  className="text-xs text-[var(--cg-text-muted)] hover:text-[var(--cg-accent-text)] flex items-center gap-1 transition-colors"
                >
                  <span>Abrir calendário</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {todayEvents.length === 0 ? (
                <div className="px-4 py-7 text-xs text-[var(--cg-text-muted)] text-center">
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
                        className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-[var(--cg-surface-2)] transition-colors"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: ev.color || '#3B82F6' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-medium text-[var(--cg-text)] truncate">
                              {ev.title}
                            </span>
                            {badge && (
                              <span
                                className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-medium border ${badge.toneClass}`}
                              >
                                {CALENDAR_CATEGORY_LABELS[ev.category]} · {badge.label}
                              </span>
                            )}
                          </div>
                          {ev.location && (
                            <div className="text-xs text-[var(--cg-text-muted)] truncate">
                              {ev.location}
                            </div>
                          )}
                        </div>
                        <span className="font-mono text-xs tabular-nums text-[var(--cg-text-muted)] shrink-0">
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
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-medium text-[var(--cg-text)]">
                    <Clock className="w-4 h-4 text-[var(--cg-accent-text)]" />
                    <span>Aulas de hoje</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('cal_estudos')}
                    className="text-xs text-[var(--cg-text-muted)] hover:text-[var(--cg-accent-text)] flex items-center gap-1 transition-colors"
                  >
                    <span>Estudos</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="divide-y divide-[var(--cg-border)]">
                  {todayClasses.map(({ entry, slot, prof }) => (
                    <div key={entry.id} className="px-4 py-2.5 flex items-center gap-3">
                      <span className="font-mono text-xs tabular-nums text-[var(--cg-text-muted)] w-24 shrink-0">
                        {slot ? `${slot.start}–${slot.end}` : '—'}
                      </span>
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: entry.color || '#60A5FA' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-[var(--cg-text)] truncate">{entry.subject}</div>
                        {(prof || entry.room) && (
                          <div className="text-[11px] text-[var(--cg-text-muted)] truncate">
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
              <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--cg-text-muted)]">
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
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--cg-surface-2)] transition-colors"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: ev.color || '#3B82F6' }}
                        />
                        <span className="text-sm text-[var(--cg-text)] truncate flex-1">
                          {ev.title}
                        </span>
                        {badge && (
                          <span
                            className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-mono tabular-nums border ${badge.toneClass}`}
                          >
                            {badge.label}
                          </span>
                        )}
                        <span className="font-mono text-[11px] tabular-nums text-[var(--cg-text-muted)] shrink-0">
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

          {/* Right: Tarefas a fazer + Atalho Estudos */}
          <section className="lg:col-span-5 space-y-6">
            <div className="rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--cg-border)] flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--cg-text)]">
                  <CheckSquare className="w-4 h-4 text-[var(--cg-accent-text)]" />
                  <span>Afazeres</span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('cal_tarefas')}
                  className="text-xs text-[var(--cg-text-muted)] hover:text-[var(--cg-accent-text)] flex items-center gap-1 transition-colors"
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
                  className="flex-1 bg-transparent text-xs text-[var(--cg-text)] placeholder:text-[var(--cg-text-muted)] focus:outline-none px-1"
                />
                <button
                  type="submit"
                  disabled={!quickTodo.trim()}
                  aria-label="Adicionar tarefa"
                  className="p-1.5 rounded-md bg-[var(--cg-accent)] text-white disabled:opacity-40 hover:opacity-90 transition-opacity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>

              {pendingTodos.length === 0 ? (
                <div className="px-4 py-7 text-xs text-[var(--cg-text-muted)] text-center">
                  Tudo em dia por aqui.
                </div>
              ) : (
                <div className="divide-y divide-[var(--cg-border)]">
                  {pendingTodos.slice(0, 10).map((t) => {
                    const isOverdue = Boolean(t.dueDate && t.dueDate < todayIso);
                    return (
                      <div
                        key={t.id}
                        className="px-4 py-2.5 flex items-start gap-2.5 hover:bg-[var(--cg-surface-2)] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTodo(t.id)}
                          aria-label={`Concluir ${t.text}`}
                          className="mt-0.5 w-4 h-4 rounded border border-[var(--cg-border-strong)] hover:border-[var(--cg-accent)] flex items-center justify-center shrink-0 transition-colors"
                        >
                          {t.checked && <Check className="w-3 h-3 text-[var(--cg-accent-text)]" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-[var(--cg-text)] leading-snug break-words">
                            {t.text}
                          </div>
                          {(t.dueDate || t.subject) && (
                            <div className="mt-0.5 flex items-center gap-2 text-[10px] font-mono tabular-nums text-[var(--cg-text-muted)]">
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

            <button
              type="button"
              onClick={() => onNavigate('cal_estudos')}
              className="w-full rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] hover:bg-[var(--cg-surface-2)] px-4 py-3.5 flex items-center justify-between transition-colors text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <BookOpen className="w-4 h-4 text-[var(--cg-accent-text)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--cg-text)]">Estudos</div>
                  <div className="text-xs text-[var(--cg-text-muted)] truncate">
                    {data.professors.length} professores · {data.studyDocs.length} materiais ·{' '}
                    {(data.blackboardPhotos || []).length} lousas
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--cg-text-muted)] shrink-0" />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
