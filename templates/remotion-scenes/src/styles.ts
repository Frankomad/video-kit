import type {Theme} from './types';

/**
 * Visual style presets. `scene.json` picks one with `"style": "<name>"`; an explicit
 * `theme` in scene.json still overrides individual colours.
 * Fonts are loaded in fonts.ts; `display` replaces the old editorial serif.
 */
export type StyleName = 'ledger' | 'terminal' | 'swiss' | 'midnight';

export type StylePreset = {
  label: string;
  theme: Omit<Theme, 'brand'>;
  fonts: {display: 'fraunces' | 'spacegrotesk' | 'archivo' | 'sora'; sans: 'inter' | 'intertight' | 'manrope'; mono: 'plexmono' | 'jetbrains'};
  displayWeight: number;
  background: 'paper' | 'grid' | 'clean' | 'glow';
  grain: number;
  radius: number;
  /** Caption box: 'card' = light card, 'solid' = accent-free dark bar, 'none' = text with shadow. */
  captions: 'card' | 'solid' | 'none';
  /** Suffix for image-generation prompts so illustrations match the style. */
  imageStyle: string;
};

export const STYLES: Record<StyleName, StylePreset> = {
  ledger: {
    label: 'Ledger — warm paper, editorial serif (original)',
    theme: {bg: '#F3EFE6', ink: '#14213D', accent: '#F46036', up: '#1B998B', down: '#D1495B', muted: '#8A8F98'},
    fonts: {display: 'fraunces', sans: 'inter', mono: 'plexmono'},
    displayWeight: 600, background: 'paper', grain: 0.09, radius: 3, captions: 'card',
    imageStyle: 'editorial risograph collage illustration, halftone grain, cut-paper shapes, warm paper beige, deep navy and signal orange',
  },
  terminal: {
    label: 'Terminal — dark market screen, green signal',
    theme: {bg: '#0A0E14', ink: '#E6EDF3', accent: '#19E68C', up: '#19E68C', down: '#FF4D5E', muted: '#5C6773'},
    fonts: {display: 'spacegrotesk', sans: 'inter', mono: 'jetbrains'},
    displayWeight: 700, background: 'grid', grain: 0, radius: 2, captions: 'solid',
    imageStyle: 'cinematic dark illustration, deep charcoal and near-black, glowing emerald green accents, crisp vector shapes, subtle scanline texture',
  },
  swiss: {
    label: 'Swiss — white, black type, one red',
    theme: {bg: '#F5F5F2', ink: '#0B0B0B', accent: '#E30613', up: '#0B0B0B', down: '#E30613', muted: '#8C8C8C'},
    fonts: {display: 'archivo', sans: 'intertight', mono: 'jetbrains'},
    displayWeight: 900, background: 'clean', grain: 0, radius: 0, captions: 'solid',
    imageStyle: 'bold flat Swiss poster illustration, off-white background, black shapes with a single bright red accent, strong geometry, no gradients',
  },
  midnight: {
    label: 'Midnight — deep blue, amber highlight',
    theme: {bg: '#0C1A2B', ink: '#F1F5F9', accent: '#FFB020', up: '#3DD9C5', down: '#FF6B6B', muted: '#7C8DA6'},
    fonts: {display: 'sora', sans: 'manrope', mono: 'plexmono'},
    displayWeight: 700, background: 'glow', grain: 0.03, radius: 8, captions: 'none',
    imageStyle: 'moody cinematic illustration, deep midnight blue palette with warm amber light, soft volumetric glow, clean shapes',
  },
};

export const getStyle = (name?: string | null): StylePreset =>
  STYLES[(name && name in STYLES ? name : 'ledger') as StyleName];

import {createContext, useContext} from 'react';
export const StyleContext = createContext<StylePreset>(STYLES.ledger);
export const useStyle = () => useContext(StyleContext);
