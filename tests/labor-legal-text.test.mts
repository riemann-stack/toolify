/* 노무·사회보험 계산기 — 문구 속 법정 수치의 단일 소스(lib) 연결 회귀 테스트 (node:test)
   실행: npx tsx --test tests/labor-legal-text.test.mts
   - 4대보험·국민연금·실업급여·퇴직금·연차·알바 급여 계산기의 페이지·계산기·Utils에 지금의 lib 값
     (krInsuranceRates·krNationalPension·krUnemployment·krLabor·krHourlyPay, 퇴직소득공제 표는 krIncomeTax 'A 노무 점검' 묶음)을
     손으로 다시 치지 않는다. 금지 문구도 lib 값으로 만든다 — 법이 바뀌어 lib 값을 고치면 바뀐 값이 금지된다.
   - 3.3%·2.2% 원천징수 꼴은 tests/tax-legal-text가 막는다(여기서 다시 막지 않는다).
   - 막지 않는 것: 예시 입력(만 35세·월급 300만원·소정급여일수 150일·비과세 20만원·가입 20년·1969년생 예시·하루 9시간),
     달력 관례(89~92일·365 ÷ 7 ÷ 12·30일 월·90일 가정), 원문을 대조하지 못한 고시 값(두루누리 270만원·80%·36개월, IRP 이전 예외 300만원),
     연도 표시, 평균임금 3개월이 입력 칸 셋인 구조의 칸 이름('3개월 전'·'상세 (3개월 각각)'). (2026-12-04) */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
// '.mjs'로 적어야 tsc(allowImportingTsExtensions 없음)와 tsx가 모두 legalText.mts를 찾는다
import { code, has, man, noHandTyped, pctText, wonForms } from './legalText.mjs'
import {
  ANNUAL_LEAVE, AVG_WAGE_MONTHS, AVG_WAGE_PROBATION_EXCLUDE_MONTHS, HOURS_AVG_WEEKS, LEAVE_MIN_WEEKLY_HOURS, LEAVE_MIN_WORKERS,
  RETIREMENT_PAY, WAGE_CLAIM_YEARS, WAGE_DELAY_INTEREST_RATE,
} from '../lib/krLabor'
import {
  BENEFIT_DAYS_2019, COVERAGE_BRACKETS, UI_2019_REFORM_SINCE, UI_BENEFIT_RATE, UI_DAILY_FLOOR_RATE, UI_DAILY_WORK_HOURS,
  UI_EARLY_REEMPLOY, UI_ELIGIBILITY, UI_RECEIPT, UI_SENIOR_AGE, UI_WAGE_CAP_SCHEDULE,
  avgDailyFromMonthly, coverageBracket, uiDailyCapFor, uiDailyFloor, uiPriorThreeMonthDays,
} from '../lib/krUnemployment'
import {
  NP_A_VALUE_2026, NP_A_VALUE_AVG_YEARS, NP_DEFER_RATE, NP_DEPENDENT_OTHER_YEAR, NP_DEPENDENT_SPOUSE_YEAR, NP_EARLY_RATE,
  NP_EXTRA_RATE_PER_YEAR, NP_FULL_COVERAGE_MONTHS, NP_MAX_ADJUST_YEARS, NP_MIN_COVERAGE_MONTHS, NP_PAY_RATE_BASE,
  NP_PAY_RATE_PER_YEAR, NP_PROPORTION_CONSTANT, NP_START_AGE_SCHEDULE, NP_WORKPLACE_AGE, npAValuePeriodLabel, npStartAgeRowLabel,
  pensionStartAge,
} from '../lib/krNationalPension'
import {
  DURUNURI_WORKERS_BELOW, INSURANCE_RATES, LTC_ELDERLY_AGE, MONTHLY_WORK_HOURS, PENSION_BASE_SCHEDULE, PENSION_BASE_START_MONTH,
  PENSION_RATE_LAW, UNEMP_EXTRA_HEADCOUNT, UNEMP_EXTRA_PRIORITY, minHourlyWageFor, pensionBasePeriodLabel,
} from '../lib/krInsuranceRates'
import {
  BREAK_RULES, BREAK_WAIVER_4H, DAILY_WORKER_COVERAGE, HOLIDAY_SPLIT_HOURS, INSURANCE_MIN_MONTHLY_HOURS, MIN_WAGE_PENALTY,
  NIGHT_WINDOW, OVERTIME_WEEKLY_LIMIT, PREMIUM_RATES, PREMIUM_ROUNDING_UNIT, PROBATION_MIN_WAGE, UNEMP_LONG_TERM_MONTHS,
  WEEKLY_HOLIDAY_MIN_HOURS, WEEKS_PER_MONTH, WEEK_LEGAL_HOURS, weeklyHolidayHours,
} from '../lib/krHourlyPay'
import {
  LOCAL_INCOME_TAX_RATIO, NONTAX_MEAL_MONTHLY, RETIREMENT_ANNUALIZE_MONTHS, RETIREMENT_ANNUITY_WITHHOLDING_SHARE,
  RETIREMENT_CONVERTED_DEDUCTION, RETIREMENT_SERVICE_DEDUCTION, retirementConvertedDeduction, retirementServiceDeduction,
} from '../lib/krIncomeTax'
import { SMALL_TAX_EXEMPT_LIMIT, TAX_ROUNDING_UNIT } from '../lib/krFinancialIncomeTax'
import {
  BASIC_RATE_RANGE, BONUS_SHARE_TEXT, DC_SHARE_TEXT, LOCAL_TAX_PCT, calcThreeMonthPeriod, parseDate,
} from '../app/tools/finance/severance/severanceUtils'
import { UI_BENEFIT_PCT, UI_FLOOR_PCT, UI_REFORM_LABEL } from '../app/tools/finance/unemployment-benefit/unemploymentUtils'
import { PART_TIME_WEEKS_PER_MONTH, UI_BENEFIT_DAYS_RANGE } from '../app/tools/finance/4-insurance/fourInsuranceUtils'
import { FULL_COVERAGE_LABEL, MIN_COVERAGE_LABEL } from '../app/tools/finance/national-pension/nationalPensionUtils'
import { MAX_NIGHT_HOURS } from '../app/tools/finance/hourly-pay/hourlyPayUtils'

const T = 'app/tools/finance/'
const files = (dir: string, client: string, utils: string) => [`${T}${dir}/page.tsx`, `${T}${dir}/${client}.tsx`, `${T}${dir}/${utils}.ts`]
const INS = files('4-insurance', 'FourInsuranceClient', 'fourInsuranceUtils')
const NP = files('national-pension', 'NationalPensionClient', 'nationalPensionUtils')
const UI = files('unemployment-benefit', 'UnemploymentClient', 'unemploymentUtils')
const SEV = files('severance', 'SeveranceClient', 'severanceUtils')
const AL = files('annual-leave', 'AnnualLeaveClient', 'annualLeaveUtils')
const HP = files('hourly-pay', 'HourlyPayClient', 'hourlyPayUtils')

const R25 = INSURANCE_RATES[2025], R26 = INSURANCE_RATES[2026]
const HC = UNEMP_EXTRA_HEADCOUNT
const MIN_Y = NP_MIN_COVERAGE_MONTHS / 12, FULL_Y = NP_FULL_COVERAGE_MONTHS / 12
const AGE_LAST = NP_START_AGE_SCHEDULE.length - 1
const AGE_LAST_LABEL = npStartAgeRowLabel(AGE_LAST)                    // '1969년생 이후'
const AGE_LAST_FROM = NP_START_AGE_SCHEDULE[AGE_LAST - 1].toBirthYear + 1
const WPM = Math.round(WEEKS_PER_MONTH * 1000) / 1000                  // 4.345
const BREAK_SHORT = BREAK_RULES[BREAK_RULES.length - 1]
const ANNUITY = RETIREMENT_ANNUITY_WITHHOLDING_SHARE.map((r, i, a) => ({ fromYear: i === 0 ? 1 : a[i - 1].upToYear + 1, pct: Math.round(r.share * 100) }))
const eokMan = (won: number) => won >= 1e8
  ? `${Math.floor(won / 1e8)}억${won % 1e8 ? ` ${man(won % 1e8)}만원` : '원'}`
  : `${man(won)}만원`

describe('lib 값 — 노무·사회보험 법정 수치(조문 대조 2026-12-04)', () => {
  test('lib 값 — 퇴직급여 1년·주 15시간·30일분·14일·55세·DC 1/12, 평균임금 3개월·수습 3개월, 지연이자 연 20%', () => {
    assert.deepEqual(
      [RETIREMENT_PAY.minServiceYears, RETIREMENT_PAY.minWeeklyHours, RETIREMENT_PAY.daysPerYear, RETIREMENT_PAY.payWithinDays,
        RETIREMENT_PAY.irpExemptAge, RETIREMENT_PAY.irpTransferSince, RETIREMENT_PAY.dcAnnualWageDivisor],
      [1, 15, 30, 14, 55, '2022-04-14', 12])
    assert.deepEqual([AVG_WAGE_MONTHS, AVG_WAGE_PROBATION_EXCLUDE_MONTHS, WAGE_DELAY_INTEREST_RATE, HOURS_AVG_WEEKS], [3, 3, 0.2, 4])
  })
  test('lib 값 — 연차 출근율 80%·15일·25일·11일, 상시 5명, 주 15시간, 시효 3년', () => {
    assert.deepEqual([ANNUAL_LEAVE.attendanceMinPct, ANNUAL_LEAVE.base, ANNUAL_LEAVE.cap, ANNUAL_LEAVE.firstYearMonthlyMax], [80, 15, 25, 11])
    assert.deepEqual([LEAVE_MIN_WORKERS, LEAVE_MIN_WEEKLY_HOURS, WAGE_CLAIM_YEARS], [5, 15, 3])
  })
  test('lib 값 — 구직급여 60%·하한 80%·18개월 중 180일·12개월(최대 4년)·대기 7일·50세·2019.10.1·조기재취업 1/2·12개월', () => {
    assert.deepEqual([UI_BENEFIT_RATE, UI_DAILY_FLOOR_RATE, UI_DAILY_WORK_HOURS], [0.6, 0.8, 8])
    assert.deepEqual(UI_ELIGIBILITY, { baseMonths: 18, minInsuredDays: 180 })
    assert.deepEqual(UI_RECEIPT, { months: 12, maxExtendedYears: 4, waitingDays: 7 })
    assert.deepEqual([UI_SENIOR_AGE, UI_2019_REFORM_SINCE], [50, '2019-10-01'])
    assert.deepEqual(UI_EARLY_REEMPLOY, { minRemainingShare: 0.5, payShare: 0.5, minEmployedMonths: 12 })
  })
  test('lib 값 — 소정급여일수 120~270일, 가입기간 구간 경계(개월)가 구간 이름의 햇수와 맞다', () => {
    const days = Object.values(BENEFIT_DAYS_2019).flatMap(o => Object.values(o))
    assert.deepEqual([Math.min(...days), Math.max(...days)], [120, 270])
    for (const b of COVERAGE_BRACKETS) {
      const [lo, hi] = (b.label.match(/\d+/g) ?? []).map(Number)
      if (b.label.endsWith('미만') && hi === undefined) {   // '1년 미만'
        assert.equal(coverageBracket(lo * 12 - 1), b.id); assert.notEqual(coverageBracket(lo * 12), b.id)
      } else {
        assert.equal(coverageBracket(lo * 12), b.id, b.label)
        assert.notEqual(coverageBracket(lo * 12 - 1), b.id, b.label)
        if (hi !== undefined) { assert.equal(coverageBracket(hi * 12 - 1), b.id, b.label); assert.notEqual(coverageBracket(hi * 12), b.id, b.label) }
      }
      for (const n of b.short.match(/\d+/g) ?? []) assert.ok(b.label.includes(`${n}년`), `${b.short} ↔ ${b.label}`)
    }
  })
  test('lib 값 — 국민연금 1.29·10년(120개월)·20년(240개월)·지급률 50% + 연 5%p·초과 연 5%·A값 3년 평균·18세 이상 60세 미만·조기/연기 5년', () => {
    assert.deepEqual([NP_PROPORTION_CONSTANT, NP_MIN_COVERAGE_MONTHS, NP_FULL_COVERAGE_MONTHS], [1.29, 120, 240])
    assert.deepEqual([NP_PAY_RATE_BASE, NP_PAY_RATE_PER_YEAR, NP_EXTRA_RATE_PER_YEAR, NP_A_VALUE_AVG_YEARS], [0.5, 0.05, 0.05, 3])
    assert.equal(NP_PAY_RATE_BASE + NP_PAY_RATE_PER_YEAR * (FULL_Y - MIN_Y), 1)            // 20년에 지급률 100%
    assert.deepEqual(NP_WORKPLACE_AGE, { min: 18, below: 60 })
    assert.deepEqual([NP_MAX_ADJUST_YEARS, NP_EARLY_RATE, NP_DEFER_RATE], [5, 0.06, 0.072])
    assert.deepEqual([MIN_COVERAGE_LABEL, FULL_COVERAGE_LABEL], ['10년(120개월)', '20년(240개월)'])
  })
  test('lib 값 — 노령연금 수급개시연령(부칙 제8541호 §8) 1952년 이전 60세 → 1969년생 이후 65세', () => {
    const cases: [number, number][] = [[1940, 60], [1952, 60], [1953, 61], [1956, 61], [1957, 62], [1960, 62], [1961, 63], [1964, 63],
      [1965, 64], [1968, 64], [1969, 65], [2000, 65]]
    for (const [y, age] of cases) assert.equal(pensionStartAge(y), age, String(y))
    assert.deepEqual([AGE_LAST_LABEL, AGE_LAST_FROM], ['1969년생 이후', 1969])
  })
  test('lib 값 — 4대보험 장기요양 65세·두루누리 10명 미만·고용안정 요율 구간 150명/1,000명·우선지원 0.45%·상·하한 7월', () => {
    assert.deepEqual([LTC_ELDERLY_AGE, DURUNURI_WORKERS_BELOW, HC.mid, HC.large, UNEMP_EXTRA_PRIORITY[2026], PENSION_BASE_START_MONTH],
      [65, 10, 150, 1_000, 0.45, 7])
    for (const p of PENSION_BASE_SCHEDULE) assert.equal(Number(p.from.slice(5, 7)), PENSION_BASE_START_MONTH, p.from)
    assert.equal(PART_TIME_WEEKS_PER_MONTH, 4.345)
    assert.equal(UI_BENEFIT_DAYS_RANGE, '120~270일')
  })
  test('lib 값 — 알바 휴게 4시간 30분·8시간 1시간, §54 단서 시행일 = 공포 후 6개월이 지난 날, 벌칙 3년·2천만원, 일용 1개월·월 8일', () => {
    assert.deepEqual(BREAK_RULES.map(r => [r.minWorkHours, r.minBreakMinutes]), [[8, 60], [4, 30]])
    const [y, m, d] = BREAK_WAIVER_4H.act.promulgated.split('-').map(Number)
    const since = new Date(y, m - 1 + BREAK_WAIVER_4H.act.effectiveAfterMonths, d + 1)   // 민법 §157 초일 불산입 → 기간 끝 다음 날
    assert.equal(`${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`, BREAK_WAIVER_4H.since)
    assert.deepEqual(MIN_WAGE_PENALTY, { prisonYears: 3, fineMax: 20_000_000 })
    assert.deepEqual(DAILY_WORKER_COVERAGE, { minMonths: 1, pensionMinDaysPerMonth: 8 })
    assert.equal(MAX_NIGHT_HOURS, 7 * (24 - NIGHT_WINDOW.start + NIGHT_WINDOW.end))
  })
  test('lib 값 — 세액·보험료 끝수가 같은 10원 단위(알바 표 4 자료 줄의 \'각 10원 미만 버림\')', () => {
    assert.equal(TAX_ROUNDING_UNIT, PREMIUM_ROUNDING_UNIT)
    assert.equal(PREMIUM_ROUNDING_UNIT, 10)
  })
  test('lib 값 — 퇴직소득 근속연수공제·환산급여공제(소득세법 §48①), 연분연승 12, 연금수령 원천징수 70·60·50%', () => {
    assert.deepEqual([5, 10, 20, 30].map(y => retirementServiceDeduction(y)), [5_000_000, 15_000_000, 40_000_000, 70_000_000])
    assert.deepEqual([8e6, 7e7, 1e8, 3e8, 4e8].map(v => retirementConvertedDeduction(v)), [8_000_000, 45_200_000, 61_700_000, 151_700_000, 186_700_000])
    // 표 행이 이어진다 — 다음 행의 base = 앞 행 식의 경계값
    for (let i = 1; i < RETIREMENT_SERVICE_DEDUCTION.length; i++) {
      const p = RETIREMENT_SERVICE_DEDUCTION[i - 1], r = RETIREMENT_SERVICE_DEDUCTION[i]
      assert.equal(r.base, p.base + p.perYear * (p.upToYears - p.fromYears)); assert.equal(r.fromYears, p.upToYears)
    }
    for (let i = 1; i < RETIREMENT_CONVERTED_DEDUCTION.length; i++) {
      const p = RETIREMENT_CONVERTED_DEDUCTION[i - 1], r = RETIREMENT_CONVERTED_DEDUCTION[i]
      assert.equal(r.base, Math.round(p.base + (p.upTo - p.from) * p.rate)); assert.equal(r.from, p.upTo)
    }
    assert.equal(RETIREMENT_ANNUALIZE_MONTHS, 12)
    assert.deepEqual(ANNUITY, [{ fromYear: 1, pct: 70 }, { fromYear: 11, pct: 60 }, { fromYear: 21, pct: 50 }])
  })
  test('lib 값 — 평균임금 3개월이 계산 함수에 쓰인다(실업급여 간편 모드·두 계산기의 산정기간 일수)', () => {
    assert.equal(avgDailyFromMonthly(3_000_000, 90), 100_000)                       // 300만 × 3 ÷ 90일
    for (const iso of ['2026-02-28', '2026-04-30', '2026-05-15', '2026-05-30', '2026-09-30', '2026-12-20', '2028-02-29']) {
      assert.equal(calcThreeMonthPeriod(parseDate(iso)).days, uiPriorThreeMonthDays(iso), iso)
    }
  })
  test('문구 조각 — lib 값에서 만든 글자(부동소수 꼬리 없음)', () => {
    assert.deepEqual([BONUS_SHARE_TEXT, DC_SHARE_TEXT, LOCAL_TAX_PCT, BASIC_RATE_RANGE], ['3/12', '1/12', 10, '6~45%'])
    assert.deepEqual([UI_BENEFIT_PCT, UI_FLOOR_PCT, UI_REFORM_LABEL], [60, 80, '2019.10.'])
    assert.deepEqual([uiDailyCapFor(2026), uiDailyFloor(UI_DAILY_WORK_HOURS, 2026)], [68_100, 66_048])
    assert.equal((NP_PAY_RATE_PER_YEAR / 12 * 100).toFixed(3), '0.417')
  })
})

/* ── 문구에 손으로 다시 친 법정 수치 ─────────────────────── */

/** 여섯 계산기 모두 — 월 209시간(최저임금 월 환산)·4주 평균(§18③·퇴직급여법 §4①)·상시 4명 이하(§11②)·평균임금 3/12·월 4.345주 */
const COMMON = [
  `${MONTHLY_WORK_HOURS}시간`, `÷ ${MONTHLY_WORK_HOURS}`, `/${MONTHLY_WORK_HOURS}배`,
  `${HOURS_AVG_WEEKS}주 평균`, `${HOURS_AVG_WEEKS}주간 평균`, `${LEAVE_MIN_WORKERS - 1}명 이하`,
  `${AVG_WAGE_MONTHS}/12`, String(WPM),
]

describe('문구에 법정 수치를 손으로 치지 않는다 — 4대보험', () => {
  noHandTyped(INS, [
    ...COMMON,
    `${INSURANCE_MIN_MONTHLY_HOURS}시간`, `>= ${INSURANCE_MIN_MONTHLY_HOURS}`, `${WEEKLY_HOLIDAY_MIN_HOURS}시간`, `>= ${WEEKLY_HOLIDAY_MIN_HOURS}`,
    `${UNEMP_LONG_TERM_MONTHS}개월`,
    `${DURUNURI_WORKERS_BELOW}명 미만`, `${DURUNURI_WORKERS_BELOW}인 미만`, `< ${DURUNURI_WORKERS_BELOW}`,
    `${HC.mid}인`, `${HC.large.toLocaleString('ko-KR')}인`, `${HC.large}인`, `${HC.mid}~${HC.large - 1}인`,
    `${UNEMP_EXTRA_PRIORITY[2026]}%`, ...Object.values(R26.unemp.extra).map(v => `+${v}%`),
    `매년 ${PENSION_BASE_START_MONTH}월`, `1~${PENSION_BASE_START_MONTH - 1}월`, `${PENSION_BASE_START_MONTH}~12월`,
    `${NP_WORKPLACE_AGE.min}세 이상`, `${NP_WORKPLACE_AGE.below}세 미만`, `${AGE_LAST_FROM}년생`, `${LTC_ELDERLY_AGE}세`,
    `${PREMIUM_ROUNDING_UNIT}원 미만`,
    `${DAILY_WORKER_COVERAGE.minMonths}개월 이상`, `${DAILY_WORKER_COVERAGE.minMonths}개월 미만`, `월 ${DAILY_WORKER_COVERAGE.pensionMinDaysPerMonth}일`,
    `식대(월 ${man(NONTAX_MEAL_MONTHLY)}만원`, `식대 월 ${man(NONTAX_MEAL_MONTHLY)}만원`,
    ...[R25, R26].flatMap(r => [`${r.pension.total}% →`, `→ ${r.pension.total}%`, `${r.health.total}%`, `${r.ltc.rateOfSalary}%`]),
    `${PENSION_RATE_LAW.flatSinceYear}년 이후`, UI_BENEFIT_DAYS_RANGE,
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 국민연금', () => {
  noHandTyped(NP, [
    ...COMMON,
    String(NP_PROPORTION_CONSTANT), String(NP_EXTRA_RATE_PER_YEAR), `Math.min(${NP_MAX_ADJUST_YEARS},`,
    `${NP_A_VALUE_AVG_YEARS}년 평균`, `${NP_A_VALUE_AVG_YEARS}년간 평균`, NP_A_VALUE_2026.toLocaleString('ko-KR'),
    `${MIN_Y}년(${NP_MIN_COVERAGE_MONTHS}개월)`, `${FULL_Y}년(${NP_FULL_COVERAGE_MONTHS}개월)`,
    `${MIN_Y}년 ${pctText(NP_PAY_RATE_BASE)}`, `${FULL_Y}년 100%`, `${FULL_Y}년에 100%`, `${(NP_PAY_RATE_PER_YEAR / 12 * 100).toFixed(3)}%p`,
    `${pctText(NP_EXTRA_RATE_PER_YEAR)}씩`, `1년당 ${pctText(NP_EXTRA_RATE_PER_YEAR)}`,
    `최대 ${NP_MAX_ADJUST_YEARS}년`, `${NP_MAX_ADJUST_YEARS}년 안에서`,
    `${MIN_Y}년만`, `최소 가입 ${MIN_Y}년`, `가입기간 ${MIN_Y}년`, `${MIN_Y}년 가입`, `${FULL_Y}년을 넘`, `${FULL_Y}년 초과`,
    // 1969년생은 예시 입력으로도 쓰여(조기·연기 표 '1969년생 이후(정상 개시 …)') 질문·규칙 꼴만 막는다
    `${AGE_LAST_FROM}년생은`, `${AGE_LAST_LABEL} 출생자`, `${AGE_LAST_LABEL}는`,
    ...NP_START_AGE_SCHEDULE.slice(0, AGE_LAST).map((_, i) => npStartAgeRowLabel(i)), ...NP_START_AGE_SCHEDULE.map(r => `만 ${r.age}세`),
    NP_DEPENDENT_SPOUSE_YEAR.toLocaleString('ko-KR'), NP_DEPENDENT_OTHER_YEAR.toLocaleString('ko-KR'),
    npAValuePeriodLabel(), ...PENSION_BASE_SCHEDULE.map(pensionBasePeriodLabel), `매년 ${PENSION_BASE_START_MONTH}월`,
    ...PENSION_BASE_SCHEDULE.flatMap(p => [p.min, p.max].map(v => v.toLocaleString('ko-KR'))),
    ...[NP_EARLY_RATE, NP_DEFER_RATE, NP_EARLY_RATE / 12, NP_DEFER_RATE / 12, NP_EARLY_RATE * NP_MAX_ADJUST_YEARS,
      NP_DEFER_RATE * NP_MAX_ADJUST_YEARS, 1 + NP_DEFER_RATE * NP_MAX_ADJUST_YEARS].map(pctText),
    `${NP_WORKPLACE_AGE.below}세`,
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 실업급여', () => {
  const days = [...new Set(Object.values(BENEFIT_DAYS_2019).flatMap(o => Object.values(o)))]
  // 150일(만 35세·1~3년 예시)과 120일(150일 중 30일 받은 예시의 남은 날)은 예시라 뺀다
  const exampleDays = [BENEFIT_DAYS_2019.under50.y1to3, BENEFIT_DAYS_2019.under50.lt1]
  noHandTyped(UI, [
    ...COMMON,
    `${UI_BENEFIT_PCT}%`, `×${UI_BENEFIT_RATE.toFixed(2)}`, `×${UI_BENEFIT_RATE}`, `* ${UI_BENEFIT_RATE}`, `${UI_FLOOR_PCT}%`,
    `${UI_SENIOR_AGE}세`, `${UI_RECEIPT.months}개월`, `${UI_ELIGIBILITY.baseMonths}개월`, `${UI_ELIGIBILITY.minInsuredDays}일`,
    `${UI_RECEIPT.waitingDays}일은 대기기간`, `최대 ${UI_RECEIPT.maxExtendedYears}년`, UI_REFORM_LABEL, `각 ${R26.unemp.employee}%`,
    ...COVERAGE_BRACKETS.map(b => b.short).filter(s => /~|\+/.test(s)),
    `× ${AVG_WAGE_MONTHS} ÷`, `${UI_DAILY_WORK_HOURS}시간`,
    ...days.filter(d => !exampleDays.includes(d)).map(d => `${d}일`),
    ...[uiDailyCapFor(2026), uiDailyFloor(UI_DAILY_WORK_HOURS, 2026), uiDailyFloor(UI_DAILY_WORK_HOURS, 2027),
      ...UI_WAGE_CAP_SCHEDULE.map(r => r.wageCap), ...UI_WAGE_CAP_SCHEDULE.map(r => uiDailyCapFor(r.fromYear))].map(v => v.toLocaleString('ko-KR')),
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 퇴직금', () => {
  const R = RETIREMENT_PAY
  const Y = R.minServiceYears
  const A12 = RETIREMENT_ANNUALIZE_MONTHS
  noHandTyped(SEV, [
    ...COMMON,
    `${R.minWeeklyHours}시간`, `${R.payWithinDays}일`, `${R.irpExemptAge}세`, `연 ${pctText(WAGE_DELAY_INTEREST_RATE)}`,
    // 1년: '1년 미만 끝수 절상'(소득세법 시행령 §105)은 다른 규칙이라 발생 요건 꼴만 막는다
    `유일한 절벽은 ${Y}년`, `${Y}년을 채우`, `${Y}년 이후엔`, `계속근로기간 ${Y}년`, `계속근로 ${Y}년`, `${Y}년 이상 +`, `(${Y}년 이상`,
    `${Y}년은 달력`, `${Y}년 뒤 같은`, `${Y}년 도달일`, `<strong>${Y}년</strong>`, `${Y}년 미만 근무`,
    `× ${R.daysPerYear}일`, `× ${R.daysPerYear} ×`, `* ${R.daysPerYear} *`, `임금총액의 ${DC_SHARE_TEXT}`,
    `× ${A12} ÷ 근속연수`, `× ${A12} / 근속연수`, `근속연수 ÷ ${A12}`, `근속연수 / ${A12}`, `${A12}배`, `* ${A12} /`,
    BASIC_RATE_RANGE, `(${LOCAL_TAX_PCT}%)`, `× ${LOCAL_TAX_PCT}%`, `* ${LOCAL_INCOME_TAX_RATIO}`,
    `${100 - ANNUITY[0].pct}~${100 - ANNUITY[ANNUITY.length - 1].pct}%`, ...ANNUITY.slice(1).map(a => `${a.fromYear}년차`),
    `${ANNUITY[0].pct}%(연금`, `${ANNUITY[0].pct}%</strong>(연금`,
    `(${AVG_WAGE_PROBATION_EXCLUDE_MONTHS}개월 이내)`, `* ${AVG_WAGE_MONTHS} / 12`, `- ${AVG_WAGE_MONTHS}) /`, `monthlyHours = ${MONTHLY_WORK_HOURS}`,
    ...RETIREMENT_SERVICE_DEDUCTION.flatMap(r => [`${eokMan(r.perYear)} ×`, ...(r.base ? [`${eokMan(r.base)} +`] : [])]),
    ...RETIREMENT_CONVERTED_DEDUCTION.flatMap(r => [
      ...(r.base ? [`${eokMan(r.base)} +`, `${r.base / 10_000} +`] : []),
      ...(Number.isFinite(r.upTo) ? [`${eokMan(r.upTo)} 이하`, `${eokMan(r.upTo)} 초과`, `<= ${r.upTo / 10_000})`] : []),
    ]),
    `${WEEK_LEGAL_HOURS + weeklyHolidayHours(WEEK_LEGAL_HOURS)}시간`, `주휴 ${weeklyHolidayHours(WEEK_LEGAL_HOURS)}시간`,
    String(Math.round((WEEK_LEGAL_HOURS + weeklyHolidayHours(WEEK_LEGAL_HOURS)) * WEEKS_PER_MONTH * 10) / 10),
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 연차', () => {
  noHandTyped(AL, [
    ...COMMON,
    `${ANNUAL_LEAVE.attendanceMinPct}%`, `${ANNUAL_LEAVE.base}일`, `${ANNUAL_LEAVE.cap}일`, `${ANNUAL_LEAVE.firstYearMonthlyMax}일`,
    `매 ${ANNUAL_LEAVE.addEveryYears}년`, `${LEAVE_MIN_WORKERS}명 이상`, `${LEAVE_MIN_WORKERS}명 미만`, `${LEAVE_MIN_WEEKLY_HOURS}시간`,
    `${WAGE_CLAIM_YEARS}년이 지나`, `${WAGE_CLAIM_YEARS}년 안에`,
  ])
})

describe('문구에 법정 수치를 손으로 치지 않는다 — 알바 급여', () => {
  noHandTyped(HP, [
    ...COMMON,
    `${WEEK_LEGAL_HOURS}시간`, `${BREAK_SHORT.minWorkHours}시간 ${BREAK_SHORT.minBreakMinutes}분`,
    `공포 후 ${BREAK_WAIVER_4H.act.effectiveAfterMonths}개월`, `${TAX_ROUNDING_UNIT}원 미만`, `${PREMIUM_ROUNDING_UNIT}원 미만`,
    `${MIN_WAGE_PENALTY.prisonYears}년 이하`, `${MIN_WAGE_PENALTY.fineMax / 10_000_000}천만원`, ...wonForms(MIN_WAGE_PENALTY.fineMax),
    `${LEAVE_MIN_WEEKLY_HOURS}시간`, `${RETIREMENT_PAY.minServiceYears}년 이상·주`, `7 * ${24 - NIGHT_WINDOW.start + NIGHT_WINDOW.end}`,
    `${INSURANCE_MIN_MONTHLY_HOURS}시간`, `${1 + PREMIUM_RATES.overtime}배`, `${OVERTIME_WEEKLY_LIMIT}시간`, pctText(PROBATION_MIN_WAGE.rate),
    `${PROBATION_MIN_WAGE.maxMonths}개월`, `${NIGHT_WINDOW.start}시`, `${HOLIDAY_SPLIT_HOURS}시간 이내`, `${HOLIDAY_SPLIT_HOURS}시간 초과`,
    `${LEAVE_MIN_WORKERS}명 이상`, `${LEAVE_MIN_WORKERS}명 미만`, ...wonForms(SMALL_TAX_EXEMPT_LIMIT), '1천원',
    ...[2025, 2026, 2027].map(y => minHourlyWageFor(y).toLocaleString('ko-KR')),
  ])
})

describe(`평균임금 ${AVG_WAGE_MONTHS}개월 — 입력 칸 이름만 두고 손으로 치지 않는다(실업급여·퇴직금)`, () => {
  // 칸이 셋인 입력 구조의 자리 이름은 그대로 둔다 — 산정기간이 바뀌면 칸 수부터 바뀐다
  const allowed = [`'${AVG_WAGE_MONTHS}개월 전'`, `상세 (${AVG_WAGE_MONTHS}개월 각각)`]
  for (const f of [...UI, ...SEV]) {
    test(`${f.split('/').slice(-2).join('/')} — ${AVG_WAGE_MONTHS}개월`, () => {
      let src = code(f)
      for (const a of allowed) src = src.split(a).join('')
      for (const bad of [`${AVG_WAGE_MONTHS}개월`, `${AVG_WAGE_MONTHS + 1}개월`]) assert.ok(!has(src, bad), `${f}에 '${bad}' — lib 값을 보간하세요`)
    })
  }
})
