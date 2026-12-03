/* scripts/build-app-icons.mts — 홈 화면·설치 아이콘과 탭 아이콘(파비콘)을 사이트 색 토큰으로 그린다 (2026-12)
   ─ 그림: 코발트 잉크 바탕 위에 종이 영수증 한 장. 위 두 줄은 헤더 로고의 두 줄(코발트), 그 아래 절취선과 합계 줄(잉크),
     아래 끝은 톱니 — 계산기 결과 영수증(ui-receipt)·공유 이미지(lib/shareCard.ts)와 같은 말이다.
   ─ 탭 아이콘은 헤더 로고 그대로(코발트 둥근 네모 + 두 줄). 16px에서도 또렷하게 16 격자에 맞춰 그린다.
   ─ 색은 app/globals.css 토큰을 그 자리에서 읽는다(새 hex 없음 — 섞은 색은 토큰 두 개의 비율).
   ─ 결과물(전부 이 스크립트가 만든다. 손으로 고치지 않는다):
       public/icon-192.png · public/icon-512.png   매니페스트 'any' — 초타원 모서리, 바깥은 투명
       public/icon-512-maskable.png                매니페스트 'maskable' — 꽉 찬 네모, 그림은 안전 영역(지름 80% 원) 안
       app/apple-icon.png                          아이폰 홈 화면 180×180 — 불투명 네모(모서리는 iOS가 깎는다. 투명하면 검게 칠해짐)
       app/favicon.ico (16·32·48) · app/icon.svg   탭 아이콘
   ─ 실행: npx tsx scripts/build-app-icons.mts   (sharp — next가 함께 설치한다. tests/app-icons.test.mts가 크기·불투명을 확인) */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url))

const css = readFileSync(root('app/globals.css'), 'utf8')
function token(name: string): string {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})\\b`))
  if (!m) throw new Error(`app/globals.css 에서 --${name} 값을 찾지 못했어요`)
  return m[1].toUpperCase()
}
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
/** 토큰 a에서 b 쪽으로 t만큼 섞은 색 */
function mix(a: string, b: string, t: number): string {
  const B = rgb(b)
  return '#' + rgb(a).map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase()
}

const T = {
  accent: token('accent'), // 코발트 잉크
  text: token('text'),     // 잉크
  bg: token('bg'),         // 종이
  bg2: token('bg2'),       // 밝은 종이(카드)
  border: token('border'), // 헤어라인
  faint: token('ink-faint'),
}

const S = 1024 // 그림 좌표계

/** 초타원(n=5) — 아이폰 아이콘처럼 모서리 곡률이 끊기지 않는 둥근 네모 */
function squirclePath(cx: number, cy: number, r: number, n = 5, steps = 720): string {
  const pts: string[] = []
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2
    const c = Math.cos(t), s = Math.sin(t)
    const x = cx + r * Math.sign(c) * Math.abs(c) ** (2 / n)
    const y = cy + r * Math.sign(s) * Math.abs(s) ** (2 / n)
    pts.push(`${x.toFixed(2)} ${y.toFixed(2)}`)
  }
  return `M${pts.join('L')}Z`
}

/** 영수증 종이 — 위는 둥근 모서리, 아래 끝은 톱니(teeth개) */
function receiptPath(x0: number, x1: number, y0: number, yBase: number, teeth: number, depth: number, r: number): string {
  const step = (x1 - x0) / teeth
  let d = `M${x0 + r} ${y0}H${x1 - r}Q${x1} ${y0} ${x1} ${y0 + r}V${yBase}`
  for (let i = 0; i < teeth; i++) {
    const xr = x1 - i * step
    d += `L${(xr - step / 2).toFixed(2)} ${yBase + depth}L${(xr - step).toFixed(2)} ${yBase}`
  }
  return `${d}V${y0 + r}Q${x0} ${y0} ${x0 + r} ${y0}Z`
}

/** 홈 화면 아이콘 SVG — shape: 'square'(꽉 찬 네모) | 'squircle'(바깥 투명), scale: 영수증 크기(가운데 기준) */
export function appIconSvg({ shape, scale = 1 }: { shape: 'square' | 'squircle'; scale?: number }): string {
  const clip = shape === 'squircle' ? `<clipPath id="tile"><path d="${squirclePath(S / 2, S / 2, S / 2)}"/></clipPath>` : ''
  const slip = receiptPath(268, 756, 196, 770, 6, 46, 40)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
<defs>
  <linearGradient id="ink" x1="0" y1="0" x2="0.25" y2="1">
    <stop offset="0" stop-color="${mix(T.accent, T.bg2, 0.02)}"/>
    <stop offset="1" stop-color="${mix(T.accent, T.text, 0.45)}"/>
  </linearGradient>
  <radialGradient id="sheen" cx="0.25" cy="0" r="0.85">
    <stop offset="0" stop-color="${T.bg2}" stop-opacity="0.09"/>
    <stop offset="0.6" stop-color="${T.bg2}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${T.bg2}"/>
    <stop offset="1" stop-color="${mix(T.bg2, T.bg, 0.9)}"/>
  </linearGradient>
  <filter id="lift" x="-30%" y="-30%" width="160%" height="170%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="26"/><feOffset dy="30" result="far"/>
    <feFlood flood-color="${mix(T.text, T.accent, 0.25)}" flood-opacity="0.55"/><feComposite in2="far" operator="in" result="farS"/>
    <feGaussianBlur in="SourceAlpha" stdDeviation="4"/><feOffset dy="6" result="near"/>
    <feFlood flood-color="${T.text}" flood-opacity="0.25"/><feComposite in2="near" operator="in" result="nearS"/>
    <feMerge><feMergeNode in="farS"/><feMergeNode in="nearS"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  ${clip}
</defs>
<g${clip ? ' clip-path="url(#tile)"' : ''}>
  <rect width="${S}" height="${S}" fill="url(#ink)"/>
  <rect width="${S}" height="${S}" fill="url(#sheen)"/>
  <g transform="translate(${S / 2} ${S / 2}) scale(${scale}) translate(${-S / 2} ${-S / 2})">
    <path d="${slip}" fill="url(#paper)" filter="url(#lift)"/>
    <rect x="356" y="300" width="312" height="64" rx="32" fill="${T.accent}"/>
    <rect x="356" y="404" width="204" height="64" rx="32" fill="${T.accent}"/>
    <line x1="347" y1="560" x2="677" y2="560" stroke="${mix(T.border, T.faint, 0.45)}" stroke-width="10" stroke-linecap="round" stroke-dasharray="20 22"/>
    <rect x="476" y="622" width="192" height="64" rx="32" fill="${mix(T.accent, T.text, 0.55)}"/>
  </g>
</g>
</svg>
`
}

/** 탭 아이콘 SVG — 헤더 로고(components/Nav.tsx)를 16 격자에 맞춘 것. px를 주면 그 크기로 래스터용 */
export function faviconSvg(px?: number): string {
  const size = px ? ` width="${px}" height="${px}"` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"${size}>
<rect width="16" height="16" rx="4" fill="${T.accent}"/>
<rect x="4" y="5" width="8" height="2" rx="1" fill="${T.bg2}"/>
<rect x="4" y="9" width="5" height="2" rx="1" fill="${T.bg2}"/>
</svg>
`
}

const png = (svg: string, px: number) =>
  sharp(Buffer.from(svg)).resize(px, px).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()

/** PNG 여러 장을 ICO 하나로 (Vista 이후 ICO는 PNG 그대로 담을 수 있다) */
function ico(images: { px: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + images.length * 16)
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ px, data }, i) => {
    const o = 6 + i * 16
    head.writeUInt8(px >= 256 ? 0 : px, o); head.writeUInt8(px >= 256 ? 0 : px, o + 1)
    head.writeUInt8(0, o + 2); head.writeUInt8(0, o + 3)
    head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6)
    head.writeUInt32LE(data.length, o + 8); head.writeUInt32LE(offset, o + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...images.map(x => x.data)])
}

async function main() {
  const any = appIconSvg({ shape: 'squircle' })
  const full = appIconSvg({ shape: 'square' })
  // maskable: 런처가 원·물방울 등으로 깎아도 영수증이 남도록 안전 영역(반지름 40%) 안으로 줄인다
  const maskable = appIconSvg({ shape: 'square', scale: 0.86 })

  const out: [string, Buffer][] = [
    ['public/icon-192.png', await png(any, 192)],
    ['public/icon-512.png', await png(any, 512)],
    ['public/icon-512-maskable.png', await png(maskable, 512)],
    // 아이폰: 알파 채널 없이(투명 = 검정으로 칠해진다)
    ['app/apple-icon.png', await sharp(Buffer.from(full)).resize(180, 180).flatten({ background: T.accent }).removeAlpha()
      .png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()],
    ['app/favicon.ico', ico(await Promise.all([16, 32, 48].map(async px => ({ px, data: await png(faviconSvg(px), px) }))))],
    ['app/icon.svg', Buffer.from(faviconSvg())],
  ]
  for (const [p, data] of out) {
    writeFileSync(root(p), data)
    console.log(`wrote ${p} (${data.length.toLocaleString()} bytes)`)
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => { console.error(e); process.exit(1) })
}
