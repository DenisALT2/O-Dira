import { useState } from 'react';
import { Download, History, RotateCcw, Trash2 } from 'lucide-react';
import type { VaultMergeRecoveryItem } from '../../core/types/vault';
import { triggerFileDownload } from '../../core/store/vaultDb';
import {
  clearMergeRecoveryHistory,
  readMergeRecoveryHistory,
} from '../../shared/utils/vaultMerge';
import { SETTINGS_BTN_SECONDARY_CLS, SettingsSectionCard } from './SettingsUiPrimitives';

interface VaultRecoverySectionProps {
  onRestoreItem?: (item: VaultMergeRecoveryItem) => void;
  onNotify: (msg: string) => void;
}

export function VaultRecoverySection({
  onRestoreItem,
  onNotify,
}: VaultRecoverySectionProps) {
  const [items, setItems] = useState<VaultMergeRecoveryItem[]>(() => readMergeRecoveryHistory());

  const handleRefresh = () => {
    setItems(readMergeRecoveryHistory());
  };

  const handleClear = () => {
    clearMergeRecoveryHistory();
    setItems([]);
    onNotify('Histórico de recuperação de conflitos limpo.');
  };

  const handleDownloadSnapshot = (item: VaultMergeRecoveryItem) => {
    triggerFileDownload(
      `odira-conflito-${item.collection}-${item.entityId}.json`,
      JSON.stringify(item, null, 2),
      'application/json;charset=utf-8'
    );
    onNotify('Snapshot de conflito baixado.');
  };

  return (
    <SettingsSectionCard
      title="Histórico de Recuperação de Conflitos (Auto-Merge)"
      description="Quando o auto-merge resolve conflitos entre dispositivos, a versão preterida é guardada localmente aqui (até 50 registros)."
      icon={<History className="w-4 h-4" />}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        <span className="text-xs text-[var(--text-secondary)]">
          {items.length === 0
            ? 'Nenhum conflito registrado neste dispositivo.'
            : `${items.length} ${items.length === 1 ? 'versão recuperável' : 'versões recuperáveis'}`}
        </span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleRefresh} className={SETTINGS_BTN_SECONDARY_CLS}>
            <RotateCcw className="w-3.5 h-3.5" />
            Atualizar
          </button>
          {items.length > 0 && (
            <button type="button" onClick={handleClear} className={SETTINGS_BTN_SECONDARY_CLS}>
              <Trash2 className="w-3.5 h-3.5" />
              Limpar histórico
            </button>
          )}
        </div>
      </div>

      {items.length > 0 && (
        <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]/60 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {item.title || item.entityId}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap gap-x-2">
                  <span>Coleção: {item.collection}</span>
                  <span>Origem: {item.source === 'local' ? 'Local' : 'Remoto'}</span>
                  <span>
                    {new Date(item.overwrittenAt).toLocaleString('pt-BR', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {onRestoreItem && (
                  <button
                    type="button"
                    onClick={() => onRestoreItem(item)}
                    className={SETTINGS_BTN_SECONDARY_CLS}
                  >
                    Restaurar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDownloadSnapshot(item)}
                  aria-label="Baixar JSON do conflito"
                  className={SETTINGS_BTN_SECONDARY_CLS}
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </SettingsSectionCard>
  );
}
