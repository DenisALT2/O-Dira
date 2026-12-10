import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Pin,
  Upload,
  X,
} from 'lucide-react';
import { blobToDataUrl, isSafeHttpsUrl } from '../utils/formatters';
import {
  isBlockedLocalFileUrl,
  LOCAL_FILE_URL_WARNING,
  sanitizeAssetUrl,
} from '../services/storageService';

export interface ImportedMediaResult {
  name: string;
  mimeType: string;
  blob?: Blob;
  dataUrl: string;
  source: 'upload' | 'pinterest' | 'url';
  sourceUrl?: string;
}

interface MediaImportModalProps {
  open: boolean;
  onClose: () => void;
  multiple?: boolean;
  includeVideos?: boolean;
  initialTab?: 'pinterest' | 'upload';
  title?: string;
  onImport: (items: ImportedMediaResult[]) => void | Promise<void>;
}

const PINTEREST_BOOKMARKLET =
  "javascript:(()=>{const u=[...new Set([...document.querySelectorAll('img')].map(i=>i.src).filter(s=>s.includes('pinimg.com')&&!s.includes('/75x75')&&!s.includes('/30x30')).map(s=>s.replace(/\\/\\d+x\\//,'/originals/')))];navigator.clipboard.writeText(u.join('\\n')).then(()=>alert(u.length+' pins copiados!'));})();";

export function extractSafeImageUrls(rawText: string): string[] {
  const matches = rawText.match(/https:\/\/[^\s"'<>()]+/gi) || [];
  const unique = new Set<string>();
  for (const raw of matches) {
    const cleaned = sanitizeAssetUrl(raw.replace(/[.,;]+$/, ''));
    if (!cleaned || !isSafeHttpsUrl(cleaned)) continue;
    unique.add(cleaned);
  }
  return Array.from(unique);
}

export function MediaImportModal({
  open,
  onClose,
  multiple = false,
  includeVideos = false,
  initialTab = 'pinterest',
  title = 'Importar mídia (Pinterest / URLs / Arquivo)',
  onImport,
}: MediaImportModalProps) {
  const [tab, setTab] = useState<'pinterest' | 'upload'>(initialTab);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pinInput, setPinInput] = useState('');
  const [parsedUrls, setParsedUrls] = useState<string[]>([]);
  const [selectedUrls, setSelectedUrls] = useState<Set<string>>(new Set());
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !importing) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, importing, onClose]);

  if (!open) return null;

  const handleParsePins = () => {
    const lines = pinInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.some((line) => isBlockedLocalFileUrl(line))) {
      setError(LOCAL_FILE_URL_WARNING);
      setParsedUrls([]);
      setSelectedUrls(new Set());
      return;
    }
    const urls = extractSafeImageUrls(pinInput);
    const pinBoardUrls = urls.filter(
      (u) => /pinterest\.[^/]+\//i.test(u) && !/pinimg\.com/i.test(u)
    );
    const directUrls = urls.filter((u) => !pinBoardUrls.includes(u));
    const upgraded = directUrls.map((u) =>
      u.includes('pinimg.com') ? u.replace(/\/\d+x\//, '/736x/') : u
    );
    if (upgraded.length === 0 && pinBoardUrls.length > 0) {
      setError(
        'Links de pasta/página do Pinterest bloqueiam acesso direto (CORS). Abra a pasta no Pinterest, use o coletor de 1 clique abaixo para copiar as imagens e cole aqui.'
      );
      setParsedUrls([]);
      setSelectedUrls(new Set());
      return;
    }
    if (upgraded.length === 0) {
      setError('Nenhuma URL HTTPS de imagem encontrada.');
      setParsedUrls([]);
      setSelectedUrls(new Set());
      return;
    }
    setError(null);
    setParsedUrls(upgraded);
    setSelectedUrls(new Set(multiple ? upgraded : upgraded.slice(0, 1)));
  };

  const toggleUrlSelect = (url: string) => {
    setSelectedUrls((prev) => {
      const next = new Set(multiple ? prev : []);
      if (prev.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  const handleImportPinSelected = async () => {
    const list = parsedUrls.filter((u) => selectedUrls.has(u));
    if (list.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const results: ImportedMediaResult[] = [];
      for (let i = 0; i < list.length; i++) {
        const url = list[i];
        const guessedName = decodeURIComponent(
          url.split('/').pop()?.split('?')[0] || `pin-${i + 1}.jpg`
        );
        let blob: Blob | undefined;
        let dataUrl = url;
        let mimeType = 'image/jpeg';
        try {
          const res = await fetch(url, { mode: 'cors' });
          if (res.ok) {
            blob = await res.blob();
            mimeType = blob.type || mimeType;
            dataUrl = await blobToDataUrl(blob);
          }
        } catch {
          // CORS-restricted host — fallback to direct HTTPS image URL
        }
        results.push({
          name: guessedName,
          mimeType,
          blob,
          dataUrl,
          source: url.includes('pinimg.com') ? 'pinterest' : 'url',
          sourceUrl: url,
        });
      }
      await onImport(results);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar imagens.');
    } finally {
      setImporting(false);
    }
  };

  const handleUploadLocalFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const results: ImportedMediaResult[] = [];
      const arr = Array.from(files).slice(0, multiple ? 25 : 1);
      for (const file of arr) {
        const dataUrl = await blobToDataUrl(file);
        results.push({
          name: file.name,
          mimeType: file.type || 'image/png',
          blob: file,
          dataUrl,
          source: 'upload',
        });
      }
      await onImport(results);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ler arquivo local.');
    } finally {
      setImporting(false);
    }
  };

  const copyBookmarklet = async () => {
    try {
      await navigator.clipboard.writeText(PINTEREST_BOOKMARKLET);
      setCopiedBookmarklet(true);
      setTimeout(() => setCopiedBookmarklet(false), 2000);
    } catch {
      setError('Não foi possível copiar automaticamente.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl bg-[var(--cg-surface)] border border-[var(--cg-border)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--cg-border)]">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[var(--cg-accent-text)]" />
            <h3 className="text-sm font-semibold text-[var(--cg-ink)]">{title}</h3>
          </div>
          <div className="flex items-center gap-1 bg-[var(--cg-surface-soft)] p-0.5 rounded-lg border border-[var(--cg-border)]">
            <button
              type="button"
              onClick={() => {
                setTab('pinterest');
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                tab === 'pinterest'
                  ? 'bg-[#e60023] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              Pinterest / URLs
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('upload');
                setError(null);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                tab === 'upload'
                  ? 'bg-[var(--cg-accent)] text-white'
                  : 'text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Arquivo / Área de transferência
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)] hover:bg-[var(--cg-surface-soft)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {error && (
            <div className="px-3 py-2 rounded-xl bg-[#3A181B] border border-[#6B272D] text-xs text-[#FECACA]">
              {error}
            </div>
          )}

          {tab === 'pinterest' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-xs">
                <a
                  href="https://www.pinterest.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[var(--cg-ink)] hover:text-[#ff4d67]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir Pinterest
                </a>
                <button
                  type="button"
                  onClick={() => void copyBookmarklet()}
                  title="Salve como favorito ou execute no console de qualquer pasta do Pinterest para copiar todos os pins em lote"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
                >
                  {copiedBookmarklet ? (
                    <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedBookmarklet ? 'Coletor copiado' : 'Copiar coletor de pasta'}
                </button>
              </div>

              <textarea
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                rows={4}
                placeholder="Cole um ou vários links diretos de pins ou imagens (https://i.pinimg.com/...) — um por linha..."
                className="w-full p-3 text-xs font-mono rounded-xl bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-[var(--cg-ink)] resize-none"
              />

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleParsePins}
                  disabled={!pinInput.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[var(--cg-surface-soft)] border border-[var(--cg-border)] text-xs font-medium text-[var(--cg-ink)] hover:border-[var(--cg-accent)] disabled:opacity-40"
                >
                  Pré-visualizar pins
                </button>
                {parsedUrls.length > 0 && multiple && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedUrls(
                        selectedUrls.size === parsedUrls.length ? new Set() : new Set(parsedUrls)
                      )
                    }
                    className="text-xs text-[var(--cg-accent-text)] hover:underline"
                  >
                    {selectedUrls.size === parsedUrls.length ? 'Desmarcar tudo' : 'Selecionar tudo'}
                  </button>
                )}
              </div>

              {parsedUrls.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                  {parsedUrls.map((url) => {
                    const active = selectedUrls.has(url);
                    return (
                      <button
                        key={url}
                        type="button"
                        onClick={() => toggleUrlSelect(url)}
                        className={`relative aspect-square rounded-xl overflow-hidden border bg-[var(--cg-surface-soft)] ${
                          active
                            ? 'border-[#e60023] ring-2 ring-[#e60023]/40'
                            : 'border-[var(--cg-border)]'
                        }`}
                      >
                        <img
                          src={url}
                          alt="Pin"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {active && (
                          <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#e60023] text-white flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 border-2 border-dashed border-[var(--cg-border)] rounded-2xl text-center space-y-3 bg-[var(--cg-surface-soft)]/40">
              <Upload className="w-8 h-8 mx-auto text-[var(--cg-accent-text)]" />
              <div className="text-xs text-[var(--cg-ink)]">
                Envie imagens do seu dispositivo{includeVideos ? ' (ou vídeos)' : ''} ou cole diretamente com Ctrl+V na galeria.
              </div>
              <button
                type="button"
                disabled={importing}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl bg-[var(--cg-accent)] hover:bg-[var(--cg-accent-hover)] text-white"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Escolher arquivo(s)</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                multiple={multiple}
                accept={includeVideos ? 'image/*,video/*' : 'image/*,.svg'}
                className="hidden"
                onChange={(e) => {
                  void handleUploadLocalFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-[var(--cg-border)] bg-[var(--cg-surface-soft)]/50">
          <span className="text-xs text-[var(--cg-ink-muted)] tabular-nums">
            {tab === 'pinterest'
              ? `${selectedUrls.size} pin(s) selecionado(s)`
              : 'Selecione um arquivo do dispositivo'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs rounded-lg border border-[var(--cg-border)] text-[var(--cg-ink-muted)] hover:text-[var(--cg-ink)]"
            >
              Cancelar
            </button>
            {tab === 'pinterest' && (
              <button
                type="button"
                disabled={importing || selectedUrls.size === 0}
                onClick={() => void handleImportPinSelected()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--cg-accent)] text-white hover:bg-[var(--cg-accent-hover)] disabled:opacity-45"
              >
                {importing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Importar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
