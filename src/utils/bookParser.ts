import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { extractSafeReaderParagraphs } from './craftLogic';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedReaderChapter {
  id: string;
  title: string;
  paragraphs: Array<{ kind: 'h1' | 'h2' | 'h3' | 'quote' | 'p'; text: string }>;
}

export interface ParsedBookMeta {
  title: string;
  author: string;
  totalUnits: number;
  coverDataUrl?: string;
  inlineText?: string;
}

export async function compressImageBlobToCover(blob: Blob, maxWidth = 340): Promise<string | undefined> {
  try {
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Falha ao carregar imagem'));
        el.src = url;
      });
      const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;
      ctx.fillStyle = '#0E1116';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', 0.82);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return undefined;
  }
}

export async function loadPdfDocument(blob: Blob) {
  const data = new Uint8Array(await blob.arrayBuffer());
  const task = pdfjsLib.getDocument({ data });
  return task.promise;
}

export async function extractPdfMetaAndCover(
  blob: Blob,
  fallbackTitle: string
): Promise<ParsedBookMeta> {
  try {
    const pdf = await loadPdfDocument(blob);
    let title = fallbackTitle;
    let author = '';
    try {
      const meta = await pdf.getMetadata();
      const info = (meta?.info || {}) as Record<string, unknown>;
      if (typeof info.Title === 'string' && info.Title.trim()) title = info.Title.trim();
      if (typeof info.Author === 'string' && info.Author.trim()) author = info.Author.trim();
    } catch {
      // Optional PDF metadata
    }

    let coverDataUrl: string | undefined;
    try {
      const page = await pdf.getPage(1);
      const baseVp = page.getViewport({ scale: 1 });
      const scale = Math.min(1.5, 320 / Math.max(1, baseVp.width));
      const vp = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(vp.width));
      canvas.height = Math.max(1, Math.round(vp.height));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        coverDataUrl = canvas.toDataURL('image/jpeg', 0.8);
      }
    } catch {
      // Cover render fallback handled gracefully
    }

    const totalUnits = Math.max(1, pdf.numPages || 1);
    await pdf.cleanup(false).catch(() => undefined);
    await (pdf as { destroy?: () => Promise<void> }).destroy?.().catch(() => undefined);
    return { title, author, totalUnits, coverDataUrl };
  } catch {
    return { title: fallbackTitle, author: '', totalUnits: 1 };
  }
}

function resolveZipPath(baseDir: string, href: string): string {
  const cleanHref = decodeURIComponent(href.split('#')[0] || '');
  if (!baseDir) return cleanHref.replace(/^\/+/, '');
  const parts = `${baseDir}/${cleanHref}`.split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

function getXmlTagText(doc: Document, localNames: string[]): string {
  for (const name of localNames) {
    const els = doc.getElementsByTagName(name);
    if (els.length > 0 && els[0].textContent?.trim()) {
      return els[0].textContent.trim();
    }
  }
  return '';
}

export async function parseEpubBlob(
  blob: Blob,
  fallbackTitle: string
): Promise<{ meta: ParsedBookMeta; chapters: ParsedReaderChapter[] }> {
  try {
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(blob);
    const parser = new DOMParser();

    let opfPath = '';
    const containerFile = zip.file('META-INF/container.xml');
    if (containerFile) {
      const containerXml = await containerFile.async('string');
      const doc = parser.parseFromString(containerXml, 'application/xml');
      const rootfile = doc.getElementsByTagName('rootfile')[0];
      opfPath = rootfile?.getAttribute('full-path') || '';
    }
    if (!opfPath) {
      const found = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.opf'));
      opfPath = found || '';
    }

    let title = fallbackTitle;
    let author = '';
    let coverDataUrl: string | undefined;
    const chapters: ParsedReaderChapter[] = [];

    if (opfPath && zip.file(opfPath)) {
      const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
      const opfXml = await zip.file(opfPath)!.async('string');
      const opfDoc = parser.parseFromString(opfXml, 'application/xml');

      const foundTitle = getXmlTagText(opfDoc, ['dc:title', 'title']);
      const foundAuthor = getXmlTagText(opfDoc, ['dc:creator', 'creator']);
      if (foundTitle) title = foundTitle;
      if (foundAuthor) author = foundAuthor;

      // Manifest map
      const manifest = new Map<string, { href: string; mediaType: string; properties: string }>();
      const items = Array.from(opfDoc.getElementsByTagName('item'));
      let coverHref = '';
      let coverMetaId = '';

      const metas = Array.from(opfDoc.getElementsByTagName('meta'));
      for (const m of metas) {
        if ((m.getAttribute('name') || '').toLowerCase() === 'cover') {
          coverMetaId = m.getAttribute('content') || '';
        }
      }

      for (const item of items) {
        const id = item.getAttribute('id') || '';
        const href = item.getAttribute('href') || '';
        const mediaType = item.getAttribute('media-type') || '';
        const properties = item.getAttribute('properties') || '';
        if (id && href) manifest.set(id, { href, mediaType, properties });
        if (!coverHref && properties.includes('cover-image') && mediaType.startsWith('image/')) {
          coverHref = href;
        }
        if (!coverHref && coverMetaId && id === coverMetaId && mediaType.startsWith('image/')) {
          coverHref = href;
        }
      }

      if (!coverHref) {
        const fallbackCover = items.find((item) => {
          const id = (item.getAttribute('id') || '').toLowerCase();
          const href = (item.getAttribute('href') || '').toLowerCase();
          const mt = (item.getAttribute('media-type') || '').toLowerCase();
          return mt.startsWith('image/') && (id.includes('cover') || href.includes('cover'));
        });
        if (fallbackCover) coverHref = fallbackCover.getAttribute('href') || '';
      }

      if (coverHref) {
        const coverPath = resolveZipPath(opfDir, coverHref);
        const coverZip = zip.file(coverPath);
        if (coverZip) {
          const imgBlob = await coverZip.async('blob');
          coverDataUrl = await compressImageBlobToCover(imgBlob, 340);
        }
      }

      // Spine chapters
      const itemrefs = Array.from(opfDoc.getElementsByTagName('itemref'));
      let idx = 1;
      for (const ref of itemrefs) {
        const idref = ref.getAttribute('idref') || '';
        const entry = manifest.get(idref);
        if (!entry) continue;
        const fullPath = resolveZipPath(opfDir, entry.href);
        const file = zip.file(fullPath);
        if (!file) continue;
        const html = await file.async('string');
        const paragraphs = extractSafeReaderParagraphs(html);
        if (paragraphs.length === 0) continue;
        const heading = paragraphs.find((p) => p.kind === 'h1' || p.kind === 'h2')?.text;
        chapters.push({
          id: `ch_${idx}`,
          title: heading ? heading.slice(0, 72) : `Capítulo ${idx}`,
          paragraphs,
        });
        idx++;
      }
    }

    if (chapters.length === 0) {
      const htmlKeys = Object.keys(zip.files)
        .filter((k) => /\.(xhtml|html|htm)$/i.test(k) && !zip.files[k].dir)
        .sort();
      let idx = 1;
      for (const key of htmlKeys) {
        const html = await zip.files[key].async('string');
        const paragraphs = extractSafeReaderParagraphs(html);
        if (paragraphs.length === 0) continue;
        const heading = paragraphs.find((p) => p.kind === 'h1' || p.kind === 'h2')?.text;
        chapters.push({
          id: `ch_${idx}`,
          title: heading ? heading.slice(0, 72) : `Capítulo ${idx}`,
          paragraphs,
        });
        idx++;
      }
    }

    return {
      meta: {
        title,
        author,
        totalUnits: Math.max(1, chapters.length),
        coverDataUrl,
      },
      chapters:
        chapters.length > 0
          ? chapters
          : [{ id: 'ch_1', title, paragraphs: [{ kind: 'p', text: 'Sem conteúdo textual legível neste EPUB.' }] }],
    };
  } catch {
    return {
      meta: { title: fallbackTitle, author: '', totalUnits: 1 },
      chapters: [
        {
          id: 'ch_1',
          title: fallbackTitle,
          paragraphs: [{ kind: 'p', text: 'Não foi possível decodificar este arquivo EPUB.' }],
        },
      ],
    };
  }
}

export function parsePlainTextChapters(
  rawText: string,
  fallbackTitle: string
): ParsedReaderChapter[] {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const chapters: ParsedReaderChapter[] = [];
  let currentTitle = fallbackTitle;
  let currentParas: Array<{ kind: 'h1' | 'h2' | 'h3' | 'quote' | 'p'; text: string }> = [];
  let paraBuf: string[] = [];

  const flushPara = () => {
    const joined = paraBuf.join(' ').trim();
    if (joined) currentParas.push({ kind: 'p', text: joined });
    paraBuf = [];
  };

  const flushChapter = () => {
    flushPara();
    if (currentParas.length > 0) {
      chapters.push({
        id: `sec_${chapters.length + 1}`,
        title: currentTitle || `Seção ${chapters.length + 1}`,
        paragraphs: currentParas,
      });
    }
    currentParas = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^#\s+/.test(trimmed)) {
      if (currentParas.length > 0 || paraBuf.length > 0) flushChapter();
      currentTitle = trimmed.replace(/^#\s+/, '').trim();
      currentParas.push({ kind: 'h1', text: currentTitle });
    } else if (/^##\s+/.test(trimmed)) {
      flushPara();
      currentParas.push({ kind: 'h2', text: trimmed.replace(/^##\s+/, '').trim() });
    } else if (/^###\s+/.test(trimmed)) {
      flushPara();
      currentParas.push({ kind: 'h3', text: trimmed.replace(/^###\s+/, '').trim() });
    } else if (/^>\s+/.test(trimmed)) {
      flushPara();
      currentParas.push({ kind: 'quote', text: trimmed.replace(/^>\s+/, '').trim() });
    } else if (!trimmed) {
      flushPara();
    } else {
      paraBuf.push(trimmed);
    }
  }
  flushChapter();

  if (chapters.length === 0) {
    return [{ id: 'sec_1', title: fallbackTitle, paragraphs: [{ kind: 'p', text: rawText.trim() || 'Arquivo vazio.' }] }];
  }
  return chapters;
}
