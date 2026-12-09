/* 날짜·시간 입력 — 아이폰 사파리에서 칸이 오른쪽으로 삐져나오던 문제(2026-12, 등산 시간 계산기에서 발견).
   iOS WebKit은 기본 모양(appearance)이 켜진 날짜·시간 칸의 너비를 날짜 글자 폭으로 다시 정해 width:100%가 듣지 않는다.
   app/globals.css가 모든 날짜·시간 칸의 모양을 끄고(클래스 하나짜리 모듈 규칙보다 세게), 도구 CSS가 그 칸에 모양을 다시 켜지 않게 지킨다.
   360px·iOS 보정 흉내 점검(2026-12-09): 날짜·시간 칸 47개 중 넘침 20개(9개 도구) → 0개. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const TYPES = ['date', 'time', 'datetime-local', 'month', 'week']
const globals = readFileSync(join(ROOT, 'app/globals.css'), 'utf8')

/** 주석을 지운 CSS를 { 선택자, 본문 } 규칙으로 — @media 안 규칙도 펼친다(중첩 한 단계) */
function rules(css: string): { sel: string; body: string }[] {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: { sel: string; body: string }[] = []
  const walk = (s: string) => {
    let i = 0
    while (i < s.length) {
      const open = s.indexOf('{', i)
      if (open < 0) break
      const sel = s.slice(i, open).trim()
      let depth = 1, j = open + 1
      while (j < s.length && depth) { if (s[j] === '{') depth++; else if (s[j] === '}') depth--; j++ }
      const body = s.slice(open + 1, j - 1)
      if (sel.startsWith('@')) walk(body)
      else out.push({ sel, body })
      i = j
    }
  }
  walk(src)
  return out
}

const typeList = (sel: string) => TYPES.every(t => new RegExp(`\\[type=['"]?${t}['"]?\\]`).test(sel))

test('globals.css — 날짜·시간 칸 다섯 종류 모두 모양을 끈다(특이도 0,1,1 — :where가 아님)', () => {
  const r = rules(globals).find(x => typeList(x.sel) && /^input:is\(/.test(x.sel) && !x.sel.includes('::'))
  assert.ok(r, 'input:is([type=date], [type=time], …) 규칙이 없다')
  assert.match(r.body, /-webkit-appearance:\s*none/)
  assert.match(r.body, /(^|[;\s])appearance:\s*none/)
})

test('globals.css — 최대 너비 100%와 값 글자 칸(정렬·빈 칸 높이)은 :where로 특이도 0', () => {
  const all = rules(globals).filter(x => typeList(x.sel) && x.sel.startsWith(':where('))
  const box = all.find(x => !x.sel.includes('::'))
  const value = all.find(x => x.sel.endsWith('::-webkit-date-and-time-value'))
  assert.ok(box && /max-width:\s*100%/.test(box.body), ':where(날짜 칸) { max-width: 100% } 이 없다')
  assert.ok(value, ':where(날짜 칸)::-webkit-date-and-time-value 규칙이 없다')
  assert.match(value.body, /text-align:\s*inherit/)
  assert.match(value.body, /min-height:\s*1lh/)
})

function cssFiles(dir: string, acc: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (name === 'node_modules' || name.startsWith('.')) continue
    if (statSync(p).isDirectory()) cssFiles(p, acc)
    else if (p.endsWith('.css')) acc.push(p)
  }
  return acc
}

test('도구·공용 CSS — 날짜·시간 칸(이름에 date·time)이 모양을 다시 켜지 않는다', () => {
  const bad: string[] = []
  for (const f of [...cssFiles(join(ROOT, 'app')), ...cssFiles(join(ROOT, 'components'))]) {
    for (const { sel, body } of rules(readFileSync(f, 'utf8'))) {
      if (!/date|time/i.test(sel) || sel.includes('::-webkit-inner-spin-button') || sel.includes('::-webkit-outer-spin-button')) continue
      // 숫자 칸만 고른 규칙(.timeInput[type=number] { appearance: textfield } — 페이스 계산기의 분·초 칸)은 날짜 칸이 아니다
      const typed = [...sel.matchAll(/\[type=['"]?([a-z-]+)['"]?\]/g)].map(m => m[1])
      if (typed.length && typed.every(t => !TYPES.includes(t))) continue
      const m = body.match(/(?:^|[;\s])(?:-webkit-|-moz-)?appearance:\s*([a-z-]+)/g)
      if (!m) continue
      for (const decl of m) if (!/:\s*none$/.test(decl.trim())) bad.push(`${relative(ROOT, f)} — ${sel} { ${decl.trim()} }`)
    }
  }
  assert.deepEqual(bad, [], '날짜·시간 칸에 appearance를 none 말고 다른 값으로 두면 아이폰에서 칸이 넘친다')
})
