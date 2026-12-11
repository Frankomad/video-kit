import {staticFile} from 'remotion';

/** Resolve a scene asset path. Relative paths are resolved against the public dir (media/). */
export const resolveAsset = (src: string): string => {
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  const clean = src.replace(/^\.?\/+/, '').replace(/^public\//, '');
  return staticFile(clean);
};
