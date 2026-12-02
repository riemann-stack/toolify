/* 광고 허용 경로(lib/ads.ts) 회귀 테스트 (node:test) — 실행: npx tsx --test tests/ads.test.mts
   도구 페이지 + 계산 해설 글(2026-12~)만 광고. 목록·정책·404·민감 도구는 광고 없음. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { adsAllowed, AD_GUIDE_PATHS, AD_EXCLUDED_PATHS, AD_SLOTS } from '../lib/ads'
import { GUIDES, guideHref } from '../lib/guides'

describe('광고 허용 경로', () => {
  test('계산 해설 글 목록 = lib/guides 게시 글', () => {
    assert.deepEqual([...AD_GUIDE_PATHS].sort(), GUIDES.map(g => guideHref(g.slug)).sort(), 'lib/ads.ts AD_GUIDE_PATHS와 lib/guides.ts GUIDES가 다름 — 글을 추가·삭제하면 둘 다 고친다')
  })

  test('도구 페이지와 계산 해설 글은 허용', () => {
    assert.equal(adsAllowed('/tools/finance/salary'), true)
    assert.equal(adsAllowed('/tools/finance/salary/'), true)
    for (const p of AD_GUIDE_PATHS) assert.equal(adsAllowed(p), true, p)
  })

  test('목록·정책·없는 경로는 금지', () => {
    for (const p of ['/', '/tools', '/tools/finance', '/guides', '/collections', '/collections/solo-living', '/about', '/privacy', '/ads-policy', '/guides/no-such-guide', '/tools/finance/no-such-tool', '/nonexistent', '']) {
      assert.equal(adsAllowed(p), false, p)
    }
    assert.equal(adsAllowed(null), false)
  })

  test('민감 도구는 금지', () => {
    for (const p of AD_EXCLUDED_PATHS) assert.equal(adsAllowed(p), false, p)
  })

  test('수동 광고 slot ID는 비었거나 숫자', () => {
    for (const [k, v] of Object.entries(AD_SLOTS)) assert.ok(v === '' || /^\d{6,}$/.test(v), `${k}: ${v}`)
  })
})
