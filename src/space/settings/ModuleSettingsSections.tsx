import { BookOpen, Gamepad2, Music, Palette, RotateCcw } from 'lucide-react';
import type { AppSettings } from '../../core/types/vault';
import {
  SETTINGS_BTN_SECONDARY_CLS,
  SettingsRangeRow,
  SettingsSectionCard,
  SettingsSelectRow,
  SettingsToggleRow,
} from './SettingsUiPrimitives';

interface ModuleSectionProps {
  settings: AppSettings;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
}

export function LiterarySettingsSection({ settings, onUpdateSettings }: ModuleSectionProps) {
  const literary = settings.literary ?? {
    bibleDefaultSort: 'alfabetica',
    dictionaryDefaultView: 'tabela',
    dictionaryPageSize: 6,
  };
  const library = settings.library ?? {
    defaultPdfViewMode: 'single',
    autoUploadBooksToDrive: true,
  };

  return (
    <div className="space-y-4">
      <SettingsSectionCard
        title="WorldBuilding, Bíblia e Dicionário"
        description="Define ordenação, modo de visualização e unidades padrão do módulo Literário."
        icon={<BookOpen className="w-4 h-4" />}
      >
        <SettingsSelectRow
          label="Unidade padrão da escala de mapas"
          value={settings.maps.defaultScaleUnit || 'Km'}
          options={[
            { value: 'Km', label: 'Quilômetros (Km)' },
            { value: 'Mi', label: 'Milhas (Mi)' },
            { value: 'm', label: 'Metros (m)' },
          ]}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              maps: { ...prev.maps, defaultScaleUnit: next },
            }))
          }
        />
        <SettingsSelectRow
          label="Ordenação padrão da Bíblia do Mundo"
          value={literary.bibleDefaultSort}
          options={[
            { value: 'alfabetica', label: 'Alfabética (A–Z)' },
            { value: 'tipo', label: 'Por categoria' },
            { value: 'pasta', label: 'Por pasta' },
          ]}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              literary: { ...literary, ...(prev.literary || {}), bibleDefaultSort: next },
            }))
          }
        />
        <SettingsSelectRow
          label="Modo inicial do Dicionário Conlang"
          value={literary.dictionaryDefaultView}
          options={[
            { value: 'tabela', label: 'Tabela / Planilha' },
            { value: 'paginas', label: 'Páginas de livro' },
          ]}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              literary: { ...literary, ...(prev.literary || {}), dictionaryDefaultView: next },
            }))
          }
        />
        <SettingsRangeRow
          label="Verbetes por página (modo livro)"
          value={literary.dictionaryPageSize}
          min={4}
          max={16}
          step={2}
          formatValue={(n) => `${n} verbetes`}
          onChange={(n) =>
            onUpdateSettings((prev) => ({
              ...prev,
              literary: { ...literary, ...(prev.literary || {}), dictionaryPageSize: n },
            }))
          }
        />
        <SettingsSelectRow
          label="Visão padrão da Cronologia"
          value={settings.timeline.defaultView}
          options={[
            { value: 'trilhas', label: 'Trilhas paralelas' },
            { value: 'cronica', label: 'Crônica vertical' },
          ]}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              timeline: { ...prev.timeline, defaultView: next },
            }))
          }
        />
        <SettingsSelectRow
          label="Modo padrão do leitor de PDF"
          value={library.defaultPdfViewMode}
          options={[
            { value: 'single', label: 'Página única' },
            { value: 'scroll', label: 'Rolagem contínua' },
            { value: 'spread', label: 'Página dupla' },
          ]}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              library: { ...library, ...(prev.library || {}), defaultPdfViewMode: next },
            }))
          }
        />
      </SettingsSectionCard>

      <SettingsSectionCard
        title="Editor WordCraft e Escrita"
        icon={<BookOpen className="w-4 h-4" />}
      >
        <SettingsToggleRow
          label="Exibir contador de palavras e tempo de leitura"
          checked={settings.editor.showWordCount}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              editor: { ...prev.editor, showWordCount: next },
            }))
          }
        />
        <SettingsToggleRow
          label="Verificação ortográfica nativa no editor"
          checked={settings.editor.spellCheck}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              editor: { ...prev.editor, spellCheck: next },
            }))
          }
        />
        <SettingsToggleRow
          label="Ativar comandos rápidos com /"
          checked={settings.editor.enableSlashCommands}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              editor: { ...prev.editor, enableSlashCommands: next },
            }))
          }
        />
        <SettingsToggleRow
          label="Autocompletar wikilinks [["
          checked={settings.editor.enableWikilinkAutocomplete}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              editor: { ...prev.editor, enableWikilinkAutocomplete: next },
            }))
          }
        />
      </SettingsSectionCard>
    </div>
  );
}

export function VisualSettingsSection({ settings, onUpdateSettings }: ModuleSectionProps) {
  const visual = settings.visual ?? {
    threeDQuality: 'equilibrado',
    threeDShadows: true,
    threeDClothPhysics: true,
    moodboardZoomSensitivity: 1.0,
    avatarZoomSensitivity: 1.0,
  };

  return (
    <div className="space-y-4">
      <SettingsSectionCard
        title="Estúdio 3D"
        description="Ajusta resolução de renderização, sombras e física de tecidos em tempo real."
        icon={<Palette className="w-4 h-4" />}
      >
        <SettingsSelectRow
          label="Qualidade de renderização 3D"
          hint="Controla pixel ratio (DPR) e resolução do mapa de sombras."
          value={visual.threeDQuality}
          options={[
            { value: 'performance', label: 'Performance (1x DPR)' },
            { value: 'equilibrado', label: 'Equilibrado (1.5x DPR)' },
            { value: 'alta', label: 'Alta Qualidade (2x DPR)' },
          ]}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              visual: { ...visual, ...(prev.visual || {}), threeDQuality: next },
            }))
          }
        />
        <SettingsToggleRow
          label="Sombras em tempo real no 3D"
          checked={visual.threeDShadows}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              visual: { ...visual, ...(prev.visual || {}), threeDShadows: next },
            }))
          }
        />
        <SettingsToggleRow
          label="Física de tecidos e vestimentas"
          checked={visual.threeDClothPhysics}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              visual: { ...visual, ...(prev.visual || {}), threeDClothPhysics: next },
            }))
          }
        />
      </SettingsSectionCard>

      <SettingsSectionCard
        title="Moodboard e Criador de Personagem"
        icon={<Palette className="w-4 h-4" />}
      >
        <SettingsRangeRow
          label="Sensibilidade de zoom no Moodboard"
          value={visual.moodboardZoomSensitivity}
          min={0.5}
          max={2.0}
          step={0.1}
          formatValue={(v) => `${v.toFixed(1)}x`}
          onChange={(v) =>
            onUpdateSettings((prev) => ({
              ...prev,
              visual: { ...visual, ...(prev.visual || {}), moodboardZoomSensitivity: v },
            }))
          }
        />
        <SettingsToggleRow
          label="Alinhar cartões à grade no Moodboard (Snap)"
          checked={settings.whiteboard.snapToGrid}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              whiteboard: { ...prev.whiteboard, snapToGrid: next },
            }))
          }
        />
        <SettingsRangeRow
          label="Tamanho da grade do Moodboard"
          value={settings.whiteboard.gridSize}
          min={12}
          max={48}
          step={4}
          formatValue={(px) => `${px} px`}
          onChange={(px) =>
            onUpdateSettings((prev) => ({
              ...prev,
              whiteboard: { ...prev.whiteboard, gridSize: px },
            }))
          }
        />
        <SettingsRangeRow
          label="Sensibilidade de zoom no Criador de Personagem"
          value={visual.avatarZoomSensitivity}
          min={0.5}
          max={2.0}
          step={0.1}
          formatValue={(v) => `${v.toFixed(1)}x`}
          onChange={(v) =>
            onUpdateSettings((prev) => ({
              ...prev,
              visual: { ...visual, ...(prev.visual || {}), avatarZoomSensitivity: v },
            }))
          }
        />
      </SettingsSectionCard>
    </div>
  );
}

export function MusicSettingsSection({ settings, onUpdateSettings }: ModuleSectionProps) {
  const music = settings.music ?? {
    continuePlaybackAcrossTabs: true,
    showGlobalMiniPlayer: true,
    defaultBpm: 120,
    metronomeDefaultOn: true,
    vinylCrackleDefault: false,
  };

  return (
    <SettingsSectionCard
      title="Músico, Vitrola e Estúdio"
      description="Controla reprodução entre módulos, mini-player e padrões de andamento."
      icon={<Music className="w-4 h-4" />}
    >
      <SettingsToggleRow
        label="Continuar reprodução ao trocar de módulo"
        hint="Se desativado, a Vitrola pausa automaticamente ao sair do módulo Músico."
        checked={music.continuePlaybackAcrossTabs}
        onChange={(next) =>
          onUpdateSettings((prev) => ({
            ...prev,
            music: { ...music, ...(prev.music || {}), continuePlaybackAcrossTabs: next },
          }))
        }
      />
      <SettingsToggleRow
        label="Exibir Mini-Player flutuante global"
        checked={music.showGlobalMiniPlayer}
        onChange={(next) =>
          onUpdateSettings((prev) => ({
            ...prev,
            music: { ...music, ...(prev.music || {}), showGlobalMiniPlayer: next },
          }))
        }
      />
      <SettingsToggleRow
        label="Ruído analógico de vinil (crackle) por padrão"
        checked={music.vinylCrackleDefault}
        onChange={(next) =>
          onUpdateSettings((prev) => ({
            ...prev,
            music: { ...music, ...(prev.music || {}), vinylCrackleDefault: next },
          }))
        }
      />
      <SettingsToggleRow
        label="Metrônomo ativo por padrão na DAW"
        checked={music.metronomeDefaultOn}
        onChange={(next) =>
          onUpdateSettings((prev) => ({
            ...prev,
            music: { ...music, ...(prev.music || {}), metronomeDefaultOn: next },
          }))
        }
      />
      <SettingsRangeRow
        label="BPM padrão do Estúdio"
        value={music.defaultBpm}
        min={60}
        max={200}
        step={5}
        formatValue={(bpm) => `${bpm} BPM`}
        onChange={(bpm) =>
          onUpdateSettings((prev) => ({
            ...prev,
            music: { ...music, ...(prev.music || {}), defaultBpm: bpm },
          }))
        }
      />
    </SettingsSectionCard>
  );
}

export function CasualQuimeSettingsSection({
  settings,
  onUpdateSettings,
  onResetQuimePosition,
}: ModuleSectionProps & { onResetQuimePosition?: () => void }) {
  const casual = settings.casual ?? {
    gameAudioVolume: 0.8,
    gameAudioMuted: false,
    movementScheme: 'both',
    quimeGraphicsQuality: 'alto',
  };
  const ai = settings.ai ?? {
    npcAiEnabled: true,
    gemmaMinCooldownMs: 4500,
    gemmaMaxCallsPerMinute: 10,
  };

  return (
    <div className="space-y-4">
      <SettingsSectionCard
        title="Casual e Cidade de Quimê"
        description="Áudio dos jogos, controles de movimento, qualidade 2D e IA dos moradores."
        icon={<Gamepad2 className="w-4 h-4" />}
      >
        <SettingsToggleRow
          label="Silenciar áudio dos jogos e Quimê"
          checked={casual.gameAudioMuted}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              casual: { ...casual, ...(prev.casual || {}), gameAudioMuted: next },
            }))
          }
        />
        <SettingsRangeRow
          label="Volume dos efeitos dos jogos"
          value={Math.round(casual.gameAudioVolume * 100)}
          min={0}
          max={100}
          step={5}
          disabled={casual.gameAudioMuted}
          formatValue={(v) => `${v}%`}
          onChange={(pct) =>
            onUpdateSettings((prev) => ({
              ...prev,
              casual: { ...casual, ...(prev.casual || {}), gameAudioVolume: pct / 100 },
            }))
          }
        />
        <SettingsSelectRow
          label="Mapeamento de teclas em Quimê"
          value={casual.movementScheme}
          options={[
            { value: 'both', label: 'WASD e Setas' },
            { value: 'wasd', label: 'Apenas WASD' },
            { value: 'arrows', label: 'Apenas Setas' },
          ]}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              casual: { ...casual, ...(prev.casual || {}), movementScheme: next },
            }))
          }
        />
        <SettingsToggleRow
          label="IA Gemma nos NPCs de Quimê"
          hint="Sincronizado com a aba IA & Gemma. Quando desligado, usa falas offline."
          checked={ai.npcAiEnabled}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              ai: { ...ai, ...(prev.ai || {}), npcAiEnabled: next },
            }))
          }
        />
        <SettingsSelectRow
          label="Qualidade gráfica 2D de Quimê"
          value={casual.quimeGraphicsQuality}
          options={[
            { value: 'alto', label: 'Completa (atmosfera dia/noite)' },
            { value: 'performance', label: 'Performance (sem overlays)' },
          ]}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              casual: { ...casual, ...(prev.casual || {}), quimeGraphicsQuality: next },
            }))
          }
        />
        {onResetQuimePosition && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onResetQuimePosition}
              className={SETTINGS_BTN_SECONDARY_CLS}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Resetar posição do jogador em Quimê
            </button>
          </div>
        )}
      </SettingsSectionCard>
    </div>
  );
}
