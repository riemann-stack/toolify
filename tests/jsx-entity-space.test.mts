/* tests/jsx-entity-space.test.mts — JSX 글 덩어리 맨 앞 띄어쓰기가 빌드에서 사라지지 않게(2026-12-09)
   ─ Next(SWC)는 JSX 글 덩어리가 ① 여러 줄이고 ② HTML 엔티티(&lsquo; &middot; &nbsp; &#8216; …)를 담고
     ③ 첫 줄이 공백으로 시작하면(앞 태그·{식}·여는 태그와 같은 줄) 그 맨 앞 공백을 지운다 — TypeScript·Babel은 남긴다.
     `<strong>리만</strong> 한 사람이 &lsquo;…&rsquo;`가 화면에 '리만한 사람이'로 나왔다(가이드 53개 파일 64곳).
     뒤쪽 공백(다음 태그 앞)과 한 줄짜리 글은 괜찮다.
   ─ 그 자리는 공백 대신 {' '}로 쓴다: `<strong>리만</strong>{' '}한 사람이 &lsquo;…`.
   ─ 이 규칙은 Next에 든 SWC로 직접 변환해 TypeScript 출력과 비교한 결과(앱 전체 538개 파일)와 한 곳도 다르지 않았다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'

/** 이 검사에서 뺀 도구 */
const SKIP_TOOLS = ['circuit-simulator', 'cognitive-test', 'cosmic-calendar', 'fermi-estimate', 'nesin-5grade', 'review-interval', 'climbing-grade', 'golf-distance']
const skip = (p: string) => SKIP_TOOLS.some(s => p.includes(`/${s}/`))

const ROOTS = ['app', 'components']
const ENTITY = /&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/

function files(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) files(p, out) }
    else if (e.name.endsWith('.tsx')) out.push(p)
  }
  return out
}

test("여러 줄 + HTML 엔티티 JSX 글의 맨 앞 공백은 {' '}로 쓴다 — SWC가 지운다", () => {
  const bad: string[] = []
  for (const f of ROOTS.flatMap(r => files(r))) {
    if (skip(f)) continue
    const src = readFileSync(f, 'utf8')
    if (!ENTITY.test(src)) continue
    const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visit = (n: ts.Node) => {
      if (ts.isJsxText(n)) {
        // getText()는 JSX 글의 앞 공백을 잘라 내므로 원문을 직접 자른다
        const raw = src.slice(n.pos, n.end)
        const first = raw.split('\n')[0]
        if (raw.includes('\n') && ENTITY.test(raw) && /^[ \t]+\S/.test(first)) {
          bad.push(`${relative('.', f)}:${sf.getLineAndCharacterOfPosition(n.pos).line + 1} "${first.trim().slice(0, 40)}"`)
        }
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }
  assert.deepEqual(bad, [])
})
