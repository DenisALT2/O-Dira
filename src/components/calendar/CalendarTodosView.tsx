import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Coffee,
  Copy,
  Flag,
  ListChecks,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Target,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CalendarTodo,
  CalendarTodoSubtask,
  CalendarWorkspaceData,
} from '../../types/vault';
import { formatDateShortPt, shiftIsoDate, toIsoDate } from '../../utils/calendarLogic';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu } from '../ContextMenu';

type FilterMode = 'abertas' | 'hoje' | 'atrasados' | 'sem_prazo' | 'todas' | 'feitas';
type SortMode = 'recente' | 'data' | 'prioridade' | 'materia';
type PomodoroPhase = 'work' | 'break';

const POMODORO_WORK_SECONDS = 25 * 60;
const POMODORO_BREAK_SECONDS = 5 * 60;

const PRIORITY_META: Record<
  CalendarTodo['priority'],
  { label: string; color: string; rank: number }
> = {
  alta: { label: 'Alta', color: '#EF4444', rank: 0 },
  media: { label: 'Média', color: '#F59E0B', rank: 1 },
  baixa: { label: 'Baixa', color: '#64748B', rank: 2 },
};

function formatTimerClock(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mm = Math.floor(clamped / 60);
  const ss = clamped % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function playPomodoroChime(phase: PomodoroPhase): void {
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    const now = ctx.currentTime;
    const notes = phase === 'work' ? [523.25, 659.25, 783.99] : [659.25, 523.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.45);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Web Audio unavailable or blocked by browser policy
  }
}

interface CalendarTodosViewProps {
  data: CalendarWorkspaceData;
  onUpdateData: (updater: (prev: CalendarWorkspaceData) => CalendarWorkspaceData) => void;
  onOpenProfessor: (profId: string) => void;
}

export function CalendarTodosView({
  data,
  onUpdateData,
  onOpenProfessor,
}: CalendarTodosViewProps) {
  const { openMenu } = useContextMenu();
  const now = new Date();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

  const [text, setText] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<CalendarTodo['priority']>('media');
  const [subject, setSubject] = useState('');
  const [profId, setProfId] = useState('');
  const [showOnCalendar, setShowOnCalendar] = useState(true);

  const [filter, setFilter] = useState<FilterMode>('abertas');
  const [sort, setSort] = useState<SortMode>('prioridade');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  // Collapsible subtasks state
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});

  // Integrated Pomodoro Timer (25 / 5 min)
  const [pomoPhase, setPomoPhase] = useState<PomodoroPhase>('work');
  const [pomoSeconds, setPomoSeconds] = useState(POMODORO_WORK_SECONDS);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [linkedTodoId, setLinkedTodoId] = useState<string>('');
  const [pomoBanner, setPomoBanner] = useState<string | null>(null);

  const onUpdateDataRef = useRef(onUpdateData);
  onUpdateDataRef.current = onUpdateData;

  const pendingTodos = useMemo(
    () => data.todos.filter((t) => !t.checked),
    [data.todos]
  );

  // Clear link if task was deleted or checked
  useEffect(() => {
    if (linkedTodoId && !pendingTodos.some((t) => t.id === linkedTodoId)) {
      setLinkedTodoId('');
    }
  }, [linkedTodoId, pendingTodos]);

  // Pomodoro 1-second ticker
  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSeconds((prev) => {
        if (prev > 1) return prev - 1;
        // Phase complete
        playPomodoroChime(pomoPhase);
        setPomoRunning(false);
        if (pomoPhase === 'work') {
          if (linkedTodoId) {
            onUpdateDataRef.current((state) => ({
              ...state,
              todos: state.todos.map((t) =>
                t.id === linkedTodoId
                  ? { ...t, pomodoroSessions: (t.pomodoroSessions || 0) + 1 }
                  : t
              ),
            }));
          }
          setPomoBanner(
            linkedTodoId
              ? 'Sessão de foco concluída! +1 Pomodoro registrado.'
              : 'Sessão de foco concluída! Hora de uma pausa de 5 min.'
          );
          setPomoPhase('break');
          return POMODORO_BREAK_SECONDS;
        }
        setPomoBanner('Pausa finalizada! Pronto para outro bloco de foco.');
        setPomoPhase('work');
        return POMODORO_WORK_SECONDS;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoPhase, linkedTodoId]);

  useEffect(() => {
    if (!pomoBanner) return;
    const timer = window.setTimeout(() => setPomoBanner(null), 5000);
    return () => window.clearTimeout(timer);
  }, [pomoBanner]);

  const switchPomodoroPhase = (phase: PomodoroPhase) => {
    setPomoRunning(false);
    setPomoPhase(phase);
    setPomoSeconds(phase === 'work' ? POMODORO_WORK_SECONDS : POMODORO_BREAK_SECONDS);
  };

  const resetPomodoro = () => {
    setPomoRunning(false);
    setPomoSeconds(pomoPhase === 'work' ? POMODORO_WORK_SECONDS : POMODORO_BREAK_SECONDS);
  };

  const profMap = useMemo(
    () => new Map(data.professors.map((p) => [p.id, p])),
    [data.professors]
  );

  const subjects = useMemo(() => {
    const set = new Set<string>();
    for (const t of data.todos) if (t.subject?.trim()) set.add(t.subject.trim());
    for (const c of data.timetable) if (c.subject.trim()) set.add(c.subject.trim());
    for (const p of data.professors) if (p.subject.trim()) set.add(p.subject.trim());
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [data.todos, data.timetable, data.professors]);

  const openCount = pendingTodos.length;
  const doneCount = data.todos.length - openCount;
  const todayCount = useMemo(
    () => pendingTodos.filter((t) => t.dueDate === todayIso).length,
    [pendingTodos, todayIso]
  );
  const overdueCount = useMemo(
    () => pendingTodos.filter((t) => Boolean(t.dueDate && t.dueDate < todayIso)).length,
    [pendingTodos, todayIso]
  );
  const noDueDateCount = useMemo(
    () => pendingTodos.filter((t) => !t.dueDate).length,
    [pendingTodos]
  );

  const weeklySummary = useMemo(() => {
    const weekdayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const days: Array<{ iso: string; label: string; done: number; pomos: number }> = [];
    for (let offset = -6; offset <= 0; offset += 1) {
      const iso = shiftIsoDate(todayIso, offset);
      const d = new Date(`${iso}T12:00:00`);
      days.push({
        iso,
        label: weekdayShort[d.getDay()],
        done: 0,
        pomos: 0,
      });
    }
    const dayMap = new Map(days.map((d) => [d.iso, d]));
    let totalPomos = 0;
    let weekDone = 0;
    for (const t of data.todos) {
      const pomos = t.pomodoroSessions || 0;
      totalPomos += pomos;
      const refIso = (t.dueDate || t.createdAt.slice(0, 10)).slice(0, 10);
      const bucket = dayMap.get(refIso);
      if (bucket) {
        if (t.checked) {
          bucket.done += 1;
          weekDone += 1;
        }
        bucket.pomos += pomos;
      } else if (t.checked && refIso >= days[0].iso && refIso <= todayIso) {
        weekDone += 1;
      }
    }
    const maxDayActivity = Math.max(1, ...days.map((d) => d.done + d.pomos));
    const completionPct =
      data.todos.length === 0 ? 0 : Math.round((doneCount / data.todos.length) * 100);
    return {
      days,
      weekDone,
      totalPomos,
      focusMinutes: totalPomos * 25,
      completionPct,
      maxDayActivity,
    };
  }, [data.todos, doneCount, todayIso]);

  const postponeTodoToTomorrow = (td: CalendarTodo) => {
    const baseIso = td.dueDate && td.dueDate >= todayIso ? td.dueDate : todayIso;
    const tomorrowIso = shiftIsoDate(baseIso, 1);
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.id === td.id ? { ...t, dueDate: tomorrowIso } : t)),
    }));
  };

  const visibleTodos = useMemo(() => {
    let list = [...data.todos];
    if (filter === 'abertas') list = list.filter((t) => !t.checked);
    else if (filter === 'feitas') list = list.filter((t) => t.checked);
    else if (filter === 'hoje') list = list.filter((t) => !t.checked && t.dueDate === todayIso);
    else if (filter === 'atrasados') {
      list = list.filter((t) => !t.checked && Boolean(t.dueDate && t.dueDate < todayIso));
    } else if (filter === 'sem_prazo') {
      list = list.filter((t) => !t.checked && !t.dueDate);
    }

    if (subjectFilter) {
      list = list.filter((t) => (t.subject || '') === subjectFilter);
    }

    list.sort((a, b) => {
      if (filter === 'todas' && a.checked !== b.checked) return a.checked ? 1 : -1;
      if (sort === 'prioridade') {
        const diff = PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
        if (diff !== 0) return diff;
        return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      }
      if (sort === 'data') {
        return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      }
      if (sort === 'materia') {
        return (a.subject || 'zzz').localeCompare(b.subject || 'zzz', 'pt-BR');
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
    return list;
  }, [data.todos, filter, sort, subjectFilter, todayIso]);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    const item: CalendarTodo = {
      id: generateId('ctd'),
      text: clean,
      checked: false,
      dueDate: dueDate || undefined,
      priority,
      subject: subject.trim() || undefined,
      professorId: profId || undefined,
      showOnCalendar,
      subtasks: [],
      pomodoroSessions: 0,
      createdAt: new Date().toISOString(),
    };
    onUpdateData((prev) => ({ ...prev, todos: [item, ...prev.todos] }));
    setText('');
  };

  const toggleTodo = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.id === id ? { ...t, checked: !t.checked } : t)),
    }));
  };

  const deleteTodo = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => t.id !== id),
    }));
  };

  const updateTodo = (id: string, patch: Partial<CalendarTodo>) => {
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const addSubtask = (todoId: string) => {
    const draft = (subtaskDrafts[todoId] || '').trim();
    if (!draft) return;
    const newSub: CalendarTodoSubtask = {
      id: generateId('sub'),
      text: draft,
      done: false,
    };
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) =>
        t.id === todoId ? { ...t, subtasks: [...(t.subtasks || []), newSub] } : t
      ),
    }));
    setSubtaskDrafts((prev) => ({ ...prev, [todoId]: '' }));
    setExpandedIds((prev) => ({ ...prev, [todoId]: true }));
  };

  const toggleSubtask = (todoId: string, subId: string) => {
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) =>
        t.id === todoId
          ? {
              ...t,
              subtasks: (t.subtasks || []).map((s) =>
                s.id === subId ? { ...s, done: !s.done } : s
              ),
            }
          : t
      ),
    }));
  };

  const removeSubtask = (todoId: string, subId: string) => {
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.map((t) =>
        t.id === todoId
          ? {
              ...t,
              subtasks: (t.subtasks || []).filter((s) => s.id !== subId),
            }
          : t
      ),
    }));
  };

  const clearDone = () => {
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => !t.checked),
    }));
  };

  const cyclePriority = () => {
    setPriority((p) => (p === 'alta' ? 'media' : p === 'media' ? 'baixa' : 'alta'));
  };

  const focusOnTask = (todoId: string) => {
    setLinkedTodoId(todoId);
    if (pomoPhase !== 'work') {
      setPomoPhase('work');
      setPomoSeconds(POMODORO_WORK_SECONDS);
    }
    setPomoRunning(true);
  };

  const pomoTotal = pomoPhase === 'work' ? POMODORO_WORK_SECONDS : POMODORO_BREAK_SECONDS;
  const pomoProgress = Math.max(0, Math.min(1, (pomoTotal - pomoSeconds) / pomoTotal));
  const linkedTodo = pendingTodos.find((t) => t.id === linkedTodoId) || null;

  return (
    <div className="h-full overflow-y-auto bg-transparent">
      <div className="max-w-4xl mx-auto px-6 py-7 space-y-5">
        {/* Header */}
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-baseline gap-3">
            <h1 className="font-editorial text-2xl font-semibold text-[var(--cg-ink)] tracking-tight">
              Afazeres
            </h1>
            <span className="font-mono text-xs tabular-nums text-[var(--cg-ink-muted)]">
              {openCount} / {data.todos.length}
            </span>
          </div>

          {doneCount > 0 && (
            <button
              type="button"
              onClick={clearDone}
              title="Limpar concluídas"
              aria-label="Limpar tarefas concluídas"
              className="p-2 rounded-lg text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] hover:bg-white/[0.04] transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Integrated Pomodoro Timer (25/5 min) — TickTick / Notion style */}
        <section
          aria-label="Timer Pomodoro"
          className="rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 44 44" className="w-12 h-12 -rotate-90">
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    className="text-white/[0.08]"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r="18"
                    fill="none"
                    stroke={pomoPhase === 'work' ? 'var(--cg-accent)' : '#10B981'}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 18}
                    strokeDashoffset={2 * Math.PI * 18 * (1 - pomoProgress)}
                    className="transition-all duration-300"
                  />
                </svg>
                {pomoPhase === 'work' ? (
                  <Timer className="w-4 h-4 text-[var(--cg-accent-text)] absolute" />
                ) : (
                  <Coffee className="w-4 h-4 text-emerald-400 absolute" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-2xl font-semibold tabular-nums tracking-tight text-[var(--cg-ink)]">
                    {formatTimerClock(pomoSeconds)}
                  </span>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)]">
                    <button
                      type="button"
                      onClick={() => switchPomodoroPhase('work')}
                      className={`px-2 py-0.5 text-[10.5px] font-medium rounded-md transition-colors ${
                        pomoPhase === 'work'
                          ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                          : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                      }`}
                    >
                      Foco 25m
                    </button>
                    <button
                      type="button"
                      onClick={() => switchPomodoroPhase('break')}
                      className={`px-2 py-0.5 text-[10.5px] font-medium rounded-md transition-colors ${
                        pomoPhase === 'break'
                          ? 'bg-emerald-500/18 text-emerald-300'
                          : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                      }`}
                    >
                      Pausa 5m
                    </button>
                  </div>
                </div>
                <div className="text-[11px] text-[var(--cg-ink-muted)] truncate mt-0.5">
                  {linkedTodo ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Target className="w-3 h-3 text-[var(--cg-accent-text)] shrink-0" />
                      <span className="truncate text-[var(--cg-ink)]">{linkedTodo.text}</span>
                      {(linkedTodo.pomodoroSessions || 0) > 0 && (
                        <span className="font-mono text-[10px] text-[var(--cg-accent-text)] shrink-0">
                          · {linkedTodo.pomodoroSessions}×
                        </span>
                      )}
                    </span>
                  ) : (
                    <span>Vincule a uma tarefa pendente para registrar suas sessões</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={linkedTodoId}
                onChange={(e) => setLinkedTodoId(e.target.value)}
                aria-label="Vincular tarefa ao Pomodoro"
                className="max-w-[210px] px-2.5 py-1.5 text-xs rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              >
                <option value="">Sem tarefa vinculada</option>
                {pendingTodos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.text}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setPomoRunning((r) => !r)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-white transition-colors ${
                  pomoRunning
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : pomoPhase === 'work'
                    ? 'bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)]'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {pomoRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Iniciar</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={resetPomodoro}
                title="Reiniciar timer"
                aria-label="Reiniciar timer"
                className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {pomoBanner && (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-400/25 text-xs text-emerald-300 flex items-center justify-between">
              <span>{pomoBanner}</span>
              <button
                type="button"
                onClick={() => setPomoBanner(null)}
                aria-label="Fechar aviso"
                className="p-0.5 hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </section>

        {/* Weekly Summary: Completed Tasks & Pomodoro Sessions */}
        <section
          aria-label="Resumo semanal de produtividade"
          className="p-3.5 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--cg-ink-muted)]">
              <BarChart3 className="w-3.5 h-3.5 text-[var(--cg-accent-text)]" />
              <span>Resumo Semanal</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-[var(--cg-ink)]">
                <strong className="font-mono text-emerald-400">{weeklySummary.weekDone}</strong>{' '}
                concluídas
              </span>
              <span className="text-[var(--cg-ink)]">
                <strong className="font-mono text-[var(--cg-accent-text)]">
                  {weeklySummary.totalPomos}
                </strong>{' '}
                Pomodoros
              </span>
              <span className="text-[var(--cg-ink-muted)] font-mono text-[11px]">
                {weeklySummary.focusMinutes} min foco · {weeklySummary.completionPct}% geral
              </span>
            </div>
          </div>
          <div className="flex items-end gap-1.5 h-12 shrink-0">
            {weeklySummary.days.map((d) => {
              const total = d.done + d.pomos;
              const hPct = total === 0 ? 12 : Math.max(22, Math.round((total / weeklySummary.maxDayActivity) * 100));
              const isToday = d.iso === todayIso;
              return (
                <div
                  key={d.iso}
                  title={`${d.label} (${formatDateShortPt(d.iso)}): ${d.done} concluídas · ${d.pomos} Pomodoros`}
                  className="flex flex-col items-center gap-1 w-6"
                >
                  <div className="w-3 h-8 rounded-full bg-white/[0.06] flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-full transition-all ${
                        total === 0
                          ? 'bg-white/10'
                          : isToday
                          ? 'bg-[var(--cg-accent)]'
                          : 'bg-emerald-400/75'
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[9px] font-mono ${
                      isToday ? 'text-[var(--cg-accent-text)] font-semibold' : 'text-[var(--cg-ink-muted)]'
                    }`}
                  >
                    {d.label.slice(0, 1)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Fast Capture Bar */}
        <form
          onSubmit={handleAdd}
          className="p-3.5 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] space-y-2.5"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Nova tarefa..."
              aria-label="Nova tarefa"
              className="flex-1 min-w-0 px-3 py-2 text-sm rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
            <button
              type="submit"
              title="Adicionar tarefa"
              aria-label="Adicionar tarefa"
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              title="Data de entrega"
              aria-label="Data de entrega"
              className="px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            />

            <button
              type="button"
              onClick={cyclePriority}
              title={`Prioridade: ${PRIORITY_META[priority].label}`}
              aria-label={`Prioridade: ${PRIORITY_META[priority].label}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
            >
              <Flag className="w-3 h-3" style={{ color: PRIORITY_META[priority].color }} />
              <span>{PRIORITY_META[priority].label}</span>
            </button>

            <input
              type="text"
              list="cal-todo-subjects"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Matéria"
              aria-label="Matéria"
              className="w-36 px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
            />
            <datalist id="cal-todo-subjects">
              {subjects.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>

            {data.professors.length > 0 && (
              <select
                value={profId}
                onChange={(e) => setProfId(e.target.value)}
                aria-label="Professor"
                className="px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              >
                <option value="">Professor —</option>
                {data.professors.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowOnCalendar((v) => !v)}
              title={
                showOnCalendar
                  ? 'Exibir na grade do calendário (ativo)'
                  : 'Não exibir na grade do calendário'
              }
              aria-label="Exibir no calendário"
              aria-pressed={showOnCalendar}
              className={`ml-auto w-7 h-7 inline-flex items-center justify-center rounded-lg border transition-colors ${
                showOnCalendar
                  ? 'border-[var(--cg-accent)]/40 bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                  : 'border-[var(--cg-border)] bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)]'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        {/* Filter, Smart Chips & Sort Controls */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Primary status tabs */}
            <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)]">
              {(
                [
                  { id: 'abertas', label: 'Abertas', count: openCount },
                  { id: 'todas', label: 'Todas', count: data.todos.length },
                  { id: 'feitas', label: 'Feitas', count: doneCount },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                    filter === tab.id
                      ? 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]'
                      : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-65">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {subjects.length > 0 && (
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  aria-label="Filtrar por matéria"
                  className="px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] focus:outline-none focus:border-[var(--cg-accent)]"
                >
                  <option value="">Todas as matérias</option>
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                aria-label="Ordenar"
                className="px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] focus:outline-none focus:border-[var(--cg-accent)]"
              >
                <option value="prioridade">Prioridade</option>
                <option value="data">Data</option>
                <option value="materia">Matéria</option>
                <option value="recente">Recentes</option>
              </select>
            </div>
          </div>

          {/* Quick Smart Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilter((f) => (f === 'hoje' ? 'abertas' : 'hoje'))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                filter === 'hoje'
                  ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/50 text-[var(--cg-accent-text)]'
                  : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <CalendarDays className="w-3 h-3" />
              <span>Para Hoje</span>
              <span className="font-mono text-[10px] tabular-nums opacity-75">{todayCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setFilter((f) => (f === 'atrasados' ? 'abertas' : 'atrasados'))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                filter === 'atrasados'
                  ? 'bg-rose-500/18 border-rose-400/50 text-rose-300'
                  : overdueCount > 0
                  ? 'bg-rose-500/8 border-rose-400/25 text-rose-300/90 hover:border-rose-400/45'
                  : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <AlertCircle className="w-3 h-3" />
              <span>Atrasados</span>
              <span className="font-mono text-[10px] tabular-nums opacity-80">{overdueCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setFilter((f) => (f === 'sem_prazo' ? 'abertas' : 'sem_prazo'))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                filter === 'sem_prazo'
                  ? 'bg-[var(--cg-accent-soft)] border-[var(--cg-accent)]/50 text-[var(--cg-accent-text)]'
                  : 'bg-[var(--cg-surface)] border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Clock className="w-3 h-3" />
              <span>Sem Prazo</span>
              <span className="font-mono text-[10px] tabular-nums opacity-75">
                {noDueDateCount}
              </span>
            </button>
          </div>
        </div>

        {/* Task List with Collapsible Subtasks */}
        <div className="rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] divide-y divide-white/[0.05]">
          {visibleTodos.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--cg-ink-muted)]">
              Nenhuma tarefa neste filtro.
            </div>
          ) : (
            visibleTodos.map((td) => {
              const prof = td.professorId ? profMap.get(td.professorId) : undefined;
              const overdue = !td.checked && Boolean(td.dueDate && td.dueDate < todayIso);
              const isEditing = editingId === td.id;
              const subtasks = td.subtasks || [];
              const doneSubCount = subtasks.filter((s) => s.done).length;
              const isExpanded = Boolean(expandedIds[td.id]);
              const isLinkedToPomo = linkedTodoId === td.id;

              return (
                <div
                  key={td.id}
                  onContextMenu={(e) =>
                    openMenu(
                      e,
                      [
                        {
                          id: 'td_tog',
                          label: td.checked ? 'Reabrir Tarefa' : 'Concluir Tarefa',
                          icon: <Check className="w-3.5 h-3.5" />,
                          onSelect: () => toggleTodo(td.id),
                        },
                        ...(!td.checked
                          ? [
                              {
                                id: 'td_pomo',
                                label: 'Iniciar Timer Pomodoro',
                                icon: <Timer className="w-3.5 h-3.5" />,
                                onSelect: () => focusOnTask(td.id),
                              },
                              {
                                id: 'td_postpone',
                                label: 'Adiar para Amanhã',
                                icon: <CalendarDays className="w-3.5 h-3.5" />,
                                onSelect: () => postponeTodoToTomorrow(td),
                              },
                            ]
                          : []),
                        {
                          id: 'td_sub',
                          label: isExpanded ? 'Recolher subtarefas' : 'Gerenciar subtarefas',
                          icon: <ListChecks className="w-3.5 h-3.5" />,
                          onSelect: () => toggleExpanded(td.id),
                        },
                        { type: 'divider', id: 'td_d0' },
                        {
                          id: 'td_p_hi',
                          label: 'Prioridade alta',
                          onSelect: () => updateTodo(td.id, { priority: 'alta' }),
                        },
                        {
                          id: 'td_p_md',
                          label: 'Prioridade média',
                          onSelect: () => updateTodo(td.id, { priority: 'media' }),
                        },
                        {
                          id: 'td_p_lo',
                          label: 'Prioridade baixa',
                          onSelect: () => updateTodo(td.id, { priority: 'baixa' }),
                        },
                        {
                          id: 'td_dup',
                          label: 'Duplicar',
                          icon: <Copy className="w-3.5 h-3.5" />,
                          onSelect: () =>
                            onUpdateData((prev) => ({
                              ...prev,
                              todos: [
                                {
                                  ...td,
                                  id: generateId('ctd'),
                                  checked: false,
                                  subtasks: (td.subtasks || []).map((s) => ({
                                    ...s,
                                    id: generateId('sub'),
                                    done: false,
                                  })),
                                  pomodoroSessions: 0,
                                  createdAt: new Date().toISOString(),
                                },
                                ...prev.todos,
                              ],
                            })),
                        },
                        { type: 'divider', id: 'td_d1' },
                        {
                          id: 'td_del',
                          label: 'Excluir',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          danger: true,
                          onSelect: () => deleteTodo(td.id),
                        },
                      ],
                      td.text
                    )
                  }
                  className={`transition-colors ${
                    isLinkedToPomo ? 'bg-[var(--cg-accent)]/[0.06]' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="group flex items-center gap-2.5 px-4 py-3">
                    {/* Expand/collapse subtask chevron */}
                    <button
                      type="button"
                      onClick={() => toggleExpanded(td.id)}
                      title={isExpanded ? 'Recolher subtarefas' : 'Expandir subtarefas'}
                      aria-label={isExpanded ? 'Recolher subtarefas' : 'Expandir subtarefas'}
                      aria-expanded={isExpanded}
                      className={`w-5 h-5 inline-flex items-center justify-center rounded text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors shrink-0 ${
                        subtasks.length > 0 || isExpanded
                          ? 'opacity-90'
                          : 'opacity-35 group-hover:opacity-90'
                      }`}
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleTodo(td.id)}
                      aria-label={td.checked ? `Reabrir ${td.text}` : `Concluir ${td.text}`}
                      title={td.checked ? 'Reabrir' : 'Concluir'}
                      className={`w-4.5 h-4.5 rounded-md border inline-flex items-center justify-center shrink-0 transition-colors ${
                        td.checked
                          ? 'bg-[var(--cg-accent)] border-[var(--cg-accent)] text-white'
                          : 'border-[#3D4759] hover:border-[var(--cg-accent)]'
                      }`}
                    >
                      {td.checked && <Check className="w-3 h-3" />}
                    </button>

                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          onBlur={() => {
                            if (editingText.trim()) updateTodo(td.id, { text: editingText.trim() });
                            setEditingId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (editingText.trim()) updateTodo(td.id, { text: editingText.trim() });
                              setEditingId(null);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="w-full px-2 py-0.5 text-sm rounded bg-[var(--cg-surface-soft)] border border-[var(--cg-accent)] text-[var(--cg-ink)] focus:outline-none"
                        />
                      ) : (
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            onDoubleClick={() => {
                              setEditingId(td.id);
                              setEditingText(td.text);
                            }}
                            className={`text-sm truncate ${
                              td.checked
                                ? 'line-through text-[var(--cg-ink-muted)]'
                                : 'text-[var(--cg-ink)]'
                            }`}
                          >
                            {td.text}
                          </div>

                          {/* Subtask progress pill (e.g. 2/4) */}
                          {subtasks.length > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleExpanded(td.id)}
                              title="Subtarefas concluídas"
                              className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums border transition-colors ${
                                doneSubCount === subtasks.length
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                                  : 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink-muted)] border-[var(--cg-border)] hover:text-[var(--cg-ink)]'
                              }`}
                            >
                              <ListChecks className="w-2.5 h-2.5" />
                              <span>
                                {doneSubCount}/{subtasks.length}
                              </span>
                            </button>
                          )}

                          {/* Pomodoro sessions pill */}
                          {(td.pomodoroSessions || 0) > 0 && (
                            <span
                              title={`${td.pomodoroSessions} sessões Pomodoro`}
                              className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)] border border-[var(--cg-accent)]/25"
                            >
                              <Timer className="w-2.5 h-2.5" />
                              <span>{td.pomodoroSessions}</span>
                            </span>
                          )}
                        </div>
                      )}

                      {(td.subject || td.dueDate || prof) && (
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--cg-ink-muted)] truncate">
                          {td.dueDate && (
                            <span
                              className={`font-mono tabular-nums ${
                                overdue ? 'text-[#F87171]' : ''
                              }`}
                            >
                              {td.dueDate === todayIso ? 'Hoje' : formatDateShortPt(td.dueDate)}
                            </span>
                          )}
                          {td.dueDate && td.subject && <span aria-hidden="true">·</span>}
                          {td.subject && <span>{td.subject}</span>}
                          {prof && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => onOpenProfessor(prof.id)}
                                className="hover:text-[var(--cg-accent-text)] hover:underline underline-offset-2"
                              >
                                {prof.name}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Quick Focus in Pomodoro button */}
                    {!td.checked && (
                      <button
                        type="button"
                        onClick={() => focusOnTask(td.id)}
                        title={
                          isLinkedToPomo
                            ? 'Tarefa ativa no Pomodoro'
                            : 'Focar nesta tarefa no Pomodoro'
                        }
                        aria-label={`Focar ${td.text} no Pomodoro`}
                        className={`p-1 rounded-lg transition-all shrink-0 ${
                          isLinkedToPomo
                            ? 'bg-[var(--cg-accent-soft)] text-[var(--cg-accent-text)]'
                            : 'opacity-0 group-hover:opacity-100 text-[var(--cg-ink-muted)] hover:text-[var(--cg-accent-text)] hover:bg-white/[0.05]'
                        }`}
                      >
                        <Timer className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <Flag
                      className="w-3.5 h-3.5 shrink-0 opacity-80"
                      style={{ color: PRIORITY_META[td.priority].color }}
                      aria-label={`Prioridade ${PRIORITY_META[td.priority].label}`}
                    />

                    <button
                      type="button"
                      onClick={() => deleteTodo(td.id)}
                      title="Excluir"
                      aria-label={`Excluir ${td.text}`}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] rounded transition-opacity shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Collapsible Subtasks Drawer */}
                  {isExpanded && (
                    <div className="pl-12 pr-4 pb-3.5 pt-0.5 space-y-1.5">
                      {subtasks.map((sub) => (
                        <div
                          key={sub.id}
                          className="group/sub flex items-center gap-2 py-1 px-2 rounded-lg hover:bg-white/[0.03]"
                        >
                          <button
                            type="button"
                            onClick={() => toggleSubtask(td.id, sub.id)}
                            aria-label={
                              sub.done
                                ? `Desmarcar subtarefa ${sub.text}`
                                : `Concluir subtarefa ${sub.text}`
                            }
                            className={`w-3.5 h-3.5 rounded border inline-flex items-center justify-center shrink-0 transition-colors ${
                              sub.done
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'border-[#3D4759] hover:border-[var(--cg-accent)]'
                            }`}
                          >
                            {sub.done && <Check className="w-2.5 h-2.5" />}
                          </button>
                          <span
                            className={`text-xs flex-1 min-w-0 truncate ${
                              sub.done
                                ? 'line-through text-[var(--cg-ink-muted)]'
                                : 'text-[var(--cg-ink)]'
                            }`}
                          >
                            {sub.text}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeSubtask(td.id, sub.id)}
                            title="Remover subtarefa"
                            aria-label={`Remover subtarefa ${sub.text}`}
                            className="opacity-0 group-hover/sub:opacity-100 p-0.5 text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] transition-opacity"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          addSubtask(td.id);
                        }}
                        className="flex items-center gap-1.5 pt-0.5"
                      >
                        <input
                          type="text"
                          value={subtaskDrafts[td.id] || ''}
                          onChange={(e) =>
                            setSubtaskDrafts((prev) => ({ ...prev, [td.id]: e.target.value }))
                          }
                          placeholder="Adicionar subtarefa..."
                          aria-label="Nova subtarefa"
                          className="flex-1 min-w-0 px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] placeholder:text-[var(--cg-ink-muted)]/60 focus:outline-none focus:border-[var(--cg-accent)]"
                        />
                        <button
                          type="submit"
                          disabled={!(subtaskDrafts[td.id] || '').trim()}
                          title="Adicionar subtarefa"
                          aria-label="Adicionar subtarefa"
                          className="px-2 py-1 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-xs text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-40 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
