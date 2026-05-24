// Loading / Analyzing Screen
// Converted from screens/core.jsx design reference

import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { StatusChrome, HomeIndicator, Wordmark, SignVisual } from '../components/Shared';

interface StepProps {
  label: string;
  done?: boolean;
  active?: boolean;
}

const Step: React.FC<StepProps> = ({ label, done, active }) => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: done ? 'var(--ink)' : active ? 'var(--accent)' : 'var(--muted-2)',
  }}>
    <span style={{
      width: 14,
      height: 14,
      borderRadius: 999,
      display: 'grid',
      placeItems: 'center',
      background: done ? 'var(--ok)' : 'transparent',
      border: done ? 'none' : `1px solid ${active ? 'var(--accent)' : 'var(--line-strong)'}`,
    }}>
      {done && <Icon.Check size={9} />}
      {active && <span style={{ width: 5, height: 5, borderRadius: 99, background: 'var(--accent)' }} />}
    </span>
    <span>{label}</span>
  </div>
);

export const LoadingScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [currentStep, setCurrentStep] = useState(0);
  const [scanLinePosition, setScanLinePosition] = useState(70);

  // Get image data from navigation state
  const imageBlob = location.state?.imageBlob;
  const cropBounds = location.state?.cropBounds;
  const rotation = location.state?.rotation;

  useEffect(() => {
    let cancelled = false;

    // Simulate scanning animation
    const scanInterval = setInterval(() => {
      setScanLinePosition((prev) => (prev >= 130 ? 20 : prev + 2));
    }, 30);

    const analyzeImage = async () => {
      try {
        // Check if we have image data
        if (!imageBlob) {
          navigate('/');
          return;
        }

        // Convert blob to base64
        const reader = new FileReader();
        reader.onloadend = async () => {
          if (cancelled) return;

          const base64 = reader.result as string;

          // Progressive UI feedback
          const stepTimeout1 = setTimeout(() => !cancelled && setCurrentStep(1), 1000);
          const stepTimeout2 = setTimeout(() => !cancelled && setCurrentStep(2), 2500);

          try {
            // Call backend API
            const { scanParkingSign } = await import('../services/api.service');
            const response = await scanParkingSign(base64, 'en');

            if (cancelled) return;

            const stepTimeout3 = setTimeout(() => setCurrentStep(3), 4000);

            // Navigate based on response
            const resultTimeout = setTimeout(() => {
              if (response.status === 'success' && response.result) {
                // Map API verdict to UI route format
                const verdictMap: Record<string, string> = {
                  'parking_allowed': 'ok',
                  'parking_restricted': 'warn',
                  'no_parking': 'bad',
                  'resident_only': 'resident',
                  'unclear': 'unclear',
                };
                const uiVerdict = verdictMap[response.result.verdict] || 'unclear';

                navigate(`/scan/result/${uiVerdict}-${Date.now()}`, {
                  state: {
                    result: response.result,
                    imageBlob,
                    cropBounds,
                    rotation,
                  },
                });
              } else {
                // Error occurred - navigate to home with error state
                console.error('API Error:', response.error);
                navigate('/', {
                  state: { error: response.error?.message || 'Unknown error occurred' },
                });
              }
            }, 5000);

            // Clean up timeouts if component unmounts
            if (cancelled) {
              clearTimeout(stepTimeout3);
              clearTimeout(resultTimeout);
            }
          } catch (error) {
            console.error('Scan error:', error);
            if (!cancelled) {
              navigate('/', {
                state: { error: 'Failed to analyze image. Please try again.' },
              });
            }
          }
        };

        reader.readAsDataURL(imageBlob);
      } catch (error) {
        console.error('Image processing error:', error);
        if (!cancelled) {
          navigate('/', {
            state: { error: 'Failed to process image. Please try again.' },
          });
        }
      }
    };

    analyzeImage();

    return () => {
      cancelled = true;
      clearInterval(scanInterval);
    };
  }, [navigate, imageBlob, cropBounds, rotation]);

  const handleClose = () => {
    navigate('/');
  };

  return (
    <div className="di-screen di-screen--cream" style={{ display: 'flex', flexDirection: 'column' }}>
      <StatusChrome />
      <div style={{
        padding: '14px 22px 0',
        display: 'flex',
        justifyContent: 'space-between',
      }}>
        <Wordmark />
        <button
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
          onClick={handleClose}
        >
          <Icon.Close size={18} />
        </button>
      </div>

      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 22px',
      }}>
        {/* Image thumbnail */}
        <div style={{
          width: 132,
          height: 168,
          borderRadius: 16,
          overflow: 'hidden',
          boxShadow: 'var(--shadow-lg)',
          position: 'relative',
          background: 'linear-gradient(180deg, #3a3833, #1a1815)',
        }}>
          <div style={{
            position: 'absolute',
            top: 18,
            left: '50%',
            transform: 'translateX(-50%)',
          }}>
            <SignVisual kind="restricted" w={108} h={134} />
          </div>
          {/* Scanning line gradient */}
          <div style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: scanLinePosition,
            height: 36,
            background: 'linear-gradient(180deg, transparent, rgba(31,77,255,.45), transparent)',
            transition: 'top 0.03s linear',
          }} />
          {/* Scanning line solid */}
          <div style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: scanLinePosition + 34,
            height: 1.5,
            background: 'var(--accent)',
            boxShadow: '0 0 12px var(--accent)',
            transition: 'top 0.03s linear',
          }} />
        </div>

        {/* Spinner ring */}
        <div
          style={{
            marginTop: 30,
            width: 38,
            height: 38,
            borderRadius: 999,
            border: '2.5px solid var(--cream-2)',
            borderTopColor: 'var(--accent)',
            animation: 'spin 1s linear infinite',
          }}
        />

        <div style={{
          marginTop: 22,
          fontSize: 19,
          fontWeight: 600,
          letterSpacing: '-0.01em',
        }}>
          Checking restrictions…
        </div>

        {/* Sequential micro steps */}
        <div style={{
          marginTop: 16,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          fontSize: 13,
          color: 'var(--muted)',
          fontFamily: 'var(--mono)',
          letterSpacing: 0.04,
        }}>
          <Step label="READING SIGN" done={currentStep >= 1} active={currentStep === 0} />
          <Step label="CHECKING ZONE B RULES" done={currentStep >= 2} active={currentStep === 1} />
          <Step label="PREPARING EXPLANATION" done={currentStep >= 3} active={currentStep === 2} />
        </div>

        <div style={{
          marginTop: 22,
          fontSize: 12,
          color: 'var(--muted-2)',
          fontFamily: 'var(--mono)',
          letterSpacing: 0.06,
        }}>
          USUALLY 3–5 SECONDS
        </div>
      </div>

      <HomeIndicator />

      {/* Spinner animation */}
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
