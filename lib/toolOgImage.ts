/* 도구별 공유 미리보기 이미지(og:image, 2026-12) — 주소·설명·그릴 값의 단일 소스. 서버 전용(app/globals.css를 읽는다).
   ─ 그림: app/og/tools/[cat]/[slug]/route.ts가 빌드 때 lib/toolOgCard.ts로 도구마다 한 장씩 그린다(저장소에 PNG를 두지 않음).
   ─ 쓰는 곳: lib/seo.ts buildMetadata(도구 경로면 이 그림, 아니면 사이트 기본 lib/ogImage) · lib/toolMeta.ts 구조화 데이터 image.
   ─ 주소의 ?v= 는 그림에 들어가는 값(이름·설명·분야·아이콘·토큰 색·TOOL_OG_REV)의 해시 — 값이 바뀌면 주소가 바뀌어
     카카오톡 등의 이미지 캐시를 피한다. 그림 모양(lib/toolOgCard.ts)을 바꾸면 TOOL_OG_REV를 올린다. */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { categories } from './tools'

/** 그림 모양 판 — lib/toolOgCard.ts의 배치·글자 크기·고정 문구를 바꾸면 올린다(주소가 바뀌어 캐시를 피함) */
export const TOOL_OG_REV = 1
export const TOOL_OG_SIZE = { width: 1200, height: 630 } as const
/** 그림에 들어가는 고정 문구 — 글꼴 확인(scripts/build-og-fonts.mts·테스트)도 이 값을 쓴다 */
export const TOOL_OG_FIXED = { brand: 'Youtil', tagline: '로그인 없이 바로 계산', domain: 'youtil.kr' } as const

export interface ToolOgColors {
  /** 분야 옅은 색 — 바탕·아이콘 칸 */
  soft: string
  /** 분야 잉크 — 아이콘·분야 이름 */
  ink: string
  bg2: string
  text: string
  border: string
  mutedStrong: string
  accent: string
  accentInk: string
  /** 영수증 그림자 — 잉크(--text)를 옅게 */
  shadow: string
}

export interface ToolOgSpec {
  href: string
  cat: string
  slug: string
  name: string
  desc: string
  catName: string
  /** lib/toolIconPaths.ts 아이콘 이름 */
  icon: string
  colors: ToolOgColors
}

let tokenCache: Record<string, string> | null = null

/** app/globals.css :root 토큰(var() 풀어 씀) — 이미지 생성기는 CSS 변수를 모르므로 값으로 넘긴다 */
function token(name: string): string {
  if (!tokenCache) {
    const css = readFileSync(join(process.cwd(), 'app', 'globals.css'), 'utf8')
    const root = css.match(/:root\s*\{[\s\S]*?\n\}/)?.[0]
    if (!root) throw new Error('app/globals.css에서 :root 토큰 블록을 찾지 못함')
    const map: Record<string, string> = {}
    for (const m of root.matchAll(/--([\w-]+):\s*([^;]+);/g)) map[m[1]] = m[2].trim()
    tokenCache = map
  }
  const T = tokenCache
  const resolve = (v: string, depth: number): string =>
    v.replace(/var\(--([\w-]+)\)/g, (_, k: string) => (depth > 8 ? '' : resolve(T[k] ?? '', depth + 1)))
  const v = resolve(T[name] ?? '', 0)
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error(`공유 이미지 토큰 --${name} 값이 6자리 색이 아님: '${v}'`)
  return v
}

function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

export function toolOgColors(catId: string): ToolOgColors {
  const text = token('text')
  return {
    soft: token(`cat-${catId}-soft`),
    ink: token(`cat-${catId}-ink`),
    bg2: token('bg2'),
    text,
    border: token('border'),
    mutedStrong: token('muted-strong'),
    accent: token('accent'),
    accentInk: token('accent-ink'),
    shadow: rgba(text, 0.16),
  }
}

/** 레지스트리 도구의 그릴 값 — /tools/<분야>/<slug> 가 아니거나 레지스트리에 없으면 null */
export function toolOgSpec(path: string): ToolOgSpec | null {
  const m = /^\/tools\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(path)
  if (!m) return null
  for (const c of categories) {
    const t = c.tools.find(x => x.href === path)
    if (t) {
      return { href: t.href, cat: m[1], slug: m[2], name: t.name, desc: t.desc, catName: c.name, icon: t.lineIcon, colors: toolOgColors(c.id) }
    }
  }
  return null
}

/** 빌드 때 그릴 도구 목록(app/og/tools/[cat]/[slug] generateStaticParams) */
export function toolOgParams(): { cat: string; slug: string }[] {
  return categories.flatMap(c => c.tools.map(t => {
    const [, , cat, slug] = t.href.split('/')
    return { cat, slug }
  }))
}

/** og:image 한 장 — 도구 경로가 아니면 null(사이트 기본 그림을 쓴다) */
export function toolOgImage(path: string): { url: string; width: number; height: number; alt: string } | null {
  const s = toolOgSpec(path)
  if (!s) return null
  const v = createHash('sha256')
    .update(JSON.stringify([TOOL_OG_REV, s.name, s.desc, s.catName, s.icon, s.colors, TOOL_OG_FIXED]))
    .digest('hex')
    .slice(0, 10)
  return {
    url: `/og${s.href}?v=${v}`,
    ...TOOL_OG_SIZE,
    alt: `${s.name} — Youtil ${s.catName}. ${TOOL_OG_FIXED.tagline}`,
  }
}
