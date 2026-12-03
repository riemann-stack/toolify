/* tests/color-alpha.test.mts — 색 문자열 뒤에 16진 알파 두 자리를 붙이지 않는다(2026-12)
   ─ 색이 토큰(`var(--emerald-600)`)이면 `${color}1A`는 `var(--emerald-600)1A` — 잘못된 CSS라 그 선언 전체가 버려져
     옅은 바탕·테두리가 그려지지 않았다(배지·판정 카드 수십 곳). 옅은 색은 color-mix로 만든다:
     `color-mix(in srgb, ${color} 10%, transparent)` — hex 색이어도 결과가 같다.
   ─ style 속성·스타일 객체(background·border·boxShadow…)와 SVG 색 속성만 본다. 단위(`${n}deg`)·색 코드 글자는 해당 없음. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'

const ROOTS = ['app', 'components']
const STYLE_PROP = /^(background|backgroundColor|border|borderColor|border(Top|Bottom|Left|Right)(Color)?|boxShadow|outline|outlineColor|color|fill|stroke|textDecorationColor|textShadow)$/
const SVG_ATTR = new Set(['fill', 'stroke', 'stopColor', 'floodColor', 'lightingColor', 'color'])
const HEX2 = /^[0-9A-Fa-f]{2}(?![0-9A-Za-z])/

function files(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) files(p, out) }
    else if (/\.tsx?$/.test(e.name) && !e.name.endsWith('.d.ts')) out.push(p)
  }
  return out
}

// 이 식이 스타일 값 자리에 있나(가장 가까운 속성 이름으로 판단)
function inStyle(n: ts.Node): boolean {
  for (let p: ts.Node | undefined = n.parent; p; p = p.parent) {
    if (ts.isJsxAttribute(p)) { const a = p.name.getText(); return a === 'style' || SVG_ATTR.has(a) }
    if (ts.isPropertyAssignment(p)) return STYLE_PROP.test(p.name.getText().replace(/['"]/g, ''))
    if (ts.isVariableDeclaration(p) || ts.isReturnStatement(p) || ts.isCallExpression(p)) return false
  }
  return false
}

test('색 뒤에 16진 알파를 붙이지 않는다 — color-mix(in srgb, 색 N%, transparent)를 쓴다', () => {
  const bad: string[] = []
  for (const f of ROOTS.flatMap(r => files(r))) {
    const src = readFileSync(f, 'utf8')
    if (!src.includes('${') && !/\+\s*['"][0-9A-Fa-f]{2}['"]/.test(src)) continue
    const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const at = (n: ts.Node) => `${relative('.', f)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`
    const visit = (n: ts.Node) => {
      if (ts.isTemplateExpression(n)) {
        for (const s of n.templateSpans) if (HEX2.test(s.literal.text) && inStyle(n)) bad.push(`${at(s)} \${${s.expression.getText()}}${s.literal.text.slice(0, 2)}`)
      }
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken && ts.isStringLiteral(n.right) && /^[0-9A-Fa-f]{2}$/.test(n.right.text) && inStyle(n)) {
        bad.push(`${at(n)} ${n.left.getText()} + '${n.right.text}'`)
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }
  assert.deepEqual(bad, [])
})
