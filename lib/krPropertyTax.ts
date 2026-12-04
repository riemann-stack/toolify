/* 주택 보유세(재산세 + 종합부동산세) 계산 — 2026 기준 단일소스.
   출처: 위택스·행안부 지방세법(재산세), 국세청·종합부동산세법(종부세).
   ※ 계산(calcPropertyTax·calcCompTax)은 2026년 납세의무분(과세기준일 2026.6.1) 현행 법정 체계(1주택 12억/일반 9억) 기준이며
     확정 고지액은 위택스/홈택스 확인(면책). 세부담상한·과세표준상한·공동명의는 미반영.
     2027년 납세의무분부터 바뀌는 종부세(2026.12.2 국회 통과)는 맨 아래 COMP_REFORM·COMP_RATE_SCHEDULE — 안내 문구용.
   다주택은 주택별 공시가격(publicPrices)을 받아 재산세는 물건별 과세 후 합산, 종부세는 합산 과세한다.
   단위: 원. 누진은 마진 브래킷(base + 초과×rate) 방식. */

export type HouseCount = 1 | 2 | 3 // 3 = 3주택 이상

export interface RateBand {
  upTo: number   // 과세표준 상한(이하)
  rate: number   // 한계세율
  base: number   // 하한까지 누적 세액
}

function marginalTax(taxBase: number, bands: RateBand[]): number {
  if (taxBase <= 0) return 0
  let lower = 0
  for (const b of bands) {
    if (taxBase <= b.upTo) return Math.round(b.base + (taxBase - lower) * b.rate)
    lower = b.upTo
  }
  const last = bands[bands.length - 1]
  return Math.round(last.base + (taxBase - lower) * last.rate)
}

/* ── 재산세(주택분) ── */

/** 1세대1주택 재산세 공정시장가액비율 특례(2026 한시, 지방세법 시행령 제109조): 공시가격 상한(이하)별 비율 — 3억↓ 43% / 3~6억 44% / 6억↑ 45% */
export const PROP_FMV_ONEHOUSE_STEPS: readonly { upTo: number; ratio: number }[] = [
  { upTo: 300_000_000, ratio: 0.43 },
  { upTo: 600_000_000, ratio: 0.44 },
  { upTo: Infinity, ratio: 0.45 },
]
/** 그 외(다주택·법인 등) 재산세 공정시장가액비율 */
export const PROP_FMV_GENERAL = 0.6

export function propertyFmvRatio(publicPrice: number, oneHouse: boolean): number {
  if (!oneHouse) return PROP_FMV_GENERAL
  return (PROP_FMV_ONEHOUSE_STEPS.find(s => publicPrice <= s.upTo) ?? PROP_FMV_ONEHOUSE_STEPS[PROP_FMV_ONEHOUSE_STEPS.length - 1]).ratio
}

// 재산세 표준세율 (과표 6천만/1.5억/3억 경계)
const PROP_STD_BANDS: RateBand[] = [
  { upTo: 60_000_000, rate: 0.001, base: 0 },
  { upTo: 150_000_000, rate: 0.0015, base: 60_000 },
  { upTo: 300_000_000, rate: 0.0025, base: 195_000 },
  { upTo: Infinity, rate: 0.004, base: 570_000 },
]
// 재산세 1세대1주택 특례세율 (공시 9억 이하 1주택만)
const PROP_SPECIAL_BANDS: RateBand[] = [
  { upTo: 60_000_000, rate: 0.0005, base: 0 },
  { upTo: 150_000_000, rate: 0.001, base: 30_000 },
  { upTo: 300_000_000, rate: 0.002, base: 120_000 },
  { upTo: Infinity, rate: 0.0035, base: 420_000 },
]

export const PROP_SPECIAL_RATE_CAP = 900_000_000 // 재산세 특례세율은 1주택 공시 9억 이하만
export const PROP_STD_TOP_RATE = 0.004 // 재산세 표준세율(과표 3억 초과 구간) — 종부세 중복분 공제 산식의 '재산세 표준세율'
export const URBAN_AREA_RATE = 0.0014 // 도시지역분 = 과표 × 0.14%
export const LOCAL_EDU_RATE = 0.2 // 지방교육세 = 재산세 본세 × 20%

export interface PropertyTaxResult {
  fmvRatio: number
  taxBase: number       // 재산세 과세표준 = 공시 × FMV
  specialRate: boolean  // 1주택 특례세율 적용 여부
  baseTax: number       // 재산세 본세
  urbanTax: number      // 도시지역분
  eduTax: number        // 지방교육세
  total: number         // 재산세 합계
}

export function calcPropertyTax(
  publicPrice: number,
  oneHouse: boolean,
  urbanArea: boolean,
): PropertyTaxResult {
  const P = Math.max(0, publicPrice)
  const fmvRatio = propertyFmvRatio(P, oneHouse)
  const taxBase = Math.round(P * fmvRatio)
  const specialRate = oneHouse && P <= PROP_SPECIAL_RATE_CAP
  const baseTax = marginalTax(taxBase, specialRate ? PROP_SPECIAL_BANDS : PROP_STD_BANDS)
  const urbanTax = urbanArea ? Math.round(taxBase * URBAN_AREA_RATE) : 0
  const eduTax = Math.round(baseTax * LOCAL_EDU_RATE)
  return { fmvRatio, taxBase, specialRate, baseTax, urbanTax, eduTax, total: baseTax + urbanTax + eduTax }
}

/* ── 종합부동산세(주택분) ── */

export const COMP_DEDUCT_ONEHOUSE = 1_200_000_000 // 1세대1주택 기본공제 12억
export const COMP_DEDUCT_GENERAL = 900_000_000 // 일반 기본공제 9억
export const COMP_FMV_RATIO = 0.6 // 종부세 공정시장가액비율 60%
export const COMP_RURAL_RATE = 0.2 // 농어촌특별세 = 결정세액 × 20%

// 종부세 일반세율(2주택 이하, 종합부동산세법 제9조①)
export const COMP_GENERAL_BANDS: RateBand[] = [
  { upTo: 300_000_000, rate: 0.005, base: 0 },
  { upTo: 600_000_000, rate: 0.007, base: 1_500_000 },
  { upTo: 1_200_000_000, rate: 0.01, base: 3_600_000 },
  { upTo: 2_500_000_000, rate: 0.013, base: 9_600_000 },
  { upTo: 5_000_000_000, rate: 0.015, base: 26_500_000 },
  { upTo: 9_400_000_000, rate: 0.02, base: 64_000_000 },
  { upTo: Infinity, rate: 0.027, base: 152_000_000 },
]
// 종부세 중과세율(3주택 이상) — 12억까지 일반과 동일, 초과분 중과
export const COMP_HEAVY_BANDS: RateBand[] = [
  { upTo: 300_000_000, rate: 0.005, base: 0 },
  { upTo: 600_000_000, rate: 0.007, base: 1_500_000 },
  { upTo: 1_200_000_000, rate: 0.01, base: 3_600_000 },
  { upTo: 2_500_000_000, rate: 0.02, base: 9_600_000 },
  { upTo: 5_000_000_000, rate: 0.03, base: 35_600_000 },
  { upTo: 9_400_000_000, rate: 0.04, base: 110_600_000 },
  { upTo: Infinity, rate: 0.05, base: 286_600_000 },
]

/** 종부세 1세대1주택 고령자 세액공제(종합부동산세법 제9조): 만 나이 from 이상 → 공제율 (오름차순) */
export const COMP_ELDER_STEPS: readonly { from: number; rate: number }[] = [
  { from: 60, rate: 0.2 },
  { from: 65, rate: 0.3 },
  { from: 70, rate: 0.4 },
]
/** 종부세 1세대1주택 장기보유 세액공제(종합부동산세법 제9조): 보유 from년 이상 → 공제율 (오름차순) */
export const COMP_LONGHOLD_STEPS: readonly { from: number; rate: number }[] = [
  { from: 5, rate: 0.2 },
  { from: 10, rate: 0.4 },
  { from: 15, rate: 0.5 },
]
/** 고령자 + 장기보유 세액공제 합산 한도 */
export const COMP_CREDIT_CAP = 0.8

function stepRate(v: number, steps: readonly { from: number; rate: number }[]): number {
  let rate = 0
  for (const s of steps) if (v >= s.from) rate = s.rate
  return rate
}

/** 종부세 고령자 세액공제율 (만나이) */
export function compElderRate(age: number): number {
  return stepRate(age, COMP_ELDER_STEPS)
}

/** 종부세 장기보유 세액공제율 (보유년) */
export function compLongHoldRate(holdYears: number): number {
  return stepRate(holdYears, COMP_LONGHOLD_STEPS)
}

export interface CompTaxResult {
  taxable: boolean       // 과세대상 여부
  deduction: number      // 기본공제 (12억/9억)
  taxBase: number        // 종부세 과세표준
  computedTax: number    // 산출세액
  propOverlap: number    // 재산세 중복분 공제 (종부세법 시행령 §4의3 비율식)
  creditRate: number     // 1주택 세액공제율(고령+장기, 상한 80%)
  decidedTax: number     // 결정세액
  ruralTax: number       // 농어촌특별세
  total: number          // 종부세 합계
}

/** 종부세.
 *  propStandardBaseTax = 주택분 재산세를 표준세율로 계산한 재산세 상당액(주택별 합계) — 중복분 공제 분모
 *  propFmvRatio        = 재산세 공정시장가액비율(1세대1주택 특례 43~45%, 그 외 60%) — 중복분 공제 분자
 *  propLeviedBaseTax   = 주택분 재산세로 부과된 세액(본세, 주택별 합계). 생략 시 표준세율 상당액과 같다고 본다. */
export function calcCompTax(
  publicPrice: number,
  houses: HouseCount,
  oneHouse: boolean,
  holdYears: number,
  age: number,
  propStandardBaseTax: number,
  propFmvRatio: number = PROP_FMV_GENERAL,
  propLeviedBaseTax: number = propStandardBaseTax,
): CompTaxResult {
  const P = Math.max(0, publicPrice)
  const deduction = oneHouse ? COMP_DEDUCT_ONEHOUSE : COMP_DEDUCT_GENERAL
  const taxBase = Math.max(0, Math.round((P - deduction) * COMP_FMV_RATIO))
  const taxable = P > deduction && taxBase > 0
  if (!taxable) {
    return { taxable: false, deduction, taxBase: 0, computedTax: 0, propOverlap: 0, creditRate: 0, decidedTax: 0, ruralTax: 0, total: 0 }
  }
  const bands = houses >= 3 ? COMP_HEAVY_BANDS : COMP_GENERAL_BANDS
  const computedTax = marginalTax(taxBase, bands)

  // 재산세 중복분 공제 (종부세법 시행령 §4의3①):
  //   공제액 = 부과된 재산세 × (종부세 과표 × 재산세 공정시장가액비율 × 재산세 표준세율) ÷ 표준세율로 계산한 재산세 상당액
  //   종부세 과표에는 이미 종부세 공정시장가액비율(60%)이 곱해져 있다.
  const overlapNumer = taxBase * Math.max(0, propFmvRatio) * PROP_STD_TOP_RATE
  const overlapRatio = propStandardBaseTax > 0 ? Math.min(1, overlapNumer / propStandardBaseTax) : 0
  const propOverlap = Math.min(computedTax, Math.round(Math.max(0, propLeviedBaseTax) * overlapRatio))

  // 1세대1주택 세액공제(고령자+장기보유, 상한 80%)
  const creditRate = oneHouse ? Math.min(COMP_CREDIT_CAP, compElderRate(age) + compLongHoldRate(holdYears)) : 0
  const decidedTax = Math.max(0, Math.round((computedTax - propOverlap) * (1 - creditRate)))
  const ruralTax = Math.round(decidedTax * COMP_RURAL_RATE)
  return { taxable: true, deduction, taxBase, computedTax, propOverlap, creditRate, decidedTax, ruralTax, total: decidedTax + ruralTax }
}

/* ── 안내용 법정 수치(계산 미반영) — 페이지·계산기 문구가 읽는다 ── */

/** 재산세 세부담 상한(지방세법 제122조): 직전 연도 세액 대비 — 공시 3억 이하 105% · 3~6억 110% · 6억 초과 130%.
 *  주택은 과세표준 상한제와 함께 적용된다(과세표준 상한제가 세부담 상한을 대신하는 시점은 법령 원문 확인). 전년 세액이 필요해 계산기에는 반영하지 않는다. */
export const PROP_BURDEN_CAP_STEPS: readonly { upTo: number; cap: number }[] = [
  { upTo: 300_000_000, cap: 1.05 },
  { upTo: 600_000_000, cap: 1.1 },
  { upTo: Infinity, cap: 1.3 },
]
/** 재산세(주택분) 연세액이 이 금액 이하면 조례에 따라 7월에 한 번에 부과(지방세법 제115조① 단서) */
export const PROP_LUMP_SUM_MAX = 200_000
/** 분납 — 납부세액이 이 금액을 넘으면 나눠 낼 수 있다(재산세 지방세법 제118조, 종부세 종합부동산세법 제20조) */
export const HOLDING_TAX_INSTALLMENT_OVER = 2_500_000

/* ── 총 보유세 ── */

export interface HoldingTaxInput {
  /** 공시가격 (다주택이면 합계). publicPrices가 있으면 그 합계로 대체된다 */
  publicPrice: number
  /** 다주택 주택별 공시가격 — 재산세는 물건별 과세라 주택마다 계산해 합산 (0 이하 항목은 무시) */
  publicPrices?: number[]
  houses: HouseCount
  oneHouse: boolean
  urbanArea: boolean
  holdYears: number
  age: number
}

export interface HoldingTaxResult {
  property: PropertyTaxResult   // 다주택이면 주택별 재산세의 합계
  /** 주택별 재산세 (publicPrices 입력 시) */
  perHouse: PropertyTaxResult[]
  comp: CompTaxResult
  total: number          // 총 보유세 = 재산세 + 종부세
  effectiveRate: number  // 공시가격 대비 실효세율
  monthly: number        // 월 환산(참고)
}

export function calcHoldingTax(input: HoldingTaxInput): HoldingTaxResult {
  // 1세대1주택 혜택(재산세 특례·종부세 12억 공제·세액공제)은 보유주택 1채일 때만 유효.
  // 모순 입력(oneHouse=true & houses>=2) 방어를 위해 단일 진입점에서 정규화.
  const oneHouse = input.oneHouse && input.houses === 1
  const list = (input.publicPrices ?? []).filter(v => Number.isFinite(v) && v > 0)
  const prices = list.length > 0 ? list : [Math.max(0, input.publicPrice)]
  const publicPrice = prices.reduce((a, b) => a + b, 0)

  // 재산세: 물건별 과세 → 주택마다 계산해 합산
  const perHouse = prices.map(p => calcPropertyTax(p, oneHouse, input.urbanArea))
  const property: PropertyTaxResult = perHouse.length === 1 ? perHouse[0] : {
    fmvRatio: perHouse[0].fmvRatio,
    taxBase: perHouse.reduce((a, r) => a + r.taxBase, 0),
    specialRate: false,
    baseTax: perHouse.reduce((a, r) => a + r.baseTax, 0),
    urbanTax: perHouse.reduce((a, r) => a + r.urbanTax, 0),
    eduTax: perHouse.reduce((a, r) => a + r.eduTax, 0),
    total: perHouse.reduce((a, r) => a + r.total, 0),
  }
  // 중복분 공제 분모: 주택별로 표준세율을 적용한 재산세 상당액의 합 (특례세율과 무관)
  const stdBase = perHouse.reduce((a, r) => a + marginalTax(r.taxBase, PROP_STD_BANDS), 0)
  // 분자용 재산세 공정시장가액비율: 주택별 비율의 공시가격 가중평균
  // ※ 1세대1주택 특례비율(43~45%)을 분자에 쓰는 해석 — 종부세법 시행령 §4의3이 참조하는
  //   '지방세법 시행령 §109 공정시장가액비율'이 특례비율인지 일반 60%인지 원문 재확인 필요.
  //   60%라면 1주택 20억 종부세 2,275,200 → 1,929,600원(-15.2%). (2026-09 개편 시 미확인 항목)
  const fmvWeighted = publicPrice > 0
    ? perHouse.reduce((a, r, i) => a + r.fmvRatio * prices[i], 0) / publicPrice
    : property.fmvRatio
  const comp = calcCompTax(publicPrice, input.houses, oneHouse, input.holdYears, input.age, stdBase, fmvWeighted, property.baseTax)
  const total = property.total + comp.total
  const effectiveRate = publicPrice > 0 ? total / publicPrice : 0
  return { property, perHouse: list.length > 0 ? perHouse : [], comp, total, effectiveRate, monthly: Math.round(total / 12) }
}

/* ── 2026년 세법 개정 — 2027년 납세의무 성립분(과세기준일 2027.6.1, 12월 고지)부터 바뀌는 주택분 종부세 ──
   근거: 재정경제부 「2026년 세제개편안」 상세본 60~67·91쪽(2026.8.3 발표) → 「2026년 세제개편안 정부안 확정」(2026.9.1 국무회의:
   비거주 1주택 기본공제 9억 → 12억 현행 유지, 세부담 상한 200% → 150% 현행 유지, 부부 공동명의 비거주 각 6억으로 수정)
   → 국회 재정경제기획위원회 2026.11.30 수정 의결(부부 공동명의 1주택 특례를 신청하면 과세관청이 두 방식 중 낮은 세액으로 고지,
   부득이한 사유로 옮긴 비거주기간 인정 최장 3년 → 4년) → 2026.12.2 국회 본회의 의결.
   위 calcCompTax는 2026년 납세의무분을 계산하고, 아래 값은 안내 문구가 쓴다(2027년 공시가격·시행령이 나오면 계산에 옮긴다). */
export const COMP_REFORM = {
  /** 2027.1.1 이후 납세의무가 성립하는 분부터 */
  from: '2027-01-01',
  /** 과세 대상(§7①) — 1세대1주택은 공시가격 합계 14억 초과(거주 여부와 관계없이), 그 밖은 9억 초과 */
  oneHouseThreshold: 1_400_000_000,
  otherThreshold: 900_000_000,
  /** 기본공제(§8①) — 1세대1주택: 거주 14억·비거주 12억 */
  deductOneHouseLive: 1_400_000_000,
  deductOneHouseNoLive: 1_200_000_000,
  /** 그 밖(다주택 등): 4억 + 5억 × 거주주택 공시가격 ÷ 주택 공시가격 합계 */
  deductOtherBase: 400_000_000,
  deductOtherLiveShare: 500_000_000,
  /** 부부 공동명의 1주택(1주택 특례를 신청하지 않은 경우) 각자 기본공제 — 거주 9억·비거주 6억 */
  deductJointLive: 900_000_000,
  deductJointNoLive: 600_000_000,
  /** 공정시장가액비율 법정 범위 하한 60% → 70%(§8①·§13). 구체 비율은 시행령 — 정부 계획: 3주택 이상·조정대상지역 주택 보유자
   *  (1세대1주택 제외) 2027년 70% → 2028년 80%, 그 밖 70% */
  fmvFloor: 0.7,
  fmvPlanMultiLater: 0.8,
  /** 1세대1주택 세액공제(§9⑤·⑧·⑨) — 보유공제(보유기간)를 거주공제(거주기간)로 바꾼다. 거주공제율은 COMP_LONGHOLD_STEPS와 같은
   *  5·10·15년 20·40·50%. 2027년은 보유공제(거주공제율의 holdShare2027)와 거주공제 중 높은 쪽, 2028년부터 거주공제만.
   *  고령자 공제·합산 한도 80%는 그대로, 공제 금액 한도 신설 */
  holdShare2027: 0.5,
  creditAmountCaps: [{ year: 2027, cap: 8_000_000 }, { year: 2028, cap: 6_000_000 }],
  /** 거주공제의 거주기간 — 취학·근무상 형편 등 부득이한 사유로 다른 시·군으로 옮긴 기간을 최장 4년까지 거주로 친다(§9⑩) */
  unavoidableMoveMaxYears: 4,
  /** 세부담 상한(§10·§15) — 직전 연도 총 보유세상당액(재산세 + 종부세)의 150%. 현행 유지
   *  (8월 정부안 200%를 2026.9.1 정부안 확정에서 철회) */
  burdenCap: 1.5,
} as const

/** 주택분 종부세 세율(§9①·②) — 연도별 [2주택 이하, 3주택 이상] 한계세율. 구간 상한은 COMP_GENERAL_BANDS와 같다(3·6·12·25·50·94억).
 *  2027년: 과세표준 6억 초과 구간 인상(3주택 이상은 6~12억만 1.0 → 1.3%), 2028년부터 주택 수 구분 없는 한 표 */
export const COMP_RATE_SCHEDULE: readonly { year: number; general: readonly number[]; heavy: readonly number[] }[] = [
  { year: 2026, general: COMP_GENERAL_BANDS.map(b => b.rate), heavy: COMP_HEAVY_BANDS.map(b => b.rate) },
  { year: 2027, general: [0.005, 0.007, 0.013, 0.015, 0.02, 0.027, 0.035], heavy: [0.005, 0.007, 0.013, 0.02, 0.03, 0.04, 0.05] },
  { year: 2028, general: [0.005, 0.007, 0.013, 0.02, 0.03, 0.04, 0.05], heavy: [0.005, 0.007, 0.013, 0.02, 0.03, 0.04, 0.05] },
]

/** 납세의무 연도의 주택분 종부세 세율표 — 그해 이전에 시작한 가장 늦은 행(2026년 전은 2026년 행) */
export function compRatesFor(year: number): (typeof COMP_RATE_SCHEDULE)[number] {
  let pick = COMP_RATE_SCHEDULE[0]
  for (const r of COMP_RATE_SCHEDULE) if (r.year <= year) pick = r
  return pick
}

/** 과세표준 × 세율표(compRatesFor의 general·heavy) → 산출세액(원 단위 반올림). 구간 상한은 COMP_GENERAL_BANDS.
 *  2026년 표를 넣으면 calcCompTax의 computedTax와 같다 — 2027년분 안내 예시가 쓴다 */
export function compTaxWithRates(taxBase: number, rates: readonly number[]): number {
  if (!(taxBase > 0)) return 0
  let tax = 0
  let lower = 0
  COMP_GENERAL_BANDS.forEach((b, i) => {
    if (taxBase > lower) tax += (Math.min(taxBase, b.upTo) - lower) * rates[i]
    lower = b.upTo
  })
  return Math.round(tax)
}

// ── B 부동산 점검(2026-12-04) ──
/** 법인 주택분 종부세 단일세율 — 종합부동산세법 §9②3호(공익법인·공공주택사업자 등 1·2호 외의 법인): 2주택 이하 1천분의 27,
 *  3주택 이상 1천분의 50. 이 법인은 기본공제 0원(§8①2호). 법률 제21224호 2026.1.1 시행본 확인(2026-12-04). 경매 계산기 안내 문구용 */
export const COMP_CORP_RATES = { upToTwo: 0.027, threePlus: 0.05 } as const
