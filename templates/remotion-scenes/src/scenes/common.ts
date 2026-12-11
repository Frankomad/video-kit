export type SceneProps = {
  props: Record<string, any>;
  /** scene length in frames (excluding the crossfade tail) */
  durationInFrames: number;
  id: string;
  type: string;
  /** internal: known media durations (seconds) keyed by src */
  mediaDurations?: Record<string, number>;
  /** internal: srcs known to be missing */
  missingMedia?: string[];
};
