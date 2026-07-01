'use client'

import { FigureConfig, SKIN_TONES, HAIR_COLORS, TOP_COLORS } from '@/lib/avatar-figure'
import { AVATAR_PRESETS } from '@/lib/avatar-presets'

// CAP: steep arch (ctrl y=5) so arc stays above face at temples → no forehead gap
const CAP = 'M46,92 C46,5 154,5 154,92 Q128,80 100,76 Q72,80 46,92 Z'
const WIDE_BASE = 'M28,110 C28,26 172,26 172,110 Z'
const DARK = '#1A0E08'
const EL = { cx: 79, cy: 93 }
const ER = { cx: 121, cy: 93 }

function Background({ preset, uid }: { preset: string; uid: string }) {
  const p  = AVATAR_PRESETS.find(x => x.key === preset)
  const bg = p?.bg ?? '#374151'
  if (p?.type === 'gradient') {
    const m    = bg.match(/#([0-9a-fA-F]{6})\s+0%.*?#([0-9a-fA-F]{6})\s+100%/)
    const from = m ? `#${m[1]}` : '#667eea'
    const to   = m ? `#${m[2]}` : '#764ba2'
    return (
      <>
        <defs>
          <linearGradient id={uid} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <rect width="200" height="220" fill={`url(#${uid})`} />
      </>
    )
  }
  return <rect width="200" height="220" fill={bg} />
}

function Sheen({ cx = 94, cy = 52 }: { cx?: number; cy?: number }) {
  return (
    <ellipse cx={cx} cy={cy} rx={20} ry={9}
      fill="rgba(255,255,255,0.11)" transform={`rotate(-12,${cx},${cy})`} />
  )
}

// Long/wavy curtain — drawn before ears
function HairBack({ style, hc }: { style: string; hc: string }) {
  if (style === 'hair-short')
    // Wide dome drawn BEFORE ears so ears appear naturally in front of hair
    return <path d="M36,93 C36,12 164,12 164,93 Z" fill={hc} />
  if (style === 'hair-long')
    return <path d="M28,92 C28,26 172,26 172,92 L180,220 L20,220 Z" fill={hc} />
  if (style === 'hair-wavy')
    return (
      <path
        d="M28,92 C28,26 172,26 172,92 L174,125 Q184,145 170,162 Q156,179 174,198 Q184,212 176,220 L24,220 Q16,212 26,198 Q44,179 30,162 Q16,145 26,125 Z"
        fill={hc}
      />
    )
  return null
}

// Wide dome drawn BEFORE face — sides/top remain visible after face is painted
function HairBase({ style, hc }: { style: string; hc: string }) {
  switch (style) {
    case 'hair-bald':
    case 'hair-long':
    case 'hair-wavy':
    case 'hair-short':
      return null
    case 'hair-afro':
      return (
        <g>
          <ellipse cx="100" cy="42" rx="68" ry="56" fill={hc} />
          <circle cx="36"  cy="80" r="34" fill={hc} />
          <circle cx="164" cy="80" r="34" fill={hc} />
          <circle cx="62"  cy="22" r="28" fill={hc} />
          <circle cx="138" cy="22" r="28" fill={hc} />
          <circle cx="100" cy="10" r="30" fill={hc} />
        </g>
      )
    default:
      return <path d={WIDE_BASE} fill={hc} />
  }
}

// Narrow cap drawn AFTER face — covers forehead strip only
function HairTop({ style, hc }: { style: string; hc: string }) {
  switch (style) {
    case 'hair-bald':
      return null

    case 'hair-short':
      return (
        <g>
          {/*
            Forehead cap drawn AFTER face. Pairs with HairBack dome (drawn before ears)
            which provides the top/side coverage visible behind the ears.
            ctrl y=12 → dome center y≈33, safely above face top y=46 at all x.
            Hairline: center y=80, temples y=92.
          */}
          <path d="M46,92 C46,12 154,12 154,92 Q128,82 100,80 Q72,82 46,92 Z" fill={hc} />
          <Sheen cx={94} cy={44} />
        </g>
      )

    case 'hair-long':
    case 'hair-wavy':
      return (
        <g>
          <path d={CAP} fill={hc} />
          <Sheen />
        </g>
      )

    case 'hair-curly': {
      const sc = 'M46,92 C46,74 50,60 58,52 C60,44 68,36 78,34 C82,28 90,24 100,26 C110,24 118,28 122,34 C132,36 140,44 142,52 C150,60 154,74 154,92 Q128,80 100,76 Q72,80 46,92 Z'
      return (
        <g>
          <path d={sc} fill={hc} />
          <circle cx="60"  cy="56" r="13" fill={hc} />
          <circle cx="78"  cy="40" r="14" fill={hc} />
          <circle cx="100" cy="34" r="16" fill={hc} />
          <circle cx="122" cy="40" r="14" fill={hc} />
          <circle cx="140" cy="56" r="13" fill={hc} />
          <Sheen cx={94} cy={42} />
        </g>
      )
    }

    case 'hair-afro':
      return (
        <g>
          <path d={CAP} fill={hc} />
          <Sheen cx={94} cy={28} />
        </g>
      )

    case 'hair-bun':
      return (
        <g>
          <path d={CAP} fill={hc} />
          <circle cx="100" cy="24" r="26" fill={hc} />
          <ellipse cx="100" cy="34" rx="16" ry="8" fill="rgba(0,0,0,0.18)" />
          <ellipse cx="92"  cy="16" rx="10" ry="6"
            fill="rgba(255,255,255,0.15)" transform="rotate(-10,92,16)" />
          <ellipse cx="100" cy="48" rx="12" ry="5.5" fill="rgba(0,0,0,0.28)" />
          <Sheen cx={94} cy={22} />
        </g>
      )

    case 'hair-buzz':
      // High hairline (center y=84, temples y=90) = close-cropped
      // Same steep ctrl y=5 as CAP — no forehead gap
      return (
        <g>
          <path d="M48,90 C48,5 152,5 152,90 Q128,86 100,84 Q72,86 48,90 Z" fill={hc} />
          <Sheen cx={94} cy={60} />
        </g>
      )

    default:
      return <path d={CAP} fill={hc} />
  }
}

function Eyes({ style, sf }: { style: string; sf: string }) {
  const lid = (cx: number, cy: number) => `M${cx-11},${cy} Q${cx},${cy-13} ${cx+11},${cy}`
  switch (style) {
    case 'eye-round':
      return (
        <>
          <ellipse cx={EL.cx} cy={EL.cy} rx="11" ry="9" fill="white" />
          <ellipse cx={ER.cx} cy={ER.cy} rx="11" ry="9" fill="white" />
          <circle  cx={EL.cx} cy={EL.cy} r="6.5" fill="#3D2B1F" />
          <circle  cx={ER.cx} cy={ER.cy} r="6.5" fill="#3D2B1F" />
          <circle  cx={EL.cx} cy={EL.cy} r="3"   fill={DARK} />
          <circle  cx={ER.cx} cy={ER.cy} r="3"   fill={DARK} />
          <circle  cx={EL.cx+3} cy={EL.cy-3} r="2.2" fill="white" />
          <circle  cx={ER.cx+3} cy={ER.cy-3} r="2.2" fill="white" />
          <path d={lid(EL.cx, EL.cy)} fill="none" stroke={DARK} strokeWidth="2.5" strokeLinecap="round" />
          <path d={lid(ER.cx, ER.cy)} fill="none" stroke={DARK} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )
    case 'eye-almond':
      return (
        <>
          <path d={`M${EL.cx-11},${EL.cy+1} Q${EL.cx},${EL.cy-9} ${EL.cx+11},${EL.cy+1} Q${EL.cx},${EL.cy+6} Z`} fill="white" />
          <path d={`M${ER.cx-11},${ER.cy+1} Q${ER.cx},${ER.cy-9} ${ER.cx+11},${ER.cy+1} Q${ER.cx},${ER.cy+6} Z`} fill="white" />
          <circle cx={EL.cx} cy={EL.cy} r="5"   fill="#3D2B1F" />
          <circle cx={ER.cx} cy={ER.cy} r="5"   fill="#3D2B1F" />
          <circle cx={EL.cx} cy={EL.cy} r="2.4" fill={DARK} />
          <circle cx={ER.cx} cy={ER.cy} r="2.4" fill={DARK} />
          <circle cx={EL.cx+2.5} cy={EL.cy-2.5} r="1.6" fill="white" />
          <circle cx={ER.cx+2.5} cy={ER.cy-2.5} r="1.6" fill="white" />
          <path d={`M${EL.cx-11},${EL.cy+1} Q${EL.cx},${EL.cy-8} ${EL.cx+11},${EL.cy+1}`} fill="none" stroke={DARK} strokeWidth="2.5" strokeLinecap="round" />
          <path d={`M${ER.cx-11},${ER.cy+1} Q${ER.cx},${ER.cy-8} ${ER.cx+11},${ER.cy+1}`} fill="none" stroke={DARK} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )
    case 'eye-wide':
      return (
        <>
          <circle cx={EL.cx} cy={EL.cy} r="10"  fill="white" />
          <circle cx={ER.cx} cy={ER.cy} r="10"  fill="white" />
          <circle cx={EL.cx} cy={EL.cy} r="6.5" fill="#3D2B1F" />
          <circle cx={ER.cx} cy={ER.cy} r="6.5" fill="#3D2B1F" />
          <circle cx={EL.cx} cy={EL.cy} r="3"   fill={DARK} />
          <circle cx={ER.cx} cy={ER.cy} r="3"   fill={DARK} />
          <circle cx={EL.cx+3.5} cy={EL.cy-3.5} r="2.4" fill="white" />
          <circle cx={ER.cx+3.5} cy={ER.cy-3.5} r="2.4" fill="white" />
          <path d={`M${EL.cx-10},${EL.cy} Q${EL.cx},${EL.cy-14} ${EL.cx+10},${EL.cy}`} fill="none" stroke={DARK} strokeWidth="2.6" strokeLinecap="round" />
          <path d={`M${ER.cx-10},${ER.cy} Q${ER.cx},${ER.cy-14} ${ER.cx+10},${ER.cy}`} fill="none" stroke={DARK} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )
    case 'eye-sleepy': {
      const hl = (cx: number, cy: number) => `M${cx-11},${cy+2} Q${cx},${cy-6} ${cx+11},${cy+2}`
      return (
        <>
          <ellipse cx={EL.cx} cy={EL.cy+2} rx="11" ry="7" fill="white" />
          <ellipse cx={ER.cx} cy={ER.cy+2} rx="11" ry="7" fill="white" />
          <circle  cx={EL.cx} cy={EL.cy+2} r="5"   fill="#3D2B1F" />
          <circle  cx={ER.cx} cy={ER.cy+2} r="5"   fill="#3D2B1F" />
          <circle  cx={EL.cx} cy={EL.cy+2} r="2.3" fill={DARK} />
          <circle  cx={ER.cx} cy={ER.cy+2} r="2.3" fill={DARK} />
          <path d={hl(EL.cx, EL.cy)} fill={sf} />
          <path d={hl(ER.cx, ER.cy)} fill={sf} />
          <path d={hl(EL.cx, EL.cy)} fill="none" stroke={DARK} strokeWidth="3" strokeLinecap="round" />
          <path d={hl(ER.cx, ER.cy)} fill="none" stroke={DARK} strokeWidth="3" strokeLinecap="round" />
        </>
      )
    }
    default: return null
  }
}

function Brows({ style, hc }: { style: string; hc: string }) {
  switch (style) {
    case 'brow-arch':
      return (
        <>
          <path d="M67,88 Q79,81 91,86"  fill="none" stroke={hc} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M109,86 Q121,81 133,88" fill="none" stroke={hc} strokeWidth="3.8" strokeLinecap="round" />
        </>
      )
    case 'brow-straight':
      return (
        <>
          <path d="M68,85 Q79,83 91,85"  fill="none" stroke={hc} strokeWidth="3.8" strokeLinecap="round" />
          <path d="M109,85 Q121,83 132,85" fill="none" stroke={hc} strokeWidth="3.8" strokeLinecap="round" />
        </>
      )
    case 'brow-thick':
      return (
        <>
          <path d="M65,90 Q79,82 92,87"  fill="none" stroke={hc} strokeWidth="7" strokeLinecap="round" />
          <path d="M108,87 Q121,82 135,90" fill="none" stroke={hc} strokeWidth="7" strokeLinecap="round" />
        </>
      )
    default: return null
  }
}

function Mouth({ style }: { style: string }) {
  switch (style) {
    case 'mouth-smile':
      return <path d="M85,124 Q100,142 115,124" fill="none" stroke={DARK} strokeWidth="3.2" strokeLinecap="round" />
    case 'mouth-beam':
      return (
        <>
          <path d="M83,122 Q100,142 117,122 L117,133 Q100,152 83,133 Z" fill="white" />
          <path d="M83,122 Q100,142 117,122" fill="none" stroke={DARK} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M83,133 Q100,152 117,133" fill="none" stroke="#C09090" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="100" y1="122" x2="100" y2="133" stroke="#D4A0A0" strokeWidth="1" />
        </>
      )
    case 'mouth-smirk':
      return <path d="M90,132 Q106,140 115,124" fill="none" stroke={DARK} strokeWidth="3.2" strokeLinecap="round" />
    case 'mouth-neutral':
      return <path d="M88,130 L112,130" fill="none" stroke={DARK} strokeWidth="3.2" strokeLinecap="round" />
    default: return null
  }
}

function Beard({ hc }: { hc: string }) {
  return (
    <g>
      {/* Cheek stubble — within face sides at y=124 */}
      <ellipse cx="78"  cy="124" rx="11" ry="7" fill={hc} opacity="0.38" />
      <ellipse cx="122" cy="124" rx="11" ry="7" fill={hc} opacity="0.38" />
      {/* Mustache */}
      <path d="M84,119 Q92,113 100,115 Q108,113 116,119 Q109,124 100,122 Q91,124 84,119 Z" fill={hc} opacity="0.92" />
      {/* Main beard — capped at y=154/157 to stay within face ellipse (bottom y=158) */}
      <path d="M74,132 Q74,150 86,154 Q92,157 100,157 Q108,157 114,154 Q126,150 126,132 Q112,140 100,140 Q88,140 74,132 Z" fill={hc} opacity="0.85" />
    </g>
  )
}

function Glasses({ type }: { type: 'glasses' | 'sunglasses' }) {
  const fc      = type === 'sunglasses' ? '#111'                    : '#2C2C2C'
  const sw      = type === 'sunglasses' ? '2.4'                     : '2.2'
  const lensFill = type === 'sunglasses' ? '#1A1A1A'                : 'rgba(200,230,255,0.15)'
  const lensOp  = type === 'sunglasses' ? 0.92                      : 1
  const sheenOp = type === 'sunglasses' ? 0.18                      : 0.28
  return (
    <>
      <rect x="62"  y="84" width="29" height="18" rx="5.5" fill={lensFill} opacity={lensOp} />
      <rect x="109" y="84" width="29" height="18" rx="5.5" fill={lensFill} opacity={lensOp} />
      <rect x="64"  y="86" width="11" height="3.5" rx="2" fill="white" opacity={sheenOp} />
      <rect x="111" y="86" width="11" height="3.5" rx="2" fill="white" opacity={sheenOp} />
      <rect x="62"  y="84" width="29" height="18" rx="5.5" fill="none" stroke={fc} strokeWidth={sw} />
      <rect x="109" y="84" width="29" height="18" rx="5.5" fill="none" stroke={fc} strokeWidth={sw} />
      <path d="M91,93 Q100,90 109,93"  fill="none" stroke={fc} strokeWidth={sw} />
      <path d="M62,93 Q54,93 46,99"    fill="none" stroke={fc} strokeWidth={sw} strokeLinecap="round" />
      <path d="M138,93 Q146,93 154,99" fill="none" stroke={fc} strokeWidth={sw} strokeLinecap="round" />
    </>
  )
}

interface AvatarFigureProps {
  config:     FigureConfig
  size?:      number
  crop?:      boolean
  className?: string
}

export function AvatarFigure({ config, size = 200, crop = false, className = '' }: AvatarFigureProps) {
  const skin    = SKIN_TONES[config.skinTone]   ?? SKIN_TONES['skin-3']
  const hairCol = HAIR_COLORS[config.hairColor] ?? HAIR_COLORS['hc-brown']
  const topCol  = TOP_COLORS[config.topColor]   ?? TOP_COLORS['top-indigo']
  const sf = skin.face
  const ss = skin.shadow
  const hc = hairCol.fill
  const tc = topCol.fill

  const uid     = `fig-bg-${config.bgPreset}`
  const viewBox = crop ? '8 22 184 184' : '0 0 200 220'
  const height  = crop ? size : size * (220 / 200)

  const glassesVal: 'none' | 'glasses' | 'sunglasses' =
    config.glasses === 'glasses'          ? 'glasses'
    : config.glasses === 'sunglasses'     ? 'sunglasses'
    : (config.glasses as unknown) === true ? 'sunglasses'
    : 'none'

  return (
    <svg viewBox={viewBox} width={size} height={height}
      xmlns="http://www.w3.org/2000/svg" className={className} style={{ display: 'block' }}>

      <Background preset={config.bgPreset} uid={uid} />

      {/* Shirt */}
      <path d="M0,220 L0,190 C0,183 36,172 86,174 L86,220 Z"         fill={tc} />
      <path d="M200,220 L200,190 C200,183 164,172 114,174 L114,220 Z" fill={tc} />
      <rect x="86" y="174" width="28" height="46" fill={tc} />
      <path d="M86,174 Q100,166 114,174" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="2.6" strokeLinecap="round" />

      {/* Hair curtain (long / wavy back) — behind ears */}
      <HairBack style={config.hairStyle} hc={hc} />

      {/* Ears */}
      <ellipse cx="46"  cy="102" rx="9"  ry="13" fill={sf} />
      <ellipse cx="154" cy="102" rx="9"  ry="13" fill={sf} />
      <ellipse cx="46"  cy="102" rx="5"  ry="7.5" fill={ss} opacity="0.28" />
      <ellipse cx="154" cy="102" rx="5"  ry="7.5" fill={ss} opacity="0.28" />

      {/* Hair BASE — wide dome, face paints over center leaving sides visible */}
      <HairBase style={config.hairStyle} hc={hc} />

      {/* Face */}
      <ellipse cx="100" cy="102" rx="52" ry="56" fill={sf} />

      {/* Hair TOP — narrow forehead cap over face */}
      <HairTop style={config.hairStyle} hc={hc} />

      {/* Neck */}
      <rect x="86" y="156" width="28" height="22" rx="4" fill={sf} />

      {/* Nose */}
      <circle cx="95"  cy="114" r="2.4" fill={ss} opacity="0.48" />
      <circle cx="105" cy="114" r="2.4" fill={ss} opacity="0.48" />

      {/* Eyes */}
      <Eyes style={config.eyeStyle} sf={sf} />

      {/* Brows */}
      <Brows style={config.browStyle} hc={hc} />

      {/* Blush */}
      <circle cx="60"  cy="114" r="13" fill="#FF4D6D" opacity="0.11" />
      <circle cx="140" cy="114" r="13" fill="#FF4D6D" opacity="0.11" />

      {/* Beard — before mouth so mouth renders on top */}
      {config.beard && <Beard hc={hc} />}

      {/* Mouth */}
      <Mouth style={config.mouthStyle} />

      {/* Glasses / Sunglasses */}
      {glassesVal !== 'none' && <Glasses type={glassesVal} />}
    </svg>
  )
}
