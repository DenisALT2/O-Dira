import { Sparkles } from 'lucide-react';
import { useAiAvailability } from '../../../services/aiService';
import { AccessibleTooltip } from '../../../shared/ui';

interface GameAiToggleProps {
  enabled: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  compact?: boolean;
}

/**
 * Discreet "IA (Gemma): Off / On" toggle for casual games.
 * Defaults to Off to preserve quota and guarantee zero latency;
 * gracefully hides itself when no Gemini API key is configured.
 */
export function GameAiToggle({
  enabled,
  onChange,
  label = 'IA (Gemma)',
  compact = false,
}: GameAiToggleProps) {
  const { available } = useAiAvailability();
  if (!available) return null;

  return (
    <AccessibleTooltip
      content={
        enabled
          ? 'IA (Gemma 27B) ativada: usa sua chave API local para jogadas, narrativas e reações.'
          : 'IA (Gemma 27B) desligada por padrão (latência zero e sem gasto de cota). Clique para ativar.'
      }
    >
      <button
        type="button"
        onClick={() => onChange(!enabled)}
        aria-pressed={enabled}
        className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition-all ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } ${
          enabled
            ? 'border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200 shadow-sm shadow-fuchsia-500/20'
            : 'border-white/10 bg-white/5 text-zinc-400 hover:border-white/20 hover:text-zinc-200'
        }`}
      >
        <Sparkles className={`h-3.5 w-3.5 ${enabled ? 'text-fuchsia-300' : 'text-zinc-500'}`} />
        <span>
          {label}: <strong>{enabled ? 'On' : 'Off'}</strong>
        </span>
      </button>
    </AccessibleTooltip>
  );
}
