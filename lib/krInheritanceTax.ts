/* ──────────────────────────────────────────────────────
   lib/krInheritanceTax.ts
   상속세·증여세 — 세율·공제 단일 소스 (상속세 및 증여세법, 2026-09 기준 현행)
   사용처: finance/inheritance
   출처: 국가법령정보센터 「상속세 및 증여세법」·같은 법 시행령 (https://www.law.go.kr/법령/상속세및증여세법)
   ──────────────────────────────────────────────────────

   [법적 근거]
   1) 세율 — 상증법 §26 (증여세는 §56에서 §26 준용). 과세표준 1억/5억/10억/30억 경계, 10~50% 누진
   2) 증여재산공제 — §53 (수증자 기준 10년 합산 한도)
        배우자 6억 / 직계존속→직계비속(성인) 5천만 · 미성년 2천만 / 직계비속→직계존속 5천만 / 기타친족 1천만
   3) 세대생략 할증 — §27·§57: 산출세액의 30% 가산 (미성년·20억 초과 40%는 미반영)
   4) 신고세액공제 — §69: 산출세액의 3%
   5) 상속공제
        · 기초공제 2억 — §18
        · 자녀공제 1인당 5천만 — §20①1호 (미성년자·연로자·장애인 공제는 미반영)
        · 일괄공제 5억 — §21① (기초+인적공제 합계와 비교해 큰 쪽). 배우자 단독상속은 일괄공제 불가 — §21②
        · 배우자 상속공제 — §19: 실제 상속분(법정상속분·30억 한도), 최소 5억
        · 금융재산공제 — §22: 순금융재산 2천만 이하 전액 / 2천만~1억 2천만 / 1억 초과 20%(최대 2억)
        · 동거주택 상속공제 — §23의2: 주택가액 100%, 최대 6억
        · 장례비 — 시행령 §9②: 장례비용 최소 500만~최대 1,000만 + 봉안시설·자연장지 500만 한도
          → 이 lib는 입력 합계를 최소 500만 ~ 최대 1,500만으로 본다
   ────────────────────────────────────────────────────── */

/* ─── 누진세율 (§26) ─── */
export interface InheritanceGiftBracket {
  /** 과세표준 하한 (원, 초과) */
  min: number
  /** 과세표준 상한 (원, 이하) — 마지막 구간은 Infinity */
  max: number
  /** 세율 (소수) */
  rate: number
  /** 누진공제액 (원) */
  deduction: number
}

export const INHERITANCE_GIFT_TAX_BRACKETS: InheritanceGiftBracket[] = [
  { min: 0,             max: 100_000_000,   rate: 0.10, deduction: 0           },
  { min: 100_000_000,   max: 500_000_000,   rate: 0.20, deduction: 10_000_000  },
  { min: 500_000_000,   max: 1_000_000_000, rate: 0.30, deduction: 60_000_000  },
  { min: 1_000_000_000, max: 3_000_000_000, rate: 0.40, deduction: 160_000_000 },
  { min: 3_000_000_000, max: Infinity,      rate: 0.50, deduction: 460_000_000 },
]

/** 과세표준(원) → 산출세액(원). 누진공제 방식 (반올림 없음) */
export function inheritanceGiftTax(taxBase: number): number {
  if (taxBase <= 0) return 0
  let bracket: InheritanceGiftBracket = INHERITANCE_GIFT_TAX_BRACKETS[0]
  for (const b of INHERITANCE_GIFT_TAX_BRACKETS) {
    if (taxBase > b.min) bracket = b
  }
  return Math.max(0, taxBase * bracket.rate - bracket.deduction)
}

/** 과세표준(원)이 속한 구간의 세율·누진공제 (0 이하는 0/0) */
export function inheritanceGiftBracket(taxBase: number): { rate: number; deduction: number } {
  let rate = 0
  let deduction = 0
  for (const b of INHERITANCE_GIFT_TAX_BRACKETS) {
    if (taxBase > b.min) {
      rate = b.rate
      deduction = b.deduction
    }
  }
  return { rate, deduction }
}

/* ─── 증여재산공제 (§53, 수증자 기준 10년 합산) ─── */
export const GIFT_DEDUCTION_PERIOD_YEARS = 10
export const GIFT_DEDUCTION = {
  /** 배우자 6억 */
  spouse: 600_000_000,
  /** 직계존속 → 성인 직계비속 5천만 */
  adultDescendant: 50_000_000,
  /** 직계존속 → 미성년 직계비속 2천만 */
  minorDescendant: 20_000_000,
  /** 직계비속 → 직계존속 5천만 (조부모 포함, 직계존속 합산 한도) */
  ascendant: 50_000_000,
  /** 기타친족(4촌 이내 혈족·3촌 이내 인척 — 며느리·사위 포함, 2025.3.14 증여분부터. 범위는 OTHER_RELATIVE_DEGREE) 1천만 */
  otherRelative: 10_000_000,
  /** 타인 0 */
  none: 0,
} as const

/** 세대생략 할증률 (§27·§57) — 산출세액의 30% */
export const GENERATION_SKIP_SURCHARGE_RATE = 0.30
/** 신고세액공제율 (§69) — 산출세액의 3% */
export const FILING_CREDIT_RATE = 0.03

/* ─── 상속공제 ─── */
/** 기초공제 (§18) */
export const INHERITANCE_BASIC_DEDUCTION = 200_000_000
/** 자녀공제 1인당 (§20①1호) */
export const INHERITANCE_CHILD_DEDUCTION = 50_000_000
/** 일괄공제 (§21①) */
export const INHERITANCE_LUMP_SUM_DEDUCTION = 500_000_000
/** 배우자 상속공제 최소·최대 (§19) */
export const SPOUSE_INHERITANCE_DEDUCTION_MIN = 500_000_000
export const SPOUSE_INHERITANCE_DEDUCTION_MAX = 3_000_000_000
/** 장례비 공제 최소·최대 (시행령 §9② — 장례비 1,000만 + 봉안·자연장지 500만) */
export const FUNERAL_DEDUCTION_MIN = 5_000_000
export const FUNERAL_DEDUCTION_MAX = 15_000_000
/** 금융재산공제 (§22) 구간 */
export const FINANCIAL_ASSET_DEDUCTION = {
  /** 순금융재산 이 금액 이하 → 전액 공제 */
  fullUpTo: 20_000_000,
  /** 이 금액 이하 → flat 공제 */
  flatUpTo: 100_000_000,
  flat: 20_000_000,
  /** 초과 시 비율·한도 */
  rate: 0.20,
  max: 200_000_000,
} as const
/** 동거주택 상속공제 한도 (§23의2) — 주택가액 100% */
export const COHABIT_HOME_DEDUCTION_MAX = 600_000_000

/* ─── 기간·범위·안내용 수치 (2026-12-04 추가 — 상증법 법률 제21219호 2026.1.1 시행본·시행령 §9 확인) ─── */
/** 세대생략 할증 가중 (§27·§57①) — 자녀가 아닌 직계비속이 미성년자이고 받은 재산이 20억원을 넘으면 100분의 40. 계산기는 30%만 반영, 안내 문구용 */
export const GENERATION_SKIP_MINOR_LARGE = { over: 2_000_000_000, rate: 0.40 } as const
/** 증여세 합산 기간 (§47②) — 해당 증여일 전 10년 이내 동일인(직계존속이면 그 배우자 포함)에게 받은 증여재산을 합산 */
export const GIFT_AGGREGATION_YEARS = 10
/** 상속재산에 더하는 사전증여 (§13①) — 상속개시일 전 10년 이내 상속인에게(1호), 5년 이내 상속인이 아닌 자에게(2호) 증여한 재산 */
export const PRIOR_GIFT_ADDBACK_YEARS = { heir: 10, nonHeir: 5 } as const
/** 기타친족 범위 (§53 4호) — 4촌 이내 혈족·3촌 이내 인척. 법률 제20777호(2025.3.14 공포·시행), 부칙 §4: 그 전 증여는 종전(6촌 이내 혈족·4촌 이내 인척) */
export const OTHER_RELATIVE_DEGREE = { blood: 4, inLaw: 3, from: '2025-03-14' } as const
/** 혼인·출산 증여재산공제 (§53의2) — 직계존속에게 혼인신고일 전후 2년·자녀 출생(입양신고)일부터 2년 이내에 받은 증여, 둘을 합쳐 1억원 한도.
 *  부칙 <법률 제19932호, 2023.12.31> §1·§3: 2024.1.1 이후 증여받는 분부터 */
export const MARRIAGE_BIRTH_GIFT_DEDUCTION = { max: 100_000_000, windowYears: 2, from: '2024-01-01' } as const
/** 장례비 공제 내역 (시행령 §9②) — 1호 장례비용: 500만원 미만이면 500만, 1천만원 초과면 1천만 / 2호 봉안시설·자연장지: 500만원 한도.
 *  FUNERAL_DEDUCTION_MIN = funeralMin, FUNERAL_DEDUCTION_MAX = funeralMax + enshrineMax */
export const FUNERAL_DEDUCTION_PARTS = { funeralMin: 5_000_000, funeralMax: 10_000_000, enshrineMax: 5_000_000 } as const
/** 동거주택 상속공제 요건 (§23의2①1·2호) — 상속개시일부터 소급해 10년 이상 계속 동거·1세대 1주택 */
export const COHABIT_HOME_MIN_YEARS = 10
/** 배우자상속재산분할기한 (§19②) — 상속세 신고기한 다음 날부터 9개월. 이때까지 분할해야 실제 상속분 기준(5억원 초과) 배우자 공제 */
export const SPOUSE_SPLIT_DEADLINE_MONTHS = 9
/** 신고 기한 (개월) — §67①: 상속개시일이 속하는 달의 말일부터 6개월, §67④: 피상속인·상속인이 외국에 주소를 두면 9개월, §68①: 증여받은 날이 속하는 달의 말일부터 3개월 */
export const FILING_DEADLINE_MONTHS = { inheritance: 6, inheritanceAbroad: 9, gift: 3 } as const
/** 나눠 내기 (원, 초과) — §70② 분납: 납부할 금액 1천만원 초과 / §71① 연부연납: 납부세액 2천만원 초과 */
export const SPLIT_PAYMENT_OVER = { installment: 10_000_000, deferred: 20_000_000 } as const

/* ─── 민법 — 성년·법정상속분·유류분 (2026-12-04 확인: 법률 제21454호 2026.3.17 시행본) ─── */
/** 성년 나이 — 민법 §4: 19세. 증여재산공제의 미성년자(§53 2호 단서) 판정 */
export const ADULT_AGE = 19
/** 배우자 법정상속분 가중 — 민법 §1009②: 직계비속·직계존속 상속분의 5할을 가산 → 배우자 1.5 : 다른 상속인 1 */
export const SPOUSE_SHARE_WEIGHT = 1.5
/** 유류분 (법정상속분의 1/분모) — 민법 §1112: 직계비속·배우자 2분의 1, 직계존속 3분의 1 */
export const FORCED_SHARE_DENOMINATOR = { descendant: 2, spouse: 2, ascendant: 3 } as const
/** 형제자매 유류분(§1112 4호)이 효력을 잃은 날 — 헌법재판소 2024.4.25. 위헌 결정. 4호는 2024.9.20 삭제(부칙 <제20432호> §2·§3도 2024.4.25를 기준일로 씀) */
export const SIBLING_FORCED_SHARE_VOID_FROM = '2024-04-25'

/** 장례비 공제액 — 입력(합계)을 최소 500만 ~ 최대 1,500만으로 */
export function funeralDeductionOf(funeral: number): number {
  return Math.max(FUNERAL_DEDUCTION_MIN, Math.min(Math.max(0, funeral), FUNERAL_DEDUCTION_MAX))
}

/** 기초공제 + 자녀공제 vs 일괄공제 (§21). 배우자 단독상속이면 일괄공제 불가 → 기초+인적공제 */
export function basicOrLumpSumDeduction(childCount: number, spouseSole: boolean): number {
  const personal = INHERITANCE_BASIC_DEDUCTION + childCount * INHERITANCE_CHILD_DEDUCTION
  return spouseSole ? personal : Math.max(personal, INHERITANCE_LUMP_SUM_DEDUCTION)
}

/** 배우자 상속공제 (§19): max(5억, min(실제 상속분, 법정상속분 한도, 30억)).
 *  actualShare 미입력(undefined)이면 법정한도까지 취득한다고 가정. 0(상속포기)이어도 최소 5억 */
export function spouseInheritanceDeduction(legalLimit: number, actualShare?: number): number {
  const cap = Math.min(legalLimit, SPOUSE_INHERITANCE_DEDUCTION_MAX)
  return actualShare !== undefined
    ? Math.max(SPOUSE_INHERITANCE_DEDUCTION_MIN, Math.min(actualShare, cap))
    : Math.max(SPOUSE_INHERITANCE_DEDUCTION_MIN, cap)
}

/** 금융재산공제 (§22) — 순금융재산(원) */
export function financialAssetDeduction(netFinancialAsset: number): number {
  const fa = netFinancialAsset > 0 ? netFinancialAsset : 0
  const F = FINANCIAL_ASSET_DEDUCTION
  return fa <= 0 ? 0
    : fa <= F.fullUpTo ? fa
      : fa <= F.flatUpTo ? F.flat
        : Math.min(F.max, fa * F.rate)
}

/** 동거주택 상속공제 (§23의2) — 요건 충족 가정 */
export function cohabitHomeDeduction(homeValue: number): number {
  return homeValue > 0 ? Math.min(COHABIT_HOME_DEDUCTION_MAX, homeValue) : 0
}
