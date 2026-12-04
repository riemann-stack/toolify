/* 월 저축 계산기 — 데이터·계산 유틸 */
import {
  GENERAL_INTEREST_TAX_RATE, GENERAL_FIN_TAX_PCT, WITHHOLDING_PCT, LOCAL_TAX_PCT,
  ISA_ANNUAL_LIMIT, ISA_TAX_FREE_LIMIT, ISA_SEPARATE_TAX_RATE, ISA_MIN_HOLD_YEARS, ISA_MIN_AGE, ISA_MIN_AGE_WITH_EARNED_INCOME,
  FIN_COMPREHENSIVE_LOOKBACK_YEARS, PENSION_ANNUITY_START_AGE, PENSION_OTHER_INCOME_RATE,
  YOUTH_FUTURE_SAVINGS, YOUTH_LEAP_ACCOUNT, ratePct, withLocalTax,
} from '@/lib/krFinancialIncomeTax'
import {
  PENSION_SAVINGS_LIMIT, PENSION_TOTAL_LIMIT, PENSION_CREDIT_GROSS_CUT, PENSION_CREDIT_INCOME_CUT,
  PENSION_CREDIT_RATE_HIGH, PENSION_CREDIT_RATE_LOW, HOUSING_SUBSCRIPTION_DEDUCTION,
} from '@/lib/krYearEndTax'

export type Household = '1' | '2' | '3' | '4'
export type AgeGroup = '20s' | '30s_single' | '30s_married' | '40s' | '50s'

/* 가구 월평균 소비지출 (만원) — 국가데이터처 2024년 연간 가계동향조사
   · 1인 가구 168.9만원 (「2025 통계로 보는 1인가구」) · 전체 가구 289만원
   2~4인 가구별 값은 KOSIS 「가구원수별 가구당 월평균 가계수지」 확인 전까지 비교하지 않는다(null) —
   전체 평균을 다인 가구에 대면 지출이 많은 4인 가구가 '과다'로 잘못 판정되기 때문. */
export const ALL_HOUSEHOLD_AVG_EXPENSE_2024 = 289
export const HOUSEHOLD_AVG_EXPENSE: Record<Household, { label: string; expense: number | null }> = {
  '1': { label: '1인 가구',     expense: 169 },
  '2': { label: '2인 가구',     expense: null },
  '3': { label: '3인 가구',     expense: null },
  '4': { label: '4인+ 가구',    expense: null },
}
export const isHousehold = (v: unknown): v is Household => v === '1' || v === '2' || v === '3' || v === '4'

/* 연령대별 권장 저축률 (%) */
export interface AgeGroupMeta {
  id: AgeGroup
  label: string
  rateMin: number
  rateMax: number
  desc: string
}

export const AGE_GROUPS: AgeGroupMeta[] = [
  { id: '20s',          label: '20대 (사회초년생)',     rateMin: 30, rateMax: 40, desc: '복리 효과 시작 + 결혼·내 집 자금 준비 시기' },
  { id: '30s_single',   label: '30대 미혼',              rateMin: 40, rateMax: 50, desc: '소득 증가 + 부양 부담 적음 — 황금 저축기' },
  { id: '30s_married',  label: '30대 기혼·자녀 X',        rateMin: 30, rateMax: 40, desc: '가족 형성·내 집 마련 + 양가 부양' },
  { id: '40s',          label: '40대 가족 (자녀 양육)',   rateMin: 20, rateMax: 30, desc: '교육비·주거비 정점 — 저축률 일시 하락 OK' },
  { id: '50s',          label: '50대 (은퇴 준비)',        rateMin: 30, rateMax: 40, desc: '자녀 독립 + 은퇴 대비 마지막 저축 시기' },
]

export const getAgeGroup = (id: AgeGroup) => AGE_GROUPS.find((a) => a.id === id) ?? AGE_GROUPS[1]
export const isAgeGroup = (v: unknown): v is AgeGroup => AGE_GROUPS.some((a) => a.id === v)

/* ─────────────────────────────────────────────
   고정비·변동비 카테고리
   ───────────────────────────────────────────── */

export interface ExpenseItem {
  id: string
  label: string
  type: 'fixed' | 'variable'
  desc: string
  defaultMan: number   // 만원 (1인 기준 기본값)
}

export const EXPENSE_ITEMS: ExpenseItem[] = [
  /* 고정비 7종 */
  { id: 'rent',     label: '월세/관리비',         type: 'fixed', desc: '월세·관리비·전기·수도·가스',                  defaultMan: 60 },
  { id: 'loan',     label: '대출 원리금',          type: 'fixed', desc: '전세대출·신용·자동차·학자금',                defaultMan: 40 },
  { id: 'comm',     label: '통신·구독',            type: 'fixed', desc: '인터넷·모바일·OTT·음악·뉴스',                defaultMan: 10 },
  { id: 'transport',label: '교통비',               type: 'fixed', desc: '대중교통·정기권·자동차 할부·주유비',          defaultMan: 15 },
  { id: 'insure',   label: '보험',                type: 'fixed', desc: '실손·자동차·생명·암·치아',                   defaultMan: 15 },
  { id: 'edu',      label: '교육·학원',            type: 'fixed', desc: '자녀 학원·본인 자기계발·학원비',              defaultMan: 0 },
  { id: 'fixed_etc',label: '기타 고정',            type: 'fixed', desc: '청약·연금·정기 후원',                        defaultMan: 5 },
  /* 변동비 6종 */
  { id: 'food',     label: '식비·배달',           type: 'variable', desc: '장보기·식자재·배달·반찬가게',                defaultMan: 30 },
  { id: 'eatout',   label: '외식·카페',           type: 'variable', desc: '점심·저녁·카페·술자리',                      defaultMan: 25 },
  { id: 'shop',     label: '쇼핑·생활용품',       type: 'variable', desc: '의류·뷰티·생활용품·가전',                    defaultMan: 20 },
  { id: 'leisure',  label: '문화·여가',           type: 'variable', desc: '영화·게임·취미·도서',                        defaultMan: 10 },
  { id: 'travel',   label: '여행·기타',            type: 'variable', desc: '여행·경조사·기타',                           defaultMan: 10 },
  { id: 'health',   label: '의료·건강',           type: 'variable', desc: '병원·약·건강식품·운동',                      defaultMan: 5 },
]

export const FIXED_ITEMS = EXPENSE_ITEMS.filter((e) => e.type === 'fixed')
export const VAR_ITEMS = EXPENSE_ITEMS.filter((e) => e.type === 'variable')

/* ─────────────────────────────────────────────
   저축 진단 등급 — 가이드용 구간 (통계 백분위 아님)
   ───────────────────────────────────────────── */

export interface SavingsGrade {
  grade: 'S' | 'A' | 'B' | 'C' | 'D'
  rateMin: number
  label: string
  color: string
  desc: string
}

export const GRADES: SavingsGrade[] = [
  { grade: 'S', rateMin: 50, label: '절약왕',     color: 'var(--teal-600)', desc: '수입의 절반 이상을 모으는 단계. 자산 형성이 빠르게 진행됩니다' },
  { grade: 'A', rateMin: 35, label: '우수',       color: 'var(--emerald-600)', desc: '권장 구간의 상단. 목표 달성이 빠릅니다' },
  { grade: 'B', rateMin: 20, label: '양호',       color: 'var(--cyan-600)', desc: '일반적으로 권하는 저축 수준입니다' },
  { grade: 'C', rateMin: 10, label: '보통',       color: 'var(--amber-600)', desc: '저축은 되고 있지만 권장 수준보다 낮아요. 변동비를 점검해 보세요' },
  { grade: 'D', rateMin: 0,  label: '점검 필요',  color: 'var(--pink-600)', desc: '저축액 부족. 고정비·변동비 재구성 필요' },
]

export function getGrade(savingsRate: number): SavingsGrade {
  return GRADES.find((g) => savingsRate >= g.rateMin) ?? GRADES[GRADES.length - 1]
}

/* ─────────────────────────────────────────────
   6 항아리(JARS) 모델 (T. Harv Eker)
   ───────────────────────────────────────────── */

export interface JarMeta {
  id: string
  label: string
  shortLabel: string
  pct: number
  desc: string
  color: string
  examples: string
}

export const JARS: JarMeta[] = [
  { id: 'nec',  label: '생활비 (NEC)',         shortLabel: '생활비',  pct: 55, desc: 'Necessities — 의식주·교통·통신 등 기본 생활', color: 'var(--cyan-600)', examples: '월세·식비·교통·통신·공과금' },
  { id: 'edu',  label: '교육·자기개발 (EDU)',  shortLabel: '교육',    pct: 10, desc: 'Education — 책·강의·세미나·자격증',           color: 'var(--amber-600)', examples: '책·인강·세미나·자격증·코칭' },
  { id: 'play', label: '놀이·취미 (PLAY)',      shortLabel: '놀이',    pct: 10, desc: 'Play — 즐거움·여행·취미·외식',                color: 'var(--orange-600)', examples: '여행·외식·취미·문화·여가' },
  { id: 'ffa',  label: '재정자유·투자 (FFA)',   shortLabel: '투자',    pct: 10, desc: 'Financial Freedom — 투자·불로소득용, 원금은 쓰지 않음', color: 'var(--teal-600)', examples: 'ETF·주식·배당·연금저축·IRP' },
  { id: 'ltss', label: '장기 목적 저축 (LTSS)', shortLabel: '목적저축', pct: 10, desc: 'Long-Term Savings for Spending — 여행·차·주택 계약금 등 큰 지출 대비 저축', color: 'var(--pink-600)', examples: '여행·자동차·주택 계약금·가전 교체 자금' },
  { id: 'give', label: '기부·나눔 (GIVE)',      shortLabel: '기부',    pct: 5,  desc: 'Give — 기부·후원·선물',                       color: 'var(--amethyst)', examples: '정기 후원·선물·경조사' },
]

/* ─────────────────────────────────────────────
   계산 함수
   ───────────────────────────────────────────── */

/** 월 수지 (만원) = 수입 - 지출. 지출이 수입을 초과하면 음수(적자)로 반환 */
export function calcSavings(income: number, expense: number): number {
  return income - expense
}

/** 저축률 (%) */
export function calcSavingsRate(income: number, savings: number): number {
  return income > 0 ? (savings / income) * 100 : 0
}

/* ─────────────────────────────────────────────
   목표 역산 — 복리 적용
   ───────────────────────────────────────────── */

/**
 * 월 적립 + 복리: 월 적립액 P, 월 이율 r, 기간 n개월
 * FV = P × ((1+r)^n - 1) / r
 * 월 적립액 P = FV × r / ((1+r)^n - 1)
 */
export function monthlyForGoal(goalMan: number, years: number, annualRatePct: number): number {
  if (!(goalMan > 0) || !(years > 0)) return 0   // 음수·0 입력 방어
  const n = Math.max(1, Math.round(years * 12))  // 소수 연수(1.3년)도 정수 개월로
  const r = Math.max(0, annualRatePct) / 100 / 12
  if (r === 0) return goalMan / n
  const denom = (Math.pow(1 + r, n) - 1) / r
  return denom > 0 ? goalMan / denom : goalMan / n
}

/** 적립식 미래가치 시뮬레이션 (월별 누적) */
export function simulateGrowth(monthlyMan: number, years: number, annualRatePct: number): { month: number; balance: number }[] {
  const result: { month: number; balance: number }[] = []
  const r = annualRatePct / 100 / 12
  const n = Math.max(1, Math.round(years * 12))  // 소수 연수면 마지막(목표) 행이 빠지지 않도록 정수 개월
  let balance = 0
  for (let m = 1; m <= n; m++) {
    balance = balance * (1 + r) + monthlyMan
    if (m % 12 === 0 || m === n) {
      result.push({ month: m, balance })
    }
  }
  return result
}

/* ─────────────────────────────────────────────
   절세 상품 법정 수치 — lib 단일 소스(krFinancialIncomeTax·krYearEndTax)
   페이지 해설·계산기 절세 탭·TAX_PRODUCTS가 같이 쓴다. 정부기여금 비율(6%·12%)·청년도약 기여금(월 약 3.3만원)은
   법이 아니라 정부 사업 공고 수치라 lib에 두지 않는다(문구에 그대로).
   ───────────────────────────────────────────── */

const toMan = (won: number) => Math.round(won) / 10_000
const krNum = (v: number) => v.toLocaleString('ko-KR')
/** 원 → '7천만'(천만 단위로 나눠떨어질 때) / '7,500만' */
const chunMan = (won: number) => won % 10_000_000 === 0 ? `${won / 10_000_000}천만` : `${krNum(won / 10_000)}만`
const pensionHigh = withLocalTax(PENSION_CREDIT_RATE_HIGH)

export const SAVINGS_TAX = {
  /** 이자소득 원천징수 합계(소수) — 0.154 */
  interestRate: GENERAL_INTEREST_TAX_RATE,
  /** 15.4 = 소득세 14 + 지방소득세 1.4 */
  interestPct: GENERAL_FIN_TAX_PCT,
  withholdPct: WITHHOLDING_PCT,
  localPct: LOCAL_TAX_PCT,
  isa: {
    yearMan: toMan(ISA_ANNUAL_LIMIT),                       // 2,000
    monthMan: Math.round(toMan(ISA_ANNUAL_LIMIT) / 12),     // 167
    freeMan: toMan(ISA_TAX_FREE_LIMIT.general),             // 200
    freeSavingMan: toMan(ISA_TAX_FREE_LIMIT.saving),        // 400 (서민형)
    sepPct: ratePct(ISA_SEPARATE_TAX_RATE),                 // 9.9
    holdYears: ISA_MIN_HOLD_YEARS,                          // 3
    minAge: ISA_MIN_AGE,                                    // 19
    minAgeWorking: ISA_MIN_AGE_WITH_EARNED_INCOME,          // 15
    lookbackYears: FIN_COMPREHENSIVE_LOOKBACK_YEARS,        // 3
  },
  pension: {
    saveMan: toMan(PENSION_SAVINGS_LIMIT),                  // 600 (연금저축 세액공제 한도)
    totalMan: toMan(PENSION_TOTAL_LIMIT),                   // 900 (IRP 합산)
    irpExtraMan: toMan(PENSION_TOTAL_LIMIT - PENSION_SAVINGS_LIMIT), // 300
    highPct: ratePct(pensionHigh),                          // 16.5
    lowPct: ratePct(withLocalTax(PENSION_CREDIT_RATE_LOW)), // 13.2
    grossCutMan: krNum(toMan(PENSION_CREDIT_GROSS_CUT)),    // '5,500'
    incomeCutMan: krNum(toMan(PENSION_CREDIT_INCOME_CUT)),  // '4,500'
    maxCreditMan: toMan(PENSION_SAVINGS_LIMIT * pensionHigh), // 99
    maxCreditTotalMan: toMan(PENSION_TOTAL_LIMIT * pensionHigh), // 148.5
    startAge: PENSION_ANNUITY_START_AGE,                    // 55
    otherIncomePct: ratePct(withLocalTax(PENSION_OTHER_INCOME_RATE)), // 16.5 (연금외수령 기타소득세)
  },
  house: {
    yearMan: toMan(HOUSING_SUBSCRIPTION_DEDUCTION.annualLimit),  // 300
    ratePct: ratePct(HOUSING_SUBSCRIPTION_DEDUCTION.rate),        // 40
    maxMan: toMan(HOUSING_SUBSCRIPTION_DEDUCTION.annualLimit * HOUSING_SUBSCRIPTION_DEDUCTION.rate), // 120
    grossCut: chunMan(HOUSING_SUBSCRIPTION_DEDUCTION.grossCut),   // '7천만'
  },
  youthFuture: {
    minAge: YOUTH_FUTURE_SAVINGS.minAge,                    // 19
    maxAge: YOUTH_FUTURE_SAVINGS.maxAge,                    // 34
    yearMan: toMan(YOUTH_FUTURE_SAVINGS.annualLimit),       // 600
    monthMan: toMan(YOUTH_FUTURE_SAVINGS.annualLimit / 12), // 50
    termYears: YOUTH_FUTURE_SAVINGS.termYears,              // 3
  },
  youthLeap: {
    yearMan: toMan(YOUTH_LEAP_ACCOUNT.annualLimit),         // 840
    monthMan: toMan(YOUTH_LEAP_ACCOUNT.annualLimit / 12),   // 70
    termYears: YOUTH_LEAP_ACCOUNT.termYears,                // 5
    endY: YOUTH_LEAP_ACCOUNT.joinUntil.y,                   // 2025 (신규 가입 끝)
    endM: YOUTH_LEAP_ACCOUNT.joinUntil.m,                   // 12
  },
} as const
const TX = SAVINGS_TAX

/* ─────────────────────────────────────────────
   절세 정책 상품 5종
   ───────────────────────────────────────────── */

export interface TaxProduct {
  id: string
  label: string
  shortLabel: string
  qualify: string         // 자격
  monthlyMaxMan: number   // 월 한도
  yearlyMaxMan: number    // 연 한도
  durationYears: number   // 기간
  taxBenefitDesc: string  // 절세 효과 설명
  pros: string[]
  cons: string[]
  recommendFor: string
  color: string
}

export const TAX_PRODUCTS: TaxProduct[] = [
  {
    // 2026년 6월 출시 (정책브리핑). 소득 요건·우대형 대상 등 세부는 금융위원회 공고로 확인 — 확인 안 된 수치는 싣지 않음
    id: 'youth_future',
    label: '청년미래적금',
    shortLabel: '청년미래',
    qualify: `만 ${TX.youthFuture.minAge}~${TX.youthFuture.maxAge}세 · 소득 요건 있음 (2026년 6월 출시, 매년 6월·12월 모집 — 금융위원회 공고 확인)`,
    monthlyMaxMan: TX.youthFuture.monthMan,
    yearlyMaxMan: TX.youthFuture.yearMan,
    durationYears: TX.youthFuture.termYears,
    taxBenefitDesc: '납입액에 정부기여금 매칭 — 일반형 6%, 우대형 12% (우대형 요건은 공고 확인)',
    pros: ['정부기여금 매칭 (일반형 6%·우대형 12%)', `${TX.youthFuture.termYears}년 만기 — 청년도약계좌(${TX.youthLeap.termYears}년)보다 짧음`, '청년 전용 상품'],
    cons: ['나이·소득 요건', '모집 기간(6월·12월)에만 가입', '중도해지 시 정부기여금을 받지 못할 수 있음'],
    recommendFor: '20~30대 초반 사회초년생',
    color: 'var(--teal-600)',
  },
  {
    id: 'isa',
    label: 'ISA 계좌',
    shortLabel: 'ISA',
    qualify: `만 ${TX.isa.minAge}세 이상 (근로소득 있는 만 ${TX.isa.minAgeWorking}세 이상 포함) · 직전 ${TX.isa.lookbackYears}년 내 금융소득종합과세 대상자 제외`,
    monthlyMaxMan: TX.isa.monthMan,    // 연 2,000만원 / 12
    yearlyMaxMan: TX.isa.yearMan,
    durationYears: TX.isa.holdYears,
    taxBenefitDesc: `순이익 ${TX.isa.freeMan}만원까지 비과세 (서민형 ${TX.isa.freeSavingMan}만원), 초과분은 ${TX.isa.sepPct}% 분리과세`,  // 한도는 해지일 기준 계좌 전체 이자·배당 합계(조특법 §91의18①②⑤) — 해마다가 아님
    pros: ['주식·ETF·예금·펀드 통합 운용', '비과세 한도 큼', '납입원금 범위 내 중도 인출 가능'],
    cons: [`의무기간(${TX.isa.holdYears}년) 전 해지 시 비과세 혜택 소멸`, '연간 한도 제한'],
    recommendFor: '주식·ETF 투자 + 절세 동시',
    color: 'var(--amber-600)',
  },
  {
    id: 'pension_save',
    label: '연금저축',
    shortLabel: '연금저축',
    qualify: '나이·소득 제한 없음 (누구나 가입)',
    monthlyMaxMan: TX.pension.saveMan / 12,
    yearlyMaxMan: TX.pension.saveMan,
    durationYears: 10,
    taxBenefitDesc: `연 ${TX.pension.saveMan}만원 한도 세액공제 ${TX.pension.highPct}% (총급여 ${TX.pension.grossCutMan}만원·종합소득 ${TX.pension.incomeCutMan}만원 이하), ${TX.pension.lowPct}%(초과) — 연 최대 ${TX.pension.maxCreditMan}만원`,
    pros: [`연말정산 세액공제 (연 최대 ${TX.pension.maxCreditMan}만원)`, '운용 자유도 높음', '평생 가입'],
    cons: [`만 ${TX.pension.startAge}세 이후 연금 수령`, `중도해지 시 세액공제받은 납입액·운용수익에 기타소득세 ${TX.pension.otherIncomePct}%`],
    recommendFor: '직장인·세액공제 받고 싶은 모든 소득자',
    color: 'var(--cyan-600)',
  },
  {
    id: 'irp',
    label: 'IRP (개인형 퇴직연금)',
    shortLabel: 'IRP',
    qualify: '소득 있는 모든 근로자·자영업자',
    monthlyMaxMan: TX.pension.totalMan / 12,
    yearlyMaxMan: TX.pension.totalMan,
    durationYears: 10,
    taxBenefitDesc: `연 ${TX.pension.totalMan}만원 한도 (연금저축 합산) 세액공제 — 연 최대 ${TX.pension.maxCreditTotalMan}만원`,
    pros: ['연금저축과 합산 한도 확장', '퇴직금 통합 운용 가능', '안전·위험 자산 분산'],
    cons: [`만 ${TX.pension.startAge}세 이후 연금 수령`, '중도해지 어려움', '위험자산 70% 한도'],
    recommendFor: `연금저축 ${TX.pension.saveMan} 채운 후 추가 절세`,
    color: 'var(--orange-600)',
  },
  {
    id: 'house',
    label: '주택청약 종합저축',
    shortLabel: '주택청약',
    qualify: '누구나 가입 (1인 1계좌) · 소득공제는 무주택 세대의 세대주·배우자만',  // 배우자: 2025년 납입분부터(조특법 §87②, HOUSING_SUBSCRIPTION_DEDUCTION.spouseFromYear)
    monthlyMaxMan: TX.house.yearMan / 12,
    yearlyMaxMan: TX.house.yearMan,    // 2024년 소득공제 인정 한도 240만→300만 상향 (월 25만 인정)
    durationYears: 10,
    taxBenefitDesc: `무주택 세대주·배우자 + 총급여 ${TX.house.grossCut}원 이하 시 연 ${TX.house.yearMan}만원 한도 ${TX.house.ratePct}% 소득공제 (최대 ${TX.house.maxMan}만원, 2024년 상향)`,
    pros: ['청약가점 누적', '소득공제 (자격 요건)', '저금리 시대 대안'],
    cons: ['금리 낮음', '청약 사용 시 해지', '소득공제 자격 까다로움'],
    recommendFor: '무주택 청년·세대주',
    color: 'var(--pink-600)',
  },
  {
    id: 'youth_jump',
    label: '청년도약계좌 (기존 가입자)',
    shortLabel: '청년도약',
    qualify: `신규 가입은 ${TX.youthLeap.endY}년 ${TX.youthLeap.endM}월 종료 — 이미 가입한 사람의 유지·만기 참고용`,
    monthlyMaxMan: TX.youthLeap.monthMan,
    yearlyMaxMan: TX.youthLeap.yearMan,
    durationYears: TX.youthLeap.termYears,
    taxBenefitDesc: '정부 기여금 (소득별 월 최대 약 3.3만원) + 만기 비과세 + 우대금리',
    pros: ['정부 기여금 (월 최대 약 3.3만원)', `${TX.youthLeap.termYears}년 만기 비과세`, '청년 전용 우대금리'],
    cons: [`신규 가입 불가 (${TX.youthLeap.endY}년 ${TX.youthLeap.endM}월 종료)`, `${TX.youthLeap.termYears}년 유지해야 혜택`, '중도해지 시 정부지원금 환수'],
    recommendFor: '이미 가입한 청년 — 가능하면 만기까지 유지',
    color: 'var(--emerald-600)',
  },
]

/* ─────────────────────────────────────────────
   목표 프리셋
   ───────────────────────────────────────────── */

export interface GoalPreset {
  id: string
  label: string
  amountMan: number   // 만원
  yearsDefault: number
}

export const GOAL_PRESETS: GoalPreset[] = [
  { id: 'm1',    label: '1억 모으기',         amountMan: 10000,  yearsDefault: 7  },
  { id: 'wed',   label: '결혼 자금 5천',      amountMan: 5000,   yearsDefault: 3  },
  { id: 'jeonse',label: '전세 자금 3억',       amountMan: 30000,  yearsDefault: 8  },
  { id: 'home',  label: '내 집 마련 5억',     amountMan: 50000,  yearsDefault: 12 },
  { id: 'edu',   label: '자녀 교육비 1억',    amountMan: 10000,  yearsDefault: 15 },
  { id: 'ret',   label: '은퇴 자산 10억',     amountMan: 100000, yearsDefault: 20 },
]

/* ─────────────────────────────────────────────
   포맷
   ───────────────────────────────────────────── */

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits })

export function fmtMan(man: number): string {
  if (Math.abs(man) >= 10000) {
    const eok = man / 10000
    return `${fmt(eok, eok < 10 ? 2 : 1)}억`
  }
  return `${fmt(man, 0)}만원`
}
