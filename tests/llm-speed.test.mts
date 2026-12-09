/* 로컬 LLM 속도·전기요금 계산기 — app/tools/dev/llm-speed/llmSpeedData.ts 검산 (node:test)
   실행: npx tsx --test tests/llm-speed.test.mts
   · tok/s = 대역폭 × η ÷ 토큰당 바이트, η = 실측 tg128 × 3.56GiB ÷ 대역폭 (llama.cpp #15013·#4167·#10879, Llama 2 7B Q4_0)
   · 토큰당 바이트 = 활성 파라미터 × bpw ÷ 8 + KV 캐시(F16) — llm-vram과 같은 함수
   · 전기요금 = W × 초 ÷ 3,600,000 × 원/kWh, 한 달 30일, 기본 단가 = 한전 주택용(저압) 2단계 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  HW_PRESETS, BENCH_BYTES, BENCH_MODEL, DEFAULT_ETA, DEFAULT_HW_ID, DEFAULT_KRW_PER_KWH, DAYS_PER_MONTH, SPEED_MODELS,
  findHw, findModel, bpwOf, etaOf, estimate, bytesPerToken, decodeTokPerSec, calcUsage, memCheck, kwhFor, customModel,
  fmtTps, fmtDuration, fmtWon, fmtKwh,
} from '../app/tools/dev/llm-speed/llmSpeedData'
import { MODELS, MOE_MODELS, GIB } from '../app/tools/dev/llm-vram/llmVramData'
import { KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH } from '../lib/krElectricityRates'

const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`)
const hw = (id: string) => { const h = findHw(id); assert.ok(h, id); return h! }
const model = (id: string) => { const m = findModel(id); assert.ok(m, id); return m! }
const Q4 = bpwOf('Q4_K_M')

describe('프리셋 자료', () => {
  test('벤치 모델은 Llama 2 7B Q4_0 3.56GiB', () => {
    assert.equal(BENCH_MODEL.gib, 3.56)
    assert.equal(BENCH_BYTES, 3.56 * GIB)
  })
  test('id가 겹치지 않고, 기본 하드웨어(RTX 3060)가 있다', () => {
    assert.equal(new Set(HW_PRESETS.map((h) => h.id)).size, HW_PRESETS.length)
    assert.equal(hw(DEFAULT_HW_ID).name, 'RTX 3060 (12GB)')
  })
  test('NVIDIA는 TDP·VRAM이 있고, Apple은 전력을 비워 둔다(미공개)', () => {
    for (const h of HW_PRESETS) {
      assert.ok(h.bandwidthGBs > 0 && h.bench.tg128 > 0 && h.bench.pp512 > h.bench.tg128, h.id)
      if (h.kind === 'nvidia') assert.ok(h.powerW && h.vramGb, h.id)
      if (h.kind === 'apple') assert.equal(h.powerW, null, h.id)
      if (h.kind !== 'nvidia') assert.equal(h.vramGb, null, h.id)
    }
  })
  test('위키백과 사양표·Apple 사양 값 그대로', () => {
    assert.deepEqual([hw('rtx5090').bandwidthGBs, hw('rtx5090').powerW], [1792, 575])
    assert.deepEqual([hw('rtx4090').bandwidthGBs, hw('rtx4090').powerW], [1008, 450])
    assert.deepEqual([hw('rtx3060').bandwidthGBs, hw('rtx3060').powerW], [360, 170])
    assert.equal(hw('m3ultra').bandwidthGBs, 819)
    assert.equal(hw('m5ultra').bandwidthGBs, 1200)
    assert.equal(hw('m4max').bandwidthGBs, 546)
    assert.equal(hw('ryzenaimax395').bandwidthGBs, 256)
  })
})

describe('보정 계수 η', () => {
  test('RTX 4090: 186.21 tok/s × 3.56GiB ÷ 1,008GB/s', () => {
    close(etaOf(hw('rtx4090')), (186.21 * 3.56 * 1024 ** 3) / 1008e9)
    assert.equal(etaOf(hw('rtx4090')).toFixed(4), '0.7061')
  })
  test('모든 프리셋의 η는 0~1 사이', () => {
    for (const h of HW_PRESETS) {
      const e = etaOf(h)
      assert.ok(e > 0.3 && e < 1, `${h.id} ${e}`)
    }
  })
  test('직접 입력 기본 η = 프리셋 16종의 가운데값(8·9번째 평균)', () => {
    const s = HW_PRESETS.map(etaOf).sort((a, b) => a - b)
    assert.equal(s.length, 16)
    close(DEFAULT_ETA, (s[7] + s[8]) / 2)
  })
  test('벤치 모델(빈 컨텍스트)을 넣으면 실측 tg128이 그대로 나온다 — 보정의 정의', () => {
    for (const h of HW_PRESETS) close(decodeTokPerSec(h.bandwidthGBs, etaOf(h), BENCH_BYTES), h.bench.tg128)
  })
})

describe('토큰당 바이트 · 예상 속도', () => {
  test('Llama 3.1 8B Q4_K_M · 대화 4K: 가중치 4.91GB + KV 0.54GB', () => {
    const b = bytesPerToken(model('llama31-8b'), Q4, 4096)
    close(b.weights, (8.03e9 * 4.8944) / 8)
    assert.equal(b.kv, 2 * 32 * 8 * 128 * 4096 * 2)   // 2(K·V) × 층 × KV 헤드 × head_dim × 토큰 × 2바이트
    close(b.total, b.weights + b.kv)
  })
  test('RTX 3060 + Llama 3.1 8B Q4_K_M: 빈 대화 58.8 tok/s, 4K 53.0 tok/s', () => {
    const e0 = estimate(hw('rtx3060'), model('llama31-8b'), Q4, 0)
    close(e0.tps, (75.57 * BENCH_BYTES) / ((8.03e9 * 4.8944) / 8))
    assert.equal(fmtTps(e0.tps), '58.8')
    assert.equal(fmtTps(estimate(hw('rtx3060'), model('llama31-8b'), Q4, 4096).tps), '53.0')
  })
  test('대화가 길수록 느려진다(KV 캐시 읽기)', () => {
    const m = model('llama31-8b')
    const t = [0, 4096, 32768].map((c) => estimate(hw('rtx4090'), m, Q4, c).tps)
    assert.ok(t[0] > t[1] && t[1] > t[2])
  })
  test('MoE는 활성 파라미터(3.3B)만 읽는다', () => {
    const moe = model('qwen3-30b-a3b')
    assert.equal(moe.activeParamsB, 3.3)
    close(bytesPerToken(moe, Q4, 0).weights, (3.3e9 * Q4) / 8)
    assert.ok(estimate(hw('rtx4090'), moe, Q4, 4096).tps > estimate(hw('rtx4090'), model('llama31-8b'), Q4, 4096).tps)
  })
  test('직접 입력 모델은 KV를 빼고, 활성 값이 전체보다 크면 무시한다', () => {
    const c = customModel(8, null)
    assert.equal(bytesPerToken(c, Q4, 32768).kv, 0)
    assert.equal(customModel(8, 20).activeParamsB, undefined)
    assert.equal(customModel(30, 3).activeParamsB, 3)
  })
  test('양자화 비트가 낮을수록 빠르다', () => {
    const m = model('qwen3-14b')
    const t = ['Q2_K', 'Q4_K_M', 'Q8_0', 'F16'].map((q) => estimate(hw('m4max'), m, bpwOf(q), 4096).tps)
    assert.ok(t[0] > t[1] && t[1] > t[2] && t[2] > t[3])
  })
  test('대역폭·η·바이트가 0이면 0', () => {
    assert.equal(decodeTokPerSec(0, 0.7, 1e9), 0)
    assert.equal(decodeTokPerSec(500, 0, 1e9), 0)
    assert.equal(decodeTokPerSec(500, 0.7, 0), 0)
  })
})

describe('전기요금', () => {
  test('기본 단가 = 한전 주택용(저압) 2단계 214.6원', () => {
    assert.equal(DEFAULT_KRW_PER_KWH, KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH.tier2)
    assert.equal(DEFAULT_KRW_PER_KWH, 214.6)
  })
  test('170W × 2시간 = 0.34kWh → 하루 72.964원, 한 달(30일) 2,188.92원', () => {
    const u = calcUsage(53, 'hours', 2, 170, 214.6)!
    close(u.kwhPerDay!, 0.34)
    close(u.krwPerDay!, 0.34 * 214.6)
    close(u.krwPerMonth!, 0.34 * 214.6 * DAYS_PER_MONTH)
    assert.equal(fmtWon(u.krwPerMonth!), '2,189')
    close(u.tokensPerDay, 53 * 7200)
  })
  test('토큰 기준: 100,000토큰 ÷ 50 tok/s = 2,000초', () => {
    const u = calcUsage(50, 'tokens', 100_000, 450, 214.6)!
    close(u.genSecPerDay, 2000)
    close(u.kwhPerDay!, kwhFor(450, 2000))
    assert.equal(u.over24h, false)
    assert.equal(calcUsage(1, 'tokens', 100_000, 450, 214.6)!.over24h, true)
  })
  test('100만 토큰 전기요금 = W × (100만 ÷ tok/s)초', () => {
    const u = calcUsage(100, 'hours', 1, 360, 200)!
    close(u.krwPer1M!, (360 * 1e4) / 3.6e6 * 200)
  })
  test('전력을 모르면(Apple) 전기요금은 비우고 속도·생성량은 계산한다', () => {
    const u = calcUsage(80, 'hours', 2, null, 214.6)!
    assert.equal(u.kwhPerDay, null)
    assert.equal(u.krwPerMonth, null)
    assert.equal(u.krwPer1M, null)
    close(u.tokensPerDay, 80 * 7200)
  })
  test('속도나 사용량이 0이면 계산하지 않는다', () => {
    assert.equal(calcUsage(0, 'hours', 2, 170, 214.6), null)
    assert.equal(calcUsage(50, 'tokens', 0, 170, 214.6), null)
  })
})

describe('VRAM 판정', () => {
  test('RTX 3060 12GB: 8B Q4_K_M은 여유, 70B는 초과', () => {
    assert.equal(memCheck(hw('rtx3060'), model('llama31-8b'), Q4, 4096).fit, 'ok')
    assert.equal(memCheck(hw('rtx3060'), model('llama33-70b'), Q4, 4096).fit, 'no')
  })
  test('MoE는 전체 30.5B가 올라가야 한다 — RTX 3060에서 초과', () => {
    assert.equal(memCheck(hw('rtx3060'), model('qwen3-30b-a3b'), Q4, 4096).fit, 'no')
    assert.equal(memCheck(hw('rtx5090'), model('qwen3-30b-a3b'), Q4, 4096).fit, 'ok')
  })
  test('통합 메모리(Apple·AMD)는 판정하지 않는다', () => {
    assert.equal(memCheck(hw('m4max'), model('llama31-8b'), Q4, 4096).fit, null)
    assert.equal(memCheck(hw('ryzenaimax395'), model('llama31-8b'), Q4, 4096).fit, null)
  })
})

describe('모델 목록 — VRAM 계산기와 공유', () => {
  test('속도 계산기 = VRAM 계산기 모델 13종 + MoE', () => {
    assert.equal(MODELS.length, 13)
    assert.ok(MODELS.every((m) => m.activeParamsB === undefined))
    assert.deepEqual(SPEED_MODELS.map((m) => m.id), [...MODELS, ...MOE_MODELS].map((m) => m.id))
  })
})

describe('표시', () => {
  test('fmtTps: 100 이상 정수 · 10 이상 소수 1자리 · 그 아래 2자리', () => {
    assert.equal(fmtTps(186.2), '186')
    assert.equal(fmtTps(58.79), '58.8')
    assert.equal(fmtTps(6.494), '6.49')
  })
  test('fmtDuration', () => {
    assert.equal(fmtDuration(17.04), '17.0초')
    assert.equal(fmtDuration(65), '1분 5초')
    assert.equal(fmtDuration(120), '2분')
    assert.equal(fmtDuration(3725), '1시간 2분')
    assert.equal(fmtDuration(90000), '25시간')
  })
  test('fmtKwh · fmtWon', () => {
    assert.equal(fmtKwh(0.34), '0.340')
    assert.equal(fmtKwh(10.2), '10.20')
    assert.equal(fmtWon(7.25), '7.3')
    assert.equal(fmtWon(2188.92), '2,189')
  })
})
