/* ──────────────────────────────────────────────────────
   color/colorUtils.ts
   사용 영역: HEX/RGB/HSL/HSV/CMYK/HWB/LAB/OKLCH 변환,
            WCAG 대비비, 색맹 시뮬레이션, 팔레트 생성,
            그라디언트 보간, Tailwind 거리 매칭
   ────────────────────────────────────────────────────── */

export type RGB = { r: number; g: number; b: number; a?: number }
export type HSL = { h: number; s: number; l: number; a?: number }
export type HSV = { h: number; s: number; v: number }
export type CMYK = { c: number; m: number; y: number; k: number }
export type HWB = { h: number; w: number; b: number }
export type LAB = { l: number; a: number; b: number }
export type OKLCH = { l: number; c: number; h: number }

/* ───────── 기본 변환 ───────── */
export function hexToRgb(hex: string): RGB | null {
  const s = hex.trim().replace('#', '')
  if (/^[0-9a-fA-F]{3}$/.test(s)) {
    const [r, g, b] = s.split('').map(c => parseInt(c + c, 16))
    return { r, g, b, a: 1 }
  }
  if (/^[0-9a-fA-F]{4}$/.test(s)) {
    const [r, g, b, a] = s.split('').map(c => parseInt(c + c, 16))
    return { r, g, b, a: a / 255 }
  }
  if (/^[0-9a-fA-F]{6}$/.test(s)) {
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16),
      a: 1,
    }
  }
  if (/^[0-9a-fA-F]{8}$/.test(s)) {
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16),
      a: parseInt(s.slice(6, 8), 16) / 255,
    }
  }
  return null
}

const padHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase()

export function rgbToHex(rgb: RGB, includeAlpha = false): string {
  const base = `#${padHex(rgb.r)}${padHex(rgb.g)}${padHex(rgb.b)}`
  if (!includeAlpha) return base
  // HEXA는 알파 100%도 FF로 명시 (8자리 고정)
  return base + padHex((rgb.a ?? 1) * 255)
}

/** 색 입력 파서 — #HEX(3/4/6/8) · rgb()/rgba() · hsl()/hsla() · "r, g, b"
 *  hasAlpha: 입력에 알파 성분이 명시돼 있었는지 (알파 슬라이더 동기화용) */
export function parseColorInput(input: string): { rgb: RGB; hasAlpha: boolean } | null {
  const s = input.trim()
  if (!s) return null

  // HEX
  if (/^#?[0-9a-fA-F]{3,8}$/.test(s)) {
    const digits = s.replace('#', '')
    if (![3, 4, 6, 8].includes(digits.length)) return null
    const rgb = hexToRgb(digits)
    return rgb ? { rgb, hasAlpha: digits.length === 4 || digits.length === 8 } : null
  }

  // rgb() / rgba()
  const rgbMatch = s.match(/^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i)
  if (rgbMatch) {
    const [, r, g, b, a] = rgbMatch
    const chan = (v: string) => Math.max(0, Math.min(255, parseInt(v, 10)))
    let alpha: number | undefined
    if (a !== undefined) {
      alpha = a.endsWith('%') ? parseFloat(a) / 100 : parseFloat(a)
      if (!Number.isFinite(alpha)) return null
      alpha = Math.max(0, Math.min(1, alpha))
    }
    return { rgb: { r: chan(r), g: chan(g), b: chan(b), a: alpha ?? 1 }, hasAlpha: alpha !== undefined }
  }

  // hsl() / hsla()
  const hslMatch = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/i)
  if (hslMatch) {
    const [, h, sat, l, a] = hslMatch
    let alpha: number | undefined
    if (a !== undefined) {
      alpha = a.endsWith('%') ? parseFloat(a) / 100 : parseFloat(a)
      if (!Number.isFinite(alpha)) return null
      alpha = Math.max(0, Math.min(1, alpha))
    }
    const rgb = hslToRgb({ h: parseFloat(h), s: parseFloat(sat), l: parseFloat(l), a: alpha ?? 1 })
    return { rgb, hasAlpha: alpha !== undefined }
  }

  // "r, g, b" 십진 트리플
  const tripleMatch = s.match(/^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/)
  if (tripleMatch) {
    const chan = (v: string) => Math.max(0, Math.min(255, parseInt(v, 10)))
    return { rgb: { r: chan(tripleMatch[1]), g: chan(tripleMatch[2]), b: chan(tripleMatch[3]), a: 1 }, hasAlpha: false }
  }

  return null
}

export function rgbToHsl(rgb: RGB): HSL {
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
      case g: h = ((b - r) / d + 2) / 6; break
      case b: h = ((r - g) / d + 4) / 6; break
    }
  }
  // 359.5° 이상은 반올림 시 360이 되므로 0으로 접음 (hsl(360, …) 표기 방지)
  return { h: Math.round(h * 360) % 360, s: Math.round(s * 100), l: Math.round(l * 100), a: rgb.a }
}

export function hslToRgb(hsl: HSL): RGB {
  const h = ((hsl.h % 360) + 360) % 360 / 360
  const s = Math.max(0, Math.min(100, hsl.s)) / 100
  const l = Math.max(0, Math.min(100, hsl.l)) / 100
  let r: number, g: number, b: number
  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1 / 3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1 / 3)
  }
  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255), a: hsl.a }
}

export function rgbToHsv(rgb: RGB): HSV {
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const v = max
  const d = max - min
  const s = max === 0 ? 0 : d / max
  let h = 0
  if (max !== min) {
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break
      case g: h = ((b - r) / d + 2) / 6; break
      case b: h = ((r - g) / d + 4) / 6; break
    }
  }
  return { h: Math.round(h * 360) % 360, s: Math.round(s * 100), v: Math.round(v * 100) }
}

export function rgbToCmyk(rgb: RGB): CMYK {
  const rN = rgb.r / 255, gN = rgb.g / 255, bN = rgb.b / 255
  const k = 1 - Math.max(rN, gN, bN)
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 }
  return {
    c: Math.round(((1 - rN - k) / (1 - k)) * 100),
    m: Math.round(((1 - gN - k) / (1 - k)) * 100),
    y: Math.round(((1 - bN - k) / (1 - k)) * 100),
    k: Math.round(k * 100),
  }
}

export function rgbToHwb(rgb: RGB): HWB {
  const hsl = rgbToHsl(rgb)
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255
  const w = Math.min(r, g, b)
  const bk = 1 - Math.max(r, g, b)
  return { h: hsl.h, w: Math.round(w * 100), b: Math.round(bk * 100) }
}

/* ───────── sRGB <-> linear <-> XYZ ───────── */
const srgbToLinear = (v: number) => {
  const c = Math.max(0, Math.min(255, v)) / 255 // 범위 밖 입력의 NaN 전파 방지
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

const linearToSrgb = (v: number) => {
  const c = Math.max(0, Math.min(1, v)) // 클램프는 선형 공간에서 (시뮬레이션 행렬에 음수 계수 존재)
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055))
}

/* ───────── LAB — CSS Color 4 기준 (D50, Bradford 순응) ─────────
 * CSS lab() 함수는 D50 백색점 기준 Lab을 기대한다.
 * sRGB(D65)를 그대로 D65 Lab으로 계산해 lab()에 붙이면 다른 색이 되므로,
 * CSS Color 4 스펙의 Bradford 순응 행렬(sRGB linear → XYZ D50)을 사용. */
function rgbToXyzD50(rgb: RGB): { x: number; y: number; z: number } {
  const r = srgbToLinear(rgb.r), g = srgbToLinear(rgb.g), b = srgbToLinear(rgb.b)
  const x = r * 0.4360747 + g * 0.3850649 + b * 0.1430804
  const y = r * 0.2225045 + g * 0.7168786 + b * 0.0606169
  const z = r * 0.0139322 + g * 0.0971045 + b * 0.7141733
  return { x, y, z }
}

export function rgbToLab(rgb: RGB): LAB {
  const { x, y, z } = rgbToXyzD50(rgb)
  // D50 white reference
  const Xn = 0.96422, Yn = 1.0, Zn = 0.82521
  const f = (t: number) => t > 0.008856 ? Math.cbrt(t) : (7.787 * t + 16 / 116)
  const fx = f(x / Xn), fy = f(y / Yn), fz = f(z / Zn)
  return {
    l: Math.round((116 * fy - 16) * 10) / 10,
    a: Math.round((500 * (fx - fy)) * 10) / 10,
    b: Math.round((200 * (fy - fz)) * 10) / 10,
  }
}

/* ───────── OKLCH (CSS Color 4) ───────── */
function rgbToOklab(rgb: RGB): { L: number; a: number; b: number } {
  // sRGB → linear
  const r = srgbToLinear(rgb.r)
  const g = srgbToLinear(rgb.g)
  const b = srgbToLinear(rgb.b)

  // linear sRGB → LMS (per Björn Ottosson / CSS Color 4)
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b

  const l_ = Math.cbrt(l)
  const m_ = Math.cbrt(m)
  const s_ = Math.cbrt(s)

  return {
    L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
  }
}

export function rgbToOklch(rgb: RGB): OKLCH {
  const { L, a, b } = rgbToOklab(rgb)
  const c = Math.sqrt(a * a + b * b)
  let h = (Math.atan2(b, a) * 180) / Math.PI
  if (h < 0) h += 360
  // 무채색(표시 채도 0.000)은 hue가 부동소수 잡음이라 의미 없음 — 0으로 고정 (흰색 oklch(100% 0 89.9) 방지)
  if (c < 0.0005) h = 0
  return {
    l: Math.round(L * 1000) / 10, // %로 표시
    c: Math.round(c * 1000) / 1000,
    h: (Math.round(h * 10) / 10) % 360,
  }
}

/* ───────── WCAG 휘도·대비비 ───────── */
export function relativeLuminance(rgb: RGB): number {
  const r = srgbToLinear(rgb.r)
  const g = srgbToLinear(rgb.g)
  const b = srgbToLinear(rgb.b)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: RGB, b: RGB): number {
  const l1 = relativeLuminance(a)
  const l2 = relativeLuminance(b)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

/** 견본 색 위에 쓸 글자 — 검정·흰색 중 WCAG 대비가 큰 쪽(밝기 근사 YIQ는 청록·주황 중간 톤에서 흰 글자 3:1대를 골랐다) */
export function readableTextOn(rgb: RGB): '#000' | '#FFF' {
  const l = relativeLuminance(rgb)
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#000' : '#FFF'
}

/** 대비비 표시용 — 소수 둘째 자리에서 내림.
 *  판정(wcagGrade)은 원값 기준이라 반올림 표시하면 4.4994가 "4.50 : 1"인데 AA 미달로 보이는 모순이 생김.
 *  (판정을 표시값에 맞추면 4.495가 통과돼 WCAG 임계값을 어기므로 표시 쪽을 내림으로 맞춤) */
export function fmtRatio(ratio: number): string {
  return (Math.floor(ratio * 100 + 1e-9) / 100).toFixed(2)
}

export type WCAGGrade = {
  ratio: number
  aaa_normal: boolean
  aa_normal:  boolean
  aaa_large:  boolean
  aa_large:   boolean
  ui:         boolean
  level:      'AAA' | 'AA' | 'AA Large' | 'Fail'
}
export function wcagGrade(ratio: number): WCAGGrade {
  const aaa_normal = ratio >= 7
  const aa_normal  = ratio >= 4.5
  const aaa_large  = ratio >= 4.5
  const aa_large   = ratio >= 3
  const ui         = ratio >= 3
  let level: WCAGGrade['level'] = 'Fail'
  if (aaa_normal) level = 'AAA'
  else if (aa_normal) level = 'AA'
  else if (aa_large) level = 'AA Large'
  return { ratio, aaa_normal, aa_normal, aaa_large, aa_large, ui, level }
}

/** 대비비를 만족하도록 텍스트 색상의 명도(L)만 조정.
 *  양방향 탐색(배경 반대 방향 우선) — 어느 방향으로도 못 찾으면 null
 *  (중간 명도 배경에서는 색상·채도를 유지한 채 명도 조정만으로 4.5:1이 불가능할 수 있다). */
export function suggestPassingColor(textRgb: RGB, bgRgb: RGB, target = 4.5): RGB | null {
  const baseHsl = rgbToHsl(textRgb)
  const bgLum = relativeLuminance(bgRgb)
  const dirs = bgLum > 0.5 ? [-1, 1] : [1, -1] // 배경이 밝으면 어두운 쪽부터

  for (const dir of dirs) {
    for (let l = baseHsl.l; l >= 0 && l <= 100; l += dir) {
      const candidate = hslToRgb({ h: baseHsl.h, s: baseHsl.s, l })
      if (contrastRatio(candidate, bgRgb) >= target) return candidate
    }
  }
  return null
}

/* ───────── 색맹 시뮬레이션 ─────────
 * 적용 공간: 선형 RGB (sRGB 감마 디코딩 → 행렬 → 재인코딩).
 *   감마 값에 직접 곱하는 구식 ColorMatrix(colorjack/Coblis V1) 방식은
 *   녹색 계열이 비정상적으로 어두워지는 알려진 오류가 있어 폐기 (daltonlens.org 리뷰).
 * 적·녹색맹: Machado, Oliveira & Fernandes (2009) severity 1.0
 *   https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
 * 청색맹: Brettel, Viénot & Mollon (1997) 이중 평면 — Machado 모델은 tritan을
 *   근사만 제공한다고 저자가 명시하므로 Brettel 사용 (libDaltonLens 파라미터).
 * 전색맹: 선형 Rec.709 휘도 — WCAG relative luminance와 동일 계수라
 *   시뮬레이션 후에도 대비비가 원본과 일치 (간상체 단색시의 근사임). */
export type ColorblindType = 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia'

const CB_MATRICES: Record<Exclude<ColorblindType, 'tritanopia'>, number[][]> = {
  protanopia: [
    [ 0.152286,  1.052583, -0.204868],
    [ 0.114503,  0.786281,  0.099216],
    [-0.003882, -0.048116,  1.051998],
  ],
  deuteranopia: [
    [ 0.367322,  0.860646, -0.227968],
    [ 0.280085,  0.672501,  0.047413],
    [-0.011820,  0.042940,  0.968881],
  ],
  achromatopsia: [
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
  ],
}

const BRETTEL_TRITAN = {
  n:  [0.03901, -0.02788, -0.01113],
  m1: [[ 1.01277, 0.13548, -0.14826],
       [-0.01243, 0.86812,  0.14431],
       [ 0.07589, 0.80500,  0.11911]],
  m2: [[ 0.93678, 0.18979, -0.12657],
       [ 0.06154, 0.81526,  0.12320],
       [-0.37562, 1.12767,  0.24796]],
}

export function simulateColorblind(rgb: RGB, type: ColorblindType): RGB {
  const r = srgbToLinear(rgb.r), g = srgbToLinear(rgb.g), b = srgbToLinear(rgb.b)
  const m = type === 'tritanopia'
    ? (r * BRETTEL_TRITAN.n[0] + g * BRETTEL_TRITAN.n[1] + b * BRETTEL_TRITAN.n[2] >= 0
        ? BRETTEL_TRITAN.m1 : BRETTEL_TRITAN.m2)
    : CB_MATRICES[type]
  return {
    r: linearToSrgb(r * m[0][0] + g * m[0][1] + b * m[0][2]),
    g: linearToSrgb(r * m[1][0] + g * m[1][1] + b * m[1][2]),
    b: linearToSrgb(r * m[2][0] + g * m[2][1] + b * m[2][2]),
  }
}

/* ───────── 팔레트 생성 ───────── */
export function complementary(hsl: HSL): HSL[] {
  return [hsl, { ...hsl, h: (hsl.h + 180) % 360 }]
}
export function analogous(hsl: HSL): HSL[] {
  return [
    { ...hsl, h: (hsl.h - 30 + 360) % 360 },
    hsl,
    { ...hsl, h: (hsl.h + 30) % 360 },
  ]
}
export function triadic(hsl: HSL): HSL[] {
  return [
    hsl,
    { ...hsl, h: (hsl.h + 120) % 360 },
    { ...hsl, h: (hsl.h + 240) % 360 },
  ]
}
export function tetradic(hsl: HSL): HSL[] {
  return [
    hsl,
    { ...hsl, h: (hsl.h + 90) % 360 },
    { ...hsl, h: (hsl.h + 180) % 360 },
    { ...hsl, h: (hsl.h + 270) % 360 },
  ]
}
export function splitComplement(hsl: HSL): HSL[] {
  return [
    hsl,
    { ...hsl, h: (hsl.h + 150) % 360 },
    { ...hsl, h: (hsl.h + 210) % 360 },
  ]
}
export function monochromatic(hsl: HSL, count = 5): HSL[] {
  return Array.from({ length: count }, (_, i) => ({
    ...hsl,
    l: Math.round(15 + (i * 70) / Math.max(1, count - 1)),
  }))
}
export function shades(hsl: HSL, count = 5): HSL[] {
  return Array.from({ length: count }, (_, i) => ({
    ...hsl,
    s: Math.round((hsl.s * (count - i)) / count),
  }))
}

/** Tailwind 11단계 (50/100/.../900/950) */
export function tailwindScale(hsl: HSL): { shade: number; rgb: RGB; hex: string }[] {
  // 베이스 hue 유지, lightness 단계, 채도 미세 조정
  const targets: Array<[number, number, number]> = [
    // [shade, l, satMul]
    [50,  97, 0.5],
    [100, 94, 0.65],
    [200, 86, 0.75],
    [300, 76, 0.85],
    [400, 66, 0.95],
    [500, 50, 1.0],   // base lightness fixed at 50
    [600, 42, 1.0],
    [700, 34, 0.95],
    [800, 26, 0.9],
    [900, 18, 0.85],
    [950, 10, 0.8],
  ]
  return targets.map(([shade, l, mul]) => {
    const sat = Math.max(0, Math.min(100, hsl.s * mul))
    const rgb = hslToRgb({ h: hsl.h, s: sat, l })
    return { shade, rgb, hex: rgbToHex(rgb) }
  })
}

/* ───────── lighten·darken ───────── */
export function lighten(hsl: HSL, percent: number): HSL {
  return { ...hsl, l: Math.max(0, Math.min(100, hsl.l + percent)) }
}
export function darken(hsl: HSL, percent: number): HSL {
  return { ...hsl, l: Math.max(0, Math.min(100, hsl.l - percent)) }
}
export function desaturate(hsl: HSL, percent: number): HSL {
  return { ...hsl, s: Math.max(0, Math.min(100, hsl.s - percent)) }
}

/* ───────── 그라디언트 ───────── */
export function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t),
  }
}

export type GradientStop = { hex: string; pos: number /* 0~100 */ }

export function gradientSteps(stops: GradientStop[], steps: number): RGB[] {
  if (stops.length < 2) {
    const r = stops[0] ? hexToRgb(stops[0].hex) : null
    return r ? [r] : []
  }
  const sorted = [...stops].sort((a, b) => a.pos - b.pos)
  const out: RGB[] = []
  for (let i = 0; i < steps; i++) {
    const t = (i / (steps - 1)) * 100
    // 두 stop 사이 보간
    let prev = sorted[0]
    let next = sorted[sorted.length - 1]
    for (let j = 0; j < sorted.length - 1; j++) {
      if (sorted[j].pos <= t && t <= sorted[j + 1].pos) {
        prev = sorted[j]
        next = sorted[j + 1]
        break
      }
    }
    if (t <= sorted[0].pos) prev = next = sorted[0]
    if (t >= sorted[sorted.length - 1].pos) prev = next = sorted[sorted.length - 1]
    const span = next.pos - prev.pos
    const localT = span === 0 ? 0 : (t - prev.pos) / span
    const a = hexToRgb(prev.hex) || { r: 0, g: 0, b: 0 }
    const b = hexToRgb(next.hex) || { r: 0, g: 0, b: 0 }
    out.push(lerpRgb(a, b, localT))
  }
  return out
}

/* ───────── 한국어 색상 이름 ───────── */
export type ColorName = { name: string; tone: string; family: string; vibe: string }

export function getKoreanColorName(rgb: RGB): ColorName {
  const hsl = rgbToHsl(rgb)
  // HSL 채도는 아주 밝거나 어두운 색에서 과장됨(#FEFFFE → s 100%) — 실제 색 차이(chroma, 0~255)도 함께 봄
  const chroma = Math.max(rgb.r, rgb.g, rgb.b) - Math.min(rgb.r, rgb.g, rgb.b)
  // 아이보리: 매우 밝고 노란 기가 약간 도는 색 (#FFFFF0 등)
  if (hsl.l >= 90 && chroma >= 10 && chroma <= 40 && hsl.h >= 40 && hsl.h <= 70) {
    return { name: '아이보리', tone: '연한', family: 'Neutral', vibe: '부드러움, 따뜻함' }
  }
  // 그레이스케일 / 흑백 처리
  if (hsl.s < 8 || chroma < 10) {
    if (hsl.l >= 95) return { name: '흰색',     tone: '순백',  family: 'Neutral', vibe: '깨끗함, 순수' }
    if (hsl.l >= 85) return { name: '밝은 회색', tone: '연한',  family: 'Neutral', vibe: '차분함, 깔끔함' }
    if (hsl.l >= 65) return { name: '연회색',   tone: '연한',  family: 'Neutral', vibe: '차분함, 단정' }
    if (hsl.l >= 35) return { name: '회색',     tone: '중간',  family: 'Neutral', vibe: '중립, 무난함' }
    if (hsl.l >= 15) return { name: '진회색',   tone: '진한',  family: 'Neutral', vibe: '묵직함, 모던' }
    return                    { name: '검정',     tone: '심연',  family: 'Neutral', vibe: '강렬함, 미니멀' }
  }

  const h = hsl.h
  let family = 'Red'
  let name = '빨강'
  if (h < 15 || h >= 345)        { family = 'Red';     name = '빨강' }
  else if (h < 45)               { family = 'Orange';  name = '주황' }
  else if (h < 70)               { family = 'Yellow';  name = '노랑' }
  else if (h < 100)              { family = 'Lime';    name = '연두' }
  else if (h < 150)              { family = 'Green';   name = '초록' }
  else if (h < 190)              { family = 'Teal';    name = '청록' }
  else if (h < 220)              { family = 'Sky';     name = '하늘색' }
  else if (h < 255)              { family = 'Blue';    name = '파랑' }
  else if (h < 290)              { family = 'Purple';  name = '보라' }
  else if (h < 320)              { family = 'Magenta'; name = '자주' }
  else                            { family = 'Pink';    name = '분홍' }

  // 톤·바이브
  let tone = '보통'
  let vibe = '균형감'
  if (hsl.l >= 80)        { tone = '연한';  vibe = '부드러움, 차분함' }
  else if (hsl.l >= 65)   { tone = '밝은';  vibe = '경쾌함, 청량감' }
  else if (hsl.l >= 40)   { tone = '선명';  vibe = '활기, 생동감' }
  else if (hsl.l >= 25)   { tone = '진한';  vibe = '안정감, 신뢰' }
  else                    { tone = '깊은';  vibe = '묵직함, 고급스러움' }

  if (hsl.s < 35) tone = `채도낮은 ${tone}`

  return { name: `${tone} ${name}`.trim(), tone, family, vibe }
}

/* ───────── 거리 (Tailwind 매칭 등) ───────── */
export function rgbDistance(a: RGB, b: RGB): number {
  return Math.sqrt(
    Math.pow(a.r - b.r, 2) +
    Math.pow(a.g - b.g, 2) +
    Math.pow(a.b - b.b, 2)
  )
}

/* ───────── 포맷 문자열 ───────── */
export function formatHex(rgb: RGB):  string { return rgbToHex(rgb) }
export function formatHexa(rgb: RGB): string { return rgbToHex(rgb, true) }
export function formatRgb(rgb: RGB):  string { return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` }
export function formatRgba(rgb: RGB): string { return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(rgb.a ?? 1).toFixed(2)})` }
export function formatHsl(hsl: HSL):  string { return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` }
export function formatHsla(hsl: HSL): string { return `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${(hsl.a ?? 1).toFixed(2)})` }
export function formatHsv(hsv: HSV):  string { return `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)` }
export function formatCmyk(c: CMYK):  string { return `cmyk(${c.c}%, ${c.m}%, ${c.y}%, ${c.k}%)` }
export function formatHwb(h: HWB):    string { return `hwb(${h.h} ${h.w}% ${h.b}%)` }
export function formatLab(lab: LAB):  string { return `lab(${lab.l} ${lab.a} ${lab.b})` }
export function formatOklch(o: OKLCH):string { return `oklch(${o.l}% ${o.c} ${o.h})` }
