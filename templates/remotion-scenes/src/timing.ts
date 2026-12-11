import type {SceneSpec, TimedScene, VideoProps} from './types';

export const DEFAULT_SCENE_MS = 4000;
export const DEFAULT_FPS = 30;

export const fpsOf = (p: Pick<VideoProps, 'fps'>): number => {
  const f = Number(p.fps);
  return Number.isFinite(f) && f >= 10 && f <= 120 ? Math.round(f) : DEFAULT_FPS;
};

/** Fill missing startMs/endMs sequentially and never let scenes overlap or go backwards. */
export const normalizeScenes = (scenes: SceneSpec[] | undefined): Array<SceneSpec & {id: string; startMs: number; endMs: number}> => {
  const list = Array.isArray(scenes) ? scenes.filter((s) => s && typeof s === 'object') : [];
  const out: Array<SceneSpec & {id: string; startMs: number; endMs: number}> = [];
  let cursor = 0;
  list.forEach((sc, i) => {
    let start = Number.isFinite(sc.startMs as number) ? Number(sc.startMs) : cursor;
    if (start < cursor) start = cursor;
    let end = Number.isFinite(sc.endMs as number) ? Number(sc.endMs) : NaN;
    if (!Number.isFinite(end)) {
      const next = list.slice(i + 1).find((n) => Number.isFinite(n.startMs as number));
      end = next && Number(next.startMs) > start ? Number(next.startMs) : start + DEFAULT_SCENE_MS;
    }
    if (end <= start) end = start + 500;
    out.push({...sc, id: String(sc.id ?? `s${i + 1}`), type: String(sc.type ?? 'unknown'), startMs: start, endMs: end});
    cursor = end;
  });
  return out;
};

export const lastSceneEndMs = (scenes: SceneSpec[] | undefined): number => {
  const n = normalizeScenes(scenes);
  return n.length ? n[n.length - 1].endMs : 0;
};

/** Convert to frames; the last scene is stretched to the end of the video so it never goes blank. */
export const timeScenes = (scenes: SceneSpec[] | undefined, fps: number, totalFrames: number): TimedScene[] => {
  const n = normalizeScenes(scenes);
  return n.map((sc, i) => {
    const from = Math.round((sc.startMs / 1000) * fps);
    let to = Math.round((sc.endMs / 1000) * fps);
    const next = n[i + 1];
    if (next) to = Math.round((next.startMs / 1000) * fps) > to ? to : Math.round((next.startMs / 1000) * fps);
    if (i === n.length - 1) to = Math.max(to, totalFrames);
    return {...sc, from, durationInFrames: Math.max(1, to - from), props: (sc.props ?? {}) as Record<string, any>};
  });
};
