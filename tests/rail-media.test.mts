/* 도구 페이지 레일이 보이는 폭 — CSS(ToolPage.module.css)와 JS(components/railMedia: 미니 결과·목차 관찰, 레일 광고)가 같은 값인지.
   어긋나면 보이지 않는 레일을 관찰하거나(비용), 보이는 레일이 비거나, 좁은 레일에 300×250 광고를 요청하게 된다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { RAIL_MEDIA } from '../components/railMedia'

const css = readFileSync(new URL('../components/ToolPage.module.css', import.meta.url), 'utf8')
const px = (q: string) => {
  const m = q.match(/^\(min-width: (\d+)px\)$/)
  assert.ok(m, `min-width 하나짜리 미디어 쿼리여야 해요: ${q}`)
  return Number(m[1])
}

test('좁은 레일(기본 폭): CSS가 RAIL_MEDIA.standard ~ standardAd 전까지 레일을 보인다', () => {
  const lo = px(RAIL_MEDIA.standard), hi = px(RAIL_MEDIA.standardAd)
  assert.ok(lo < hi)
  assert.ok(css.includes(`@media (min-width: ${lo}px) and (max-width: ${hi - 1}px)`), '좁은 레일 미디어 쿼리')
  assert.ok(css.includes(`@media (max-width: ${hi - 1}px)`), '데스크톱 레일 경계')
})

test('와이드 페이지 레일 경계가 RAIL_MEDIA.wide 와 같다', () => {
  assert.ok(css.includes(`@media (max-width: ${px(RAIL_MEDIA.wide) - 1}px)`))
})

test('ToolPage가 레일 광고·미니 결과·목차에 railMedia 값을 넘긴다(숫자를 직접 쓰지 않는다)', () => {
  const tsx = readFileSync(new URL('../components/ToolPage.tsx', import.meta.url), 'utf8')
  assert.ok(!/media=\{?['"(]/.test(tsx.replace(/\/\*[\s\S]*?\*\//g, '')), 'media에 문자열을 직접 쓰지 말고 RAIL_MEDIA를 쓴다')
  for (const name of ['RailResult', 'RailToc', 'AdSlot position="sidebar"']) {
    const line = tsx.split('\n').find(l => l.includes(`<${name}`))
    assert.ok(line && line.includes('RAIL_MEDIA.'), `${name}에 RAIL_MEDIA`)
  }
})
