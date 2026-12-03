/* tests/tool-icons.test.mts — 도구별 선 아이콘(2026-12): 레지스트리 lineIcon ↔ 경로 표 ↔ 스프라이트 ↔ 도구 페이지 제목 아이콘
   ─ 도구마다 다른 그림이어야 한다(같은 분야 아이콘이 줄지어 훑어보기 어려웠던 것을 고친 것)
   ─ 클라이언트 컴포넌트는 경로 표를 import하지 않는다(표 전체가 모든 페이지 번들에 들어가므로 — 스프라이트를 쓴다) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { allTools } from '../lib/tools'
import { TOOL_ICON_PATHS, hasToolIcon } from '../lib/toolIconPaths'
import { buildSprite } from '../scripts/build-tool-icons.mjs'

test('도구마다 선 아이콘이 있고, 표에 있는 이름이다', () => {
  const missing = allTools.filter(t => !hasToolIcon(t.lineIcon)).map(t => `${t.href} → ${t.lineIcon || '(없음)'}`)
  assert.deepEqual(missing, [])
})

test('두 도구가 같은 아이콘을 쓰지 않는다', () => {
  const seen = new Map<string, string>()
  const dup: string[] = []
  for (const t of allTools) {
    const prev = seen.get(t.lineIcon)
    if (prev) dup.push(`${t.lineIcon}: ${prev} · ${t.href}`)
    else seen.set(t.lineIcon, t.href)
  }
  assert.deepEqual(dup, [])
})

test('경로 표에 쓰지 않는 아이콘이 남아 있지 않다', () => {
  const used = new Set(allTools.map(t => t.lineIcon))
  assert.deepEqual(Object.keys(TOOL_ICON_PATHS).filter(n => !used.has(n)), [])
})

test('스프라이트(public/icons/tools.svg)가 경로 표와 같다 — 다르면 npx tsx scripts/build-tool-icons.mts', () => {
  assert.equal(readFileSync('public/icons/tools.svg', 'utf8'), buildSprite())
})

test('도구 페이지 제목 아이콘은 자기 경로를 가리킨다', () => {
  const hrefs = new Set(allTools.map(t => t.href))
  const bad: string[] = []
  for (const cat of readdirSync('app/tools')) {
    const dir = join('app/tools', cat)
    if (!statSync(dir).isDirectory()) continue
    for (const slug of readdirSync(dir)) {
      const page = join(dir, slug, 'page.tsx')
      let src: string
      try { src = readFileSync(page, 'utf8') } catch { continue }
      const m = src.match(/<ToolIconBadge href="([^"]+)" \/>/)
      if (!m) { if (src.includes('<ToolIconBadge')) bad.push(`${page}: href 없음`); continue }
      if (m[1] !== `/tools/${cat}/${slug}` || !hrefs.has(m[1])) bad.push(`${page}: ${m[1]}`)
    }
  }
  assert.deepEqual(bad, [])
})

test("'use client' 파일은 경로 표(ToolIcon·toolIconPaths)를 import하지 않는다", () => {
  const offenders: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) { if (name !== 'node_modules' && !name.startsWith('.')) walk(p); continue }
      if (!/\.(tsx?|mts)$/.test(name)) continue
      const src = readFileSync(p, 'utf8')
      if (!/^\s*(\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*['"]use client['"]/.test(src)) continue
      if (/from ['"][^'"]*(components\/ToolIcon|\/ToolIcon|toolIconPaths)['"]/.test(src)) offenders.push(p)
    }
  }
  walk('app'); walk('components')
  assert.deepEqual(offenders, [])
})
