import Link from 'next/link'
import FourInsuranceClient from './FourInsuranceClient'
import AdSlot from '@/components/AdSlot'
import { buildMetadata } from '@/lib/seo'
import UpdatedMeta from '@/components/UpdatedMeta'
import { GuideDivider } from "@/components/ToolSection"
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import ToolIconBadge from '@/components/ToolIconBadge'
import { todayStr, yearOf } from '@/lib/date'
import {
  INSURANCE_RATES, PENSION_BASE_CURRENT, previousPensionBase, pensionBasePeriodLabel, insuranceRatesFor, workersCompFor,
  WORKERS_COMP_COMMUTE_PERMILLE, WAGE_CLAIM_LEVY_PERMILLE, UNEMP_RATE_PROPOSAL, DURUNURI, durunuriFor,
  PENSION_RATE_LAW, pensionTotalRateFor, type InsuranceRateYear, type RateSet,
  PENSION_BASE_START_MONTH, UNEMP_EXTRA_HEADCOUNT, UNEMP_EXTRA_PRIORITY, DURUNURI_WORKERS_BELOW, LTC_ELDERLY_AGE,
} from '@/lib/krInsuranceRates'
import { HUMAN_SERVICE_WITHHOLDING_CHANGE, LOCAL_INCOME_TAX_RATIO, NONTAX_MEAL_MONTHLY, humanServiceWithholdingRateAt } from '@/lib/krIncomeTax'
import {
  INSURANCE_MIN_MONTHLY_HOURS, UNEMP_MIN_WEEKLY_HOURS, UNEMP_LONG_TERM_MONTHS, WEEKLY_HOLIDAY_MIN_HOURS,
  PREMIUM_ROUNDING_UNIT, DAILY_WORKER_COVERAGE, EI_INCOME_BASIS,
} from '@/lib/krHourlyPay'
import { NP_WORKPLACE_AGE, NP_START_AGE_SCHEDULE, npStartAgesFrom } from '@/lib/krNationalPension'
import { calc4Insurance, durunuriSupport, PART_TIME_WEEKS_PER_MONTH, UI_BENEFIT_DAYS_RANGE } from './fourInsuranceUtils'
import ToolPage from '@/components/ToolPage'

/* 기준 연도 — 빌드한 날(한국 날짜)이 속한 해의 요율. 1월 1일 0시 자동 재빌드(.github/workflows/date-switch.yml)로 저절로 넘어간다.
   앞 해(YP)와 비교하고, 다음 해 요율이 이미 표에 있으면(12월 빌드) 미리 알린다 */
const TODAY = todayStr()
const Y = insuranceRatesFor(yearOf(TODAY)).year
const rateOf = (y: number): RateSet | null => (y in INSURANCE_RATES ? INSURANCE_RATES[y as InsuranceRateYear] : null)
const R = INSURANCE_RATES[Y]
const YP = Y - 1
const RP = rateOf(YP) ?? R
const YN = Y + 1
const RN = rateOf(YN)
/** 국민연금 요율이 처음 오른 해 — 요율표 첫 해의 요율(1998년부터 9%)보다 높아진 첫 해 */
const RATE_YEARS = (Object.keys(INSURANCE_RATES).map(Number) as InsuranceRateYear[]).sort((a, b) => a - b)
const FLAT_PENSION = INSURANCE_RATES[RATE_YEARS[0]].pension.total
const FIRST_RAISE_YEAR = RATE_YEARS.find(y => INSURANCE_RATES[y].pension.total > FLAT_PENSION) ?? Y

/* 산재보험 — lib 고시 요율(‰)에서 파생. 그 해 고시 전이면 앞 해 고시 요율(fallback). 예시표는 금융·보험업(최저 요율 업종) 기준 */
const WC = workersCompFor(Y)
const WC_PREV = workersCompFor(YP)
const WC_MIN = Math.min(...WC.industries.map(i => i.permille)) / 10          // %
const WC_MAX = Math.max(...WC.industries.map(i => i.permille)) / 10          // %
const WC_EXTRA = (WORKERS_COMP_COMMUTE_PERMILLE + WAGE_CLAIM_LEVY_PERMILLE) / 10 // 0.12%
const WC_FIN = (WC.industries.find(i => i.key === 'finance')?.permille ?? 5) / 10          // 0.5%
const WC_CONS = (WC.industries.find(i => i.key === 'construction')?.permille ?? 35) / 10   // 3.5%
const r4 = (n: number) => Math.round(n * 1e4) / 1e4
/** 앞 해 대비 변화 — 같으면 '동결' */
const delta = (a: number, b: number, unit: '%p' | '%' = '%p') => {
  if (a === b) return '동결'
  const d = unit === '%p' ? r4(b - a) : +((b / a - 1) * 100).toFixed(1)
  return `${d > 0 ? '+' : ''}${d}${unit}`
}

/* 국민연금 기준소득월액 상·하한 — lib 스케줄에서 빌드 시점 구간을 보간 (매년 7월 개정) */
const PB = PENSION_BASE_CURRENT
const PB_PREV = previousPensionBase(PB)
const PB_LABEL = pensionBasePeriodLabel(PB)
/** 금액 글자 — 만원 단위(270만), 1억 이상은 억(6억 — 두루누리 재산 기준) */
const man = (v: number) => v >= 100_000_000
  ? `${Math.floor(v / 100_000_000)}억${v % 100_000_000 ? ` ${(v % 100_000_000 / 10_000).toLocaleString('ko-KR')}만` : ''}`
  : `${(v / 10_000).toLocaleString('ko-KR')}만`
const won = (v: number) => `${Math.round(v).toLocaleString('ko-KR')}원`
/** 장기요양 요율을 '건강보험료 대비 %'로 환산 (0.9448 ÷ 7.19 = 13.14%) */
const ltcOfHealth = (r: RateSet) => (Math.round(r.ltc.rateOfSalary / r.health.total * 1e4) / 100).toFixed(2)

/* ── 계산 예시 — 도구 엔진(calc4Insurance)으로 빌드 시 계산: 월 300만원 · 비과세 0 · 150인 미만 · 금융·보험업 ── */
const SAMPLE = 3_000_000
const calcAt = (year: InsuranceRateYear, salary: number, taxFree = 0, wcRate = WC_FIN + WC_EXTRA) =>
  calc4Insurance({ monthlySalary: salary, taxFreeAmount: taxFree, workersCompRate: wcRate, companySize: 'under150', year, pensionPeriod: PB })
const YP_KEY = (rateOf(YP) ? YP : Y) as InsuranceRateYear
const EX = calcAt(Y, SAMPLE)
const EX_PREV = calcAt(YP_KEY, SAMPLE)
const EMP_UP = EX.employeeTotal - EX_PREV.employeeTotal
const EMP_UP_TF = calcAt(Y, SAMPLE, 200_000).employeeTotal - calcAt(YP_KEY, SAMPLE, 200_000).employeeTotal
const WC_CONS_AMT = calcAt(Y, SAMPLE, 0, WC_CONS + WC_EXTRA).workersEmpr
const EMP_RATE = r4(R.pension.employee + R.health.employee + R.ltc.employee + R.unemp.employee) // 근로자 부담 합계 %
/** 고용보험료율 인상 정부안이 아직 반영되지 않은 해인가 (lib UNEMP_RATE_PROPOSAL) */
const unempPendingFor = (y: number, r: RateSet) => y === UNEMP_RATE_PROPOSAL.year && r.unemp.employee !== UNEMP_RATE_PROPOSAL.employee

/* 프리랜서(인적용역 사업소득) 원천징수 — lib/krIncomeTax 지급일 기준(소득세법 §129①3호). 이 페이지의 비교는 기준 연도(Y) 지급분,
   세율이 바뀌는 해(2027.1.1 지급분부터 3% → 2%, 지방소득세 포함 3.3% → 2.2% — 2026년 세법 개정) 전이면 안내를 덧붙인다 */
const wPct = (r: number) => `${r4(r * 100)}%`
const W_TAX = humanServiceWithholdingRateAt(Y)
const W_TOTAL = r4(W_TAX * (1 + LOCAL_INCOME_TAX_RATIO) * 100)              // 3.3 → 2.2 (%)
const W_CHANGE_YEAR = Number(HUMAN_SERVICE_WITHHOLDING_CHANGE.from.slice(0, 4))
const W_BEFORE_CHANGE = Y < W_CHANGE_YEAR
const W_NEXT_TOTAL_PCT = wPct(HUMAN_SERVICE_WITHHOLDING_CHANGE.after * (1 + LOCAL_INCOME_TAX_RATIO))   // 2.2%
const W_PREV_TOTAL_PCT = wPct(HUMAN_SERVICE_WITHHOLDING_CHANGE.before * (1 + LOCAL_INCOME_TAX_RATIO))  // 3.3%
const W_PCT = `${W_TOTAL}%`
/** '— 2027년 1월 1일 지급분부터 2.2%' 또는 '— 2026년 지급분까지는 3.3%' */
const W_CHANGE_NOTE = W_BEFORE_CHANGE
  ? `${W_CHANGE_YEAR}년 1월 1일 지급분부터 ${W_NEXT_TOTAL_PCT}`
  : `${W_CHANGE_YEAR - 1}년 지급분까지는 ${W_PREV_TOTAL_PCT}`

/* 국민연금 법정 단계 인상 (첫 인상 해 9.5% → 2033 13%) — lib 스케줄 */
const PENSION_STEPS = Array.from({ length: PENSION_RATE_LAW.finalYear - FIRST_RAISE_YEAR + 1 }, (_, i) => FIRST_RAISE_YEAR + i)
  .map(y => ({ y, total: pensionTotalRateFor(y) }))

/* 두루누리 예시 — 월 250만원 신규 근로자 본인 부담분(국민연금 + 고용보험)의 80%, 국민연금은 고시의 월 최대 지원액까지 */
const DURU_RULE = durunuriFor(TODAY)
const DURU = calcAt(Y, 2_500_000)
const DURU_EMP = DURU.pensionEmp + DURU.unempEmp
const DURU_SUP = durunuriSupport(DURU.pensionEmp, DURU.unempEmp, DURU_RULE.rule)
const DURU_PCT = Math.round(DURUNURI.supportRatio * 100)
/** 두루누리 신규 가입자 — 국민연금 고시 §5① '최초가입자이거나 지원신청일 직전 1년간 사업장 가입 이력 없음' */
const DURU_NEW = `국민연금은 처음 가입했거나 지원 신청일 직전 ${DURUNURI.pensionNewLookbackMonths / 12}년간 사업장 가입 이력이 없는 근로자(${DURUNURI.gosi} §5①)`
/** 고용보험 적용 제외가 소득 기준으로 바뀐 해(2027~)인가 */
const EI_INCOME = Y >= EI_INCOME_BASIS.sinceYear

/* 고용안정·직업능력개발 요율 구간의 상시근로자 수 (150인 · 1,000인) — lib 시행령 §12①1호 */
const HC_MID = UNEMP_EXTRA_HEADCOUNT.mid
const HC_LARGE = UNEMP_EXTRA_HEADCOUNT.large.toLocaleString('ko-KR')

/* 노령연금 수급개시연령 — 빌드한 해 이후 받기 시작하는 출생연도들의 범위(만 63~65세)와 마지막 행(1969년생부터 65세) */
const NP_AGES = npStartAgesFrom(Number(todayStr().slice(0, 4)))
const NP_LAST_ROW = NP_START_AGE_SCHEDULE[NP_START_AGE_SCHEDULE.length - 1]
const NP_LAST_FROM = NP_START_AGE_SCHEDULE[NP_START_AGE_SCHEDULE.length - 2].toBirthYear + 1
const NP_AGE_RANGE = `만 ${NP_WORKPLACE_AGE.min}세 이상 ${NP_WORKPLACE_AGE.below}세 미만`

/* 기준소득월액 상·하한이 바뀌는 달(7월) */
const PB_MONTH = PENSION_BASE_START_MONTH

export const metadata = buildMetadata({
  path: '/tools/finance/4-insurance',
  title: `4대보험 계산기 — 국민연금·건강보험·고용보험·산재보험 (${Y}년)`,
  description: `국민연금·건강보험·고용·산재 — 근로자/사업주 부담을 한눈에. 알바·프리랜서 ${W_PCT} 비교, 두루누리 지원 안내와 ${Y}년 최신 요율 자동 반영.`,
  keywords: ['4대보험계산기', '4대보험요율', '국민연금계산', '건강보험계산', '고용보험', '산재보험', '4대보험 사업주부담', '알바 4대보험', `프리랜서 ${W_PREV_TOTAL_PCT}`, `프리랜서 ${W_NEXT_TOTAL_PCT}`, '두루누리'],
})

/** FAQ 1 — 기준 연도 요율이 앞 해와 어떻게 달라졌나 (국민연금 첫 인상 해면 '28년 만', 그 뒤는 단계 인상) */
const PENSION_CHANGE_TEXT = R.pension.total === RP.pension.total
  ? `국민연금은 ${R.pension.total}%로 같고`
  : RP.pension.total === FLAT_PENSION
    ? `<strong>국민연금이 ${RP.pension.total}%에서 ${R.pension.total}%로 ${r4(R.pension.total - RP.pension.total)}%p 인상</strong>되어 ${PENSION_RATE_LAW.flatSinceYear}년 이후 ${Y - PENSION_RATE_LAW.flatSinceYear}년 만에 요율이 바뀌었습니다(${PENSION_RATE_LAW.finalYear}년 ${PENSION_RATE_LAW.finalTotal}%까지 매년 ${PENSION_RATE_LAW.stepTotal}%p 단계 인상).`
    : `<strong>국민연금이 ${RP.pension.total}%에서 ${R.pension.total}%로 ${r4(R.pension.total - RP.pension.total)}%p 올랐습니다</strong>(${FIRST_RAISE_YEAR}년부터 매년 ${PENSION_RATE_LAW.stepTotal}%p씩, ${PENSION_RATE_LAW.finalYear}년 ${PENSION_RATE_LAW.finalTotal}%까지).`
const changeWord = (a: number, b: number) => (a === b ? '그대로이고' : b > a ? '올랐고' : '내렸고')
const UNEMP_TEXT = R.unemp.employee === RP.unemp.employee
  ? `고용보험(실업급여)은 ${r4(R.unemp.employee + R.unemp.employer)}%로 동결되었습니다${unempPendingFor(Y, R) ? `(정부가 ${r4(UNEMP_RATE_PROPOSAL.employee + UNEMP_RATE_PROPOSAL.employer)}%로 올리는 시행령 개정을 추진 중 — 개정되면 바꿉니다)` : ''}`
  : `고용보험(실업급여)은 ${r4(RP.unemp.employee + RP.unemp.employer)}%에서 ${r4(R.unemp.employee + R.unemp.employer)}%로 바뀌었습니다`

const FAQ_LD = [
              {
                q: `${Y}년 4대보험 요율은 얼마나 올랐나요?`,
                a: `${Y}년에는 ${PENSION_CHANGE_TEXT} 건강보험은 ${RP.health.total === R.health.total ? `${R.health.total}%로 동결되었고` : `${RP.health.total}%에서 ${R.health.total}%로 ${changeWord(RP.health.total, R.health.total)}`}, 장기요양보험은 보수 대비 ${RP.ltc.rateOfSalary === R.ltc.rateOfSalary ? `${R.ltc.rateOfSalary}%로 그대로이고` : `${RP.ltc.rateOfSalary}%에서 ${R.ltc.rateOfSalary}%로 ${changeWord(RP.ltc.rateOfSalary, R.ltc.rateOfSalary)}`}, ${UNEMP_TEXT}. 산재보험은 업종별로 고시됩니다. 월급 300만원(비과세 없음) 기준 근로자 부담은 ${YP}년보다 월 약 ${won(Math.round(EMP_UP / 100) * 100)} 늘어납니다(국민연금 +${won(EX.pensionEmp - EX_PREV.pensionEmp)} 포함 · 비과세 20만원이면 약 ${won(Math.round(EMP_UP_TF / 100) * 100)}).`,
              },
              {
                q: '직원 1명 채용 시 회사가 실제 부담하는 금액은 얼마인가요?',
                a: `월급 300만원 직원이면 회사는 <strong>월 약 ${man(Math.round(EX.employerTotal / 10_000) * 10_000)}원의 4대보험을 추가 부담</strong>합니다(${HC_MID}인 미만·금융·보험업 기준). 국민연금 ${won(EX.pensionEmpr)}, 건강보험 ${won(EX.healthEmpr)}, 장기요양 ${won(EX.ltcEmpr)}, 고용보험(실업급여 + 고용안정·직업능력개발) ${won(EX.unempEmpr)}에 산재보험 ${won(EX.workersEmpr)}(출퇴근재해·임금채권부담금 포함 ${r4(WC_FIN + WC_EXTRA)}%)이 더해집니다. 산재 요율이 높은 건설업(${r4(WC_CONS + WC_EXTRA)}%)이면 산재보험만 약 ${won(Math.round(WC_CONS_AMT / 100) * 100)}입니다. 금융·보험업 기준 회사 총 인건비는 월 약 ${man(Math.round(EX.companyTotalCost / 10_000) * 10_000)}원, 연 약 ${man(Math.round(EX.companyTotalCost * 12 / 10_000) * 10_000)}원이며, 퇴직금·연차수당·상여는 별도입니다.`,
              },
              {
                q: '알바도 4대보험에 의무 가입해야 하나요?',
                a: EI_INCOME
                  ? `국민연금·건강보험은 근로시간이 기준입니다. <strong>월 ${INSURANCE_MIN_MONTHLY_HOURS}시간 이상 일하는 알바는 국민연금·건강보험 가입 대상</strong>이고(월 ${INSURANCE_MIN_MONTHLY_HOURS}시간 미만은 원칙적으로 제외, 본인 희망 가입 등 예외 있음), 산재보험은 근로시간과 관계없이 모든 근로자에게 적용됩니다. <strong>고용보험은 ${EI_INCOME_BASIS.sinceYear}년 1월 1일부터 근로시간(월 ${INSURANCE_MIN_MONTHLY_HOURS}시간·주 ${UNEMP_MIN_WEEKLY_HOURS}시간)이 아니라 보수가 시행령으로 정하는 소득기준 이상인지로 적용 여부를 정합니다</strong>(고용보험법 §10 개정). 그 금액은 아직 시행령 개정 전이라 이 계산기는 고용보험을 적용으로 계산하고, ${UNEMP_LONG_TERM_MONTHS}개월 이상 계속 일하거나 일용근로자라면 금액과 관계없이 적용됩니다. ${EI_INCOME_BASIS.sinceYear}년 1월 1일 전에 이미 가입한 사람은 새 기준에 못 미쳐도 이직 전까지 자격이 유지됩니다. 주 ${WEEKLY_HOLIDAY_MIN_HOURS}시간 이상이면 주휴수당도 발생하니 급여 계산 시 함께 확인하세요.`
                  : `근로시간이 기준이 됩니다. <strong>월 ${INSURANCE_MIN_MONTHLY_HOURS}시간(주 ${UNEMP_MIN_WEEKLY_HOURS}시간) 이상 일하는 알바는 국민연금·건강보험·고용보험 가입 대상</strong>이고, 산재보험은 근로시간과 관계없이 모든 근로자에게 적용됩니다. 월 ${INSURANCE_MIN_MONTHLY_HOURS}시간 미만 초단시간 근로자는 국민연금·건강보험이 원칙적으로 제외되고(본인 희망 가입 등 예외 있음), 고용보험도 원칙적으로 제외되지만 <strong>${UNEMP_LONG_TERM_MONTHS}개월 이상 계속 일하거나 일용근로자라면 고용보험이 적용</strong>됩니다. 즉 하루·며칠 단위 일용직 알바도 고용보험은 신고 대상입니다. ${EI_INCOME_BASIS.sinceYear}년 1월 1일부터 고용보험은 근로시간 대신 보수(소득) 기준으로 바뀝니다(고용보험법 §10 개정, 금액은 시행령 개정 전). 주 ${WEEKLY_HOLIDAY_MIN_HOURS}시간 이상이면 주휴수당도 발생하니 급여 계산 시 함께 확인하세요.`,
              },
              {
                q: `프리랜서 ${W_PCT}와 4대보험 급여 중 어느 게 유리한가요?`,
                a: `같은 금액을 받는다면 떼는 비율만 보면 프리랜서가 유리해 보입니다. 프리랜서는 ${W_PCT}(사업소득세 ${wPct(W_TAX)} + 지방소득세 ${wPct(W_TAX * LOCAL_INCOME_TAX_RATIO)})만 원천징수되고(${W_CHANGE_NOTE}), 근로자는 ${Y}년 기준 4대보험만 약 ${EMP_RATE.toFixed(2)}%가 빠집니다(차이 약 ${r4(EMP_RATE - W_TOTAL).toFixed(1)}%p, 근로자는 소득세 별도). 하지만 <strong>프리랜서는 5월 종합소득세 신고로 세금을 다시 정산</strong>하고, 국민연금·건강보험을 지역가입자로 따로 내며, 퇴직금·연차·실업급여를 받기 어렵습니다. 반대로 근로자는 회사가 연금·건강보험의 절반, 고용보험의 절반 이상(고용안정·직업능력개발분 포함), 산재보험 전액을 부담해 줍니다. 계약 형식보다 실제 일하는 방식(출퇴근·업무 지시·전속성)이 근로자라면 근로자로 인정된다는 점도 기억하세요.`,
              },
              {
                q: '두루누리 사회보험료 지원은 어떻게 신청하나요?',
                a: `두루누리는 <strong>근로자 ${DURUNURI_WORKERS_BELOW}명 미만 사업장</strong>에서 월평균보수가 <strong>${man(DURUNURI.payBelow)}원 미만</strong>인 <strong>신규 가입 근로자</strong>의 국민연금·고용보험료 <strong>${DURU_PCT}%를 최대 ${DURUNURI.maxMonths}개월</strong> 지원하는 제도입니다(${DURUNURI.gosi} — 이 기준은 ${yearOf(DURUNURI.through)}년 12월 31일까지 적용). 신규 가입자는 ${DURU_NEW}를 말하고, 재산 과세표준이 ${man(DURUNURI.propertyBelow)}원 이상이거나 종합소득이 연 ${man(DURUNURI.incomeBelow)}원 이상이면 지원에서 빠집니다. 국민연금 지원은 사업주·근로자 각각 월 ${won(DURUNURI.pensionMonthlyCap)}까지입니다. 사업주가 4대보험 취득신고를 할 때 함께 신청하면 되며, 고용보험 쪽 세부 요건은 두루누리 누리집이나 근로복지공단(1588-0075), 국민연금은 국민연금공단(1355)에서 확인하세요. 예: 월 250만원 신규 근로자면 본인 부담 국민연금 ${won(DURU.pensionEmp)} + 고용보험 ${won(DURU.unempEmp)} 중 국민연금 ${won(DURU_SUP.pension)}(월 최대 지원액)과 고용보험 ${won(DURU_SUP.unemp)}, 합계 약 ${won(DURU_SUP.total)}을 지원받습니다.`,
              },
              {
                q: '월급에서 비과세 식대는 4대보험 계산에서 빠지나요?',
                a: `네. 4대보험료는 비과세 소득을 뺀 보수를 기준으로 매기므로 식대(월 ${man(NONTAX_MEAL_MONTHLY)}원 이내) 같은 비과세 수당은 제외됩니다. 이 계산기의 「비과세」 칸에 넣으면 국민연금·건강·장기요양·고용·산재보험 모두 줄어든 보수로 계산됩니다. 월급 300만원 중 20만원이 비과세면 근로자 부담 4대보험은 월 ${won(calcAt(Y, SAMPLE, 200_000).employeeTotal)}으로, 비과세가 없을 때(${won(EX.employeeTotal)})보다 약 ${won(Math.round((EX.employeeTotal - calcAt(Y, SAMPLE, 200_000).employeeTotal) / 10) * 10)} 적습니다.`,
              },
            ]

export default function FourInsurancePage() {
  return (
    <ToolPage width={760} slug="/tools/finance/4-insurance">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/finance/4-insurance" />4대보험 계산기
      </h1>
      <p className="tp-lead">
        국민연금·건강·고용·산재 — 근로자/사업주 부담 정확히. <strong style={{ color: 'var(--text)' }}>알바·프리랜서 비교</strong>까지.
      </p>

      <UpdatedMeta date="2026년 12월" basis={`${Y}년 4대보험 요율·국민연금 기준소득월액 상·하한(${PB_LABEL})·두루누리 ${DURUNURI.gosi} 기준`} sources={[{"label":"4대 사회보험 정보연계센터","href":"https://www.4insure.or.kr"},{"label":"국민연금공단","href":"https://www.nps.or.kr"},{"label":"국민건강보험공단","href":"https://www.nhis.or.kr"},{"label":"고용노동부(산재보험료율 고시)","href":"https://www.moel.go.kr"},{"label":"국가법령정보센터 — 고용보험법","href":"https://www.law.go.kr/법령/고용보험법"},{"label":"두루누리 사회보험료 지원","href":"https://insurancesupport.or.kr"}]} />

      {/* buildDate: SSG와 hydration이 같은 기준일을 쓰도록 빌드 시점 날짜를 전달 (FourInsuranceClient useAsOfDate 참고) */}
      <FourInsuranceClient buildDate={TODAY} />

      {/* 본문 광고 */}
      <AdSlot position="in-article" minHeight={200} />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* ── 1. 기준 연도 요율 한눈에 ── */}
        <div>
          <h2 className="g-h2">
            {Y}년 4대보험 요율 한눈에 보기
          </h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 480 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['보험', '총 요율', '근로자', '사업주'].map((h, i) => (
                    <th scope="col" key={i} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { n: '국민연금',          c: 'var(--sky-500)', t: `${R.pension.total}%`,  e: `${R.pension.employee}%`,  r: `${R.pension.employer}%` },
                  { n: '건강보험',          c: 'var(--red-600)', t: `${R.health.total}%`, e: `${R.health.employee}%`, r: `${R.health.employer}%` },
                  { n: '장기요양보험*',     c: 'var(--orange-600)', t: `${R.ltc.rateOfSalary}%`, e: `${R.ltc.employee}%`, r: `${R.ltc.employer}%` },
                  { n: '고용보험 (실업급여)', c: 'var(--cyan-600)', t: `${r4(R.unemp.employee + R.unemp.employer)}%`,  e: `${R.unemp.employee}%`,  r: `${R.unemp.employer}%` },
                  { n: '고용보험 (고용안정·직업능력개발)', c: 'var(--cyan-600)', t: `${R.unemp.extra.under150}~${R.unemp.extra.over1000}%`, e: '0%', r: `${R.unemp.extra.under150}~${R.unemp.extra.over1000}%` },
                  { n: '산재보험',          c: 'var(--yellow-700)', t: `업종별 ${WC_MIN}~${WC_MAX}% 등`, e: '0%', r: '100%' },
                ].map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700, boxShadow: `inset 3px 0 0 0 ${r.c}`, paddingLeft: 16 }}>{r.n}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontFamily: 'var(--font-sans)', fontWeight: 800 }}>{r.t}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.e}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{r.r}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
            * 장기요양보험은 보수월액 기준 {R.ltc.rateOfSalary}% (건강보험료의 약 {ltcOfHealth(R)}%로 환산)<br />
            {unempPendingFor(Y, R) && <>* 고용보험(실업급여)은 현행 시행령 요율 {r4(R.unemp.employee + R.unemp.employer)}%입니다. 정부가 {UNEMP_RATE_PROPOSAL.year}년부터 {r4(UNEMP_RATE_PROPOSAL.employee + UNEMP_RATE_PROPOSAL.employer)}%(근로자·사업주 각 {UNEMP_RATE_PROPOSAL.employee}%)로 올리는 시행령 개정을 추진 중이지만 아직 개정 전이라, 개정되면 계산기 요율을 바꿉니다.<br /></>}
            * 고용안정·직업능력개발 요율은 {HC_MID}인 미만 {R.unemp.extra.under150}%, {HC_MID}인 이상 우선지원대상기업 {UNEMP_EXTRA_PRIORITY[Y]}%, {HC_MID}인 이상 {HC_LARGE}인 미만 {R.unemp.extra.under1000}%, {HC_LARGE}인 이상 {R.unemp.extra.over1000}%로 사업주만 냅니다(계산기는 우선지원대상기업 구간을 따로 두지 않았습니다).<br />
            * 산재보험은 사업종류별 고시 요율(예: 금융·보험업 {WC_FIN}%, 건설업 {WC_CONS}%{WC.fallback ? ` — ${Y}년 요율 고시 전이라 ${WC.year}년 고시 요율` : ''})에 출퇴근재해 {WORKERS_COMP_COMMUTE_PERMILLE / 10}%가 더해지고, 임금채권부담금 {WAGE_CLAIM_LEVY_PERMILLE / 10}%도 사업주가 함께 냅니다. 광업·임업 등 고위험 업종은 요율이 더 높습니다.
          </p>
        </div>

        {/* ── 2. 기준 연도 변경사항 (앞 해 대비) ── */}
        <div>
          <h2 className="g-h2">
            {Y}년 4대보험 변경사항
          </h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 440 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['항목', `${YP}년`, `${Y}년`, '변화'].map((h, i) => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { k: '국민연금 (합계)', a: `${RP.pension.total}%`, b: `${R.pension.total}%`, d: delta(RP.pension.total, R.pension.total) },
                  { k: '건강보험 (합계)', a: `${RP.health.total}%`, b: `${R.health.total}%`, d: delta(RP.health.total, R.health.total) },
                  { k: '장기요양 (보수 대비)', a: `${RP.ltc.rateOfSalary}%`, b: `${R.ltc.rateOfSalary}%`, d: `건보료의 ${ltcOfHealth(RP)}% → ${ltcOfHealth(R)}%` },
                  { k: '고용보험 실업급여 (합계)', a: `${r4(RP.unemp.employee + RP.unemp.employer)}%`, b: `${r4(R.unemp.employee + R.unemp.employer)}%`, d: unempPendingFor(Y, R) ? '동결(인상 추진 중)' : delta(RP.unemp.employee, R.unemp.employee) },
                  { k: '산재보험 평균 요율', a: `${WC_PREV.avg}%`, b: WC.fallback ? `고시 전` : `${WC.avg}%`, d: WC.fallback ? `${WC.year}년 ${WC.avg}%로 계산` : '업종별 고시' },
                  ...(PB_PREV ? [
                    { k: '국민연금 기준소득월액 상한', a: `${man(PB_PREV.max)}원`, b: `${man(PB.max)}원`, d: `${PB_LABEL} 적용` },
                    { k: '국민연금 기준소득월액 하한', a: `${man(PB_PREV.min)}원`, b: `${man(PB.min)}원`, d: `매년 ${PB_MONTH}월 조정` },
                  ] : []),
                ].map((r, i) => (
                  <tr key={r.k} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg3)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.k}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', whiteSpace: 'nowrap' }}>{r.a}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700, whiteSpace: 'nowrap' }}>{r.b}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--muted)', fontSize: 13 }}>{r.d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            국민연금 요율은 {PENSION_RATE_LAW.flatSinceYear}년부터 {FLAT_PENSION}%로 묶여 있다가 {FIRST_RAISE_YEAR}년 1월에 처음 올랐고, 기준소득월액 상·하한은 요율과 달리 매년 {PB_MONTH}월에 바뀝니다. 그래서 같은 해 안에서도 1~{PB_MONTH - 1}월과 {PB_MONTH}~12월의 국민연금 상한 적용액이 다를 수 있습니다. 계산기는 오늘 날짜에 적용되는 상·하한 구간과 그해 요율을 자동으로 고릅니다(1월 1일에 새해 요율로 넘어갑니다).
          </p>
          {Y === EI_INCOME_BASIS.sinceYear && (
            <p className="g-p">
              {Y}년 1월 1일부터 고용보험은 적용 여부를 근로시간(월 {INSURANCE_MIN_MONTHLY_HOURS}시간·주 {UNEMP_MIN_WEEKLY_HOURS}시간)이 아니라 <strong>보수가 시행령으로 정하는 소득기준 이상인지</strong>로 정합니다(고용보험법 §10, 법률 제{EI_INCOME_BASIS.act.no}호). 그 금액을 정하는 시행령은 아직 개정 전이라, 계산기는 단시간 근로자의 고용보험을 적용으로 가정해 계산합니다.
            </p>
          )}
          {RN && (
            <Callout tone="note" title={`${YN}년 1월 1일부터 바뀌는 요율`}>
              국민연금 {R.pension.total}% → <strong>{RN.pension.total}%</strong>, 건강보험 {R.health.total === RN.health.total ? `${RN.health.total}% 동결` : <>{R.health.total}% → <strong>{RN.health.total}%</strong></>}, 장기요양 보수 대비 {R.ltc.rateOfSalary}% → <strong>{RN.ltc.rateOfSalary}%</strong>(건보료의 {ltcOfHealth(RN)}%)로 정해졌습니다.
              {unempPendingFor(YN, RN) && <> 고용보험(실업급여)은 정부가 {r4(R.unemp.employee + R.unemp.employer)}% → {r4(UNEMP_RATE_PROPOSAL.employee + UNEMP_RATE_PROPOSAL.employer)}% 인상을 추진 중이지만 시행령 개정 전이라 현행 요율로 둡니다.</>}
              {YN === EI_INCOME_BASIS.sinceYear && <> 고용보험 적용 기준도 근로시간에서 보수(소득) 기준으로 바뀝니다.</>}
              {' '}계산기 위의 연도 버튼에서 {YN}년을 고르면 미리 계산해 볼 수 있고, 1월 1일부터는 {YN}년 요율이 기본으로 선택됩니다.
            </Callout>
          )}
        </div>

        {/* ── 3. 국민연금 단계 인상 ── */}
        <div>
          <h2 className="g-h2">국민연금 보험료율 단계 인상 일정</h2>
          <p className="g-p">
            2025년 국민연금법 개정으로 보험료율은 {FIRST_RAISE_YEAR}년 {pensionTotalRateFor(FIRST_RAISE_YEAR)}%에서 매년 {PENSION_RATE_LAW.stepTotal}%p씩 올라 {PENSION_RATE_LAW.finalYear}년 {PENSION_RATE_LAW.finalTotal}%에서 멈춥니다. 근로자와 회사가 절반씩 부담하므로 월급 300만원 근로자의 본인 부담이 연도별로 어떻게 달라지는지 계산했습니다(기준소득월액 상·하한 안쪽이라 상한 조정의 영향은 없음).
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 400 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['연도', '총 요율', '근로자 부담', '월 300만원 본인 부담'].map((h, i) => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PENSION_STEPS.map((r, i) => (
                  <tr key={r.y} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg3)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }}>{r.y}년</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--accent-ink)', fontWeight: 700 }}>{r.total}%</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)' }}>{r4(r.total / 2)}%</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text)', whiteSpace: 'nowrap' }}>{won(SAMPLE * r.total / 200)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── 4. 보험별 가이드 ── */}
        <div>
          <h2 className="g-h2">
            보험별 가이드
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            {[
              { n: '국민연금',     c: 'var(--sky-500)', d: `${NP_AGE_RANGE} 근로자가 사업장가입자. 노령연금은 출생연도에 따라 만 ${NP_AGES.min}~${NP_AGES.max}세(${NP_LAST_FROM}년생부터 ${NP_LAST_ROW.age}세)에 받기 시작. 기준소득월액 ${man(PB.min)}~${man(PB.max)}원(${PB_LABEL}).` },
              { n: '건강보험',     c: 'var(--red-600)', d: '직장가입자는 회사와 절반씩 부담, 자영업자는 지역가입자. 소득 요건을 채운 가족은 피부양자로 등록 가능. 매년 4월 전년도 보수 기준으로 보험료를 정산.' },
              { n: '장기요양보험', c: 'var(--orange-600)', d: `${LTC_ELDERLY_AGE}세 이상 또는 노인성 질병이 있는 사람이 등급 판정을 받으면 방문요양·요양시설 급여. 건강보험료와 함께 부과.` },
              { n: '고용보험',     c: 'var(--cyan-600)', d: `비자발적 이직 시 구직급여(가입기간·나이에 따라 ${UI_BENEFIT_DAYS_RANGE}), 출산전후휴가·육아휴직 급여, 국민내일배움카드 등 직업훈련 지원.` },
              { n: '산재보험',     c: 'var(--yellow-700)', d: '사업주가 100% 부담. 업무상 재해·질병을 보장하며 2018년부터 출퇴근 재해도 포함. 단시간·일용 근로자도 적용.' },
            ].map((g, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderTop: `3px solid ${g.c}`, borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                <p style={{ fontSize: 13, color: g.c, fontWeight: 700, marginBottom: 6 }}>{g.n}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{g.d}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── 5. 직원 1명 채용 시 회사 부담 ── */}
        <div>
          <h2 className="g-h2">
            직원 1명 채용 시 회사 실제 부담
          </h2>
          <p className="g-p">
            월급 {man(SAMPLE)}원 · 비과세 없음 · {HC_MID}인 미만 · 금융·보험업 · {Y}년 요율 기준으로 계산기 「사업주」 탭과 같은 식을 돌린 결과입니다. 근로자와 회사가 각각 얼마를 내는지 나란히 보면 회사 부담이 왜 더 큰지 드러납니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 420 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['항목', '근로자', '사업주'].map((h, i) => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: i === 0 ? 'left' : 'right', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { i: `국민연금 (${R.pension.employee}%씩)`, e: EX.pensionEmp, r: EX.pensionEmpr },
                  { i: `건강보험 (${R.health.employee}%씩)`, e: EX.healthEmp, r: EX.healthEmpr },
                  { i: `장기요양 (${R.ltc.employee}%씩)`, e: EX.ltcEmp, r: EX.ltcEmpr },
                  { i: `고용보험 (${R.unemp.employee}% / ${r4(R.unemp.employer + R.unemp.extra.under150)}%)`, e: EX.unempEmp, r: EX.unempEmpr },
                  { i: `산재보험 (${WC_FIN}% + ${WC_EXTRA}%)`, e: 0, r: EX.workersEmpr },
                  { i: '4대보험 합계', e: EX.employeeTotal, r: EX.employerTotal, a: true },
                ].map((row, i) => (
                  <tr key={row.i} style={{ borderBottom: '1px solid var(--border)', background: row.a ? 'var(--accent-dim)' : (i % 2 === 0 ? 'transparent' : 'var(--bg2)') }}>
                    <td style={{ padding: '10px 12px', color: row.a ? 'var(--accent-ink)' : 'var(--text)', fontWeight: row.a ? 800 : 600 }}>{row.i}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: row.a ? 'var(--accent-ink)' : 'var(--text)', fontWeight: row.a ? 800 : 600, whiteSpace: 'nowrap' }}>{won(row.e)}</td>
                    <td style={{ padding: '10px 12px', textAlign: 'right', color: row.a ? 'var(--accent-ink)' : 'var(--text)', fontWeight: row.a ? 800 : 600, whiteSpace: 'nowrap' }}>{won(row.r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            근로자는 월 {won(EX.employeeTotal)}을 떼여 4대보험 공제 후 {won(EX.netSalary)}을 받고(소득세 별도), 회사는 월급에 {won(EX.employerTotal)}을 더해 <strong>월 약 {won(Math.round(EX.companyTotalCost / 10) * 10)}, 연 약 {man(Math.round(EX.companyTotalCost * 12 / 10_000) * 10_000)}원</strong>을 씁니다. 월급의 약 {(EX.employerTotal / SAMPLE * 100).toFixed(1)}%가 회사 몫 보험료이고, 퇴직금(연 1개월분 수준)·연차수당·상여는 여기에 포함되지 않습니다.
          </p>
          <p className="g-p">
            계산 순서는 ① 월급에서 비과세 수당을 빼 보수월액을 구하고 ② 국민연금만 기준소득월액 상·하한({man(PB.min)}~{man(PB.max)}원)으로 자른 뒤 ③ 각 요율을 곱하는 방식입니다. 실제 고지서는 보험마다 {PREMIUM_ROUNDING_UNIT}원 미만을 절사합니다. 또 건강·고용·산재보험은 신고한 보수로 먼저 매긴 뒤 다음 해에 실제 받은 보수로 정산하고, 국민연금은 정산 대신 매년 {PB_MONTH}월 기준소득월액을 다시 정하므로 계산기 값과 몇십 원~몇만 원 차이가 날 수 있습니다.
          </p>
        </div>

        {/* ── 6. 두루누리 지원 ── */}
        <div>
          <h2 className="g-h2">
            두루누리 사회보험료 지원
          </h2>
          <p className="g-p">
            소규모 사업장의 저임금 근로자와 사업주가 내는 국민연금·고용보험료 일부를 나라에서 지원하는 제도입니다. 보수·재산·소득 기준과 지원 수준은 고시로 정하는데, 지금 기준({DURUNURI.gosi})은 {yearOf(DURUNURI.through)}년 12월 31일까지 적용됩니다.{DURU_RULE.inForce ? '' : ' 오늘은 그 적용 기간 밖이라 새 고시를 꼭 확인하세요.'}
          </p>
          <ul className="g-list">
            <li><strong>사업장</strong> — 근로자 {DURUNURI_WORKERS_BELOW}명 미만</li>
            <li><strong>근로자</strong> — 월평균보수(국민연금은 기준소득월액) {man(DURUNURI.payBelow)}원 미만, 재산 과세표준 {man(DURUNURI.propertyBelow)}원 미만, 종합소득 연 {man(DURUNURI.incomeBelow)}원 미만</li>
            <li><strong>신규 가입자</strong> — {DURU_NEW}. 고용보험 쪽 이력 기준은 근로복지공단에서 확인</li>
            <li><strong>지원 내용</strong> — 사업주·근로자가 각각 내는 국민연금·고용보험료의 {DURU_PCT}%(국민연금은 각각 월 {won(DURUNURI.pensionMonthlyCap)}까지), 최대 {DURUNURI.maxMonths}개월</li>
            <li><strong>신청</strong> — 4대보험 취득신고 때 함께 신청 · 국민연금공단 1355, 근로복지공단 1588-0075</li>
          </ul>
          <p className="g-p">
            예를 들어 월 250만원 신규 근로자라면 본인 부담 국민연금 {won(DURU.pensionEmp)}과 고용보험 {won(DURU.unempEmp)}을 합한 {won(DURU_EMP)} 가운데 국민연금 {won(DURU_SUP.pension)}{DURU_SUP.pension < Math.floor(DURU.pensionEmp * DURUNURI.supportRatio / 10) * 10 ? '(월 최대 지원액)' : ''}과 고용보험 {won(DURU_SUP.unemp)}, 합계 약 {won(DURU_SUP.total)}을 매달 지원받습니다({Y}년 요율). 사업주 부담분도 따로 지원되므로, 직원을 새로 뽑는 소상공인은 채용 비용을 따질 때 이 금액을 빼고 계산하는 것이 맞습니다.
          </p>
        </div>

        {/* ── 7. 알바 의무 가입 ── */}
        <div>
          <h2 className="g-h2">
            알바 4대보험 의무 가입 기준
          </h2>
          <p className="g-p">
            알바·단시간 근로자는 보험마다 적용 기준이 조금씩 다릅니다. 흔히 &lsquo;월 {INSURANCE_MIN_MONTHLY_HOURS}시간 미만이면 4대보험 없음&rsquo;으로 알지만, 고용보험과 산재보험은 예외가 있습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 480 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['보험', '가입 대상', '주요 적용 제외'].map(h => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: '13px' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ['국민연금', `${NP_AGE_RANGE} 근로자`, `월 ${INSURANCE_MIN_MONTHLY_HOURS}시간 미만 단시간 근로자(본인 희망 가입 등 예외 있음), ${DAILY_WORKER_COVERAGE.minMonths}개월 미만 일용근로자(${DAILY_WORKER_COVERAGE.minMonths}개월 이상 이어지며 월 ${DAILY_WORKER_COVERAGE.pensionMinDaysPerMonth}일 이상 등 요건을 채우면 가입)`],
                  ['건강보험', '모든 근로자', `월 ${INSURANCE_MIN_MONTHLY_HOURS}시간 미만 단시간 근로자, ${DAILY_WORKER_COVERAGE.minMonths}개월 미만 일용근로자`],
                  ['고용보험', '모든 근로자', EI_INCOME
                    ? `보수가 시행령 소득기준 미만(${EI_INCOME_BASIS.sinceYear}년부터, 금액은 시행령 개정 전) — 단, ${UNEMP_LONG_TERM_MONTHS}개월 이상 계속 근로하거나 일용근로자면 적용`
                    : `월 ${INSURANCE_MIN_MONTHLY_HOURS}시간(주 ${UNEMP_MIN_WEEKLY_HOURS}시간) 미만 — 단, ${UNEMP_LONG_TERM_MONTHS}개월 이상 계속 근로하거나 일용근로자면 적용(${EI_INCOME_BASIS.sinceYear}년부터는 보수 기준)`],
                  ['산재보험', '근로시간·기간과 무관하게 모든 근로자', '없음(사업주 100% 부담)'],
                ].map(([k, who, ex], i) => (
                  <tr key={k} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg3)' }}>
                    <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: 700, whiteSpace: 'nowrap' }}>{k}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--text)' }}>{who}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{ex}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            {EI_INCOME
              ? <>계산기의 「알바」 탭은 주당 근무시간 × {PART_TIME_WEEKS_PER_MONTH}주로 월 근로시간을 추정해 {INSURANCE_MIN_MONTHLY_HOURS}시간 이상이면 국민연금·건강보험 공제를 넣고, 고용보험료(월 보수의 {R.unemp.employee}%)는 소득기준 금액이 정해지기 전이라 시간과 관계없이 넣습니다.</>
              : <>계산기의 「알바」 탭은 주당 근무시간 × {PART_TIME_WEEKS_PER_MONTH}주로 월 근로시간을 추정해 {INSURANCE_MIN_MONTHLY_HOURS}시간 이상이면 국민연금·건강·고용보험 공제를 넣고, {INSURANCE_MIN_MONTHLY_HOURS}시간 미만이면 공제 없이 보여 줍니다. 일용직이거나 {UNEMP_LONG_TERM_MONTHS}개월 넘게 일할 예정이라면 {INSURANCE_MIN_MONTHLY_HOURS}시간 미만이어도 고용보험료(월 보수의 {R.unemp.employee}%)는 빠진다고 보고 계산하세요.</>} 주 {WEEKLY_HOLIDAY_MIN_HOURS}시간 이상이면 주휴수당이 붙어 월급 자체가 커지는 점도 탭에 반영되어 있습니다.
          </p>
        </div>

        {/* ── 8. 프리랜서 vs 4대보험 ── */}
        <div>
          <h2 className="g-h2">
            프리랜서 {W_PCT} vs 근로자 4대보험 차이
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
            <div style={{ background: 'color-mix(in srgb, var(--purple-600) 5%, transparent)', border: '1px solid color-mix(in srgb, var(--purple-600) 30%, transparent)', borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
              <p style={{ fontSize: 14, color: 'var(--purple-600)', fontWeight: 700, marginBottom: 8 }}>프리랜서 (사업소득자)</p>
              <ul style={{ paddingLeft: 18, margin: 0, fontSize: 13, color: 'var(--text)', lineHeight: 1.85 }}>
                <li>원천징수 {W_PCT} (사업소득세 {wPct(W_TAX)} + 지방소득세 {wPct(W_TAX * LOCAL_INCOME_TAX_RATIO)}) — {W_CHANGE_NOTE}</li>
                <li>5월 종합소득세 신고로 세금 정산</li>
                <li>필요경비 공제 가능 (장부·증빙 필요)</li>
                <li>국민연금·건강보험은 지역가입자로 본인이 전액 부담</li>
                <li>예술인·노무제공자(특고)는 고용보험 적용 대상(노무제공자는 산재보험도 적용, 예술인 산재는 임의가입)</li>
              </ul>
            </div>
            <div style={{ background: 'color-mix(in srgb, var(--accent) 4%, transparent)', border: '1px solid var(--accent)', borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
              <p style={{ fontSize: 14, color: 'var(--accent-ink)', fontWeight: 700, marginBottom: 8 }}>근로자 (4대보험)</p>
              <ul style={{ paddingLeft: 18, margin: 0, fontSize: 13, color: 'var(--text)', lineHeight: 1.85 }}>
                <li>4대보험 본인 부담 약 {EMP_RATE.toFixed(1)}% ({Y}년)</li>
                <li>소득세 별도 (간이세액표로 매월 원천징수 → 연말정산)</li>
                <li>국민연금·건강보험 절반과 산재보험 전액을 회사가 부담</li>
                <li>퇴직금·연차·해고 제한 등 근로기준법 보호</li>
              </ul>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <Callout tone="warn" title={`위장 프리랜서(가짜 ${W_PREV_TOTAL_PCT}) 주의`}>
              출퇴근 시간이 정해져 있고 회사의 업무 지시를 받는 등 실질이 근로자라면, 계약서가 프리랜서 계약이어도 근로자로 인정되어 4대보험·퇴직금·연차 대상이 됩니다. 의심되면 고용노동부 고객상담센터 <strong>1350</strong> 또는 노무사 상담을 권장합니다.
            </Callout>
          </div>
        </div>

        {/* FAQ 직후 광고 슬롯 */}
        <AdSlot position="between-tools" minHeight={250} />

        {/* ── 9. FAQ ── */}
        <div>
          <Faq items={FAQ_LD} />
        </div>

        {/* ── 10. 관련 도구 ── */}
        <div>
          <h2 className="g-h2">
            함께 쓰면 좋은 도구
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {[
              { href: '/tools/finance/salary',     name: '연봉 실수령액 계산기',  desc: `${Y}년 기준 세후 월 실수령액` },
              { href: '/tools/finance/installment',name: '카드 할부 계산기',      desc: '월 납부액·일시불 vs 무이자 비교' },
              { href: '/tools/finance/vat',        name: '부가세 계산기',         desc: '공급가액·부가세 역산 계산' },
              { href: '/tools/finance/cost-rate',  name: '음식점 원가율 계산기',    desc: '재료비·배달 수수료·실질 원가율' },
              { href: '/tools/finance/car-cost',   name: '자동차 유지비 계산기',  desc: '유류비·보험·소모품·감가상각' },
              { href: '/tools/finance/loan',       name: '대출이자 계산기',       desc: '원리금균등·원금균등 비교' },
            ].map((t, i) => (
              <Link
                key={i}
                href={t.href}
                style={{
                  display: 'block',
                  padding: '14px 16px',
                  background: 'var(--bg2)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-m)',
                  textDecoration: 'none',
                  transition: 'border-color 0.15s',
                }}
              >
                <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>{t.name}</p>
                <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.5 }}>{t.desc}</p>
              </Link>
            ))}
          </div>
        </div>

      </div>
    </ToolPage>
  )
}
