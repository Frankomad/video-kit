import type React from 'react';
import {loadFont as loadFraunces} from '@remotion/google-fonts/Fraunces';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadPlexMono} from '@remotion/google-fonts/IBMPlexMono';
import {loadFont as loadSpaceGrotesk} from '@remotion/google-fonts/SpaceGrotesk';
import {loadFont as loadArchivo} from '@remotion/google-fonts/Archivo';
import {loadFont as loadSora} from '@remotion/google-fonts/Sora';
import {loadFont as loadInterTight} from '@remotion/google-fonts/InterTight';
import {loadFont as loadManrope} from '@remotion/google-fonts/Manrope';
import {loadFont as loadJetBrains} from '@remotion/google-fonts/JetBrainsMono';
import {getStyle} from './styles';

const subsets = ['latin', 'latin-ext'] as const;

const fraunces = loadFraunces('normal', {weights: ['400', '500', '600', '700'], subsets: [...subsets]});
loadFraunces('italic', {weights: ['400', '500'], subsets: [...subsets]});
const inter = loadInter('normal', {weights: ['400', '500', '600', '700', '800'], subsets: [...subsets]});
const mono = loadPlexMono('normal', {weights: ['400', '500', '600'], subsets: [...subsets]});

const FAMILIES = {
  fraunces: `${fraunces.fontFamily}, Georgia, serif`,
  spacegrotesk: `${loadSpaceGrotesk('normal', {weights: ['500', '700'], subsets: [...subsets]}).fontFamily}, Helvetica, sans-serif`,
  archivo: `${loadArchivo('normal', {weights: ['700', '900'], subsets: [...subsets]}).fontFamily}, Helvetica, sans-serif`,
  sora: `${loadSora('normal', {weights: ['600', '700'], subsets: [...subsets]}).fontFamily}, Helvetica, sans-serif`,
  inter: `${inter.fontFamily}, Helvetica, Arial, sans-serif`,
  intertight: `${loadInterTight('normal', {weights: ['400', '500', '600', '700', '800'], subsets: [...subsets]}).fontFamily}, Helvetica, sans-serif`,
  manrope: `${loadManrope('normal', {weights: ['400', '500', '600', '700', '800'], subsets: [...subsets]}).fontFamily}, Helvetica, sans-serif`,
  plexmono: `${mono.fontFamily}, Menlo, monospace`,
  jetbrains: `${loadJetBrains('normal', {weights: ['400', '500', '600'], subsets: [...subsets]}).fontFamily}, Menlo, monospace`,
};

/** Mutable on purpose: applyStyle() swaps the families once per render, before any scene draws. */
export const FONTS = {
  /** Headlines: editorial serif */
  serif: `${fraunces.fontFamily}, Georgia, serif`,
  /** UI text and numbers (always with tabular figures for numbers) */
  sans: `${inter.fontFamily}, Helvetica, Arial, sans-serif`,
  /** Tickers, data labels, sources */
  mono: `${mono.fontFamily}, Menlo, monospace`,
};

export const TABULAR: React.CSSProperties = {
  fontVariantNumeric: 'tabular-nums lining-nums',
  fontFeatureSettings: '"tnum" 1, "lnum" 1',
};

/** Point FONTS at the families of a style preset (see styles.ts). */
export const applyStyle = (name?: string | null) => {
  const st = getStyle(name);
  FONTS.serif = FAMILIES[st.fonts.display];
  FONTS.sans = FAMILIES[st.fonts.sans];
  FONTS.mono = FAMILIES[st.fonts.mono];
  return st;
};
