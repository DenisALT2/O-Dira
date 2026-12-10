import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isBlockedLocalFileUrl,
  LOCAL_FILE_URL_WARNING,
  sanitizeAssetUrl,
} from './assetUrlSanitizer';

test('blocks file:// URLs and Windows/POSIX local paths', () => {
  const blockedSamples = [
    'file:///C:/Users/Denis/Pictures/art.png',
    'FILE://localhost/Users/denis/audio.mp3',
    'file:/home/user/book.pdf',
    'C:\\Users\\Denis\\Desktop\\foto.jpg',
    'D:/Projetos/O-Dira/som.wav',
    '\\\\servidor\\pasta\\imagem.png',
    '/Users/denis/Downloads/capa.png',
    '/home/antigravity/arquivo.mp3',
    '/Volumes/SSD/video.webm',
    '~/Pictures/avatar.png',
    'javascript:alert(1)',
  ];

  for (const sample of blockedSamples) {
    assert.equal(isBlockedLocalFileUrl(sample), true, `Expected blocked: ${sample}`);
    let warned = '';
    const result = sanitizeAssetUrl(sample, (msg) => {
      warned = msg;
    });
    assert.equal(result, '', `Expected empty string for: ${sample}`);
    assert.equal(warned, LOCAL_FILE_URL_WARNING);
  }
});

test('allows safe https, http, blob, data, and Vite/public relative URLs', () => {
  const allowedSamples = [
    'https://example.com/image.png',
    'http://localhost:3000/audio.wav',
    'blob:https://o-dira.vercel.app/550e8400-e29b-41d4-a716-446655440000',
    'data:image/png;base64,iVBORw0KGgo=',
    '/favicon.ico',
    '/assets/index-abc123.js',
    './icons/logo.svg',
    '../images/card.png',
  ];

  for (const sample of allowedSamples) {
    assert.equal(isBlockedLocalFileUrl(sample), false, `Expected allowed: ${sample}`);
    let warned = false;
    const result = sanitizeAssetUrl(sample, () => {
      warned = true;
    });
    assert.equal(result, sample);
    assert.equal(warned, false);
  }
});
