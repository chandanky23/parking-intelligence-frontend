# Driver Intelligence - Parking Scanner PWA: Complete Project Memory

> **Purpose**: This document serves as comprehensive project memory for Claude AI sessions. It captures the complete state of the Driver Intelligence PWA after Phase 1 MVP completion, including implementation details, design specifications, architecture decisions, and roadmap for future phases.

> **Last Updated**: 2026-05-21 (Phase 1 Complete)

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Technology Stack](#technology-stack)
3. [Project Architecture](#project-architecture)
4. [Design System](#design-system)
5. [Screen Components (9/9)](#screen-components)
6. [Shared Components & Utilities](#shared-components--utilities)
7. [Configuration & Constants](#configuration--constants)
8. [PWA Configuration](#pwa-configuration)
9. [State Management & Data Flow](#state-management--data-flow)
10. [Design Handoff Specifications](#design-handoff-specifications)
11. [Product Requirements (PRD)](#product-requirements-prd)
12. [Phase 2 Roadmap](#phase-2-roadmap)
13. [Known Limitations & Technical Debt](#known-limitations--technical-debt)
14. [Development Workflow](#development-workflow)

---

## Project Overview

### Product Vision

Driver Intelligence is a mobile-first Progressive Web App that helps drivers in Berlin instantly understand confusing German parking signs using AI. Users photograph a parking sign, and AI returns a plain-language verdict in 3-5 seconds.

**Phase 1 Objective**: Validate that users want to scan parking signs and receive simplified parking guidance. No login, free usage with daily limits.

**Target Users**:
- Berlin expats
- Tourists renting cars
- MILES/Bolt/Share Now car-sharing users
- Occasional drivers
- New residents
- People who struggle with German parking signs

### Current Status: Phase 1 MVP ✅ COMPLETE

**Completed Features**:
- ✅ 9/9 screens fully implemented and functional
- ✅ 22 inline SVG icons system
- ✅ Complete design token system
- ✅ PWA manifest and service worker
- ✅ Camera capture with getUserMedia
- ✅ Image cropping and rotation
- ✅ Loading/progress simulation
- ✅ 5 verdict result variants
- ✅ 4 error screen variants
- ✅ Settings with localStorage persistence
- ✅ About/Help screen
- ✅ Flash/torch toggle functionality
- ✅ Centralized configuration system
- ✅ Daily scan limit tracking (20/day)

**Not Yet Implemented (Phase 2)**:
- ❌ AI backend integration (Gemini Vision API)
- ❌ Real OCR and parking sign interpretation
- ❌ EN/DE i18n (UI exists but no translations)
- ❌ Analytics integration
- ❌ Performance optimization
- ❌ User accounts/authentication

---

## Technology Stack

### Core Dependencies

```json
{
  "react": "^19.2.6",
  "react-dom": "^19.2.6",
  "react-router-dom": "^7.15.1",
  "vite": "^8.0.12",
  "vite-plugin-pwa": "^1.3.0",
  "workbox-window": "^7.4.1"
}
```

### Dev Dependencies

```json
{
  "typescript": "~6.0.2",
  "@vitejs/plugin-react": "^6.0.1",
  "@types/react": "^19.2.14",
  "@types/react-dom": "^19.2.3",
  "@types/node": "^24.12.3",
  "eslint": "^10.3.0",
  "eslint-plugin-react-hooks": "^7.1.1",
  "eslint-plugin-react-refresh": "^0.5.2",
  "typescript-eslint": "^8.59.2",
  "globals": "^17.6.0"
}
```

### Build Configuration

- **Vite**: Fast HMR, optimized production builds
- **TypeScript**: ES2023 target, strict mode, JSX: react-jsx
- **ESLint**: Flat config with React and TypeScript rules
- **PWA Plugin**: Manifest generation, service worker, offline support

---

## Project Architecture

### File Structure

```
/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/
├── src/
│   ├── components/
│   │   ├── Icon.tsx              # 22 inline SVG icons
│   │   └── Shared.tsx            # StatusChrome, HomeIndicator, Wordmark, LangToggle, SignVisual
│   ├── screens/                  # All 9 screen components
│   │   ├── Home.tsx              # Landing with CTAs
│   │   ├── Camera.tsx            # Camera capture with getUserMedia
│   │   ├── Confirm.tsx           # Photo crop/rotate with draggable handles
│   │   ├── Loading.tsx           # Animated scanning progress
│   │   ├── Result.tsx            # 5 verdict variants with feedback
│   │   ├── Error.tsx             # 4 error states
│   │   ├── Settings.tsx          # Settings with localStorage
│   │   └── About.tsx             # Help & information
│   ├── config/
│   │   └── constants.ts          # Centralized app configuration
│   ├── tokens.css                # Design tokens (colors, spacing, fonts)
│   ├── App.tsx                   # Router configuration
│   └── main.tsx                  # React app entry point
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── vite.config.ts
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── eslint.config.js
├── package.json
├── index.html
├── README.md
└── claude.md                     # This file
```

### Routing Structure

```typescript
// App.tsx routes
/ → HomeScreen
/scan → CameraScreen
/scan/confirm → ConfirmScreen (with imageBlob state)
/scan/analyzing → LoadingScreen (with crop/rotation data)
/scan/result/:id → ResultScreen (verdict ID: ok-1, warn-2, etc.)
/error/:kind → ErrorScreen (unclear|blurry|offline|limit)
/settings → SettingsScreen
/about → AboutScreen
```

### Key Architectural Patterns

1. **Component-Based Architecture**: Each screen is a self-contained functional component
2. **Type-Safe Configuration**: Centralized constants with TypeScript `as const`
3. **Design Token System**: CSS custom properties for consistent theming
4. **Progressive Enhancement**: Feature detection for camera, flash, Web Share API
5. **State via Navigation**: Image data passed through React Router location.state
6. **localStorage Persistence**: Settings and daily scan tracking
7. **Inline SVG Icons**: No external icon dependencies, `currentColor` for theming

---

## Design System

### Design Tokens (tokens.css)

All design values are defined as CSS custom properties. **This file was copied verbatim from the design handoff and is production-quality.**

#### Color Palette

```css
/* Surface Colors */
--paper: #FFFFFF;                    /* Main card background */
--cream: #F2EFE8;                    /* Page background */
--cream-2: #EAE6DA;                  /* Subtle alt surface */
--line: #E1DCCC;                     /* Hairline borders */
--line-strong: #C9C2AE;              /* Visible borders */

/* Text/Ink Colors */
--ink: #15120E;                      /* Primary text */
--ink-2: #2A2620;                    /* Secondary text */
--muted: #6E6A60;                    /* Subtitle/metadata */
--muted-2: #9A9486;                  /* Tertiary metadata */

/* Brand & Accent */
--accent: #1F4DFF;                   /* Electric signal blue */
--accent-ink: #0B2BB3;               /* Darker accent */
--accent-soft: #E6ECFF;              /* Light accent background */

/* Verdict Semantics */
--ok: #0F8C4A;                       /* Green - parking allowed */
--ok-soft: #DFF1E6;
--warn: #B86E08;                     /* Orange - restricted */
--warn-soft: #FBEBCF;
--bad: #C8281C;                      /* Red - no parking */
--bad-soft: #FADBD6;
--resident: #1F4DFF;                 /* Blue - residents only */
--resident-soft: #E6ECFF;
--unclear: #5F5C54;                  /* Gray - unclear verdict */
--unclear-soft: #E7E3D6;
```

#### Typography

**Font Families**:
- **Display/Body**: `"Geist", -apple-system, "Inter Tight", system-ui, sans-serif`
- **Mono**: `"Geist Mono", "JetBrains Mono", ui-monospace, monospace`

**Loaded from Google Fonts**:
```html
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap" rel="stylesheet">
```

**Scale**:
| Role | Size/Line-Height | Weight | Letter-Spacing |
|------|------------------|--------|----------------|
| Display (H1) | 38px / 1.02 | 600 | -0.022em |
| Title (H2) | 24-30px / 1.1 | 600 | -0.018em |
| Headline | 15.5px / 1.4 | 400 | -0.01em |
| Body | 15-17px / 1.45 | 400 | -0.01em |
| Detail | 13px / 1.4 | 400 | -0.01em |
| Mono Label | 12-13px / 1.4 | 500 | +0.04em |
| Mono Eyebrow | 11px UPPERCASE | 500 | +0.14em |

#### Spacing Scale

```css
4px (xs), 8px, 12px (sm), 16px (md), 22px (lg), 32px (xl)
```

**Standard padding**: 16-22px for page sides

#### Border Radii

```css
--r-xs: 8px;
--r-sm: 12px;
--r-md: 18px;
--r-lg: 24px;
--r-xl: 32px;
999px: pill/fully rounded
```

#### Shadows

```css
--shadow-sm: 0 1px 2px rgba(21,18,14,.06), 0 0 0 0.5px rgba(21,18,14,.06);
--shadow-md: 0 6px 18px rgba(21,18,14,.08), 0 0 0 0.5px rgba(21,18,14,.06);
--shadow-lg: 0 20px 50px rgba(21,18,14,.14), 0 0 0 0.5px rgba(21,18,14,.06);
```

#### Shared CSS Classes

```css
.di-screen              /* Base screen container (100vw/100vh, relative) */
.di-screen--cream       /* Cream background variant */
.di-wordmark            /* Logo & brand identity */
.di-btn                 /* Button base styles */
.di-btn--primary        /* Primary button (56px, dark bg) */
.di-btn--ghost          /* Secondary ghost button (52px, bordered) */
.di-card                /* Card component */
.di-pill                /* Inline badge/pill */
.di-eyebrow             /* Label/caption (11px, mono, uppercase) */
```

---

## Screen Components

### 1. Home Screen (src/screens/Home.tsx)

**Route**: `/`

**Purpose**: Landing page that communicates value and drives users to scan.

**Key Features**:
- Status bar mockup (StatusChrome component)
- Header row: Wordmark + About/Settings icon buttons + Language toggle (EN/DE)
- Hero section:
  - Eyebrow: "Parking Scanner · v0.1"
  - H1 (38px): "Understand any Berlin parking sign instantly."
  - Subhead describing AI scanning
  - Visual example: Rotated parking sign + result preview card
- Two CTAs:
  - Primary: "Scan parking sign" (navigates to /scan)
  - Secondary: "Upload from photos" (opens file picker)
- Trust strip: "AI-ASSISTED · ALWAYS VERIFY ON SITE" + scan counter from APP_CONFIG
- Home indicator (HomeIndicator component)
- Hidden file input for photo uploads

**State Management**:
- No local state (stateless component)
- Uses fileInputRef for programmatic file picker trigger
- Navigates to /scan/confirm with imageBlob in state

**Navigation Targets**:
- `/scan` - Camera screen
- `/scan/confirm` - Confirm screen (with image from file picker)
- `/settings` - Settings screen
- `/about` - About screen

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/screens/Home.tsx`

---

### 2. Camera Screen (src/screens/Camera.tsx)

**Route**: `/scan`

**Purpose**: Real-time camera viewfinder for capturing parking signs.

**Key Features**:
- Dark theme (#0A0A0A) with radial gradient backdrop and texture overlay
- Live video stream from `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })`
- Top controls:
  - Close button (stops camera, navigates to /)
  - "CAPTURE SIGN" status label with red dot
  - Flash/torch toggle button with on/off state
- Reticle overlay (260×260px) with corner brackets for framing
- Tips chip: "Tip: include time restrictions & arrows. Avoid plates & people."
- Bottom controls:
  - Gallery button (opens file picker)
  - Shutter button (78×78px white circle)
  - TIPS button (shows helpful tips alert)
- Photo capture via canvas.toBlob() at JPEG 0.95 quality
- Fallback to file input if camera access denied

**State Management**:
```typescript
const [stream, setStream] = useState<MediaStream | null>(null);
const [hasError, setHasError] = useState(false);
const [flashEnabled, setFlashEnabled] = useState(false);
```

**useEffect Lifecycle**:
- **Mount**: Request camera access, set video stream
- **Unmount**: Stop all camera tracks (cleanup)

**Camera Capture Logic**:
```typescript
const handleShutter = () => {
  const canvas = document.createElement('canvas');
  canvas.width = videoRef.current.videoWidth;
  canvas.height = videoRef.current.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(videoRef.current, 0, 0);
  canvas.toBlob((blob) => {
    navigate('/scan/confirm', { state: { imageBlob: blob } });
  }, 'image/jpeg', 0.95);
};
```

**Flash Toggle**:
```typescript
const handleFlashToggle = async () => {
  const track = stream.getVideoTracks()[0];
  const capabilities = track.getCapabilities();

  if ('torch' in capabilities) {
    await track.applyConstraints({
      advanced: [{ torch: !flashEnabled } as any]
    });
    setFlashEnabled(!flashEnabled);
  } else {
    alert('Flash/torch is not supported on this device');
  }
};
```

**Tips Alert Content**:
```
📸 Tips for Best Results:

✓ Center the sign in frame
✓ Include time restrictions (Mo–Fr, 8–18h, etc.)
✓ Capture arrows and additional signs
✓ Ensure good lighting and focus
✓ Hold phone steady

✗ Avoid license plates
✗ Avoid faces and people
✗ Avoid reflections and glare

Tip: You can retake or crop the photo after capture!
```

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/screens/Camera.tsx`

---

### 3. Confirm Photo Screen (src/screens/Confirm.tsx)

**Route**: `/scan/confirm`

**Purpose**: Allow users to review, crop, and rotate captured image before analysis.

**Key Features**:
- Dark theme with texture overlay
- Image preview with transformation support:
  - **Rotation**: 90° increments with smooth CSS transitions
  - **Pinch-to-zoom**: 0.5x to 3x scale (touch events)
  - **Pan/drag**: Single finger drag when zoomed
- Draggable crop overlay:
  - Corner handles (8 drag points)
  - Grid lines (rule of thirds)
  - Shadow overlay showing crop area
  - Min size: 80×80px
- Tool buttons:
  - CROP toggle (enables/disables crop mode)
  - ROTATE button (90° clockwise rotation)
- Primary CTA: "Analyze this sign" (navigates to /scan/analyzing)

**State Management**:
```typescript
const [image, setImage] = useState<string | null>(null);
const [rotation, setRotation] = useState(0);
const [scale, setScale] = useState(1);
const [position, setPosition] = useState({ x: 0, y: 0 });
const [cropMode, setCropMode] = useState(false);
const [cropBounds, setCropBounds] = useState({ x: 36, y: 30, width: 318, height: 340 });
const [dragHandle, setDragHandle] = useState<string | null>(null);
```

**Image Transformation Data Flow**:
```typescript
// Received from navigation state
location.state.imageBlob → convert to base64

// Passed to Loading screen
navigate('/scan/analyzing', {
  state: {
    imageBlob: location.state.imageBlob,
    cropBounds,
    rotation
  }
});
```

**Crop Handle Logic**: 8 draggable handles (TL, T, TR, R, BR, B, BL, L) with constraints to maintain minimum size and stay within image bounds.

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/screens/Confirm.tsx`

---

### 4. Loading Screen (src/screens/Loading.tsx)

**Route**: `/scan/analyzing`

**Purpose**: Show AI analysis progress with animated feedback.

**Key Features**:
- Cream background
- Header: Wordmark + Close button (cancels scan)
- Centered column with:
  - Image thumbnail (132×168px) with animated scanning line
  - Spinner ring (38×38px, rotating)
  - Active status text: "Checking restrictions…"
  - Sequential step progression (3 steps):
    1. "READING SIGN" (done after 1s)
    2. "CHECKING ZONE B RULES" (done after 2.5s)
    3. "PREPARING EXPLANATION" (done after 4s)
  - "USUALLY 3–5 SECONDS" micro-copy
- Auto-navigates to Result screen after 5 seconds

**Scanning Line Animation**:
```typescript
// Gradient effect
background: linear-gradient(
  180deg,
  transparent 0%,
  rgba(31, 77, 255, 0.1) 20%,
  var(--accent) 45%,
  rgba(31, 77, 255, 0.1) 80%,
  transparent 100%
);
// Animated from top to bottom
animation: scan-sweep 1.4s ease-in-out infinite;
```

**Step Progression Logic**:
```typescript
const [activeStep, setActiveStep] = useState(0);

useEffect(() => {
  const timers = [
    setTimeout(() => setActiveStep(1), 1000),   // Step 1 done
    setTimeout(() => setActiveStep(2), 2500),   // Step 2 done
    setTimeout(() => setActiveStep(3), 4000),   // Step 3 done
    setTimeout(() => {
      // Auto-navigate to random result
      const verdicts = ['ok', 'warn', 'bad', 'resident', 'unclear'];
      const randomVerdict = verdicts[Math.floor(Math.random() * verdicts.length)];
      navigate(`/scan/result/${randomVerdict}-${Date.now()}`);
    }, 5000)
  ];

  return () => timers.forEach(clearTimeout);
}, []);
```

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/screens/Loading.tsx`

---

### 5. Result Screen (src/screens/Result.tsx)

**Route**: `/scan/result/:id`

**Purpose**: Display parking verdict with full explanation and confidence level.

**5 Verdict Variants**:

| Verdict | Color | Icon | Label | Headline |
|---------|-------|------|-------|----------|
| **OK** | Green #0F8C4A | Check | "Parking allowed" | "You can park here now." |
| **WARN** | Orange #B86E08 | Warning | "Parking restricted" | "Allowed evenings & weekends. Residents only on weekdays." |
| **BAD** | Red #C8281C | Block | "No parking" | "Do not park here." |
| **RESIDENT** | Blue #1F4DFF | Pin | "Residents only" | "Permit holders only — Zone B (Anwohner)." |
| **UNCLEAR** | Gray #5F5C54 | Question | "Unclear — verify on site" | "I couldn't fully read this sign." |

**Key Features**:
- Status bar + top row (Back · Wordmark · Share)
- **Verdict hero card** (colored background):
  - Icon tile with verdict color
  - Eyebrow: "VERDICT"
  - Large verdict label (24px)
  - Headline sentence
  - Meta chips: Now status, Valid until, Zone info
- **Analyzed image section**:
  - Thumbnail (72×90px)
  - "DETECTED ON SIGN" eyebrow
  - Detected German text (mono)
  - "VIEW RAW READ →" button (stub)
- **Explanation card**:
  - "WHAT IT MEANS" eyebrow
  - Full body explanation (2-3 sentences)
  - Contextual time alert (for WARN verdict)
- **Confidence row**:
  - 1-3 filled bars showing confidence level
  - "High/Medium/Low confidence" label
  - "Always verify on site" disclaimer
  - "HOW WE READ" button (shows alert explanation)
- **Footer actions**:
  - "Scan another" button + Share icon button
  - Feedback prompt: "HELPFUL?" with Yes/No/Wrong buttons

**State Management**:
```typescript
const [feedbackGiven, setFeedbackGiven] = useState<string | null>(null);
```

**Share Functionality**:
```typescript
const handleShare = async () => {
  if (navigator.share) {
    await navigator.share({
      title: `Parking Scanner - ${v.label}`,
      text: `${v.headline}\n\n${v.body}`,
      url: window.location.href,
    });
  } else {
    // Fallback: copy to clipboard
    await navigator.clipboard.writeText(`${v.headline}\n\n${v.body}\n\n${window.location.href}`);
    alert('Result copied to clipboard!');
  }
};
```

**Feedback Tracking**:
```typescript
const handleFeedback = (type: 'yes' | 'no' | 'wrong') => {
  setFeedbackGiven(type);
  console.log(`Feedback: ${type}`, { verdict: kind, resultId: id });

  const messages = {
    yes: 'Thanks for the feedback!',
    no: 'Thanks for letting us know. We will keep improving.',
    wrong: 'Thanks for reporting. This helps us improve accuracy.',
  };

  setTimeout(() => alert(messages[type]), 100);
};
```

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/screens/Result.tsx`

---

### 6. Error Screen (src/screens/Error.tsx)

**Route**: `/error/:kind`

**Purpose**: Handle failure states with recovery guidance.

**4 Error Variants**:

| Kind | Icon Color | Headline | Description |
|------|-----------|----------|-------------|
| **unclear** | Gray | "Could not find a parking sign" | "The image does not appear to contain a parking sign..." |
| **blurry** | Orange | "Image is too blurry" | "The photo quality is too low to read the sign text clearly..." |
| **offline** | Red | "You're offline" | "We need an internet connection to analyze parking signs..." |
| **limit** | Blue | "Daily limit reached" | "You have used all 20 free scans for today. Your limit resets at midnight..." |

**Key Features**:
- Cream background
- Header: Back button + "Error" or variant title
- Centered error layout:
  - Large icon in colored square (88×88px)
  - Error headline (26px)
  - Description paragraph (15.5px)
  - Additional context (status indicator for offline, reset info for limit)
- Primary action button:
  - "Retry" (unclear, blurry, offline)
  - "View Pro features" (limit)
- Secondary "Go home" button

**Daily Limit Message**:
```typescript
body: `You have used all ${APP_CONFIG.DAILY_SCAN_LIMIT} free scans for today. Your limit resets at midnight. Upgrade to Pro for unlimited scans and additional features.`
```

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/screens/Error.tsx`

---

### 7. Settings Screen (src/screens/Settings.tsx)

**Route**: `/settings`

**Purpose**: Manage app preferences and view usage stats.

**Key Features**:

1. **Daily Scans Card**:
   - Usage progress bar (blue or red based on remaining)
   - Shows: "X OF 20 REMAINING"
   - "RESET COUNT (DEBUG)" button for testing
   - Resets daily at midnight description

2. **Language Section**:
   - Radio-style selection (English / Deutsch)
   - Visual check mark for active language
   - Currently only UI (no actual i18n implementation)

3. **Preferences Section**:
   - Notifications toggle (switch component)
   - Subtitle: "Get notified when new features launch"

4. **About & Support Section**:
   - "How it works" link (navigates to /about)
   - "Privacy & Terms" link
   - "Share feedback" link
   - All with chevron indicators

5. **Danger Zone**:
   - "Clear all data" button (confirms before action)
   - Red styling/border

6. **App Info Footer**:
   - Version display: "v0.1"
   - "Made with AI · Always verify on site"

**Settings Interface**:
```typescript
interface SettingsState {
  language: 'en' | 'de';
  scansToday: number;
  scanLimit: number;
  lastResetDate: string;
  notificationsEnabled: boolean;
}
```

**localStorage Persistence**:
```typescript
// Load from localStorage
useEffect(() => {
  const savedSettings = localStorage.getItem('di-settings');
  if (savedSettings) {
    const parsed = JSON.parse(savedSettings) as SettingsState;

    // Auto-reset daily scan count at midnight
    const today = new Date().toDateString();
    if (parsed.lastResetDate !== today) {
      parsed.scansToday = 0;
      parsed.lastResetDate = today;
    }

    setSettings(parsed);
  }
}, []);

// Auto-save on change
useEffect(() => {
  localStorage.setItem('di-settings', JSON.stringify(settings));
}, [settings]);
```

**Reset Debug Function**:
```typescript
const handleResetScans = () => {
  if (confirm('Reset scan count? (Debug only)')) {
    setSettings(prev => ({
      ...prev,
      scansToday: 0,
      lastResetDate: new Date().toDateString()
    }));
  }
};
```

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/screens/Settings.tsx`

---

### 8. About Screen (src/screens/About.tsx)

**Route**: `/about`

**Purpose**: Provide app information, help documentation, and support links.

**Key Sections**:

1. **Hero**:
   - Camera icon + "Driver Intelligence" title + "v0.1"
   - One-line description

2. **How It Works** (3-step visual):
   - Step 1: "Snap a photo" (Camera icon)
   - Step 2: "AI reads the sign" (Sparkle icon)
   - Step 3: "Get instant verdict" (Check icon)

3. **Example**:
   - Parking sign visual (SignVisual component)
   - Detected text sample (German)
   - Verdict badge preview

4. **Limitations**:
   - "IMPORTANT REMINDERS" eyebrow
   - Bulleted list:
     - "Always verify on physical sign before parking"
     - "Photo quality affects accuracy"
     - "German parking signs only (Phase 1)"
     - "AI interpretation is not legally binding"

5. **Technology**:
   - "AI Model: Gemini Flash (Google)"
   - "Computer Vision: OCR + GPT-4 Vision"
   - "Location: Berlin only (Phase 1)"
   - "Confidence: Based on image quality & text clarity"

6. **Privacy & Data**:
   - "Images are not permanently stored"
   - "Settings saved locally only"
   - "No tracking or third-party analytics"

7. **Support & Feedback**:
   - "Need help?" link
   - "Report a bug" link
   - GitHub repository link

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/screens/About.tsx`

---

## Shared Components & Utilities

### Icon Component (src/components/Icon.tsx)

**Purpose**: Centralized icon system using inline SVG with `currentColor` for theming.

**22 Icons Available**:
- **Navigation**: Back, Close, Home, Chevron
- **Actions**: Camera, Upload, Gallery, Refresh, Rotate, Crop
- **Status**: Check, Warning, Block, Clock, Sparkle, Pin, Thumb
- **Communication**: Globe, Share, Question, Settings, Flash

**Usage Example**:
```typescript
import { Icon } from '../components/Icon';

<Icon.Camera size={22} />
<Icon.Check size={16} style={{ color: 'var(--ok)' }} />
```

**Pattern**: All icons use 24×24 viewBox, `currentColor` stroke, and accept `size` and `style` props.

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/components/Icon.tsx`

---

### Shared UI Components (src/components/Shared.tsx)

#### 1. StatusChrome
**Purpose**: Phone status bar mockup showing time + signal/battery icons.

**Props**:
```typescript
interface StatusChromeProps {
  time?: string;    // Default: "9:41"
  dark?: boolean;   // Dark theme variant
}
```

**Usage**: `<StatusChrome dark />` on dark screens (Camera, Confirm)

---

#### 2. HomeIndicator
**Purpose**: iPhone home indicator bar (bottom safe area).

**Props**:
```typescript
interface HomeIndicatorProps {
  dark?: boolean;   // Color variant
}
```

**Styling**: 134×5px rounded bar, absolutely positioned at bottom.

---

#### 3. Wordmark
**Purpose**: App logo and brand identity.

**Props**:
```typescript
interface WordmarkProps {
  small?: boolean;  // Smaller variant
  city?: boolean;   // Show "BERLIN" badge
}
```

**Layout**: Mono "◆" mark + "Driver Intelligence" text + optional "BERLIN" pill

---

#### 4. LangToggle
**Purpose**: Language selector (EN/DE).

**Props**:
```typescript
interface LangToggleProps {
  value: 'EN' | 'DE';
  dark?: boolean;
  onChange?: (lang: 'EN' | 'DE') => void;
}
```

**Styling**: Rounded pill with Globe icon, active state highlighting

**Note**: Currently UI only, no i18n implementation yet

---

#### 5. SignVisual
**Purpose**: Parking sign mockup for visual examples.

**Props**:
```typescript
interface SignVisualProps {
  kind: 'restricted' | 'no' | 'resident';
  w: number;        // Width
  h: number;        // Height
}
```

**3 Variants**:
- **restricted**: Standard blue P on white (most common)
- **no**: Red circle with diagonal line (no parking)
- **resident**: Blue background with white P + "Bewohner" text

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/components/Shared.tsx`

---

## Configuration & Constants

### src/config/constants.ts

**Purpose**: Single source of truth for all app-wide configuration values. Type-safe with `as const`.

```typescript
export const APP_CONFIG = {
  // Scan limits
  DAILY_SCAN_LIMIT: 20,              // Free tier: scans allowed per day

  // App metadata
  APP_VERSION: "0.1",
  APP_NAME: "Driver Intelligence",
  APP_TAGLINE: "Berlin Parking Scanner",

  // Feature flags
  ENABLE_PRO_FEATURES: false,        // Set to true when Pro tier ready
  ENABLE_LANGUAGE_TOGGLE: true,      // EN/DE toggle (not yet functional)

  // AI/Backend (for Phase 2)
  AI_PROVIDER: "gemini-flash",       // Gemini Flash free tier
  AI_FREE_TIER_LIMIT: 1500,          // Gemini free tier: 1,500 requests/day

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: 60000,       // 1 minute
  RATE_LIMIT_MAX_REQUESTS: 10,       // Max requests per window
} as const;

// Type-safe access to config
export type AppConfig = typeof APP_CONFIG;
```

**Used In**:
- `Home.tsx`: Display scan counter (`{APP_CONFIG.DAILY_SCAN_LIMIT}/{APP_CONFIG.DAILY_SCAN_LIMIT} FREE TODAY`)
- `Settings.tsx`: Daily scan limit display and reset logic
- `Error.tsx`: Limit error message (`You have used all ${APP_CONFIG.DAILY_SCAN_LIMIT} free scans...`)

**Benefits**:
- ✅ No hardcoded magic numbers
- ✅ Easy to adjust for testing/production
- ✅ Type-safe access via TypeScript
- ✅ Centralized configuration management

**Code Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/src/config/constants.ts`

---

## PWA Configuration

### vite.config.ts

```typescript
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',      // Service worker auto-updates
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Driver Intelligence · Parking Scanner',
        short_name: 'DI Scanner',
        description: 'Understand any Berlin parking sign instantly with AI',
        theme_color: '#F2EFE8',        // Cream background
        background_color: '#F2EFE8',
        display: 'standalone',          // Fullscreen app mode
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 31536000 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ]
});
```

**PWA Features**:
- ✅ Auto-updating service worker
- ✅ Offline font caching (Google Fonts)
- ✅ Installable to home screen
- ✅ Standalone fullscreen display
- ✅ Portrait orientation lock
- ✅ Cream theme color matching app design

### index.html Meta Tags

```html
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#F2EFE8" />
<meta name="description" content="Understand any Berlin parking sign instantly with AI-powered scanning" />

<!-- PWA Icons -->
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />

<!-- Google Fonts -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap" rel="stylesheet">
```

---

## State Management & Data Flow

### Navigation State Flow

**Image Data Flow Through Screens**:
```
Home/Camera → Confirm
  { imageBlob: Blob }
         ↓
Confirm → Loading
  { imageBlob: Blob, cropBounds: Object, rotation: number }
         ↓
Loading → Result
  { verdict: string, confidence: string, ... }
```

### localStorage Persistence

**Settings (`di-settings`)**:
```typescript
{
  language: 'en' | 'de',
  scansToday: number,
  scanLimit: number,
  lastResetDate: string,      // ISO date string
  notificationsEnabled: boolean
}
```

**Auto-Reset Logic**:
```typescript
// On Settings screen mount
const today = new Date().toDateString();
if (parsed.lastResetDate !== today) {
  parsed.scansToday = 0;
  parsed.lastResetDate = today;
}
```

### Component State Patterns

**Camera Screen**:
```typescript
const [stream, setStream] = useState<MediaStream | null>(null);
const [hasError, setHasError] = useState(false);
const [flashEnabled, setFlashEnabled] = useState(false);
```

**Confirm Screen**:
```typescript
const [image, setImage] = useState<string | null>(null);
const [rotation, setRotation] = useState(0);
const [scale, setScale] = useState(1);
const [position, setPosition] = useState({ x: 0, y: 0 });
const [cropMode, setCropMode] = useState(false);
const [cropBounds, setCropBounds] = useState({ x: 36, y: 30, width: 318, height: 340 });
const [dragHandle, setDragHandle] = useState<string | null>(null);
```

**Result Screen**:
```typescript
const [feedbackGiven, setFeedbackGiven] = useState<string | null>(null);
```

---

## Design Handoff Specifications

### Source Files Location

**Design Handoff Folder**: `/Users/chandan/Downloads/design_handoff_parking_scanner/`

**Contents**:
```
design_handoff_parking_scanner/
├── Driver Intelligence.html   # Interactive design canvas (needs server)
├── README.md                  # Complete design specifications
├── tokens.css                 # Design tokens (copied to src/)
├── icons.jsx                  # SVG icons (converted to Icon.tsx)
├── app.jsx                    # Design canvas composition
├── design-canvas.jsx          # Presentation chrome
├── screens/
│   ├── shared.jsx             # Shared components reference
│   ├── core.jsx               # Home, Camera, Confirm, Loading
│   └── result.jsx             # Result, Error, Settings, About
└── screenshots/               # PNG renders of all screens
    ├── 01-home.png
    ├── 02-camera.png
    ├── 03-confirm-photo.png
    ├── 04-analyzing.png
    ├── 05-result-allowed.png
    ├── 06-result-restricted.png
    ├── 07-result-no-parking.png
    ├── 08-result-resident.png
    ├── 09-result-unclear.png
    ├── 10-error-unclear.png
    ├── 11-error-blurry.png
    ├── 12-error-offline.png
    ├── 13-error-limit.png
    ├── 14-settings.png
    └── 15-about.png
```

### Design Fidelity

**High-fidelity, pixel-perfect recreation required.** All colors, typography, spacing, shadows, radii, and copy are final and intentional.

**Viewport**: 390×844px (iPhone 13/14/15 base), responsive 360px-768px

**Key Design Principles**:
- Trust through restraint (no confetti, no celebration animations)
- Scannable at a glance (especially Result screen)
- Mobile-first with one-thumb usage
- Progressive enhancement (feature detection)
- Semantic color system (verdict colors convey meaning)

### Screen Layout Specifications (from Design README)

#### Home Screen Layout
```
Status bar (24px)
Header row (padding: 14px 22px 0)
Hero column (padding: 36px 22px 22px)
  - Eyebrow (mono 11px, uppercase, +0.14em)
  - H1 (38px/600/-0.022em)
  - Subhead (16px/1.45)
  - Example pair (168px height)
CTA stack (padding: 0 22px 18px, gap 10)
  - Primary button (56px)
  - Secondary button (52px)
Trust strip (padding: 0 28px 30px, mono 11px)
Home indicator
```

#### Camera Screen Layout
```
Full-bleed dark viewfinder
  - Radial gradient: #2A2826 at 35% → #0A0A0A outer
  - 30px grid overlay at 2% opacity
Top controls (absolute, top 56, padding 18)
  - 44×44 Close button
  - Status pill "CAPTURE SIGN" with red dot
  - 44×44 Flash button
Tips chip (centered, top ~124)
Reticle (260×260, centered, translateY -52%)
  - 4 white corner brackets (30×30, 2.5px stroke)
Bottom controls (padding: 20px 28px 56px)
  - 52×52 Gallery button
  - 78×78 Shutter (3.5px white ring, 62×62 inner disc)
  - TIPS pill button
```

#### Result Screen Layout
```
Status bar + top row (padding: 14/18/8)
Verdict hero card (margin: 6px 16px 0, radius 22, padding: 20px 20px 22px)
  - 44×44 icon tile
  - Eyebrow "VERDICT"
  - Verdict label (24px/600/-0.018em)
  - Headline (15.5px)
  - Meta chips row
Analyzed image section (padding: 12px, radius 16, grid: 72px 1fr)
Explanation card (padding: 16px, radius 16)
  - Eyebrow "WHAT IT MEANS"
  - Body text (15px/1.5)
  - Contextual callout (for WARN)
Confidence row (padding: 12/14, radius 14)
  - 3-bar indicator + label
  - "HOW WE READ" button
Footer actions (padding: 14px 16px 14px)
  - "Scan another" + Share button
  - Feedback row: "HELPFUL?" + Yes/No/Wrong
```

---

## Product Requirements (PRD)

### Source Document

**PRD Location**: `/Users/chandan/Desktop/personal/projects/driver-intelligence/prd.md`

**Key Sections**:
1. Product Vision
2. Product Mission
3. Strategic Positioning
4. Strategic Phase Roadmap
5. Phase 1 Product Strategy
6. Phase 1 Core User Flow
7. Phase 1 MVP Feature Scope
8. Technical Architecture Recommendations
9. AI Prompt Design
10. Phase 1 UX Structure
11. Analytics Plan
12. Cost Control Plan
13. Privacy and Safety Principles

### Phase Roadmap (from PRD)

| Phase | Product Positioning | Main Goal | Monetization |
|-------|---------------------|-----------|--------------|
| Phase 1 | AI Parking Legality Scanner | Validate pain, usage, retention, virality | None or very light |
| Phase 2 | Community Parking Reports | Build parking supply and claim behavior | Local pilots, affiliates |
| Phase 3 | Verified Parking Network | Add trust, rewards, reputation | Partner rewards, sponsored perks |
| Phase 4 | Driver Rewards Ecosystem | Monetize driver intent | CPA, referrals, subscriptions |
| Phase 5 | Urban Mobility Intelligence | B2B/city/fleet intelligence | SaaS, APIs, enterprise data |

### Phase 1 Thesis (from PRD)

> A parking sign scanner is the lowest-cost, lowest-friction way to enter the market because it does not need a dense user network on day one. The user gets immediate value even if nobody else is using the app.

### Phase 1 Success Criteria (from PRD)

| Metric | Early Target |
|--------|--------------|
| Scan completion rate | >70% |
| Helpful feedback rate | >60% |
| Repeat users within 7 days | >15–25% |
| Shares / referrals | Visible organic activity |
| Wrong interpretation reports | Declining over time |

### Cost Control Strategy (from PRD)

**Biggest cost risk**: AI image interpretation

**Cost controls**:
- Compress images before upload
- Limit image size
- Add IP/session rate limiting
- Add daily scan limit per anonymous browser session (currently 20/day)
- Add abuse detection
- Cache repeated identical image hashes if needed
- Do not store full images by default
- Use Gemini Flash/Flash-Lite or similar cheap vision API

**AI Provider Recommendation**: Gemini Flash free tier (1,500 requests/day)

### Privacy Principles (from PRD)

**Phase 1 privacy defaults**:
- No login
- No raw image storage by default
- No precise location required initially
- No cross-site tracking
- No public user uploads
- No user profiles
- Anonymous analytics only

**User-facing privacy message**:
> "We process your image only to explain the parking sign. Please avoid capturing people, faces, or license plates. Images are not stored by default."

### API Contract (from PRD)

```typescript
POST /api/scan-parking-sign

Request:
{
  imageBase64: string;
  locale?: "en" | "de";
  userContext?: {
    city?: "Berlin";
    approximateLocationAllowed?: boolean;
  };
}

Response:
{
  status: "success" | "error";
  result?: {
    verdict: "parking_allowed" | "parking_restricted" | "no_parking" | "resident_only" | "unclear";
    summary: string;
    detectedText?: string;
    plainEnglishExplanation: string;
    timeRestrictions?: string[];
    locationRestrictions?: string[];
    confidence: "low" | "medium" | "high";
    warnings: string[];
    userAdvice: string;
  };
  error?: {
    code: string;
    message: string;
  };
}
```

---

## Phase 2 Roadmap

### What's Next (from README.md)

**Phase 2 Features** (not yet implemented):
- ✅ AI backend integration (Gemini Vision API)
- ✅ Real parking sign OCR and interpretation
- ✅ Camera permission error handling with UI toasts
- ✅ EN/DE i18n implementation (UI exists, needs translations)
- ✅ PWA installation prompts
- ✅ Analytics integration (Umami/PostHog/Plausible)
- ✅ Performance optimization

### Backend Requirements

**Recommended Stack** (from PRD):
```
Backend:
- Node.js + TypeScript
- Express or Fastify
- Endpoint: POST /api/scan
- Rate limiting by IP/session
- AI provider API key stored in environment variables
- No user auth (Phase 1)
- No image storage by default
```

**Environment Variables**:
```bash
AI_API_KEY=""
AI_MODEL="gemini-flash"
MAX_IMAGE_UPLOAD_MB="4"
DAILY_SCAN_LIMIT_PER_SESSION="20"
NODE_ENV="production"
ALLOWED_ORIGIN="https://your-domain.com"
```

### Analytics Events to Track

```typescript
type AnalyticsEvent =
  | "page_view"
  | "scan_started"
  | "image_uploaded"
  | "scan_completed"
  | "scan_failed"
  | "feedback_helpful"
  | "feedback_not_helpful"
  | "feedback_wrong"
  | "scan_again_clicked"
  | "share_clicked";
```

**Recommended Tools**:
- Umami (self-hosted, privacy-focused, no cookies)
- Plausible Community Edition (free AGPL)
- PostHog (generous free tier with session replay)

### i18n Implementation Plan

**Current State**: Language toggle UI exists but only changes visual state, no actual translations.

**Implementation Steps**:
1. Create `src/i18n/` folder with `en.json` and `de.json`
2. Extract all visible strings from components
3. Use React Context or i18next library
4. Update all components to use translation function
5. Pass user language to backend API for AI explanation text

**Strings to Extract** (examples):
```json
{
  "home.hero.title": "Understand any\nBerlin parking sign\ninstantly.",
  "home.hero.subtitle": "Scan with AI. Park with confidence — even when the sign is in German.",
  "home.cta.scan": "Scan parking sign",
  "home.cta.upload": "Upload from photos",
  "camera.status": "CAPTURE SIGN",
  "result.verdict.ok": "Parking allowed",
  "result.verdict.warn": "Parking restricted",
  // ... etc
}
```

---

## Known Limitations & Technical Debt

### Phase 1 Known Issues

1. **No Real AI Integration**:
   - Loading screen shows fake progress and random results
   - Need to integrate Gemini Vision API for real OCR
   - Backend endpoint not yet implemented

2. **No i18n Implementation**:
   - Language toggle changes UI state only
   - All text hardcoded in English
   - Need translation files and context provider

3. **localStorage Only**:
   - Settings not synced across devices
   - Daily scan limit can be bypassed by clearing localStorage
   - Need backend tracking for production

4. **No Analytics**:
   - console.log only, no real tracking
   - Can't measure success metrics
   - Need Umami/PostHog integration

5. **Camera Permissions**:
   - No graceful error UI when camera denied
   - Shows fallback SignVisual instead of proper error screen
   - Need permission request flow with instructions

6. **Image Quality**:
   - No image compression before capture
   - No EXIF orientation handling
   - May need sharp/jimp for preprocessing

7. **Performance**:
   - No lazy loading for screens
   - No code splitting
   - Fonts loaded synchronously

### Design Deviations

**Acceptable Deviations** (from design handoff README):
- ✅ Parking sign visuals are abstract SVG placeholders (real photos in production)
- ✅ Status bar is styled mock (OS draws real one)
- ✅ "HOW WE READ" button shows alert instead of bottom sheet (Phase 1 stub)

**Implemented Ahead of Design**:
- ✅ Flash toggle on Camera screen (not in original designs)
- ✅ Settings "Reset Count" debug button (testing utility)
- ✅ Increased daily limit to 20 (was 3 in original PRD)

---

## Development Workflow

### npm Scripts

```bash
npm install          # Install dependencies
npm run dev          # Start dev server (localhost:5173)
npm run build        # Type-check + production build
npm run preview      # Preview production build locally
npm run lint         # Run ESLint on all files
```

### Development Server

**URL**: `http://localhost:5173/`
**Hot Module Replacement**: Enabled via Vite
**TypeScript Checking**: On-the-fly via tsserver

### Testing Routes Directly

```bash
# Home
http://localhost:5173/

# Camera
http://localhost:5173/scan

# Confirm (needs imageBlob state - use Camera flow)
http://localhost:5173/scan/confirm

# Loading (needs imageBlob state - use Confirm flow)
http://localhost:5173/scan/analyzing

# Results (direct access OK)
http://localhost:5173/scan/result/ok-1
http://localhost:5173/scan/result/warn-2
http://localhost:5173/scan/result/bad-3
http://localhost:5173/scan/result/resident-4
http://localhost:5173/scan/result/unclear-5

# Errors (direct access OK)
http://localhost:5173/error/unclear
http://localhost:5173/error/blurry
http://localhost:5173/error/offline
http://localhost:5173/error/limit

# Settings
http://localhost:5173/settings

# About
http://localhost:5173/about
```

### File Editing Patterns

**Adding a New Screen**:
1. Create `src/screens/NewScreen.tsx`
2. Export component: `export const NewScreen: React.FC = () => { ... }`
3. Add route in `src/App.tsx`: `<Route path="/new" element={<NewScreen />} />`
4. Use design tokens from `tokens.css`
5. Use Icon components from `Icon.tsx`
6. Follow existing screen structure (StatusChrome, HomeIndicator, etc.)

**Modifying Configuration**:
- Edit `src/config/constants.ts`
- All components using `APP_CONFIG` will update automatically
- No need to search/replace across files

**Updating Design Tokens**:
- Edit `src/tokens.css`
- All components using `var(--token)` will update automatically

**Adding Icons**:
- Add to `src/components/Icon.tsx` following existing pattern
- Use `currentColor` for stroke/fill
- 24×24 viewBox standard

### TypeScript Patterns

**Component Props**:
```typescript
interface ScreenNameProps {
  // Define props here
}

export const ScreenName: React.FC<ScreenNameProps> = ({ prop1, prop2 }) => {
  // Component logic
};
```

**useState Typing**:
```typescript
const [state, setState] = useState<Type>(initialValue);
```

**useRef Typing**:
```typescript
const ref = useRef<HTMLElementType>(null);
```

**Event Handlers**:
```typescript
const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
  // Handler logic
};

const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
  // Handler logic
};
```

---

## Quick Reference

### Key File Paths

**Absolute Paths** (for Claude reference):
```
/Users/chandan/Desktop/personal/projects/driver-intelligence-pwa/
├── src/
│   ├── components/
│   │   ├── Icon.tsx
│   │   └── Shared.tsx
│   ├── screens/
│   │   ├── Home.tsx
│   │   ├── Camera.tsx
│   │   ├── Confirm.tsx
│   │   ├── Loading.tsx
│   │   ├── Result.tsx
│   │   ├── Error.tsx
│   │   ├── Settings.tsx
│   │   └── About.tsx
│   ├── config/
│   │   └── constants.ts
│   ├── tokens.css
│   ├── App.tsx
│   └── main.tsx
├── vite.config.ts
├── package.json
└── README.md

Design handoff:
/Users/chandan/Downloads/design_handoff_parking_scanner/

PRD:
/Users/chandan/Desktop/personal/projects/driver-intelligence/prd.md
```

### Common Tasks

**Change daily scan limit**:
- Edit `src/config/constants.ts` → `DAILY_SCAN_LIMIT`

**Reset scan count (testing)**:
- Navigate to `/settings` → Click "RESET COUNT (DEBUG)"
- Or: localStorage.removeItem('di-settings')

**Add new verdict variant**:
- Edit `src/screens/Result.tsx` → Add to `VERDICTS` object

**Add new error type**:
- Edit `src/screens/Error.tsx` → Add to `ERRORS` object
- Add route in `App.tsx` if needed

**Test camera without device camera**:
- Camera screen automatically shows fallback file input on error
- Gallery button always available

### Color Reference Quick List

```
Verdicts:
--ok: #0F8C4A (green)
--warn: #B86E08 (orange)
--bad: #C8281C (red)
--resident: #1F4DFF (blue)
--unclear: #5F5C54 (gray)

Backgrounds:
--paper: #FFFFFF
--cream: #F2EFE8
--cream-2: #EAE6DA

Text:
--ink: #15120E
--muted: #6E6A60

Accent:
--accent: #1F4DFF
```

---

## Next Session Continuity

### Starting a New Session

**For Phase 2 Implementation**:
1. Read this `claude.md` file for complete context
2. Identify which Phase 2 feature to implement first
3. Review relevant sections:
   - [Phase 2 Roadmap](#phase-2-roadmap)
   - [Backend Requirements](#backend-requirements)
   - [Known Limitations](#known-limitations--technical-debt)
4. Use existing patterns from Phase 1 screens
5. Reference design handoff for visual specs
6. Check PRD for business logic requirements

**For Bug Fixes**:
1. Identify affected screen/component
2. Read relevant section in this document
3. Check [Screen Components](#screen-components) for implementation details
4. Test using [Development Workflow](#development-workflow) routes

**For Design Updates**:
1. Check if change affects design tokens (`tokens.css`)
2. Identify all components using that token
3. Update centrally in `tokens.css` or per-component
4. Test across all screens

### Session Handoff Template

When ending a session, document:
```
## Session Summary [Date]

**Completed**:
- [ ] Feature/fix implemented
- [ ] Code location
- [ ] Testing performed

**In Progress**:
- [ ] Partially completed work
- [ ] Next steps

**Blockers**:
- [ ] Issues encountered
- [ ] Missing information

**Next Session**:
- [ ] Priority tasks
- [ ] Files to review
```

---

## Document Maintenance

**Last Updated**: 2026-05-21

**Update Triggers**:
- New screen added
- New configuration added to `constants.ts`
- Design tokens changed
- New dependency added
- Architecture pattern changed
- Phase transition (1→2, 2→3, etc.)

**Maintainer Notes**:
This document should be kept in sync with:
- `README.md` (high-level status)
- `package.json` (dependencies)
- `src/config/constants.ts` (configuration)
- Design handoff README (design specs)
- PRD (product requirements)

---

**End of Document**

This `claude.md` file serves as complete project memory for AI assistants to understand the entire Driver Intelligence PWA codebase, design system, architecture, and roadmap without requiring additional context or file reads.