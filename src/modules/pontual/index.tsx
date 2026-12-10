import { lazy, Suspense } from 'react';
import type {
  CalendarSection,
  CalendarWorkspaceData,
  StudySubTab,
} from '../../types/vault';

const CalendarHomeView = lazy(() =>
  import('../../components/calendar/CalendarHomeView').then((m) => ({
    default: m.CalendarHomeView,
  }))
);
const SamsungCalendarView = lazy(() =>
  import('../../components/calendar/SamsungCalendarView').then((m) => ({
    default: m.SamsungCalendarView,
  }))
);
const CalendarTodosView = lazy(() =>
  import('../../components/calendar/CalendarTodosView').then((m) => ({
    default: m.CalendarTodosView,
  }))
);
const StudiesHubView = lazy(() =>
  import('../../components/calendar/StudiesHubView').then((m) => ({
    default: m.StudiesHubView,
  }))
);

export interface PontualModuleViewProps {
  workspaceName: string;
  calendarSection: CalendarSection;
  data: CalendarWorkspaceData;
  studySubTab: StudySubTab;
  activeProfessorId: string | null;
  activeStudyDocId: string | null;
  onUpdateData: (updater: (prev: CalendarWorkspaceData) => CalendarWorkspaceData) => void;
  onChangeCalendarSection: (sec: CalendarSection) => void;
  onSelectSubTab: (tab: StudySubTab) => void;
  onSelectProfessorId: (id: string | null) => void;
  onSelectStudyDocId: (id: string | null) => void;
  onCreateStudyDocForSubject: (subject: string, profId?: string) => void;
  onExportBlackboardToGallery?: (name: string, blob: Blob) => Promise<void>;
  onNotify?: (msg: string) => void;
}

export function PontualModuleView({
  workspaceName,
  calendarSection,
  data,
  studySubTab,
  activeProfessorId,
  activeStudyDocId,
  onUpdateData,
  onChangeCalendarSection,
  onSelectSubTab,
  onSelectProfessorId,
  onSelectStudyDocId,
  onCreateStudyDocForSubject,
  onExportBlackboardToGallery,
  onNotify,
}: PontualModuleViewProps) {
  return (
    <Suspense
      fallback={
        <div className="h-full flex items-center justify-center text-xs text-[var(--cg-ink-muted)]">
          Carregando módulo Pontual...
        </div>
      }
    >
      {calendarSection === 'cal_inicio' && (
        <CalendarHomeView
          workspaceName={workspaceName}
          data={data}
          onUpdateData={onUpdateData}
          onNavigate={(sec) => {
            onChangeCalendarSection(sec);
            if (sec === 'cal_horarios') onSelectSubTab('horarios');
            else if (sec === 'cal_professores') onSelectSubTab('professores');
          }}
        />
      )}

      {calendarSection === 'cal_agenda' && (
        <SamsungCalendarView
          data={data}
          onUpdateData={onUpdateData}
          onOpenTimetable={() => {
            onSelectSubTab('horarios');
            onChangeCalendarSection('cal_estudos');
          }}
          onOpenProfessor={(pid) => {
            onSelectProfessorId(pid);
            onSelectSubTab('professores');
            onChangeCalendarSection('cal_estudos');
          }}
        />
      )}

      {calendarSection === 'cal_tarefas' && (
        <CalendarTodosView
          data={data}
          onUpdateData={onUpdateData}
          onOpenProfessor={(pid) => {
            onSelectProfessorId(pid);
            onSelectSubTab('professores');
            onChangeCalendarSection('cal_estudos');
          }}
        />
      )}

      {(calendarSection === 'cal_estudos' ||
        calendarSection === 'cal_horarios' ||
        calendarSection === 'cal_professores') && (
        <StudiesHubView
          data={data}
          subTab={studySubTab}
          onSelectSubTab={onSelectSubTab}
          activeProfessorId={activeProfessorId}
          onSelectProfessorId={onSelectProfessorId}
          activeStudyDocId={activeStudyDocId}
          onSelectStudyDocId={onSelectStudyDocId}
          onUpdateData={onUpdateData}
          onCreateStudyDocForSubject={onCreateStudyDocForSubject}
          onCreateStudyDocForProfessor={(prof) =>
            onCreateStudyDocForSubject(prof.subject || prof.name, prof.id)
          }
          onOpenCalendar={() => onChangeCalendarSection('cal_agenda')}
          onExportBlackboardToGallery={onExportBlackboardToGallery}
          onNotify={onNotify}
        />
      )}
    </Suspense>
  );
}

export default PontualModuleView;
