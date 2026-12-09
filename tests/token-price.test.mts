/* AI 토큰 카운터 가격표 — app/tools/dev/token-counter/tokenCounterData.ts 검산 (node:test)
   실행: npx tsx --test tests/token-price.test.mts
   기대값은 각 사 가격 문서(2026-12-09 확인) 그대로:
   · OpenAI https://developers.openai.com/api/docs/pricing — Standard 표 Short/Long context 열,
     'Short context: ≤272K input tokens. Long context: >272K input tokens.'(K = 1,000으로 읽음)
     모델 페이지 'more than 272K input tokens … input and cache rates double and output costs 1.5 times … for the full request'
     컨텍스트 1,050,000 · 입력 최대 922,000(models/compare)
   · Anthropic https://platform.claude.com/docs/en/about-claude/pricing — 'Long context pricing':
     4.6 이후 모델(Haiku 5.5 제외)은 1M 전체가 표준 단가, Haiku 5.5는 'prompt is over 100,000 tokens' 요청에 $0.50/$2.50
   · Google https://ai.google.dev/gemini-api/docs/pricing — Gemini 4 Carbon·4 Hydrogen·3.5 Flash-Lite는 긴 입력 단가 줄이 없다.
     Hydrogen 모델 페이지 'Context window (unified input and output token limit) 1,048,576', 캐시 $0.075(암시적 캐시만) */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { MODELS, PRICE_CHECKED, MAX_CONTEXT, priceFor, fmtContext, type ModelInfo } from '../app/tools/dev/token-counter/tokenCounterData'

const byId = (id: string): ModelInfo => {
  const x = MODELS.find((mm) => mm.id === id)
  assert.ok(x, `가격표에 ${id}가 없다`)
  return x
}

describe('가격표 모양', () => {
  test('OpenAI 3 · Anthropic 3 · Google 3, 점검 2026년 12월', () => {
    assert.equal(PRICE_CHECKED, '2026년 12월')
    assert.deepEqual(MODELS.map((x) => x.id), [
      'gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6-luna',
      'claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5',
      'gemini-4-carbon', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite',
    ])
    const count = (v: string) => MODELS.filter((x) => x.vendor === v).length
    assert.equal(count('openai'), 3)
    assert.equal(count('anthropic'), 3)
    assert.equal(count('google'), 3)
  })
  test('세 회사 모두 고성능·균형·저가 한 줄씩(이 순서)', () => {
    for (const v of ['openai', 'anthropic', 'google']) {
      assert.deepEqual(MODELS.filter((x) => x.vendor === v).map((x) => x.badge), ['고성능', '균형', '저가'], v)
    }
  })
  test('계열 가중치는 회사별 그대로', () => {
    for (const x of MODELS) {
      const want = x.vendor === 'openai' ? 'gpt' : x.vendor === 'anthropic' ? 'claude' : 'gemini'
      assert.equal(x.efficiency, want, x.id)
    }
  })
  test('표준 단가·캐시 단가·컨텍스트(문서 값)', () => {
    // [id, 입력, 출력, 캐시 읽기, 컨텍스트, 입력 상한]
    const ROWS: [string, number, number, number, number, number | undefined][] = [
      ['gpt-6.2-astra', 8, 40, 0.4, 1_050_000, 922_000],
      ['gpt-6.2-sol', 2, 10, 0.1, 1_050_000, 922_000],
      ['gpt-6-luna', 0.1, 0.5, 0.01, 1_050_000, 922_000],
      ['claude-opus-5-5', 4, 20, 0.2, 1_000_000, undefined],
      ['claude-sonnet-5-5', 2, 10, 0.1, 1_000_000, undefined],
      ['claude-haiku-5-5', 0.1, 0.5, 0.01, 1_000_000, undefined],
      ['gemini-4-carbon', 4, 20, 0.2, 1_048_576, undefined],
      ['gemini-4-hydrogen', 1.5, 7.5, 0.075, 1_048_576, undefined],
      ['gemini-3.5-flash-lite', 0.3, 2.5, 0.03, 1_048_576, undefined],
    ]
    for (const [id, inP, outP, cache, ctx, maxIn] of ROWS) {
      const x = byId(id)
      assert.equal(x.inputPricePerM, inP, `${id} 입력`)
      assert.equal(x.outputPricePerM, outP, `${id} 출력`)
      assert.equal(x.cachedInputPricePerM, cache, `${id} 캐시`)
      assert.equal(x.contextWindow, ctx, `${id} 컨텍스트`)
      assert.equal(x.maxInput, maxIn, `${id} 입력 상한`)
    }
    assert.equal(MAX_CONTEXT, 1_050_000)
  })
  test('캐시 읽기는 정가의 5% 또는 10%(가이드 FAQ의 범위)', () => {
    for (const x of MODELS) {
      const pct = Math.round((x.cachedInputPricePerM / x.inputPricePerM) * 100)
      assert.ok(pct === 5 || pct === 10, `${x.id} ${pct}%`)
    }
  })
  test('입력 상한은 컨텍스트 안', () => {
    for (const x of MODELS) if (x.maxInput) assert.ok(x.maxInput <= x.contextWindow, x.id)
  })
})

describe('priceFor — 긴 입력 할증', () => {
  test('OpenAI: 272,000까지 기본, 272,001부터 입력 2배·출력 1.5배(요청 전체)', () => {
    assert.deepEqual(priceFor(byId('gpt-6.2-astra'), 272_000), { input: 8, output: 40 })
    assert.deepEqual(priceFor(byId('gpt-6.2-astra'), 272_001), { input: 16, output: 60 })
    assert.deepEqual(priceFor(byId('gpt-6.2-sol'), 272_000), { input: 2, output: 10 })
    assert.deepEqual(priceFor(byId('gpt-6.2-sol'), 272_001), { input: 4, output: 15 })
    assert.deepEqual(priceFor(byId('gpt-6-luna'), 272_000), { input: 0.1, output: 0.5 })
    assert.deepEqual(priceFor(byId('gpt-6-luna'), 272_001), { input: 0.2, output: 0.75 })
    for (const id of ['gpt-6.2-astra', 'gpt-6.2-sol', 'gpt-6-luna']) {
      const x = byId(id)
      assert.equal(x.longContext!.threshold, 272_000)
      assert.equal(x.longContext!.inputPricePerM / x.inputPricePerM, 2, id)
      assert.equal(x.longContext!.outputPricePerM / x.outputPricePerM, 1.5, id)
    }
  })
  test('Claude Haiku 5.5: 100,000까지 $0.10/$0.50, 100,001부터 $0.50/$2.50', () => {
    const haiku = byId('claude-haiku-5-5')
    assert.deepEqual(priceFor(haiku, 100_000), { input: 0.1, output: 0.5 })
    assert.deepEqual(priceFor(haiku, 100_001), { input: 0.5, output: 2.5 })
    assert.deepEqual(priceFor(haiku, 1_000_000), { input: 0.5, output: 2.5 })
  })
  test('Claude Opus·Sonnet 5.5는 1M 전체가 표준 단가', () => {
    for (const id of ['claude-opus-5-5', 'claude-sonnet-5-5']) {
      const x = byId(id)
      assert.equal(x.longContext, undefined, id)
      assert.deepEqual(priceFor(x, 1_000_000), { input: x.inputPricePerM, output: x.outputPricePerM })
    }
  })
  test('Gemini 4 Carbon·4 Hydrogen·3.5 Flash-Lite는 할증 없음(예전 2.5 Pro의 200K 기준도 없음)', () => {
    for (const id of ['gemini-4-carbon', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite']) {
      const x = byId(id)
      assert.equal(x.longContext, undefined, id)
      for (const n of [0, 200_001, 272_001, 1_048_576]) {
        assert.deepEqual(priceFor(x, n), { input: x.inputPricePerM, output: x.outputPricePerM }, `${id} ${n}`)
      }
    }
  })
  test('비용 예 — Astra 입력 300,000 + 출력 30,000 = 0.3 × $16 + 0.03 × $60 = $6.60', () => {
    const p = priceFor(byId('gpt-6.2-astra'), 300_000)
    const usd = (300_000 / 1e6) * p.input + (30_000 / 1e6) * p.output
    assert.ok(Math.abs(usd - 6.6) < 1e-12, String(usd))
  })
})

describe('fmtContext', () => {
  test('1,050,000 → 1.05M · 1,000,000·1,048,576 → 1M · 그 밖은 K', () => {
    assert.equal(fmtContext(1_050_000), '1.05M')
    assert.equal(fmtContext(1_000_000), '1M')
    assert.equal(fmtContext(1_048_576), '1M')
    assert.equal(fmtContext(2_097_152), '2M')
    assert.equal(fmtContext(922_000), '922K')
    assert.equal(fmtContext(272_000), '272K')
    assert.equal(fmtContext(128_000), '128K')
    assert.equal(fmtContext(100_000), '100K')
  })
})
