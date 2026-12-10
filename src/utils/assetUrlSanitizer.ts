/**
 * Asset URL sanitization utility.
 * Blocks `file://` URLs and local OS filesystem paths (Windows drive letters,
 * UNC shares, POSIX user/system directories) so the browser never triggers
 * SecurityError / "Not allowed to load local resource" failures.
 */

export const LOCAL_FILE_URL_WARNING =
  'Caminhos locais de disco (file://, C:\\, /Users/) são bloqueados pelo navegador por segurança. Reimporte o arquivo usando o seletor de arquivos, o cache IndexedDB ou a Pasta Local do O-DIRÃ.';

export const BLOCKED_ASSET_URL_EVENT = 'odira:blocked-asset-url';

const WINDOWS_DRIVE_PATH_RE = /^[a-zA-Z]:[\\/]/;
const WINDOWS_UNC_PATH_RE = /^\\\\[^\\]/;
const POSIX_LOCAL_FS_RE =
  /^\/(?:Users|home|Volumes|mnt|media|root|var|tmp|private|etc|opt|usr|System|Library|Applications|Windows|Program Files)(?:\/|$)/i;
const TILDE_HOME_PATH_RE = /^~[\\/]/;
const DANGEROUS_PROTOCOL_RE = /^(?:file|javascript|vbscript):/i;
const SAFE_PROTOCOL_RE = /^(?:https?:|blob:|data:)/i;

let lastEventTimestamp = 0;

export function isBlockedLocalFileUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  if (DANGEROUS_PROTOCOL_RE.test(trimmed)) return true;
  if (WINDOWS_DRIVE_PATH_RE.test(trimmed)) return true;
  if (WINDOWS_UNC_PATH_RE.test(trimmed)) return true;
  if (POSIX_LOCAL_FS_RE.test(trimmed)) return true;
  if (TILDE_HOME_PATH_RE.test(trimmed)) return true;

  return false;
}

function notifyBlockedAssetUrl(rawUrl: string): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastEventTimestamp < 2500) return;
  lastEventTimestamp = now;
  try {
    window.dispatchEvent(
      new CustomEvent(BLOCKED_ASSET_URL_EVENT, {
        detail: {
          message: LOCAL_FILE_URL_WARNING,
          rawUrl,
        },
      })
    );
  } catch {
    // Ignore in restricted environments
  }
}

/**
 * Sanitizes any URL before it is passed to `src`, `href`, `new Audio()`,
 * or CSS `backgroundImage`.
 *
 * Returns `''` when the URL is a `file://` URI, a local OS filesystem path,
 * or an unsafe protocol, and triggers a friendly warning notification.
 */
export function sanitizeAssetUrl(
  url: string | null | undefined,
  onBlocked?: (warning: string) => void
): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  if (isBlockedLocalFileUrl(trimmed)) {
    if (onBlocked) {
      onBlocked(LOCAL_FILE_URL_WARNING);
    } else {
      notifyBlockedAssetUrl(trimmed);
    }
    return '';
  }

  // Allow safe web/browser protocols (http, https, blob, data)
  if (SAFE_PROTOCOL_RE.test(trimmed)) {
    return trimmed;
  }

  // Allow Vite relative imports & public/ root-relative assets (e.g. /favicon.ico, ./img.png)
  if (trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return trimmed;
  }

  // Block unknown custom schemes (e.g. smb://, ftp://, chrome://)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    if (onBlocked) {
      onBlocked(LOCAL_FILE_URL_WARNING);
    } else {
      notifyBlockedAssetUrl(trimmed);
    }
    return '';
  }

  return trimmed;
}
