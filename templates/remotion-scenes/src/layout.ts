import {createContext, useContext} from 'react';
import {useVideoConfig} from 'remotion';

/** Whether captions are on — scenes reserve space for them. */
export const CaptionsOnContext = createContext(false);
/** Whether the brand mark is shown top-left — Main pushes content down a little. */
export const BrandOnContext = createContext(false);

export type Layout = {
  vertical: boolean;
  width: number;
  height: number;
  /** scale unit: 1 = design pixel (1920-wide for Main, 1080-wide for Vertical) */
  s: number;
  /** side margin in px */
  margin: number;
  /** top of the content box in px */
  top: number;
  /** distance from bottom edge to bottom of the content box in px */
  bottom: number;
  contentW: number;
  contentH: number;
  /** where the caption box's bottom edge sits (px from bottom) */
  captionBottom: number;
};

export const useLayout = (): Layout => {
  const {width, height} = useVideoConfig();
  const captionsOn = useContext(CaptionsOnContext);
  const brandOn = useContext(BrandOnContext);
  const vertical = height > width;
  const s = vertical ? width / 1080 : width / 1920;
  if (vertical) {
    // Vertical: keep the bottom 20% free of key content (platform UI on phones), captions just above it.
    const safeBottom = height * 0.2;
    const margin = 84 * s;
    const top = 190 * s;
    const captionBottom = safeBottom + 40 * s;
    const bottom = captionsOn ? captionBottom + 250 * s : safeBottom + 20 * s;
    return {vertical, width, height, s, margin, top, bottom, contentW: width - 2 * margin, contentH: height - top - bottom, captionBottom};
  }
  const margin = 96 * s;
  const top = (brandOn ? 120 : 88) * s;
  const captionBottom = 56 * s;
  const bottom = captionsOn ? 176 * s : 80 * s;
  return {vertical, width, height, s, margin, top, bottom, contentW: width - 2 * margin, contentH: height - top - bottom, captionBottom};
};
