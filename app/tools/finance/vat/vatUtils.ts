/* ──────────────────────────────────────────────────────
   finance/vat/vatUtils.ts
   부가세 — 빠른계산·견적서·실입금 역산·세금계산서·일반 vs 간이
   ※ 본 도구는 일반 정보 제공이며 세무 자문·신고 도구가 아닙니다.
   정확한 신고는 홈택스 또는 세무사 권장.
   법정 수치(부가세율·간이과세 기준·부가가치율·매입 공제율)는 lib/krVat.ts 단일 소스 — 여기서 표·문구 조각을 만든다.
   ────────────────────────────────────────────────────── */

import { HUMAN_SERVICE_WITHHOLDING_CHANGE, LOCAL_INCOME_TAX_RATIO, humanServiceWithholdingRateAt } from '@/lib/krIncomeTax'
import {
  VAT_RATE, SIMPLIFIED_TAX_LIMIT, SIMPLIFIED_RENTAL_LIMIT, SIMPLIFIED_INVOICE_LIMIT, SIMPLIFIED_EXEMPT_LIMIT,
  SIMPLIFIED_INPUT_CREDIT, SIMPLIFIED_VALUE_ADDED_RATES as VA,
} from '@/lib/krVat'

export { VAT_RATE }

/* ─── 간이과세 부가가치율 (2026년 한국) ─── */
export interface SimplifiedRate {
  id: string
  name: string
  rate: number       // 부가가치율
  effective: number  // 실효세율 (= rate × 부가세율)
  desc?: string
  threshold?: number // 간이과세 적용 기준(연 공급대가, 이 금액 미만) — 생략 시 SIMPLIFIED_THRESHOLD
}

/** 실효세율 = 부가가치율 × 부가세율 (0.15 × 0.1 = 0.015000000000000001 같은 끝수는 정리) */
const effectiveOf = (rate: number) => Math.round(rate * VAT_RATE * 1e6) / 1e6

// 2021.7.1~ 현행 업종별 부가가치율 (부가가치세법 시행령 §111② — lib/krVat SIMPLIFIED_VALUE_ADDED_RATES)
export const SIMPLIFIED_VAT_RATES: SimplifiedRate[] = [
  { id: 'retail',    name: '소매·음식점·재생용재료',        rate: VA.retail,        effective: effectiveOf(VA.retail) },
  { id: 'manuf',     name: '제조·농업·임업·어업',           rate: VA.manufacturing, effective: effectiveOf(VA.manufacturing) },
  { id: 'lodging',   name: '숙박업',                       rate: VA.lodging,       effective: effectiveOf(VA.lodging) },
  { id: 'construct', name: '건설·운수·정보통신·기타서비스', rate: VA.construction,  effective: effectiveOf(VA.construction) },
  { id: 'service',   name: '금융보험·전문서비스',            rate: VA.finance,       effective: effectiveOf(VA.finance) },
  // 부동산임대업은 간이과세 기준이 4,800만원 미만으로 따로 정해져 있음 (부가가치세법 §61①3호 — 과세유흥장소도 동일)
  { id: 'rental',    name: '부동산임대',                   rate: VA.finance,       effective: effectiveOf(VA.finance), threshold: SIMPLIFIED_RENTAL_LIMIT },
]

export const SIMPLIFIED_THRESHOLD = SIMPLIFIED_TAX_LIMIT.amount             // 간이과세 기준 (연 공급대가 1억 400만 미만)
export const SIMPLIFIED_INVOICE_THRESHOLD = SIMPLIFIED_INVOICE_LIMIT.amount // 간이 세금계산서 발급 의무 (4,800만)
/** 간이과세자 납부의무 면제 — 해당 과세기간 공급대가 4,800만원 미만 (부가가치세법 §69①). 신고는 해야 함 */
export const SIMPLIFIED_EXEMPT_THRESHOLD = SIMPLIFIED_EXEMPT_LIMIT
/** 간이과세자 매입 공제율 — 매입 공급대가 × 0.5% (부가가치세법 §63③) */
export const SIMPLIFIED_INPUT_CREDIT_RATE = SIMPLIFIED_INPUT_CREDIT.rate

/* ─── 프리랜서 원천세 — 지급일 기준(소득세법 §129①3호, lib/krIncomeTax humanServiceWithholdingRateAt)
   2026년 지급분 소득세 3% + 지방소득세 0.3% = 3.3%, 2027.1.1 지급분부터 2% + 0.2% = 2.2% (2026년 세법 개정) ─── */
export interface FreelancerTax {
  income: number     // 소득세
  local: number      // 지방소득세 (소득세의 10%)
  total: number      // 합계
}
const tidy6 = (r: number) => Math.round(r * 1e6) / 1e6
/** 지급일('YYYY-MM-DD') → 프리랜서(인적용역 사업소득) 원천세율 */
export function freelancerTaxAt(payDate: string): FreelancerTax {
  const income = humanServiceWithholdingRateAt(payDate)
  const local = tidy6(income * LOCAL_INCOME_TAX_RATIO)
  return { income, local, total: tidy6(income + local) }
}
/** 원천세율이 바뀌는 지급일과 그 뒤 세율 — 바뀌기 전 날짜로 계산할 때 '언제부터 얼마'를 같이 알린다 */
export const FREELANCER_TAX_CHANGE = {
  from: HUMAN_SERVICE_WITHHOLDING_CHANGE.from,
  year: Number(HUMAN_SERVICE_WITHHOLDING_CHANGE.from.slice(0, 4)),
  after: freelancerTaxAt(HUMAN_SERVICE_WITHHOLDING_CHANGE.from),
}
/** 비율 → '3.3%' 꼴 */
export const taxPct = (r: number): string => `${+(r * 100).toFixed(2)}%`

/* ─── 페이지·계산기가 같이 쓰는 법정 숫자 문구 조각 — lib/krVat 값으로 만든다(손으로 치지 않기) ─── */
/** 금액 → '1억 400만'·'4,800만' 꼴 (원은 붙이지 않는다) */
export function manLabel(n: number): string {
  if (n >= 100_000_000) {
    const rest = n % 100_000_000
    return `${Math.floor(n / 100_000_000)}억${rest ? ` ${(rest / 10_000).toLocaleString('ko-KR')}만` : ''}`
  }
  return `${(n / 10_000).toLocaleString('ko-KR')}만`
}
/** 부가세율 '10%' */
export const VAT_PCT = taxPct(VAT_RATE)
/** 공급대가에서 세액을 뽑는 분수 '10/110' */
export const VAT_FRACTION = `${+(VAT_RATE * 100).toFixed(4)}/${+(100 + VAT_RATE * 100).toFixed(4)}`
/** 공급대가 ÷ 이 값 = 공급가액 (1.1) */
export const VAT_DIVISOR = 1 + VAT_RATE
/** 간이과세 기준 '1억 400만' · 부동산임대업 기준 '4,800만' · 세금계산서 발급 기준 '4,800만' · 납부 면제 기준 '4,800만' */
export const SIMPLIFIED_LIMIT_MAN = manLabel(SIMPLIFIED_TAX_LIMIT.amount)
export const RENTAL_LIMIT_MAN = manLabel(SIMPLIFIED_RENTAL_LIMIT)
export const INVOICE_LIMIT_MAN = manLabel(SIMPLIFIED_INVOICE_LIMIT.amount)
export const EXEMPT_LIMIT_MAN = manLabel(SIMPLIFIED_EXEMPT_LIMIT)
/** 간이과세자 매입 공제율 '0.5%' */
export const INPUT_CREDIT_PCT = taxPct(SIMPLIFIED_INPUT_CREDIT.rate)

/* ─── 한국 결제 플랫폼 수수료 ─── */
export interface PlatformFee {
  id: string
  name: string
  rate: number
  desc?: string
}

export const PAYMENT_FEES: PlatformFee[] = [
  { id: 'direct',      name: '직거래 (수수료 없음)', rate: 0 },
  { id: 'card-pg',     name: '카드 PG',              rate: 0.029, desc: '약 2.5~3.3%' },
  { id: 'naver-pay',   name: '네이버페이',           rate: 0.025, desc: '약 2.4~2.7%' },
  { id: 'kakao-pay',   name: '카카오페이',           rate: 0.025 },
  { id: 'baemin',      name: '배달의민족',           rate: 0.067, desc: '6.8% + 결제 수수료' },
  { id: 'yogiyo',      name: '요기요',               rate: 0.125 },
  { id: 'coupang',     name: '쿠팡 (수수료)',        rate: 0.108, desc: '품목별 8~13%' },
  { id: 'kmong',       name: '크몽',                 rate: 0.20,  desc: '15~22%' },
  { id: 'taling',      name: '탈잉',                 rate: 0.30,  desc: '15~30%' },
  { id: 'custom',      name: '직접 입력',            rate: 0 },
]

/* ─── 메인 부가세 계산 ─── */
export type VatMode = 'add' | 'remove' | 'calc'
export type RoundUnit = 'none' | '10' | '100' | '1000'

export interface VATInput {
  amount: number
  mode: VatMode
  rate: number       // 0.10 등
  rounding: RoundUnit
}

export interface VATResult {
  supplyAmount: number
  vat: number
  total: number
}

function roundDown(v: number, u: RoundUnit): number {
  if (u === 'none') return Math.round(v)
  const unit = parseInt(u, 10)
  // +1e-9: 99999.99999999999처럼 부동소수 오차로 한 단위 아래로 떨어지는 것 방지
  return Math.floor(v / unit + 1e-9) * unit
}

export function calcVAT(input: VATInput): VATResult {
  const { amount, mode, rate, rounding } = input
  if (amount <= 0) return { supplyAmount: 0, vat: 0, total: 0 }

  if (mode === 'remove') {
    if (rate <= 0) return { supplyAmount: Math.round(amount), vat: 0, total: Math.round(amount) }  // 면세 — 절사로 인한 가짜 부가세 방지
    if (rounding === 'none') {
      const supply = Math.round(amount / (1 + rate))
      return { supplyAmount: supply, vat: amount - supply, total: amount }
    }
    // 절사 대상은 '부가세' — 부가세 = 합계 × rate/(1+rate) 를 단위 절사, 공급가액 = 합계 − 부가세
    // (기존: 공급가액을 절사해 부가세가 나머지를 떠안아 단위가 맞지 않았고, 110,000/1.1의 부동소수 오차로 한 단위 틀어짐)
    const vat = roundDown(amount * rate / (1 + rate), rounding)
    return { supplyAmount: amount - vat, vat, total: amount }
  }
  // add / calc 동일
  const supply = Math.round(amount)
  const vat = roundDown(amount * rate, rounding)
  return { supplyAmount: supply, vat, total: supply + vat }
}

/* ─── 견적서 ─── */
export interface QuoteItem {
  name: string
  quantity: number
  unitPrice: number
  isTaxable: boolean
  discount: number
}

export interface QuoteLine extends QuoteItem {
  lineSupply: number
  lineVat: number
  lineTotal: number
}

export interface QuoteResult {
  totalSupply: number
  taxableSupply: number
  taxFreeSupply: number
  totalVat: number
  grandTotal: number
  items: QuoteLine[]
}

/** 견적서 탭 기본 품목 — 페이지 가이드의 견적 예시도 이 품목으로 계산한다 */
export const DEFAULT_QUOTE_ITEMS: readonly QuoteItem[] = [
  { name: '디자인 용역', quantity: 1, unitPrice: 1_000_000, isTaxable: true,  discount: 0 },
  { name: '인쇄 비용',   quantity: 1, unitPrice:   200_000, isTaxable: true,  discount: 0 },
  { name: '도서 (면세)',   quantity: 1, unitPrice:   20_000, isTaxable: false, discount: 0 },
]

export function calcQuote(items: QuoteItem[], rate = VAT_RATE): QuoteResult {
  const detailed: QuoteLine[] = items.map(item => {
    const beforeDiscount = item.quantity * item.unitPrice
    const lineSupply = Math.max(0, beforeDiscount - (item.discount || 0))
    const lineVat = item.isTaxable ? lineSupply * rate : 0
    return {
      ...item,
      lineSupply: Math.round(lineSupply),
      lineVat: Math.round(lineVat),
      lineTotal: Math.round(lineSupply + lineVat),
    }
  })
  const totalSupply = detailed.reduce((s, i) => s + i.lineSupply, 0)
  const taxableSupply = detailed.filter(i => i.isTaxable).reduce((s, i) => s + i.lineSupply, 0)
  const totalVat = detailed.reduce((s, i) => s + i.lineVat, 0)
  return {
    totalSupply,
    taxableSupply,
    taxFreeSupply: totalSupply - taxableSupply,
    totalVat,
    grandTotal: totalSupply + totalVat,
    items: detailed,
  }
}

/* 부가세 별도 vs 포함 비교 (계약 시) */
export interface ExclusiveInclusiveCompare {
  amount: number
  exclusive: { totalCharge: number; supply: number; vat: number; received: number }
  inclusive: { totalCharge: number; supply: number; vat: number; received: number }
  diff: number   // 별도 - 포함 = 추가 수입
}

export function compareExclusiveInclusive(amount: number, rate = VAT_RATE): ExclusiveInclusiveCompare {
  const excSupply = amount
  const excVat = Math.round(amount * rate)
  const incSupply = Math.round(amount / (1 + rate))
  const incVat = amount - incSupply
  return {
    amount,
    exclusive: { totalCharge: amount + excVat, supply: excSupply, vat: excVat, received: excSupply },
    inclusive: { totalCharge: amount, supply: incSupply, vat: incVat, received: incSupply },
    diff: excSupply - incSupply,
  }
}

/* ─── 실입금 역산 ★★★★★ ─── */
export interface NetCalcInput {
  targetNet: number               // 받고 싶은 실입금
  isVatExclusive: boolean         // 부가세 별도(true) / 포함(false)
  isFreelancer: boolean           // 프리랜서 원천세(지급일 기준 3.3% → 2027년 지급분부터 2.2%)
  platformFeeRate: number         // %
  payDate: string                 // 지급일 'YYYY-MM-DD' — 프리랜서 원천세율을 정한다
}

export interface NetCalcResult {
  supplyAmount: number
  vat: number
  totalCharge: number
  withholding: number
  platformFee: number
  finalReceived: number
  factor: number
  steps: { label: string; value: number; sign?: '+' | '-' | '=' }[]
}

export function reverseCalcGrossAmount(input: NetCalcInput): NetCalcResult | null {
  const vatRate = input.isVatExclusive ? VAT_RATE : 0
  const withholdingRate = input.isFreelancer ? freelancerTaxAt(input.payDate).total : 0
  const platformRate = input.platformFeeRate / 100

  // 실입금(본인 순수입, 부가세 제외) 목표 → 필요 공급가액 역산
  // 부가세 별도: 청구액에 부가세를 더하고(+), 본인은 그 부가세를 신고·납부(통과)하므로 순수입엔 영향 없음.
  // 공급가액 X → 청구액 = X(1+vatRate), 플랫폼수수료 = 청구액×p, 원천세 = X×w
  // 순수입 = X(1+vatRate)(1−p) − X·w − X·vatRate = X·[1 − (1+vatRate)p − w]
  const factor = 1 - (1 + vatRate) * platformRate - withholdingRate
  if (factor <= 0) return null

  const supplyAmount = Math.round(input.targetNet / factor)
  const vat = Math.round(supplyAmount * vatRate)
  const totalCharge = supplyAmount + vat
  const platformFee = Math.round(totalCharge * platformRate)
  const withholding = Math.round(supplyAmount * withholdingRate)
  const finalReceived = totalCharge - platformFee - withholding - vat  // 부가세는 통과(신고·납부)

  const steps: NetCalcResult['steps'] = [
    { label: '필요 공급가액', value: supplyAmount, sign: '=' },
  ]
  if (vat > 0) steps.push({ label: `부가세 (${VAT_PCT})`, value: vat, sign: '+' })
  steps.push({ label: '총 청구액', value: totalCharge, sign: '=' })
  if (platformFee > 0) steps.push({ label: `플랫폼 수수료 (${input.platformFeeRate}%)`, value: -platformFee, sign: '-' })
  if (withholding > 0) steps.push({ label: `원천세 (${taxPct(withholdingRate)})`, value: -withholding, sign: '-' })
  if (vat > 0) steps.push({ label: '부가세 신고·납부 (통과)', value: -vat, sign: '-' })
  steps.push({ label: '최종 실수입', value: finalReceived, sign: '=' })

  return { supplyAmount, vat, totalCharge, withholding, platformFee, finalReceived, factor, steps }
}

/* ─── 일반 vs 간이 비교 ─── */
export interface CompareGSInput {
  annualRevenue: number
  industryId: string
  purchaseAmount: number
  vatPurchase: number
}

export interface CompareGSResult {
  general: {
    vatOutput: number
    vatInput: number
    vatPayable: number
  }
  simplified: {
    available: boolean
    threshold: number     // 이 업종의 간이과세 기준 (연 공급대가, 미만)
    exempt: boolean       // 연 공급대가 4,800만 미만 → 납부의무 면제 (신고는 필요)
    effectiveRate: number
    vatPayable: number
    industry: SimplifiedRate
  }
  difference: number    // 양수 = 간이 유리
  recommendation: string
  tone: 'simplified' | 'general' | 'neutral' | 'unavailable'
}

export function compareGeneralVsSimplified(input: CompareGSInput): CompareGSResult {
  const industry = SIMPLIFIED_VAT_RATES.find(i => i.id === input.industryId) ?? SIMPLIFIED_VAT_RATES[0]

  // 입력 연 매출 = 공급대가(부가세 포함 매출). 간이과세 기준·면제 기준이 모두 공급대가 기준이라 하나로 통일
  // 일반과세: 매출세액 = 공급대가 × 10/110
  const vatOutput = input.annualRevenue * VAT_RATE / (1 + VAT_RATE)
  const generalPayable = Math.max(0, vatOutput - input.vatPurchase)

  // 간이과세
  // 매출세액 = 매출(공급대가) × 부가가치율 × 10%  (= 매출 × effective)
  // 매입세액 공제 = 세금계산서 수취 공급대가 × 0.5% (2021.7~ 현행 — 업종별 부가가치율 곱 방식 폐지)
  const simplifiedOutput = input.annualRevenue * industry.effective
  const purchaseGross = input.purchaseAmount + input.vatPurchase  // 공급대가(VAT 포함)
  const simplifiedInputCredit = purchaseGross * SIMPLIFIED_INPUT_CREDIT_RATE
  // 연 공급대가 4,800만 미만이면 납부의무 면제 (부가가치세법 §69①)
  const exempt = input.annualRevenue < SIMPLIFIED_EXEMPT_THRESHOLD
  const simplifiedPayable = exempt ? 0 : Math.max(0, simplifiedOutput - simplifiedInputCredit)

  const threshold = industry.threshold ?? SIMPLIFIED_THRESHOLD
  const available = input.annualRevenue < threshold
  const difference = available ? generalPayable - simplifiedPayable : 0
  const thresholdLabel = manLabel(threshold)

  let recommendation = ''
  let tone: CompareGSResult['tone']
  if (!available) {
    tone = 'unavailable'
    recommendation = `연 매출 ${thresholdLabel} 이상 — ${industry.threshold ? `${industry.name}업은 ` : ''}간이과세 자격 없음. 일반과세만 가능합니다.`
  } else if (difference > 100_000) {
    tone = 'simplified'
    recommendation = exempt
      ? `간이과세가 약 ${Math.round(difference / 10_000).toLocaleString()}만원 유리합니다 (연 매출 ${EXEMPT_LIMIT_MAN} 미만 — 납부 면제).`
      : `간이과세가 약 ${Math.round(difference / 10_000).toLocaleString()}만원 유리합니다.`
  } else if (difference < -100_000) {
    tone = 'general'
    recommendation = `일반과세가 약 ${Math.round(Math.abs(difference) / 10_000).toLocaleString()}만원 유리합니다 (매입이 많은 업종).`
  } else {
    tone = 'neutral'
    recommendation = '두 과세 유형 차이가 적습니다. 세금계산서 발급 의무·신고 횟수 등 다른 요소를 고려하세요.'
  }

  return {
    general: {
      vatOutput: Math.round(vatOutput),
      vatInput: Math.round(input.vatPurchase),
      vatPayable: Math.round(generalPayable),
    },
    simplified: {
      available,
      threshold,
      exempt,
      effectiveRate: industry.effective,
      vatPayable: Math.round(simplifiedPayable),
      industry,
    },
    difference: Math.round(difference),
    recommendation,
    tone,
  }
}

/* ─── 프리랜서 vs 사업자 (실입금 탭 시나리오 표용) ─── */
export interface FreelancerVsBusinessRow {
  type: string
  totalCharge: number
  description: string
}

export function buildScenarioTable(targetNet: number, payDate: string): FreelancerVsBusinessRow[] {
  const cases: { type: string; isVatExclusive: boolean; isFreelancer: boolean; platformFeeRate: number; description: string }[] = [
    { type: `프리랜서 (직거래, ${taxPct(freelancerTaxAt(payDate).total)})`, isVatExclusive: false, isFreelancer: true,  platformFeeRate: 0,    description: '원천세만 차감' },
    { type: '프리랜서 + 네이버페이 2.5%',         isVatExclusive: false, isFreelancer: true,  platformFeeRate: 2.5,  description: '원천세 + 결제 수수료' },
    { type: '프리랜서 + 크몽 20%',                isVatExclusive: false, isFreelancer: true,  platformFeeRate: 20,   description: '큰 수수료 + 원천세' },
    { type: '사업자 (직거래, 부가세 별도)',       isVatExclusive: true,  isFreelancer: false, platformFeeRate: 0,    description: '가장 명료한 형태' },
    { type: '사업자 + 네이버페이 (부가세 별도)',  isVatExclusive: true,  isFreelancer: false, platformFeeRate: 2.5,  description: '결제 수수료만 추가' },
    { type: '사업자 + 크몽 (부가세 별도)',        isVatExclusive: true,  isFreelancer: false, platformFeeRate: 20,   description: '큰 수수료 + 부가세' },
  ]
  return cases.map(c => {
    const r = reverseCalcGrossAmount({
      targetNet, isVatExclusive: c.isVatExclusive,
      isFreelancer: c.isFreelancer, platformFeeRate: c.platformFeeRate, payDate,
    })
    return {
      type: c.type,
      totalCharge: r ? r.totalCharge : 0,
      description: c.description,
    }
  })
}

/* ─── 포맷 ─── */
export function won(n: number): string {
  return Math.round(n).toLocaleString('ko-KR') + '원'
}

export function formatEok(n: number): string {
  const abs = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (abs >= 100_000_000) {
    const eok = Math.floor(abs / 100_000_000)
    const man = Math.floor((abs % 100_000_000) / 10_000)
    return man > 0 ? `${sign}${eok}억 ${man.toLocaleString()}만원` : `${sign}${eok}억원`
  }
  if (abs >= 10_000) {
    return `${sign}${Math.round(abs / 10_000).toLocaleString('ko-KR')}만원`
  }
  return won(n)
}

export function formatKRW(n: number): string {
  return Math.round(n).toLocaleString('ko-KR')
}

/** 입력 문자열 → 0 이상 숫자. 금액·수량·수수료율 입력 전용이라 음수('-' 타이핑 — type=number min이 막지 못함)는 0으로 본다
 *  (음수가 흘러들면 '매입세액 공제 −-50,000원' 같은 이중 부호·음수 세액이 표시됐다). */
export function parseAmount(s: string): number {
  if (!s) return 0
  const cleaned = s.replace(/[^\d.\-]/g, '')
  const n = parseFloat(cleaned)
  return Number.isFinite(n) && n > 0 ? n : 0
}
