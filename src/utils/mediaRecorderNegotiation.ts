/**
 * FilmCraft MediaRecorder MIME negotiation (`vp9,opus` -> `vp8,opus` -> `video/mp4`)
 * with bitrate control and output file size estimation.
 */

export interface NegotiatedRecorderProfile {
  mimeType: string;
  extension: 'webm' | 'mp4';
  videoBitsPerSecond: number;
  audioBitsPerSecond: number;
}

const CANDIDATE_PROFILES: NegotiatedRecorderProfile[] = [
  {
    mimeType: 'video/webm;codecs=vp9,opus',
    extension: 'webm',
    videoBitsPerSecond: 4_500_000,
    audioBitsPerSecond: 128_000,
  },
  {
    mimeType: 'video/webm;codecs=vp8,opus',
    extension: 'webm',
    videoBitsPerSecond: 3_500_000,
    audioBitsPerSecond: 128_000,
  },
  {
    mimeType: 'video/mp4',
    extension: 'mp4',
    videoBitsPerSecond: 4_000_000,
    audioBitsPerSecond: 128_000,
  },
];

export function negotiateMediaRecorderProfile(
  isSupportedFn?: (mime: string) => boolean
): NegotiatedRecorderProfile {
  const check =
    isSupportedFn ??
    ((mime: string) =>
      typeof MediaRecorder !== 'undefined' &&
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(mime));

  for (const profile of CANDIDATE_PROFILES) {
    if (check(profile.mimeType)) {
      return profile;
    }
  }
  return CANDIDATE_PROFILES[CANDIDATE_PROFILES.length - 1];
}

export function estimateRecordingBytes(
  durationSec: number,
  profile: Pick<NegotiatedRecorderProfile, 'videoBitsPerSecond' | 'audioBitsPerSecond'>
): number {
  const totalBitsPerSec = Math.max(0, profile.videoBitsPerSecond + profile.audioBitsPerSecond);
  return Math.round((Math.max(0, durationSec) * totalBitsPerSec) / 8);
}
