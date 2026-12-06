/* ──────────────────────────────────────────────────────
   finance/dsr/dsrUtils.ts
   DSR · LTV · 스트레스 DSR 통합 계산
   ── 모든 금액 단위: 만원 ──
   ⚠️ 규제 수치(DSR 한도·LTV 한도·스트레스 금리)는 정책에 따라 바뀝니다.
      기본값은 참고용이며 사용자가 직접 수정할 수 있게 설계.
      수치의 원천은 lib/krLoanRules(단일 소스) — 계산 상수와 페이지·계산기 문구 모두 그 값을 쓴다.
   ────────────────────────────────────────────────────── */
import {
  DSR_LIMIT_RATIO,
  LTV_NON_REGULATED,
  MORTGAGE_CAP_TIERS_MAN,
  STRESS_DSR_PHASES,
  STRESS_RATE_DEFAULT,
  STRESS_RATE_TYPE_RATIOS,
  STRESS_LOCAL_MORTGAGE_DEFERRAL,
  mortgagePriceCapMan,
} from '@/lib/krLoanRules'

export type RepayMethod = 'equal' | 'principal' // 원리금균등 / 원금균등
export type RateType = 'variable' | 'mixed' | 'periodic' | 'fixed' // 변동형/혼합형/주기형/고정형

/** 원리금균등 — 원금 1만원당 월 상환액(만원) */
export function monthlyFactor(annualRatePct: number, years: number): number {
  const r = annualRatePct / 100 / 12
  const nm = Math.round(years * 12)
  if (nm <= 0) return 0
  if (r === 0) return 1 / nm
  const p = Math.pow(1 + r, nm)
  return (r * p) / (p - 1)
}

/** 대출 원금(만원) → 연간 원리금 상환액(만원) */
export function annualRepayment(principal: number, annualRatePct: number, years: number, method: RepayMethod): number {
  if (principal <= 0 || years <= 0) return 0
  if (method === 'equal') {
    return monthlyFactor(annualRatePct, years) * principal * 12
  }
  // 원금균등: 1년차(최대) 기준 — 연 원금 + 1년차 이자
  const annualPrincipal = principal / years
  const firstYearInterest = principal * (annualRatePct / 100)
  return annualPrincipal + firstYearInterest
}

/** 연간 상환여력(만원) → 가능한 대출 원금(만원) 역산 */
export function principalFromAnnual(annualCapacity: number, annualRatePct: number, years: number, method: RepayMethod): number {
  if (annualCapacity <= 0 || years <= 0) return 0
  if (method === 'equal') {
    const perUnit = monthlyFactor(annualRatePct, years) * 12 // 원금 1만원당 연 상환액
    return perUnit > 0 ? annualCapacity / perUnit : 0
  }
  // 원금균등 1년차: 연상환 per 1만원 = 1/years + rate
  const perUnit = 1 / years + annualRatePct / 100
  return perUnit > 0 ? annualCapacity / perUnit : 0
}

// ─── 스트레스 DSR 파라미터 (참고 기본값, 수정 가능) ───
export interface StressPhase { id: 1 | 2 | 3; label: string; ratio: number }
/** 단계별 적용률 — lib/krLoanRules STRESS_DSR_PHASES (라벨 예: '1단계 (25%)') */
export const STRESS_PHASES: StressPhase[] = STRESS_DSR_PHASES.map(p => ({
  id: p.phase,
  label: `${p.phase}단계 (${pctText(p.ratio)})`,
  ratio: p.ratio,
}))
/** 현행 3단계(2025.7.1 시행) — 계산기 기본 단계·본문 예시 */
export const CURRENT_PHASE: StressPhase = STRESS_PHASES.find(p => p.id === 3)!

/** 금리 유형별 스트레스 적용비율 — 변동형 100%, 만기 내내 고정이면 0.
    혼합·주기형은 단계별 표(lib STRESS_RATE_TYPE_RATIOS)에서 보통 상품 구간 — 고정기간·금리변동주기가 5년 이상이면서
    만기의 30% 미만(만기 30년이면 5~9년) — 의 값을 쓴다(3단계 80%/40%, 1·2단계 60%/30%). 비중이 더 크면 표에서 더 낮다. */
export function rateTypeFactor(rateType: RateType, phase: 1 | 2 | 3): number {
  if (rateType === 'variable') return 1
  if (rateType === 'fixed') return 0
  return STRESS_RATE_TYPE_RATIOS[phase][rateType][0]
}

export const RATE_TYPE_LABEL: Record<RateType, string> = {
  variable: '변동형',
  mixed: '혼합형 (고정기간)',
  periodic: '주기형',
  fixed: '고정형',
}

/** 적용 스트레스 가산금리(%p) = 기준 스트레스금리 × 단계 적용률 × 금리 유형 적용비율(단계에 따라 다름) */
export function appliedStressRate(baseStressPct: number, phase: StressPhase, rateType: RateType): number {
  return baseStressPct * phase.ratio * rateTypeFactor(rateType, phase.id)
}

/** 수도권·규제지역 주택구입 목적 주담대 — 주택가격별 최대 한도(만원, 2025.10.15 대책).
    구간은 lib/krLoanRules MORTGAGE_CAP_TIERS_MAN — 정책이 바뀌면 lib만 고치면 계산과 문구가 함께 바뀐다. */
export function priceCapLoan(homePrice: number): number {
  return mortgagePriceCapMan(homePrice)
}

// ─── 결과 ───
export type DsrBinding = 'LTV' | 'DSR' | 'CAP' | '-'

export interface DsrResult {
  newAnnual: number          // 신규 대출 연 원리금 (만원)
  dsr: number                // 기본 DSR (%)
  stressNewAnnual: number    // 스트레스 적용 신규 연 원리금
  stressDsr: number          // 스트레스 DSR (%)
  ltv: number                // 현재 희망대출 LTV (%)
  // 한도
  ltvMaxLoan: number         // LTV 기준 최대 대출 (만원)
  dsrCapacityAnnual: number  // DSR 한도 내 신규 대출에 쓸 수 있는 연 상환여력
  stressMaxLoan: number      // 스트레스 DSR 기준 최대 대출 (만원)
  priceCapMaxLoan: number | null // 주택가격별 한도 (만원, 미적용이면 null)
  finalMaxLoan: number       // 최종 한도 = min(LTV, 스트레스DSR, 가격별 한도). 주택가격 0이면 0
  binding: DsrBinding        // 제약 요인 (CAP = 주택가격별 한도)
}

export interface DsrInput {
  annualIncome: number       // 연소득 (만원)
  existingAnnual: number     // 기존 대출 연 원리금 상환액 (만원)
  homePrice: number          // 주택 가격 (만원)
  loanAmount: number         // 희망 대출 금액 (만원)
  ratePct: number            // 대출 금리 (연 %)
  years: number              // 만기 (년)
  method: RepayMethod
  rateType: RateType
  dsrLimitPct: number        // DSR 한도 (% · 기본 40)
  ltvLimitPct: number        // LTV 한도 (% · 기본 70)
  baseStressPct: number      // 기준 스트레스 금리 (%p)
  phase: StressPhase         // 스트레스 단계(적용률 + 혼합·주기형 적용비율이 단계에 따라 다름)
  priceCapEnabled?: boolean  // 수도권·규제지역 주택구입 목적 주담대 → 주택가격별 한도 적용
}

export function calcDsr(inp: DsrInput): DsrResult {
  const stressAdd = appliedStressRate(inp.baseStressPct, inp.phase, inp.rateType)
  const stressedRate = inp.ratePct + stressAdd

  const newAnnual = annualRepayment(inp.loanAmount, inp.ratePct, inp.years, inp.method)
  const stressNewAnnual = annualRepayment(inp.loanAmount, stressedRate, inp.years, inp.method)

  const dsr = inp.annualIncome > 0 ? ((inp.existingAnnual + newAnnual) / inp.annualIncome) * 100 : 0
  const stressDsr = inp.annualIncome > 0 ? ((inp.existingAnnual + stressNewAnnual) / inp.annualIncome) * 100 : 0

  const ltv = inp.homePrice > 0 ? (inp.loanAmount / inp.homePrice) * 100 : 0
  const ltvMaxLoan = inp.homePrice * (inp.ltvLimitPct / 100)

  // 스트레스 DSR 한도 내 신규 대출 가능 연 상환여력
  const dsrCapacityAnnual = Math.max(0, inp.annualIncome * (inp.dsrLimitPct / 100) - inp.existingAnnual)
  // 스트레스 금리로 역산 (보수적 한도)
  const stressMaxLoan = principalFromAnnual(dsrCapacityAnnual, stressedRate, inp.years, inp.method)

  // 주담대 기준 계산 — 주택가격이 없으면 LTV 한도가 0이라 최종 한도도 0(미산정, 화면에서 입력 안내)
  const priceCapMaxLoan = inp.homePrice > 0 && inp.priceCapEnabled ? priceCapLoan(inp.homePrice) : null
  const candidates: [DsrBinding, number][] = [['DSR', stressMaxLoan], ['LTV', ltvMaxLoan]]
  if (priceCapMaxLoan != null) candidates.push(['CAP', priceCapMaxLoan])
  // 동률이면 DSR 표시 (기존 동작: LTV < DSR일 때만 LTV)
  let [binding, minVal] = candidates[0]
  for (const [k, v] of candidates.slice(1)) if (v < minVal) { binding = k; minVal = v }
  const finalMaxLoan = Math.max(0, minVal)
  if (finalMaxLoan <= 0) binding = '-'

  return {
    newAnnual, dsr, stressNewAnnual, stressDsr, ltv,
    ltvMaxLoan, dsrCapacityAnnual, stressMaxLoan, priceCapMaxLoan, finalMaxLoan, binding,
  }
}

// ─── 포맷 ───
/** 만원 단위 숫자 → "X억 Y만원" (큰 금액 가독성) */
export function fmtManwon(v: number): string {
  const man = Math.round(v)
  if (man >= 10000) {
    const eok = Math.floor(man / 10000)
    const rest = man % 10000
    return rest === 0 ? `${eok.toLocaleString('ko-KR')}억원` : `${eok.toLocaleString('ko-KR')}억 ${rest.toLocaleString('ko-KR')}만원`
  }
  return `${man.toLocaleString('ko-KR')}만원`
}

export function fmtPct(v: number): string {
  if (!Number.isFinite(v)) return '-'
  return v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })
}

// ─── 규제 수치 → 문구 — 페이지·계산기 문구의 규제 숫자는 lib/krLoanRules 값을 보간한다(손으로 치지 않기) ───
/** 비율 → 퍼센트 숫자 (0.4 → 40, 0.25 → 25) — 부동소수 꼬리(0.4 × 100 = 40.00000000000001) 제거 */
export function pctNum(ratio: number): number {
  return +(ratio * 100).toFixed(2)
}
/** 비율 → '40%' */
export function pctText(ratio: number): string {
  return `${pctNum(ratio)}%`
}
/** 'YYYY-MM-DD' → '2026.6.18' (발표일 문구) */
export function dotDay(iso: string): string {
  return iso.split('-').map(Number).join('.')
}
/** 'YYYY-MM-DD' → 기한 문구 — 12월 31일은 '2026년 말', 6월 30일은 '2026년 상반기', 그 밖은 '2026.3.31' */
export function untilText(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (m === 12 && d === 31) return `${y}년 말`
  if (m === 6 && d === 30) return `${y}년 상반기`
  return `${y}.${m}.${d}`
}
/** 지방(수도권·규제지역 밖) 주담대 2단계 유예가 이 날짜(KST 'YYYY-MM-DD')에 아직 유효한가 — lib STRESS_LOCAL_MORTGAGE_DEFERRAL.until까지.
 *  기한이 지나면 페이지 문구가 '…까지 유예됐음 — 그 뒤는 금융위 발표 확인'으로 바뀐다(다시 연장되면 lib until만 고친다) */
export function localDeferralActive(today: string): boolean {
  return today <= STRESS_LOCAL_MORTGAGE_DEFERRAL.until
}
/** 만원 → 억 단위 글자 ('6억', '15억') — 억으로 나눠떨어지는 규제 금액용 */
export function eokText(man: number): string {
  return `${man / 10_000}억`
}

/** 은행권 DSR 한도 (%) — lib DSR_LIMIT_RATIO(비율)를 퍼센트 숫자로 */
export const DSR_LIMIT_PCT = pctNum(DSR_LIMIT_RATIO)

/** 계산기 규제 기준값의 기본값 = 비규제지역 일반 기준 — 은행권 DSR 한도 · 비규제 LTV · 기준 스트레스 금리(일반)
    (단계는 CURRENT_PHASE). 계산기 입력칸 초기값·'펼친 채로' 판단·본문 예시가 같이 쓴다 */
export const DSR_DEFAULTS = {
  dsrLimitPct: DSR_LIMIT_PCT,
  ltvLimitPct: LTV_NON_REGULATED,
  baseStressPct: STRESS_RATE_DEFAULT,
} as const

/** 주택가격별 한도 — '15억 이하 6억 · 25억 이하 4억 · 초과 2억' (계산기 체크박스 안내·본문) */
export const PRICE_CAP_TEXT = MORTGAGE_CAP_TIERS_MAN
  .map(t => Number.isFinite(t.upTo) ? `${eokText(t.upTo)} 이하 ${eokText(t.cap)}` : `초과 ${eokText(t.cap)}`)
  .join(' · ')
/** 주택가격별 한도 금액만 — '6억/4억/2억' */
export const PRICE_CAP_AMOUNTS = MORTGAGE_CAP_TIERS_MAN.map(t => eokText(t.cap)).join('/')
/** 주택가격별 한도 구간 — '15억원 이하 6억 / 15억~25억 4억 / 25억 초과 2억' (현행 규제 요약) */
export const PRICE_CAP_RANGE_TEXT = MORTGAGE_CAP_TIERS_MAN
  .map((t, i, all) => {
    if (i === 0) return `${eokText(t.upTo)}원 이하 ${eokText(t.cap)}`
    const from = eokText(all[i - 1].upTo)
    return Number.isFinite(t.upTo) ? `${from}~${eokText(t.upTo)} ${eokText(t.cap)}` : `${from} 초과 ${eokText(t.cap)}`
  })
  .join(' / ')
