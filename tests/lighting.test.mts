/* 조명 밝기 계산기 — app/tools/interior/lighting/lightingUtils.ts 검산 (node:test)
   실행: npx tsx --test tests/lighting.test.mts
   · 필요 루멘 = 면적 × lux × 밝기 × 천장 보정 × 방식 — 계수는 모두 계산기 가정값(조명률·보수율 1)
   · 백열전구 W↔lm = 미국 에너지부 'Lumens and the Lighting Facts Label' 등가표 40W 450 · 60W 800 · 75W 1,100 · 100W 1,600 lm */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  parseField, PYUNG_TO_M2, ceilingFactor, neededLumens, lightCountFor, spaceById, SPACE_TYPES,
  incandescentLm, incandescentW, lumensFromWatts, wattsForLumens, equivalentRows, annualCost, quickRefRows,
  recommendLeds, RECOMMEND_MAX_RATIO, gridLayout, colorTempGroups, LED_PRESETS,
} from '../app/tools/interior/lighting/lightingUtils'

const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`)
const LIVING = spaceById('livingRoom')

describe('필요 루멘·개수 (계산기 기본값)', () => {
  test('15평 거실 300 lux → 14,876 lm → 1,500 lm 조명 10개', () => {
    const lm = neededLumens(15 * PYUNG_TO_M2, LIVING.lux, 2.4, 'direct')
    assert.equal(Math.round(lm), 14876)
    assert.equal(lightCountFor(lm, 1500), 10)
  })
  test('해설 예시 16.5㎡ → 4,950 lm → 4개, FAQ 5평 → 약 4,950 lm', () => {
    assert.equal(neededLumens(16.5, 300, 2.4, 'direct'), 4950)
    assert.equal(lightCountFor(4950, 1500), 4)
    assert.equal(Math.round(neededLumens(5 * PYUNG_TO_M2, 300, 2.4, 'direct') / 50) * 50, 4950)
    assert.equal(Math.round(neededLumens(10 * PYUNG_TO_M2, 300, 2.4, 'direct') / 100), 99)   // FAQ 10평 약 99W
  })
  test('보정표 — 천장 2.7·3.0m, 혼합, 간접', () => {
    const base = 15 * PYUNG_TO_M2
    const row = (h: number, t: 'direct' | 'mixed' | 'indirect') => { const lm = neededLumens(base, 300, h, t); return [Math.round(lm), lightCountFor(lm, 1500)] }
    assert.deepEqual(row(2.7, 'direct'), [15992, 11])
    assert.deepEqual(row(3.0, 'direct'), [17108, 12])
    assert.deepEqual(row(2.4, 'mixed'), [17851, 12])
    assert.deepEqual(row(2.4, 'indirect'), [22314, 15])
  })
  test('천장 보정 — 2.4m 이하 1.0, 넘는 1m마다 +25%', () => {
    assert.equal(ceilingFactor(2.3), 1)
    assert.equal(ceilingFactor(2.4), 1)
    close(ceilingFactor(2.8), 1.1)
    close(ceilingFactor(3.4), 1.25)
  })
  test('밝기 강도 계수', () => {
    close(neededLumens(10, 300, 2.4, 'direct', 'dim'), 2100)
    close(neededLumens(10, 300, 2.4, 'direct', 'bright'), 3900)
  })
  test('면적 0이면 0개, 아주 작으면 최소 1개', () => {
    assert.equal(lightCountFor(0, 1500), 0)
    assert.equal(lightCountFor(10, 1500), 1)
  })
})

describe('입력 검사 — 빈 값·범위 밖을 조용히 바꾸지 않는다', () => {
  test('빈 값·비숫자', () => {
    assert.deepEqual(parseField('', 50, 100000), { value: null, error: 'empty' })
    assert.deepEqual(parseField('  ', 1, 300), { value: null, error: 'empty' })
    assert.deepEqual(parseField('abc', 1, 300), { value: null, error: 'empty' })
  })
  test('최솟값 미만·최댓값 초과 — 1500을 고치다 남은 "1"이 50 lm으로 계산되지 않는다', () => {
    assert.deepEqual(parseField('1', 50, 100000), { value: null, error: 'min' })
    assert.deepEqual(parseField('301', 1, 300), { value: null, error: 'max' })
  })
  test('범위 안', () => {
    assert.deepEqual(parseField('1500', 50, 100000), { value: 1500, error: null })
    assert.deepEqual(parseField('2.7', 1.5, 5), { value: 2.7, error: null })
  })
})

describe('백열전구 등가 — 미국 에너지부 표', () => {
  test('표의 네 점', () => {
    assert.equal(incandescentLm(40), 450)
    assert.equal(incandescentLm(60), 800)
    assert.equal(incandescentLm(75), 1100)
    assert.equal(incandescentLm(100), 1600)
    assert.equal(incandescentW(800), 60)
    assert.equal(incandescentW(1600), 100)
  })
  test('표 사이는 직선 보간, 표 밖은 끝점 효율로 비례', () => {
    close(incandescentLm(50), 625)
    close(incandescentW(625), 50)
    close(incandescentLm(20), 225)        // 11.25 lm/W
    close(incandescentLm(150), 2400)      // 16 lm/W
  })
  test('W → lm → W 왕복', () => {
    for (const w of [25, 40, 55, 60, 70, 75, 90, 100, 150]) close(incandescentW(incandescentLm(w)), w, 1e-9)
  })
  test('환산 — 백열 60W = 800 lm, 800 lm = LED 8W (예전 고정 12 lm/W의 720 lm가 아님)', () => {
    assert.equal(lumensFromWatts('incandescent', 60), 800)
    assert.equal(wattsForLumens('led', 800), 8)
    const rows = equivalentRows(800)
    assert.equal(rows.find(r => r.id === 'incandescent')!.w, 60)
    assert.equal(rows.find(r => r.id === 'led')!.w, 8)
    close(rows.find(r => r.id === 'fluorescent')!.w, 800 / 65)
  })
  test('lm → W 결과는 입력 lm이 아니라 W다(종류마다 다름)', () => {
    const ws = equivalentRows(800).map(r => r.w)
    assert.equal(new Set(ws.map(w => w.toFixed(3))).size, ws.length)
  })
  test('연간 전기료 — 60W vs 8W, 절감률 약 86.7% (밝기마다 달라진다)', () => {
    const c = annualCost(60, 8, 130)
    close(c.incCost, 60 * 5 * 365 / 1000 * 130)
    close(c.savingPct, (1 - 8 / 60) * 100)
    assert.notEqual(Math.round(annualCost(40, 4.5, 130).savingPct), Math.round(annualCost(100, 16, 130).savingPct))
  })
  test('빠른 참조표 — 백열 열은 표 그대로, LED는 lm/100', () => {
    assert.deepEqual(quickRefRows().map(r => [r.lm, r.inc, r.led]), [[450, 40, 4.5], [800, 60, 8], [1100, 75, 11], [1600, 100, 16]])
  })
})

describe('추천 조합 — 필요량의 1.5배 이내만', () => {
  test('15평 거실(14,876 lm)', () => {
    const r = recommendLeds(14876)
    assert.deepEqual(r.map(o => o.title), ['LED 천장등 30W × 5개', 'LED 천장등 20W × 8개'])
    assert.ok(r.every(o => o.total >= 14876 && o.total <= 14876 * RECOMMEND_MAX_RATIO))
  })
  test('1평 거실(약 992 lm) — 30W·20W 1개(2~3배)는 숨긴다', () => {
    const need = neededLumens(1 * PYUNG_TO_M2, 300, 2.4, 'direct')
    const r = recommendLeds(need)
    assert.deepEqual(r.map(o => o.title), ['LED 전구 12W × 1개'])
  })
  test('3평 침실(약 1,488 lm)', () => {
    const need = neededLumens(3 * PYUNG_TO_M2, 150, 2.4, 'direct')
    assert.deepEqual(recommendLeds(need).map(o => o.title), ['LED 전구 15W × 1개', 'LED 천장등 20W × 1개'])
  })
  test('아주 작은 필요량 — 가장 작은 조명 1개만, 넉넉함 표시', () => {
    const r = recommendLeds(300)
    assert.equal(r.length, 1)
    assert.equal(r[0].oversized, true)
    assert.equal(r[0].total, LED_PRESETS[0].lm)
  })
  test('필요량 0이면 없음', () => assert.deepEqual(recommendLeds(0), []))
})

describe('배치도 격자 — 캡션 "{n}개 · {rows}줄 배치"', () => {
  test('10개 = 4·4·2, 3줄 (예전 라벨 4×3은 틀림)', () => {
    assert.deepEqual(gridLayout(10), { cols: 4, rows: 3, perRow: [4, 4, 2] })
  })
  test('작은 개수', () => {
    assert.deepEqual(gridLayout(1), { cols: 1, rows: 1, perRow: [1] })
    assert.deepEqual(gridLayout(3), { cols: 2, rows: 2, perRow: [2, 1] })
    assert.deepEqual(gridLayout(4), { cols: 2, rows: 2, perRow: [2, 2] })
    assert.deepEqual(gridLayout(9), { cols: 3, rows: 3, perRow: [3, 3, 3] })
    assert.deepEqual(gridLayout(0), { cols: 0, rows: 0, perRow: [] })
  })
  test('줄마다 합이 개수와 같다', () => {
    for (let n = 1; n <= 40; n++) assert.equal(gridLayout(n).perRow.reduce((a, b) => a + b, 0), n)
  })
})

describe('공간표 — 계산기 가정값', () => {
  test('12개, 계산 lux가 범위 안, 색온도 범위가 올바름', () => {
    assert.equal(SPACE_TYPES.length, 12)
    for (const s of SPACE_TYPES) {
      assert.ok(s.luxMin <= s.lux && s.lux <= s.luxMax, s.id)
      assert.ok(2700 <= s.kMin && s.kMin < s.kMax && s.kMax <= 6500, s.id)
    }
  })
  test('효능 표현(시력 보호·눈 피로)이 없다', () => {
    for (const s of SPACE_TYPES) assert.ok(!/시력|피로|멜라토닌/.test(s.use), s.use)
  })
  test('색온도 묶음은 모든 공간을 한 번씩, K 오름차순', () => {
    const g = colorTempGroups()
    assert.equal(g.flatMap(x => x.spaces).length, SPACE_TYPES.length)
    assert.deepEqual(g.map(x => `${x.kMin}-${x.kMax}`), ['2700-3000', '3000-4000', '4000-5000', '5000-6500'])
  })
})
