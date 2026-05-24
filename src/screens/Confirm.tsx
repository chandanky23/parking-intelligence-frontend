// Confirm Photo / Crop Screen
// Converted from screens/core.jsx design reference

import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { StatusChrome, HomeIndicator, SignVisual } from '../components/Shared';

interface CropBounds {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export const ConfirmScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [cropBounds, setCropBounds] = useState<CropBounds>({
    top: 36,
    left: 30,
    right: 30,
    bottom: 60,
  });
  const [rotation, setRotation] = useState(0);
  const [isDragging, setIsDragging] = useState<string | null>(null);
  const [imageTransform, setImageTransform] = useState({ scale: 1, x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [isCropActive, setIsCropActive] = useState(true); // Crop mode active by default
  const containerRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef({ x: 0, y: 0, bounds: cropBounds });
  const panStartRef = useRef({ x: 0, y: 0, transformX: 0, transformY: 0 });
  const lastTouchDistance = useRef<number | null>(null);

  useEffect(() => {
    // Get image from navigation state
    const imageBlob = location.state?.imageBlob;
    if (imageBlob) {
      const url = URL.createObjectURL(imageBlob);
      setImageUrl(url);

      // Cleanup URL when component unmounts
      return () => URL.revokeObjectURL(url);
    }
  }, [location.state]);

  const handleBack = () => {
    navigate(-1);
  };

  const handleRetake = () => {
    navigate('/scan');
  };

  const handleAnalyze = () => {
    // TODO: Navigate to /scan/analyzing with the image and crop data
    console.log('Analyze clicked', { cropBounds, rotation, imageTransform });
    navigate('/scan/analyzing', {
      state: {
        imageBlob: location.state?.imageBlob,
        cropBounds,
        rotation,
      }
    });
  };

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleCropToggle = () => {
    setIsCropActive((prev) => !prev);
  };

  // Handle corner/edge dragging for crop adjustment
  const handleCropDragStart = (e: React.MouseEvent | React.TouchEvent, corner: string) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(corner);

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    dragStartRef.current = {
      x: clientX,
      y: clientY,
      bounds: { ...cropBounds },
    };
  };

  const handleCropDragMove = (e: MouseEvent | TouchEvent) => {
    if (!isDragging || !containerRef.current) return;

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const deltaX = clientX - dragStartRef.current.x;
    const deltaY = clientY - dragStartRef.current.y;

    const containerRect = containerRef.current.getBoundingClientRect();
    const containerWidth = containerRect.width;
    const containerHeight = containerRect.height;

    const newBounds = { ...dragStartRef.current.bounds };
    const minSize = 80; // Minimum crop size

    // Update bounds based on which corner/edge is being dragged
    if (isDragging.includes('t')) {
      newBounds.top = Math.max(0, Math.min(containerHeight - newBounds.bottom - minSize, dragStartRef.current.bounds.top + deltaY));
    }
    if (isDragging.includes('b')) {
      newBounds.bottom = Math.max(0, Math.min(containerHeight - newBounds.top - minSize, dragStartRef.current.bounds.bottom - deltaY));
    }
    if (isDragging.includes('l')) {
      newBounds.left = Math.max(0, Math.min(containerWidth - newBounds.right - minSize, dragStartRef.current.bounds.left + deltaX));
    }
    if (isDragging.includes('r')) {
      newBounds.right = Math.max(0, Math.min(containerWidth - newBounds.left - minSize, dragStartRef.current.bounds.right - deltaX));
    }

    setCropBounds(newBounds);
  };

  const handleCropDragEnd = () => {
    setIsDragging(null);
  };

  // Handle image pan/zoom
  const handleImageTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && !isDragging) {
      // Single touch - pan
      setIsPanning(true);
      panStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        transformX: imageTransform.x,
        transformY: imageTransform.y,
      };
    } else if (e.touches.length === 2) {
      // Two touches - pinch zoom
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = Math.hypot(
        touch2.clientX - touch1.clientX,
        touch2.clientY - touch1.clientY
      );
      lastTouchDistance.current = distance;
    }
  };

  const handleImageTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && isPanning) {
      // Pan
      const deltaX = e.touches[0].clientX - panStartRef.current.x;
      const deltaY = e.touches[0].clientY - panStartRef.current.y;
      setImageTransform(prev => ({
        ...prev,
        x: panStartRef.current.transformX + deltaX,
        y: panStartRef.current.transformY + deltaY,
      }));
    } else if (e.touches.length === 2 && lastTouchDistance.current !== null) {
      // Pinch zoom
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];
      const distance = Math.hypot(
        touch2.clientX - touch1.clientX,
        touch2.clientY - touch1.clientY
      );
      const scale = distance / lastTouchDistance.current;
      setImageTransform(prev => ({
        ...prev,
        scale: Math.max(0.5, Math.min(3, prev.scale * scale)),
      }));
      lastTouchDistance.current = distance;
    }
  };

  const handleImageTouchEnd = () => {
    setIsPanning(false);
    lastTouchDistance.current = null;
  };

  // Set up global mouse/touch listeners for dragging
  useEffect(() => {
    if (isDragging) {
      const handleMove = (e: MouseEvent | TouchEvent) => handleCropDragMove(e);
      const handleEnd = () => handleCropDragEnd();

      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleMove);
      window.addEventListener('touchend', handleEnd);

      return () => {
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleEnd);
        window.removeEventListener('touchmove', handleMove);
        window.removeEventListener('touchend', handleEnd);
      };
    }
  }, [isDragging, cropBounds]);

  return (
    <div className="di-screen" style={{ background: '#0A0A0A', color: '#fff' }}>
      <StatusChrome dark />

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
        <button style={pillBtn} onClick={handleBack}>
          <Icon.Back size={20} />
        </button>
        <div style={{ fontSize: 15, fontWeight: 600 }}>Confirm photo</div>
        <button
          style={{
            ...pillBtn,
            width: 'auto',
            padding: '0 14px',
            fontSize: 13,
            fontFamily: 'var(--mono)',
          }}
          onClick={handleRetake}
        >
          RETAKE
        </button>
      </div>

      {/* Photo + crop frame */}
      <div
        ref={containerRef}
        onTouchStart={handleImageTouchStart}
        onTouchMove={handleImageTouchMove}
        onTouchEnd={handleImageTouchEnd}
        style={{
          position: 'absolute',
          top: 130,
          left: 24,
          right: 24,
          height: 440,
          borderRadius: 18,
          overflow: 'hidden',
          background: 'linear-gradient(180deg, #3a3833, #1a1815)',
          touchAction: isDragging ? 'none' : 'pan-x pan-y pinch-zoom',
        }}
      >
        {/* Diagonal stripe texture */}
        <div style={{
          position: 'absolute',
          inset: 0,
          background: 'repeating-linear-gradient(135deg, rgba(255,255,255,.04) 0 8px, transparent 8px 18px)',
          pointerEvents: 'none',
        }} />

        {/* Image preview or fallback sign visual */}
        {imageUrl ? (
          <img
            src={imageUrl}
            alt="Captured sign"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: `rotate(${rotation}deg) scale(${imageTransform.scale}) translate(${imageTransform.x}px, ${imageTransform.y}px)`,
              transition: rotation % 90 === 0 ? 'transform 0.3s ease' : 'none',
              pointerEvents: 'none',
            }}
          />
        ) : (
          <div style={{
            position: 'absolute',
            top: 80,
            left: '50%',
            transform: 'translateX(-50%) rotate(-2deg)',
            pointerEvents: 'none',
          }}>
            <SignVisual kind="restricted" w={170} h={212} />
          </div>
        )}

        {/* Crop overlay - only visible when crop mode is active */}
        {isCropActive && (
          <div style={{
            position: 'absolute',
            top: cropBounds.top,
            left: cropBounds.left,
            right: cropBounds.right,
            bottom: cropBounds.bottom,
            border: '1.5px solid #fff',
            boxShadow: '0 0 0 9999px rgba(0,0,0,.42)',
            pointerEvents: 'none',
          }}>
            {/* Grid lines (rule of thirds) */}
            {[0.33, 0.66].map((p, i) => (
              <span
                key={`h${i}`}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: `${p * 100}%`,
                  height: 0.5,
                  background: 'rgba(255,255,255,.4)',
                  pointerEvents: 'none',
                }}
              />
            ))}
            {[0.33, 0.66].map((p, i) => (
              <span
                key={`v${i}`}
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${p * 100}%`,
                  width: 0.5,
                  background: 'rgba(255,255,255,.4)',
                  pointerEvents: 'none',
                }}
              />
            ))}

            {/* Corner handles - now draggable */}
            {['tl', 'tr', 'bl', 'br'].map((c) => (
              <span
                key={c}
                onMouseDown={(e) => handleCropDragStart(e, c)}
                onTouchStart={(e) => handleCropDragStart(e, c)}
                style={{
                  position: 'absolute',
                  top: c.includes('t') ? -9 : 'auto',
                  bottom: c.includes('b') ? -9 : 'auto',
                  left: c.includes('l') ? -9 : 'auto',
                  right: c.includes('r') ? -9 : 'auto',
                  width: 28,
                  height: 28,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'auto',
                  cursor: isDragging === c ? 'grabbing' : 'grab',
                  touchAction: 'none',
                }}
              >
                <span style={{
                  width: 18,
                  height: 18,
                  background: '#fff',
                  borderRadius: 4,
                  boxShadow: isDragging === c ? '0 0 0 3px rgba(255,255,255,0.3)' : 'none',
                  transition: 'box-shadow 0.2s ease',
                }} />
              </span>
            ))}

            {/* Edge handles for better UX */}
            {[
              { key: 't', style: { top: -9, left: '50%', transform: 'translateX(-50%)', width: 60, height: 28, cursor: 'ns-resize' } },
              { key: 'b', style: { bottom: -9, left: '50%', transform: 'translateX(-50%)', width: 60, height: 28, cursor: 'ns-resize' } },
              { key: 'l', style: { left: -9, top: '50%', transform: 'translateY(-50%)', width: 28, height: 60, cursor: 'ew-resize' } },
              { key: 'r', style: { right: -9, top: '50%', transform: 'translateY(-50%)', width: 28, height: 60, cursor: 'ew-resize' } },
            ].map(({ key, style }) => (
              <span
                key={key}
                onMouseDown={(e) => handleCropDragStart(e, key)}
                onTouchStart={(e) => handleCropDragStart(e, key)}
                style={{
                  position: 'absolute',
                  ...style,
                  pointerEvents: 'auto',
                  touchAction: 'none',
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Tools */}
      <div style={{
        position: 'absolute',
        bottom: 120,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        gap: 14,
      }}>
        <button
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            color: '#fff',
            fontSize: 11,
            fontFamily: 'var(--mono)',
            letterSpacing: 0.06,
            padding: '8px 14px',
            background: isCropActive ? 'rgba(255,255,255,.20)' : 'rgba(255,255,255,.08)',
            border: isCropActive ? '0.5px solid rgba(255,255,255,.35)' : '0.5px solid rgba(255,255,255,.12)',
            borderRadius: 14,
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
          onClick={handleCropToggle}
        >
          <Icon.Crop />
          <span>CROP</span>
        </button>
        <button
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            color: '#fff',
            fontSize: 11,
            fontFamily: 'var(--mono)',
            letterSpacing: 0.06,
            padding: '8px 14px',
            background: 'rgba(255,255,255,.08)',
            border: '0.5px solid rgba(255,255,255,.12)',
            borderRadius: 14,
            cursor: 'pointer',
          }}
          onClick={handleRotate}
        >
          <Icon.Rotate />
          <span>ROTATE</span>
        </button>
      </div>

      {/* Analyze button */}
      <div style={{
        position: 'absolute',
        bottom: 36,
        left: 22,
        right: 22,
      }}>
        <button
          className="di-btn di-btn--primary"
          style={{
            width: '100%',
            background: '#fff',
            color: '#15120E',
          }}
          onClick={handleAnalyze}
        >
          <Icon.Sparkle size={16} /> Analyze this sign
        </button>
      </div>

      <HomeIndicator dark />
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
