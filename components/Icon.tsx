/* Inline SVG icons (currentColor). Ported from the PWA design reference. */
type P = { size?: number };
const s = (size: number) => ({ width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": true });
const stroke = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const Icon = {
  Camera: ({ size = 22 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M3 8a2 2 0 0 1 2-2h2.2l1.5-2h6.6l1.5 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z" />
      <circle cx="12" cy="13" r="3.6" />
    </svg>
  ),
  Upload: ({ size = 20 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M12 16V4M7 9l5-5 5 5" />
      <path d="M5 16v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3" />
    </svg>
  ),
  Close: ({ size = 20 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.8}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  ),
  Back: ({ size = 20 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.8}>
      <path d="M15 6l-6 6 6 6" />
    </svg>
  ),
  Check: ({ size = 20 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={2.2}>
      <path d="M5 12.5 10 17 19 7" />
    </svg>
  ),
  Warning: ({ size = 20 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.8}>
      <path d="M12 4 2.5 20h19L12 4Z" />
      <path d="M12 10v5M12 18v.5" />
    </svg>
  ),
  Block: ({ size = 20 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.9}>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.5 5.5l13 13" />
    </svg>
  ),
  Home: ({ size = 20 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M3.5 11 12 4l8.5 7v9a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1v-9Z" />
    </svg>
  ),
  Question: ({ size = 20 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7v.5M12 17v.1" />
    </svg>
  ),
  Settings: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.6}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1A2 2 0 1 1 7 4.6l.1.1a1.7 1.7 0 0 0 1.8.3H9A1.7 1.7 0 0 0 10 3.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  ),
  /** "my location" crosshair, the symbol phone maps use for it */
  Locate: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={2}>
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
    </svg>
  ),
  Pin: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M12 22s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  ),
  Share: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M12 3v13M8 7l4-4 4 4" />
      <path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" />
    </svg>
  ),
  Clock: ({ size = 16 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  ),
  Rotate: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  ),
  Sparkle: ({ size = 14 }: P) => (
    <svg {...s(size)} fill="currentColor">
      <path d="M12 2l1.6 5.3L19 9l-5.4 1.7L12 16l-1.6-5.3L5 9l5.4-1.7L12 2Zm6 12l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6Z" />
    </svg>
  ),
  Link: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" />
      <path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
    </svg>
  ),
  Chat: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12Z" />
    </svg>
  ),
  Search: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={2}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  ),
  Route: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.8}>
      <path d="M12 3 4.5 20.2 12 16.5l7.5 3.7L12 3Z" />
    </svg>
  ),
  Chevron: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={2}>
      <path d="m9 6 6 6-6 6" />
    </svg>
  ),
  Map: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2ZM9 4v14M15 6v14" />
    </svg>
  ),
  Book: ({ size = 18 }: P) => (
    <svg {...s(size)} {...stroke} strokeWidth={1.7}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" />
      <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
    </svg>
  ),
};
