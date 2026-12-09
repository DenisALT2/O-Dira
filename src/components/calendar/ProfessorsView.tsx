import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Camera,
  Clock,
  Copy,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  TIMETABLE_WEEKDAYS,
  type CalendarWorkspaceData,
  type EvalMethod,
  type ProfessorProfile,
} from '../../types/vault';
import {
  CALENDAR_EVENT_COLORS,
  formatDateShortPt,
  getInitials,
  getWorkloadLevel,
  sumEvalWeights,
} from '../../utils/calendarLogic';
import { generateId } from '../../utils/vaultLogic';
import { useContextMenu } from '../ContextMenu';

const EVAL_BAR_COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#EF4444',
];

interface ProfessorsViewProps {
  data: CalendarWorkspaceData;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onUpdateData: (updater: (prev: CalendarWorkspaceData) => CalendarWorkspaceData) => void;
  onOpenStudyDoc: (docId: string) => void;
  onCreateStudyDocForProfessor: (prof: ProfessorProfile) => void;
  onOpenTimetable: () => void;
  onOpenCalendar: () => void;
  externalCreateTrigger?: number;
}

export function ProfessorsView({
  data,
  selectedId,
  onSelectId,
  onUpdateData,
  onOpenStudyDoc,
  onCreateStudyDocForProfessor,
  onOpenTimetable,
  onOpenCalendar,
  externalCreateTrigger,
}: ProfessorsViewProps) {
  const { openMenu } = useContextMenu();
  const [query, setQuery] = useState('');
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldVal, setNewFieldVal] = useState('');
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const createProfessor = () => {
    const now = new Date().toISOString();
    const color =
      CALENDAR_EVENT_COLORS[data.professors.length % CALENDAR_EVENT_COLORS.length].hex;
    const created: ProfessorProfile = {
      id: generateId('prof'),
      name: 'Novo professor',
      subject: '',
      nickname: '',
      avatarColor: color,
      workloadChance: 50,
      strictness: 3,
      attendanceStrictness: 3,
      evalMethods: [
        { id: generateId('ev'), name: 'Prova', weight: 60, frequency: 'Bimestral' },
        { id: generateId('ev'), name: 'Trabalho', weight: 40, frequency: 'Por unidade' },
      ],
      personality: '',
      likes: '',
      dislikes: '',
      catchphrase: '',
      notes: '',
      customFields: {},
      createdAt: now,
      updatedAt: now,
    };
    onUpdateData((prev) => ({ ...prev, professors: [created, ...prev.professors] }));
    onSelectId(created.id);
  };

  const lastTriggerRef = useRef(externalCreateTrigger || 0);
  useEffect(() => {
    if (externalCreateTrigger && externalCreateTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = externalCreateTrigger;
      createProfessor();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCreateTrigger]);

  const updateProfessor = (id: string, patch: Partial<ProfessorProfile>) => {
    onUpdateData((prev) => ({
      ...prev,
      professors: prev.professors.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const duplicateProfessor = (prof: ProfessorProfile) => {
    const now = new Date().toISOString();
    const copy: ProfessorProfile = {
      ...prof,
      id: generateId('prof'),
      name: `${prof.name} (cópia)`,
      evalMethods: prof.evalMethods.map((m) => ({ ...m, id: generateId('ev') })),
      customFields: { ...prof.customFields },
      createdAt: now,
      updatedAt: now,
    };
    onUpdateData((prev) => ({ ...prev, professors: [copy, ...prev.professors] }));
  };

  const deleteProfessor = (id: string) => {
    onUpdateData((prev) => ({
      ...prev,
      professors: prev.professors.filter((p) => p.id !== id),
      timetable: prev.timetable.map((t) =>
        t.professorId === id ? { ...t, professorId: undefined } : t
      ),
      events: prev.events.map((e) =>
        e.professorId === id ? { ...e, professorId: undefined } : e
      ),
      studyDocs: prev.studyDocs.map((d) =>
        d.professorId === id ? { ...d, professorId: undefined } : d
      ),
    }));
    if (selectedId === id) onSelectId(null);
  };

  const handleAvatarUpload = (profId: string, file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateProfessor(profId, { avatarUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.professors;
    return data.professors.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.subject.toLowerCase().includes(q) ||
        (p.nickname || '').toLowerCase().includes(q)
    );
  }, [data.professors, query]);

  const activeProf = data.professors.find((p) => p.id === selectedId) || null;

  const slotMap = useMemo(
    () => new Map(data.timeSlots.map((s) => [s.id, s])),
    [data.timeSlots]
  );

  // Full Character Sheet View
  if (activeProf) {
    const totalWeight = sumEvalWeights(activeProf.evalMethods);
    const workload = getWorkloadLevel(activeProf.workloadChance);
    const linkedClasses = data.timetable.filter((t) => t.professorId === activeProf.id);
    const linkedEvents = data.events
      .filter((e) => e.professorId === activeProf.id)
      .sort((a, b) => a.date.localeCompare(b.date));
    const linkedDocs = data.studyDocs
      .filter((d) => d.professorId === activeProf.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const updateEval = (mId: string, patch: Partial<EvalMethod>) => {
      updateProfessor(activeProf.id, {
        evalMethods: activeProf.evalMethods.map((m) =>
          m.id === mId ? { ...m, ...patch } : m
        ),
      });
    };

    const addEval = () => {
      const remaining = Math.max(0, Math.round(100 - totalWeight));
      updateProfessor(activeProf.id, {
        evalMethods: [
          ...activeProf.evalMethods,
          { id: generateId('ev'), name: '', weight: remaining || 10, frequency: '' },
        ],
      });
    };

    const removeEval = (mId: string) => {
      updateProfessor(activeProf.id, {
        evalMethods: activeProf.evalMethods.filter((m) => m.id !== mId),
      });
    };

    const addCustomField = () => {
      const k = newFieldKey.trim();
      if (!k) return;
      updateProfessor(activeProf.id, {
        customFields: { ...activeProf.customFields, [k]: newFieldVal.trim() },
      });
      setNewFieldKey('');
      setNewFieldVal('');
    };

    const removeCustomField = (key: string) => {
      const next = { ...activeProf.customFields };
      delete next[key];
      updateProfessor(activeProf.id, { customFields: next });
    };

    return (
      <div className="h-full overflow-y-auto bg-[var(--cg-bg)]">
        <div className="max-w-4xl mx-auto px-6 py-6 space-y-6">
          {/* Top toolbar */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onSelectId(null)}
              title="Voltar para professores"
              aria-label="Voltar para professores"
              className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onCreateStudyDocForProfessor(activeProf)}
                title="Novo documento de estudo"
                aria-label="Novo documento de estudo"
                className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors"
              >
                <BookOpen className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => duplicateProfessor(activeProf)}
                title="Duplicar ficha"
                aria-label="Duplicar ficha"
                className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] transition-colors"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => deleteProfessor(activeProf.id)}
                title="Excluir professor"
                aria-label="Excluir professor"
                className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-[var(--cg-border)] bg-[var(--cg-surface)] text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Character Identity Header */}
          <div className="flex flex-col sm:flex-row items-start gap-5 pb-6 border-b border-[var(--cg-border)]">
            <div className="shrink-0 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                title="Alterar foto"
                aria-label="Alterar foto"
                style={{ backgroundColor: activeProf.avatarColor }}
                className="group relative w-20 h-20 rounded-2xl overflow-hidden flex items-center justify-center text-white font-editorial text-2xl font-semibold shadow-md"
              >
                {activeProf.avatarUrl ? (
                  <img
                    src={activeProf.avatarUrl}
                    alt={activeProf.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitials(activeProf.name)
                )}
                <span className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <Camera className="w-5 h-5 text-white" />
                </span>
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAvatarUpload(activeProf.id, f);
                  e.target.value = '';
                }}
              />
              <div className="flex items-center gap-1">
                {CALENDAR_EVENT_COLORS.slice(0, 6).map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => updateProfessor(activeProf.id, { avatarColor: c.hex })}
                    title={c.label}
                    aria-label={c.label}
                    style={{ backgroundColor: c.hex }}
                    className={`w-2.5 h-2.5 rounded-full transition-transform ${
                      activeProf.avatarColor === c.hex
                        ? 'scale-125 ring-1 ring-white'
                        : 'opacity-45 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex-1 min-w-0 w-full space-y-2">
              <input
                type="text"
                value={activeProf.name}
                onChange={(e) => updateProfessor(activeProf.id, { name: e.target.value })}
                placeholder="Nome"
                aria-label="Nome do professor"
                className="w-full font-editorial text-3xl font-semibold bg-transparent text-[var(--cg-ink)] focus:outline-none tracking-tight"
              />
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={activeProf.subject}
                  onChange={(e) => updateProfessor(activeProf.id, { subject: e.target.value })}
                  placeholder="Matéria"
                  aria-label="Matéria"
                  className="bg-transparent text-sm text-[var(--cg-accent-text)] placeholder:text-[var(--cg-ink-muted)]/60 focus:outline-none border-b border-transparent focus:border-[var(--cg-border)] pb-0.5"
                />
                <span className="text-[var(--cg-ink-muted)]/50" aria-hidden="true">
                  ·
                </span>
                <input
                  type="text"
                  value={activeProf.nickname || ''}
                  onChange={(e) => updateProfessor(activeProf.id, { nickname: e.target.value })}
                  placeholder="Arquétipo / apelido"
                  aria-label="Arquétipo ou apelido"
                  className="bg-transparent text-sm text-[var(--cg-ink-muted)] placeholder:text-[var(--cg-ink-muted)]/50 focus:outline-none border-b border-transparent focus:border-[var(--cg-border)] pb-0.5"
                />
              </div>
              <input
                type="text"
                value={activeProf.catchphrase || ''}
                onChange={(e) => updateProfessor(activeProf.id, { catchphrase: e.target.value })}
                placeholder="“Frase marcante”"
                aria-label="Frase marcante"
                className="w-full bg-transparent text-xs italic text-[var(--cg-ink-muted)] placeholder:text-[var(--cg-ink-muted)]/40 focus:outline-none"
              />

              <div className="grid sm:grid-cols-3 gap-2.5 pt-2">
                <input
                  type="text"
                  value={activeProf.email || ''}
                  onChange={(e) => updateProfessor(activeProf.id, { email: e.target.value })}
                  placeholder="E-mail / contato"
                  aria-label="Contato"
                  className="px-3 py-1.5 text-xs rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                />
                <input
                  type="text"
                  value={activeProf.room || ''}
                  onChange={(e) => updateProfessor(activeProf.id, { room: e.target.value })}
                  placeholder="Sala"
                  aria-label="Sala"
                  className="px-3 py-1.5 text-xs rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                />
                <input
                  type="text"
                  value={activeProf.officeHours || ''}
                  onChange={(e) => updateProfessor(activeProf.id, { officeHours: e.target.value })}
                  placeholder="Atendimento"
                  aria-label="Horário de atendimento"
                  className="px-3 py-1.5 text-xs rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                />
              </div>
            </div>
          </div>

          {/* Character Stats / Metrics */}
          <div className="grid md:grid-cols-3 gap-4">
            {/* Chance de trabalhos */}
            <div className="p-4 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--cg-ink-muted)]">Chance de trabalhos</span>
                <span
                  className="font-mono font-semibold tabular-nums"
                  style={{ color: workload.color }}
                >
                  {activeProf.workloadChance}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={activeProf.workloadChance}
                onChange={(e) =>
                  updateProfessor(activeProf.id, { workloadChance: Number(e.target.value) })
                }
                aria-label="Chance de trabalhos"
                className="w-full accent-[var(--cg-accent)] cursor-pointer"
              />
              <div className="text-[11px] text-[var(--cg-ink-muted)]">{workload.label}</div>
            </div>

            {/* Rigor na correção */}
            <div className="p-4 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--cg-ink-muted)]">Rigor na correção</span>
                <span className="font-mono font-semibold tabular-nums text-[var(--cg-ink)]">
                  {activeProf.strictness} / 5
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {[1, 2, 3, 4, 5].map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => updateProfessor(activeProf.id, { strictness: lv })}
                    title={`Rigor ${lv}`}
                    aria-label={`Rigor ${lv} de 5`}
                    className={`h-2.5 rounded-full transition-colors ${
                      lv <= activeProf.strictness
                        ? 'bg-[var(--cg-accent)]'
                        : 'bg-white/[0.08] hover:bg-white/[0.18]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Cobrança de presença */}
            <div className="p-4 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--cg-ink-muted)]">Presença</span>
                <span className="font-mono font-semibold tabular-nums text-[var(--cg-ink)]">
                  {activeProf.attendanceStrictness} / 5
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 pt-1">
                {[1, 2, 3, 4, 5].map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() =>
                      updateProfessor(activeProf.id, { attendanceStrictness: lv })
                    }
                    title={`Presença ${lv}`}
                    aria-label={`Cobrança de presença ${lv} de 5`}
                    className={`h-2.5 rounded-full transition-colors ${
                      lv <= activeProf.attendanceStrictness
                        ? 'bg-[#10B981]'
                        : 'bg-white/[0.08] hover:bg-white/[0.18]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Evaluation Methods + Stacked Weight Bar */}
          <section className="p-5 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-editorial text-lg font-semibold text-[var(--cg-ink)]">
                  Métodos avaliativos
                </h2>
                <span
                  title={totalWeight === 100 ? 'Soma fechada em 100%' : 'A soma atual difere de 100%'}
                  className={`font-mono text-xs tabular-nums ${
                    totalWeight === 100 ? 'text-[#4ADE80]' : 'text-[#FBBF24]'
                  }`}
                >
                  {totalWeight}%
                </span>
              </div>
              <button
                type="button"
                onClick={addEval}
                title="Adicionar método avaliativo"
                aria-label="Adicionar método avaliativo"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:border-[var(--cg-accent)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeProf.evalMethods.length > 0 && totalWeight > 0 && (
              <div className="h-2 rounded-full overflow-hidden flex bg-white/[0.06]">
                {activeProf.evalMethods.map((m, idx) => {
                  const pct = (Math.max(0, m.weight) / Math.max(100, totalWeight)) * 100;
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={m.id}
                      title={`${m.name || 'Método'} · ${m.weight}%`}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: EVAL_BAR_COLORS[idx % EVAL_BAR_COLORS.length],
                      }}
                    />
                  );
                })}
              </div>
            )}

            <div className="space-y-2">
              {activeProf.evalMethods.length === 0 ? (
                <div className="py-4 text-center text-xs text-[var(--cg-ink-muted)]">—</div>
              ) : (
                activeProf.evalMethods.map((m, idx) => (
                  <div
                    key={m.id}
                    className="grid grid-cols-[12px_1fr_76px_130px_28px] items-center gap-2"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        backgroundColor: EVAL_BAR_COLORS[idx % EVAL_BAR_COLORS.length],
                      }}
                    />
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) => updateEval(m.id, { name: e.target.value })}
                      placeholder="Método"
                      aria-label="Nome do método avaliativo"
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                    />
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={5}
                        value={m.weight}
                        onChange={(e) =>
                          updateEval(m.id, { weight: Math.max(0, Number(e.target.value) || 0) })
                        }
                        aria-label="Peso percentual"
                        className="w-full px-2.5 pr-6 py-1.5 text-xs font-mono tabular-nums rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--cg-ink-muted)]">
                        %
                      </span>
                    </div>
                    <input
                      type="text"
                      value={m.frequency || ''}
                      onChange={(e) => updateEval(m.id, { frequency: e.target.value })}
                      placeholder="Frequência"
                      aria-label="Frequência"
                      className="px-2.5 py-1.5 text-xs rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => removeEval(m.id)}
                      title="Remover método"
                      aria-label="Remover método"
                      className="w-7 h-7 inline-flex items-center justify-center text-[var(--cg-ink-muted)] hover:text-[#FCA5A5] rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Character Profile Fields */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--cg-ink-muted)]">
                Personalidade & didática
              </label>
              <textarea
                rows={3}
                value={activeProf.personality}
                onChange={(e) => updateProfessor(activeProf.id, { personality: e.target.value })}
                placeholder="…"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-y"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--cg-ink-muted)]">
                Anotações
              </label>
              <textarea
                rows={3}
                value={activeProf.notes}
                onChange={(e) => updateProfessor(activeProf.id, { notes: e.target.value })}
                placeholder="…"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-y"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--cg-ink-muted)]">
                O que valoriza
              </label>
              <textarea
                rows={2}
                value={activeProf.likes}
                onChange={(e) => updateProfessor(activeProf.id, { likes: e.target.value })}
                placeholder="…"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-y"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--cg-ink-muted)]">
                O que evitar
              </label>
              <textarea
                rows={2}
                value={activeProf.dislikes}
                onChange={(e) => updateProfessor(activeProf.id, { dislikes: e.target.value })}
                placeholder="…"
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)] resize-y"
              />
            </div>
          </div>

          {/* Custom Attributes */}
          <section className="space-y-2.5 pt-2 border-t border-[var(--cg-border)]">
            <div className="text-xs font-medium text-[var(--cg-ink-muted)]">Atributos extras</div>
            {Object.entries(activeProf.customFields).map(([k, v]) => (
              <div key={k} className="flex items-center gap-2">
                <span className="w-40 text-xs text-[var(--cg-ink-muted)] truncate">{k}</span>
                <input
                  type="text"
                  value={v}
                  onChange={(e) =>
                    updateProfessor(activeProf.id, {
                      customFields: { ...activeProf.customFields, [k]: e.target.value },
                    })
                  }
                  className="flex-1 px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
                />
                <button
                  type="button"
                  onClick={() => removeCustomField(k)}
                  title="Remover atributo"
                  aria-label={`Remover ${k}`}
                  className="p-1 text-[var(--cg-ink-muted)] hover:text-[#FCA5A5]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newFieldKey}
                onChange={(e) => setNewFieldKey(e.target.value)}
                placeholder="Campo"
                aria-label="Nome do novo atributo"
                className="w-40 px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
              <input
                type="text"
                value={newFieldVal}
                onChange={(e) => setNewFieldVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomField();
                  }
                }}
                placeholder="Valor"
                aria-label="Valor do novo atributo"
                className="flex-1 px-2.5 py-1 text-xs rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
              <button
                type="button"
                onClick={addCustomField}
                title="Adicionar atributo"
                aria-label="Adicionar atributo"
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          {/* Auto-Linked Classes, Events & Study Docs */}
          {(linkedClasses.length > 0 || linkedEvents.length > 0 || linkedDocs.length > 0) && (
            <div className="grid md:grid-cols-3 gap-4 pt-3 border-t border-[var(--cg-border)]">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--cg-ink-muted)]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Aulas ({linkedClasses.length})</span>
                </div>
                {linkedClasses.length === 0 ? (
                  <div className="text-xs text-[var(--cg-ink-muted)]">—</div>
                ) : (
                  linkedClasses.map((cl) => {
                    const sl = slotMap.get(cl.slotId);
                    const wd = TIMETABLE_WEEKDAYS.find((w) => w.id === cl.day)?.short;
                    return (
                      <button
                        key={cl.id}
                        type="button"
                        onClick={onOpenTimetable}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[var(--cg-surface)] hover:bg-white/[0.04] text-xs text-[var(--cg-ink)] truncate"
                      >
                        {wd} · {sl?.start || ''} · {cl.subject}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--cg-ink-muted)]">
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>Eventos ({linkedEvents.length})</span>
                </div>
                {linkedEvents.length === 0 ? (
                  <div className="text-xs text-[var(--cg-ink-muted)]">—</div>
                ) : (
                  linkedEvents.slice(0, 6).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={onOpenCalendar}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[var(--cg-surface)] hover:bg-white/[0.04] text-xs text-[var(--cg-ink)] truncate"
                    >
                      <span className="font-mono tabular-nums text-[var(--cg-ink-muted)] mr-1.5">
                        {formatDateShortPt(ev.date)}
                      </span>
                      {ev.title}
                    </button>
                  ))
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--cg-ink-muted)]">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Estudos ({linkedDocs.length})</span>
                </div>
                {linkedDocs.length === 0 ? (
                  <div className="text-xs text-[var(--cg-ink-muted)]">—</div>
                ) : (
                  linkedDocs.slice(0, 6).map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onOpenStudyDoc(doc.id)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[var(--cg-surface)] hover:bg-white/[0.04] text-xs text-[var(--cg-ink)] truncate"
                    >
                      {doc.title}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Professors Gallery / Roster View
  return (
    <div className="h-full overflow-y-auto bg-[var(--cg-bg)]">
      <div className="max-w-6xl mx-auto px-6 py-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h1 className="font-editorial text-2xl font-semibold text-[var(--cg-ink)] tracking-tight">
              Professores
            </h1>
            <span className="font-mono text-xs tabular-nums text-[var(--cg-ink-muted)]">
              {data.professors.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--cg-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar..."
                aria-label="Buscar professores"
                className="w-48 pl-8 pr-3 py-1.5 text-xs rounded-xl bg-[var(--cg-surface)] border border-[var(--cg-border)] text-[var(--cg-ink)] focus:outline-none focus:border-[var(--cg-accent)]"
              />
            </div>

            <button
              type="button"
              onClick={createProfessor}
              title="Novo professor"
              aria-label="Novo professor"
              className="w-8 h-8 inline-flex items-center justify-center rounded-xl text-white bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-20 text-center text-sm text-[var(--cg-ink-muted)]">—</div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((prof) => {
              const wl = getWorkloadLevel(prof.workloadChance);
              const evalSummary = prof.evalMethods
                .filter((m) => m.name.trim())
                .slice(0, 3)
                .map((m) => `${m.name} ${m.weight}%`)
                .join(' · ');

              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => onSelectId(prof.id)}
                  onContextMenu={(e) =>
                    openMenu(
                      e,
                      [
                        {
                          id: 'pr_open',
                          label: 'Abrir ficha',
                          onSelect: () => onSelectId(prof.id),
                        },
                        {
                          id: 'pr_doc',
                          label: 'Novo estudo',
                          icon: <BookOpen className="w-3.5 h-3.5" />,
                          onSelect: () => onCreateStudyDocForProfessor(prof),
                        },
                        {
                          id: 'pr_dup',
                          label: 'Duplicar',
                          icon: <Copy className="w-3.5 h-3.5" />,
                          onSelect: () => duplicateProfessor(prof),
                        },
                        { type: 'divider', id: 'pr_d' },
                        {
                          id: 'pr_del',
                          label: 'Excluir',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          danger: true,
                          onSelect: () => deleteProfessor(prof.id),
                        },
                      ],
                      prof.name
                    )
                  }
                  className="text-left p-4 rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] hover:border-[var(--cg-accent)]/60 transition-colors space-y-3.5"
                >
                  <div className="flex items-center gap-3">
                    <div
                      style={{ backgroundColor: prof.avatarColor }}
                      className="w-11 h-11 rounded-xl overflow-hidden shrink-0 flex items-center justify-center text-white font-editorial text-base font-semibold"
                    >
                      {prof.avatarUrl ? (
                        <img
                          src={prof.avatarUrl}
                          alt={prof.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        getInitials(prof.name)
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[var(--cg-ink)] truncate">
                        {prof.name}
                      </div>
                      <div className="text-xs text-[var(--cg-ink-muted)] truncate">
                        {prof.subject || '—'}
                        {prof.nickname ? ` · ${prof.nickname}` : ''}
                      </div>
                    </div>
                  </div>

                  {/* Workload chance bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--cg-ink-muted)]">Trabalhos</span>
                      <span className="font-mono tabular-nums" style={{ color: wl.color }}>
                        {prof.workloadChance}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${prof.workloadChance}%`,
                          backgroundColor: wl.color,
                        }}
                      />
                    </div>
                  </div>

                  {/* Quiet unboxed footer metadata */}
                  <div className="text-[11px] text-[var(--cg-ink-muted)] truncate">
                    Rigor {prof.strictness}/5
                    {evalSummary ? ` · ${evalSummary}` : ''}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
