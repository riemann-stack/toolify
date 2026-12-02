/* 홈 '이달에 필요한 계산'(lib/seasonal.ts) 위생 테스트 (node:test) — 실행: npx tsx --test tests/seasonal.test.mts
   도구를 지우거나 합치면(레지스트리에서 빠지면) 홈에 끊긴 카드가 생기지 않게 여기서 먼저 알린다. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { allTools } from '../lib/tools'
import { SEASONAL, seasonalPicks } from '../lib/seasonal'

const existing = new Set(allTools.map(t => t.href))

describe('이달에 필요한 계산', () => {
  test('1~12월 모두 3~4개', () => {
    for (let m = 1; m <= 12; m++) {
      const n = seasonalPicks(m).length
      assert.ok(n >= 3 && n <= 4, `${m}월 ${n}개`)
    }
  })

  test('모든 href가 레지스트리에 있다', () => {
    const missing = Object.entries(SEASONAL).flatMap(([m, list]) => list.filter(p => !existing.has(p.href)).map(p => `${m}월 ${p.href}`))
    assert.deepEqual(missing, [], `레지스트리에 없는 도구: ${missing.join(', ')}`)
  })

  test('한 달 안에 같은 도구가 두 번 나오지 않는다', () => {
    for (const [m, list] of Object.entries(SEASONAL)) {
      const hrefs = list.map(p => p.href)
      assert.equal(new Set(hrefs).size, hrefs.length, `${m}월 중복`)
    }
  })

  test('hook은 짧은 한 줄(30자 이하)', () => {
    for (const [m, list] of Object.entries(SEASONAL)) for (const p of list) assert.ok(p.hook.length <= 30, `${m}월 ${p.href}: ${p.hook}`)
  })

  test('범위 밖 달은 빈 배열', () => {
    assert.deepEqual(seasonalPicks(0), [])
    assert.deepEqual(seasonalPicks(13), [])
  })
})
