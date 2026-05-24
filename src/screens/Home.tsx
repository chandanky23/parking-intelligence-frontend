// Home / Landing Screen
// Converted from screens/core.jsx design reference

import React, { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { StatusChrome, HomeIndicator, Wordmark, LangToggle, SignVisual } from '../components/Shared';
import { APP_CONFIG } from '../config/constants';

export const HomeScreen: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleScanClick = () => {
    navigate('/scan');
  };

  const handleUploadClick = () => {
    // Open file picker directly
    fileInputRef.current?.click();
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      console.log('File selected from home:', file);
      navigate('/scan/confirm', { state: { imageBlob: file } });
    }
  };

  const handleSettingsClick = () => {
    navigate('/settings');
  };

  const handleAboutClick = () => {
    navigate('/about');
  };

  return (
    <div className="di-screen di-screen--cream" style={{ display: 'flex', flexDirection: 'column' }}>
      <StatusChrome />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 22px 0' }}>
        <Wordmark />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={handleAboutClick}
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              background: 'var(--cream-2)',
              border: '0.5px solid var(--line)',
              color: 'var(--ink)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label="About"
          >
            <Icon.Question size={16} />
          </button>
          <button
            onClick={handleSettingsClick}
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              background: 'var(--cream-2)',
              border: '0.5px solid var(--line)',
              color: 'var(--ink)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label="Settings"
          >
            <Icon.Settings size={16} />
          </button>
          <LangToggle value="EN" />
        </div>
      </div>

      {/* Hero */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '36px 22px 22px' }}>
        <div className="di-eyebrow" style={{ marginBottom: 14 }}>Parking Scanner · v0.1</div>
        <h1 style={{
          margin: 0,
          fontSize: 38,
          fontWeight: 600,
          lineHeight: 1.02,
          letterSpacing: '-0.022em',
          color: 'var(--ink)',
        }}>
          Understand any<br/>
          Berlin parking sign<br/>
          <span style={{ color: 'var(--muted)' }}>instantly.</span>
        </h1>
        <p style={{
          margin: '18px 0 0',
          fontSize: 16,
          lineHeight: 1.45,
          color: 'var(--muted)',
          maxWidth: 300,
        }}>
          Scan with AI. Park with confidence — even when the sign is in German.
        </p>

        {/* Visual band — sample sign + verdict pair */}
        <div style={{ marginTop: 30, position: 'relative', height: 168 }}>
          <div style={{
            position: 'absolute',
            left: 6,
            top: 14,
            transform: 'rotate(-3deg)',
            padding: 10,
            background: 'var(--paper)',
            borderRadius: 14,
            boxShadow: 'var(--shadow-md)',
          }}>
            <SignVisual kind="restricted" w={88} h={110} />
          </div>
          <div style={{
            position: 'absolute',
            right: 0,
            top: 0,
            width: 226,
            background: 'var(--paper)',
            border: '0.5px solid var(--line)',
            borderRadius: 18,
            padding: '14px 16px',
            boxShadow: 'var(--shadow-md)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{
                width: 22,
                height: 22,
                borderRadius: 999,
                background: 'var(--warn-soft)',
                color: 'var(--warn)',
                display: 'grid',
                placeItems: 'center',
              }}>
                <Icon.Warning size={12} />
              </span>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--warn)' }}>Restricted</span>
            </div>
            <div style={{ fontSize: 13.5, color: 'var(--ink)', lineHeight: 1.35 }}>
              Mon–Fri 8AM–6PM:<br/>
              <span style={{ color: 'var(--muted)' }}>residents (Zone B) only.</span>
            </div>
          </div>
          <div style={{
            position: 'absolute',
            right: 36,
            bottom: 18,
            fontFamily: 'var(--mono)',
            fontSize: 11,
            color: 'var(--muted-2)',
          }}>↑ example result</div>
        </div>
      </div>

      {/* CTAs */}
      <div style={{ padding: '0 22px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button className="di-btn di-btn--primary" style={{ width: '100%' }} onClick={handleScanClick}>
          <Icon.Camera size={22} /> Scan parking sign
        </button>
        <button className="di-btn di-btn--ghost" style={{ width: '100%' }} onClick={handleUploadClick}>
          <Icon.Upload size={18} /> Upload from photos
        </button>
      </div>

      {/* Trust strip */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 28px 30px',
        fontSize: 11,
        color: 'var(--muted)',
        fontFamily: 'var(--mono)',
        letterSpacing: 0.04,
      }}>
        <span>AI-ASSISTED · ALWAYS VERIFY ON SITE</span>
        <span>{APP_CONFIG.DAILY_SCAN_LIMIT}/{APP_CONFIG.DAILY_SCAN_LIMIT} FREE TODAY</span>
      </div>

      <HomeIndicator />

      {/* Hidden file input for "Upload from photos" */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileSelect}
      />
    </div>
  );
};
