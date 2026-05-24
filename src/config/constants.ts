// App-wide configuration constants
// Single source of truth for configurable values

export const APP_CONFIG = {
  // Scan limits
  DAILY_SCAN_LIMIT: 20, // Free tier: scans allowed per day

  // App metadata
  APP_VERSION: "0.1",
  APP_NAME: "Driver Intelligence",
  APP_TAGLINE: "Berlin Parking Scanner",

  // Feature flags
  ENABLE_PRO_FEATURES: false, // Set to true when Pro tier is ready
  ENABLE_LANGUAGE_TOGGLE: true, // EN/DE toggle (not yet functional)

  // AI/Backend (for Phase 2)
  AI_PROVIDER: "gemini-flash", // Gemini Flash free tier
  AI_FREE_TIER_LIMIT: 1500, // Gemini free tier: 1,500 requests/day

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: 60000, // 1 minute
  RATE_LIMIT_MAX_REQUESTS: 10, // Max requests per window
} as const;

// Type-safe access to config
export type AppConfig = typeof APP_CONFIG;
