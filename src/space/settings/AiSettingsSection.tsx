import { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Eye, EyeOff, KeyRound, ShieldAlert, Trash2, Wifi, XCircle } from 'lucide-react';
import type { AppSettings } from '../../core/types/vault';
import {
  getGemmaStatus,
  getLocalGemmaApiKey,
  getPreferredGemmaModel,
  LOCAL_GEMMA_KEY_STORAGE,
  setLocalGemmaApiKey,
  setPreferredGemmaModel,
  subscribeGemmaStatus,
  testGemmaConnection,
  type GemmaConnectionTestResult,
  type GemmaStatusSnapshot,
} from '../../services/gemmaCityAi';
import {
  SETTINGS_BTN_PRIMARY_CLS,
  SETTINGS_BTN_SECONDARY_CLS,
  SETTINGS_FIELD_CLS,
  SettingsRangeRow,
  SettingsSectionCard,
  SettingsToggleRow,
} from './SettingsUiPrimitives';

interface AiSettingsSectionProps {
  settings: AppSettings;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onNotify: (msg: string) => void;
}

export function AiSettingsSection({
  settings,
  onUpdateSettings,
  onNotify,
}: AiSettingsSectionProps) {
  const ai = settings.ai ?? {
    npcAiEnabled: true,
    gemmaMinCooldownMs: 4500,
    gemmaMaxCallsPerMinute: 10,
  };

  const [apiKeyInput, setApiKeyInput] = useState<string>(() => {
    try {
      return window.localStorage.getItem(LOCAL_GEMMA_KEY_STORAGE) || getLocalGemmaApiKey();
    } catch {
      return getLocalGemmaApiKey();
    }
  });
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<GemmaConnectionTestResult | null>(null);
  const [preferredModel, setPreferredModel] = useState<string>(() => getPreferredGemmaModel());
  const [gemmaStatus, setGemmaStatus] = useState<GemmaStatusSnapshot>(() => getGemmaStatus());

  useEffect(() => subscribeGemmaStatus(setGemmaStatus), []);

  const handleSaveKey = () => {
    setLocalGemmaApiKey(apiKeyInput);
    setTestResult(null);
    onNotify(
      apiKeyInput.trim()
        ? 'Chave da API Gemma salva apenas neste dispositivo (localStorage).'
        : 'Chave da API Gemma removida deste dispositivo.'
    );
  };

  const handleClearKey = () => {
    setApiKeyInput('');
    setLocalGemmaApiKey('');
    setTestResult(null);
    onNotify('Chave da API Gemma removida.');
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      setLocalGemmaApiKey(apiKeyInput);
      const res = await testGemmaConnection(apiKeyInput, preferredModel);
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4">
      <SettingsSectionCard
        title="Chave Gratuita da API Gemma (Local)"
        description="Usada pelos diálogos dinâmicos dos NPCs em Quimê e integrações gratuitas do Gemma."
        icon={<KeyRound className="w-4 h-4" />}
      >
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            <strong>Armazenamento exclusivamente local:</strong> esta chave fica gravada somente em{' '}
            <code className="font-mono">{LOCAL_GEMMA_KEY_STORAGE}</code> no seu navegador e{' '}
            <strong>nunca</strong> é exportada no cofre nem enviada na sincronização com o Google Drive.
          </span>
        </div>

        <div className="pt-2 space-y-2">
          <label className="block text-xs font-medium text-[var(--text-primary)]">
            Chave da API Google AI Studio / Gemma
          </label>
          <div className="flex items-center gap-2">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="AIza..."
              autoComplete="off"
              spellCheck={false}
              className={SETTINGS_FIELD_CLS}
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
              className={SETTINGS_BTN_SECONDARY_CLS}
            >
              {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="pt-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[var(--text-primary)]">
                Modelo Preferido (ListModels)
              </label>
              {gemmaStatus.model && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Detectado: {gemmaStatus.model}
                </span>
              )}
            </div>
            <select
              value={preferredModel}
              onChange={(e) => {
                const next = e.target.value;
                setPreferredModel(next);
                setPreferredGemmaModel(next);
              }}
              className={SETTINGS_FIELD_CLS}
            >
              <option value="">Automático — melhor Gemma disponível</option>
              {gemmaStatus.availableModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} {m.isGemma ? '(Gemma)' : '(Gemini)'}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button type="button" onClick={handleSaveKey} className={SETTINGS_BTN_PRIMARY_CLS}>
              Salvar chave local
            </button>
            <button
              type="button"
              onClick={() => void handleTestConnection()}
              disabled={testing || !apiKeyInput.trim()}
              className={SETTINGS_BTN_SECONDARY_CLS}
            >
              <Wifi className="w-3.5 h-3.5" />
              {testing ? 'Testando...' : 'Testar Conexão'}
            </button>
            <button
              type="button"
              onClick={handleClearKey}
              disabled={!apiKeyInput.trim()}
              className={SETTINGS_BTN_SECONDARY_CLS}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar
            </button>
          </div>

          {testResult && (
            <div
              role="status"
              className={`mt-2 rounded-lg border px-3 py-2 text-xs flex items-center gap-2 ${
                testResult.ok
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        title="Comportamento e Limite de Frequência dos NPCs"
        description="Controla chamadas de rede da API Gemma em Quimê para evitar excesso de requisições."
        icon={<Bot className="w-4 h-4" />}
      >
        <SettingsToggleRow
          label="Ativar IA generativa nos NPCs de Quimê"
          hint="Quando desativado, os NPCs usam exclusivamente falas determinísticas offline em PT-BR."
          checked={ai.npcAiEnabled}
          onChange={(next) =>
            onUpdateSettings((prev) => ({
              ...prev,
              ai: { ...ai, ...(prev.ai || {}), npcAiEnabled: next },
            }))
          }
        />
        <SettingsRangeRow
          label="Intervalo mínimo entre chamadas (cooldown)"
          hint="Tempo mínimo de espera entre requisições consecutivas à API Gemma."
          value={ai.gemmaMinCooldownMs}
          min={1500}
          max={15000}
          step={500}
          disabled={!ai.npcAiEnabled}
          formatValue={(ms) => `${(ms / 1000).toFixed(1)}s`}
          onChange={(ms) =>
            onUpdateSettings((prev) => ({
              ...prev,
              ai: { ...ai, ...(prev.ai || {}), gemmaMinCooldownMs: ms },
            }))
          }
        />
        <SettingsRangeRow
          label="Limite máximo de chamadas por minuto"
          hint="Teto de requisições por janela deslizante de 60 segundos."
          value={ai.gemmaMaxCallsPerMinute}
          min={1}
          max={25}
          step={1}
          disabled={!ai.npcAiEnabled}
          formatValue={(n) => `${n} req/min`}
          onChange={(n) =>
            onUpdateSettings((prev) => ({
              ...prev,
              ai: { ...ai, ...(prev.ai || {}), gemmaMaxCallsPerMinute: n },
            }))
          }
        />
      </SettingsSectionCard>
    </div>
  );
}
