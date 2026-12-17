import { Volume2, VolumeX } from 'lucide-react';
import type { AppSettings } from '../../core/types/vault';
import { playUiSound } from '../../services/uiSoundService';
import {
  SETTINGS_BTN_SECONDARY_CLS,
  SettingsRangeRow,
  SettingsSectionCard,
  SettingsToggleRow,
} from './SettingsUiPrimitives';

interface AudioSettingsSectionProps {
  settings: AppSettings;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
}

export function AudioSettingsSection({
  settings,
  onUpdateSettings,
}: AudioSettingsSectionProps) {
  const audio = settings.audio ?? {
    masterVolume: 0.85,
    muted: false,
    uiSoundsEnabled: true,
    uiSoundsVolume: 0.7,
  };

  return (
    <div className="space-y-4">
      <SettingsSectionCard
        title="Áudio Global"
        description="Controla o volume mestre da Vitrola, sintetizadores do módulo Músico, sons de interface e jogos."
        icon={audio.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      >
        <SettingsToggleRow
          label="Silenciar áudio global (Mudo)"
          hint="Silencia instantaneamente toda saída sonora gerenciada pelo aplicativo."
          checked={audio.muted}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              audio: { ...audio, ...(prev.audio || {}), muted: next },
            }))
          }
        />
        <SettingsRangeRow
          label="Volume geral"
          hint="Escala mestre aplicada ao reprodutor global, estúdio e efeitos."
          value={Math.round(audio.masterVolume * 100)}
          min={0}
          max={100}
          step={1}
          disabled={audio.muted}
          formatValue={(v) => `${v}%`}
          onChange={(pct) =>
            onUpdateSettings((prev) => ({
              ...prev,
              audio: { ...audio, ...(prev.audio || {}), masterVolume: pct / 100 },
            }))
          }
        />
      </SettingsSectionCard>

      <SettingsSectionCard
        title="Sons de Interface (SFX)"
        description="Micro-sons táteis Web Audio para cliques, alternância de abas, dados e notificações."
        icon={<Volume2 className="w-4 h-4" />}
      >
        <SettingsToggleRow
          label="Ativar sons de interface"
          hint="Feedback sonoro leve ao interagir com botões e controles."
          checked={audio.uiSoundsEnabled}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              audio: { ...audio, ...(prev.audio || {}), uiSoundsEnabled: next },
            }))
          }
        />
        <SettingsRangeRow
          label="Volume dos sons de interface"
          value={Math.round(audio.uiSoundsVolume * 100)}
          min={0}
          max={100}
          step={5}
          disabled={!audio.uiSoundsEnabled || audio.muted}
          formatValue={(v) => `${v}%`}
          onChange={(pct) =>
            onUpdateSettings((prev) => ({
              ...prev,
              audio: { ...audio, ...(prev.audio || {}), uiSoundsVolume: pct / 100 },
            }))
          }
        />
        <div className="pt-2">
          <button
            type="button"
            disabled={!audio.uiSoundsEnabled || audio.muted}
            onClick={() => playUiSound('success')}
            className={SETTINGS_BTN_SECONDARY_CLS}
          >
            <Volume2 className="w-3.5 h-3.5" />
            Testar som de interface
          </button>
        </div>
      </SettingsSectionCard>
    </div>
  );
}
