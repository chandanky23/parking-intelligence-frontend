// Result Screen with 5 verdict variants
// Converted from screens/result.jsx design reference

import React, { useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import type { ScanResult } from '../services/api.service';
import { Icon } from '../components/Icon';
import { StatusChrome, HomeIndicator, Wordmark, SignVisual } from '../components/Shared';

type VerdictKind = 'ok' | 'warn' | 'bad' | 'resident' | 'unclear';

interface VerdictData {
  label: string;
  accent: string;
  soft: string;
  icon: React.ReactNode;
  headline: string;
  body: string;
  chips: [string, string][];
  sign: 'allowed' | 'restricted' | 'no' | 'resident';
  detectedText: string;
}

const VERDICTS: Record<VerdictKind, VerdictData> = {
  ok: {
    label: 'Parking allowed',
    accent: 'var(--ok)',
    soft: 'var(--ok-soft)',
    icon: <Icon.Check size={18} />,
    headline: 'You can park here now.',
    body: 'No restrictions currently apply. Always check for temporary signs nearby (move-in zones, road works).',
    chips: [['Now', 'Allowed'], ['Until', 'Sun 23:59'], ['Zone', '—']],
    sign: 'allowed',
    detectedText: '"P · Mo–Fr 9–19 · 2 Std mit Parkscheibe"',
  },
  warn: {
    label: 'Parking restricted',
    accent: 'var(--warn)',
    soft: 'var(--warn-soft)',
    icon: <Icon.Warning size={18} />,
    headline: 'Allowed evenings & weekends. Residents only on weekdays.',
    body: 'Mon–Fri 8AM–6PM only Zone B residents may park here. Outside those hours, parking is open to everyone.',
    chips: [['Evenings', 'Mon–Fri after 18:00'], ['Weekends', 'Sat & Sun all day'], ['Permit', 'Zone B (weekdays)']],
    sign: 'restricted',
    detectedText: '"P · Mo–Fr 8–18 · Bewohner mit Parkausweis Nr. B"',
  },
  bad: {
    label: 'No parking',
    accent: 'var(--bad)',
    soft: 'var(--bad-soft)',
    icon: <Icon.Block size={18} />,
    headline: 'Do not park here.',
    body: 'This is a no-parking zone at all times. Parking here may result in a €25–€110 fine or towing.',
    chips: [['Status', 'No parking'], ['Hours', 'Always'], ['Risk', 'Towing']],
    sign: 'no',
    detectedText: '"Absolutes Haltverbot · auch für Anwohner"',
  },
  resident: {
    label: 'Residents only',
    accent: 'var(--resident)',
    soft: 'var(--resident-soft)',
    icon: <Icon.Pin size={16} />,
    headline: 'Permit holders only — Zone B (Anwohner).',
    body: 'Only vehicles with a valid "Bewohner B" permit may park here. Visitors should park elsewhere or use a paid public lot.',
    chips: [['Permit', 'Anwohner B'], ['Hours', '24/7'], ['Alt.', 'Public lot 80m']],
    sign: 'resident',
    detectedText: '"P · Bewohner mit Parkausweis Nr. B · frei"',
  },
  unclear: {
    label: 'Unclear — verify on site',
    accent: 'var(--unclear)',
    soft: 'var(--unclear-soft)',
    icon: <Icon.Question size={18} />,
    headline: 'I could not fully read this sign.',
    body: 'The image is partially obscured. The sign appears to indicate restricted parking, but I cannot determine the exact hours. Please confirm against the physical sign.',
    chips: [['Read', 'Partial'], ['Confidence', 'Low'], ['Action', 'Verify locally']],
    sign: 'restricted',
    detectedText: '"P · Mo–Fr ?–18 · Bewohner ▒▒▒"',
  },
};

interface ConfBarsProps {
  level?: number;
}

const ConfBars: React.FC<ConfBarsProps> = ({ level = 2 }) => (
  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2.5, height: 16 }}>
    {[6, 10, 14].map((h, i) => (
      <span
        key={i}
        style={{
          width: 4,
          height: h,
          borderRadius: 1,
          background: i < level ? 'var(--ink)' : 'var(--line-strong)',
        }}
      />
    ))}
  </div>
);

interface FbBtnProps {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
}

const FbBtn: React.FC<FbBtnProps> = ({ icon, label, onClick }) => (
  <button
    onClick={onClick}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 10px',
      background: 'var(--cream)',
      border: '0.5px solid var(--line)',
      borderRadius: 99,
      fontSize: 12,
      color: 'var(--ink)',
      cursor: 'pointer',
      fontFamily: 'var(--mono)',
      letterSpacing: 0.04,
    }}
  >
    {icon} {label.toUpperCase()}
  </button>
);

export const ResultScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id: string }>();
  const [feedbackGiven, setFeedbackGiven] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  // Get API result and image from navigation state
  const apiResult = location.state?.result as ScanResult | undefined;
  const imageBlob = location.state?.imageBlob as Blob | undefined;

  // Convert imageBlob to URL for display
  React.useEffect(() => {
    if (imageBlob) {
      const url = URL.createObjectURL(imageBlob);
      setImageUrl(url);

      // Cleanup: revoke the object URL when component unmounts
      return () => {
        URL.revokeObjectURL(url);
      };
    }
  }, [imageBlob]);

  // Use API result if available, otherwise use mock data
  let kind: VerdictKind;
  let v: VerdictData;

  if (apiResult) {
    // Map API verdict to UI verdict
    const verdictMap: Record<string, VerdictKind> = {
      'parking_allowed': 'ok',
      'parking_restricted': 'warn',
      'no_parking': 'bad',
      'resident_only': 'resident',
      'unclear': 'unclear',
    };
    kind = verdictMap[apiResult.verdict] || 'unclear';
    v = VERDICTS[kind];

    // Override with API data
    v = {
      ...v,
      headline: apiResult.summary,
      body: apiResult.plainEnglishExplanation,
      detectedText: apiResult.detectedText || v.detectedText,
    };
  } else {
    // Fallback to mock data
    kind = (id?.split('-')[0] || 'warn') as VerdictKind;
    v = VERDICTS[kind] || VERDICTS.warn;
  }

  const handleBack = () => {
    navigate('/');
  };

  const handleShare = async () => {
    // Use Web Share API if available, fallback to console log
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Parking Scanner - ${v.label}`,
          text: `${v.headline}\n\n${v.body}`,
          url: window.location.href,
        });
        console.log('Shared successfully');
      } catch (err) {
        // User cancelled or error occurred
        if ((err as Error).name !== 'AbortError') {
          console.error('Share failed:', err);
        }
      }
    } else {
      // Fallback: copy to clipboard
      try {
        await navigator.clipboard.writeText(`${v.headline}\n\n${v.body}\n\n${window.location.href}`);
        alert('Result copied to clipboard!');
      } catch (err) {
        console.error('Copy failed:', err);
        alert('Sharing not supported on this device');
      }
    }
  };

  const handleScanAnother = () => {
    navigate('/scan');
  };

  const handleHowWeRead = () => {
    // TODO: Navigate to /about or show modal explaining OCR process
    alert('This feature will explain how we use AI to read parking signs:\n\n• Computer vision detects sign text\n• OCR extracts German parking regulations\n• AI interprets rules and current time\n• Confidence scoring based on image quality');
  };

  const handleFeedback = (type: 'yes' | 'no' | 'wrong') => {
    setFeedbackGiven(type);
    console.log(`Feedback: ${type}`, { verdict: kind, resultId: id });

    // In production, send to analytics/backend
    // For now, show confirmation
    const messages = {
      yes: 'Thanks for the feedback!',
      no: 'Thanks for letting us know. We will keep improving.',
      wrong: 'Thanks for reporting. This helps us improve accuracy.',
    };

    setTimeout(() => {
      alert(messages[type]);
    }, 100);
  };

  const topBtn: React.CSSProperties = {
    width: 40,
    height: 40,
    borderRadius: 999,
    background: 'var(--cream)',
    border: '0.5px solid var(--line)',
    color: 'var(--ink)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  };

  return (
    <div className="di-screen" style={{ display: 'flex', flexDirection: 'column', background: 'var(--paper)' }}>
      <StatusChrome />

      {/* Top bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 18px 8px',
      }}>
        <button style={topBtn} onClick={handleBack}>
          <Icon.Back size={20} />
        </button>
        <Wordmark small city={false} />
        <button style={topBtn} onClick={handleShare}>
          <Icon.Share size={18} />
        </button>
      </div>

      {/* Verdict hero */}
      <div style={{
        margin: '6px 16px 0',
        background: v.soft,
        borderRadius: 22,
        padding: '20px 20px 22px',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Faint scanlines */}
        <div style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.5,
          background: 'repeating-linear-gradient(135deg, rgba(21,18,14,.025) 0 6px, transparent 6px 14px)',
        }} />

        <div style={{ position: 'relative', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            background: '#fff',
            border: `0.5px solid ${v.accent}`,
            color: v.accent,
            display: 'grid',
            placeItems: 'center',
            boxShadow: '0 4px 12px rgba(0,0,0,.05)',
          }}>
            {v.icon}
          </div>
          <div style={{ flex: 1 }}>
            <div className="di-eyebrow" style={{ color: v.accent, opacity: 0.9, marginBottom: 4 }}>
              VERDICT
            </div>
            <div style={{
              fontSize: 24,
              fontWeight: 600,
              letterSpacing: '-0.018em',
              lineHeight: 1.1,
              color: v.accent,
            }}>
              {v.label}
            </div>
            <div style={{
              marginTop: 8,
              fontSize: 15.5,
              lineHeight: 1.4,
              color: 'var(--ink)',
            }}>
              {v.headline}
            </div>
          </div>
        </div>

        {/* Meta chips */}
        <div style={{
          position: 'relative',
          marginTop: 16,
          display: 'flex',
          gap: 6,
          flexWrap: 'wrap',
        }}>
          {v.chips.map(([k, val], i) => (
            <span key={i} style={{
              display: 'inline-flex',
              alignItems: 'baseline',
              gap: 6,
              padding: '7px 11px',
              borderRadius: 999,
              background: '#fff',
              border: '0.5px solid rgba(21,18,14,.08)',
              fontSize: 12,
              fontFamily: 'var(--mono)',
              letterSpacing: 0.02,
            }}>
              <span style={{
                color: 'var(--muted)',
                textTransform: 'uppercase',
                letterSpacing: 0.08,
                fontSize: 10,
              }}>
                {k}
              </span>
              <span style={{ color: 'var(--ink)', fontWeight: 600 }}>{val}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Scrollable detail */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '14px 16px 0',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}>
        {/* Analyzed image + detected text */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '72px 1fr',
          gap: 12,
          padding: 12,
          borderRadius: 16,
          border: '0.5px solid var(--line)',
          background: 'var(--cream)',
        }}>
          <div style={{
            width: 72,
            height: 90,
            borderRadius: 10,
            overflow: 'hidden',
            background: 'linear-gradient(180deg, #3a3833, #1a1815)',
            display: 'grid',
            placeItems: 'center',
          }}>
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Scanned parking sign"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover'
                }}
              />
            ) : (
              <SignVisual
                kind={v.sign === 'allowed' ? 'restricted' : v.sign}
                w={56}
                h={70}
              />
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div className="di-eyebrow" style={{ fontSize: 10 }}>DETECTED ON SIGN</div>
              <div style={{
                marginTop: 6,
                fontFamily: 'var(--mono)',
                fontSize: 12.5,
                lineHeight: 1.35,
                color: 'var(--ink-2)',
              }}>
                {v.detectedText}
              </div>
            </div>
            <button style={{
              alignSelf: 'flex-start',
              marginTop: 6,
              padding: 0,
              background: 'none',
              border: 0,
              color: 'var(--muted)',
              fontSize: 12,
              fontFamily: 'var(--mono)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: 'pointer',
              letterSpacing: 0.04,
            }}>
              VIEW RAW READ <Icon.Chevron size={12} />
            </button>
          </div>
        </div>

        {/* Explanation */}
        <div style={{
          padding: 16,
          borderRadius: 16,
          border: '0.5px solid var(--line)',
          background: 'var(--paper)',
        }}>
          <div className="di-eyebrow" style={{ marginBottom: 8 }}>WHAT IT MEANS</div>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: 'var(--ink)' }}>
            {v.body}
          </p>
          {kind === 'warn' && (
            <div style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'var(--warn-soft)',
              display: 'flex',
              gap: 10,
              alignItems: 'center',
              fontSize: 13,
              color: 'var(--ink-2)',
            }}>
              <Icon.Clock size={16} />
              <span>
                <b style={{ fontWeight: 600 }}>It's 14:32 on a Wednesday.</b> Don't park here without a Zone B permit right now.
              </span>
            </div>
          )}
        </div>

        {/* Confidence + advice */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 14px',
          borderRadius: 14,
          background: 'var(--cream)',
          border: '0.5px solid var(--line)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ConfBars level={kind === 'unclear' ? 1 : kind === 'bad' ? 3 : 2} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                {kind === 'unclear' ? 'Low confidence' : kind === 'bad' ? 'High confidence' : 'Medium confidence'}
              </div>
              <div style={{
                fontSize: 11.5,
                color: 'var(--muted)',
                fontFamily: 'var(--mono)',
                letterSpacing: 0.02,
              }}>
                Always verify on the physical sign.
              </div>
            </div>
          </div>
          <button
            onClick={handleHowWeRead}
            style={{
              padding: '6px 10px',
              background: 'transparent',
              border: '0.5px solid var(--line-strong)',
              borderRadius: 99,
              fontSize: 11,
              fontFamily: 'var(--mono)',
              color: 'var(--ink)',
              cursor: 'pointer',
              letterSpacing: 0.05,
            }}
          >
            HOW WE READ
          </button>
        </div>
      </div>

      {/* Footer actions */}
      <div style={{ padding: '14px 16px 14px' }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <button
            className="di-btn di-btn--primary"
            style={{ flex: 1, height: 52 }}
            onClick={handleScanAnother}
          >
            <Icon.Camera size={18} /> Scan another
          </button>
          <button
            style={{
              width: 52,
              height: 52,
              borderRadius: 999,
              background: 'var(--cream)',
              border: '0.5px solid var(--line-strong)',
              color: 'var(--ink)',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
            onClick={handleShare}
          >
            <Icon.Share size={18} />
          </button>
        </div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 4px',
          fontSize: 12,
          color: 'var(--muted)',
        }}>
          <span style={{ fontFamily: 'var(--mono)', letterSpacing: 0.04 }}>
            {feedbackGiven ? 'THANK YOU!' : 'HELPFUL?'}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <FbBtn
              icon={<Icon.Thumb size={14} />}
              label="Yes"
              onClick={() => handleFeedback('yes')}
            />
            <FbBtn
              icon={<span style={{ transform: 'rotate(180deg)', display: 'inline-block' }}><Icon.Thumb size={14} /></span>}
              label="No"
              onClick={() => handleFeedback('no')}
            />
            <FbBtn
              icon={<Icon.Warning size={14} />}
              label="Wrong"
              onClick={() => handleFeedback('wrong')}
            />
          </div>
        </div>
      </div>

      <HomeIndicator />
    </div>
  );
};
