/* 분유 수유량 계산기(/tools/cooking/formula-feeding) — 월령 경계·하루 최대 상한·주↔개월·입력 검증·스푼·손 글자 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  FORMULA_DAILY_MAX_ML, FORMULA_DAILY_MAX_OZ, FORMULA_ML_PER_KG_PER_DAY, ML_PER_FL_OZ, KG_PER_LB,
  MENU_8_TO_12, NEWBORN_MIN_FEEDS, SIX_MONTH_FEEDS, KDCA_BREASTMILK_ML, ozToMl,
} from '../lib/infantFeeding'
import {
  STAGES, stageById, stageFor, calcFeeding, resolveAge, completedMonths, daysBetween, minusMonths, minusDays,
  weeksForMonths, completedMonthsFromDays, weeksToMonths, monthsToWeeks, parseWeight, parseScoopMl, scoopPlan,
  validateInputs, DEFAULT_INPUTS, FEEDS_MIN, FEEDS_MAX, WEIGHT_MIN_KG, WEIGHT_MAX_KG, ageSummary, rangeText, fmtMl,
  ageTable, weightTable, stageGuide, ozMlText,
  type AgeMode, type StageId,
} from '../app/tools/cooking/formula-feeding/formulaFeedingUtils'
import { noHandTyped } from './legalText.mjs'

const TODAY = '2026-12-09'
const birthStage = (birth: string): StageId | string => {
  const r = resolveAge('birth', { birth, months: '', weeks: '' }, TODAY)
  return r.ok ? stageFor(r.age).id : r.reason
}
const stageOf = (mode: AgeMode, v: string): StageId | string => {
  const r = resolveAge(mode, { birth: mode === 'birth' ? v : '', months: mode === 'months' ? v : '', weeks: mode === 'weeks' ? v : '' }, TODAY)
  return r.ok ? stageFor(r.age).id : r.reason
}

describe('월령 경계', () => {
  test('생일 — 0·1일 첫 하루이틀, 2~6일 첫 주, 7일~ 1주~1개월', () => {
    assert.equal(birthStage('2026-12-09'), 'd0')
    assert.equal(birthStage('2026-12-08'), 'd0')
    assert.equal(birthStage('2026-12-07'), 'w1')
    assert.equal(birthStage('2026-12-03'), 'w1')
    assert.equal(birthStage('2026-12-02'), 'm0')
  })
  test('생일 — 달력으로 한 달을 채운 날부터 1개월(11/9 → 12/9), 하루 전까지 첫 달', () => {
    assert.equal(birthStage('2026-11-10'), 'm0')
    assert.equal(birthStage('2026-11-09'), 'm1')
    assert.equal(birthStage('2026-10-10'), 'm1')
    assert.equal(birthStage('2026-10-09'), 'm2')
  })
  test('생일 — 11개월은 8~11개월, 돌(12개월)부터는 계산하지 않는다, 오늘 뒤는 미래', () => {
    assert.equal(birthStage('2025-12-10'), 'm8')
    assert.equal(birthStage('2025-12-09'), 'over')
    assert.equal(birthStage('2026-12-10'), 'future')
    assert.equal(birthStage('2026-02-30'), 'invalid')
  })
  test('개월 — 1·2·3·4·5·6·7·8·11 → 구간, 0은 주·생일로, 12는 범위 밖', () => {
    const got = ['1', '2', '3', '4', '5', '6', '7', '8', '11'].map(m => stageOf('months', m))
    assert.deepEqual(got, ['m1', 'm2', 'm2', 'm4', 'm4', 'm6', 'm6', 'm8', 'm8'])
    assert.equal(stageOf('months', '0'), 'monthsZero')
    assert.equal(stageOf('months', '12'), 'over')
    assert.equal(stageOf('months', ''), 'empty')
    assert.equal(stageOf('months', '2.5'), 'invalid')
  })
  test('주 — 1~4주 첫 달, 5주부터 1개월(35일), 9주부터 2개월(63일), 52주 11개월, 53주 범위 밖, 0주는 생일로', () => {
    assert.deepEqual(['1', '4', '5', '8', '9', '17', '18', '26', '34', '35', '52'].map(w => stageOf('weeks', w)),
      ['m0', 'm0', 'm1', 'm1', 'm2', 'm2', 'm4', 'm4', 'm6', 'm8', 'm8'])
    assert.equal(stageOf('weeks', '53'), 'over')
    assert.equal(stageOf('weeks', '0'), 'weeksZero')
  })
  test('구간은 빈틈없이 이어지고 1회 양 아래 끝 ≤ 위 끝', () => {
    for (const s of STAGES) assert.ok(s.perFeedOz[0] <= s.perFeedOz[1] && s.perFeedOz[0] > 0, s.id)
    assert.deepEqual(STAGES.map(s => s.id), ['d0', 'w1', 'm0', 'm1', 'm2', 'm4', 'm6', 'm8'])
  })
})

describe('달력 개월·날짜', () => {
  test('1/31생 → 2월 마지막 날에 1개월(평년 28일·윤년 29일)', () => {
    assert.equal(completedMonths('2026-01-31', '2026-02-27'), 0)
    assert.equal(completedMonths('2026-01-31', '2026-02-28'), 1)
    assert.equal(completedMonths('2028-01-31', '2028-02-28'), 0)
    assert.equal(completedMonths('2028-01-31', '2028-02-29'), 1)
    assert.equal(completedMonths('2026-03-31', '2026-04-30'), 1)
  })
  test('일수·되돌리기', () => {
    assert.equal(daysBetween('2026-11-09', TODAY), 30)
    assert.equal(daysBetween('2025-12-31', '2026-01-01'), 1)
    assert.equal(minusMonths(TODAY, 2), '2026-10-09')
    assert.equal(minusMonths('2026-03-31', 1), '2026-02-28')
    assert.equal(minusMonths('2026-01-15', 13), '2024-12-15')
    assert.equal(minusDays(TODAY, 63), '2026-10-07')
  })
})

describe('주 ↔ 개월', () => {
  test('개월 → 첫 주 → 다시 개월이 같다(1~11개월), 한 주 앞은 전 개월', () => {
    for (let m = 1; m <= 11; m++) {
      const w = weeksForMonths(m)
      assert.equal(completedMonthsFromDays(w * 7), m, `${m}개월 → ${w}주`)
      assert.equal(completedMonthsFromDays((w - 1) * 7), m - 1, `${m}개월의 한 주 앞`)
    }
    assert.equal(weeksForMonths(0), 0)
  })
  test('서로 거꾸로', () => {
    for (const x of [0, 1, 4.5, 8, 26, 52]) assert.ok(Math.abs(monthsToWeeks(weeksToMonths(x)) - x) < 1e-9)
  })
  test('한 줄 요약 — 5.98개월을 6개월로 올려 적지 않는다', () => {
    const r = resolveAge('weeks', { birth: '', months: '', weeks: '26' }, TODAY)
    assert.ok(r.ok)
    if (r.ok) assert.equal(ageSummary(r.age), '26주(182일) ≈ 5.9개월')
    const b = resolveAge('birth', { birth: '2026-10-09', months: '', weeks: '' }, TODAY)
    if (b.ok) assert.equal(ageSummary(b.age), '생후 61일 · 8주 5일 · 2개월')
    const m = resolveAge('months', { birth: '', months: '2', weeks: '' }, TODAY)
    if (m.ok) assert.equal(ageSummary(m.age), '2개월 ≈ 8.6주')
  })
})

describe('하루 최대 상한', () => {
  test('모든 구간·몸무게·횟수에서 하루 위 끝 ≤ 32온스, 1회 × 횟수 = 하루', () => {
    for (const s of STAGES) {
      for (let kg = WEIGHT_MIN_KG; kg <= WEIGHT_MAX_KG; kg += 0.5) {
        for (let n = FEEDS_MIN; n <= FEEDS_MAX; n++) {
          const r = calcFeeding(kg, s, n)
          assert.ok(r.dailyMl[1] <= FORMULA_DAILY_MAX_ML + 1e-9, `${s.id} ${kg}kg ${n}번`)
          assert.ok(r.dailyMl[0] <= r.dailyMl[1] + 1e-9)
          assert.ok(Math.abs(r.perFeedMl[1] * n - r.dailyMl[1]) < 1e-9)
        }
      }
    }
  })
  test('몸무게 어림이 최대를 넘으면 끊긴다 — 5.8 kg은 안, 5.81 kg은 넘음(12.8 lb = 5.806 kg)', () => {
    assert.ok(5.8 * FORMULA_ML_PER_KG_PER_DAY < FORMULA_DAILY_MAX_ML)
    assert.ok(5.81 * FORMULA_ML_PER_KG_PER_DAY > FORMULA_DAILY_MAX_ML)
    const a = calcFeeding(5.8, stageById('m1'), 6), b = calcFeeding(5.81, stageById('m1'), 6)
    assert.equal(a.weightMl! < FORMULA_DAILY_MAX_ML, true)
    assert.equal(b.capped, true)
  })
  test('몸무게 어림은 1주~7개월에만 — 첫 주·8개월부터는 월령 1회 양만', () => {
    const used = STAGES.filter(s => s.useWeightRule).map(s => s.id)
    assert.deepEqual(used, ['m0', 'm1', 'm2', 'm4', 'm6'])
    assert.equal(calcFeeding(3, stageById('d0'), 8).weightMl, null)
    assert.equal(calcFeeding(9, stageById('m8'), 5).weightMl, null)
  })
  test('횟수는 2~12번으로 묶는다', () => {
    assert.equal(calcFeeding(5, stageById('m2'), 1).feeds, FEEDS_MIN)
    assert.equal(calcFeeding(5, stageById('m2'), 30).feeds, FEEDS_MAX)
  })
  test('기본 횟수 — 첫 달 8 · 1개월 7 · 2~3개월 6 · 4개월부터 5', () => {
    assert.deepEqual(STAGES.map(s => s.defaultFeeds), [8, 8, 8, 7, 6, 5, 5, 5])
    assert.equal(stageById('m0').defaultFeeds, NEWBORN_MIN_FEEDS)
    assert.equal(stageById('m6').defaultFeeds, SIX_MONTH_FEEDS[1])
    assert.equal(stageById('m8').defaultFeeds, MENU_8_TO_12.mealFeeds + 1)
  })
  test('기본 횟수에서는 월령 1회 양 아래 끝 × 횟수가 하루 최대를 넘지 않는다', () => {
    for (const s of STAGES) assert.equal(calcFeeding(6, s, s.defaultFeeds).overCap, false, s.id)
  })
})

describe('입력 검증', () => {
  test('몸무게 1.5~15 kg, 소수 둘째 자리까지', () => {
    assert.equal(parseWeight('1.5'), 1.5)
    assert.equal(parseWeight('15'), 15)
    assert.equal(parseWeight('3.25'), 3.25)
    assert.equal(parseWeight('1.4'), null)
    assert.equal(parseWeight('15.1'), null)
    assert.equal(parseWeight('3.255'), null)
    assert.equal(parseWeight(''), null)
    assert.equal(parseWeight('abc'), null)
  })
  test('스푼당 물 5~120 mL', () => {
    assert.equal(parseScoopMl('20'), 20)
    assert.equal(parseScoopMl('60'), 60)
    assert.equal(parseScoopMl('4'), null)
    assert.equal(parseScoopMl('121'), null)
    assert.equal(parseScoopMl(''), null)
  })
  test('저장값 — 기본값은 통과, 모양이 다르면 null', () => {
    assert.deepEqual(validateInputs(JSON.parse(JSON.stringify(DEFAULT_INPUTS))), DEFAULT_INPUTS)
    assert.equal(validateInputs({ ...DEFAULT_INPUTS, mode: 'days' }), null)
    assert.equal(validateInputs({ ...DEFAULT_INPUTS, feeds: 13 }), null)
    assert.equal(validateInputs({ ...DEFAULT_INPUTS, feeds: 6.5 }), null)
    assert.equal(validateInputs({ ...DEFAULT_INPUTS, birth: '2026-13-01' }), null)
    assert.equal(validateInputs({ ...DEFAULT_INPUTS, feedsTouched: 'yes' }), null)
    assert.equal(validateInputs(null), null)
    assert.equal(validateInputs([]), null)
  })
})

describe('분유 스푼', () => {
  test('범위 안 온 스푼 — 136~158 mL ÷ 20 mL = 6.8~7.9 → 7스푼(물 140 mL)', () => {
    const p = scoopPlan([136, 158], 20)
    assert.equal(p.fits, true)
    assert.deepEqual(p.options, [{ scoops: 7, waterMl: 140 }])
  })
  test('범위 안에 온 스푼이 없으면 양옆 두 개 — 141~148 mL ÷ 40 mL → 3스푼(120)·4스푼(160)', () => {
    const p = scoopPlan([141, 148], 40)
    assert.equal(p.fits, false)
    assert.deepEqual(p.options.map(o => o.scoops), [3, 4])
  })
  test('한 스푼보다 적으면 1스푼만', () => {
    const p = scoopPlan([15, 59], 60)
    assert.deepEqual(p.options, [{ scoops: 1, waterMl: 60 }])
  })
})

describe('글자', () => {
  test('범위 글자 — 같으면 하나, mL는 1 단위 반올림', () => {
    assert.equal(rangeText(946.35, 946.35), '946')
    assert.equal(rangeText(814.98, 946.35), '815~946')
    assert.equal(fmtMl(1064.6), '1,065')
  })
  test('온스 글자 — ½과 정의값 mL', () => {
    assert.equal(ozMlText(0.5), '½온스(약 15 mL)')
    assert.equal(ozMlText([3, 4]), '3~4온스(약 89~118 mL)')
    assert.equal(ozMlText([5, 5]), '5온스(약 148 mL)')
  })
})

describe('해설 표', () => {
  test('표 1 — 몸무게 어림은 5.8 kg부터 하루 최대에서 끊긴다', () => {
    const rows = weightTable([5.5, 5.8, 5.81, 6], [8, 6])
    assert.deepEqual(rows.map(r => r.capped), [false, false, true, true])
    assert.equal(fmtMl(rows[0].daily), '896')
    for (const r of rows) assert.ok(r.daily <= FORMULA_DAILY_MAX_ML + 1e-9)
    assert.equal(fmtMl(rows[3].perFeed[0]), '118') // 946.35 ÷ 8
  })
  test('표 2 — 원문 시기 7줄, 온스·mL 함께', () => {
    const rows = ageTable()
    assert.equal(rows.length, 7)
    assert.deepEqual(rows.map(r => r.when), ['첫 하루이틀', '첫 주(신생아)', '1개월', '2개월', '4개월', '6개월', '8~12개월'])
    assert.equal(rows[0].oz, '½온스')
    assert.equal(rows[0].ml, '15 mL')
    assert.equal(rows[1].oz, '1~2온스까지')
    assert.equal(rows[3].ml, '148 mL')
  })
  test('결과 아래 안내 — 1개월 구간의 한밤중 수유 줄은 12파운드를 넘을 때만', () => {
    const m1 = stageById('m1')
    const light = stageGuide(m1, 5.4).notes.join(' ')
    const heavy = stageGuide(m1, 5.5).notes.join(' ')
    assert.ok(!light.includes('한밤중'))
    assert.ok(heavy.includes('12파운드(약 5.4 kg)를 넘으면'))
  })
  test('결과 아래 안내 — 첫 달 몸무게 어림은 하루 최대 안의 값', () => {
    assert.ok(stageGuide(stageById('m0'), 3.8).notes[0].includes('하루 약 619 mL'))
    assert.ok(stageGuide(stageById('m0'), 7).notes[0].includes(`하루 약 ${fmtMl(FORMULA_DAILY_MAX_ML)} mL`))
  })
})

/* 페이지·계산기 문구가 lib 값을 손으로 다시 치지 않았는지 — 바뀌면 보간한 값만 따라 바뀐다 */
describe('손 글자', () => {
  noHandTyped(
    ['app/tools/cooking/formula-feeding/page.tsx', 'app/tools/cooking/formula-feeding/FormulaFeedingClient.tsx'],
    [
      fmtMl(FORMULA_DAILY_MAX_ML), `${FORMULA_DAILY_MAX_OZ}온스`, String(Math.round(FORMULA_ML_PER_KG_PER_DAY)),
      String(ML_PER_FL_OZ), String(KG_PER_LB), fmtMl(ozToMl(MENU_8_TO_12.dailyOz)), `${MENU_8_TO_12.dailyOz}온스`,
      `${KDCA_BREASTMILK_ML.m0to5} mL`, `${KDCA_BREASTMILK_ML.m6to11} mL`,
    ],
  )
})
