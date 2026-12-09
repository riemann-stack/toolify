/* 골든 테스트 — 분유 수유량 (lib/infantFeeding.ts · app/tools/cooking/formula-feeding/formulaFeedingUtils.ts)
   기준(2026-12-09 원문 대조, 인용은 lib/infantFeeding.ts):
   · 단위 정의 — 미국 액량 온스 = 231 in³ ÷ 128, 1 in = 2.54 cm → 231 × 2.54³ ÷ 128 = 231 × 16.387064 ÷ 128 = 29.5735295625 mL
                 국제 파운드 = 0.45359237 kg (1959 국제 야드·파운드 협정)
   · AAP 몸무게 어림 — 1파운드당 하루 2½온스 → 1 kg당 2.5 × 29.5735295625 ÷ 0.45359237
                 = 73.93382390625 ÷ 0.45359237 = 162.99618… mL (163 × 0.45359237 = 73.93555631, 차 −0.00173240 ÷ 0.45359237 = −0.00382)
   · AAP 하루 최대 — 32온스 = 32 × 29.5735295625 = 946.352946 mL, 몸무게 어림이 여기에 닿는 몸무게 = 32 ÷ 2.5 = 12.8 lb = 5.805982336 kg
   · AAP 1회 양(증상 안내 표) — 신생아 1~2 · 1개월 3~4 · 2개월 5 · 4개월 6 · 6개월 7~8온스 / 첫 주 1~2온스까지 / 첫 하루이틀 ½온스
   · AAP 8~12개월 예시 식단 — 끼니·간식 4~6온스, 자기 전 6~8온스, 하루 약 24온스 = 709.76 mL
   · 평균 한 달 = 365.25 ÷ 12 = 30.4375일 = 4.348214…주 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  ML_PER_FL_OZ, KG_PER_LB, FORMULA_ML_PER_KG_PER_DAY, FORMULA_DAILY_MAX_ML, FORMULA_DAILY_MAX_OZ, WEIGHT_RULE_CAP_KG,
  AAP_PER_FEED_TABLE, FIRST_WEEK_OZ, FIRST_DAYS_OZ, MENU_8_TO_12, ozToMl, mlToOz,
} from '../../lib/infantFeeding'
import {
  calcFeeding, stageById, DAYS_PER_MONTH, monthsToWeeks, weeksToMonths, completedMonthsFromDays,
} from '../../app/tools/cooking/formula-feeding/formulaFeedingUtils'

const near = (a: number, b: number, eps = 0.005) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b} (±${eps})`)

describe('단위 환산(정의값)', () => {
  test('1 US fl oz = 231 × 2.54³ ÷ 128 = 29.5735295625 mL', () => {
    near(ML_PER_FL_OZ, 29.5735295625, 1e-12)
    near((231 * 2.54 ** 3) / 128, ML_PER_FL_OZ, 1e-9)
    near(ozToMl(1), 29.5735295625, 1e-12)
    near(mlToOz(29.5735295625), 1, 1e-12)
  })
  test('1 lb = 0.45359237 kg', () => {
    assert.equal(KG_PER_LB, 0.45359237)
  })
})

describe('AAP 몸무게 어림·하루 최대', () => {
  test('1 kg당 하루 162.996 mL (2½온스/파운드)', () => near(FORMULA_ML_PER_KG_PER_DAY, 162.99618, 0.00001))
  test('하루 최대 32온스 = 946.352946 mL', () => {
    assert.equal(FORMULA_DAILY_MAX_OZ, 32)
    near(FORMULA_DAILY_MAX_ML, 946.352946, 1e-9)
  })
  test('몸무게 어림이 하루 최대에 닿는 몸무게 = 12.8 lb = 5.805982336 kg', () => near(WEIGHT_RULE_CAP_KG, 5.805982336, 1e-9))
})

describe('AAP 1회 양 표', () => {
  test('신생아 1~2 · 1개월 3~4 · 2개월 5 · 4개월 6 · 6개월 7~8온스', () => {
    assert.deepEqual(AAP_PER_FEED_TABLE.map(r => [r.months, ...r.oz]), [[0, 1, 2], [1, 3, 4], [2, 5, 5], [4, 6, 6], [6, 7, 8]])
  })
  test('첫 주 1~2온스까지 · 첫 하루이틀 ½온스', () => {
    assert.deepEqual([...FIRST_WEEK_OZ], [1, 2])
    assert.equal(FIRST_DAYS_OZ, 0.5)
  })
  test('8~12개월 예시 식단 하루 약 24온스 = 709.76 mL', () => {
    assert.equal(MENU_8_TO_12.dailyOz, 24)
    near(ozToMl(MENU_8_TO_12.dailyOz), 709.765, 0.001)
  })
})

describe('하루 범위 = 몸무게 어림과 월령 1회 양 × 횟수 사이, 위 끝은 하루 최대', () => {
  test('5 kg · 2~3개월 · 6번 → 814.98~946.35 mL, 1회 135.83~157.73 mL', () => {
    // 몸무게 5 × 162.99618 = 814.98 / 월령 5~6온스 × 6 = 30~36온스 = 887.21~1,064.65 → 위 끝 946.35에서 끊김
    const r = calcFeeding(5, stageById('m2'), 6)
    near(r.weightMl ?? 0, 814.981, 0.001)
    near(r.ageMl[0], 887.206, 0.001)
    near(r.ageMl[1], 1064.647, 0.001)
    near(r.dailyMl[0], 814.981, 0.001)
    near(r.dailyMl[1], 946.353, 0.001)
    near(r.perFeedMl[0], 135.830, 0.001)
    near(r.perFeedMl[1], 157.725, 0.001)
    assert.equal(r.capped, true)
    assert.equal(r.overCap, false)
  })
  test('3.3 kg · 생후 2~6일 · 8번 → 첫 주 1~2온스 × 8 = 236.59~473.18 mL (몸무게 어림 안 씀)', () => {
    const r = calcFeeding(3.3, stageById('w1'), 8)
    assert.equal(r.weightMl, null)
    near(r.dailyMl[0], 236.588, 0.001)
    near(r.dailyMl[1], 473.176, 0.001)
    near(r.perFeedMl[0], 29.574, 0.001)
    near(r.perFeedMl[1], 59.147, 0.001)
  })
  test('3.3 kg · 생후 0~1일 · 8번 → ½~2온스 × 8 = 118.29~473.18 mL', () => {
    const r = calcFeeding(3.3, stageById('d0'), 8)
    near(r.dailyMl[0], 118.294, 0.001)
    near(r.dailyMl[1], 473.176, 0.001)
  })
  test('3.8 kg · 생후 1주~1개월 · 8번 → 1~4온스 × 8 = 236.59~946.35 mL (몸무게 619.39는 그 안)', () => {
    const r = calcFeeding(3.8, stageById('m0'), 8)
    near(r.weightMl ?? 0, 619.385, 0.001)
    near(r.dailyMl[0], 236.588, 0.001)
    near(r.dailyMl[1], 946.353, 0.001)
    assert.equal(r.capped, false) // 4온스 × 8 = 32온스 — 최대와 같아 끊긴 것이 아니다
  })
  test('6.5 kg · 4~5개월 · 5번 → 6~8온스 × 5 = 887.21~1,182.94 → 887.21~946.35 mL', () => {
    const r = calcFeeding(6.5, stageById('m4'), 5)
    near(r.weightMl ?? 0, 1059.475, 0.001)
    near(r.dailyMl[0], 887.206, 0.001)
    near(r.dailyMl[1], 946.353, 0.001)
    near(r.perFeedMl[1], 189.271, 0.001)
  })
  test('9 kg · 8~11개월 · 5번 → 4~8온스 × 5 = 591.47~1,182.94 → 591.47~946.35 mL (몸무게 어림 안 씀)', () => {
    const r = calcFeeding(9, stageById('m8'), 5)
    assert.equal(r.weightMl, null)
    near(r.dailyMl[0], 591.471, 0.001)
    near(r.dailyMl[1], 946.353, 0.001)
  })
  test('6.5 kg · 4~5개월 · 8번 → 6온스 × 8 = 48온스가 이미 최대를 넘음 → 946.35 한 값', () => {
    const r = calcFeeding(6.5, stageById('m4'), 8)
    assert.equal(r.overCap, true)
    near(r.dailyMl[0], 946.353, 0.001)
    near(r.dailyMl[1], 946.353, 0.001)
  })
})

describe('주 ↔ 개월', () => {
  test('평균 한 달 30.4375일 = 4.348214주', () => {
    assert.equal(DAYS_PER_MONTH, 30.4375)
    near(monthsToWeeks(1), 4.348214, 0.000001)
  })
  test('9주 = 63일 = 2.0698개월 → 다 채운 2개월 · 8주 = 56일 = 1.8398개월 → 1개월', () => {
    near(weeksToMonths(9), 2.069815, 0.000001)
    assert.equal(completedMonthsFromDays(63), 2)
    assert.equal(completedMonthsFromDays(56), 1)
  })
  test('52주 = 364일 → 11개월 · 53주 = 371일 → 12개월', () => {
    assert.equal(completedMonthsFromDays(364), 11)
    assert.equal(completedMonthsFromDays(371), 12)
  })
})
