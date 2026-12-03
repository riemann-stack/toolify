/* 슬라이더 손잡이(2026-12-03) — 손잡이를 꾸민 계산기는 손가락 화면(pointer: coarse)에서 누르는 상자를 44px로 키운다.
   아이폰 사파리는 손잡이 상자 안에서 누르기 시작해야 끌린다(트랙을 눌러도 안 움직임) — 16~26px 손잡이는 엄지로 잡기 어려웠다.
   보이는 원·고리는 그대로 두는 방법은 CLAUDE.md '입력·접근성'의 슬라이더 줄. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

function moduleCss(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) moduleCss(p, out)
    else if (name.endsWith('.module.css')) out.push(p)
  }
  return out
}

/** `@media (pointer: coarse) { … }` 블록들의 안쪽 글자 */
function coarseBlocks(css: string): string[] {
  const out: string[] = []
  let at = css.indexOf('@media (pointer: coarse)')
  while (at >= 0) {
    const open = css.indexOf('{', at)
    let depth = 0, i = open
    for (; i < css.length; i++) {
      if (css[i] === '{') depth++
      else if (css[i] === '}' && --depth === 0) break
    }
    out.push(css.slice(open + 1, i))
    at = css.indexOf('@media (pointer: coarse)', i)
  }
  return out
}

const px = (body: string, prop: string) => {
  const m = body.match(new RegExp(`(?:^|[;{\\s])${prop}\\s*:\\s*(-?[\\d.]+)px`))
  return m ? parseFloat(m[1]) : null
}

test('꾸민 슬라이더 손잡이는 손가락 화면에서 누르는 상자가 44px', () => {
  const missing: string[] = []
  let checked = 0
  for (const f of moduleCss(join(ROOT, 'app/tools'))) {
    const css = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const coarse = coarseBlocks(css).join('\n')
    for (const m of css.matchAll(/(\.[\w-]+)::-webkit-slider-thumb\s*\{([^}]*)\}/g)) {
      const h = px(m[2], 'height')
      if (h === null || h >= 44) continue
      checked++
      const rule = coarse.match(new RegExp(`\\${m[1]}::-webkit-slider-thumb\\s*\\{([^}]*)\\}`))
      const boxH = rule ? px(rule[1], 'height') : null
      if (boxH === null || boxH < 43) missing.push(`${relative(ROOT, f)} ${m[1]} (손잡이 높이 ${h}px → 손가락 화면 상자 ${boxH ?? '없음'})`)
    }
  }
  assert.ok(checked > 0, '꾸민 손잡이를 하나도 찾지 못했다 — 검사식 확인')
  assert.deepEqual(missing, [], '손가락 화면(@media (pointer: coarse))에서 손잡이 상자를 44px로 키운다')
})
