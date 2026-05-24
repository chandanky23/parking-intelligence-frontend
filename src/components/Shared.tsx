// Shared components used across screens
// Converted from screens/shared.jsx design reference

import React from 'react';

interface StatusChromeProps {
  time?: string;
  dark?: boolean;
}

export const StatusChrome: React.FC<StatusChromeProps> = ({ time = '9:41', dark = false }) => {
  const c = dark ? '#fff' : '#15120E';
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '14px 28px 0',
      color: c,
      fontWeight: 600,
      fontSize: 15,
      fontFamily: '-apple-system, "SF Pro", system-ui',
      letterSpacing: -0.2,
      position: 'relative',
      zIndex: 10,
    }}>
      <span>{time}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <svg width="17" height="11" viewBox="0 0 17 11">
          <rect x="0" y="7" width="3" height="4" rx="0.7" fill={c}/>
          <rect x="4.5" y="5" width="3" height="6" rx="0.7" fill={c}/>
          <rect x="9" y="3" width="3" height="8" rx="0.7" fill={c}/>
          <rect x="13.5" y="1" width="3" height="10" rx="0.7" fill={c}/>
        </svg>
        <svg width="24" height="11" viewBox="0 0 24 11" fill="none">
          <rect x="0.5" y="0.5" width="20" height="10" rx="2.5" stroke={c} opacity="0.5"/>
          <rect x="2" y="2" width="14" height="7" rx="1" fill={c}/>
          <rect x="21.5" y="3.5" width="1.5" height="4" rx="0.5" fill={c} opacity="0.5"/>
        </svg>
      </div>
    </div>
  );
};

interface HomeIndicatorProps {
  dark?: boolean;
}

export const HomeIndicator: React.FC<HomeIndicatorProps> = ({ dark = false }) => (
  <div style={{
    position: 'absolute',
    bottom: 8,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 134,
    height: 5,
    borderRadius: 99,
    background: dark ? 'rgba(255,255,255,0.85)' : 'rgba(21,18,14,0.85)',
    zIndex: 30,
  }}/>
);

interface WordmarkProps {
  small?: boolean;
  city?: boolean;
}

export const Wordmark: React.FC<WordmarkProps> = ({ small = false, city = true }) => (
  <div className="di-wordmark" style={{ fontSize: small ? 14 : 16 }}>
    <span className="mark" style={{ width: small ? 20 : 22, height: small ? 20 : 22 }}>
      <svg viewBox="0 0 24 24" width={small ? 11 : 12} height={small ? 11 : 12} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 6h11a4 4 0 0 1 0 8H8v6"/>
      </svg>
    </span>
    <span>Driver <span style={{ fontWeight: 500 }}>Intelligence</span></span>
    {city && <span className="city">Berlin</span>}
  </div>
);

interface LangToggleProps {
  value?: string;
  dark?: boolean;
  onChange?: (lang: string) => void;
}

export const LangToggle: React.FC<LangToggleProps> = ({ value = 'EN', dark = false, onChange }) => {
  const opts = ['EN', 'DE'];
  const ink = dark ? '#fff' : 'var(--ink)';
  const muted = dark ? 'rgba(255,255,255,.55)' : 'var(--muted)';
  const fill = dark ? 'rgba(255,255,255,.14)' : 'var(--cream-2)';

  return (
    <div style={{
      display: 'inline-flex',
      padding: 3,
      gap: 0,
      borderRadius: 999,
      background: dark ? 'rgba(255,255,255,.08)' : 'var(--cream)',
      border: `0.5px solid ${dark ? 'rgba(255,255,255,.12)' : 'var(--line)'}`,
      fontFamily: 'var(--mono)',
      fontSize: 11,
      letterSpacing: 0.04,
    }}>
      {opts.map(o => {
        const active = o === value;
        return (
          <span
            key={o}
            onClick={() => onChange?.(o)}
            style={{
              padding: '5px 10px',
              borderRadius: 999,
              background: active ? fill : 'transparent',
              color: active ? ink : muted,
              fontWeight: active ? 600 : 500,
              cursor: onChange ? 'pointer' : 'default',
            }}
          >
            {o}
          </span>
        );
      })}
    </div>
  );
};

interface SignVisualProps {
  kind?: 'restricted' | 'no' | 'resident';
  w?: number;
  h?: number;
}

export const SignVisual: React.FC<SignVisualProps> = ({ kind = 'restricted', w = 96, h = 120 }) => {
  const blue = '#1F4DFF';
  const red = '#C8281C';

  if (kind === 'no') {
    return (
      <svg viewBox="0 0 96 120" width={w} height={h}>
        <rect x="0" y="0" width="96" height="120" rx="6" fill="#fff" stroke="#15120E" strokeWidth="1"/>
        <circle cx="48" cy="60" r="34" fill={blue} stroke={red} strokeWidth="6"/>
        <path d="M22 38 L74 82" stroke={red} strokeWidth="6" strokeLinecap="round"/>
      </svg>
    );
  }

  if (kind === 'resident') {
    return (
      <svg viewBox="0 0 96 120" width={w} height={h}>
        <rect x="0" y="0" width="96" height="120" rx="6" fill="#fff" stroke="#15120E" strokeWidth="1"/>
        <rect x="8" y="14" width="80" height="64" fill={blue}/>
        <text x="48" y="55" textAnchor="middle" fill="#fff" fontFamily="var(--mono)" fontWeight="700" fontSize="18">P</text>
        <text x="48" y="70" textAnchor="middle" fill="#fff" fontFamily="var(--mono)" fontSize="9">ANW.</text>
        <rect x="14" y="86" width="68" height="3" fill="#15120E"/>
        <rect x="14" y="94" width="48" height="3" fill="#15120E"/>
        <rect x="14" y="102" width="58" height="3" fill="#15120E"/>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 96 120" width={w} height={h}>
      <rect x="0" y="0" width="96" height="120" rx="6" fill="#fff" stroke="#15120E" strokeWidth="1"/>
      <rect x="8" y="14" width="80" height="64" fill={blue}/>
      <text x="48" y="58" textAnchor="middle" fill="#fff" fontFamily="var(--mono)" fontWeight="700" fontSize="32">P</text>
      <rect x="14" y="86" width="68" height="3" fill="#15120E"/>
      <rect x="14" y="94" width="48" height="3" fill="#15120E"/>
      <rect x="14" y="102" width="38" height="3" fill="#15120E"/>
    </svg>
  );
};
