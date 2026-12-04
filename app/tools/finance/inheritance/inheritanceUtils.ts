/* ──────────────────────────────────────────────────────
   finance/inheritance/inheritanceUtils.ts
   상속·증여 — 관계 공제·세율·법정상속분·배우자 공제 시뮬·부동산 단순 추정
   ※ 본 도구는 단순 참고용이며 세무 자문 도구가 아닙니다.
   부동산·부담부증여는 매우 단순 추정만 제공합니다.
   정확한 신고는 세무사 필수 (한국세무사회 070-5008-1234).
   법정 수치(세율·공제)는 lib/krInheritanceTax.ts, 무상취득 취득세율은 lib/krAcquisitionTax.ts 단일 소스
   ────────────────────────────────────────────────────── */

import {
  INHERITANCE_GIFT_TAX_BRACKETS,
  inheritanceGiftTax,
  inheritanceGiftBracket,
  GIFT_DEDUCTION,
  GENERATION_SKIP_SURCHARGE_RATE,
  FILING_CREDIT_RATE,
  funeralDeductionOf,
  basicOrLumpSumDeduction,
  spouseInheritanceDeduction,
  financialAssetDeduction,
  cohabitHomeDeduction,
  GIFT_DEDUCTION_PERIOD_YEARS,
  SPOUSE_INHERITANCE_DEDUCTION_MIN,
  SPOUSE_SHARE_WEIGHT,
  FORCED_SHARE_DENOMINATOR,
  type InheritanceGiftBracket,
} from '@/lib/krInheritanceTax'
import {
  giftHouseAcquisitionRate, calcGiftHouseAcquisitionTax, GIFT_HOUSE_HEAVY_MIN_STD_VALUE,
  GIFT_MARKET_VALUE_BASE_FROM, NATIONAL_HOUSING_AREA_M2,
} from '@/lib/krAcquisitionTax'

export { funeralDeductionOf }

/* ─── 문구 조각 — page·Client가 같이 쓰는 법정 숫자 글자 (lib 값에서 만든다, 손으로 치지 않기) ─── */
/** 비율 → '3%'·'30%'·'3.5%' */
export function rateText(r: number): string {
  return `${Math.round(r * 1000) / 10}%`
}

/** 금액 → 줄임말 '2천만'·'5천만'·'1억'·'30억'(원 없이). 천만·억으로 나누어떨어지지 않으면 '1,500만'·'500만' */
export function manText(won: number): string {
  if (won >= 100_000_000 && won % 100_000_000 === 0) return `${won / 100_000_000}억`
  if (won > 0 && won < 100_000_000 && won % 10_000_000 === 0) return `${won / 10_000_000}천만`
  return formatShortKRW(won).replace(/원$/, '')
}

/** 배우자 가중(민법 §1009② 1.5)을 정수 비로 — [3, 2] = 배우자 3 : 다른 상속인 2 */
function spouseWeightRatio(): [number, number] {
  let q = 1
  while (!Number.isInteger(SPOUSE_SHARE_WEIGHT * q) && q < 100) q++
  return [Math.round(SPOUSE_SHARE_WEIGHT * q), q]
}

/** 배우자 + 같은 순위 상속인 n명의 법정상속분 — 약분하지 않은 분수 글자(n=3 → '3/9')와 반올림 % */
export function legalShareText(n: number): {
  spouseNum: number; eachNum: number; den: number
  spouse: string; each: string; spousePct: string; eachPct: string
} {
  const [p, q] = spouseWeightRatio()
  const den = p + q * n
  return {
    spouseNum: p, eachNum: q, den,
    spouse: `${p}/${den}`, each: `${q}/${den}`,
    spousePct: `${Math.round((p / den) * 100)}%`, eachPct: `${Math.round((q / den) * 100)}%`,
  }
}

/** 약분한 분수 글자 — (2, 14) → '1/7' */
export function reducedFracText(num: number, den: number): string {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
  const g = gcd(num, den)
  return `${num / g}/${den / g}`
}

/** 유류분 비율 글자 (민법 §1112) — '1/2'·'1/3' */
export const FORCED_SHARE_TEXT = {
  descendant: `1/${FORCED_SHARE_DENOMINATOR.descendant}`,
  spouse: `1/${FORCED_SHARE_DENOMINATOR.spouse}`,
  ascendant: `1/${FORCED_SHARE_DENOMINATOR.ascendant}`,
} as const

/** 주택 증여 취득세 글자 (lib/krAcquisitionTax 무상취득) — 본세 3.5%·중과 12%, 부가세목 포함 합계, 중과 시가표준액 하한, 시가인정액 기준 연도 */
const GIFT_ACQ = calcGiftHouseAcquisitionTax({ adjusted: false, stdValueOver3eok: false, familyExempt: false, value: 0, over85: true })
const GIFT_ACQ_85 = calcGiftHouseAcquisitionTax({ adjusted: false, stdValueOver3eok: false, familyExempt: false, value: 0, over85: false })
const GIFT_ACQ_HEAVY = calcGiftHouseAcquisitionTax({ adjusted: true, stdValueOver3eok: true, familyExempt: false, value: 0, over85: true })
export const GIFT_ACQ_TEXT = {
  base: `${GIFT_ACQ.acquisitionRate}%`,
  heavy: `${GIFT_ACQ_HEAVY.acquisitionRate}%`,
  total: `${GIFT_ACQ.totalRate.toFixed(1)}%`,
  total85: `${GIFT_ACQ_85.totalRate.toFixed(1)}%`,
  heavyTotal: `${GIFT_ACQ_HEAVY.totalRate.toFixed(1)}%`,
  area: `${NATIONAL_HOUSING_AREA_M2}㎡`,
  heavyMinStd: manText(GIFT_HOUSE_HEAVY_MIN_STD_VALUE),
  marketValueYear: GIFT_MARKET_VALUE_BASE_FROM.slice(0, 4),
} as const

/* ─── 관계 ─── */
export type Relation =
  | '배우자' | '성인자녀' | '미성년자녀' | '부모' | '조부모'
  | '손자녀' | '며느리사위' | '기타친족' | '타인'

export const RELATIONS: { key: Relation; label: string; cls: string; deduction: number; note?: string }[] = [
  { key: '배우자',      label: '배우자',          cls: 'relSpouse',   deduction: GIFT_DEDUCTION.spouse },  // 상증법 §53 — 6억 (기존 60억 오기)
  { key: '성인자녀',    label: '성인 자녀',       cls: 'relAdult',    deduction: GIFT_DEDUCTION.adultDescendant },
  { key: '미성년자녀',  label: '미성년 자녀',     cls: 'relMinor',    deduction: GIFT_DEDUCTION.minorDescendant },
  { key: '부모',        label: '부모',            cls: 'relParent',   deduction: GIFT_DEDUCTION.ascendant },
  { key: '조부모',      label: '조부모',          cls: 'relParent',   deduction: GIFT_DEDUCTION.ascendant, note: `직계존속 합산 ${manText(GIFT_DEDUCTION.ascendant)} 한도` },
  { key: '손자녀',      label: '손자녀',          cls: 'relMinor',    deduction: GIFT_DEDUCTION.adultDescendant, note: `세대생략 ${rateText(GENERATION_SKIP_SURCHARGE_RATE)} 가산` },
  { key: '며느리사위',  label: '며느리·사위',     cls: 'relRelative', deduction: GIFT_DEDUCTION.otherRelative },
  { key: '기타친족',    label: '기타 친족',       cls: 'relRelative', deduction: GIFT_DEDUCTION.otherRelative },
  { key: '타인',        label: '타인',            cls: 'relOther',    deduction: GIFT_DEDUCTION.none },
]

/* 단순 lookup */
export function getDeduction(rel: Relation): number {
  return RELATIONS.find(r => r.key === rel)?.deduction ?? 0
}

/* ─── 자산 종류 ─── */
export type AssetKind = '현금' | '주식' | '부동산' | '기타'
export const ASSET_KINDS: AssetKind[] = ['현금', '주식', '부동산', '기타']

/* ─── 누진세율 — lib/krInheritanceTax.ts (상증법 §26) ─── */
export type Bracket = InheritanceGiftBracket
export const TAX_BRACKETS: Bracket[] = INHERITANCE_GIFT_TAX_BRACKETS
export const calcProgressiveTax = inheritanceGiftTax
export const findBracket = inheritanceGiftBracket

/* ─── 증여세 ─── */
export interface GiftResult {
  taxableBase: number
  appliedRate: number
  bracketDeduction: number
  calculatedTax: number
  filingDiscount: number
  finalTax: number
  isSkipGeneration?: boolean   // 세대생략 (손자녀)
  surchargeAmount?: number     // 30% 가산
}

export function calcGiftTax(
  amount: number,
  relation: Relation,
  prevGift: number,
  isSkipGeneration = false,
): GiftResult {
  const total = amount + prevGift
  const deduction = getDeduction(relation)
  const taxableBase = Math.max(0, total - deduction)

  const totalTax = calcProgressiveTax(taxableBase)
  const prevTaxBase = Math.max(0, prevGift - deduction)
  const prevTax = calcProgressiveTax(prevTaxBase)
  let calculatedTax = Math.max(0, totalTax - prevTax)

  // 세대생략 가산세 30% (손자녀 증여)
  let surchargeAmount = 0
  if (isSkipGeneration && calculatedTax > 0) {
    surchargeAmount = Math.round(calculatedTax * GENERATION_SKIP_SURCHARGE_RATE)
    calculatedTax += surchargeAmount
  }

  const { rate, deduction: bracketDeduction } = findBracket(taxableBase)
  const filingDiscount = Math.round(calculatedTax * FILING_CREDIT_RATE)
  const finalTax = Math.max(0, calculatedTax - filingDiscount)

  return {
    taxableBase, appliedRate: rate, bracketDeduction,
    calculatedTax, filingDiscount, finalTax,
    isSkipGeneration, surchargeAmount,
  }
}

/* ─── 상속세 ─── */
export interface InheritResult {
  taxableValue: number
  funeralDeduction: number      // 장례비 공제 (최소 500만 ~ 최대 1,500만)
  spouseSole: boolean           // 배우자 단독상속 (일괄공제 불가 → 기초공제 2억)
  spouseDeduction: number
  spouseLegalLimit: number      // 배우자 법정한도
  appliedDeduction: number      // 일괄/인적 적용분
  financialDeduction: number    // 금융재산공제 (NEW)
  homeDeduction: number         // 동거주택공제 (NEW)
  taxableBase: number
  appliedRate: number
  bracketDeduction: number
  calculatedTax: number
  filingDiscount: number
  finalTax: number
}

export interface InheritInput {
  totalAsset: number
  priorGift: number
  funeral: number
  debt: number
  hasSpouse: boolean
  childCount: number
  parentsAlive?: number         // 생존 직계존속 수 (자녀 0일 때만 상속인 — 배우자 법정상속분에 영향)
  spouseActualShare?: number    // 배우자 실제 상속분 (선택)
  financialAsset?: number       // 금융재산 (금융재산공제용)
  cohabitHomeValue?: number     // 동거주택 가액 (선택)
}

/* 배우자 법정상속분 비율 — 민법 §1009② 5할 가산(SPOUSE_SHARE_WEIGHT) */
export function getSpouseLegalShare(childCount: number, parentsAlive: number): number {
  if (childCount > 0) return SPOUSE_SHARE_WEIGHT / (SPOUSE_SHARE_WEIGHT + childCount)
  if (parentsAlive > 0) return SPOUSE_SHARE_WEIGHT / (SPOUSE_SHARE_WEIGHT + parentsAlive)
  return 1.0   // 단독 상속
}

/* 장례비 공제 funeralDeductionOf (상증법 시행령 §9② — 최소 500만 ~ 최대 1,500만)는 lib/krInheritanceTax.ts */

/** 자녀가 있으면 부모는 상속인이 아니므로 0으로 본다 */
function effectiveParents(childCount: number, parentsAlive?: number): number {
  return childCount > 0 ? 0 : Math.max(0, Math.min(2, parentsAlive ?? 0))
}

export function calcInheritanceTax(input: InheritInput): InheritResult {
  const { totalAsset, priorGift, funeral, debt, hasSpouse, childCount } = input
  const parents = effectiveParents(childCount, input.parentsAlive)

  const funeralDeductible = funeralDeductionOf(funeral)
  const taxableValue = Math.max(0, totalAsset + priorGift - debt - funeralDeductible)

  // 일괄공제 vs 기초공제 + 인적공제
  // 배우자 단독상속(자녀·직계존속 없음)은 일괄공제 5억을 쓸 수 없고 기초공제 2억 + 인적공제만 가능 (상증법 §21②)
  const spouseSole = hasSpouse && childCount === 0 && parents === 0
  const appliedDeduction = basicOrLumpSumDeduction(childCount, spouseSole)

  // 배우자 상속공제: max(5억, min(법정한도, 30억, 실제 상속분))
  let spouseDeduction = 0
  let spouseLegalLimit = 0
  if (hasSpouse) {
    spouseLegalLimit = totalAsset * getSpouseLegalShare(childCount, parents)
    // 실제 상속분 입력(0 포함): 법정한도·30억 한도 내, 최소 5억 보장 — 0원(상속포기)이라도 최소 5억.
    // 미입력(undefined) 시 추정: 법정한도까지 취득한다고 가정(최소 5억 보장)
    spouseDeduction = spouseInheritanceDeduction(spouseLegalLimit, input.spouseActualShare)
  }

  // 금융재산공제 (순금융재산 기준, 단계별):
  //  2천만 이하 → 전액 / 2천만~1억 → 2천만 정액 / 1억 초과 → 20%, 최대 2억
  const financialDeduction = financialAssetDeduction(input.financialAsset ?? 0)

  // 동거주택공제: 주택 가액의 100%, 최대 6억 (조건 충족 가정)
  const homeDeduction = cohabitHomeDeduction(input.cohabitHomeValue ?? 0)

  const totalDeduction = appliedDeduction + spouseDeduction + financialDeduction + homeDeduction
  const taxableBase = Math.max(0, taxableValue - totalDeduction)

  const calculatedTax = calcProgressiveTax(taxableBase)
  const { rate, deduction: bracketDeduction } = findBracket(taxableBase)
  const filingDiscount = Math.round(calculatedTax * FILING_CREDIT_RATE)
  const finalTax = Math.max(0, calculatedTax - filingDiscount)

  return {
    taxableValue, funeralDeduction: funeralDeductible, spouseSole, spouseDeduction, spouseLegalLimit,
    appliedDeduction, financialDeduction, homeDeduction,
    taxableBase, appliedRate: rate, bracketDeduction,
    calculatedTax, filingDiscount, finalTax,
  }
}

/* ─── 배우자 상속공제 정량 시뮬 ─── */
export interface SpouseSimRow {
  actualShare: number          // 배우자 실제 상속분
  appliedDeduction: number     // 적용된 배우자 공제
  taxableBase: number
  inheritanceTax: number
  isCurrentChoice?: boolean
}

export function simulateSpouseDeduction(
  totalAsset: number, childCount: number, debt: number, funeral: number, financialAsset: number,
  parentsAlive = 0,
): SpouseSimRow[] {
  const legalLimit = totalAsset * getSpouseLegalShare(childCount, effectiveParents(childCount, parentsAlive))
  const sharePoints = [
    0,
    SPOUSE_INHERITANCE_DEDUCTION_MIN,
    Math.min(legalLimit / 2, 1_000_000_000),
    legalLimit,
    Math.min(legalLimit * 1.5, totalAsset),
    totalAsset,
  ].filter(v => v >= 0 && v <= totalAsset)
  // dedupe & sort
  const uniqueShares = Array.from(new Set(sharePoints.map(v => Math.round(v / 1000) * 1000)))
    .sort((a, b) => a - b)

  return uniqueShares.map(actual => {
    const r = calcInheritanceTax({
      totalAsset, priorGift: 0, debt, funeral,
      hasSpouse: true, childCount, parentsAlive,
      spouseActualShare: actual,
      financialAsset,
    })
    return {
      actualShare: actual,
      appliedDeduction: r.spouseDeduction,
      taxableBase: r.taxableBase,
      inheritanceTax: r.finalTax,
    }
  })
}

/* ─── 상속인별 분배 (법정상속분) ─── */
export interface InheritanceHeir {
  id: string
  name: string
  relation: '배우자' | '자녀' | '부모' | '형제자매'
  legalShare: number       // 0~1
  legalShareAmount: number
  actualRatio: number      // 0~1 (협의 분할 시)
  actualAmount: number
  taxBurden: number
  afterTax: number
  legalReserveRatio: number   // 유류분 비율 (법정 × 1/2 또는 1/3)
  legalReserveAmount: number
}

export interface DistributionInput {
  totalEstate: number
  totalInheritanceTax: number
  hasSpouse: boolean
  childrenCount: number
  parentsAlive: number       // 0/1/2 (자녀 없을 때만)
  siblingsCount: number      // (배우자·자녀·부모 모두 없을 때)
  customRatios?: { [heirId: string]: number }
}

export function calcInheritanceDistribution(input: DistributionInput): {
  heirs: InheritanceHeir[]
  noHeir: boolean
} {
  const heirs: InheritanceHeir[] = []
  const e = input.totalEstate

  const pushHeir = (
    id: string, name: string,
    relation: InheritanceHeir['relation'],
    legalShare: number,
  ) => {
    // 유류분(민법 §1112, FORCED_SHARE_DENOMINATOR): 배우자·직계비속(자녀) 1/2, 직계존속(부모) 1/3,
    // 형제자매는 2024.4.25 헌재 단순위헌(민법 1112조 4호)으로 폐지 → 0
    const reserveRatio = relation === '형제자매' ? 0
      : relation === '배우자' ? 1 / FORCED_SHARE_DENOMINATOR.spouse
        : relation === '자녀' ? 1 / FORCED_SHARE_DENOMINATOR.descendant
          : 1 / FORCED_SHARE_DENOMINATOR.ascendant
    heirs.push({
      id, name, relation,
      legalShare,
      legalShareAmount: Math.round(e * legalShare),
      actualRatio: legalShare,
      actualAmount: 0, taxBurden: 0, afterTax: 0,
      legalReserveRatio: legalShare * reserveRatio,
      legalReserveAmount: Math.round(e * legalShare * reserveRatio),
    })
  }

  if (input.hasSpouse && input.childrenCount > 0) {
    const total = SPOUSE_SHARE_WEIGHT + input.childrenCount
    pushHeir('spouse', '배우자', '배우자', SPOUSE_SHARE_WEIGHT / total)
    for (let i = 0; i < input.childrenCount; i++) {
      pushHeir(`child-${i+1}`, `자녀 ${i+1}`, '자녀', 1 / total)
    }
  } else if (input.hasSpouse && input.childrenCount === 0 && input.parentsAlive > 0) {
    const total = SPOUSE_SHARE_WEIGHT + input.parentsAlive
    pushHeir('spouse', '배우자', '배우자', SPOUSE_SHARE_WEIGHT / total)
    for (let i = 0; i < input.parentsAlive; i++) {
      pushHeir(`parent-${i+1}`, `부모 ${i+1}`, '부모', 1 / total)
    }
  } else if (input.hasSpouse && input.childrenCount === 0 && input.parentsAlive === 0) {
    pushHeir('spouse', '배우자', '배우자', 1.0)
  } else if (input.childrenCount > 0) {
    for (let i = 0; i < input.childrenCount; i++) {
      pushHeir(`child-${i+1}`, `자녀 ${i+1}`, '자녀', 1 / input.childrenCount)
    }
  } else if (input.parentsAlive > 0) {
    for (let i = 0; i < input.parentsAlive; i++) {
      pushHeir(`parent-${i+1}`, `부모 ${i+1}`, '부모', 1 / input.parentsAlive)
    }
  } else if (input.siblingsCount > 0) {
    for (let i = 0; i < input.siblingsCount; i++) {
      pushHeir(`sibling-${i+1}`, `형제자매 ${i+1}`, '형제자매', 1 / input.siblingsCount)
    }
  }

  if (heirs.length === 0) {
    return { heirs: [], noHeir: true }
  }

  // 협의 분할 적용 (없으면 법정 비율)
  for (const h of heirs) {
    const customRatio = input.customRatios?.[h.id]
    h.actualRatio = customRatio !== undefined ? customRatio : h.legalShare
    h.actualAmount = Math.round(e * h.actualRatio)
    h.taxBurden = Math.round(input.totalInheritanceTax * h.actualRatio)
    h.afterTax = h.actualAmount - h.taxBurden
  }

  return { heirs, noHeir: false }
}

/* ─── 부동산 단순 추정 ─── */
export interface PropertyEstimate {
  giftValue: number          // 증여 평가액
  acquisitionTaxRate: number // 취득세율
  acquisitionTax: number     // 취득세
  giftTax: number            // 증여세 (단순)
  totalEstimated: number     // 총 추정 부담
  warnings: string[]
}

/* 주택 무상취득(증여) 취득세율 — lib/krAcquisitionTax.ts 무상취득 섹션
   (지방세법 §12①2호 3.5%, §13의2②·시행령 §28의6 조정대상지역 중과 12%).
   중과 12% 요건: 조정대상지역 + 시가표준액 3억원 이상 주택. 단 1세대 1주택자가 배우자·직계존비속에게 증여하면 제외.
   수증자의 주택 수는 요건이 아니며, 비조정지역 무상취득에는 8% 구간이 없다. */
const LINEAL_OR_SPOUSE: Relation[] = ['배우자', '성인자녀', '미성년자녀', '부모', '조부모', '손자녀']

export function estimatePropertyGift(
  propertyValue: number,
  shareRatio: number,
  isAdjustedZone: boolean,
  donorMultiHome: boolean,        // 증여자 1세대 2주택 이상
  stdValueOver3eok: boolean,      // 시가표준액(공시가격) 3억원 이상
  recipient: Relation,
  prevGift: number,
): PropertyEstimate {
  const giftValue = propertyValue * (shareRatio / 100)
  // 1세대 1주택자가 배우자·직계존비속에게 증여하면 중과 제외
  const familyExempt = !donorMultiHome && LINEAL_OR_SPOUSE.includes(recipient)
  const acquisitionTaxRate = giftHouseAcquisitionRate({ adjusted: isAdjustedZone, stdValueOver3eok, familyExempt })

  const acquisitionTax = giftValue * acquisitionTaxRate
  const giftRes = calcGiftTax(giftValue, recipient, prevGift)
  const giftTax = giftRes.finalTax

  const warnings: string[] = [
    '본 도구는 증여세·취득세(본세)만 단순 추정합니다',
    `실제 평가는 시가·공시가격·감정가 중 시가가 우선되며, 취득세 과세표준도 ${GIFT_ACQ_TEXT.marketValueYear}년부터 시가인정액(매매사례가액 등) 기준`,
    `지방교육세·농어촌특별세가 별도로 붙음 (${GIFT_ACQ_TEXT.base}면 합계 약 ${GIFT_ACQ_TEXT.total}, 전용 ${GIFT_ACQ_TEXT.area} 이하 약 ${GIFT_ACQ_TEXT.total85} / ${GIFT_ACQ_TEXT.heavy} 중과면 약 ${GIFT_ACQ_TEXT.heavyTotal})`,
    '자금출처 소명·재산세·양도세 별도 발생',
    '부담부증여 시 양도세까지 얽혀 매우 복잡',
    '부동산 증여 1건 자문료 50~100만 — 잘못 신고 시 가산세 더 큼',
  ]
  if (isAdjustedZone) warnings.push(`조정대상지역 시가표준액 ${GIFT_ACQ_TEXT.heavyMinStd} 이상 주택은 ${GIFT_ACQ_TEXT.heavy} 중과 (1세대 1주택자가 배우자·직계존비속에게 증여하면 제외)`)

  return {
    giftValue: Math.round(giftValue),
    acquisitionTaxRate,
    acquisitionTax: Math.round(acquisitionTax),
    giftTax: Math.round(giftTax),
    totalEstimated: Math.round(giftValue * 0 + acquisitionTax + giftTax), // 평가액 자체는 부담 X
    warnings,
  }
}

/* ─── 부담부증여 단순 분리 ─── */
export interface BurdenedGiftEstimate {
  propertyValue: number
  debtAssumed: number
  giftPortion: number          // 증여 부분 (수증자 증여세 대상)
  transferPortion: number      // 양도 부분 (증여자 양도세 대상)
  giftTaxOnly: number          // 증여세 (단순)
  warnings: string[]
}

export function estimateBurdenedGift(
  propertyValue: number,
  debtAssumed: number,
  recipient: Relation,
  prevGift: number,
): BurdenedGiftEstimate {
  const giftPortion = Math.max(0, propertyValue - debtAssumed)
  const transferPortion = debtAssumed
  const giftRes = calcGiftTax(giftPortion, recipient, prevGift)

  const warnings: string[] = [
    '부담부증여는 가장 복잡한 세무 영역 중 하나',
    '본 도구는 증여 부분의 증여세만 단순 추정 — 양도세 미반영',
    '양도세 = 증여자가 채무 인수액에 대해 별도 부담 (보유·거주 요건·1세대 1주택 비과세 등 변수 다수)',
    '채무 인수 능력 검증·자금출처 소명 별도',
    '한 건 자문료 100만+ 영역 — 반드시 세무사·변호사 상담 권장',
  ]

  return {
    propertyValue,
    debtAssumed,
    giftPortion: Math.round(giftPortion),
    transferPortion: Math.round(transferPortion),
    giftTaxOnly: giftRes.finalTax,
    warnings,
  }
}

/* ─── 분할 증여 시나리오 (확장) ─── */
export interface SplitScenario {
  label: string
  description: string
  totalTax: number
  perPerson: number
  rounds: number
}

export function calcSplitScenarios(
  total: number, childCount: number, rounds: 1 | 2 | 3,
): SplitScenario[] {
  const scenarios: SplitScenario[] = []

  // 1) 1명 1회 (기준)
  const t1 = calcGiftTax(total, '성인자녀', 0).finalTax
  scenarios.push({
    label: '자녀 1명 일괄',
    description: '한 자녀에게 한 번에 증여',
    totalTax: t1, perPerson: t1, rounds: 1,
  })

  // 2) N명 1회
  if (childCount >= 2) {
    const each = Math.floor(total / childCount)
    const t = calcGiftTax(each, '성인자녀', 0).finalTax * childCount
    scenarios.push({
      label: `자녀 ${childCount}명 분산 (1회)`,
      description: '같은 시점에 여러 자녀 분산',
      totalTax: t, perPerson: t / childCount, rounds: 1,
    })
  }

  // 3) N명 × R회 (10년 주기)
  if (rounds >= 2) {
    const each = Math.floor(total / (childCount * rounds))
    const taxPerRound = calcGiftTax(each, '성인자녀', 0).finalTax * childCount
    const totalTax = taxPerRound * rounds
    scenarios.push({
      label: `자녀 ${childCount}명 × ${rounds}회 (${GIFT_DEDUCTION_PERIOD_YEARS}년 주기)`,
      description: `${GIFT_DEDUCTION_PERIOD_YEARS}년마다 새로운 공제 한도 활용`,
      totalTax, perPerson: childCount > 0 ? totalTax / childCount : 0, rounds,
    })
  }

  // (삭제) '부부 → 자녀 각자 증여' — 증여자가 직계존속이면 그 배우자 증여분도 합산하고(상증법 §47②),
  // 직계존속 증여재산공제는 수증자 기준 10년 합산 5천만이라(§53) 부·모가 나눠 줘도 세액이 줄지 않는다.
  // 기존 시나리오는 공제를 두 번 적용해 세금을 절반 이하(기본값 0원)로 표시했다.

  return scenarios
}

/* ─── 포맷 ─── */
export function formatKRW(n: number): string {
  if (!isFinite(n)) return '-'
  return Math.round(n).toLocaleString('ko-KR') + '원'
}

export function formatShortKRW(n: number): string {
  if (!isFinite(n) || n === 0) return '0원'
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 100_000_000) {
    const eok = Math.floor(abs / 100_000_000)
    const man = Math.floor((abs % 100_000_000) / 10_000)
    if (man === 0) return `${sign}${eok}억원`
    return `${sign}${eok}억 ${man.toLocaleString('ko-KR')}만원`
  }
  if (abs >= 10_000) {
    const man = Math.floor(abs / 10_000)
    return `${sign}${man.toLocaleString('ko-KR')}만원`
  }
  return `${sign}${abs.toLocaleString('ko-KR')}원`
}

export function parseAmount(input: string): number {
  if (!input) return 0
  const cleaned = input.replace(/[^0-9]/g, '')
  if (!cleaned) return 0
  return parseInt(cleaned, 10)
}

export function commaInput(n: number): string {
  if (!n) return ''
  return n.toLocaleString('ko-KR')
}
