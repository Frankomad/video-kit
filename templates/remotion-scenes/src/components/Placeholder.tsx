import React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONTS} from '../fonts';
import {useLayout} from '../layout';
import {alpha, useTheme} from '../theme';

/** Neutral card for unknown scene types or failed media — never crash the render. */
export const Placeholder: React.FC<{type: string; id?: string; note?: string}> = ({type, id, note}) => {
  const theme = useTheme();
  const {s, margin, top, bottom} = useLayout();
  return (
    <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`, justifyContent: 'center', alignItems: 'center'}}>
      <div
        style={{
          border: `${2 * s}px dashed ${alpha(theme.ink, 0.3)}`,
          borderRadius: 16 * s,
          padding: `${48 * s}px ${64 * s}px`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16 * s,
          background: alpha('#FFFFFF', 0.25),
          maxWidth: '100%',
        }}
      >
        <div style={{fontFamily: FONTS.mono, fontSize: 22 * s, letterSpacing: '0.18em', textTransform: 'uppercase', color: alpha(theme.ink, 0.5)}}>
          scene{id ? ` · ${id}` : ''}
        </div>
        <div style={{fontFamily: FONTS.serif, fontSize: 64 * s, fontWeight: 600, color: theme.ink}}>{type || 'unknown'}</div>
        {note ? (
          <div style={{fontFamily: FONTS.mono, fontSize: 20 * s, color: alpha(theme.ink, 0.55), textAlign: 'center', maxWidth: 900 * s}}>{note}</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

type EBProps = {type: string; id?: string; children: React.ReactNode};
export class SceneErrorBoundary extends React.Component<EBProps, {error: Error | null}> {
  state = {error: null as Error | null};
  static getDerivedStateFromError(error: Error) {
    return {error};
  }
  componentDidCatch(error: Error) {
    // eslint-disable-next-line no-console
    console.warn(`[scene ${this.props.id ?? '?'}] render error:`, error.message);
  }
  render() {
    if (this.state.error) return <Placeholder type={this.props.type} id={this.props.id} note={`render error: ${this.state.error.message}`} />;
    return this.props.children;
  }
}
