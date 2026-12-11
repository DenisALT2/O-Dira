import { useEffect, useState } from 'react';

/**
 * Creates an Object URL for a Blob/File/MediaSource and systematically
 * revokes it on change or unmount to prevent memory leaks.
 */
export function useObjectUrl(source: Blob | MediaSource | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!source || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      setUrl(null);
      return;
    }
    const created = URL.createObjectURL(source);
    setUrl(created);
    return () => {
      try {
        URL.revokeObjectURL(created);
      } catch {
        // Ignore already-revoked URLs
      }
    };
  }, [source]);

  return url;
}
