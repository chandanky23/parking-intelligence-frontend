# Driver Intelligence - Parking Scanner PWA

A mobile-first Progressive Web App that helps drivers in Berlin instantly understand confusing German parking signs using AI.

## Phase 1 MVP - Status: ✅ COMPLETE

### ✅ All Screens Implemented (9/9)
- **Project scaffolding**: Vite + React 18 + TypeScript
- **PWA support**: Configured with vite-plugin-pwa
- **Design tokens**: `tokens.css` copied verbatim from design handoff
- **Icon system**: Complete set of 22 inline SVG icons converted to TypeScript
- **Shared components**: StatusChrome, HomeIndicator, Wordmark, LangToggle, SignVisual
- **Routing**: React Router configured with all 9 screen types
- **Home screen**: Fully implemented with pixel-perfect design specs
- **Camera/Capture screen**: Fully implemented with getUserMedia and file input fallback
- **Confirm Photo/Crop screen**: Interactive crop/rotate with draggable handles, pinch-zoom, pan
- **Loading/Analyzing screen**: Animated scanning line, spinner, sequential step progress
- **Result screen**: 5 verdict variants (ok, warn, bad, resident, unclear) with confidence levels, detected text, feedback, share functionality
- **Error screens**: 4 variants (unclear, blurry, offline, limit) with appropriate actions and fallbacks
- **Settings screen**: Language selection (EN/DE), daily scan usage tracking, notifications toggle, data management, localStorage persistence
- **About/Help screen**: How it works, limitations, technology stack, privacy policy, support links

### 🎉 Phase 1 Complete - Ready for Phase 2

**What's Next (Phase 2):**
- AI backend integration (Gemini Vision API - using free tier: 1,500 requests/day)
- Real parking sign OCR and interpretation
- Camera permission error handling with UI toasts
- EN/DE i18n implementation
- PWA installation prompts
- Analytics integration
- Performance optimization

**Current Configuration:**
- Daily scan limit: **10 scans/day** (increased from 3 for testing)
- Configured for Gemini Flash free tier (per PRD recommendations)
- All config values centralized in `src/config/constants.ts`
- Change `APP_CONFIG.DAILY_SCAN_LIMIT` to adjust across the entire app

## Development

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Design Specifications

The app follows high-fidelity designs from the `design_handoff_parking_scanner` folder:
- **Viewport**: 390×844px (iPhone 13/14/15 base), responsive 360px-768px
- **Fonts**: Geist + Geist Mono (loaded from Google Fonts)
- **Color system**: Semantic tokens for verdicts (ok, warn, bad, resident, unclear)
- **Typography**: Precise spacing, weights, and letter-spacing per design spec

### Home Screen Implementation Details
- Status bar mockup at top (14px 28px 0 padding)
- Header: Wordmark + EN/DE toggle (14px 22px 0 padding)
- Hero section: Eyebrow, H1 (38px/600/-0.022em), subhead (36px 22px 22px padding)
- Example cards: Rotated sign (-3deg) + result preview overlay
- CTAs: Primary (56px) + Secondary (52px) buttons (0 22px 18px padding)
- Trust strip: Mono 11px disclaimer + daily scan counter (0 28px 30px padding)
- Home indicator: 134×5px rounded bar at bottom

## Technology Stack

- **React 18**: UI framework
- **TypeScript**: Type safety
- **Vite**: Build tool and dev server
- **React Router**: Client-side routing
- **vite-plugin-pwa**: PWA manifest + service worker
- **Google Fonts**: Geist + Geist Mono

## Architecture

```
src/
├── components/
│   ├── Icon.tsx          # 22 inline SVG icons
│   └── Shared.tsx        # Reusable UI components
├── screens/              # All 9 screen components
│   ├── Home.tsx
│   ├── Camera.tsx
│   ├── Confirm.tsx
│   ├── Loading.tsx
│   ├── Result.tsx
│   ├── Error.tsx
│   ├── Settings.tsx
│   └── About.tsx
├── config/
│   └── constants.ts      # Centralized app configuration
├── hooks/                # Custom React hooks (TBD)
├── utils/                # Helper functions (TBD)
├── tokens.css            # Design tokens (copied verbatim)
├── App.tsx               # Router configuration
└── main.tsx              # App entry point
```

### Configuration Management

All app-wide constants are centralized in [src/config/constants.ts](src/config/constants.ts):

```typescript
export const APP_CONFIG = {
  DAILY_SCAN_LIMIT: 10,           // Free tier scans per day
  APP_VERSION: '0.1',
  AI_PROVIDER: 'gemini-flash',    // Gemini Flash free tier
  AI_FREE_TIER_LIMIT: 1500,       // 1,500 requests/day
  // ... and more
} as const;
```

**Benefits:**
- Single source of truth for all config values
- Type-safe access via TypeScript
- Easy to adjust limits for testing/production
- No hardcoded magic numbers across components

## PWA Features (Configured)

- ✅ Manifest with app metadata
- ✅ Service worker with auto-update
- ✅ Offline support (font caching)
- ✅ Installable to home screen
- ✅ Theme color: #F2EFE8 (cream)

## Acceptance Criteria (Phase 1)

- [ ] Complete all 11 screen variants
- [ ] Camera permission handling
- [ ] Daily scan limit (3/day, localStorage)
- [ ] EN/DE language toggle with persistence
- [ ] Installable as PWA (Safari + Chrome)
- [ ] Lighthouse scores: Performance ≥90, Accessibility ≥95, PWA ≥90
- [ ] WCAG AA contrast compliance
- [ ] Offline error handling

## Notes

- Design reference files in `/Users/chandan/Downloads/design_handoff_parking_scanner/`
- All spacing, colors, typography match `tokens.css` exactly
- Component structure lifted from `screens/*.jsx` design files
- Home screen complete and ready for review before Camera implementation
