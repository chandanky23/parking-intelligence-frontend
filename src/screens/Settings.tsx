// Settings Screen
// Designed to match the existing design system

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { StatusChrome, HomeIndicator, Wordmark } from '../components/Shared';
import { APP_CONFIG } from '../config/constants';

interface SettingsState {
  language: 'en' | 'de';
  scansToday: number;
  scanLimit: number;
  lastResetDate: string;
  notificationsEnabled: boolean;
}

const DEFAULT_SETTINGS: SettingsState = {
  language: 'en',
  scansToday: 0,
  scanLimit: APP_CONFIG.DAILY_SCAN_LIMIT,
  lastResetDate: new Date().toDateString(),
  notificationsEnabled: true,
};

export const SettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);

  // Load settings from localStorage on mount
  useEffect(() => {
    const savedSettings = localStorage.getItem('di-settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings) as SettingsState;

        // Check if we need to reset daily scan count
        const today = new Date().toDateString();
        if (parsed.lastResetDate !== today) {
          parsed.scansToday = 0;
          parsed.lastResetDate = today;
        }

        setSettings(parsed);
      } catch (err) {
        console.error('Failed to parse settings:', err);
      }
    }
  }, []);

  // Save settings to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('di-settings', JSON.stringify(settings));
  }, [settings]);

  const handleBack = () => {
    navigate('/');
  };

  const handleLanguageChange = (lang: 'en' | 'de') => {
    setSettings(prev => ({ ...prev, language: lang }));
  };

  const handleNotificationsToggle = () => {
    setSettings(prev => ({ ...prev, notificationsEnabled: !prev.notificationsEnabled }));
  };

  const handleResetScans = () => {
    if (confirm('Reset your scan count for today? This cannot be undone.')) {
      setSettings(prev => ({ ...prev, scansToday: 0 }));
    }
  };

  const handleClearData = () => {
    if (confirm('Clear all app data? This will reset everything to defaults.')) {
      localStorage.removeItem('di-settings');
      setSettings(DEFAULT_SETTINGS);
      alert('App data cleared successfully.');
    }
  };

  const handleAbout = () => {
    navigate('/about');
  };

  const scansRemaining = Math.max(0, settings.scanLimit - settings.scansToday);
  const scanProgress = (settings.scansToday / settings.scanLimit) * 100;

  return (
    <div className="di-screen di-screen--cream" style={{ display: 'flex', flexDirection: 'column' }}>
      <StatusChrome />

      {/* Top bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 22px 8px',
      }}>
        <button
          onClick={handleBack}
          style={{
            width: 40,
            height: 40,
            borderRadius: 999,
            background: 'var(--cream-2)',
            border: '0.5px solid var(--line)',
            color: 'var(--ink)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <Icon.Back size={20} />
        </button>
        <Wordmark small city={false} />
        <div style={{ width: 40 }} /> {/* Spacer for centering */}
      </div>

      {/* Header */}
      <div style={{ padding: '24px 22px 0' }}>
        <h1 style={{
          margin: 0,
          fontSize: 32,
          fontWeight: 600,
          letterSpacing: '-0.02em',
          lineHeight: 1.1,
          color: 'var(--ink)',
        }}>
          Settings
        </h1>
        <p style={{
          margin: '8px 0 0',
          fontSize: 15,
          lineHeight: 1.4,
          color: 'var(--muted)',
        }}>
          Manage your preferences and usage
        </p>
      </div>

      {/* Scrollable content */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '20px 22px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}>
        {/* Usage card */}
        <div style={{
          background: 'var(--paper)',
          border: '0.5px solid var(--line)',
          borderRadius: 18,
          padding: '18px 20px',
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 14,
          }}>
            <div style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              display: 'grid',
              placeItems: 'center',
            }}>
              <Icon.Camera size={16} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)' }}>
                Daily scans
              </div>
              <div style={{
                fontSize: 12,
                color: 'var(--muted)',
                fontFamily: 'var(--mono)',
                letterSpacing: 0.04,
              }}>
                {scansRemaining} OF {settings.scanLimit} REMAINING
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div style={{
            height: 8,
            borderRadius: 999,
            background: 'var(--cream-2)',
            overflow: 'hidden',
            marginBottom: 12,
          }}>
            <div style={{
              height: '100%',
              width: `${Math.min(scanProgress, 100)}%`,
              background: scansRemaining > 0 ? 'var(--accent)' : 'var(--bad)',
              transition: 'width 0.3s ease',
            }} />
          </div>

          <div style={{
            fontSize: 13,
            color: 'var(--muted)',
            lineHeight: 1.4,
          }}>
            Resets daily at midnight. Perfect for testing — upgrade to Pro for unlimited scans.
          </div>

          {settings.scansToday > 0 && (
            <button
              onClick={handleResetScans}
              style={{
                marginTop: 12,
                padding: '8px 12px',
                background: 'transparent',
                border: '0.5px solid var(--line-strong)',
                borderRadius: 99,
                fontSize: 12,
                fontFamily: 'var(--mono)',
                color: 'var(--ink)',
                cursor: 'pointer',
                letterSpacing: 0.04,
              }}
            >
              RESET COUNT (DEBUG)
            </button>
          )}
        </div>

        {/* Language section */}
        <div>
          <div className="di-eyebrow" style={{ marginBottom: 10, paddingLeft: 4 }}>
            LANGUAGE
          </div>
          <div style={{
            background: 'var(--paper)',
            border: '0.5px solid var(--line)',
            borderRadius: 16,
            overflow: 'hidden',
          }}>
            <SettingRow
              icon={<Icon.Pin size={16} />}
              label="English"
              selected={settings.language === 'en'}
              onClick={() => handleLanguageChange('en')}
            />
            <div style={{ height: 0.5, background: 'var(--line)', margin: '0 16px' }} />
            <SettingRow
              icon={<Icon.Pin size={16} />}
              label="Deutsch"
              selected={settings.language === 'de'}
              onClick={() => handleLanguageChange('de')}
            />
          </div>
        </div>

        {/* Preferences section */}
        <div>
          <div className="di-eyebrow" style={{ marginBottom: 10, paddingLeft: 4 }}>
            PREFERENCES
          </div>
          <div style={{
            background: 'var(--paper)',
            border: '0.5px solid var(--line)',
            borderRadius: 16,
            overflow: 'hidden',
          }}>
            <SettingRow
              icon={<Icon.Warning size={16} />}
              label="Notifications"
              subtitle="Get reminders and updates"
              toggle
              selected={settings.notificationsEnabled}
              onClick={handleNotificationsToggle}
            />
          </div>
        </div>

        {/* About & Support section */}
        <div>
          <div className="di-eyebrow" style={{ marginBottom: 10, paddingLeft: 4 }}>
            ABOUT & SUPPORT
          </div>
          <div style={{
            background: 'var(--paper)',
            border: '0.5px solid var(--line)',
            borderRadius: 16,
            overflow: 'hidden',
          }}>
            <SettingRow
              icon={<Icon.Question size={16} />}
              label="How it works"
              chevron
              onClick={handleAbout}
            />
            <div style={{ height: 0.5, background: 'var(--line)', margin: '0 16px' }} />
            <SettingRow
              icon={<Icon.Sparkle size={16} />}
              label="Privacy & Terms"
              chevron
              onClick={() => alert('Privacy policy coming soon')}
            />
            <div style={{ height: 0.5, background: 'var(--line)', margin: '0 16px' }} />
            <SettingRow
              icon={<Icon.Share size={16} />}
              label="Share feedback"
              chevron
              onClick={() => alert('Feedback form coming soon')}
            />
          </div>
        </div>

        {/* Danger zone */}
        <div>
          <div className="di-eyebrow" style={{ marginBottom: 10, paddingLeft: 4, color: 'var(--bad)' }}>
            DANGER ZONE
          </div>
          <div style={{
            background: 'var(--paper)',
            border: '0.5px solid var(--bad)',
            borderRadius: 16,
            overflow: 'hidden',
          }}>
            <SettingRow
              icon={<Icon.Block size={16} />}
              label="Clear all data"
              subtitle="Reset app to defaults"
              onClick={handleClearData}
              danger
            />
          </div>
        </div>

        {/* App info */}
        <div style={{
          textAlign: 'center',
          padding: '20px 0',
          fontSize: 12,
          color: 'var(--muted-2)',
          fontFamily: 'var(--mono)',
          letterSpacing: 0.04,
        }}>
          <div>DRIVER INTELLIGENCE v0.1</div>
          <div style={{ marginTop: 4 }}>BERLIN PARKING SCANNER</div>
          <div style={{ marginTop: 8, fontSize: 11 }}>
            Made with AI · Always verify on site
          </div>
        </div>
      </div>

      <HomeIndicator />
    </div>
  );
};

interface SettingRowProps {
  icon: React.ReactNode;
  label: string;
  subtitle?: string;
  selected?: boolean;
  toggle?: boolean;
  chevron?: boolean;
  danger?: boolean;
  onClick: () => void;
}

const SettingRow: React.FC<SettingRowProps> = ({
  icon,
  label,
  subtitle,
  selected,
  toggle,
  chevron,
  danger,
  onClick,
}) => (
  <button
    onClick={onClick}
    style={{
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '14px 16px',
      background: 'transparent',
      border: 0,
      cursor: 'pointer',
      textAlign: 'left',
      color: danger ? 'var(--bad)' : 'var(--ink)',
    }}
  >
    <div style={{
      color: danger ? 'var(--bad)' : selected ? 'var(--accent)' : 'var(--muted)',
    }}>
      {icon}
    </div>
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 15, fontWeight: 500 }}>{label}</div>
      {subtitle && (
        <div style={{
          fontSize: 13,
          color: danger ? 'var(--bad)' : 'var(--muted)',
          marginTop: 2,
        }}>
          {subtitle}
        </div>
      )}
    </div>
    {toggle && (
      <div style={{
        width: 44,
        height: 26,
        borderRadius: 999,
        background: selected ? 'var(--accent)' : 'var(--line-strong)',
        position: 'relative',
        transition: 'background 0.2s ease',
      }}>
        <div style={{
          position: 'absolute',
          top: 3,
          left: selected ? 21 : 3,
          width: 20,
          height: 20,
          borderRadius: 999,
          background: '#fff',
          boxShadow: '0 2px 4px rgba(0,0,0,.1)',
          transition: 'left 0.2s ease',
        }} />
      </div>
    )}
    {chevron && (
      <div style={{ color: 'var(--muted)' }}>
        <Icon.Chevron size={14} />
      </div>
    )}
    {selected && !toggle && (
      <div style={{ color: 'var(--accent)' }}>
        <Icon.Check size={18} />
      </div>
    )}
  </button>
);
