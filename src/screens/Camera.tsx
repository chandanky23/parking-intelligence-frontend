// Camera / Capture Screen
// Converted from screens/core.jsx design reference

import React, { useRef, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { StatusChrome, HomeIndicator, SignVisual } from '../components/Shared';

export const CameraScreen: React.FC = () => {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [hasError, setHasError] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(false);

  useEffect(() => {
    console.log('CameraScreen mounted');

    // Request camera access
    const initCamera = async () => {
      try {
        console.log('Requesting camera access...');
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        console.log('Camera access granted:', mediaStream);
        setStream(mediaStream);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          console.log('Video stream set');
        }
      } catch (err) {
        console.error('Camera access denied:', err);
        setHasError(true);
        // Fallback: user can still use file input
      }
    };

    initCamera();

    // Cleanup: stop camera when component unmounts
    return () => {
      console.log('CameraScreen unmounting');
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const handleClose = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    navigate('/');
  };

  const handleShutter = () => {
    if (hasError || !videoRef.current) {
      // Fallback to file input if camera not available
      fileInputRef.current?.click();
      return;
    }

    // TODO: Capture photo from video element and navigate to /scan/confirm
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0);
      canvas.toBlob((blob) => {
        if (blob) {
          console.log('Photo captured:', blob);
          navigate('/scan/confirm', { state: { imageBlob: blob } });
        }
      }, 'image/jpeg', 0.95);
    }
  };

  const handleGallery = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      console.log('File selected:', file);
      navigate('/scan/confirm', { state: { imageBlob: file } });
    }
  };

  const handleFlashToggle = async () => {
    if (!stream) return;

    try {
      const track = stream.getVideoTracks()[0];
      const capabilities = track.getCapabilities();

      // Check if torch/flash is supported
      if ('torch' in capabilities) {
        const newFlashState = !flashEnabled;
        await track.applyConstraints({
          advanced: [{ torch: newFlashState } as any]
        });
        setFlashEnabled(newFlashState);
        console.log('Flash toggled:', newFlashState);
      } else {
        // Flash not supported
        alert('Flash/torch is not supported on this device');
      }
    } catch (err) {
      console.error('Flash toggle error:', err);
      alert('Could not toggle flash. This feature may not be supported on your device.');
    }
  };

  const handleTips = () => {
    // Show helpful tips for capturing parking signs
    alert(
      '📸 Tips for Best Results:\n\n' +
      '✓ Center the sign in frame\n' +
      '✓ Include time restrictions (Mo–Fr, 8–18h, etc.)\n' +
      '✓ Capture arrows and additional signs\n' +
      '✓ Ensure good lighting and focus\n' +
      '✓ Hold phone steady\n\n' +
      '✗ Avoid license plates\n' +
      '✗ Avoid faces and people\n' +
      '✗ Avoid reflections and glare\n\n' +
      'Tip: You can retake or crop the photo after capture!'
    );
  };

  return (
    <div className="di-screen" style={{
      background: '#0A0A0A',
      color: '#fff',
      position: 'relative',
    }}>
      <StatusChrome dark />

      {/* Viewfinder backdrop */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(ellipse at 50% 35%, #2A2826 0%, #0A0A0A 70%)',
        zIndex: 0,
      }} />

      {/* Faint street texture */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: `
          repeating-linear-gradient(90deg, rgba(255,255,255,.02) 0 1px, transparent 1px 30px),
          repeating-linear-gradient(0deg, rgba(255,255,255,.02) 0 1px, transparent 1px 30px)`,
        zIndex: 0,
      }} />

      {/* Video element for camera feed */}
      {!hasError && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            zIndex: 1,
          }}
        />
      )}

      {/* Sample sign in frame (fallback visual when camera is not active) */}
      {hasError && (
        <div style={{
          position: 'absolute',
          top: 240,
          left: '50%',
          transform: 'translateX(-50%) rotate(-1.5deg)',
          opacity: 0.95,
          zIndex: 1,
        }}>
          <SignVisual kind="restricted" w={150} h={188} />
        </div>
      )}

      {/* Top controls */}
      <div style={{
        position: 'absolute',
        top: 56,
        left: 18,
        right: 18,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        zIndex: 5,
      }}>
        <button style={pillBtn} onClick={handleClose}>
          <Icon.Close size={20} />
        </button>
        <div style={{
          padding: '6px 12px',
          background: 'rgba(0,0,0,.4)',
          backdropFilter: 'blur(20px)',
          borderRadius: 999,
          fontSize: 12,
          fontFamily: 'var(--mono)',
          letterSpacing: 0.06,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}>
          <span style={{
            width: 6,
            height: 6,
            borderRadius: 99,
            background: '#FF4136',
          }} />
          CAPTURE SIGN
        </div>
        <button
          style={{
            ...pillBtn,
            background: flashEnabled ? 'rgba(255,209,98,.25)' : 'rgba(0,0,0,.45)',
            border: flashEnabled ? '0.5px solid rgba(255,209,98,.4)' : '0.5px solid rgba(255,255,255,.14)',
          }}
          onClick={handleFlashToggle}
        >
          <span style={{ color: flashEnabled ? '#FFD062' : '#fff' }}>
            <Icon.Flash size={20} />
          </span>
        </button>
      </div>

      {/* Reticle */}
      <Reticle />

      {/* Tips chip */}
      <div style={{
        position: 'absolute',
        top: 124,
        left: '50%',
        transform: 'translateX(-50%)',
        padding: '10px 14px',
        background: 'rgba(0,0,0,.55)',
        backdropFilter: 'blur(20px)',
        border: '0.5px solid rgba(255,255,255,.12)',
        borderRadius: 14,
        fontSize: 13,
        color: '#fff',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        maxWidth: 310,
        lineHeight: 1.35,
        zIndex: 5,
      }}>
        <span style={{ color: '#FFD062' }}>
          <Icon.Sparkle size={14} />
        </span>
        <span>
          <b style={{ fontWeight: 600 }}>Tip:</b> include time restrictions & arrows. Avoid plates & people.
        </span>
      </div>

      {/* Bottom controls */}
      <div style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: '20px 28px 56px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        zIndex: 5,
      }}>
        <button style={{ ...pillBtn, width: 52, height: 52 }} onClick={handleGallery}>
          <div style={{
            width: 28,
            height: 28,
            borderRadius: 6,
            background: 'linear-gradient(135deg, #c2c2c2, #6f6f6f)',
            border: '1.5px solid #fff',
          }} />
        </button>

        {/* Shutter button */}
        <button
          style={{
            width: 78,
            height: 78,
            borderRadius: 999,
            background: 'transparent',
            border: '3.5px solid #fff',
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
          }}
          onClick={handleShutter}
        >
          <span style={{
            width: 62,
            height: 62,
            borderRadius: 999,
            background: '#fff',
          }} />
        </button>

        <button
          style={{
            ...pillBtn,
            padding: '0 14px',
            width: 'auto',
            gap: 6,
            fontSize: 13,
            fontFamily: 'var(--mono)',
          }}
          onClick={handleTips}
        >
          <Icon.Question size={16} /> TIPS
        </button>
      </div>

      <HomeIndicator dark />

      {/* Hidden file input for fallback */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={handleFileSelect}
      />
    </div>
  );
};

const pillBtn: React.CSSProperties = {
  width: 44,
  height: 44,
  borderRadius: 999,
  background: 'rgba(0,0,0,.45)',
  backdropFilter: 'blur(20px)',
  border: '0.5px solid rgba(255,255,255,.14)',
  color: '#fff',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const Reticle: React.FC = () => (
  <div style={{
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -52%)',
    width: 260,
    height: 260,
    pointerEvents: 'none',
    zIndex: 2,
  }}>
    {/* Corner brackets */}
    {[
      [0, 0, 'tl'],
      [1, 0, 'tr'],
      [0, 1, 'bl'],
      [1, 1, 'br'],
    ].map(([x, y, k]) => (
      <span
        key={k}
        style={{
          position: 'absolute',
          ...(x === 0 ? { left: 0 } : { right: 0 }),
          ...(y === 0 ? { top: 0 } : { bottom: 0 }),
          width: 30,
          height: 30,
          borderTop: y === 0 ? '2.5px solid #fff' : 0,
          borderBottom: y === 1 ? '2.5px solid #fff' : 0,
          borderLeft: x === 0 ? '2.5px solid #fff' : 0,
          borderRight: x === 1 ? '2.5px solid #fff' : 0,
          borderTopLeftRadius: x === 0 && y === 0 ? 8 : 0,
          borderTopRightRadius: x === 1 && y === 0 ? 8 : 0,
          borderBottomLeftRadius: x === 0 && y === 1 ? 8 : 0,
          borderBottomRightRadius: x === 1 && y === 1 ? 8 : 0,
        }}
      />
    ))}
  </div>
);
