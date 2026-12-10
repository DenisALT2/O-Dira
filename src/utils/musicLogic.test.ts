import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStreamingSearchUrl,
  clampBpm,
  extractSpotifyEmbedUrl,
  extractYouTubeEmbedUrl,
  renderBeatPatternWav,
  renderProceduralSfxWav,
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
