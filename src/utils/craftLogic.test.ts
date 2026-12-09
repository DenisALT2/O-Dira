import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFigAutoLayout,
  buildWordDocumentHtml,
  buildWordDocumentXml,
  computeBookProgress,
  computeDocumentStats,
  detectLibraryFormat,
  encodePcmToWav,
  extractSafeReaderParagraphs,
  formatDuration,
  getFigFrameChildIds,
  serializeFigNodesToSvg,
  serializeVectorShapesToSvg,
} from './craftLogic';
import type { FigNode, NoteBlock, StudioVectorShape } from '../types/vault';

describe('Biblioteca & EPUB sanitizer', () => {
  it('detects PDF, EPUB, MD, and TXT formats cleanly', () => {
    assert.equal(detectLibraryFormat('livro.pdf'), 'pdf');
    assert.equal(detectLibraryFormat('romance.EPUB'), 'epub');
    assert.equal(detectLibraryFormat('notas.md'), 'md');
    assert.equal(detectLibraryFormat('rascunho.txt'), 'txt');
    assert.equal(detectLibraryFormat('imagem.png', 'image/png'), null);
  });

  it('computes reading progress safely', () => {
    assert.equal(computeBookProgress({ currentUnit: 50, totalUnits: 200 }), 25);
    assert.equal(computeBookProgress({ currentUnit: 300, totalUnits: 200 }), 100);
    assert.equal(computeBookProgress({ currentUnit: 1, totalUnits: 1 }), 100);
    assert.equal(computeBookProgress({ currentUnit: 0, totalUnits: 10 }), 0);
  });

  it('strips scripts, iframes, styles, and event handlers from EPUB HTML', () => {
    const dirty = `
      <html><head><style>body{color:red}</style></head>
      <body>
        <h1>Capítulo 1</h1>
        <script>alert('xss')</script>
        <iframe src="https://evil.example"></iframe>
        <p onclick="steal()">Texto seguro &amp; limpo.</p>
        <blockquote>Citação importante</blockquote>
      </body></html>
    `;
    const blocks = extractSafeReaderParagraphs(dirty);
    assert.equal(blocks.length, 3);
    assert.deepEqual(blocks[0], { kind: 'h1', text: 'Capítulo 1' });
    assert.deepEqual(blocks[1], { kind: 'p', text: 'Texto seguro & limpo.' });
    assert.deepEqual(blocks[2], { kind: 'quote', text: 'Citação importante' });
    assert.equal(JSON.stringify(blocks).includes('alert'), false);
    assert.equal(JSON.stringify(blocks).includes('evil'), false);
  });
});

describe('WordCraft stats & exports', () => {
  const sampleBlocks: NoteBlock[] = [
    { id: '1', type: 'h1', content: 'Introdução', indent: 0 },
    { id: '2', type: 'paragraph', content: 'Um texto com **negrito** & símbolos <seguros>.', indent: 0 },
    { id: '3', type: 'table', content: '', indent: 0, tableData: [['Col A', 'Col B'], ['1', '2']] },
  ];

  it('counts words, chars, and reading minutes', () => {
    const stats = computeDocumentStats('Ensaio', sampleBlocks);
    assert.ok(stats.words >= 10);
    assert.ok(stats.chars > 30);
    assert.equal(stats.readingMinutes, 1);
  });

  it('escapes XML entities in Word OOXML document', () => {
    const xml = buildWordDocumentXml('Nota <A & B>', sampleBlocks);
    assert.ok(xml.includes('Nota &lt;A &amp; B&gt;'));
    assert.ok(xml.includes('&lt;seguros&gt;'));
    assert.ok(xml.includes('<w:tbl>'));
  });

  it('escapes HTML entities in standalone HTML export', () => {
    const html = buildWordDocumentHtml('<script>x</script>', sampleBlocks);
    assert.equal(html.includes('<script>x</script>'), false);
    assert.ok(html.includes('&lt;script&gt;x&lt;/script&gt;'));
  });
});

describe('FigCraft frame geometry & SVG export', () => {
  const nodes: FigNode[] = [
    {
      id: 'f1',
      name: 'Frame',
      kind: 'frame',
      x: 100,
      y: 100,
      width: 300,
      height: 400,
      fill: '#141923',
      stroke: '#333',
      strokeWidth: 1,
      radius: 12,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
      autoLayout: 'column',
      gap: 10,
      padding: 20,
    },
    {
      id: 'c1',
      name: 'Rect 1',
      kind: 'rect',
      x: 150,
      y: 250,
      width: 100,
      height: 50,
      fill: '#3B82F6',
      stroke: 'none',
      strokeWidth: 0,
      radius: 8,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
    },
    {
      id: 'c2',
      name: 'Rect 2',
      kind: 'rect',
      x: 180,
      y: 350,
      width: 100,
      height: 40,
      fill: '#10B981',
      stroke: 'none',
      strokeWidth: 0,
      radius: 8,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
    },
    {
      id: 'out',
      name: 'Outside',
      kind: 'rect',
      x: 600,
      y: 600,
      width: 60,
      height: 60,
      fill: '#EF4444',
      stroke: 'none',
      strokeWidth: 0,
      radius: 0,
      opacity: 1,
      rotation: 0,
      visible: true,
      locked: false,
    },
  ];

  it('finds only children whose centers are inside the frame', () => {
    assert.deepEqual(getFigFrameChildIds(nodes, 'f1'), ['c1', 'c2']);
  });

  it('stacks frame children according to auto-layout column rules', () => {
    const laid = applyFigAutoLayout(nodes, 'f1');
    const c1 = laid.find((n) => n.id === 'c1')!;
    const c2 = laid.find((n) => n.id === 'c2')!;
    const out = laid.find((n) => n.id === 'out')!;
    assert.equal(c1.x, 120);
    assert.equal(c1.y, 120);
    assert.equal(c2.x, 120);
    assert.equal(c2.y, 180);
    assert.equal(out.x, 600);
  });

  it('exports visible nodes to valid SVG', () => {
    const svg = serializeFigNodesToSvg(nodes);
    assert.ok(svg.startsWith('<svg '));
    assert.ok(svg.includes('#3B82F6'));
  });
});

describe('VectorCraft & SoundCraft encoders', () => {
  it('serializes vector shapes including stars and paths', () => {
    const shapes: StudioVectorShape[] = [
      {
        id: 's1',
        name: 'Estrela',
        kind: 'star',
        x: 100,
        y: 100,
        width: 120,
        height: 120,
        fill: '#F59E0B',
        stroke: '#FFF',
        strokeWidth: 2,
        opacity: 1,
        rotation: 0,
        sides: 5,
      },
    ];
    const svg = serializeVectorShapesToSvg(shapes, 1080, 1080, '#121720');
    assert.ok(svg.includes('<polygon points="'));
    assert.ok(svg.includes('width="1080"'));
  });

  it('encodes PCM float samples into a valid RIFF/WAVE header buffer', () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const buf = encodePcmToWav([samples], 44100);
    assert.equal(buf.byteLength, 44 + 5 * 2);
    const header = String.fromCharCode(...new Uint8Array(buf, 0, 4));
    const wave = String.fromCharCode(...new Uint8Array(buf, 8, 4));
    assert.equal(header, 'RIFF');
    assert.equal(wave, 'WAVE');
  });

  it('formats durations as m:ss', () => {
    assert.equal(formatDuration(0), '0:00');
    assert.equal(formatDuration(65), '1:05');
    assert.equal(formatDuration(125.9), '2:05');
  });
});
