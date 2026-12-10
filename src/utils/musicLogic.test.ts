import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDawNotesFromSequencer,
  buildStreamingSearchUrl,
  clampBpm,
  cloneSequencerGrid,
  extractSpotifyEmbedUrl,
  extractYouTubeEmbedUrl,
  generateRandomRowPattern,
  normalizePcmChannels,
  renderBeatPatternWav,
  renderProceduralSfxWav,
  SEQUENCER_RHYTHM_PRESETS,
  SFX_ICON_OPTIONS,
  SFX_ONLINE_CATALOG,
} from './musicLogic';

test('renderProceduralSfxWav generates valid RIFF WAV audio and waveform bars', async () => {
  const result = renderProceduralSfxWav('explosion', 0.4, 11025);
  assert.ok(result.blob.size > 44);
  assert.equal(result.waveformBars.length, 32);
  const buf = new Uint8Array(await result.blob.arrayBuffer());
  const header = String.fromCharCode(buf[0], buf[1], buf[2], buf[3]);
  assert.equal(header, 'RIFF');
});

test('renderBeatPatternWav renders non-empty WAV from 5-row step matrix and clampBpm guards bounds', async () => {
  assert.equal(clampBpm(0), 112);
  assert.equal(clampBpm(25), 60);
  assert.equal(clampBpm(260), 200);
  assert.equal(clampBpm(128.4), 128);

  const steps = [
    [true, false, false, false, true, false, false, false],
    [false, false, true, false, false, false, true, false],
    [true, true, true, true, true, true, true, true],
    [true, false, false, false, false, false, false, false],
    [false, false, false, false, true, false, false, false],
  ];
  const res = renderBeatPatternWav(steps, 120, 11025);
  assert.ok(res.blob.size > 44);
  assert.ok(res.duration > 0.5);
});

test('SEQUENCER_RHYTHM_PRESETS provides 5 valid 5x16 presets (Lo-fi, House, Trap, Synthwave, Chiptune)', () => {
  const ids = SEQUENCER_RHYTHM_PRESETS.map((p) => p.id);
  assert.deepEqual(ids, ['lofi', 'house', 'trap', 'synthwave', 'chiptune']);
  for (const preset of SEQUENCER_RHYTHM_PRESETS) {
    assert.equal(preset.grid.length, 5);
    assert.equal(preset.volumes.length, 5);
    assert.equal(preset.pans.length, 5);
    for (const row of preset.grid) {
      assert.equal(row.length, 16);
    }
    const cloned = cloneSequencerGrid(preset.grid);
    cloned[0][0] = !cloned[0][0];
    assert.notEqual(cloned[0][0], preset.grid[0][0]);
  }
});

test('generateRandomRowPattern always produces a valid 16-step pattern with at least one active step', () => {
  const alwaysHigh = () => 0.99;
  for (let row = 0; row < 5; row++) {
    const pattern = generateRandomRowPattern(row, 16, alwaysHigh);
    assert.equal(pattern.length, 16);
    assert.ok(pattern.some(Boolean));
  }
});

test('normalizePcmChannels scales peak to targetPeak and handles silence safely', () => {
  const quiet = [new Float32Array([0.1, -0.25, 0.05, 0.2])];
  const norm = normalizePcmChannels(quiet, 0.94);
  const peakAfter = Math.max(...Array.from(norm.channels[0], (v) => Math.abs(v)));
  assert.ok(Math.abs(peakAfter - 0.94) < 0.005);
  assert.ok(norm.gainApplied > 3.5);

  const silence = [new Float32Array([0, 0, 0])];
  const normSilent = normalizePcmChannels(silence, 0.94);
  assert.equal(normSilent.gainApplied, 1);
});

test('buildDawNotesFromSequencer converts melodic and drum-only patterns into valid DAW MIDI notes', () => {
  const lofi = SEQUENCER_RHYTHM_PRESETS[0];
  const notes = buildDawNotesFromSequencer(lofi.grid, lofi.scale);
  assert.ok(notes.length > 0);
  for (const n of notes) {
    assert.ok(n.pitchIdx >= 0 && n.pitchIdx <= 11);
    assert.ok(n.step >= 0 && n.step < 16);
  }

  const drumsOnly = [
    [true, false, false, false, true, false, false, false, false, false, false, false, false, false, false, false],
    [false, false, false, false, false, false, false, false, true, false, false, false, false, false, false, false],
    Array(16).fill(false) as boolean[],
    Array(16).fill(false) as boolean[],
    Array(16).fill(false) as boolean[],
  ];
  const fallbackNotes = buildDawNotesFromSequencer(drumsOnly, 'maior');
  assert.equal(fallbackNotes.length, 3);
});

test('Streaming helpers build search URLs and extract Spotify/YouTube embed URLs', () => {
  assert.ok(buildStreamingSearchUrl('spotify', 'lofi').includes('open.spotify.com/search/lofi'));
  assert.ok(
    buildStreamingSearchUrl('youtube_music', 'trilha epica').includes('music.youtube.com/search')
  );
  assert.equal(
    extractSpotifyEmbedUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT'),
    'https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT'
  );
  assert.equal(
    extractYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ'
  );
  assert.equal(
    extractYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ'
  );
  assert.ok(SFX_ICON_OPTIONS.some((i) => i.id === 'explosion'));
  assert.ok(SFX_ONLINE_CATALOG.length >= 10);
});
