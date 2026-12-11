// The scene.json contract: scene.json IS the input props (see README and src/sample.ts).

export type Word = {text: string; startMs: number; endMs: number};

export type Theme = {
  bg: string;
  ink: string;
  accent: string;
  up: string;
  down: string;
  muted: string;
  /** Optional tiny brand mark shown top-left (text). Default: none. */
  brand?: string | null;
};

export type Music = {src: string; volume?: number} | null;

export type SceneSpec = {
  id?: string;
  type: string;
  startMs?: number;
  endMs?: number;
  props?: Record<string, any>;
};

export type VideoProps = {
  fps?: number;
  audio?: string | null;
  music?: Music;
  captions?: boolean;
  words?: Word[];
  /** Visual style preset (styles.ts): ledger | terminal | swiss | midnight. */
  style?: string;
  theme?: Partial<Theme>;
  scenes: SceneSpec[];
  /** Internal: filled by calculateMetadata (video clip durations in seconds, keyed by src). */
  _mediaDurations?: Record<string, number>;
  /** Internal: image/video srcs that could not be loaded (rendered as placeholders instead of hanging). */
  _missingMedia?: string[];
};

/** A scene with resolved timing (ms and frames). */
export type TimedScene = SceneSpec & {
  id: string;
  startMs: number;
  endMs: number;
  from: number;
  durationInFrames: number;
  props: Record<string, any>;
};
