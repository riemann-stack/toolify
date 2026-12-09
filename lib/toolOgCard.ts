/* 도구별 공유 미리보기 이미지 그림(2026-12, 영수증형) — 서버 전용, 빌드 때 app/og/tools/[cat]/[slug]/route.ts가 부른다.
   분야 옅은 색 바탕 위로 종이 영수증이 내려온 모양: 머리(분야 아이콘·분야 이름 | Youtil 로고) / 도구 이름 / 설명 두 줄 /
   '로그인 없이 바로 계산'·youtil.kr / 아래 끝 톱니. 값(이름·색)은 lib/toolOgImage.ts toolOgSpec — 여기에 색을 적지 않는다.
   ─ 배치·글자 크기·고정 문구를 바꾸면 lib/toolOgImage.ts TOOL_OG_REV를 올린다(공유 주소의 ?v=가 바뀜).
   ─ 글꼴은 저장소의 assets/og-fonts(빌드에 네트워크가 필요 없다): IBM Plex Sans KR 500·700(WOFF 원본) + DM Mono 500 +
     Plex에 없는 글자(한자·그리스 문자 등)만 담은 보충 글꼴 + 상형문자 이름 변환기 결과 카드용 상형문자 부분 글꼴
     (둘 다 scripts/build-og-fonts.mts가 만든다 — 없으면 건너뜀). */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement as h, type ReactElement } from 'react'
import { ImageResponse } from 'next/og'
import { readFont, type FontInfo } from './fontTables'
import { TOOL_ICON_PATHS } from './toolIconPaths'
import { TOOL_OG_FIXED, TOOL_OG_SIZE, toolOgSpec, type ToolOgColors, type ToolOgSpec } from './toolOgImage'

export const OG_FONT_DIR = join(process.cwd(), 'assets', 'og-fonts')

/** 이미지 생성기에 넘길 글꼴(이름이 같은 글꼴끼리는 글자 단위로 이어 쓴다 — Satori는 없는 글자를 다른 글꼴에서 찾는다) */
export const OG_FONT_FILES = [
  { name: 'Plex', file: 'IBMPlexSansKR-Medium.woff', weight: 500 },
  { name: 'Plex', file: 'IBMPlexSansKR-Bold.woff', weight: 700 },
  { name: 'Mono', file: 'DMMono-latin-500.woff', weight: 500 },
  { name: 'Fallback', file: 'NotoSansKR-fallback-500.ttf', weight: 500 },
  { name: 'Fallback', file: 'NotoSansKR-fallback-700.ttf', weight: 700 },
  // 이집트 상형문자 이름 변환기의 결과 카드(큰 값이 상형문자) — 그 도구가 그리는 기호만 담은 부분 글꼴(scripts/build-og-fonts.mts)
  { name: 'Egyptian', file: 'NotoSansEgyptianHieroglyphs-subset.ttf', weight: 500 },
] as const
/** 없으면 건너뛰는 글꼴(보충 글꼴은 Plex에 없는 글자가 있는 굵기에만 생긴다) */
const OPTIONAL_FONTS: ReadonlySet<string> = new Set(['Fallback', 'Egyptian'])

type OgFont = { name: string; data: Buffer; weight: 500 | 700; style: 'normal' }
let fontCache: OgFont[] | null = null

/** 같은 배열을 계속 넘겨 글꼴 해석을 한 번만 하게 한다(결과 미리보기 그림 lib/resultOgCard도 같은 글꼴) */
export function ogFonts(): OgFont[] {
  if (!fontCache) {
    fontCache = OG_FONT_FILES
      .filter(f => !OPTIONAL_FONTS.has(f.name) || existsSync(join(OG_FONT_DIR, f.file)))
      .map(f => ({ name: f.name, data: readFileSync(join(OG_FONT_DIR, f.file)), weight: f.weight, style: 'normal' as const }))
  }
  return fontCache
}

export function ogIcon(name: string, size: number, color: string): ReactElement {
  const paths = TOOL_ICON_PATHS[name] ?? []
  return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' },
    ...paths.map((d, i) => h('path', { key: i, d })))
}

/** 헤더 로고(app/icon.svg와 같은 모양 — 코발트 잉크 칸 + 종이 줄 두 개) */
export function ogLogo(size: number, c: Pick<ToolOgColors, 'accent' | 'bg2'>): ReactElement {
  return h('svg', { width: size, height: size, viewBox: '0 0 28 28' },
    h('rect', { width: 28, height: 28, rx: 8, fill: c.accent }),
    h('rect', { x: 7.5, y: 9.5, width: 13, height: 3, rx: 1.5, fill: c.bg2 }),
    h('rect', { x: 7.5, y: 15.5, width: 8.5, height: 3, rx: 1.5, fill: c.bg2 }))
}

let metricCache: Record<500 | 700, FontInfo[]> | null = null

/** 굵기별 글자 폭 표(Plex → 보충 글꼴 순, 이미지 생성기와 같은 순서) */
function fontInfos(): Record<500 | 700, FontInfo[]> {
  if (!metricCache) {
    const byWeight: Record<500 | 700, FontInfo[]> = { 500: [], 700: [] }
    for (const f of ogFonts()) if (f.name !== 'Mono') byWeight[f.weight].push(readFont(f.data))
    // 보충 글꼴이 한 굵기에만 있으면 다른 굵기도 그것으로 잰다(이미지 생성기도 가까운 굵기로 그린다)
    metricCache = { 500: [...byWeight[500], ...byWeight[700].slice(1)], 700: [...byWeight[700], ...byWeight[500].slice(1)] }
  }
  return metricCache
}

let monoCache: FontInfo | null = null

/** 글자 크기·자간으로 잰 한 줄의 폭(px). 글꼴에 없는 글자는 1em으로 친다.
 *  mono면 숫자 글꼴(DM Mono)을 먼저 보고 없는 글자(한글 등)는 Plex로 — 이미지 생성기가 fontFamily 'Mono'를 그리는 순서 */
export function measurer(weight: 500 | 700, size: number, letterSpacing: number, mono = false): (s: string) => number {
  if (mono && !monoCache) monoCache = readFont(ogFonts().find(f => f.name === 'Mono')!.data)
  const fonts = mono ? [monoCache!, ...fontInfos()[weight]] : fontInfos()[weight]
  return (s: string) => {
    let w = 0
    for (const ch of s) {
      const cp = ch.codePointAt(0)!
      let a: number | undefined
      for (const f of fonts) { a = f.advance(cp); if (a !== undefined) break }
      w += (a ?? 1) * size + letterSpacing
    }
    return w
  }
}

/** 줄 나누기 — 이미지 생성기의 keep-all은 낱말과 문장 부호를 따로 떼어 '화면에 / .'처럼 마침표를 혼자 다음 줄로 보낸다.
 *  ─ 띄어쓰기에서 나눈다(문장 부호는 앞 낱말에 붙음). 낱말 안에서는 '·' '/' ',' 뒤에서만, 줄이 60%도 안 찼을 때 나눈다.
 *  ─ 두 줄인데 마지막 줄이 40%도 안 되면(한 낱말만 남는 등) 띄어쓰기 위치를 다시 골라 두 줄 길이를 맞춘다.
 *  ─ maxLines를 넘으면 마지막 줄을 줄이고 '…'를 붙인다 */
interface Piece { t: string; space: boolean }

export function breakLines(text: string, measure: (s: string) => number, maxWidth: number, maxLines: number): { lines: string[]; clamped: boolean } {
  const ps: Piece[] = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    word.split(/(?<=[·/,])(?=.)/).forEach((part, i) => {
      if (measure(part) <= maxWidth) ps.push({ t: part, space: i === 0 })
      else Array.from(part).forEach((ch, j) => ps.push({ t: ch, space: i === 0 && j === 0 })) // 한 줄보다 긴 조각은 글자에서
    })
  }
  const join = (xs: Piece[]) => xs.map((p, i) => (i > 0 && p.space ? ' ' : '') + p.t).join('')
  const width = (xs: Piece[]) => measure(join(xs))

  const rows: Piece[][] = []
  let cur: Piece[] = []
  for (const p of ps) {
    if (cur.length === 0 || width([...cur, p]) <= maxWidth) { cur.push(p); continue }
    if (!p.space) {
      let k = cur.length - 1
      while (k > 0 && !cur[k].space) k--
      if (k > 0 && width(cur.slice(0, k)) >= maxWidth * 0.6) {
        rows.push(cur.slice(0, k))
        cur = [...cur.slice(k), p]
        while (cur.length > 1 && width(cur) > maxWidth) { rows.push(cur.slice(0, -1)); cur = cur.slice(-1) }
        continue
      }
    }
    rows.push(cur)
    cur = [p]
  }
  if (cur.length) rows.push(cur)

  if (rows.length === 2 && width(rows[1]) < maxWidth * 0.4) {
    let best = -1
    let bestDiff = Infinity
    for (let i = 1; i < ps.length; i++) {
      if (!ps[i].space) continue
      const a = width(ps.slice(0, i))
      const b = width(ps.slice(i))
      if (a <= maxWidth && b <= maxWidth && Math.abs(a - b) < bestDiff) { best = i; bestDiff = Math.abs(a - b) }
    }
    if (best > 0) { rows[0] = ps.slice(0, best); rows[1] = ps.slice(best) }
  }

  const lines = rows.map(r => join(r))
  if (lines.length <= maxLines) return { lines, clamped: false }
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]
  const fits = (x: string) => measure(x + '…') <= maxWidth
  while (!fits(last) && last.includes(' ')) last = last.slice(0, last.lastIndexOf(' '))
  while (!fits(last) && last.length > 1) last = Array.from(last).slice(0, -1).join('')
  kept[maxLines - 1] = last.replace(/[\s.·,/+\-–—:;(]+$/u, '') + '…'
  return { lines: kept, clamped: true }
}

export const CARD_W = 1000

/** 이름·설명 줄 — 영수증 안쪽 폭 888px에서 직접 나눈다(재는 값과 실제 그림의 차이·커닝을 2.5% 여유로 흡수).
 *  이름이 72px 두 줄을 넘으면 60px, 설명은 두 줄(넘으면 '…') */
export function toolOgLayout(s: ToolOgSpec) {
  const inner = (CARD_W - 56 * 2) * 0.975
  let nameSize = 72
  let name = breakLines(s.name, measurer(700, 72, -2.2), inner, 2)
  if (name.clamped) { nameSize = 60; name = breakLines(s.name, measurer(700, 60, -1.8), inner, 2) }
  const desc = breakLines(s.desc, measurer(500, 29, 0), inner, 2)
  return { nameSize, name, desc }
}

export function toolOgElement(s: ToolOgSpec): ReactElement {
  const c = s.colors
  const teeth = 30
  const tw = CARD_W / teeth
  let zig = `M0 0 H${CARD_W} V8`
  for (let i = 0; i < teeth; i++) zig += ` L${(CARD_W - i * tw - tw / 2).toFixed(1)} 26 L${(CARD_W - (i + 1) * tw).toFixed(1)} 8`
  zig += ' Z'
  const { nameSize, name, desc } = toolOgLayout(s)
  const dashed = `3px dashed ${c.border}`

  return h('div', { style: { width: TOOL_OG_SIZE.width, height: TOOL_OG_SIZE.height, display: 'flex', justifyContent: 'center', paddingTop: 46, background: c.soft, fontFamily: 'Plex', color: c.text } },
    h('div', { style: { display: 'flex', flexDirection: 'column', width: CARD_W } },
      h('div', { style: { display: 'flex', flexDirection: 'column', background: c.bg2, borderRadius: '20px 20px 0 0', padding: '40px 56px 34px', boxShadow: `0 24px 40px ${c.shadow}` } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 16, paddingBottom: 26, borderBottom: dashed } },
          h('div', { style: { display: 'flex', width: 64, height: 64, borderRadius: 18, background: c.soft, alignItems: 'center', justifyContent: 'center' } }, ogIcon(s.icon, 38, c.ink)),
          h('span', { style: { fontSize: 26, fontWeight: 700, color: c.ink } }, s.catName),
          h('div', { style: { display: 'flex', marginLeft: 'auto', alignItems: 'center', gap: 10 } },
            ogLogo(36, c),
            h('span', { style: { fontSize: 28, fontWeight: 700 } }, TOOL_OG_FIXED.brand))),
        h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 30, fontSize: nameSize, fontWeight: 700, lineHeight: 1.12, letterSpacing: nameSize === 72 ? -2.2 : -1.8 } },
          ...name.lines.map((l, i) => h('div', { key: i, style: { display: 'flex', whiteSpace: 'nowrap' } }, l))),
        h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 16, fontSize: 29, fontWeight: 500, lineHeight: 1.45, color: c.mutedStrong } },
          ...desc.lines.map((l, i) => h('div', { key: i, style: { display: 'flex', whiteSpace: 'nowrap' } }, l))),
        h('div', { style: { display: 'flex', marginTop: 28, paddingTop: 22, borderTop: dashed, alignItems: 'center' } },
          h('span', { style: { fontSize: 24, fontWeight: 700, color: c.mutedStrong } }, TOOL_OG_FIXED.tagline),
          h('span', { style: { marginLeft: 'auto', fontFamily: 'Mono', fontSize: 26, color: c.accentInk } }, TOOL_OG_FIXED.domain))),
      h('svg', { width: CARD_W, height: 26, viewBox: `0 0 ${CARD_W} 26`, style: { marginTop: -8 } }, h('path', { d: zig, fill: c.bg2 }))))
}

/** 도구 경로의 공유 이미지(PNG 응답) — 레지스트리에 없으면 404 */
export function renderToolOg(path: string): Response {
  const s = toolOgSpec(path)
  if (!s) return new Response('Not found', { status: 404 })
  return new ImageResponse(toolOgElement(s), { ...TOOL_OG_SIZE, fonts: ogFonts() })
}
