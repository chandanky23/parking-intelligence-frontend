// Error Screen with 4 variants
// Designed to match the existing design system

import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { StatusChrome, HomeIndicator, Wordmark } from '../components/Shared';
import { APP_CONFIG } from '../config/constants';

type ErrorKind = 'unclear' | 'blurry' | 'offline' | 'limit';

interface ErrorData {
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
  headline: string;
  body: string;
  primaryAction: string;
  secondaryAction?: string;
}

const ERRORS: Record<ErrorKind, ErrorData> = {
  unclear: {
    icon: <Icon.Question size={28} />,
    iconColor: 'var(--unclear)',
    iconBg: 'var(--unclear-soft)',
    headline: 'Could not find a parking sign',
    body: 'The image does not appear to contain a parking sign, or the sign is too far away. Try getting closer and centering the sign in frame.',
    primaryAction: 'Try again',
    secondaryAction: 'Go home',
  },
  blurry: {
    icon: <Icon.Warning size={28} />,
    iconColor: 'var(--warn)',
    iconBg: 'var(--warn-soft)',
    headline: 'Image is too blurry',
    body: 'The photo quality is too low to read the text accurately. Hold your phone steady and ensure good lighting. Tap to focus before capturing.',
    primaryAction: 'Retake photo',
    secondaryAction: 'Go home',
  },
  offline: {
    icon: <Icon.Block size={28} />,
    iconColor: 'var(--bad)',
    iconBg: 'var(--bad-soft)',
    headline: 'No internet connection',
    body: 'This app requires an internet connection to analyze parking signs using AI. Please check your connection and try again.',
    primaryAction: 'Retry',
    secondaryAction: 'Go home',
  },
  limit: {
    icon: <Icon.Pin size={26} />,
    iconColor: 'var(--resident)',
    iconBg: 'var(--resident-soft)',
    headline: 'Daily limit reached',
    body: `You have used all ${APP_CONFIG.DAILY_SCAN_LIMIT} free scans for today. Your limit resets at midnight. Upgrade to Pro for unlimited scans and additional features.`,
    primaryAction: 'View Pro features',
    secondaryAction: 'Go home',
  },
};

export const ErrorScreen: React.FC = () => {
  const navigate = useNavigate();
  const { kind } = useParams<{ kind: string }>();

  const errorKind = (kind || 'unclear') as ErrorKind;
  const error = ERRORS[errorKind] || ERRORS.unclear;

  const handlePrimaryAction = () => {
    switch (errorKind) {
      case 'unclear':
      case 'blurry':
        navigate('/scan');
        break;
      case 'offline':
        // Retry by reloading or going back
        window.location.reload();
        break;
      case 'limit':
        // TODO: Navigate to pricing/pro page
        alert('Pro features coming soon!\n\nUnlimited scans, offline mode, and priority support.');
        break;
      default:
        navigate('/');
    }
  };

  const handleSecondaryAction = () => {
    navigate('/');
  };

  const handleClose = () => {
    navigate('/');
  };

  return (
    <div className="di-screen di-screen--cream" style={{ display: 'flex', flexDirection: 'column' }}>
      <StatusChrome />

      {/* Top bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 22px 0',
      }}>
        <Wordmark small city={false} />
        <button
          onClick={handleClose}
          style={{
            width: 44,
            height: 44,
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
          <Icon.Close size={18} />
        </button>
      </div>

      {/* Error content */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 32px',
        textAlign: 'center',
      }}>
        {/* Error icon */}
        <div style={{
          width: 88,
          height: 88,
          borderRadius: 24,
          background: error.iconBg,
          border: `0.5px solid ${error.iconColor}`,
          color: error.iconColor,
          display: 'grid',
          placeItems: 'center',
          boxShadow: '0 8px 24px rgba(0,0,0,.08)',
          marginBottom: 28,
        }}>
          {error.icon}
        </div>

        {/* Headline */}
        <h2 style={{
          margin: 0,
          fontSize: 26,
          fontWeight: 600,
          letterSpacing: '-0.018em',
          lineHeight: 1.2,
          color: 'var(--ink)',
          marginBottom: 14,
          maxWidth: 300,
        }}>
          {error.headline}
        </h2>

        {/* Body text */}
        <p style={{
          margin: 0,
          fontSize: 15.5,
          lineHeight: 1.5,
          color: 'var(--muted)',
          maxWidth: 320,
        }}>
          {error.body}
        </p>

        {/* Additional info for limit error */}
        {errorKind === 'limit' && (
          <div style={{
            marginTop: 24,
            padding: '12px 16px',
            borderRadius: 14,
            background: 'var(--paper)',
            border: '0.5px solid var(--line)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            color: 'var(--ink-2)',
            maxWidth: 300,
          }}>
            <Icon.Clock size={16} />
            <span>
              <b style={{ fontWeight: 600 }}>Resets at midnight</b> — come back tomorrow for 3 more free scans
            </span>
          </div>
        )}

        {/* Additional info for offline error */}
        {errorKind === 'offline' && (
          <div style={{
            marginTop: 24,
            padding: '12px 16px',
            borderRadius: 14,
            background: 'var(--paper)',
            border: '0.5px solid var(--line)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            fontSize: 12,
            color: 'var(--muted)',
            fontFamily: 'var(--mono)',
            letterSpacing: 0.04,
            maxWidth: 300,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                background: navigator.onLine ? 'var(--ok)' : 'var(--bad)',
              }} />
              <span>CONNECTION: {navigator.onLine ? 'ONLINE' : 'OFFLINE'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div style={{ padding: '0 22px 36px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button
          className="di-btn di-btn--primary"
          style={{ width: '100%' }}
          onClick={handlePrimaryAction}
        >
          {errorKind === 'unclear' && <Icon.Camera size={18} />}
          {errorKind === 'blurry' && <Icon.Camera size={18} />}
          {errorKind === 'offline' && <Icon.Sparkle size={16} />}
          {errorKind === 'limit' && <Icon.Sparkle size={16} />}
          {' '}
          {error.primaryAction}
        </button>

        {error.secondaryAction && (
          <button
            className="di-btn di-btn--ghost"
            style={{ width: '100%' }}
            onClick={handleSecondaryAction}
          >
            {error.secondaryAction}
          </button>
        )}
      </div>

      <HomeIndicator />
    </div>
  );
};
