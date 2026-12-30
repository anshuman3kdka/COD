/**
 * Dustline Ops — 5 Selectable Survival Storylines ("TAPES 01–05")
 * - Pure data + zero-pause BanterQueue scheduler + lightweight wave-composition helpers.
 * - Zero external assets: inline 1979 Swiss/TDK SVG covers & square stamp cast portraits.
 * - Tone: dry, escalated workplace/sci-fi absurdity. PEGI-12 / Poki-safe.
 */

// -----------------------------------------------------------------------------
// 1. Cast of Voices (5 Recurring Characters)
// -----------------------------------------------------------------------------
export const STORY_CAST = {
  DIR: {
    id: 'DIR',
    badge: 'DIR',
    name: 'DIRECTOR',
    fullName: 'Director Vance',
    role: 'East Watchtower PA',
    color: '#c23b2b',
    bgTint: '#f2e4dc',
    voiceProfile: { wave: 'sawtooth', freq: 165, sweep: -34, dur: 0.06, gain: 0.11 },
    portraitSvg: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="40" height="40" rx="2" fill="#ebe2cd" stroke="#c23b2b" stroke-width="2"/>
      <path d="M8 38c1-7 6-10 12-10s11 3 12 10H8z" fill="#c23b2b"/>
      <path d="M12 15c0-5.2 3.6-9 8-9s8 3.8 8 9v5c0 4.6-3.5 8-8 8s-8-3.4-8-8v-5z" fill="#ebe2cd" stroke="#c23b2b" stroke-width="2.2"/>
      <path d="M10.5 16c0-6 4.2-10.5 9.5-10.5S29.5 10 29.5 16v2H10.5v-2z" fill="#c23b2b"/>
      <ellipse cx="15.8" cy="12.2" rx="3.4" ry="2.6" fill="#ebe2cd" stroke="#1c1a17" stroke-width="1.4"/>
      <ellipse cx="24.2" cy="12.2" rx="3.4" ry="2.6" fill="#ebe2cd" stroke="#1c1a17" stroke-width="1.4"/>
      <line x1="19.2" y1="12.2" x2="20.8" y2="12.2" stroke="#1c1a17" stroke-width="1.4"/>
      <rect x="14.2" y="19.6" width="3.8" height="1.8" fill="#1c1a17"/>
      <rect x="22" y="19.6" width="3.8" height="1.8" fill="#1c1a17"/>
      <path d="M13.5 24.4c2.1-2 4.3-2.2 6.5-.8 2.2-1.4 4.4-1.2 6.5.8-1.4 1.3-3.6 1.5-6.5.4-2.9 1.1-5.1.9-6.5-.4z" fill="#c23b2b"/>
    </svg>`,
  },
  HR: {
    id: 'HR',
    badge: 'HR',
    name: 'DISPATCH',
    fullName: 'D. Marlowe',
    role: 'Night-Shift HR & Dispatch',
    color: '#4e6c75',
    bgTint: '#e2ebec',
    voiceProfile: { wave: 'square', freq: 290, sweep: -18, dur: 0.045, gain: 0.085 },
    portraitSvg: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="40" height="40" rx="2" fill="#ebe2cd" stroke="#4e6c75" stroke-width="2"/>
      <path d="M8 38c1.2-6.5 6.2-9.5 12-9.5s10.8 3 12 9.5H8z" fill="#4e6c75"/>
      <path d="M12.5 16c0-4.8 3.4-8.2 7.5-8.2s7.5 3.4 7.5 8.2v4.4c0 4.6-3.2 7.8-7.5 7.8s-7.5-3.2-7.5-7.8V16z" fill="#ebe2cd" stroke="#4e6c75" stroke-width="2.1"/>
      <path d="M10.5 18v-2.5C10.5 10 14.7 6 20 6s9.5 4 9.5 9.5V18" fill="none" stroke="#1c1a17" stroke-width="2.2"/>
      <rect x="8.8" y="15.5" width="3.6" height="6.8" rx="1.2" fill="#4e6c75" stroke="#1c1a17" stroke-width="1.2"/>
      <rect x="27.6" y="15.5" width="3.6" height="6.8" rx="1.2" fill="#4e6c75" stroke="#1c1a17" stroke-width="1.2"/>
      <path d="M10.6 22.3c0 3.2 3.2 4.6 7.8 4.4" fill="none" stroke="#1c1a17" stroke-width="1.5"/>
      <circle cx="18.6" cy="26.6" r="1.4" fill="#1c1a17"/>
      <line x1="14.5" y1="17.8" x2="18.2" y2="17.8" stroke="#1c1a17" stroke-width="1.8"/>
      <line x1="21.8" y1="17.8" x2="25.5" y2="17.8" stroke="#1c1a17" stroke-width="1.8"/>
      <circle cx="16.4" cy="19.6" r="1.2" fill="#1c1a17"/>
      <circle cx="23.6" cy="19.6" r="1.2" fill="#1c1a17"/>
      <line x1="17.2" y1="23.8" x2="22.8" y2="23.3" stroke="#4e6c75" stroke-width="1.8"/>
    </svg>`,
  },
  INT: {
    id: 'INT',
    badge: 'INT',
    name: 'TOBY',
    fullName: 'Toby "Tape" Kerr',
    role: 'Unpaid Cassette Intern',
    color: '#4f8c7a',
    bgTint: '#e1f0ea',
    voiceProfile: { wave: 'triangle', freq: 520, sweep: 95, dur: 0.055, gain: 0.13 },
    portraitSvg: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="40" height="40" rx="2" fill="#ebe2cd" stroke="#4f8c7a" stroke-width="2"/>
      <path d="M9 38c1-6.2 5.4-9.2 11-9.2s10 3 11 9.2H9z" fill="#4f8c7a"/>
      <rect x="16" y="31.5" width="8" height="4.8" rx="0.8" fill="#ebe2cd" stroke="#1c1a17" stroke-width="1"/>
      <circle cx="18.2" cy="33.9" r="1" fill="#1c1a17"/>
      <circle cx="21.8" cy="33.9" r="1" fill="#1c1a17"/>
      <circle cx="20" cy="18.6" r="8.2" fill="#ebe2cd" stroke="#4f8c7a" stroke-width="2.1"/>
      <path d="M12.2 15.2c1.2-4.8 4.4-7.2 7.8-7.2 4.1 0 6.8 2.6 7.8 6.8-2.6-2-6.1-2.5-10.2-1.4-2.2.6-3.9 1.2-5.4 1.8z" fill="#4f8c7a"/>
      <path d="M11 16.5l1.6-6.2 15.4 3.4-.8 4.4" fill="none" stroke="#1c1a17" stroke-width="1.6"/>
      <rect x="9.6" y="15.2" width="3" height="5.2" rx="1" fill="#d89b2b" stroke="#1c1a17" stroke-width="1.1"/>
      <circle cx="16.8" cy="18.8" r="1.6" fill="#1c1a17"/>
      <circle cx="23.2" cy="18.8" r="1.6" fill="#1c1a17"/>
      <circle cx="17.3" cy="18.3" r="0.55" fill="#ebe2cd"/>
      <circle cx="23.7" cy="18.3" r="0.55" fill="#ebe2cd"/>
      <path d="M15.8 22.8c1.3 2 7.1 2 8.4 0" fill="none" stroke="#4f8c7a" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
  },
  COS: {
    id: 'COS',
    badge: 'COS',
    name: 'VOLKOV',
    fullName: 'Cmdr. K. Volkov',
    role: 'Lost Orbital Surveyor',
    color: '#d8632d',
    bgTint: '#f5e6d9',
    voiceProfile: { wave: 'sine', freq: 640, sweep: -140, dur: 0.065, gain: 0.13 },
    portraitSvg: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="40" height="40" rx="2" fill="#ebe2cd" stroke="#d8632d" stroke-width="2"/>
      <path d="M7 38c1.2-7.2 6.4-10.2 13-10.2s11.8 3 13 10.2H7z" fill="#d8632d"/>
      <rect x="13" y="27.2" width="14" height="3.6" rx="1" fill="#c79b3e" stroke="#1c1a17" stroke-width="1.2"/>
      <circle cx="20" cy="18" r="10.2" fill="#f2ead9" stroke="#1c1a17" stroke-width="2"/>
      <rect x="12.2" y="13.2" width="15.6" height="9.4" rx="4.2" fill="#23201c" stroke="#c79b3e" stroke-width="1.4"/>
      <path d="M14.8 15.8c1.6-1.2 4.2-1.5 6.4-1" fill="none" stroke="#f0b649" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="24.2" cy="16.4" r="1.1" fill="#ebe2cd"/>
      <line x1="20" y1="7.8" x2="20" y2="4.4" stroke="#1c1a17" stroke-width="1.6"/>
      <circle cx="20" cy="4" r="1.5" fill="#d8632d"/>
    </svg>`,
  },
  INS: {
    id: 'INS',
    badge: 'INS',
    name: 'PHIPPS',
    fullName: 'A. Phipps',
    role: 'Insurance Adjuster & PA',
    color: '#3a3631',
    bgTint: '#e7e3da',
    voiceProfile: { wave: 'square', freq: 210, sweep: 25, dur: 0.04, gain: 0.09 },
    portraitSvg: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="40" height="40" rx="2" fill="#ebe2cd" stroke="#3a3631" stroke-width="2"/>
      <path d="M8 38c1.1-6.8 6-9.8 12-9.8s10.9 3 12 9.8H8z" fill="#3a3631"/>
      <polygon points="17,29 20,33.5 23,29" fill="#ebe2cd"/>
      <polygon points="19,31.2 21,31.2 21.8,38 18.2,38" fill="#b83b2a"/>
      <path d="M12.8 15.2c0-4.6 3.2-7.8 7.2-7.8s7.2 3.2 7.2 7.8v5c0 4.6-3.2 7.8-7.2 7.8s-7.2-3.2-7.2-7.8v-5z" fill="#ebe2cd" stroke="#3a3631" stroke-width="2.1"/>
      <path d="M12.2 13.8c1-4.8 4.2-6.8 7.8-6.8 4.4 0 7.2 2.4 7.8 6.8h-15.6z" fill="#3a3631"/>
      <rect x="13.8" y="16.4" width="5.2" height="3.6" fill="none" stroke="#1c1a17" stroke-width="1.5"/>
      <rect x="21" y="16.4" width="5.2" height="3.6" fill="none" stroke="#1c1a17" stroke-width="1.5"/>
      <line x1="19" y1="18.2" x2="21" y2="18.2" stroke="#1c1a17" stroke-width="1.5"/>
      <line x1="14" y1="14.9" x2="18.6" y2="15.4" stroke="#1c1a17" stroke-width="1.4"/>
      <line x1="21.4" y1="15.4" x2="26.2" y2="14.1" stroke="#1c1a17" stroke-width="1.4"/>
      <circle cx="16.4" cy="18.2" r="0.9" fill="#1c1a17"/>
      <circle cx="23.6" cy="18.2" r="0.9" fill="#1c1a17"/>
      <line x1="17.2" y1="23.6" x2="22.8" y2="23.6" stroke="#3a3631" stroke-width="1.8"/>
    </svg>`,
  },
};

// -----------------------------------------------------------------------------
// 2. Five Cassette J-Card Inline SVG Covers (1979 Swiss / TDK Aesthetic)
// -----------------------------------------------------------------------------
const COVER_SVGS = {
  tape_01: `<svg viewBox="0 0 160 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="160" height="220" fill="#ebe2cd"/>
    <g stroke="#d3c7ad" stroke-width="1">
      <line x1="0" y1="74" x2="160" y2="74"/>
      <line x1="0" y1="86" x2="160" y2="86"/>
      <line x1="0" y1="98" x2="160" y2="98"/>
      <line x1="0" y1="110" x2="160" y2="110"/>
      <line x1="36" y1="68" x2="36" y2="120"/>
      <line x1="124" y1="68" x2="124" y2="120"/>
    </g>
    <text x="12" y="28" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="#1c1a17">01 —</text>
    <text x="148" y="22" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="7" fill="#565b43">DUSTLINE OPS</text>
    <text x="12" y="45" font-family="Archivo Black, sans-serif" font-size="15" fill="#1c1a17">THE LEASED</text>
    <text x="12" y="61" font-family="Archivo Black, sans-serif" font-size="15" fill="#1c1a17">ESPRESSO</text>
    <text x="148" y="66" text-anchor="end" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="8" fill="#1c1a17">C-60</text>
    <rect x="0" y="120" width="160" height="100" fill="#d89b2b"/>
    <g stroke="#1c1a17" stroke-width="2" fill="none">
      <path d="M68 112l12-10 8 18"/>
      <line x1="66" y1="120" x2="94" y2="120"/>
      <path d="M63 92a17 17 0 0 1 20 20" fill="#8b5d22"/>
      <line x1="76" y1="100" x2="88" y2="88"/>
      <circle cx="89" cy="87" r="2.2" fill="#1c1a17"/>
    </g>
    <path d="M52 146h48v24c0 16-9 26-24 26s-24-10-24-26v-24z" fill="#3a271c" stroke="#1c1a17" stroke-width="2.4"/>
    <path d="M100 154h10c9 0 13 6 13 13s-4 13-13 13h-10" fill="none" stroke="#1c1a17" stroke-width="4.5"/>
    <ellipse cx="76" cy="146" rx="24" ry="6" fill="#ebe2cd" stroke="#1c1a17" stroke-width="2"/>
    <ellipse cx="76" cy="146" rx="18" ry="3.8" fill="#2a1a12"/>
    <path d="M66 141c-2-5 3-7 1-12M76 141c-2-6 3-8 1-14M86 141c-2-5 3-7 1-12" fill="none" stroke="#ebe2cd" stroke-width="2" stroke-linecap="round"/>
  </svg>`,

  tape_02: `<svg viewBox="0 0 160 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="160" height="220" fill="#1f3044"/>
    <text x="12" y="28" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="#ebe2cd">02 —</text>
    <text x="12" y="46" font-family="Archivo Black, sans-serif" font-size="15" fill="#ebe2cd">HAUNTED</text>
    <text x="12" y="62" font-family="Archivo Black, sans-serif" font-size="15" fill="#ebe2cd">HOLD MUSIC</text>
    <text x="12" y="76" font-family="IBM Plex Mono, monospace" font-size="8" fill="#a8d5c2">C-60</text>
    <text x="148" y="76" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="7" fill="#a8d5c2">DUSTLINE OPS</text>
    <rect x="0" y="84" width="160" height="136" fill="#68b39a"/>
    <g fill="none" stroke="#d5efe5" stroke-width="1.6" opacity="0.85">
      <path d="M0 112c26-10 52 10 80 0s54-12 80 2"/>
      <path d="M0 124c26-10 52 10 80 0s54-12 80 2"/>
      <path d="M0 136c26-10 52 10 80 0s54-12 80 2"/>
      <path d="M0 148c26-10 52 10 80 0s54-12 80 2"/>
    </g>
    <path d="M0 158c34-18 68 8 102-8 24-11 40-10 58 2v68H0v-62z" fill="#2c6f65"/>
    <g fill="#1c1a17">
      <polygon points="118,104 134,104 136,144 116,144"/>
      <rect x="115" y="100" width="22" height="5"/>
      <line x1="126" y1="100" x2="126" y2="91" stroke="#1c1a17" stroke-width="2"/>
      <path d="M119 91h14" stroke="#1c1a17" stroke-width="2.5"/>
      <rect x="122" y="109" width="8" height="6" fill="#a8d5c2"/>
    </g>
    <g transform="translate(56,174)">
      <circle r="34" fill="#ebe2cd" stroke="#1c1a17" stroke-width="2.4"/>
      <circle r="10" fill="#1f3044"/>
      <circle cx="0" cy="-21" r="7" fill="#1f3044"/>
      <circle cx="18" cy="11" r="7" fill="#1f3044"/>
      <circle cx="-18" cy="11" r="7" fill="#1f3044"/>
    </g>
    <path d="M84 198c24 8 44-4 76 10" fill="none" stroke="#1c1a17" stroke-width="3"/>
  </svg>`,

  tape_03: `<svg viewBox="0 0 160 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="160" height="220" fill="#d94f26"/>
    <g stroke="#e87a52" stroke-width="1" opacity="0.7">
      <line x1="0" y1="84" x2="160" y2="84"/>
      <line x1="0" y1="98" x2="160" y2="98"/>
      <line x1="0" y1="112" x2="160" y2="112"/>
      <line x1="34" y1="74" x2="34" y2="196"/>
      <line x1="126" y1="74" x2="126" y2="196"/>
    </g>
    <text x="12" y="28" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="#ebe2cd">03 —</text>
    <text x="148" y="22" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="7" fill="#ebe2cd">DUSTLINE OPS</text>
    <text x="12" y="45" font-family="Archivo Black, sans-serif" font-size="15" fill="#ebe2cd">WRONG</text>
    <text x="12" y="61" font-family="Archivo Black, sans-serif" font-size="15" fill="#ebe2cd">PLANET</text>
    <text x="148" y="68" text-anchor="end" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="8" fill="#ebe2cd">C-60</text>
    <path d="M0 176c26-10 56 6 88-6 28-10 48-6 72 4v46H0v-44z" fill="#e5c17d"/>
    <g fill="#565b43" stroke="#1c1a17" stroke-width="2">
      <rect x="118" y="130" width="12" height="58" rx="6"/>
      <path d="M118 158h-7a5 5 0 0 1-5-5v-10a5 5 0 0 1 10 0v5h2"/>
      <path d="M130 150h7a5 5 0 0 0 5-5v-9a5 5 0 0 0-10 0v4h-2"/>
    </g>
    <g stroke="#1c1a17" stroke-width="2.2">
      <rect x="40" y="128" width="28" height="34" rx="5" fill="#ebe2cd"/>
      <rect x="33" y="131" width="9" height="24" rx="4" fill="#ebe2cd"/>
      <path d="M68 134l10-14-4-10" fill="none" stroke="#ebe2cd" stroke-width="7" stroke-linecap="round"/>
      <path d="M68 134l10-14-4-10" fill="none" stroke="#1c1a17" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="42" y="160" width="10" height="28" rx="3" fill="#ebe2cd"/>
      <rect x="56" y="160" width="10" height="28" rx="3" fill="#ebe2cd"/>
      <rect x="40" y="184" width="13" height="7" rx="2" fill="#3a2d25"/>
      <rect x="55" y="184" width="13" height="7" rx="2" fill="#3a2d25"/>
      <circle cx="54" cy="112" r="18" fill="#ebe2cd"/>
      <rect x="41" y="103" width="26" height="17" rx="7" fill="#23201c"/>
      <path d="M46 108c4-2 9-2 13 0" fill="none" stroke="#e89b2d" stroke-width="2" stroke-linecap="round"/>
      <rect x="46" y="137" width="16" height="9" fill="#d8632d"/>
    </g>
  </svg>`,

  tape_04: `<svg viewBox="0 0 160 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="160" height="220" fill="#ebe2cd"/>
    <polygon points="88,0 160,0 160,192 22,220 0,220" fill="#1c1a17"/>
    <g stroke="#d3c7ad" stroke-width="1">
      <line x1="0" y1="76" x2="108" y2="76"/>
      <line x1="0" y1="90" x2="96" y2="90"/>
      <line x1="0" y1="104" x2="86" y2="104"/>
    </g>
    <text x="12" y="28" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="#b83b2a">04 —</text>
    <text x="148" y="22" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="7" fill="#ebe2cd">DUSTLINE OPS</text>
    <text x="12" y="45" font-family="Archivo Black, sans-serif" font-size="15" fill="#1c1a17">THE</text>
    <text x="12" y="61" font-family="Archivo Black, sans-serif" font-size="15" fill="#1c1a17">AUDIT</text>
    <g transform="rotate(-14 78 106)">
      <rect x="18" y="84" width="118" height="38" fill="#ebe2cd" fill-opacity="0.92" stroke="#b83b2a" stroke-width="4.5"/>
      <text x="77" y="111" text-anchor="middle" font-family="Archivo Black, sans-serif" font-size="24" fill="#b83b2a" letter-spacing="1.5">DENIED</text>
    </g>
    <g stroke="#1c1a17" stroke-width="2">
      <rect x="86" y="144" width="54" height="40" rx="3" fill="#a83524"/>
      <path d="M104 144v-7h18v7" fill="none" stroke="#ebe2cd" stroke-width="3.2"/>
      <rect x="108" y="156" width="10" height="8" fill="#e89b2d"/>
      <path d="M22 184h52l-6-22H28l-6 22z" fill="#b83b2a"/>
      <rect x="18" y="146" width="60" height="10" rx="5" fill="#d95f49"/>
      <circle cx="48" cy="173" r="10" fill="#ebe2cd"/>
      <circle cx="48" cy="173" r="4" fill="#1c1a17"/>
    </g>
  </svg>`,

  tape_05: `<svg viewBox="0 0 160 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="160" height="220" fill="#cfa352"/>
    <polygon points="0,192 160,48 160,126 0,220" fill="#c23b2b"/>
    <g transform="rotate(-18 80 128)">
      <rect x="-10" y="72" width="190" height="10" fill="#1c1a17"/>
      <path d="M0 72h10l-5 10h-10zM22 72h10l-5 10H17zM44 72h10l-5 10H39zM66 72h10l-5 10H61zM88 72h10l-5 10H83zM110 72h10l-5 10h-10zM132 72h10l-5 10h-10zM154 72h10l-5 10h-10z" fill="#cfa352"/>
      <rect x="18" y="88" width="124" height="74" rx="5" fill="#23201c" stroke="#1c1a17" stroke-width="2.6"/>
      <rect x="26" y="96" width="108" height="44" rx="2" fill="#d9a13a"/>
      <text x="32" y="108" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="9" fill="#1c1a17">REEL-00</text>
      <rect x="34" y="113" width="92" height="22" rx="3" fill="#1c1a17"/>
      <circle cx="56" cy="124" r="8" fill="#ebe2cd"/>
      <circle cx="56" cy="124" r="3" fill="#c23b2b"/>
      <circle cx="104" cy="124" r="8" fill="#ebe2cd"/>
      <circle cx="104" cy="124" r="3" fill="#c23b2b"/>
      <polygon points="44,162 50,148 110,148 116,162" fill="#3a332b"/>
    </g>
    <text x="12" y="28" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="#1c1a17">05 —</text>
    <text x="148" y="22" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="7" fill="#1c1a17">DO NOT ERASE</text>
    <text x="12" y="45" font-family="Archivo Black, sans-serif" font-size="15" fill="#1c1a17">REEL-00</text>
    <text x="12" y="61" font-family="Archivo Black, sans-serif" font-size="14" fill="#c23b2b">DO NOT FLIP</text>
    <g transform="translate(114,198)">
      <path d="M-30 14a30 30 0 0 1 60 0" fill="#e6cf8e" stroke="#1c1a17" stroke-width="2.4"/>
      <line x1="0" y1="14" x2="18" y2="-6" stroke="#c23b2b" stroke-width="3"/>
      <path d="M-8 -10l5 12-4 6 6 10" fill="none" stroke="#1c1a17" stroke-width="2"/>
    </g>
  </svg>`,
};

// -----------------------------------------------------------------------------
// 3. Five Selectable Survival Storylines (TAPES 01–05)
// -----------------------------------------------------------------------------
export const STORY_TAPES = [
  {
    id: 'tape_01',
    serial: 'DL-79-01',
    spineLabel: 'TAPE 01: COFFEE AUDIT',
    title: 'THE LEASED ESPRESSO',
    tagline: 'Never sign a 99-year appliance lease with an angry radar base.',
    synopsis:
      'Director Vance refuses to return a commercial 1979 espresso machine that stopped foaming milk in May, so the leasing company sent an armed collections crew. Unfortunately, Toby wired the machine directly into the East Watchtower radar dish — unplugging it triggers a station-wide audit nobody wants. As you fight off the repo men, the steamer starts whistling in Morse code and something underneath the sand answers back.',
    coverColor: '#d89b2b',
    coverBg: '#ebe2cd',
    accentStripe: '#c23b2b',
    coverSvg: COVER_SVGS.tape_01,
    mapId: 'dustline',
    fogDensityMult: 1.0,
    unlock: { free: true },
    waveTwist: {
      rusherWeight: 1.0,
      marksmanWeight: 1.0,
      heavyWeight: 1.0,
      earlyHeavyWave: 4,
      waveSizeDelta: 0,
    },
    dropWeights: {
      bonusChance: 0.05,
      ammo: 0.46,
      medkit: 0.24,
      double_pts: 0.18,
      insta_kill: 0.12,
    },
    boss: {
      name: 'REPO SUPERVISOR VANCE',
      encoreName: 'SENIOR REPO VANCE',
      skinId: 'station_director',
      hpMult: 1.0,
      speedMult: 1.0,
      encoreHpMult: 1.2,
      encoreSpeedMult: 1.06,
      bossTint: 0xf5a623,
    },
    perkMemos: {
      1: 'MEMO: Do NOT expense decaf during an armed repossession.',
      2: 'MEMO: Clipboards count as blunt weapons per Clause 12-B.',
      3: 'MEMO: Smile when the appraiser lines up a telephoto shot.',
      4: 'MEMO: Broken patio ferns will be deducted from Toby.',
      5: 'MEMO: Side A signed. Legal still wants the brass frother.',
      6: 'MEMO: Drive-thru lane is for deliveries, not repo vans.',
      7: 'MEMO: Keep Toby away from ALL orange power strips.',
      8: 'MEMO: Stop humming the steam-whistle bassline at meetings.',
      9: 'MEMO: Winning repeatedly breaks the accounting spreadsheets.',
      loop: [
        'MEMO: Overtime paid in lukewarm coffee grounds only.',
        'MEMO: If the dish brews static, do NOT drink it.',
        'MEMO: Form 40-B rejected — stained with espresso.',
      ],
    },
    beats: {
      w1_start: {
        id: 'w1_start',
        label: 'WAVE 01',
        lines: [
          { speaker: 'DIR', text: "They're here for the espresso machine. It's a priceless heirloom." },
          { speaker: 'HR', text: "It's a rental, Vance. We owe forty-six payments." },
        ],
      },
      w1_mid: {
        id: 'w1_mid',
        label: 'MID-WAVE',
        lines: [
          { speaker: 'INT', text: 'Good news! I hid it behind the radar dish!' },
          { speaker: 'DIR', text: 'Toby, it weighs three hundred pounds. How?!' },
        ],
      },
      w1_clear: {
        id: 'w1_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'HR', text: "First squad filed under 'Unscheduled Appliance Dispute.'" },
          { speaker: 'DIR', text: "Tell Legal I'm keeping the brass frother." },
        ],
      },
      w2_start: {
        id: 'w2_start',
        label: 'WAVE 02',
        lines: [
          { speaker: 'INT', text: 'Uh-oh. They brought sprint shoes and clipboards.' },
          { speaker: 'INS', text: 'Clipboards double liability. Please dodge responsibly.' },
        ],
      },
      w2_clear: {
        id: 'w2_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: "Can I log 'saved a latte' for college credit?" },
          { speaker: 'HR', text: "You don't have an internship log. We're hiding it." },
        ],
      },
      w3_start: {
        id: 'w3_start',
        label: 'WAVE 03',
        lines: [
          { speaker: 'INS', text: 'Heads down. Their appraiser brought a telephoto rifle.' },
          { speaker: 'DIR', text: "He's grading the patio! Someone look majestic!" },
        ],
      },
      w3_clear: {
        id: 'w3_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: "Found a warranty sticker: 'PROPERTY OF REEL-00.'" },
          { speaker: 'DIR', text: 'Stop reading stickers! Shoot the appraising men!' },
        ],
      },
      w4_start: {
        id: 'w4_start',
        label: 'WAVE 04',
        lines: [
          { speaker: 'HR', text: 'Heavy crew inbound. In bakelite suits.' },
          { speaker: 'INS', text: 'If they break a fern, deduct it from Toby.' },
        ],
      },
      w4_clear: {
        id: 'w4_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'DIR', text: 'Wait. Why is the milk steamer humming in Morse?' },
          { speaker: 'INT', text: 'I plugged it into the tape deck for extra foam.' },
        ],
      },
      w5_boss_spawn: {
        id: 'w5_boss_spawn',
        label: 'BOSS',
        lines: [
          { speaker: 'DIR', text: 'Fine! Want the lease settled? Fight Management!' },
          { speaker: 'HR', text: 'Vance, you are the guy refusing to return it.' },
        ],
      },
      w5_boss_spawn_gold: {
        id: 'w5_boss_spawn_gold',
        label: 'BOSS',
        lines: [
          { speaker: 'DIR', text: "Hey! That's my archival gold tape! Give it back!" },
          { speaker: 'HR', text: 'Focus on the espresso lease, Vance.' },
        ],
      },
      w5_boss_50: {
        id: 'w5_boss_50',
        label: '50% HP',
        lines: [
          { speaker: 'DIR', text: "Ow! My blazer! Voted 'Best Drape '78'!" },
          { speaker: 'INS', text: 'Noting claim: mild pride damage. Denied.' },
        ],
      },
      w5_boss_20: {
        id: 'w5_boss_20',
        label: 'CRITICAL',
        lines: [
          { speaker: 'DIR', text: "I don't even like espresso! I prefer lukewarm soup!" },
          { speaker: 'INT', text: 'Wait... then why are we fighting?!' },
        ],
      },
      w5_boss_defeat: {
        id: 'w5_boss_defeat',
        label: 'SIDE A',
        lines: [
          { speaker: 'DIR', text: 'Take it—wait. It just unplugged itself.' },
          { speaker: 'HR', text: 'Then why is the radar dish still brewing static?' },
        ],
      },
      w6_start: {
        id: 'w6_start',
        label: 'SIDE B',
        lines: [
          { speaker: 'INT', text: 'Side B! The repo team took the drive-thru lane!' },
          { speaker: 'INS', text: 'Reminder: the dish does not accept coupons.' },
        ],
      },
      w7_start: {
        id: 'w7_start',
        label: 'WAVE 07',
        lines: [
          { speaker: 'HR', text: "Legal faxed. They're sending a second espresso machine." },
          { speaker: 'DIR', text: 'Keep Toby off the power strip!' },
        ],
      },
      w8_start: {
        id: 'w8_start',
        label: 'WAVE 08',
        lines: [
          { speaker: 'INT', text: 'The steam whistle plays a catchy synth bassline now.' },
          { speaker: 'HR', text: "Put it in a drawer. We don't need hits." },
        ],
      },
      w9_start: {
        id: 'w9_start',
        label: 'WAVE 09',
        lines: [
          { speaker: 'INS', text: 'Deductible met. Please stop winning; it breaks my charts.' },
          { speaker: 'DIR', text: 'Never! I fight for lukewarm foam!' },
        ],
      },
      w10_boss_spawn: {
        id: 'w10_boss_spawn',
        label: 'ENCORE',
        lines: [
          { speaker: 'DIR', text: 'Surprise! I refinanced the machine at triple interest!' },
          { speaker: 'HR', text: "Check the cup bottom. There's a cassette inside." },
        ],
      },
    },
    endingStamp: 'REPO DENIED | REEL-00 STILL WARM',
    sideBStamp: 'REFINANCED | DOUBLE ESPRESSO',
    nextTapeId: 'tape_02',
    nextTapeTeaser: 'Notice: Unplugging the espresso machine woke up the Hold Music.',
  },

  {
    id: 'tape_02',
    serial: 'DL-79-02',
    spineLabel: 'TAPE 02: HOLD MUSIC',
    title: 'HAUNTED HOLD MUSIC',
    tagline: 'Your call is very important to us. Please stop shooting.',
    synopsis:
      'At 3:17 AM the power dies — except for the automated phone switchboard, blasting aggressive 1979 synth-jazz hold music across the desert. Every time Toby presses "0 for Operator," another wave of furious insomniacs climbs the fence to complain. Worse, the automated voice starts complimenting your headshots and dialing back from 1977.',
    coverColor: '#4e626a',
    coverBg: '#1f3044',
    accentStripe: '#68b39a',
    coverSvg: COVER_SVGS.tape_02,
    mapId: 'night',
    fogDensityMult: 1.0,
    unlock: { free: true },
    waveTwist: {
      rusherWeight: 1.65,
      marksmanWeight: 0.9,
      heavyWeight: 0.85,
      earlyHeavyWave: 4,
      waveSizeDelta: 1,
    },
    dropWeights: {
      bonusChance: 0.06,
      ammo: 0.30,
      medkit: 0.45,
      double_pts: 0.15,
      insta_kill: 0.10,
    },
    boss: {
      name: 'CUSTOMER SERVICE UNIT 9',
      encoreName: 'TIER-2 ESCALATION',
      skinId: 'midnight_signal',
      hpMult: 0.93,
      speedMult: 1.22,
      encoreHpMult: 1.18,
      encoreSpeedMult: 1.28,
      bossTint: 0x3dff7f,
    },
    perkMemos: {
      1: 'MEMO: Estimated hold time: forty-eight waves or Tuesday.',
      2: 'MEMO: Pajamas are NOT approved night-shift PPE.',
      3: 'MEMO: Billing does not appreciate prank flute solos.',
      4: 'MEMO: Noise-canceling bakelite voids the screaming warranty.',
      5: 'MEMO: Do NOT rate the automated operator below 5 stars.',
      6: 'MEMO: Backwards jazz flute counts as a noise violation.',
      7: 'MEMO: Roof callbacks after 3 AM require a flashlight.',
      8: 'MEMO: One-star dune review has been forwarded to the wind.',
      9: 'MEMO: Caller ID originating from inside the dish is normal.',
      loop: [
        'MEMO: Please stay on the line while we reload.',
        'MEMO: Pressing zero repeatedly summons extra callers.',
        'MEMO: Voicemails from 1977 expire in never.',
      ],
    },
    beats: {
      w1_start: {
        id: 'w1_start',
        label: 'WAVE 01',
        lines: [
          { speaker: 'HR', text: "Blackout at 3 AM. Everything's dead except the hold music." },
          { speaker: 'INT', text: "I like the flute solo! It's soothing!" },
        ],
      },
      w1_mid: {
        id: 'w1_mid',
        label: 'MID-WAVE',
        lines: [
          { speaker: 'INS', text: 'Outage voids the roof warranty. Why are we awake?' },
          { speaker: 'HR', text: 'Toby dialed North Command on speakerphone.' },
        ],
      },
      w1_clear: {
        id: 'w1_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: "Wait... the hold voice just said 'nice headshot.'" },
          { speaker: 'HR', text: 'Hang up. Smash it with a stapler.' },
        ],
      },
      w2_start: {
        id: 'w2_start',
        label: 'WAVE 02',
        lines: [
          { speaker: 'DIR', text: 'Why are strangers sprinting here in pajamas?' },
          { speaker: 'HR', text: "It's 3 AM, Vance. Everyone hears the jazz flute." },
        ],
      },
      w2_clear: {
        id: 'w2_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: "Good news! We're forty-eighth in the queue!" },
          { speaker: 'DIR', text: 'I built that line! We own four phones!' },
        ],
      },
      w3_start: {
        id: 'w3_start',
        label: 'WAVE 03',
        lines: [
          { speaker: 'INS', text: 'NVG snipers on the ridge. Probably billing.' },
          { speaker: 'HR', text: 'Nobody wakes billing at 3 AM, Toby.' },
        ],
      },
      w3_clear: {
        id: 'w3_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: 'Oops, put them on hold too. Two flutes now.' },
          { speaker: 'DIR', text: "They're harmonizing! Hauntingly smooth." },
        ],
      },
      w4_start: {
        id: 'w4_start',
        label: 'WAVE 04',
        lines: [
          { speaker: 'HR', text: 'Heavies inbound. Noise-canceling bakelite.' },
          { speaker: 'INS', text: "Recommend screaming 'operator' into a vent." },
        ],
      },
      w4_clear: {
        id: 'w4_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: 'Update: first in line! Someone picked up!' },
          { speaker: 'HR', text: 'Do NOT give it your badge number!' },
        ],
      },
      w5_boss_spawn: {
        id: 'w5_boss_spawn',
        label: 'BOSS',
        lines: [
          { speaker: 'INS', text: 'It is an operator. Phosphor goggles and rage.' },
          { speaker: 'DIR', text: 'Why does it know my home extension?!' },
        ],
      },
      w5_boss_50: {
        id: 'w5_boss_50',
        label: '50% HP',
        lines: [
          { speaker: 'INT', text: 'Press pound for the main menu?!' },
          { speaker: 'HR', text: "It doesn't have a pound key! Keep shooting!" },
        ],
      },
      w5_boss_20: {
        id: 'w5_boss_20',
        label: 'CRITICAL',
        lines: [
          { speaker: 'DIR', text: 'Five stars! Great survey! Please stop!' },
          { speaker: 'INS', text: "Voice says: 'Your satisfaction is mandatory.'" },
        ],
      },
      w5_boss_defeat: {
        id: 'w5_boss_defeat',
        label: 'SIDE A',
        lines: [
          { speaker: 'INT', text: 'Line cut! Wait... voicemail light blinked from 1977.' },
          { speaker: 'COS', text: '(static) Hello? Houston? Is this the deli?' },
        ],
      },
      w6_start: {
        id: 'w6_start',
        label: 'SIDE B',
        lines: [
          { speaker: 'HR', text: 'Switchboard redialed itself in reverse.' },
          { speaker: 'INT', text: 'Backwards jazz flute honestly slaps.' },
        ],
      },
      w7_start: {
        id: 'w7_start',
        label: 'WAVE 07',
        lines: [
          { speaker: 'INS', text: 'Call-back logged from the Watchtower roof.' },
          { speaker: 'DIR', text: "Nobody's been up there since '77! Probably." },
        ],
      },
      w8_start: {
        id: 'w8_start',
        label: 'WAVE 08',
        lines: [
          { speaker: 'INT', text: 'A caller left one star for our sand dunes.' },
          { speaker: 'HR', text: 'Fair note. Way too gritty.' },
        ],
      },
      w9_start: {
        id: 'w9_start',
        label: 'WAVE 09',
        lines: [
          { speaker: 'DIR', text: "Caller ID says it's inside the dish!" },
          { speaker: 'INS', text: 'Classic horror. Still deducts mileage.' },
        ],
      },
      w10_boss_spawn: {
        id: 'w10_boss_spawn',
        label: 'ENCORE',
        lines: [
          { speaker: 'HR', text: 'Tier-2 Escalation picked up. Brought a supervisor.' },
          { speaker: 'COS', text: '(static) Are you guys the Moon? Answer honestly.' },
        ],
      },
    },
    endingStamp: 'HUNG UP | CALLER ID: "1977-MOON"',
    sideBStamp: 'TRANSFER COMPLETE | STILL ON HOLD',
    nextTapeId: 'tape_03',
    nextTapeTeaser: 'Transcript flagged: Who keeps leaving voicemails from orbit?',
  },

  {
    id: 'tape_03',
    serial: 'DL-79-03',
    spineLabel: 'TAPE 03: WRONG PLANET',
    title: 'WRONG PLANET, STILL ON THE CLOCK',
    tagline: "He swears it's the Moon. Nobody wants to correct the invoice.",
    synopsis:
      "Cosmonaut Volkov crash-landed behind the East Watchtower in 1977, glanced at beige dust under a full moon, and proudly notified Space Command he conquered the Moon — right next to a chain-link fence. He's lived off stale crackers and beamed 'lunar telemetry' into Reel-00 ever since. HQ wants their orange pressure suit back before the press conference, and Volkov refuses to leave until someone admits his parking-lot craters are historic.",
    coverColor: '#d94f26',
    coverBg: '#ebe2cd',
    accentStripe: '#e5c17d',
    coverSvg: COVER_SVGS.tape_03,
    mapId: 'night',
    fogDensityMult: 0.88,
    unlock: { prevAnyWave: 3, prevIds: ['tape_01', 'tape_02'], cost: 120, adTrial: true },
    waveTwist: {
      rusherWeight: 0.85,
      marksmanWeight: 1.75,
      heavyWeight: 1.0,
      earlyHeavyWave: 4,
      waveSizeDelta: 0,
    },
    dropWeights: {
      bonusChance: 0.08,
      ammo: 0.24,
      medkit: 0.22,
      double_pts: 0.30,
      insta_kill: 0.24,
    },
    boss: {
      name: 'COMMANDER VOLKOV',
      encoreName: 'FLAG-PLANTING VOLKOV',
      skinId: 'desert_cosmonaut',
      hpMult: 1.14,
      speedMult: 0.98,
      encoreHpMult: 1.25,
      encoreSpeedMult: 1.05,
      bossTint: 0xffb42e,
    },
    perkMemos: {
      1: 'MEMO: Do NOT correct Volkov about the dumpster monolith.',
      2: 'MEMO: Watchtower snipers are NOT hostile astronomers.',
      3: 'MEMO: Taco truck sightings are strictly confidential.',
      4: 'MEMO: Recovery agents prefer you leave their ankles intact.',
      5: 'MEMO: Sand should not contain a riveted metal hatch.',
      6: 'MEMO: Slow-motion jumping does not slow incoming brass.',
      7: 'MEMO: Apply extra duct tape to sub-level discoveries.',
      8: 'MEMO: Stapler noises from below are not geological.',
      9: 'MEMO: Juice box budget pending orbital verification.',
      loop: [
        'MEMO: Gravity remains at 1.0G regardless of enthusiasm.',
        'MEMO: Potato batteries are not FDA or NASA approved.',
        'MEMO: Employee parking spot #1 is NOT lunar territory.',
      ],
    },
    beats: {
      w1_start: {
        id: 'w1_start',
        label: 'WAVE 01',
        lines: [
          { speaker: 'COS', text: 'Log 812. Locals greet my lunar colony.' },
          { speaker: 'HR', text: "That's Dave from accounting. You're behind the dumpster." },
        ],
      },
      w1_mid: {
        id: 'w1_mid',
        label: 'MID-WAVE',
        lines: [
          { speaker: 'COS', text: 'The dumpster is a monolith. Respect science.' },
          { speaker: 'INT', text: 'Can I boop the bubble helmet? Just once?' },
        ],
      },
      w1_clear: {
        id: 'w1_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'COS', text: 'First contact complete. Minimal moon-gravel damage.' },
          { speaker: 'INS', text: "It's the employee lot. I kept the receipt." },
        ],
      },
      w2_start: {
        id: 'w2_start',
        label: 'WAVE 02',
        lines: [
          { speaker: 'COS', text: 'Hostile astronomers spotted on Sea of Tranquility.' },
          { speaker: 'HR', text: "That's the Watchtower! And our marksmen!" },
        ],
      },
      w2_clear: {
        id: 'w2_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: 'Why is your oxygen gauge wired to a potato?' },
          { speaker: 'COS', text: 'Backup telemetry. Do not question aerospace.' },
        ],
      },
      w3_start: {
        id: 'w3_start',
        label: 'WAVE 03',
        lines: [
          { speaker: 'DIR', text: "Give back the dish! You're jamming weather!" },
          { speaker: 'COS', text: 'Negative. It is my lunar microwave.' },
        ],
      },
      w3_clear: {
        id: 'w3_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'COS', text: 'One hundred percent dust. Truly extraterrestrial.' },
          { speaker: 'HR', text: 'You landed forty feet from a taco truck.' },
        ],
      },
      w4_start: {
        id: 'w4_start',
        label: 'WAVE 04',
        lines: [
          { speaker: 'COS', text: 'They sent heavy rovers. With knees.' },
          { speaker: 'INS', text: 'Recovery agents in bakelite. Leave their ankles alone.' },
        ],
      },
      w4_clear: {
        id: 'w4_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: 'Volkov, your suit beacon matches Reel-00!' },
          { speaker: 'COS', text: "Obviously. I recorded the Moon's mixtape myself." },
        ],
      },
      w5_boss_spawn: {
        id: 'w5_boss_spawn',
        label: 'BOSS',
        lines: [
          { speaker: 'COS', text: 'One small step for Volkov. Huge mistake for payroll.' },
          { speaker: 'HR', text: 'Why is he aiming at the parking cones?' },
        ],
      },
      w5_boss_50: {
        id: 'w5_boss_50',
        label: '50% HP',
        lines: [
          { speaker: 'COS', text: 'Visor fogging! Atmospheric anomaly!' },
          { speaker: 'DIR', text: "That's sweat, genius! Take the dome off!" },
        ],
      },
      w5_boss_20: {
        id: 'w5_boss_20',
        label: 'CRITICAL',
        lines: [
          { speaker: 'COS', text: 'Fine! Maybe the Moon has chain-link fences!' },
          { speaker: 'INT', text: 'And soda machines! You did great, buddy!' },
        ],
      },
      w5_boss_defeat: {
        id: 'w5_boss_defeat',
        label: 'SIDE A',
        lines: [
          { speaker: 'COS', text: "Wait. If this is Earth... why'd I dig up a hatch?" },
          { speaker: 'INS', text: "Stop fighting. Sand shouldn't have a hatch." },
        ],
      },
      w6_start: {
        id: 'w6_start',
        label: 'SIDE B',
        lines: [
          { speaker: 'COS', text: 'Defending Crater Lot B. Zero-G in my heart.' },
          { speaker: 'HR', text: 'Bullets ignore slow-motion jumping, Volkov.' },
        ],
      },
      w7_start: {
        id: 'w7_start',
        label: 'WAVE 07',
        lines: [
          { speaker: 'INT', text: 'The hatch under his tent clicked open!' },
          { speaker: 'DIR', text: 'Duct tape it! Nobody looks down!' },
        ],
      },
      w8_start: {
        id: 'w8_start',
        label: 'WAVE 08',
        lines: [
          { speaker: 'COS', text: 'Signal from below. Sounds like a stapler.' },
          { speaker: 'INS', text: "Oh no. That's the Claims Basement." },
        ],
      },
      w9_start: {
        id: 'w9_start',
        label: 'WAVE 09',
        lines: [
          { speaker: 'HR', text: "We'll call it 'New Moon' if you clock out." },
          { speaker: 'COS', text: 'Tempting. Demand a plastic plaque and juice box.' },
        ],
      },
      w10_boss_spawn: {
        id: 'w10_boss_spawn',
        label: 'ENCORE',
        lines: [
          { speaker: 'COS', text: "Encore launch! Flag planted in Vance's spot!" },
          { speaker: 'DIR', text: 'MY SPOT?! Detain the astronaut!' },
        ],
      },
    },
    endingStamp: 'LUNAR STATUS: UNVERIFIED | HATCH FOUND',
    sideBStamp: 'PARKING CLAIMED | STILL NOT THE MOON',
    nextTapeId: 'tape_04',
    nextTapeTeaser: 'Advisory: Red dust is leaking upward out of the hatch.',
  },

  {
    id: 'tape_04',
    serial: 'DL-79-04',
    spineLabel: 'TAPE 04: THE AUDIT',
    title: 'RED SANDSTORM: THE AUDIT',
    tagline: 'Zero visibility. Infinite paperwork. Mandatory fun.',
    synopsis:
      "The desert hatch cracked open, blasting iron-red dust across the outpost and triggering everyone's real nightmare: a surprise on-site visit from Mutual-Indemnity Insurance. Adjuster Phipps sealed the base in a high-vis hazmat suit, denying claims live while deploying armored 'Safety Inspectors.' Between flying clipboards, the storm turns out not to be weather — the dish is pulling iron dust to erase its own paper trail.",
    coverColor: '#b83b2a',
    coverBg: '#ebe2cd',
    accentStripe: '#1c1a17',
    coverSvg: COVER_SVGS.tape_04,
    mapId: 'sandstorm',
    fogDensityMult: 1.12,
    unlock: { prevAnyWave: 3, prevIds: ['tape_03'], cost: 200, adTrial: true },
    waveTwist: {
      rusherWeight: 0.9,
      marksmanWeight: 1.0,
      heavyWeight: 1.85,
      earlyHeavyWave: 2,
      waveSizeDelta: 0,
    },
    dropWeights: {
      bonusChance: 0.14,
      ammo: 0.50,
      medkit: 0.22,
      double_pts: 0.14,
      insta_kill: 0.14,
    },
    boss: {
      name: 'LEAD AUDITOR PHIPPS',
      encoreName: 'INTERNAL AFFAIRS PHIPPS',
      skinId: 'sandstorm_hazmat',
      hpMult: 1.25,
      speedMult: 0.95,
      encoreHpMult: 1.28,
      encoreSpeedMult: 1.02,
      bossTint: 0xff7828,
    },
    perkMemos: {
      1: 'MEMO: Storm-damage claims are pre-denied on Fridays.',
      2: 'MEMO: Present your fire-exit smile to all bakelite inspectors.',
      3: 'MEMO: Do NOT acknowledge sub-level rumors in writing.',
      4: 'MEMO: Dental coverage revoked until dust stops humming.',
      5: 'MEMO: Gold vault opening requires zero signatures — oops.',
      6: 'MEMO: Appeals court is temporarily relocated behind Cover B.',
      7: 'MEMO: Do NOT touch shiny cassettes labeled ESPECIALLY VANCE.',
      8: 'MEMO: Printers must be bolted down in Martian-grade gusts.',
      9: 'MEMO: Calculator warnings supersede all managerial orders.',
      loop: [
        'MEMO: Deductible increases by 4% per frag grenade.',
        'MEMO: Potted ferns remain top actuarial priority.',
        'MEMO: Burnt-toast aroma is fully compliant.',
      ],
    },
    beats: {
      w1_start: {
        id: 'w1_start',
        label: 'WAVE 01',
        lines: [
          { speaker: 'INS', text: 'Good afternoon. Your storm claim is pre-denied.' },
          { speaker: 'DIR', text: 'The roof is humming red! Hand me a pen!' },
        ],
      },
      w1_mid: {
        id: 'w1_mid',
        label: 'MID-WAVE',
        lines: [
          { speaker: 'HR', text: 'Visibility: two feet. Hold hands mentally.' },
          { speaker: 'INT', text: "Can't see my form! Accidentally approved lunch!" },
        ],
      },
      w1_clear: {
        id: 'w1_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INS', text: 'Safety score: D-minus. Bonus points for hustle.' },
          { speaker: 'DIR', text: 'Why is dust magnetizing my belt buckle?' },
        ],
      },
      w2_start: {
        id: 'w2_start',
        label: 'WAVE 02',
        lines: [
          { speaker: 'INS', text: 'Bakelite inspectors deployed. Present your fire-exit smile.' },
          { speaker: 'HR', text: "We don't have an exit! Just a tarp!" },
        ],
      },
      w2_clear: {
        id: 'w2_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: 'Dust smells like burnt toast and unpaid taxes.' },
          { speaker: 'INS', text: 'Classic pre-audit aroma. Pack a spare filter.' },
        ],
      },
      w3_start: {
        id: 'w3_start',
        label: 'WAVE 03',
        lines: [
          { speaker: 'COS', text: 'Mars confirmed! I double-upgraded planets!' },
          { speaker: 'HR', text: 'Volkov, stay inside! Not Mars-rated!' },
        ],
      },
      w3_clear: {
        id: 'w3_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INS', text: "Checking blueprint page four... why's there a sub-level?" },
          { speaker: 'DIR', text: 'NO sub-level! Only broom storage!' },
        ],
      },
      w4_start: {
        id: 'w4_start',
        label: 'WAVE 04',
        lines: [
          { speaker: 'INS', text: 'Too much dust. Canceling dental immediately.' },
          { speaker: 'DIR', text: 'Too far! Use the frag grenades!' },
        ],
      },
      w4_clear: {
        id: 'w4_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'HR', text: 'The hatch spat out a stamped receipt.' },
          { speaker: 'INT', text: 'Dated... next Tuesday?! Who signed this?' },
        ],
      },
      w5_boss_spawn: {
        id: 'w5_boss_spawn',
        label: 'BOSS',
        lines: [
          { speaker: 'INS', text: 'Hands-on assessment. Hold still for stamping.' },
          { speaker: 'DIR', text: "You can't shoot a client! Terrible service!" },
        ],
      },
      w5_boss_50: {
        id: 'w5_boss_50',
        label: '50% HP',
        lines: [
          { speaker: 'INS', text: 'Minus two hundred points for aggressive reloading.' },
          { speaker: 'HR', text: 'You shot a potted fern, Phipps!' },
        ],
      },
      w5_boss_20: {
        id: 'w5_boss_20',
        label: 'CRITICAL',
        lines: [
          { speaker: 'INS', text: "Fine! Found the loophole! Check Reel-00's serial!" },
          { speaker: 'INT', text: "'DO NOT STOP — LOAD-BEARING SONG.'" },
        ],
      },
      w5_boss_defeat: {
        id: 'w5_boss_defeat',
        label: 'SIDE A',
        lines: [
          { speaker: 'INS', text: 'Audit adjourned. The builder owed serious taxes.' },
          { speaker: 'HR', text: 'Wait. The gold vault just popped open.' },
        ],
      },
      w6_start: {
        id: 'w6_start',
        label: 'SIDE B',
        lines: [
          { speaker: 'INS', text: 'Appeals denied. Backup inspectors in the fog.' },
          { speaker: 'HR', text: "Why's there an appeals court in a storm?!" },
        ],
      },
      w7_start: {
        id: 'w7_start',
        label: 'WAVE 07',
        lines: [
          { speaker: 'INT', text: "Gold tape says 'DO NOT PLAY — ESPECIALLY VANCE.'" },
          { speaker: 'DIR', text: "I love shiny things! That's profiling!" },
        ],
      },
      w8_start: {
        id: 'w8_start',
        label: 'WAVE 08',
        lines: [
          { speaker: 'COS', text: 'Martian gale strong. Tie down the printer.' },
          { speaker: 'INS', text: 'Approved. First sensible memo today.' },
        ],
      },
      w9_start: {
        id: 'w9_start',
        label: 'WAVE 09',
        lines: [
          { speaker: 'HR', text: 'Every gauge just pegged past eleven.' },
          { speaker: 'INS', text: "My calculator literally says 'RUN.'" },
        ],
      },
      w10_boss_spawn: {
        id: 'w10_boss_spawn',
        label: 'ENCORE',
        lines: [
          { speaker: 'INS', text: 'Re-audit! Brought my red pen and heavy vest!' },
          { speaker: 'DIR', text: 'Hide the gold tape! Nobody breathe!' },
        ],
      },
    },
    endingStamp: 'CLAIM DENIED | VAULT UNSEALED: REEL-00',
    sideBStamp: 'RE-AUDIT COMPLETE | STILL NO DENTAL',
    nextTapeId: 'tape_05',
    nextTapeTeaser: 'Final File: You were never supposed to open the Gold Master Case.',
  },

  {
    id: 'tape_05',
    serial: 'DL-79-00',
    spineLabel: 'TAPE 05: REEL-00',
    title: 'REEL-00: THE EXIT INTERVIEW',
    tagline: 'One song holds the desert together. Someone pressed rewind.',
    synopsis:
      "Inside the gold vault waits the truth: Reel-00 isn't aliens or spies, it's a 1972 tax-shelter synth jingle that legally keeps Outpost Dustline existing — stop the song and everyone's pension and parking spot vanish. Naturally, Director Vance steals the Gold Master Tape anyway for a solo comeback concert. Now the whole chaotic crew cheers from the bunker as you fight to keep the jingle spinning, or face Monday's paperwork.",
    coverColor: '#cfa352',
    coverBg: '#23201c',
    accentStripe: '#c23b2b',
    coverSvg: COVER_SVGS.tape_05,
    mapId: 'dustline',
    bossAtmosphereShift: 'sandstorm',
    fogDensityMult: 1.15,
    unlock: { sideACount: 2, cost: 350, adTrial: true },
    waveTwist: {
      rusherWeight: 1.35,
      marksmanWeight: 1.35,
      heavyWeight: 1.45,
      earlyHeavyWave: 3,
      waveSizeDelta: 1,
    },
    dropWeights: {
      bonusChance: 0.20,
      ammo: 0.24,
      medkit: 0.20,
      double_pts: 0.28,
      insta_kill: 0.28,
    },
    boss: {
      name: 'ARCHIVIST VANCE [GOLD MASTER]',
      encoreName: 'THE RE-RUN',
      skinId: 'gold_master_tape',
      hpMult: 1.46,
      speedMult: 1.15,
      encoreHpMult: 1.3,
      encoreSpeedMult: 1.2,
      bossTint: 0xff2233,
    },
    perkMemos: {
      1: 'MEMO: Do NOT use the load-bearing tape for karaoke.',
      2: 'MEMO: Accounting earns overtime on Fridays. Stay alert.',
      3: 'MEMO: Milk crates are now standard executive furniture.',
      4: 'MEMO: Bridge sections void all structural warranties.',
      5: 'MEMO: Auto-reverse engages regardless of HR consent.',
      6: 'MEMO: Side B pensions vest in never-never-uary.',
      7: 'MEMO: Applause from the courtyard is legally binding.',
      8: 'MEMO: Monochrome Mono audio is a feature, not a bug.',
      9: 'MEMO: Disregard all stickers referencing TAPE 06.',
      loop: [
        'MEMO: Congratulations! You are permanently on probation.',
        'MEMO: Stopping the reel forfeits your parking decal.',
        'MEMO: First pressing only. Do not fold, bend, or unplug.',
      ],
    },
    beats: {
      w1_start: {
        id: 'w1_start',
        label: 'WAVE 01',
        lines: [
          { speaker: 'HR', text: "Reel-00's case is open. Don't scratch it." },
          { speaker: 'DIR', text: 'Too late! Checked it for karaoke night!' },
        ],
      },
      w1_mid: {
        id: 'w1_mid',
        label: 'MID-WAVE',
        lines: [
          { speaker: 'INT', text: "It's literally just a four-minute synth jingle!" },
          { speaker: 'INS', text: 'Correct. Legally, that jingle is the building.' },
        ],
      },
      w1_clear: {
        id: 'w1_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'COS', text: 'So... no secret moon base?' },
          { speaker: 'HR', text: 'Just a 1972 tax loophole with great bass.' },
        ],
      },
      w2_start: {
        id: 'w2_start',
        label: 'WAVE 02',
        lines: [
          { speaker: 'DIR', text: 'Every department wants it! Even Accounting!' },
          { speaker: 'INS', text: 'Accounting gets Friday overtime. They are ferocious.' },
        ],
      },
      w2_clear: {
        id: 'w2_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'INT', text: 'The whole desert shakes on the chorus.' },
          { speaker: 'HR', text: "Of course. We're insured as a music festival." },
        ],
      },
      w3_start: {
        id: 'w3_start',
        label: 'WAVE 03',
        lines: [
          { speaker: 'COS', text: 'Final log: staying for the drum machine.' },
          { speaker: 'COS', text: "Wait — they're clapping loudly in Russian!" },
        ],
      },
      w3_clear: {
        id: 'w3_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'DIR', text: 'Paused it once. My chair vanished six seconds.' },
          { speaker: 'HR', text: 'Explains the two milk crates.' },
        ],
      },
      w4_start: {
        id: 'w4_start',
        label: 'WAVE 04',
        lines: [
          { speaker: 'INS', text: 'Atmosphere redlining. Entering bridge section.' },
          { speaker: 'INT', text: "Putting 'Survived a Bridge' on my resume!" },
        ],
      },
      w4_clear: {
        id: 'w4_clear',
        label: 'CLEAR',
        lines: [
          { speaker: 'DIR', text: 'If the base dissolves, I go out in gold!' },
          { speaker: 'HR', text: "Vance, no! Don't put on the deed!" },
        ],
      },
      w5_boss_spawn: {
        id: 'w5_boss_spawn',
        label: 'BOSS',
        lines: [
          { speaker: 'DIR', text: 'BEHOLD! FIRST PRESSING! DO NOT FOLD!' },
          { speaker: 'INS', text: "He's wearing the building's deed. Recover it." },
        ],
      },
      w5_boss_50: {
        id: 'w5_boss_50',
        label: '50% HP',
        lines: [
          { speaker: 'DIR', text: "Stop scuffing the gold! That's archival dignity!" },
          { speaker: 'COS', text: 'Not even bubble-domed! Poser!' },
        ],
      },
      w5_boss_20: {
        id: 'w5_boss_20',
        label: 'CRITICAL',
        lines: [
          { speaker: 'DIR', text: 'If I lose, who pays the espresso lease?!' },
          { speaker: 'INT', text: 'Honestly? Pretty sure it left town!' },
        ],
      },
      w5_boss_defeat: {
        id: 'w5_boss_defeat',
        label: 'FINALE',
        lines: [
          { speaker: 'HR', text: 'Tape stopped... check everything. Still here.' },
          { speaker: 'INS', text: "Weird. Deck just blinked 'AUTO-REVERSE.'" },
        ],
      },
      w6_start: {
        id: 'w6_start',
        label: 'SIDE B',
        lines: [
          { speaker: 'INT', text: 'Oops! Flipped to Side B automatically!' },
          { speaker: 'HR', text: "I'm revoking my desk. Going home." },
        ],
      },
      w7_start: {
        id: 'w7_start',
        label: 'WAVE 07',
        lines: [
          { speaker: 'DIR', text: 'Crowd demands an encore! Nobody unplugs me!' },
          { speaker: 'COS', text: 'Double pensions on Side B?' },
        ],
      },
      w8_start: {
        id: 'w8_start',
        label: 'WAVE 08',
        lines: [
          { speaker: 'INS', text: "Reality downgraded to 'Monochrome Mono.'" },
          { speaker: 'INT', text: 'Bassline still slaps, though!' },
        ],
      },
      w9_start: {
        id: 'w9_start',
        label: 'WAVE 09',
        lines: [
          { speaker: 'HR', text: "There's a sticker inside the gold case." },
          { speaker: 'INS', text: "Oh no. 'TAPE 06: COPY OF A COPY.'" },
        ],
      },
      w10_boss_spawn: {
        id: 'w10_boss_spawn',
        label: 'ENCORE',
        lines: [
          { speaker: 'DIR', text: 'Back again! Faster tempo! Louder speakers! Worse coffee!' },
          { speaker: 'HR', text: 'Congrats, Operator. Full-time now. Zero benefits.' },
        ],
      },
    },
    endingStamp: 'REEL-00 CLEARED | STATUS: AUTO-REVERSING',
    sideBStamp: 'PROBATION PERMANENT | ZERO BENEFITS',
    nextTapeId: null,
    nextTapeTeaser: 'Thank you for completing Dustline Ops. Your 90-day probation starts Monday.',
    postCreditsNote: 'Thank you for completing Dustline Ops. Your 90-day probation starts Monday.',
  },
];

export const STORY_TAPES_BY_ID = Object.fromEntries(STORY_TAPES.map((t) => [t.id, t]));

// -----------------------------------------------------------------------------
// 4. Zero-Pause Live Story Scheduler (BanterQueue)
// -----------------------------------------------------------------------------
const BEAT_A_SEC = 2.7;
const BEAT_GAP_SEC = 0.12;
const BEAT_B_SEC = 3.1;

function resolveSpeakerMeta(speakerKey, fallbackAccent) {
  const key = typeof speakerKey === 'string' ? speakerKey.toUpperCase() : '';
  if (STORY_CAST[key]) return STORY_CAST[key];
  return {
    id: key || 'PA',
    badge: (key || 'PA').slice(0, 4),
    name: speakerKey || 'OUTPOST PA',
    color: fallbackAccent || '#e89b2d',
    bgTint: '#ebe2cd',
    voiceProfile: { wave: 'square', freq: 260, sweep: -20, dur: 0.045, gain: 0.08 },
    portraitSvg: null,
  };
}

export class BanterQueue {
  constructor({ onShowBeat = null, onHide = null } = {}) {
    this.onShowBeat = typeof onShowBeat === 'function' ? onShowBeat : null;
    this.onHide = typeof onHide === 'function' ? onHide : null;
    this.queue = [];
    this.active = null;
    this._stepIdx = 0;
    this._phase = 'idle'; // 'idle' | 'showing' | 'gap'
    this._timer = 0;
  }

  enqueueExchange(beat, { priority = 2, tapeId = null } = {}) {
    if (!beat || !Array.isArray(beat.lines) || beat.lines.length === 0) return false;
    const item = {
      priority,
      tapeId,
      beatId: beat.id || null,
      label: beat.label || null,
      isExchange: beat.lines.length > 1,
      lines: beat.lines.map((ln, idx) => {
        const meta = resolveSpeakerMeta(ln.speaker, ln.accent);
        return {
          speaker: meta.id,
          name: meta.name,
          badge: ln.badge || meta.badge,
          color: ln.accent || meta.color,
          bgTint: meta.bgTint,
          voiceProfile: meta.voiceProfile,
          portraitSvg: meta.portraitSvg,
          text: ln.text || '',
          durationSec:
            typeof ln.durationMs === 'number'
              ? Math.max(0.8, ln.durationMs / 1000)
              : idx === 0 && beat.lines.length > 1
                ? BEAT_A_SEC
                : BEAT_B_SEC,
        };
      }),
    };
    return this._enqueue(item);
  }

  enqueueLine({
    speaker = 'HR',
    text = '',
    accent = null,
    priority = 1,
    durationMs = 3000,
    badge = null,
    voiceProfile = null,
    tapeId = null,
    beatId = null,
    label = null,
  } = {}) {
    if (!text) return false;
    const meta = resolveSpeakerMeta(speaker, accent);
    const item = {
      priority,
      tapeId,
      beatId,
      label,
      isExchange: false,
      lines: [
        {
          speaker: meta.id,
          name: meta.name,
          badge: badge || meta.badge,
          color: accent || meta.color,
          bgTint: meta.bgTint,
          voiceProfile: voiceProfile || meta.voiceProfile,
          portraitSvg: meta.portraitSvg,
          text,
          durationSec: Math.max(0.8, durationMs / 1000),
        },
      ],
    };
    return this._enqueue(item);
  }

  _enqueue(item) {
    const p = item.priority;

    // Idle queue ALWAYS starts immediately for any priority (0, 1, 2, 3)
    if (!this.active) {
      this._startItem(item);
      return true;
    }

    // P0 drops if anything is currently playing or queued
    if (p === 0) {
      return false;
    }

    // P3 preempts active P0/P1/P2 immediately and drops queued P0/P1
    if (p >= 3) {
      this.queue = this.queue.filter((q) => q.priority >= 2);
      if (this.active.priority < 3) {
        this._startItem(item);
      } else {
        this.queue.push(item);
      }
      return true;
    }

    // P2 preempts active P0/P1 immediately, drops queued P0, queues FIFO behind P2/P3
    if (p === 2) {
      this.queue = this.queue.filter((q) => q.priority >= 1);
      if (this.active.priority < 2) {
        this._startItem(item);
      } else {
        this.queue.push(item);
      }
      return true;
    }

    // P1 replaces queued P0; preempts active P0 or queues behind P1/P2/P3
    if (p === 1) {
      this.queue = this.queue.filter((q) => q.priority >= 1);
      if (this.active.priority === 0) {
        this._startItem(item);
      } else {
        this.queue.push(item);
      }
      return true;
    }

    return false;
  }

  _startItem(item) {
    this.active = item;
    this._stepIdx = 0;
    this._emitCurrentLine();
  }

  _emitCurrentLine() {
    if (!this.active) return;
    const line = this.active.lines[this._stepIdx];
    this._phase = 'showing';
    this._timer = line.durationSec;
    if (this.onShowBeat) {
      this.onShowBeat({
        speaker: line.speaker,
        name: line.name,
        badge: line.badge,
        color: line.color,
        accent: line.color,
        bgTint: line.bgTint,
        voiceProfile: line.voiceProfile,
        portraitSvg: line.portraitSvg,
        text: line.text,
        beatIndex: this._stepIdx,
        beatTotal: this.active.lines.length,
        beatId: this.active.beatId,
        tapeId: this.active.tapeId,
        label: this.active.label,
        priority: this.active.priority,
        isExchange: this.active.isExchange,
        durationMs: Math.round(line.durationSec * 1000),
      });
    }
  }

  update(dt) {
    if (!this.active) {
      if (this.queue.length > 0) {
        this._startItem(this.queue.shift());
      }
      return;
    }
    const safeDt = Math.max(0, Number(dt) || 0);
    this._timer -= safeDt;
    if (this._timer > 0) return;

    if (this._phase === 'showing') {
      if (this._stepIdx + 1 < this.active.lines.length) {
        this._phase = 'gap';
        this._timer = BEAT_GAP_SEC;
        return;
      }
      // Exchange complete -> play next queued item or hide
      if (this.queue.length > 0) {
        const next = this.queue.shift();
        this._startItem(next);
      } else {
        this.active = null;
        this._phase = 'idle';
        this._stepIdx = 0;
        if (this.onHide) this.onHide();
      }
      return;
    }

    if (this._phase === 'gap') {
      this._stepIdx += 1;
      this._emitCurrentLine();
    }
  }

  clear() {
    this.queue = [];
    this.active = null;
    this._phase = 'idle';
    this._stepIdx = 0;
    this._timer = 0;
    if (this.onHide) this.onHide();
  }

  getState() {
    return {
      activeBeatId: this.active?.beatId || null,
      phase: this._phase,
      stepIdx: this._stepIdx,
      queued: this.queue.length,
    };
  }
}

// -----------------------------------------------------------------------------
// 5. Wave Composition & Unlock Rule Helpers
// -----------------------------------------------------------------------------
export function buildTapeWaveComposition(waveNumber, tapeConfig, fallbackFn) {
  const base = typeof fallbackFn === 'function' ? fallbackFn(waveNumber) : [];
  if (!tapeConfig || !tapeConfig.waveTwist) return base;

  const {
    rusherWeight = 1.0,
    marksmanWeight = 1.0,
    heavyWeight = 1.0,
    earlyHeavyWave = 4,
    waveSizeDelta = 0,
  } = tapeConfig.waveTwist;

  const isBossWave = waveNumber % 5 === 0;
  const nonBoss = base.filter((t) => t !== 'boss');
  const bossSlots = base.filter((t) => t === 'boss');

  // Weighted replacement pool based on wave unlock schedule + tape personality
  const weights = [
    { id: 'rifleman', w: 1.0 },
    { id: 'rusher', w: waveNumber >= 2 ? rusherWeight : rusherWeight * 0.45 },
    { id: 'marksman', w: waveNumber >= 2 ? marksmanWeight : marksmanWeight * 0.3 },
    { id: 'heavy', w: waveNumber >= earlyHeavyWave ? heavyWeight : 0 },
  ].filter((x) => x.w > 0);

  const totalW = weights.reduce((acc, x) => acc + x.w, 0);
  const pickRole = (idx) => {
    // Deterministic pseudo-random per wave/tape/slot so balance stays repeatable
    const seed = Math.sin(waveNumber * 31.7 + idx * 17.3 + (tapeConfig.id?.charCodeAt(6) || 1) * 9.1) * 43758.5453;
    const r = (seed - Math.floor(seed)) * totalW;
    let acc = 0;
    for (const item of weights) {
      acc += item.w;
      if (r <= acc) return item.id;
    }
    return 'rifleman';
  };

  const targetCount = Math.max(4, nonBoss.length + waveSizeDelta);
  const result = [];
  for (let i = 0; i < targetCount; i++) {
    // Preserve early intro heavies on heavy-themed tapes
    if (i === targetCount - 1 && waveNumber >= earlyHeavyWave && heavyWeight >= 1.4 && !result.includes('heavy')) {
      result.push('heavy');
    } else {
      result.push(pickRole(i));
    }
  }

  if (isBossWave) {
    result.push(...(bossSlots.length > 0 ? bossSlots : ['boss']));
  }
  return result;
}

export function isTapeUnlockedByRules(tape, storyProgress) {
  if (!tape) return false;
  const unlock = tape.unlock || {};
  if (unlock.free) return true;
  if (!storyProgress) return false;

  if (Array.isArray(storyProgress.unlockedTapes) && storyProgress.unlockedTapes.includes(tape.id)) {
    return true;
  }

  const tapesMap = storyProgress.tapes || {};

  if (typeof unlock.prevAnyWave === 'number' && Array.isArray(unlock.prevIds)) {
    const met = unlock.prevIds.some((pid) => (tapesMap[pid]?.bestWave || 0) >= unlock.prevAnyWave);
    if (met) return true;
  }

  if (typeof unlock.sideACount === 'number' && unlock.sideACount > 0) {
    const cleared = Object.values(tapesMap).filter((st) => st && st.completedSideA).length;
    if (cleared >= unlock.sideACount) return true;
  }

  return false;
}
