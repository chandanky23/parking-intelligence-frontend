// About / Help Screen
// Designed to match the existing design system

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { StatusChrome, HomeIndicator, Wordmark, SignVisual } from '../components/Shared';

export const AboutScreen: React.FC = () => {
  const navigate = useNavigate();

  const handleBack = () => {
    navigate(-1);
  };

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

      {/* Scrollable content */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '24px 22px',
      }}>
        {/* Hero */}
        <div style={{ marginBottom: 32, textAlign: 'center' }}>
          <div style={{
            width: 80,
            height: 80,
            margin: '0 auto 20px',
            borderRadius: 20,
            background: 'var(--paper)',
            border: '0.5px solid var(--line)',
            display: 'grid',
            placeItems: 'center',
            boxShadow: 'var(--shadow-md)',
          }}>
            <Icon.Camera size={36} />
          </div>
          <h1 style={{
            margin: 0,
            fontSize: 32,
            fontWeight: 600,
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
            color: 'var(--ink)',
          }}>
            Driver Intelligence
          </h1>
          <p style={{
            margin: '8px 0 0',
            fontSize: 15,
            lineHeight: 1.4,
            color: 'var(--muted)',
          }}>
            Berlin Parking Scanner v0.1
          </p>
        </div>

        {/* How it works */}
        <Section title="HOW IT WORKS">
          <Card>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: 'var(--ink)' }}>
              Driver Intelligence uses AI-powered computer vision to instantly decode German parking signs — even when they are complex or confusing.
            </p>
          </Card>

          <div style={{
            display: 'grid',
            gap: 12,
            marginTop: 14,
          }}>
            <StepCard
              number={1}
              icon={<Icon.Camera size={18} />}
              title="Scan the sign"
              description="Take a clear photo of any parking sign in Berlin"
            />
            <StepCard
              number={2}
              icon={<Icon.Sparkle size={18} />}
              title="AI analysis"
              description="Our AI reads the text and interprets the parking rules"
            />
            <StepCard
              number={3}
              icon={<Icon.Check size={18} />}
              title="Get your verdict"
              description="Receive a clear answer: can you park here or not?"
            />
          </div>
        </Section>

        {/* Demo example */}
        <Section title="EXAMPLE">
          <div style={{
            background: 'var(--paper)',
            border: '0.5px solid var(--line)',
            borderRadius: 18,
            padding: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}>
            <div style={{
              width: 60,
              height: 75,
              borderRadius: 10,
              overflow: 'hidden',
              background: 'linear-gradient(180deg, #3a3833, #1a1815)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}>
              <SignVisual kind="restricted" w={48} h={60} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{
                fontSize: 13,
                fontFamily: 'var(--mono)',
                color: 'var(--muted)',
                marginBottom: 6,
                letterSpacing: 0.04,
              }}>
                DETECTED TEXT
              </div>
              <div style={{
                fontSize: 13.5,
                lineHeight: 1.4,
                color: 'var(--ink)',
              }}>
                "P · Mo–Fr 8–18 · Bewohner mit Parkausweis Nr. B"
              </div>
              <div style={{
                marginTop: 8,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 8px',
                borderRadius: 999,
                background: 'var(--warn-soft)',
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--warn)',
              }}>
                <Icon.Warning size={12} />
                Restricted
              </div>
            </div>
          </div>
        </Section>

        {/* Limitations */}
        <Section title="LIMITATIONS">
          <Card>
            <ul style={{
              margin: 0,
              paddingLeft: 20,
              fontSize: 15,
              lineHeight: 1.6,
              color: 'var(--ink)',
            }}>
              <li style={{ marginBottom: 8 }}>
                <b style={{ fontWeight: 600 }}>Always verify on site:</b> AI can make mistakes. Double-check the physical sign.
              </li>
              <li style={{ marginBottom: 8 }}>
                <b style={{ fontWeight: 600 }}>Photo quality matters:</b> Blurry or poorly lit photos reduce accuracy.
              </li>
              <li style={{ marginBottom: 8 }}>
                <b style={{ fontWeight: 600 }}>German text only:</b> Currently optimized for Berlin parking signs.
              </li>
              <li>
                <b style={{ fontWeight: 600 }}>No guarantee:</b> We are not responsible for parking tickets or fines.
              </li>
            </ul>
          </Card>
        </Section>

        {/* Technology */}
        <Section title="TECHNOLOGY">
          <Card>
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              fontSize: 14,
              color: 'var(--ink-2)',
            }}>
              <TechRow
                icon={<Icon.Sparkle size={16} />}
                label="AI Model"
                value="GPT-4 Vision + OCR"
              />
              <TechRow
                icon={<Icon.Camera size={16} />}
                label="Computer Vision"
                value="OpenAI Vision API"
              />
              <TechRow
                icon={<Icon.Pin size={16} />}
                label="Location"
                value="Berlin, Germany"
              />
              <TechRow
                icon={<Icon.Check size={16} />}
                label="Confidence"
                value="3-level scoring"
              />
            </div>
          </Card>
        </Section>

        {/* Privacy */}
        <Section title="PRIVACY & DATA">
          <Card>
            <ul style={{
              margin: 0,
              paddingLeft: 20,
              fontSize: 14,
              lineHeight: 1.5,
              color: 'var(--ink-2)',
            }}>
              <li style={{ marginBottom: 8 }}>
                Photos are processed via secure API and not stored permanently
              </li>
              <li style={{ marginBottom: 8 }}>
                Usage data (scan count) is stored locally on your device
              </li>
              <li style={{ marginBottom: 8 }}>
                No personal information or location tracking
              </li>
              <li>
                Open source — inspect the code on GitHub
              </li>
            </ul>
          </Card>
        </Section>

        {/* Support */}
        <Section title="SUPPORT & FEEDBACK">
          <Card>
            <p style={{
              margin: '0 0 14px',
              fontSize: 15,
              lineHeight: 1.5,
              color: 'var(--ink)',
            }}>
              Have questions or found a bug? We would love to hear from you.
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="di-btn di-btn--ghost"
                style={{ flex: 1 }}
                onClick={() => alert('GitHub repo coming soon')}
              >
                <Icon.Share size={16} /> GitHub
              </button>
              <button
                className="di-btn di-btn--ghost"
                style={{ flex: 1 }}
                onClick={() => alert('Email: hello@driver-intelligence.app')}
              >
                <Icon.Warning size={16} /> Report bug
              </button>
            </div>
          </Card>
        </Section>

        {/* Footer */}
        <div style={{
          marginTop: 32,
          padding: '24px 0',
          textAlign: 'center',
          fontSize: 12,
          color: 'var(--muted-2)',
          fontFamily: 'var(--mono)',
          letterSpacing: 0.04,
          borderTop: '0.5px solid var(--line)',
        }}>
          <div>MADE WITH AI · BERLIN 2026</div>
          <div style={{ marginTop: 6 }}>
            © DRIVER INTELLIGENCE
          </div>
        </div>
      </div>

      <HomeIndicator />
    </div>
  );
};

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

const Section: React.FC<SectionProps> = ({ title, children }) => (
  <div style={{ marginBottom: 28 }}>
    <div className="di-eyebrow" style={{ marginBottom: 12, paddingLeft: 4 }}>
      {title}
    </div>
    {children}
  </div>
);

interface CardProps {
  children: React.ReactNode;
}

const Card: React.FC<CardProps> = ({ children }) => (
  <div style={{
    background: 'var(--paper)',
    border: '0.5px solid var(--line)',
    borderRadius: 16,
    padding: '16px 18px',
  }}>
    {children}
  </div>
);

interface StepCardProps {
  number: number;
  icon: React.ReactNode;
  title: string;
  description: string;
}

const StepCard: React.FC<StepCardProps> = ({ number, icon, title, description }) => (
  <div style={{
    background: 'var(--paper)',
    border: '0.5px solid var(--line)',
    borderRadius: 14,
    padding: '12px 14px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  }}>
    <div style={{
      width: 32,
      height: 32,
      borderRadius: 10,
      background: 'var(--accent-soft)',
      color: 'var(--accent)',
      display: 'grid',
      placeItems: 'center',
      flexShrink: 0,
      fontWeight: 600,
      fontSize: 14,
    }}>
      {number}
    </div>
    <div style={{ flex: 1 }}>
      <div style={{
        fontSize: 14,
        fontWeight: 600,
        color: 'var(--ink)',
        marginBottom: 2,
      }}>
        {title}
      </div>
      <div style={{
        fontSize: 13,
        color: 'var(--muted)',
        lineHeight: 1.35,
      }}>
        {description}
      </div>
    </div>
    <div style={{ color: 'var(--accent)' }}>
      {icon}
    </div>
  </div>
);

interface TechRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

const TechRow: React.FC<TechRowProps> = ({ icon, label, value }) => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  }}>
    <div style={{ color: 'var(--muted)', display: 'flex' }}>
      {icon}
    </div>
    <div style={{ flex: 1, color: 'var(--muted)' }}>
      {label}
    </div>
    <div style={{
      fontFamily: 'var(--mono)',
      fontSize: 12,
      color: 'var(--ink)',
      letterSpacing: 0.02,
    }}>
      {value}
    </div>
  </div>
);
