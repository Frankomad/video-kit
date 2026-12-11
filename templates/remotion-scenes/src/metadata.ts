import {parseMedia} from '@remotion/media-parser';
import {getAudioDurationInSeconds} from '@remotion/media-utils';
import type {CalculateMetadataFunction} from 'remotion';
import {resolveAsset} from './assets';
import {fpsOf, lastSceneEndMs, normalizeScenes} from './timing';
import type {VideoProps, Word} from './types';

const absUrl = (src: string): string => {
  const u = resolveAsset(src);
  try {
    return new URL(u, window.location.href).href;
  } catch {
    return u;
  }
};

/** Duration in seconds of a media file in the public dir, or null if unreadable. */
export const mediaDurationSec = async (src: string, kind: 'audio' | 'video'): Promise<number | null> => {
  try {
    const r = await parseMedia({src: absUrl(src), fields: {durationInSeconds: true}, acknowledgeRemotionLicense: true, logLevel: 'error'});
    if (r.durationInSeconds && Number.isFinite(r.durationInSeconds)) return r.durationInSeconds;
  } catch {
    // fall through
  }
  if (kind === 'audio') {
    try {
      const d = await getAudioDurationInSeconds(resolveAsset(src));
      if (Number.isFinite(d)) return d;
    } catch {
      // ignore
    }
  }
  return null;
};

const exists = async (src: string): Promise<boolean> => {
  try {
    const res = await fetch(absUrl(src), {method: 'HEAD'});
    if (res.ok) return true;
    if (res.status === 405) return (await fetch(absUrl(src))).ok;
    return false;
  } catch {
    return false;
  }
};

const loadWordsJson = async (): Promise<Word[] | undefined> => {
  try {
    const res = await fetch(absUrl('words.json'));
    if (!res.ok) return undefined;
    const data = await res.json();
    const arr = Array.isArray(data) ? data : Array.isArray(data?.words) ? data.words : undefined;
    return arr?.filter((w: any) => w && typeof w.text === 'string' && Number.isFinite(w.startMs));
  } catch {
    return undefined;
  }
};

export const calculateMetadata: CalculateMetadataFunction<VideoProps> = async ({props}) => {
  const fps = fpsOf(props);
  let words = Array.isArray(props.words) ? props.words : undefined;
  if (props.captions && (!words || words.length === 0)) words = (await loadWordsJson()) ?? words;

  let audioSec = 0;
  if (props.audio) {
    const d = await mediaDurationSec(props.audio, 'audio');
    if (d === null) throw new Error(`audio "${props.audio}" could not be read from the public dir (is --public-dir pointing at the project's media/ folder?)`);
    audioSec = d;
  }

  const mediaDurations: Record<string, number> = {};
  const missing = new Set<string>();
  for (const sc of normalizeScenes(props.scenes)) {
    const src = sc.props?.src;
    if (typeof src !== 'string' || !src || src in mediaDurations || missing.has(src)) continue;
    if (sc.type === 'video') {
      const d = await mediaDurationSec(src, 'video');
      if (d !== null) mediaDurations[src] = d;
      else missing.add(src);
    } else if (sc.type === 'image' && !(await exists(src))) {
      missing.add(src);
    }
  }

  const endMs = Math.max(lastSceneEndMs(props.scenes), audioSec * 1000);
  const durationInFrames = Math.max(1, Math.ceil((endMs / 1000) * fps));
  return {
    fps,
    durationInFrames,
    props: {...props, words: words ?? [], _mediaDurations: mediaDurations, _missingMedia: [...missing]},
  };
};
