/* 1세대1주택 양도소득세 계산 — 양도일 기준 세법. 양도세 전용 — 누진세율은 lib/krIncomeTax, 양도세 기준값은 lib/krCapitalGainsTax.
   범위: 1주택 비과세(12억)·고가주택 안분·장기보유특별공제(표1/표2)·단기 중과(70/60%)·분양권 단일세율(70/60%)·지방소득세 10%·
         기본공제(연 250만, 2027.1.1 이후 양도분은 10년 이상 거주한 30억 이하 1세대1주택 연 2,500만).
   범위 외(면책): 다주택 중과·일시적2주택·겸용주택·부수토지·비교과세 정밀·상생임대인 특례·고령 1주택자 감면(조특법 §71의3)·
                2028년 양도분부터 바뀌는 장기거주 소득공제(lib/krCapitalGainsTax LTSD_ONE_HOUSE_PERIODS — 해설에서 안내). */

import { progressiveTax } from '@/lib/krIncomeTax'
import {
  CG_BASIC_DEDUCTION, CG_LOCAL_TAX_RATE, CG_SHORT_UNDER1_RATE, CG_SHORT_UNDER2_RATE, CG_PRESALE_RATE, CG_HIGH_PRICE_THRESHOLD,
  CG_SHORT_TERM_YEARS, CG_ONE_HOUSE_MIN_HOLD_YEARS, LTSD_MIN_HOLD_YEARS, LTSD_TABLE2_MIN_LIVE_YEARS, LTSD_TABLE2_MAX_RATE,
  cgBasicDeductionAt, ltsdTable1Rate, ltsdTable2HoldRate, ltsdTable2LiveRate,
} from '@/lib/krCapitalGainsTax'

export {
  CG_BASIC_DEDUCTION, CG_LOCAL_TAX_RATE, CG_SHORT_UNDER1_RATE, CG_SHORT_UNDER2_RATE, CG_PRESALE_RATE, CG_HIGH_PRICE_THRESHOLD,
  ltsdTable1Rate, ltsdTable2HoldRate, ltsdTable2LiveRate,
}

export type PropertyType = 'house' | 'presale' // 주택·조합원입주권 / 분양권

export interface CapitalGainsInput {
  salePrice: number       // 양도가액 A
  acquirePrice: number    // 취득가액 B
  expenses: number        // 필요경비 E
  holdYears: number       // 보유기간(년, 소수 가능)
  liveYears: number       // 거주기간(년)
  oneHouse: boolean       // 1세대1주택 여부
  liveReqMet: boolean     // 거주요건 충족(취득당시 조정대상지역이면 2년 거주 필요) — 자가입력
  propertyType: PropertyType
  saleDate: string        // 양도일(잔금일) 'YYYY-MM-DD' — 기본공제(2027.1.1 이후 양도분 개정)를 정한다
}

export interface CapitalGainsResult {
  totalGain: number        // 전체 양도차익 Gtotal
  taxFree: boolean         // 전액 비과세(12억 이하·요건충족)
  taxableGain: number      // 과세대상 양도차익 G (고가주택 안분 후)
  highPriceApportioned: boolean // 12억 안분 적용 여부
  ltsdTable: 1 | 2 | 0     // 적용 장특공 표 (0 = 미적용/보유3년미만)
  ltsdRate: number         // 적용 공제율
  ltsd: number             // 장기보유특별공제액
  gainIncome: number       // 양도소득금액 Y
  basicDeduction: number   // 기본공제 한도 (연 250만 또는 10년 거주 1주택 2027년 양도분부터 2,500만)
  longResidenceDeduction: boolean // 10년 거주 1주택 기본공제(2,500만)를 적용했는가
  taxBase: number          // 과세표준 TB
  shortTerm: 'under1' | 'under2' | 'presale' | null // 단일세율 구분 (presale = 분양권 1년 이상 60%)
  appliedRate: number      // 적용세율(단기율 또는 한계세율 표기용)
  computedTax: number      // 산출세액
  localTax: number         // 지방소득세
  totalTax: number         // 총 납부세액
  netGain: number          // 세후 실수령 차익
  effectiveRate: number    // 유효세율 (총세액/Gtotal)
}

export function calcCapitalGains(input: CapitalGainsInput): CapitalGainsResult {
  const A = Math.max(0, input.salePrice)
  const totalGain = Math.max(0, A - Math.max(0, input.acquirePrice) - Math.max(0, input.expenses))
  const isPresale = input.propertyType === 'presale'

  // 1) 비과세 게이트 + 과세대상 양도차익 (분양권은 비과세/안분 없음)
  let taxFree = false
  let taxableGain = totalGain
  let highPriceApportioned = false
  const eligibleNonTax = !isPresale && input.oneHouse && input.holdYears >= CG_ONE_HOUSE_MIN_HOLD_YEARS && input.liveReqMet
  if (eligibleNonTax) {
    if (A <= CG_HIGH_PRICE_THRESHOLD) {
      taxFree = true
      taxableGain = 0
    } else if (A > 0) {
      taxableGain = totalGain * ((A - CG_HIGH_PRICE_THRESHOLD) / A) // 12억 안분
      highPriceApportioned = true
    }
  }

  // 2) 장기보유특별공제 (분양권 미적용)
  let ltsdTable: 1 | 2 | 0 = 0
  let ltsdRate = 0
  if (!isPresale && input.holdYears >= LTSD_MIN_HOLD_YEARS && taxableGain > 0) {
    const useTable2 = input.oneHouse && input.liveReqMet && input.liveYears >= LTSD_TABLE2_MIN_LIVE_YEARS
    if (useTable2) {
      ltsdTable = 2
      ltsdRate = Math.min(LTSD_TABLE2_MAX_RATE, ltsdTable2HoldRate(input.holdYears) + ltsdTable2LiveRate(input.liveYears))
    } else {
      ltsdTable = 1
      ltsdRate = ltsdTable1Rate(input.holdYears)
    }
  }
  const ltsd = Math.round(taxableGain * ltsdRate)
  const gainIncome = Math.max(0, taxableGain - ltsd)

  // 3) 기본공제 → 과세표준 (2027.1.1 이후 양도분: 10년 이상 거주한 30억 이하 1세대1주택은 연 2,500만 — 주택만, 분양권 제외)
  const basicDeduction = cgBasicDeductionAt({
    saleDate: input.saleDate, oneHouse: !isPresale && input.oneHouse, liveYears: input.liveYears, salePrice: A,
  })
  const longResidenceDeduction = basicDeduction > CG_BASIC_DEDUCTION
  const taxBase = Math.max(0, gainIncome - basicDeduction)

  // 4) 세율 (보유기간 구간 직접 적용 — 비교과세 단순화)
  //    분양권은 보유기간과 무관하게 1년 미만 70%, 1년 이상 60% 단일세율 (기본 누진세율 구간 없음)
  let shortTerm: 'under1' | 'under2' | 'presale' | null = null
  let appliedRate = 0
  let computedTax = 0
  if (input.holdYears < CG_SHORT_TERM_YEARS.under1) {
    shortTerm = 'under1'
    appliedRate = CG_SHORT_UNDER1_RATE
    computedTax = Math.round(taxBase * CG_SHORT_UNDER1_RATE)
  } else if (isPresale) {
    shortTerm = 'presale'
    appliedRate = CG_PRESALE_RATE
    computedTax = Math.round(taxBase * CG_PRESALE_RATE)
  } else if (input.holdYears < CG_SHORT_TERM_YEARS.under2) {
    shortTerm = 'under2'
    appliedRate = CG_SHORT_UNDER2_RATE
    computedTax = Math.round(taxBase * CG_SHORT_UNDER2_RATE)
  } else {
    // 주택·입주권 보유 2년 이상 → 기본 누진세율
    computedTax = Math.round(progressiveTax(taxBase))
    appliedRate = taxBase > 0 ? computedTax / taxBase : 0 // 표기용 평균세율(한계세율은 UI에서 marginalRate)
  }

  const localTax = Math.round(computedTax * CG_LOCAL_TAX_RATE)
  const totalTax = computedTax + localTax
  const netGain = totalGain - totalTax
  const effectiveRate = totalGain > 0 ? totalTax / totalGain : 0

  return {
    totalGain, taxFree, taxableGain, highPriceApportioned,
    ltsdTable, ltsdRate, ltsd, gainIncome, basicDeduction, longResidenceDeduction, taxBase,
    shortTerm, appliedRate, computedTax, localTax, totalTax, netGain, effectiveRate,
  }
}
