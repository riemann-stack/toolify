/* tests/contrast-tint.test.mts — 옅은 같은 색 바탕 위 글자 대비·글자 하한(2026-12 글자 대비 정리)
   ─ 고른 칩·탭·판정 배지처럼 '반투명 틴트 바탕 + 원시 팔레트 글자'(--orange-600 글자 + 18% 주황 바탕)는 바탕이 글자색 쪽으로
     어두워져 4.5:1이 안 나온다(카드 위 4.1 안팎). 같은 규칙에 틴트 바탕이 있으면 글자는 잉크와 섞는다:
     color: color-mix(in srgb, var(--X) 75%, var(--text)) — 바탕 밑이 카드(--bg2)든 흐린 표면(--bg3)이든 4.5 이상이어야 한다.
   ─ TSX 인라인도 같다: 데이터 색으로 틴트 바탕을 깔면(background: `color-mix(in srgb, ${c} N%, transparent)`)
     글자는 `color-mix(in srgb, ${c} 75%, var(--text))`.
   ─ CSS 글자 크기 하한 13px — SVG 글자(fill이 있는 규칙)와 하단 탭 이름(탭 막대 관례)·장식 아바타(aria-hidden)만 예외.
   ─ 토큰 값은 app/globals.css에서 읽는다(값을 바꾸면 검사도 따라간다). */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/** 이 검사에서 뺀 도구 */
const SKIP_TOOLS = ['circuit-simulator', 'cognitive-test', 'cosmic-calendar', 'fermi-estimate', 'nesin-5grade', 'review-interval', 'climbing-grade', 'golf-distance']
const skip = (p: string) => SKIP_TOOLS.some(s => p.includes(`/${s}/`))

function files(dir: string, ext: RegExp, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) files(p, ext, out) }
    else if (ext.test(e.name)) out.push(p)
  }
  return out
}

/* ── 색 계산 ── */
type RGB = [number, number, number]
const globals = readFileSync('app/globals.css', 'utf8')
const tokenRaw = new Map<string, string>()
for (const m of globals.matchAll(/^\s*--([\w-]+)\s*:\s*([^;]+);/gm)) if (!tokenRaw.has(m[1])) tokenRaw.set(m[1], m[2].trim())
function token(name: string, depth = 0): RGB | null {
  const v = tokenRaw.get(name)
  if (!v || depth > 4) return null
  const hex = /^#([0-9A-Fa-f]{6})$/.exec(v)
  if (hex) return [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16)) as RGB
  const ref = /^var\(--([\w-]+)\)$/.exec(v)
  return ref ? token(ref[1], depth + 1) : null
}
const lin = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const lum = (c: RGB) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2])
const over = (fg: RGB, a: number, bg: RGB): RGB => [0, 1, 2].map(i => fg[i] * a + bg[i] * (1 - a)) as RGB
const ratio = (a: RGB, b: RGB) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const TEXT = token('text')!, UNDER = [token('bg2')!, token('bg3')!]
/** 원시 팔레트(레거시 색) — --red-600·--orange-600… */
const RAW = /^(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{3}$/

/** 글자색 값 → RGB (원시 팔레트 또는 그것을 잉크와 섞은 값만 — 나머지 토큰은 따로 검증된 값이라 보지 않는다) */
function textColor(v: string): RGB | null {
  let m = /^var\(--([\w-]+)\)$/.exec(v)
  if (m && RAW.test(m[1])) return token(m[1])
  m = /^color-mix\(in srgb, var\(--([\w-]+)\) (\d+)%, var\(--text\)\)$/.exec(v)
  if (m && token(m[1])) return over(token(m[1])!, +m[2] / 100, TEXT)
  return null
}
/** 바탕 값 → 반투명 틴트 [색, 알파] (불투명·그림·토큰 바탕은 null) */
function tint(v: string): [RGB, number] | null {
  let m = /rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/.exec(v)
  if (m && +m[4] < 1) return [[+m[1], +m[2], +m[3]], +m[4]]
  m = /color-mix\(in srgb,\s*var\(--([\w-]+)\)\s*([\d.]+)%\s*,\s*transparent\s*\)/.exec(v)
  if (m && token(m[1])) return [token(m[1])!, +m[2] / 100]
  return null
}

/* ── CSS 규칙 ── */
type Rule = { file: string; sel: string; body: string }
const CSS = [...files('app', /\.css$/), ...files('components', /\.css$/)].filter(f => !skip(f))
const RULES: Rule[] = CSS.flatMap(file => {
  const src = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  return [...src.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ file, sel: m[1].trim().split('\n').pop()!.trim(), body: m[2] }))
})
const decl = (body: string, prop: string) => new RegExp(`(?<![-\\w])${prop}\\s*:\\s*([^;]+?)\\s*(?:!important)?\\s*(?:;|$)`).exec(body)?.[1]

test('반투명 틴트 바탕과 원시 팔레트 글자가 한 규칙에 있으면 카드·흐린 표면 위에서 4.5:1 이상', () => {
  const bad: string[] = []
  let n = 0
  for (const r of RULES) {
    const c = decl(r.body, 'color'); const b = decl(r.body, 'background-color') ?? decl(r.body, 'background')
    if (!c || !b) continue
    const fg = textColor(c); const t = tint(b)
    if (!fg || !t) continue
    n++
    const fs = parseFloat(decl(r.body, 'font-size') ?? '0'); const fw = parseInt(decl(r.body, 'font-weight') ?? '400')
    const need = fs >= 24 || (fs >= 18.66 && fw >= 700) ? 3 : 4.5
    const worst = Math.min(...UNDER.map(u => ratio(fg, over(t[0], t[1], u))))
    if (worst < need) bad.push(`${r.file} ${r.sel} — ${worst.toFixed(2)} (글자를 color-mix(in srgb, ${c} 75%, var(--text))로)`)
  }
  assert.ok(n > 300, `검사한 규칙이 너무 적다(${n}) — 규칙 읽기가 깨졌나`)
  assert.deepEqual(bad, [])
})

test('TSX 인라인 — 데이터 색 틴트 바탕 위 같은 색 글자는 잉크와 섞는다', () => {
  const TSX = [...files('app', /\.tsx$/), ...files('components', /\.tsx$/)].filter(f => !skip(f))
  const bad: string[] = []
  for (const f of TSX) {
    const src = readFileSync(f, 'utf8')
    for (const m of src.matchAll(/style=\{\{([\s\S]*?)\}\}/g)) {
      const body = m[1]
      const t = /background(?:Color)?:\s*`color-mix\(in srgb, \$\{([^}]+)\} \d+%, transparent\)`/.exec(body)
      if (!t) continue
      const c = /(?<![\w-])color:\s*([^,}]+?)\s*(?:,|$)/.exec(body)?.[1]
      if (c && c.trim() === t[1].trim()) bad.push(`${f}:${src.slice(0, m.index).split('\n').length} color: ${c}`)
    }
  }
  assert.deepEqual(bad, [])
})

test('글자에 건 opacity — 글자색 토큰을 흐리게 한 규칙도 카드·흐린 표면 위에서 4.5:1 이상', () => {
  /* --muted 글자는 흐리게 하면 바로 미달(0.85면 흐린 표면 위 4.3) — 힌트·보조 글자는 opacity 없이 --muted로 둔다.
     예외: 끈·지난·끝난·빈·해당 없음 상태(disabled·Past·Done·Checked·Off·Empty·NA·Dim·Blocked·Unavailable·Expired·Other)와
     장식 구분자(…Sep·.dot). 흰 글자(--gray-0)는 진한 바탕 위라 이 검사의 밑바탕(카드·bg3)과 맞지 않아 보지 않는다. */
  const EXEMPT = /(disabled|Disabled|Past|Passed|Done|Checked|Off|Empty|NA|Dim|Dimmed|Blocked|Unavailable|Expired|Other|Sep)\b|\.dot\b|:hover|:active|::placeholder/
  const bad: string[] = []
  let n = 0
  for (const r of RULES) {
    const op = decl(r.body, 'opacity'); const c = decl(r.body, 'color')
    if (!op || !c) continue
    const a = parseFloat(op); const m = /^var\(--([\w-]+)\)$/.exec(c)
    if (!(a > 0 && a < 1) || !m || m[1] === 'gray-0' || EXEMPT.test(r.sel)) continue
    const fg = token(m[1]); if (!fg) continue
    n++
    const worst = Math.min(...UNDER.map(u => ratio(over(fg, a, u), u)))
    if (worst < 4.5) bad.push(`${r.file} ${r.sel} — ${c} × opacity ${a} = ${worst.toFixed(2)} (opacity를 지우거나 0.9 이상으로)`)
  }
  assert.ok(n > 0, '검사한 규칙이 없다 — 규칙 읽기가 깨졌나')
  assert.deepEqual(bad, [])
})

test('CSS 글자 크기 하한 13px — SVG 글자·하단 탭 이름·장식 아바타만 예외', () => {
  const ALLOW = new Set(['components/BottomNav.module.css .tabLabel', 'app/_trust/trust.module.css .metaAvatar'])
  const bad: string[] = []
  for (const r of RULES) {
    const fs = /(?<![-\w])font-size\s*:\s*([\d.]+)px/.exec(r.body)
    if (!fs || +fs[1] >= 13) continue
    if (/(?<![-\w])fill\s*:/.test(r.body)) continue
    if (ALLOW.has(`${r.file} ${r.sel}`)) continue
    bad.push(`${r.file} ${r.sel} — ${fs[1]}px`)
  }
  assert.deepEqual(bad, [])
})
