import { useMemo, useState, type FormEvent } from 'react';
import {
  CalendarDays,
  Check,
  Copy,
  Flag,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CalendarTodo, CalendarWorkspaceData } from '../../types/vault';
import { formatDateShortPt, toIsoDate } from '../../utils/calendarLogic';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu } from '../ContextMenu';

type FilterMode = 'abertas' | 'hoje' | 'todas' | 'feitas';
type SortMode = 'recente' | 'data' | 'prioridade' | 'materia';

const PRIORITY_META: Record<
  CalendarTodo['priority'],
  { label: string; color: string; rank: number }
> = {
  alta: { label: 'Alta', color: '#EF4444', rank: 0 },
  media: { label: 'Média', color: '#F59E0B', rank: 1 },
  baixa: { label: 'Baixa', color: '#64748B', rank: 2 },
};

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

  const openCount = data.todos.filter((t) => !t.checked).length;
  const doneCount = data.todos.length - openCount;

  const visibleTodos = useMemo(() => {
    let list = [...data.todos];
    if (filter === 'abertas') list = list.filter((t) => !t.checked);
    else if (filter === 'feitas') list = list.filter((t) => t.checked);
    else if (filter === 'hoje') list = list.filter((t) => !t.checked && t.dueDate === todayIso);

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

  const clearDone = () => {
    onUpdateData((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => !t.checked),
    }));
  };

  const cyclePriority = () => {
    setPriority((p) => (p === 'alta' ? 'media' : p === 'media' ? 'baixa' : 'alta'));
  };

  return (
    <div className="h-full overflow-y-auto bg-[var(--cg-bg)]">
      <div className="max-w-4xl mx-auto px-6 py-7 space-y-6">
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

        {/* Filter & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)]">
            {(
              [
                { id: 'abertas', label: 'Abertas' },
                { id: 'hoje', label: 'Hoje' },
                { id: 'todas', label: 'Todas' },
                { id: 'feitas', label: 'Feitas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                  filter === tab.id
                    ? 'bg-[var(--cg-surface-soft)] text-[var(--cg-ink)]'
                    : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
                }`}
              >
                {tab.label}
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

        {/* Task List */}
        <div className="rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] divide-y divide-white/[0.05]">
          {visibleTodos.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--cg-ink-muted)]">—</div>
          ) : (
            visibleTodos.map((td) => {
              const prof = td.professorId ? profMap.get(td.professorId) : undefined;
              const overdue = !td.checked && td.dueDate && td.dueDate < todayIso;
              const isEditing = editingId === td.id;

              return (
                <div
                  key={td.id}
                  onContextMenu={(e) =>
                    openMenu(
                      e,
                      [
                        {
                          id: 'td_tog',
                          label: td.checked ? 'Reabrir' : 'Concluir',
                          icon: <Check className="w-3.5 h-3.5" />,
                          onSelect: () => toggleTodo(td.id),
                        },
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
                  className="group flex items-center gap-3 px-4 py-3 hover:bg-white/[0.02] transition-colors"
                >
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
                    )}

                    {(td.subject || td.dueDate || prof) && (
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--cg-ink-muted)] truncate">
                        {td.dueDate && (
                          <span
                            className={`font-mono tabular-nums ${
                              overdue ? 'text-[#F87171]' : ''
                            }`}
                          >
                            {formatDateShortPt(td.dueDate)}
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
                    className="opacity-0 group-hover:opacity-100 p-1 text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] rounded transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
