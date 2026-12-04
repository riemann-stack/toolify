import Link from 'next/link'
import YearEndTaxClient from './YearEndTaxClient'
import { buildMetadata } from '@/lib/seo'
import UpdatedMeta from '@/components/UpdatedMeta'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Disclaimer from '@/components/Disclaimer'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import {
  calcYearEnd, cardDeduction, childTaxCredit, childCreditBirthYears, CHILD_CREDIT_AGE_RULES, YEAR_END_TAX_YEAR,
  CARD_LIMIT_LOW, CARD_LIMIT_HIGH, CARD_CHILD_ADD_LOW, CARD_CHILD_ADD_HIGH, CARD_CHILD_ADD_MAX_KIDS,
  CARD_EXTRA_LIMIT_LOW, CARD_EXTRA_LIMIT_HIGH, CARD_THRESHOLD_RATE, CARD_RATE_CREDIT, CARD_RATE_CHECK, CARD_RATE_MARKET, CARD_RATE_CULTURE,
  CARD_LOW_GROSS_CUT, PERSONAL_DEDUCTION, MEDICAL_OTHERS_LIMIT, MEDICAL_RATE_PREMATURE, MEDICAL_RATE_INFERTILITY,
  DEPENDENT_INCOME_LIMIT, DONATION_RATE_HIGH, DONATION_RATE_LOW, EDUCATION_RATE, LOCAL_TAX_RATE,
  MEDICAL_FLOOR_RATE, MEDICAL_RATE, PENSION_CREDIT_GROSS_CUT, PENSION_CREDIT_RATE_HIGH, PENSION_CREDIT_RATE_LOW,
  PENSION_SAVINGS_LIMIT, PENSION_TOTAL_LIMIT, RENT_GROSS_CAP, RENT_LIMIT, RENT_RATE_HIGH, RENT_RATE_LOW,
  STANDARD_TAX_CREDIT, medicalCreditBase, rentCreditRate,
  CARD_REFORM, ELDERLY_ADD, ELDERLY_AGE, HOUSING_RENT_LOAN, IRP_YOUTH_CREDIT, RENT_YOUTH_CREDIT, dependentIncomeRuleFor, pensionAccountCreditRate,
  rentLimitFor,
  type ChildCreditAgeRule, type YearEndInput,
} from '@/lib/krYearEndTax'
import { BRACKETS_2026 } from '@/lib/krIncomeTax'
import {
  DONATION_CUT_TEXT, MEDICAL_UNLIMITED_WHO, PENSION_RATE_TEXT, RENT_CAP_TEXT, RENT_RATE_TEXT, sameRateText,
} from './yearEndTaxUtils'

export const metadata = buildMetadata({
  path: '/tools/finance/year-end-tax',
  title: '연말정산 계산기 — 2026년 귀속 환급·추가납부 시뮬레이터',
  description:
    '총급여와 신용카드·연금저축·의료비·월세 등 공제를 넣으면 결정세액과 기납부세액을 비교해 예상 환급·추가납부액을 추정합니다. 2026년 귀속 소득(2027년 초 연말정산) 기준.',
  keywords: [
    '연말정산 계산기',
    '환급금 계산',
    '연말정산 미리보기',
    '연말정산 환급',
    '추가납부 계산',
    '결정세액 계산',
    '연금저축 세액공제',
    '신용카드 소득공제',
  ],
})

const strong: React.CSSProperties = { color: 'var(--text)' }
const th: React.CSSProperties = { padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, whiteSpace: 'nowrap' }
const tdLabel: React.CSSProperties = { padding: '10px 12px', color: 'var(--text)', fontWeight: 600 }

const TH: React.CSSProperties = { padding: '9px 10px', textAlign: 'right', color: 'var(--muted)', fontWeight: 600, fontSize: 13, borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' }
const TD: React.CSSProperties = { padding: '9px 10px', textAlign: 'right', borderBottom: '1px solid var(--border)', color: 'var(--text)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }

/* ── 본문 표 — 계산기와 같은 lib/krYearEndTax(calcYearEnd)로 빌드 시점 계산 ──
   가정: 본인 1명(부양가족 없음), 국민연금·건강·고용보험료는 계산기 추정값, 그 밖의 공제 없음. 금액은 지방소득세 포함 */
const won = (v: number) => `${Math.round(v).toLocaleString('ko-KR')}원`
const input = (gross: number, o: Partial<YearEndInput> = {}): YearEndInput => ({
  gross, dependents: 0, children: 0, youngChildren: 0, elderly: 0, disabled: 0,
  creditCard: 0, checkCash: 0, marketTransit: 0, pensionSavings: 0, irp: 0, insurance: 0,
  medical: 0, education: 0, donation: 0, monthlyRent: 0, isHomeless: false,
  nationalPension: null, otherInsurance: null, prepaidTax: null, prepaidIncludesLocal: true, ...o,
})
/** 체크카드 열 예시 금액 — 신용카드로 문턱을 채운 뒤 더 쓰는 체크카드 */
const CHECK_EX = 5_000_000
const GROSS_ROWS = [30_000_000, 40_000_000, 50_000_000, 70_000_000, 100_000_000].map((gross) => {
  const base = calcYearEnd(input(gross))
  const saved = (o: Partial<YearEndInput>) => base.decidedTotal - calcYearEnd(input(gross, o)).decidedTotal
  return {
    gross,
    base,
    /* 연금저축 한도(600만) / 연금저축 + IRP로 합산 한도(900만)까지 */
    pension6: saved({ pensionSavings: PENSION_SAVINGS_LIMIT }),
    pension9: saved({ pensionSavings: PENSION_SAVINGS_LIMIT, irp: PENSION_TOTAL_LIMIT - PENSION_SAVINGS_LIMIT }),
    /* 신용카드로 25% 문턱을 채운 뒤 체크카드 500만원 추가 → 체크카드분 30% 소득공제 */
    check5: saved({ creditCard: gross * CARD_THRESHOLD_RATE, checkCash: CHECK_EX }),
  }
})
const R30 = GROSS_ROWS[0]
const R50 = GROSS_ROWS[2]
/** 의료비 300만원을 총급여가 다른 두 배우자(7,000만·4,000만) 중 누가 공제받느냐에 따른 세금 감소액(지방소득세 포함) */
const MED_EX = 3_000_000
const MED_GROSS_HI = 70_000_000
const MED_GROSS_LO = 40_000_000
const medSaved = (gross: number) => calcYearEnd(input(gross)).decidedTotal - calcYearEnd(input(gross, { medical: MED_EX })).decidedTotal
const MED40 = medSaved(MED_GROSS_LO)
const MED70 = medSaved(MED_GROSS_HI)

const man = (v: number) => `${Math.round(v / 10_000).toLocaleString('ko-KR')}만`
/** 전통시장·대중교통 추가한도 예시 — 총급여 5,000만, 신용 1,250만(문턱 25%)·체크 1,000만·전통시장·대중교통 600만 */
const CARD_EX = { gross: 50_000_000, creditCard: 50_000_000 * CARD_THRESHOLD_RATE, checkCash: 10_000_000, marketTransit: 6_000_000 }
const CARD_EX_DED = cardDeduction(input(CARD_EX.gross, CARD_EX))
const CARD_EX_NO_MARKET = cardDeduction(input(CARD_EX.gross, { ...CARD_EX, marketTransit: 0 }))
const CARD_EX_EXTRA = CARD_EX_DED - Math.min(CARD_EX_DED, CARD_LIMIT_LOW) // 기본한도를 넘어 추가한도로 인정된 금액

/* 자녀세액공제 나이 단계 상향 (소득세법 §59의2, 2026.4.21 개정 부칙) — lib 표에서 문장 생성.
   개정 내용은 귀속연도(YEAR_END_TAX_YEAR)와 무관하게 표 전체로 설명한다: 첫 키 = 개정 전, 나머지 = 단계 적용~본칙 */
const CHILD_YEARS = childCreditBirthYears(YEAR_END_TAX_YEAR)
const CHILD_RULES = (Object.entries(CHILD_CREDIT_AGE_RULES) as [string, ChildCreditAgeRule][])
  .map(([y, r]) => [Number(y), r] as const)
  .sort((a, b) => a[0] - b[0])
const CHILD_BEFORE = CHILD_RULES[0][1]
const CHILD_PHASE = CHILD_RULES.slice(1)
const CHILD_PHASE_TEXT = CHILD_PHASE.map(([y, r]) => `${y}년 ${r.minAge}세`).join(', ')
const CHILD_ONE_STEP = CHILD_PHASE.every(([, r], i) => r.minAge === (i === 0 ? CHILD_BEFORE : CHILD_PHASE[i - 1][1]).minAge + 1)
const CHILD_FINAL = CHILD_PHASE[CHILD_PHASE.length - 1]
const CHILD_EXCLUDED = [...new Set(CHILD_PHASE.flatMap(([, r]) => r.excludeBirthYears))]
const CHILD_EXCLUDED_TEXT = CHILD_EXCLUDED.length
  ? ` ${CHILD_EXCLUDED.join('·')}년생은 아동수당을 ${CHILD_FINAL[1].minAge}세 전까지 계속 받는 대신 이 단계 적용에서 빠져 ${CHILD_FINAL[1].minAge}세가 되는 ${CHILD_EXCLUDED.map((y) => y + CHILD_FINAL[1].minAge).join('·')}년부터 공제됩니다.`
  : ''
/* 신용카드·인적공제 문구용 (lib 값 보간) */
const pct = (r: number) => `${Math.round(r * 100)}%`
const CARD_CUT = `${man(CARD_LOW_GROSS_CUT)}원` // 기본·추가한도 총급여 경계
/* 그 밖의 공제 문구용 (lib 값 보간) */
const STD = `${man(STANDARD_TAX_CREDIT)}원` // 표준세액공제
/** 총급여 5,000만의 신용카드 문턱 금액(25%) */
const CARD_EX_THRESHOLD = CARD_EX.gross * CARD_THRESHOLD_RATE
/** 연금계좌 합산 한도를 다 채웠을 때 세액공제 — 한도 × 공제율(계산기 calcYearEnd와 같은 식), 총급여 경계 이하·초과 */
const PENSION_FULL_HIGH = Math.round(PENSION_TOTAL_LIMIT * PENSION_CREDIT_RATE_HIGH)
const PENSION_FULL_LOW = Math.round(PENSION_TOTAL_LIMIT * PENSION_CREDIT_RATE_LOW)
/** 월세 세액공제 예시 — 총급여 4,500만·연 월세 600만 (계산기와 같은 calcYearEnd) */
const RENT_EX = { gross: 45_000_000, monthlyRent: 6_000_000 }
const RENT_EX_CREDIT = calcYearEnd(input(RENT_EX.gross, { monthlyRent: RENT_EX.monthlyRent, isHomeless: true })).rentCredit

/* 2026년 세법 개정(2026.12.2 국회 본회의 통과) — 2027년 귀속(2028년 초 연말정산)부터 바뀌는 값.
   계산기는 YEAR_END_TAX_YEAR 귀속이라 지금 값으로 계산하고, 바뀌는 값은 lib 연도 키 표에서 보간해 안내만 한다 */
const NEXT_YEAR = CARD_REFORM.fromYear
const DEP_NOW = dependentIncomeRuleFor(YEAR_END_TAX_YEAR)
const DEP_NEXT = dependentIncomeRuleFor(NEXT_YEAR)
const RENT_YOUTH = `${RENT_YOUTH_CREDIT.minAge}~${RENT_YOUTH_CREDIT.maxAge}세`
const IRP_YOUTH = `${IRP_YOUTH_CREDIT.minAge}~${IRP_YOUTH_CREDIT.maxAge}세`
/** 개정 예시 — 총급여 6,000만원 청년(30세)이 월세 연 1,500만원·IRP 300만원을 낼 때, 지금 값과 2027년 값.
 *  월세 공제액은 calcYearEnd와 같은 식(한도 안 월세 × 공제율, 원 단위 반올림) */
const REFORM_EX = { gross: 60_000_000, age: 30, rent: 15_000_000, irp: 3_000_000 }
const reformRent = (payYear: number) =>
  Math.round(Math.min(REFORM_EX.rent, rentLimitFor(payYear)) * rentCreditRate(REFORM_EX.gross, { payYear, youth: true }))
const REFORM_RENT_NOW = reformRent(YEAR_END_TAX_YEAR)
const REFORM_RENT_NEXT = reformRent(NEXT_YEAR)
const REFORM_IRP_NOW = Math.round(REFORM_EX.irp * pensionAccountCreditRate(REFORM_EX.gross))
const REFORM_IRP_NEXT = Math.round(REFORM_EX.irp * IRP_YOUTH_CREDIT.rate)
/** 개정 전후 비교 표 — [항목, YEAR_END_TAX_YEAR 귀속까지, NEXT_YEAR 귀속부터] */
const REFORM_ROWS: [string, string, string][] = [
  ['부양가족 소득요건', `연간 소득금액 ${man(DEP_NOW.incomeLimit)}원 이하 (근로소득만 있으면 총급여 ${man(DEP_NOW.wageOnlyGrossLimit)}원 이하)`, `${man(DEP_NEXT.incomeLimit)}원 이하 (총급여 ${man(DEP_NEXT.wageOnlyGrossLimit)}원 이하)`],
  ['월세 세액공제 한도', `연 ${man(RENT_LIMIT)}원`, `연 ${man(rentLimitFor(NEXT_YEAR))}원 (${NEXT_YEAR}년 1월 이후 낸 월세)`],
  ['청년 월세 공제율', `총급여 ${man(PENSION_CREDIT_GROSS_CUT)}원 초과면 ${pct(RENT_RATE_HIGH)}`, `${RENT_YOUTH}는 총급여 ${RENT_CAP_TEXT} 이하면 ${pct(RENT_YOUTH_CREDIT.rate)} (${RENT_YOUTH_CREDIT.untilYear}년에 낸 월세까지)`],
  ['청년 퇴직연금(IRP 등) 공제율', `총급여 ${man(PENSION_CREDIT_GROSS_CUT)}원 초과면 ${pct(PENSION_CREDIT_RATE_LOW)}`, `${IRP_YOUTH}는 총급여와 관계없이 ${pct(IRP_YOUTH_CREDIT.rate)} (연금저축 납입분은 그대로)`],
  ['카드 — 대중교통 사용분', `${pct(CARD_RATE_MARKET)} (전통시장과 함께, 추가한도 포함)`, `결제수단 공제율(신용 ${pct(CARD_RATE_CREDIT)}·체크/현금 ${pct(CARD_RATE_CHECK)}), 추가한도에서 빠짐`],
  [`카드 — 문화체육 사용분 ${pct(CARD_RATE_CULTURE)}`, `총급여 ${CARD_CUT} 이하만`, '총급여와 관계없이'],
  ['카드 — 기본한도 초과분 추가한도', `${man(CARD_EXTRA_LIMIT_LOW)}원 (총급여 ${CARD_CUT} 초과 ${man(CARD_EXTRA_LIMIT_HIGH)}원)`, `${man(CARD_REFORM.extraLimitLow)}원 (총급여 ${CARD_CUT} 초과 ${man(CARD_REFORM.extraLimitHigh)}원) — 기본한도·자녀 가산은 그대로`],
  ['전세대출 원리금 상환액 소득공제 대상', '무주택 세대의 세대주 (세대주가 주택 관련 공제를 받지 않으면 세대원)', `세대주와 다른 시·군·구에 사는 세대주의 배우자(근로자)도 — 배우자와 함께 사는 가족도 무주택일 때. 상환액 ${pct(HOUSING_RENT_LOAN.rate)}, 한도는 세대주와 합해 연 ${man(HOUSING_RENT_LOAN.limit)}원`],
]

const FAQ_LD = [
  {
    q: '자녀세액공제는 몇 살 자녀부터 받나요?',
    a: `2026년 4월 소득세법 개정으로 자녀세액공제 나이 기준이 ${CHILD_BEFORE.minAge}세 이상에서 ${CHILD_FINAL[1].minAge}세 이상으로 올라갑니다. 한 번에 올리지 않고 ${CHILD_PHASE_TEXT} 이상으로 ${CHILD_ONE_STEP ? '1세씩' : '단계적으로'} 높입니다.${CHILD_EXCLUDED_TEXT} 그래서 ${YEAR_END_TAX_YEAR}년 귀속 연말정산(${YEAR_END_TAX_YEAR + 1}년 초)에서는 <strong>${CHILD_YEARS.from}~${CHILD_YEARS.to}년생</strong> 자녀만 1명 ${man(childTaxCredit(1))}원·2명 ${man(childTaxCredit(2))}원(3명째부터 1명당 ${man(childTaxCredit(3) - childTaxCredit(2))}원 추가)을 받습니다. 공제 대상이 아닌 어린 자녀도 기본공제(1인당 ${man(PERSONAL_DEDUCTION)}원)와 신용카드 한도 가산은 그대로 받으니 계산기의 &lsquo;그 밖의 자녀&rsquo; 칸에 넣으세요.`,
  },
  {
    q: '연말정산 환급금은 어떻게 계산되나요?',
    a: '연말정산은 1년 동안 매월 떼인 세금(<strong>기납부세액</strong>)과 각종 공제를 반영해 확정한 진짜 세금(<strong>결정세액</strong>)을 비교하는 절차입니다. 결정세액이 기납부세액보다 적으면 그 차액을 돌려받고(환급), 많으면 더 냅니다(추가 납부). 결정세액은 총급여 → 근로소득공제 → 소득공제 → 과세표준 → 누진세율 → 세액공제 순서로 산출됩니다. 즉 공제가 많아 결정세액이 줄어들수록 환급이 커집니다.',
  },
  {
    q: '연말정산에서 왜 돈을 토해내나요(추가 납부)?',
    a: '매월 원천징수는 국세청 간이세액표 기준으로 평균적인 공제만 반영해 떼입니다. 그런데 부양가족이 줄었거나, 카드·의료비·연금 등 공제가 평균보다 적으면 확정 결정세액이 그동안 낸 세금보다 커져 차액을 추가로 냅니다. 반대로 공제가 평균보다 많으면 환급받습니다. 추가 납부 자체가 손해는 아니며, 미리 덜 떼였던 세금을 정산하는 것입니다.',
  },
  {
    q: '신용카드 소득공제는 얼마부터 받나요?',
    a: `신용카드 등 사용액이 <strong>총급여의 ${pct(CARD_THRESHOLD_RATE)}</strong>를 넘는 분부터 소득공제됩니다. 예로 총급여 ${man(CARD_EX.gross)}원이면 ${man(CARD_EX_THRESHOLD)}원까지는 공제가 없고, 그 초과분에 대해 신용카드 ${pct(CARD_RATE_CREDIT)}·체크카드/현금영수증 ${pct(CARD_RATE_CHECK)}·전통시장·대중교통 ${pct(CARD_RATE_MARKET)}로 공제합니다. ${pct(CARD_THRESHOLD_RATE)} 문턱은 결제수단과 무관하게 채워지므로, 문턱까지는 혜택 큰 신용카드를 쓰고 초과분은 공제율 높은 체크카드·현금영수증으로 채우는 편이 유리합니다.`,
  },
  {
    q: '연금저축·IRP는 얼마 넣으면 세액공제를 다 받나요?',
    a: `연금저축은 연 <strong>${man(PENSION_SAVINGS_LIMIT)}원</strong>, IRP를 합치면 <strong>${man(PENSION_TOTAL_LIMIT)}원</strong>까지 세액공제 대상입니다. 공제율은 총급여 ${man(PENSION_CREDIT_GROSS_CUT)}원 이하면 ${pct(PENSION_CREDIT_RATE_HIGH)}, 초과면 ${pct(PENSION_CREDIT_RATE_LOW)}입니다. ${man(PENSION_TOTAL_LIMIT)}원을 모두 넣으면 총급여 ${man(PENSION_CREDIT_GROSS_CUT)} 이하 기준 ${man(PENSION_FULL_HIGH)}원(${man(PENSION_TOTAL_LIMIT)}×${pct(PENSION_CREDIT_RATE_HIGH)}), 초과 기준 ${man(PENSION_FULL_LOW)}원(${man(PENSION_TOTAL_LIMIT)}×${pct(PENSION_CREDIT_RATE_LOW)})을 결정세액에서 직접 깎습니다. 다만 깎을 결정세액이 그보다 적으면 남은 결정세액까지만 줄어듭니다. 연말까지 추가 납입한 금액도 당해 공제 대상이라 막판 절세 수단으로 자주 쓰입니다.`,
  },
  {
    q: '월세 세액공제는 총급여 얼마까지 받나요?',
    a: `무주택 세대주이면서 총급여 <strong>${man(RENT_GROSS_CAP)}원 이하</strong>일 때 연 월세 ${man(RENT_LIMIT)}원 한도로 세액공제합니다. 공제율은 총급여 ${man(PENSION_CREDIT_GROSS_CUT)}원 이하면 ${pct(RENT_RATE_LOW)}, ${man(PENSION_CREDIT_GROSS_CUT)}~${man(RENT_GROSS_CAP)}원이면 ${pct(RENT_RATE_HIGH)}입니다. 예로 총급여 ${man(RENT_EX.gross)}원·연 월세 ${man(RENT_EX.monthlyRent)}원이면 ${man(RENT_EX.monthlyRent)}×${pct(rentCreditRate(RENT_EX.gross))} = ${man(RENT_EX_CREDIT)}원을 결정세액에서 깎습니다. 임대차계약서 주소와 주민등록 주소가 같아야 하고 본인 명의로 납부해야 합니다. ${NEXT_YEAR}년에 내는 월세부터는 한도가 연 ${man(rentLimitFor(NEXT_YEAR))}원으로 늘고, ${RENT_YOUTH} 청년은 총급여가 ${man(PENSION_CREDIT_GROSS_CUT)}원을 넘어도 ${RENT_CAP_TEXT} 이하면 ${pct(RENT_YOUTH_CREDIT.rate)}를 받습니다(${RENT_YOUTH_CREDIT.untilYear}년에 낸 월세까지).`,
  },
  {
    q: '맞벌이 부부는 의료비·카드를 누구에게 몰아주는 게 유리한가요?',
    a: `<strong>의료비</strong>는 총급여 ${pct(MEDICAL_FLOOR_RATE)} 초과분만 공제되므로 문턱이 낮은 <strong>소득이 적은 배우자</strong>에게 모으면 공제 대상이 커지는 경우가 많습니다. 의료비·교육비 세액공제의 공제율(${sameRateText(MEDICAL_RATE, EDUCATION_RATE)})은 소득과 무관하지만, 의료비 문턱(각자 총급여의 ${pct(MEDICAL_FLOOR_RATE)})과 공제 가능 여부(교육비·자녀 의료비는 그 가족을 기본공제받는 사람만)는 사람마다 달라 마음대로 옮길 수 없고, 받는 사람의 결정세액이 공제액보다 작으면 남는 공제는 사라집니다. 반면 <strong>신용카드 소득공제</strong>는 과세표준을 줄이는 방식이라 <strong>한계세율이 높은(소득이 많은) 배우자</strong>에게서 효과가 크고, 대신 ${pct(CARD_THRESHOLD_RATE)} 문턱도 높습니다. 소득이 있는 맞벌이 배우자는 기본공제대상자가 아니어서 배우자 카드 사용액을 합산할 수 없으니, 카드는 한쪽 명의로 몰아 쓰는 방식으로 조정합니다. 부양가족 기본공제도 한 명에게만 적용되므로, 두 경우를 모두 넣어 결정세액 합계가 작은 조합을 고르세요.`,
  },
  {
    q: `표준세액공제 ${STD}은 언제 적용되나요?`,
    a: `표준세액공제 ${STD}은 <strong>건강·고용보험료 등 특별소득공제, 의료비·교육비·기부금·보험료 특별세액공제, 월세 세액공제를 하나도 신청하지 않을 때만</strong> 적용됩니다. 그래서 단순히 특별세액공제 합계와 ${STD}을 비교하는 것이 아니라, 건강·고용보험료 소득공제를 포기하는 대가까지 따져 유리한 쪽을 고릅니다. 급여가 낮아 건강·고용보험료 공제 효과가 작은 경우에는 표준 ${STD}이, 급여가 어느 정도 높으면 보험료 소득공제 쪽이 유리한 경우가 많습니다. 이 계산기는 두 경우의 결정세액을 모두 계산해 작은 쪽을 자동으로 반영합니다.`,
  },
  {
    q: '이 계산기 결과가 홈택스 연말정산 미리보기와 다른 이유는?',
    a: `이 도구는 신용카드·연금계좌·의료비·교육비·기부금·월세 등 <strong>핵심 공제만</strong> 반영한 간이 추정입니다. 난임시술비(${pct(MEDICAL_RATE_INFERTILITY)})·미숙아·선천성이상아(${pct(MEDICAL_RATE_PREMATURE)}) 의료비의 높은 공제율, 중소기업 취업자 감면, 주택자금(전세·주택담보 이자)공제, 회사별 비과세 항목, 실제 원천징수 기납부세액 차이 등은 반영하지 않아 실제와 차이가 납니다. 정확한 금액은 국세청 홈택스 연말정산 간소화·모의계산 또는 세무 전문가로 확인하세요.`,
  },
]

/* 공제 한도표 (표시용 — 신용카드·의료비 한도는 lib/krYearEndTax 값 보간) */
const limitRows: [string, string, string][] = [
  ['신용카드 등', `총급여 ${pct(CARD_THRESHOLD_RATE)} 초과분`, `신용 ${pct(CARD_RATE_CREDIT)}·체크/현금 ${pct(CARD_RATE_CHECK)}·전통시장·대중교통 ${pct(CARD_RATE_MARKET)} (기본 ${man(CARD_LIMIT_LOW)} 한도, 총급여 ${man(CARD_LOW_GROSS_CUT)} 초과 시 ${man(CARD_LIMIT_HIGH)} · 2026년 사용분부터 자녀 1인당 ${man(CARD_CHILD_ADD_LOW)}원, ${man(CARD_LOW_GROSS_CUT)} 초과 ${man(CARD_CHILD_ADD_HIGH)}원 추가, 최대 ${CARD_CHILD_ADD_MAX_KIDS}명 · 기본한도 초과분은 전통시장·대중교통 ${pct(CARD_RATE_MARKET)}분에서 최대 ${man(CARD_EXTRA_LIMIT_LOW)}, ${man(CARD_LOW_GROSS_CUT)} 초과 ${man(CARD_EXTRA_LIMIT_HIGH)} 추가 — ${man(CARD_LOW_GROSS_CUT)} 이하는 문화체육 사용분 ${pct(CARD_RATE_CULTURE)}도 이 추가한도에 포함, 계산기 미반영)`],
  ['연금계좌(연금저축+IRP)', `${man(PENSION_TOTAL_LIMIT)}원 (연금저축 ${man(PENSION_SAVINGS_LIMIT)})`, `총급여 ${PENSION_RATE_TEXT}`],
  ['의료비', `총급여 ${pct(MEDICAL_FLOOR_RATE)} 초과분 (${MEDICAL_UNLIMITED_WHO} 등 외 부양가족분은 연 ${man(MEDICAL_OTHERS_LIMIT)}원 한도)`, `공제율 ${pct(MEDICAL_RATE)} (세액공제)`],
  ['교육비', '본인 전액·자녀 한도', `공제율 ${pct(EDUCATION_RATE)} (세액공제)`],
  ['월세', `연 ${man(RENT_LIMIT)}원 (총급여 ${RENT_CAP_TEXT} 이하)`, RENT_RATE_TEXT],
  ['기부금', '소득금액 한도', `${DONATION_CUT_TEXT} 이하 ${pct(DONATION_RATE_LOW)} / 초과분 ${pct(DONATION_RATE_HIGH)}`],
]

export default function YearEndTaxPage() {
  return (
    <ToolPage width={880} slug="/tools/finance/year-end-tax">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/finance/year-end-tax" />연말정산 환급·추가납부 시뮬레이터
      </h1>
      <p className="tp-lead">
        총급여와 신용카드·연금저축·의료비·월세 등 공제를 넣으면 <strong style={strong}>결정세액과 기납부세액을 비교</strong>해 예상 환급·추가납부액을 추정합니다. 2026년 귀속 소득(2027년 1~2월 연말정산) 기준입니다.
      </p>

      <UpdatedMeta
        date="2026년 12월"
        basis="2026년 귀속(2027년 1~2월 정산) 종합소득세율·근로소득공제·공제 한도 기준, 신용카드 자녀 한도 가산(2026년 사용분부터)·자녀세액공제 나이 상향(2026.4.21 소득세법 개정) 반영, 2027년 귀속부터 바뀌는 공제(2026.12.2 국회 통과 세법 개정) 안내"
        sources={[
          { label: '국세청 홈택스(hometax.go.kr)', href: 'https://hometax.go.kr' },
          { label: '국가법령정보센터 소득세법', href: 'https://www.law.go.kr/법령/소득세법' },
          { label: '국가법령정보센터 조세특례제한법', href: 'https://www.law.go.kr/법령/조세특례제한법' },
          { label: '재정경제부 「2026년 세제개편안」 상세본 — 대한민국 정책브리핑', href: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156773219' },
          { label: '재정경제부 「2026 세제개편안 재경위 전체회의 통과」 — 대한민국 정책브리핑', href: 'https://www.korea.kr/briefing/pressReleaseView.do?newsId=156791569' },
        ]}
      />

      <Disclaimer
        variant="finance"
        sources={[{ label: '국세청 홈택스(nts.go.kr)', href: 'https://www.nts.go.kr/' }]}
      >
        핵심 공제 항목만 반영한 간이 추정치로, 실제 결정세액·환급액과 차이가 날 수 있습니다(난임 의료비·중소기업 감면·기납부세액 차이·회사별 비과세·주택자금공제 등 미반영). 정확한 금액은 국세청 홈택스 연말정산 간소화·모의계산 또는 세무 전문가로 확인하세요. 본 도구는 환급 가능 여부를 법적으로 판정하지 않습니다.
      </Disclaimer>

      <YearEndTaxClient />

      <GuideDivider />
      <div>

        {/* 1. 연말정산이란 */}
        <section>
          <h2 className="g-h2">연말정산이란 — 환급과 추가 납부가 갈리는 원리</h2>
          <p className="g-p">
            연말정산은 1년 동안 매월 떼인 세금(<strong>기납부세액</strong>)과, 각종 공제를 모두 반영해 확정한 진짜 세금(<strong>결정세액</strong>)을 맞춰보는 절차입니다. 두 값의 차이로 환급·추가 납부가 갈립니다.
          </p>
          <p className="g-p">
            결정세액이 기납부세액보다 <strong>적으면 차액을 돌려받고(환급)</strong>, <strong>많으면 더 냅니다(추가 납부)</strong>. 매월 원천징수는 평균적인 공제만 반영하므로, 카드·의료비·연금 등 공제가 평균보다 많으면 환급이, 적으면 추가 납부가 발생합니다.
          </p>
        </section>

        {/* 2. 결정세액 5단계 */}
        <section>
          <h2 className="g-h2">결정세액이 정해지는 5단계</h2>
          <p className="g-p">총급여에서 출발해 두 종류의 공제를 거쳐 결정세액이 확정됩니다.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[
              ['① 총급여', '비과세를 뺀 연간 급여에서 근로소득공제를 차감해 근로소득금액을 구합니다.'],
              ['② 소득공제', '인적공제(부양가족)·연금보험료·건강보험료·신용카드 등을 빼 과세표준을 낮춥니다.'],
              ['③ 과세표준', '근로소득금액 − 소득공제. 세율이 적용되는 기준 금액입니다.'],
              ['④ 산출세액', `과세표준에 ${Math.round(BRACKETS_2026[0].rate * 100)}~${pct(BRACKETS_2026[BRACKETS_2026.length - 1].rate)} 누진세율을 적용합니다.`],
              ['⑤ 세액공제', `근로소득·자녀·연금계좌·특별(의료·교육·기부·월세) 공제를 산출세액에서 직접 깎아 결정세액(소득세)이 나오고, 지방소득세 ${pct(LOCAL_TAX_RATE)}가 더해집니다.`],
            ].map(([k, v], i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '12px 16px' }}>
                <p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent-ink)', margin: '0 0 4px', fontFamily: 'var(--font-sans)' }}>{k}</p>
                <p style={{ fontSize: '13px', color: 'var(--muted)', margin: 0, lineHeight: 1.6 }}>{v}</p>
              </div>
            ))}
          </div>
          <p className="g-p" style={{ marginTop: 16 }}>
            <strong>소득공제</strong>는 과세표준을 낮춰 절세효과가 한계세율에 비례하고, <strong>세액공제</strong>는 세금을 직접 깎습니다. 그래서 같은 1만원이라도 어떤 공제냐에 따라 환급 효과가 다릅니다.
          </p>
        </section>

        {/* 3. 핵심 공제 6가지 한도표 */}
        <section>
          <h2 className="g-h2">핵심 공제 6가지 — 2026 한도·공제율</h2>
          <p className="g-p">환급을 좌우하는 대표 공제 6가지의 한도와 공제율입니다.</p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 520 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={th}>공제 항목</th>
                  <th scope="col" style={th}>한도·기준</th>
                  <th scope="col" style={th}>공제율</th>
                </tr>
              </thead>
              <tbody>
                {limitRows.map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={tdLabel}>{row[0]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{row[1]}</td>
                    <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3-0. 2026년 세법 개정 — 2027년 귀속부터 바뀌는 것 (lib 연도 키 표에서 보간) */}
        <section>
          <h2 className="g-h2">{NEXT_YEAR}년 귀속({NEXT_YEAR + 1}년 초 연말정산)부터 바뀌는 것</h2>
          <p className="g-p">
            2026년 12월 2일 국회를 통과한 세법 개정으로 {NEXT_YEAR}년에 번 소득을 정산하는 {NEXT_YEAR + 1}년 초 연말정산부터 아래 공제가 바뀝니다. 이 계산기는 {YEAR_END_TAX_YEAR}년 귀속({YEAR_END_TAX_YEAR + 1}년 초 정산)이라 &lsquo;{YEAR_END_TAX_YEAR}년 귀속까지&rsquo; 열의 값으로 계산합니다.
          </p>
          {/* 글 칸 세 열 — 좁은 화면에서도 가로로 밀지 않고 '귀속부터' 열까지 보이게 열 폭을 고정한다 */}
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', tableLayout: 'fixed' }}>
              <colgroup>{[25, 35, 40].map((w) => <col key={w} style={{ width: `${w}%` }} />)}</colgroup>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ ...th, padding: '10px 8px', whiteSpace: 'normal' }}>항목</th>
                  <th scope="col" style={{ ...th, padding: '10px 8px', whiteSpace: 'normal' }}>{YEAR_END_TAX_YEAR}년 귀속까지</th>
                  <th scope="col" style={{ ...th, padding: '10px 8px', whiteSpace: 'normal' }}>{NEXT_YEAR}년 귀속부터</th>
                </tr>
              </thead>
              <tbody>
                {REFORM_ROWS.map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <th scope="row" style={{ ...tdLabel, textAlign: 'left', padding: '10px 8px' }}>{row[0]}</th>
                    <td style={{ padding: '10px 8px', color: 'var(--muted)' }}>{row[1]}</td>
                    <td style={{ padding: '10px 8px', color: 'var(--text)' }}>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">월세 한도·청년 월세는 {NEXT_YEAR}년 1월 1일 이후 낸 월세, 청년 퇴직연금은 그 뒤 납입분, 전세대출 공제 대상은 그 뒤 상환분부터 적용합니다. 부양가족 소득요건과 카드 공제는 {NEXT_YEAR}년 과세기간분부터입니다. 출처: 재정경제부 「2026년 세법개정안」 상세본과 국회 재정경제기획위원회 수정 의결(2026.11.30).</p>
          <p className="g-p" style={{ marginTop: 16 }}>
            월세는 한도와 청년 공제율이 함께 바뀌어 차이가 큽니다. 총급여 {man(REFORM_EX.gross)}원인 {REFORM_EX.age}세 직장인이 월세로 연 {man(REFORM_EX.rent)}원을 낸다면 {YEAR_END_TAX_YEAR}년에 낸 월세는 {man(Math.min(REFORM_EX.rent, RENT_LIMIT))}×{pct(rentCreditRate(REFORM_EX.gross, { payYear: YEAR_END_TAX_YEAR, youth: true }))} = {man(REFORM_RENT_NOW)}원, {NEXT_YEAR}년에 낸 월세는 {man(Math.min(REFORM_EX.rent, rentLimitFor(NEXT_YEAR)))}×{pct(rentCreditRate(REFORM_EX.gross, { payYear: NEXT_YEAR, youth: true }))} = {man(REFORM_RENT_NEXT)}원을 결정세액에서 깎습니다. 같은 사람이 IRP에 {man(REFORM_EX.irp)}원을 넣으면 세액공제가 {man(REFORM_IRP_NOW)}원({pct(pensionAccountCreditRate(REFORM_EX.gross))})에서 {man(REFORM_IRP_NEXT)}원({pct(IRP_YOUTH_CREDIT.rate)})으로 늘어납니다.
          </p>
          <p className="g-p">
            소득 때문에 기본공제에서 빠졌던 부모님·배우자도 연간 소득금액이 {man(DEP_NEXT.incomeLimit)}원 이하면 다시 올릴 수 있습니다(나이 요건은 그대로). 1명당 {man(PERSONAL_DEDUCTION)}원({ELDERLY_AGE}세 이상이면 경로우대 {man(ELDERLY_ADD)}원 더)을 소득공제받습니다. 카드는 대중교통 사용분이 전통시장과 같은 {pct(CARD_RATE_MARKET)} 공제에서 빠지고 추가한도도 줄어, 대중교통을 많이 쓰던 사람은 카드 공제가 조금 줄 수 있습니다.
          </p>
        </section>

        {/* 3-1. 총급여별 결정세액·공제 효과 */}
        <section>
          <h2 className="g-h2">총급여별 결정세액과 공제 1건의 실제 효과</h2>
          <p className="g-p">
            같은 공제라도 소득에 따라 돌려받는 금액이 다릅니다. 아래 표는 부양가족 없는 1인 근로자가 다른 공제 없이 연말정산할 때의 결정세액(지방소득세 포함)과, 공제 하나를 더했을 때 결정세액이 얼마나 줄어드는지를 계산기와 같은 함수로 구한 값입니다. 연금계좌는 세액공제, 체크카드는 소득공제라 줄어드는 방식이 다릅니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: 640 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ ...TH, textAlign: 'left' }}>총급여</th>
                  <th scope="col" style={TH}>과세표준</th>
                  <th scope="col" style={TH}>결정세액</th>
                  <th scope="col" style={TH}>한계세율</th>
                  <th scope="col" style={TH}>연금저축 {man(PENSION_SAVINGS_LIMIT)}</th>
                  <th scope="col" style={TH}>+IRP 합계 {man(PENSION_TOTAL_LIMIT)}</th>
                  <th scope="col" style={TH}>체크카드 {man(CHECK_EX)}</th>
                </tr>
              </thead>
              <tbody>
                {GROSS_ROWS.map((r) => (
                  <tr key={r.gross}>
                    <th scope="row" style={{ ...TD, textAlign: 'left', fontWeight: 700 }}>{(r.gross / 10_000).toLocaleString('ko-KR')}만원</th>
                    <td style={TD}>{won(r.base.taxBase)}</td>
                    <td style={{ ...TD, fontWeight: 700 }}>{won(r.base.decidedTotal)}</td>
                    <td style={TD}>{r.base.marginalRatePct}%</td>
                    <td style={{ ...TD, color: 'var(--accent-ink)' }}>−{won(r.pension6)}</td>
                    <td style={{ ...TD, color: 'var(--accent-ink)' }}>−{won(r.pension9)}</td>
                    <td style={{ ...TD, color: 'var(--accent-ink)' }}>−{won(r.check5)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="g-note">체크카드 열은 신용카드로 총급여 {pct(CARD_THRESHOLD_RATE)} 문턱을 채운 뒤 체크카드를 {man(CHECK_EX)}원 더 쓴 경우(체크카드분 {pct(CARD_RATE_CHECK)} = {man(CHECK_EX * CARD_RATE_CHECK)}원 소득공제). 국민연금·건강·고용보험료는 총급여로 추정했고, 실제 원천징수액과 비교한 환급액은 계산기에 기납부세액을 넣어 확인하세요.</p>
          <p className="g-p" style={{ marginTop: 16 }}>
            두 가지가 눈에 띕니다. 첫째, 총급여 {(R30.gross / 10_000).toLocaleString('ko-KR')}만원이면 결정세액이 {won(R30.base.decidedTotal)}뿐이라 연금저축에 {man(PENSION_SAVINGS_LIMIT)}원을 넣어도 세금은 {won(R30.pension6)}만 줄고 나머지 공제는 사라집니다. 세액공제는 낼 세금이 있어야 받을 수 있으므로, 세금만 놓고 보면 소득이 낮을수록 납입액을 결정세액 범위 안에서 맞추는 편이 효율적입니다(공제받지 못한 납입분도 노후 자금으로는 그대로 쌓입니다). 둘째, 체크카드 같은 소득공제는 한계세율에 비례해 총급여 {(R50.gross / 10_000).toLocaleString('ko-KR')}만원에서는 {won(R50.check5)}이 줄지만, 소득이 낮으면 산출세액과 함께 근로소득세액공제도 줄어 효과가 더 작아집니다.
          </p>
        </section>

        {/* 4. 신용카드 활용법 */}
        <section>
          <h2 className="g-h2">신용카드 소득공제 활용법 — {pct(CARD_THRESHOLD_RATE)} 문턱 전략</h2>
          <p className="g-p">
            신용카드 등 사용액은 <strong>총급여의 {pct(CARD_THRESHOLD_RATE)}를 넘는 분부터</strong> 공제됩니다. 총급여 {man(CARD_EX.gross)}원이면 {man(CARD_EX_THRESHOLD)}원까지는 공제가 없습니다. 이 문턱은 결제수단과 무관하게 채워집니다.
          </p>
          <p className="g-p">
            그래서 <strong>문턱({pct(CARD_THRESHOLD_RATE)})까지는 혜택 큰 신용카드(공제율 {pct(CARD_RATE_CREDIT)})</strong>로 쓰고, <strong>초과분은 공제율 높은 체크카드·현금영수증({pct(CARD_RATE_CHECK)})이나 전통시장·대중교통({pct(CARD_RATE_MARKET)})</strong>으로 채우는 편이 유리합니다.
          </p>
          <p className="g-p">
            공제액에는 기본한도({man(CARD_LIMIT_LOW)}원, 총급여 {CARD_CUT} 초과 {man(CARD_LIMIT_HIGH)}원, 자녀 가산 별도)가 있고, 전통시장·대중교통 공제분도 이 한도를 먼저 채웁니다. 한도를 넘친 금액은 전통시장·대중교통 사용액의 {pct(CARD_RATE_MARKET)} 범위에서 최대 {man(CARD_EXTRA_LIMIT_LOW)}원({CARD_CUT} 초과 {man(CARD_EXTRA_LIMIT_HIGH)}원)까지 추가로 공제됩니다. 총급여 {CARD_CUT} 이하라면 도서·신문·공연·박물관·미술관·영화, 수영장·체력단련장 같은 문화체육 사용분의 {pct(CARD_RATE_CULTURE)}도 이 추가한도에 함께 들어가지만, 이 계산기는 문화체육 사용액을 따로 입력받지 않아 반영하지 않습니다. 예로 총급여 {man(CARD_EX.gross)}원인 사람이 신용카드 {man(CARD_EX.creditCard)}원으로 문턱을 채우고 체크카드 {man(CARD_EX.checkCash)}원을 더 쓰면 소득공제는 {man(CARD_EX_NO_MARKET)}원입니다. 같은 사람이 전통시장·대중교통에도 {man(CARD_EX.marketTransit)}원을 썼다면 기본한도 {man(CARD_LIMIT_LOW)}원을 넘친 {man(CARD_EX_EXTRA)}원이 추가한도로 인정돼 소득공제가 {man(CARD_EX_DED)}원으로 늘어납니다.
          </p>
        </section>

        {/* 5. 맞벌이·몰아주기 vs 표준 */}
        <section>
          <h2 className="g-h2">맞벌이 몰아주기와 표준세액공제 {STD} 비교</h2>
          <p className="g-p">
            맞벌이 부부가 항목별로 누구에게 모을지의 원칙은 아래 FAQ에 정리했고, 여기서는 의료비 문턱 차이를 숫자로만 봅니다. 같은 의료비 {man(MED_EX)}원이라도 총급여 {man(MED_GROSS_HI)}원인 배우자가 공제받으면 문턱 {man(MED_GROSS_HI * MEDICAL_FLOOR_RATE)}원을 넘는 {man(medicalCreditBase(MED_GROSS_HI, MED_EX))}원만 대상이라 세금이 {won(MED70)} 줄지만, 총급여 {man(MED_GROSS_LO)}원인 배우자는 문턱이 {man(MED_GROSS_LO * MEDICAL_FLOOR_RATE)}원이라 {won(MED40)} 줄어듭니다(지방소득세 포함). 다만 자녀 의료비·교육비는 그 자녀를 기본공제받는 쪽만 공제받을 수 있으니, 부양가족을 누구에게 올릴지부터 정한 뒤 두 조합을 계산기로 각각 돌려 결정세액 합계가 작은 쪽을 고르세요.
          </p>
          <p className="g-p">
            한편 <strong>표준세액공제 {STD}</strong>은 건강·고용보험료 소득공제와 의료비·교육비·기부금·월세 등 특별·월세 세액공제를 하나도 받지 않을 때만 적용되는 택일 항목입니다. 급여가 낮고 공제할 항목이 거의 없는 사회초년생은 표준 {STD}이 유리한 경우가 많으니, 굳이 영수증을 모으기보다 연금계좌처럼 효과 큰 공제에 집중하는 편이 낫습니다.
          </p>
        </section>

        {/* 6. 막판 절세 체크리스트 */}
        <section>
          <h2 className="g-h2">환급 늘리는 막판 절세 체크리스트</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
            {[
              ['연금저축·IRP 추가 납입', `연 ${man(PENSION_TOTAL_LIMIT)}원 한도까지. 12월 말 추가 납입분도 당해 공제(${Math.round(PENSION_CREDIT_RATE_HIGH * 100)}·${pct(PENSION_CREDIT_RATE_LOW)}).`],
              [`신용카드 ${pct(CARD_THRESHOLD_RATE)} 문턱 확인`, `문턱 초과분은 체크카드·현금영수증으로 채워 공제율 ${pct(CARD_RATE_CHECK)} 적용.`],
              ['월세 세액공제 요건', `무주택 세대주·총급여 ${RENT_CAP_TEXT} 이하·계약서 주소 일치 확인.`],
              ['부양가족 등록 점검', `소득요건 충족 부모·자녀를 누락 없이 등록(연간 소득금액 ${man(DEPENDENT_INCOME_LIMIT)}원 이하, ${NEXT_YEAR}년 귀속부터 ${man(DEP_NEXT.incomeLimit)}원).`],
              ['의료비 영수증 합산', `안경·렌즈·산후조리원 등 누락분 합산해 ${pct(MEDICAL_FLOOR_RATE)} 문턱 초과 여부 확인.`],
              ['기부금 영수증 챙기기', `정치자금·종교·지정기부금 영수증 확보(${DONATION_CUT_TEXT} 초과분 ${pct(DONATION_RATE_HIGH)}).`],
            ].map(([k, v], i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '12px 14px' }}>
                <p style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)', margin: '0 0 4px' }}>{k}</p>
                <p style={{ fontSize: '13px', color: 'var(--muted)', margin: 0, lineHeight: 1.6 }}>{v}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 7. 홈택스와 다른 이유 */}
        <section>
          <h2 className="g-h2">이 계산기와 홈택스가 다른 이유</h2>
          <p className="g-p">
            이 도구는 신용카드·연금계좌·의료비·교육비·기부금·월세 등 <strong>핵심 공제만</strong> 반영한 간이 추정입니다. 난임시술비({pct(MEDICAL_RATE_INFERTILITY)})·미숙아·선천성이상아({pct(MEDICAL_RATE_PREMATURE)}) 의료비의 높은 공제율, 중소기업 취업자 감면, 주택자금(전세·주택담보 이자)공제, 회사별 비과세 항목, 실제 원천징수된 기납부세액 차이는 반영하지 않아 실제 결과와 차이가 납니다. 기납부세액을 비우면 의무공제만 반영한 원천징수 추정치를 쓰므로, 급여명세서의 월별 소득세를 1년치 더한 실제 기납부세액(원천징수 합계)을 입력하면 정확도가 올라갑니다. 확정 금액은 국세청 홈택스 연말정산 간소화·모의계산으로 확인하세요.
          </p>
        </section>

        {/* FAQ */}
        <section>
          <Faq items={FAQ_LD} />
        </section>

        {/* 관련 도구 */}
        <section>
          <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
            {[
              { href: '/tools/finance/salary', name: '연봉 실수령액 계산기', desc: '매달 떼이는 세금·4대보험·세후 월급' },
              { href: '/tools/finance/freelance-tax', name: '프리랜서 3.3% 계산기', desc: '원천징수·종합소득세 신고 정산' },
              { href: '/tools/finance/4-insurance', name: '4대보험 계산기', desc: '국민연금·건강·고용 보험료 본인부담' },
              { href: '/tools/finance/severance', name: '퇴직금 계산기', desc: '평균임금·퇴직소득세 자동 계산' },
            ].map((t) => (
              <Link
                key={t.href}
                href={t.href}
                style={{
                  display: 'flex', alignItems: 'center', gap: '12px',
                  background: 'var(--bg2)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-m)', padding: '14px 16px', textDecoration: 'none',
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)', marginBottom: '3px' }}>{t.name}</div>
                  <div style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.4 }}>{t.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

      </div>
    </ToolPage>
  )
}
