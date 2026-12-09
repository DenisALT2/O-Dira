import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import type { StandaloneTask, VaultNote } from '../types/vault';
import { extractInlineTasks, todayIsoDate } from '../utils/vaultLogic';
import { useContextMenu } from './ContextMenu';

interface JournalTasksViewProps {
  notes: VaultNote[];
  standaloneTasks: StandaloneTask[];
  onOpenOrCreateJournal: (isoDate: string) => void;
  onSelectNote: (noteId: string) => void;
  onToggleNoteTask: (noteId: string, blockId: string) => void;
  onAddStandaloneTask: (text: string, priority: StandaloneTask['priority'], dueDate?: string) => void;
  onToggleStandaloneTask: (taskId: string) => void;
  onDeleteStandaloneTask: (taskId: string) => void;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const PRIORITY_LABEL: Record<StandaloneTask['priority'], string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

export function JournalTasksView({
  notes,
  standaloneTasks,
  onOpenOrCreateJournal,
  onSelectNote,
  onToggleNoteTask,
  onAddStandaloneTask,
  onToggleStandaloneTask,
  onDeleteStandaloneTask,
}: JournalTasksViewProps) {
  const { openMenu } = useContextMenu();
  const today = todayIsoDate();
  const nowDate = new Date();
  const [viewYear, setViewYear] = useState(nowDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(nowDate.getMonth());
  const [taskFilter, setTaskFilter] = useState<'pendentes' | 'concluidas' | 'todas'>('pendentes');
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<StandaloneTask['priority']>('media');
  const [newTaskDue, setNewTaskDue] = useState('');

  const journalByDate = useMemo(() => {
    const map = new Map<string, VaultNote>();
    for (const n of notes) {
      if (n.journalDate) map.set(n.journalDate, n);
    }
    return map;
  }, [notes]);

  const journalNotes = useMemo(
    () =>
      notes
        .filter((n) => n.type === 'diario' || Boolean(n.journalDate))
        .sort((a, b) => (b.journalDate || b.updatedAt).localeCompare(a.journalDate || a.updatedAt)),
    [notes]
  );

  const inlineTasks = useMemo(() => extractInlineTasks(notes), [notes]);

  const totalCount = standaloneTasks.length + inlineTasks.length;
  const doneCount =
    standaloneTasks.filter((t) => t.checked).length + inlineTasks.filter((t) => t.checked).length;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const filteredStandalone = standaloneTasks.filter((t) =>
    taskFilter === 'todas' ? true : taskFilter === 'pendentes' ? !t.checked : t.checked
  );
  const filteredInline = inlineTasks.filter((t) =>
    taskFilter === 'todas' ? true : taskFilter === 'pendentes' ? !t.checked : t.checked
  );

  // Calendar grid cells
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const rawMonthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });
  const monthLabel = rawMonthLabel.charAt(0).toUpperCase() + rawMonthLabel.slice(1);

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    onAddStandaloneTask(newTaskText.trim(), newTaskPriority, newTaskDue || undefined);
    setNewTaskText('');
    setNewTaskDue('');
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[1160px] mx-auto px-6 md:px-10 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold text-[#111827] dark:text-[#F8FAFC]">
            Diário e Tarefas
          </h1>
          <button
            type="button"
            onClick={() => onOpenOrCreateJournal(today)}
            title="Abrir diário de hoje"
            aria-label="Abrir diário de hoje"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap"
          >
            Hoje
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Monthly Calendar + Recent Journal Logs */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-base font-semibold text-[var(--cg-ink)]">
                  {monthLabel}
                </h2>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    aria-label="Mês anterior"
                    className="p-1 text-[#525B6B] hover:text-[#111827] dark:hover:text-white rounded hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    aria-label="Próximo mês"
                    className="p-1 text-[#525B6B] hover:text-[#111827] dark:hover:text-white rounded hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 text-center text-[11px] font-medium text-[#6B7280] dark:text-[#94A3B8]">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {Array.from({ length: firstDay }).map((_, idx) => (
                  <div key={`pad-${idx}`} />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
                    day
                  ).padStart(2, '0')}`;
                  const hasNote = journalByDate.has(iso);
                  const isToday = iso === today;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => onOpenOrCreateJournal(iso)}
                      onContextMenu={(e) =>
                        openMenu(
                          e,
                          [
                            {
                              id: `jr_day_${iso}`,
                              label: hasNote ? 'Abrir diário deste dia' : 'Criar diário deste dia',
                              icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                              onSelect: () => onOpenOrCreateJournal(iso),
                            },
                          ],
                          iso
                        )
                      }
                      title={hasNote ? `Abrir diário de ${iso}` : `Criar diário de ${iso}`}
                      className={`relative h-9 rounded-lg text-xs font-mono tabular-nums flex flex-col items-center justify-center transition-colors ${
                        isToday
                          ? 'bg-[#1D4ED8] text-white font-semibold'
                          : hasNote
                          ? 'bg-[#EFF6FF] dark:bg-[#1E293B] text-[#1D4ED8] dark:text-[#93C5FD] font-medium'
                          : 'text-[#374151] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E242E]'
                      }`}
                    >
                      <span>{day}</span>
                      {hasNote && (
                        <span
                          className={`w-1 h-1 rounded-full mt-0.5 ${
                            isToday ? 'bg-white' : 'bg-[#1D4ED8] dark:bg-[#60A5FA]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9] tabular-nums">
                Registros ({journalNotes.length})
              </h2>
              <div className="bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] rounded-xl divide-y divide-[#EEF0F3] dark:divide-[#212732]">
                {journalNotes.length === 0 ? (
                  <div className="p-4 text-xs text-[var(--cg-ink-muted)]">
                    Nenhum registro diário ainda.
                  </div>
                ) : (
                  journalNotes.map((jn) => (
                    <button
                      key={jn.id}
                      type="button"
                      onClick={() => onSelectNote(jn.id)}
                      className="w-full text-left px-4 py-3 hover:bg-[#F8F9FA] dark:hover:bg-[#1B212B] transition-colors flex items-center justify-between gap-3 first:rounded-t-xl last:rounded-b-xl"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{jn.title}</div>
                        <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] truncate mt-0.5">
                          {jn.summary || jn.blocks[0]?.content || 'Sem resumo.'}
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                    </button>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Right: Aggregated Global Tasks */}
          <div className="lg:col-span-7 space-y-5">
            <section className="bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Tarefas
                  </h2>
                  <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] font-mono tabular-nums mt-0.5">
                    {doneCount}/{totalCount} ({progressPct}%)
                  </p>
                </div>

                <div className="flex items-center gap-0.5 p-1 bg-[#F1F2F4] dark:bg-[#0E1116] rounded-lg">
                  {(
                    [
                      { id: 'pendentes', label: 'Pendentes' },
                      { id: 'concluidas', label: 'Concluídas' },
                      { id: 'todas', label: 'Todas' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTaskFilter(f.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                        taskFilter === f.id
                          ? 'bg-white dark:bg-[#1E2430] text-[#111827] dark:text-white shadow-xs'
                          : 'text-[#525B6B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clean thin progress bar */}
              <div className="w-full h-1.5 bg-[#E9ECEF] dark:bg-[#242A35] rounded-full overflow-hidden">
                <div
                  style={{ width: `${progressPct}%` }}
                  className="h-full bg-[#1D4ED8] dark:bg-[#60A5FA] transition-all duration-200"
                />
              </div>

              {/* Add Standalone Task */}
              <form onSubmit={handleAddTask} className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Adicionar nova tarefa do projeto..."
                  aria-label="Nova tarefa"
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D] focus:outline-none focus:border-[#1D4ED8]"
                />
                <select
                  value={newTaskPriority}
                  aria-label="Prioridade da tarefa"
                  onChange={(e) => setNewTaskPriority(e.target.value as StandaloneTask['priority'])}
                  className="px-2.5 py-2 text-xs rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                >
                  <option value="alta">Alta</option>
                  <option value="media">Média</option>
                  <option value="baixa">Baixa</option>
                </select>
                <input
                  type="date"
                  value={newTaskDue}
                  aria-label="Prazo opcional"
                  onChange={(e) => setNewTaskDue(e.target.value)}
                  className="px-2.5 py-2 text-xs font-mono rounded-lg bg-[#F8F9FA] dark:bg-[#0E1116] border border-[#DDE1E7] dark:border-[#2A313D]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </form>
            </section>

            {/* Standalone Project Tasks */}
            <section className="space-y-2">
              <h3 className="text-xs font-semibold text-[#525B6B] dark:text-[#94A3B8]">
                Tarefas diretas ({filteredStandalone.length})
              </h3>
              <div className="bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] rounded-xl divide-y divide-[#EEF0F3] dark:divide-[#212732]">
                {filteredStandalone.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-[#6B7280]">Nenhuma tarefa nesta aba.</div>
                ) : (
                  filteredStandalone.map((t) => (
                    <div
                      key={t.id}
                      onContextMenu={(e) =>
                        openMenu(
                          e,
                          [
                            {
                              id: `st_tog_${t.id}`,
                              label: t.checked ? 'Reabrir tarefa' : 'Concluir tarefa',
                              icon: <Check className="w-3.5 h-3.5" />,
                              onSelect: () => onToggleStandaloneTask(t.id),
                            },
                            { type: 'divider', id: `st_div_${t.id}` },
                            {
                              id: `st_del_${t.id}`,
                              label: 'Excluir tarefa',
                              icon: <Trash2 className="w-3.5 h-3.5" />,
                              danger: true,
                              onSelect: () => onDeleteStandaloneTask(t.id),
                            },
                          ],
                          'Tarefa'
                        )
                      }
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#F8F9FA] dark:hover:bg-[#1B212B]"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={t.checked}
                          aria-label={`Alternar tarefa ${t.text}`}
                          onClick={() => onToggleStandaloneTask(t.id)}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            t.checked
                              ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                              : 'border-[#9CA3AF] dark:border-[#4B5563]'
                          }`}
                        >
                          {t.checked && <Check className="w-3 h-3" />}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`text-sm ${
                              t.checked
                                ? 'line-through text-[#6B7280]'
                                : 'text-[#111827] dark:text-[#F1F5F9]'
                            }`}
                          >
                            {t.text}
                          </div>
                          <div className="text-[11px] text-[#6B7280] dark:text-[#94A3B8] mt-0.5">
                            Prioridade {PRIORITY_LABEL[t.priority]}
                            {t.dueDate ? ` · Prazo ${t.dueDate}` : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteStandaloneTask(t.id)}
                        aria-label={`Excluir tarefa ${t.text}`}
                        className="p-1 text-[#6B7280] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Inline Note Tasks */}
            <section className="space-y-2">
              <h3 className="text-xs font-semibold text-[#525B6B] dark:text-[#94A3B8]">
                Coletadas automaticamente nas notas ({filteredInline.length})
              </h3>
              <div className="bg-white dark:bg-[#161B22] border border-[#E2E5EA] dark:border-[#242A35] rounded-xl divide-y divide-[#EEF0F3] dark:divide-[#212732]">
                {filteredInline.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-[#6B7280]">
                    Nenhuma tarefa inline nesta aba. Use <span className="font-mono">/tarefa</span> em qualquer nota.
                  </div>
                ) : (
                  filteredInline.map((t) => (
                    <div
                      key={`${t.noteId}_${t.blockId}`}
                      onContextMenu={(e) =>
                        openMenu(
                          e,
                          [
                            {
                              id: `it_tog_${t.blockId}`,
                              label: t.checked ? 'Reabrir tarefa' : 'Concluir tarefa',
                              icon: <Check className="w-3.5 h-3.5" />,
                              onSelect: () => onToggleNoteTask(t.noteId, t.blockId),
                            },
                            {
                              id: `it_open_${t.blockId}`,
                              label: `Abrir ${t.noteTitle}`,
                              icon: <ArrowUpRight className="w-3.5 h-3.5" />,
                              onSelect: () => onSelectNote(t.noteId),
                            },
                          ],
                          'Tarefa na nota'
                        )
                      }
                      className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-[#F8F9FA] dark:hover:bg-[#1B212B]"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={t.checked}
                          aria-label={`Alternar tarefa ${t.text}`}
                          onClick={() => onToggleNoteTask(t.noteId, t.blockId)}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            t.checked
                              ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                              : 'border-[#9CA3AF] dark:border-[#4B5563]'
                          }`}
                        >
                          {t.checked && <Check className="w-3 h-3" />}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`text-sm ${
                              t.checked
                                ? 'line-through text-[#6B7280]'
                                : 'text-[#111827] dark:text-[#F1F5F9]'
                            }`}
                          >
                            {t.text || 'Tarefa sem texto'}
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectNote(t.noteId)}
                            className="text-[11px] text-[#1D4ED8] dark:text-[#60A5FA] hover:underline mt-0.5"
                          >
                            Abrir {t.noteTitle}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
