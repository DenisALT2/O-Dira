import { BookOpen, Camera, Clock, Users } from 'lucide-react';
import type {
  CalendarWorkspaceData,
  ProfessorProfile,
  StudySubTab,
} from '../../types/vault';
import { TimetableView } from './TimetableView';
import { ProfessorsView } from './ProfessorsView';
import { StudyGalleryView } from './StudyGalleryView';
import { BlackboardGalleryView } from './BlackboardGalleryView';

interface StudiesHubViewProps {
  data: CalendarWorkspaceData;
  subTab: StudySubTab;
  onSelectSubTab: (tab: StudySubTab) => void;
  activeProfessorId: string | null;
  onSelectProfessorId: (id: string | null) => void;
  activeStudyDocId: string | null;
  onSelectStudyDocId: (id: string | null) => void;
  onUpdateData: (updater: (prev: CalendarWorkspaceData) => CalendarWorkspaceData) => void;
  onCreateStudyDocForSubject: (subject: string, profId?: string) => void;
  onCreateStudyDocForProfessor: (prof: ProfessorProfile) => void;
  onOpenCalendar: () => void;
  externalCreateTrigger?: number;
  onExportBlackboardToGallery?: (name: string, blob: Blob) => Promise<void>;
  onNotify?: (msg: string) => void;
}

const SUBTABS: Array<{ id: StudySubTab; label: string; icon: typeof Clock }> = [
  { id: 'horarios', label: 'Horários', icon: Clock },
  { id: 'professores', label: 'Professores', icon: Users },
  { id: 'materiais', label: 'Materiais', icon: BookOpen },
  { id: 'lousa', label: 'Lousa', icon: Camera },
];

export function StudiesHubView({
  data,
  subTab,
  onSelectSubTab,
  activeProfessorId,
  onSelectProfessorId,
  activeStudyDocId,
  onSelectStudyDocId,
  onUpdateData,
  onCreateStudyDocForSubject,
  onCreateStudyDocForProfessor,
  onOpenCalendar,
  externalCreateTrigger,
  onExportBlackboardToGallery,
  onNotify,
}: StudiesHubViewProps) {
  return (
    <div className="h-full flex flex-col bg-[var(--cg-bg)]">
      {/* Clean top subtab bar */}
      <div className="px-5 border-b border-[var(--cg-border)] bg-[var(--cg-surface)] flex items-center gap-1 overflow-x-auto shrink-0">
        {SUBTABS.map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          const count =
            id === 'professores'
              ? data.professors.length
              : id === 'materiais'
                ? data.studyDocs.length
                : id === 'lousa'
                  ? (data.blackboardPhotos || []).length
                  : 0;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectSubTab(id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-[var(--cg-accent)] text-[var(--cg-text)]'
                  : 'border-transparent text-[var(--cg-text-muted)] hover:text-[var(--cg-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {count > 0 && (
                <span className="font-mono text-[10px] tabular-nums opacity-65">{count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Subtab Content */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {subTab === 'horarios' && (
          <TimetableView
            data={data}
            onUpdateData={onUpdateData}
            onOpenProfessor={(profId) => {
              onSelectProfessorId(profId);
              onSelectSubTab('professores');
            }}
            onCreateStudyDocForSubject={(subject, profId) => {
              onCreateStudyDocForSubject(subject, profId);
              onSelectSubTab('materiais');
            }}
            externalCreateTrigger={externalCreateTrigger}
          />
        )}

        {subTab === 'professores' && (
          <ProfessorsView
            data={data}
            selectedId={activeProfessorId}
            onSelectId={onSelectProfessorId}
            onUpdateData={onUpdateData}
            onOpenStudyDoc={(docId) => {
              onSelectStudyDocId(docId);
              onSelectSubTab('materiais');
            }}
            onCreateStudyDocForProfessor={(prof) => {
              onCreateStudyDocForProfessor(prof);
              onSelectSubTab('materiais');
            }}
            onOpenTimetable={() => onSelectSubTab('horarios')}
            onOpenCalendar={onOpenCalendar}
            externalCreateTrigger={externalCreateTrigger}
          />
        )}

        {subTab === 'materiais' && (
          <StudyGalleryView
            data={data}
            activeDocId={activeStudyDocId}
            onSelectDocId={onSelectStudyDocId}
            onUpdateData={onUpdateData}
            onOpenProfessor={(profId) => {
              onSelectProfessorId(profId);
              onSelectSubTab('professores');
            }}
            externalCreateTrigger={externalCreateTrigger}
          />
        )}

        {subTab === 'lousa' && (
          <BlackboardGalleryView
            data={data}
            onUpdateData={onUpdateData}
            onExportBlackboardToGallery={onExportBlackboardToGallery}
            onNotify={onNotify}
          />
        )}
      </div>
    </div>
  );
}
