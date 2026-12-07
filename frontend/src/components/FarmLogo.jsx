// The Farm Manager mark (owner, 7 Dec: "Farm Manager logo new create … should be
// used for app logo as well"). A sprout rising from ploughed rows under a sun,
// on a sage squircle. The SAME drawing is the launcher icon, the favicon
// (public/logo.svg) and the PWA icons — change it here and regenerate those
// (the PNGs are exported from public/logo.svg; see the round-16 note in CLAUDE.md).
//
// variant 'color' — sage tile, white sprout (the app icon).
// variant 'light' — white tile, sage sprout: sits on the sage top bar.

export const LOGO_SAGE = '#8A9A5B'
export const LOGO_SAGE_DARK = '#66763D'
export const LOGO_SUN = '#F2C14E'

export default function FarmLogo({ size = 36, variant = 'color', className = '' }) {
  const light = variant === 'light'
  const ink = light ? LOGO_SAGE_DARK : '#FFFFFF'
  const gid = `fm-g-${variant}`
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="Farm Manager">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light ? '#FFFFFF' : '#A3B46E'} />
          <stop offset="1" stopColor={light ? '#EEF2E2' : LOGO_SAGE_DARK} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${gid})`} />
      <circle cx="16" cy="16" r="5" fill={LOGO_SUN} />
      <path d="M0 47 Q32 35 64 47 V64 H0Z" fill={ink} opacity={light ? 0.14 : 0.2} />
      <path d="M7 55 Q32 45 57 55" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" opacity="0.6" />
      <path d="M3 62 Q32 52 61 62" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" opacity="0.6" />
      <path d="M32 47 V30" fill="none" stroke={ink} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M31 38 C23 38 17 33 17 25 C25 25 31 30 31 38Z" fill={ink} />
      <path d="M33 32 C33 23 39 17 47 17 C47 26 41 32 33 32Z" fill={ink} />
    </svg>
  )
}
