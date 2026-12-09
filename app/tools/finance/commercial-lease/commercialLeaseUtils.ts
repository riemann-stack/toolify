/* 상가 환산보증금·임대료 인상 상한 계산기 — 상태·링크·문구 조각·표 행.
   법정 수치는 모두 lib/krCommercialLease(상가건물 임대차보호법·시행령), 부가세율은 lib/krVat — 여기서 숫자를 손으로 치지 않는다.
   페이지(서버)와 계산기(클라이언트)가 같이 쓴다. */
import {
  LEASE_REGIONS, RENT_MULTIPLIER, SCOPE_THRESHOLDS, SCOPE_THRESHOLDS_FROM, SMALL_TENANT, SMALL_TENANT_FROM, INCREASE_CAP_PCT,
  INCREASE_INTERVAL_YEARS, CONVERSION_RATE_CAP, RENEWAL, MIN_TERM_YEARS, PREMIUM_PROTECTION, ARREARS_TERMS, CLOSURE_TERMINATION,
  MAX_DEPOSIT, MAX_MONTHLY_RENT, FEE_STATEMENT_FROM,
  calcCommercialLease, checkIncrease, increaseCapOf, isLeaseRegion, maxRentWithinScope, regionDef,
  type LeaseRegion, type LeaseRegionDef, type CommercialLeaseResult, type IncreaseCheck,
} from '@/lib/krCommercialLease'
import { VAT_RATE } from '@/lib/krVat'
import { stripComma } from '@/lib/numInput'
import type { QuickAnswerSpec } from '@/lib/quickAnswer'

/* ─── 글자 ─── */
export const num = (n: number) => Math.round(n).toLocaleString('ko-KR')

/** 원 → '6억 9,000만원'·'16만 6,666원'·'0원' */
export function wonKo(n: number): string {
  const v = Math.floor(Math.max(0, n))
  if (v === 0) return '0원'
  const eok = Math.floor(v / 100_000_000)
  const man = Math.floor((v % 100_000_000) / 10_000)
  const rest = v % 10_000
  const parts: string[] = []
  if (eok) parts.push(`${eok.toLocaleString('ko-KR')}억`)
  if (man) parts.push(`${man.toLocaleString('ko-KR')}만`)
  if (rest) parts.push(rest.toLocaleString('ko-KR'))
  return parts.join(' ') + '원'
}

/** 퍼센트 숫자 → '7.25%'(소수 둘째 자리까지, 끝 0 없음) */
export const pctText = (p: number) => `${+p.toFixed(2)}%`
/** 'YYYY-MM-DD' → 'YYYY. M. D.' (문자열 분해 — 날짜 파싱 없음) */
export const dotDate = (ymd: string) => { const [y, m, d] = ymd.split('-').map(Number); return `${y}. ${m}. ${d}.` }
/** 'YYYY-MM-DD' → 'YYYY년 M월 D일' */
export const korDate = (ymd: string) => { const [y, m, d] = ymd.split('-').map(Number); return `${y}년 ${m}월 ${d}일` }

/** 증액 상한 '5%' */
export const CAP_PCT_TEXT = pctText(INCREASE_CAP_PCT)
/** 부가세율 '10%' */
export const VAT_PCT_TEXT = pctText(VAT_RATE * 100)
/** 환산 산식 '보증금 + 월세 × 100' */
export const FORMULA_TEXT = `보증금 + 월세 × ${RENT_MULTIPLIER}`
/** 전환율 상한 문구 조각 — '연 12%와 한국은행 기준금리 × 4.5 중 낮은 비율' */
export const CONVERSION_RULE_TEXT = `연 ${pctText(CONVERSION_RATE_CAP.annualPct)}와 한국은행 기준금리 × ${CONVERSION_RATE_CAP.baseRateMultiple} 중 낮은 비율`
/** 기준금리가 이 값(%)보다 낮으면 '기준금리 × 4.5'가 12%보다 낮아진다 — 12 ÷ 4.5 */
export const CONVERSION_BREAK_EVEN_PCT = CONVERSION_RATE_CAP.annualPct / CONVERSION_RATE_CAP.baseRateMultiple

/** 지역 기준 한 줄 — '서울특별시 9억원' */
export const scopeText = (id: LeaseRegion) => `${regionDef(id).label} ${wonKo(SCOPE_THRESHOLDS[regionDef(id).scopeTier])}`

/* ─── 상태 ─── */
export type RequestMode = 'amount' | 'rate'
export const REQUEST_MODES: { id: RequestMode; label: string }[] = [
  { id: 'amount', label: '새 금액으로' },
  { id: 'rate', label: '인상률로' },
]

export interface LeaseState {
  region: LeaseRegion
  /** 금액 칸 — 콤마 없는 숫자 글자(화면에만 콤마) */
  deposit: string
  rent: string
  mode: RequestMode
  /** 요청 금액 — 비우면 지금 금액 그대로 */
  newDeposit: string
  newRent: string
  /** 요청 인상률(%) — '6.5' */
  rate: string
}

export const DEFAULT_STATE: LeaseState = {
  region: 'seoul', deposit: '50000000', rent: '3000000',
  mode: 'amount', newDeposit: '', newRent: '', rate: '',
}

const MONEY_RE = /^\d{0,12}$/
const RATE_RE = /^\d{0,3}(\.\d{0,2})?$/
const isMoneyStr = (v: unknown): v is string => typeof v === 'string' && MONEY_RE.test(v)

/** 금액 글자 → 원(0~상한, 원 미만 버림) */
export function parseWon(s: string, max: number): number {
  const n = Number(s)
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0
}

/** 인상률 칸 글자 정리 — 숫자·소수점 하나, 정수 세 자리·소수 둘째 자리까지 */
export function rateInput(v: string): string {
  const s = stripComma(v, true)
  const dot = s.indexOf('.')
  const int = (dot >= 0 ? s.slice(0, dot) : s).replace(/^0+(?=\d)/, '').slice(0, 3)
  return dot >= 0 ? `${int || '0'}.${s.slice(dot + 1).slice(0, 2)}` : int
}

/** 인상률 글자 → 만분율(0~10000). 비었거나 숫자가 아니면 null */
export function parseRateBp(s: string): number | null {
  if (s.trim() === '' || s === '.') return null
  const n = parseFloat(s)
  if (!Number.isFinite(n)) return null
  return Math.min(10_000, Math.max(0, Math.round(n * 100)))
}

/** 저장값·링크 값 검증 — 모르는 값은 base 그대로 */
export function mergeState(raw: unknown, base: LeaseState = DEFAULT_STATE): LeaseState {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return base
  const j = raw as Record<string, unknown>
  const out: LeaseState = { ...base }
  if (isLeaseRegion(j.region)) out.region = j.region
  for (const k of ['deposit', 'rent', 'newDeposit', 'newRent'] as const) if (isMoneyStr(j[k])) out[k] = j[k] as string
  if (j.mode === 'amount' || j.mode === 'rate') out.mode = j.mode
  if (typeof j.rate === 'string' && RATE_RE.test(j.rate)) out.rate = j.rate
  return out
}

/** 링크 쿼리(짧은 키) — r 지역, d 보증금, m 월세, nd·nm 요청 금액, p 요청 인상률 */
export function stateToQuery(s: LeaseState): string {
  const p = new URLSearchParams()
  p.set('r', s.region)
  p.set('d', String(parseWon(s.deposit, MAX_DEPOSIT)))
  p.set('m', String(parseWon(s.rent, MAX_MONTHLY_RENT)))
  if (s.mode === 'rate') { if (parseRateBp(s.rate) !== null) p.set('p', s.rate) }
  else {
    if (s.newDeposit !== '') p.set('nd', String(parseWon(s.newDeposit, MAX_DEPOSIT)))
    if (s.newRent !== '') p.set('nm', String(parseWon(s.newRent, MAX_MONTHLY_RENT)))
  }
  return p.toString()
}

/** 링크 쿼리 → 상태. 보증금·월세가 둘 다 없거나 숫자가 아니면 null(링크로 보지 않음) */
export function queryToState(p: URLSearchParams): LeaseState | null {
  const money = (key: string, max: number) => {
    const v = p.get(key)
    if (v === null || !/^\d{1,12}$/.test(v)) return undefined
    return String(parseWon(v, max))
  }
  const deposit = money('d', MAX_DEPOSIT)
  const rent = money('m', MAX_MONTHLY_RENT)
  if (deposit === undefined && rent === undefined) return null
  const rate = p.get('p')
  const rateOk = rate !== null && RATE_RE.test(rate) && parseRateBp(rate) !== null
  return mergeState({
    region: p.get('r'),
    deposit: deposit ?? '0', rent: rent ?? '0',
    mode: rateOk ? 'rate' : 'amount',
    newDeposit: rateOk ? '' : money('nd', MAX_DEPOSIT) ?? '',
    newRent: rateOk ? '' : money('nm', MAX_MONTHLY_RENT) ?? '',
    rate: rateOk ? rate : '',
  })
}

/** 요청을 넣었는가 — 접는 칸을 펼친 채로 열지 정할 때 */
export const hasRequest = (s: LeaseState) => (s.mode === 'rate' ? parseRateBp(s.rate) !== null : s.newDeposit !== '' || s.newRent !== '')

/* ─── 계산 ─── */
export interface RequestView {
  mode: RequestMode
  /** 인상률 방식일 때 요청 비율(%) */
  ratePct: number | null
  deposit: IncreaseCheck
  rent: IncreaseCheck
  /** 보증금을 줄이고 월세를 올린다 — 월세 전환(법 §12)일 수 있어 5% 판정만으로 끝나지 않는다 */
  conversion: boolean
}

export interface LeaseView {
  r: CommercialLeaseResult
  hasValue: boolean
  /** 이 보증금에서 기준 이하로 남는 최대 월세(보증금만으로 넘으면 null) */
  rentRoom: number | null
  /** 월세에 부가세를 더해 셈한 환산보증금 — 그러면 판정이 뒤집히는지 */
  vat: { amount: number; converted: number; flips: boolean }
  request: RequestView | null
}

export function computeLease(s: LeaseState): LeaseView {
  const deposit = parseWon(s.deposit, MAX_DEPOSIT)
  const rent = parseWon(s.rent, MAX_MONTHLY_RENT)
  const r = calcCommercialLease({ region: s.region, deposit, monthlyRent: rent })
  const vatAmount = Math.round(rent * VAT_RATE)
  const vatConverted = r.converted + vatAmount * RENT_MULTIPLIER
  let request: RequestView | null = null
  if (hasRequest(s)) {
    const bp = s.mode === 'rate' ? parseRateBp(s.rate) : null
    const toD = bp !== null ? deposit + Math.floor((deposit * bp) / 10_000) : s.newDeposit === '' ? deposit : parseWon(s.newDeposit, MAX_DEPOSIT)
    const toR = bp !== null ? rent + Math.floor((rent * bp) / 10_000) : s.newRent === '' ? rent : parseWon(s.newRent, MAX_MONTHLY_RENT)
    const dc = checkIncrease(deposit, toD)
    const rc = checkIncrease(rent, toR)
    request = { mode: s.mode, ratePct: bp !== null ? bp / 100 : null, deposit: dc, rent: rc, conversion: dc.diff < 0 && rc.diff > 0 }
  }
  return {
    r, hasValue: deposit > 0 || rent > 0,
    rentRoom: maxRentWithinScope(s.region, deposit),
    vat: { amount: vatAmount, converted: vatConverted, flips: r.fullyProtected && vatConverted > r.threshold },
    request,
  }
}

/** 요청 한 항목의 판정 — 'ok'(상한 안) · 'over'(상한 초과) · 'down'(감액·동결) · 'check'(전환이라 따로 확인) · 'free'(기준 초과라 비율 상한 없음) */
export type Verdict = 'ok' | 'over' | 'down' | 'check' | 'free'
export function verdictOf(c: IncreaseCheck, v: LeaseView, item: 'deposit' | 'rent'): Verdict {
  if (c.diff <= 0) return 'down'
  if (!v.r.fullyProtected) return 'free'
  if (item === 'rent' && v.request?.conversion) return 'check'
  return c.within ? 'ok' : 'over'
}
export const VERDICT_TEXT: Record<Verdict, string> = {
  ok: `${CAP_PCT_TEXT} 안`,
  over: `${CAP_PCT_TEXT} 초과`,
  down: '인상 아님',
  check: '전환 — 따로 확인',
  free: '비율 상한 없음',
}

/** 인상 폭 한 줄 — '+150,000원 (+5%)' · 그대로면 '변동 없음' */
export function diffText(c: IncreaseCheck): string {
  if (c.diff === 0) return '변동 없음'
  const sign = c.diff > 0 ? '+' : '−'
  const amt = `${sign}${num(Math.abs(c.diff))}원`
  return c.ratePct === null ? amt : `${amt} (${sign}${pctText(Math.abs(c.ratePct))})`
}

/** 결과 복사 글 */
export function summaryText(s: LeaseState, v: LeaseView): string {
  const { r } = v
  const lines = [
    '[상가 환산보증금·임대료 인상 상한]',
    `지역: ${r.region.label} (기준 ${wonKo(r.threshold)})`,
    `보증금 ${num(r.deposit)}원 · 월세 ${num(r.monthlyRent)}원`,
    `환산보증금: ${num(r.converted)}원 = ${FORMULA_TEXT} → ${r.fullyProtected ? '기준 이하, 상가건물 임대차보호법 전부 적용' : '기준 초과, 법 제2조제3항의 조항만 적용'}`,
  ]
  if (r.cap) lines.push(`증액 청구 상한(${CAP_PCT_TEXT}): 보증금 +${num(r.cap.deposit)}원(${num(r.cap.depositAfter)}원까지) · 월세 +${num(r.cap.rent)}원(${num(r.cap.rentAfter)}원까지)`)
  else lines.push(`증액 청구 상한: 기준을 넘어 ${CAP_PCT_TEXT} 상한(법 제11조)이 적용되지 않음`)
  if (v.request) {
    const q = v.request
    lines.push(`요청: 보증금 ${num(q.deposit.to)}원(${diffText(q.deposit)}) ${VERDICT_TEXT[verdictOf(q.deposit, v, 'deposit')]} · 월세 ${num(q.rent.to)}원(${diffText(q.rent)}) ${VERDICT_TEXT[verdictOf(q.rent, v, 'rent')]}`)
  }
  lines.push(r.small.eligible
    ? `소액임차인 최우선변제: 보증금 중 ${num(r.small.amount)}원까지(기준 ${wonKo(r.small.limit)} 이하)`
    : `소액임차인 최우선변제: 해당 없음(환산보증금이 ${wonKo(r.small.limit)} 초과)`)
  if (typeof window !== 'undefined') lines.push(`${window.location.origin}${window.location.pathname}?${stateToQuery(s)}`)
  return lines.join('\n')
}

/* ─── 적용되는 조항 (법 §2③) ─── */
export interface ApplyRow {
  title: string
  jo: string
  desc: string
  /** 'all' = 기준을 넘어도 적용(법 §2③) · 'within' = 기준 이하만 · 'above' = 기준을 넘는 임대차에만(§10의2) · 'small' = 기준 이하 + 소액임차인 */
  scope: 'all' | 'within' | 'above' | 'small'
}

export const APPLY_ROWS: readonly ApplyRow[] = [
  { title: '대항력', jo: '제3조', scope: 'all', desc: '건물 인도와 사업자등록 신청을 마치면 다음 날부터 건물이 팔려도 새 주인에게 임대차를 주장' },
  { title: '계약갱신 요구', jo: '제10조①②', scope: 'all',
    desc: `만료 ${RENEWAL.requestFromMonths}개월 전부터 ${RENEWAL.requestToMonths}개월 전까지 요구하면 정당한 사유 없이 거절 못 함 — 처음 계약을 포함해 전체 ${RENEWAL.maxTotalYears}년까지` },
  { title: '갱신 때 같은 조건', jo: '제10조③ 본문', scope: 'all', desc: '갱신되는 임대차는 전 임대차와 같은 조건으로 다시 계약한 것으로 봄' },
  { title: '권리금 회수기회 보호', jo: '제10조의4', scope: 'all',
    desc: `만료 ${PREMIUM_PROTECTION.fromMonthsBeforeEnd}개월 전부터 종료 때까지 임대인이 신규임차인과의 권리금 계약을 방해하면 손해배상(청구는 종료 뒤 ${PREMIUM_PROTECTION.claimYears}년 안)` },
  { title: '차임 연체와 해지', jo: '제10조의8', scope: 'all', desc: `연체액이 ${ARREARS_TERMS}기의 차임액에 이르면 임대인이 해지할 수 있음` },
  { title: '폐업 해지권', jo: '제11조의2', scope: 'all',
    desc: `감염병 집합 제한·금지 조치를 총 ${CLOSURE_TERMINATION.restrictedMonths}개월 이상 받아 폐업하면 해지 — 통고 뒤 ${CLOSURE_TERMINATION.effectiveMonths}개월에 효력` },
  { title: '표준계약서', jo: '제19조', scope: 'all', desc: '법무부장관이 국토교통부장관과 협의해 정한 상가건물임대차표준계약서 사용 권장' },
  { title: '갱신 때 증감 청구(비율 상한 없음)', jo: '제10조의2', scope: 'above',
    desc: '조세·공과금·주변 상가의 차임과 보증금, 경제사정 변동 등을 고려해 차임과 보증금의 증감을 청구' },
  { title: `증액 ${CAP_PCT_TEXT} 상한·${INCREASE_INTERVAL_YEARS}년 제한`, jo: '제11조', scope: 'within',
    desc: `청구 당시 차임 또는 보증금의 ${CAP_PCT_TEXT}까지, 증액이 있은 뒤 ${INCREASE_INTERVAL_YEARS}년 안에는 다시 청구할 수 없음` },
  { title: '묵시적 갱신', jo: '제10조④', scope: 'within',
    desc: `임대인이 기간 안에 갱신 거절·조건 변경을 알리지 않으면 같은 조건으로 ${RENEWAL.implicitYears}년 갱신(임차인은 언제든 해지 통고, ${RENEWAL.tenantNoticeMonths}개월 뒤 효력)` },
  { title: '최소 기간', jo: '제9조①', scope: 'within', desc: `기간을 정하지 않거나 ${MIN_TERM_YEARS}년 미만이면 ${MIN_TERM_YEARS}년으로 봄(임차인은 짧은 기간을 주장할 수 있음)` },
  { title: '확정일자 우선변제', jo: '제5조②', scope: 'within', desc: '대항요건 + 확정일자를 갖추면 경매·공매 때 후순위 권리자보다 먼저 보증금을 변제받음' },
  { title: '임차권등기명령', jo: '제6조', scope: 'within', desc: '임대차가 끝났는데 보증금을 못 받으면 법원에 신청 — 등기를 마치면 대항력·우선변제권을 취득하거나 그대로 유지' },
  { title: '월세 전환율 상한', jo: '제12조', scope: 'within', desc: `보증금을 월세로 바꿀 때 ${CONVERSION_RULE_TEXT}까지` },
  { title: '관리비 내역 제공', jo: '제19조의2', scope: 'within',
    desc: `관리비를 내기로 한 임차인이 요청하면 임대인은 부과한 관리비 내역을 제공해야 함(${korDate(FEE_STATEMENT_FROM)} 이후 체결·갱신한 계약부터)` },
  { title: '소액임차인 최우선변제', jo: '제14조', scope: 'small', desc: '환산보증금이 지역 기준 이하면 보증금 중 일정액을 다른 담보물권자보다 먼저 변제받음' },
]

/** 이 결과에서 조항이 적용되는지 */
export function applies(row: ApplyRow, r: CommercialLeaseResult): boolean {
  if (row.scope === 'all') return true
  if (row.scope === 'above') return !r.fullyProtected
  if (row.scope === 'within') return r.fullyProtected
  return r.small.eligible
}

/* ─── 가이드 표 (lib에서 생성) ─── */
export interface RegionRow { def: LeaseRegionDef; threshold: number; scopeHo: number; smallLimit: number; priority: number; smallHo: number }
export const regionRows = (): RegionRow[] => LEASE_REGIONS.map(def => ({
  def,
  threshold: SCOPE_THRESHOLDS[def.scopeTier], scopeHo: def.scopeTier + 1,
  smallLimit: SMALL_TENANT[def.smallTier].limit, priority: SMALL_TENANT[def.smallTier].priority, smallHo: def.smallTier + 1,
}))

/** 금액별 5% 상한 — [지금 금액, 최대 인상액, 올린 뒤] */
export const capRows = (amounts: number[]) => amounts.map(a => ({ amount: a, cap: increaseCapOf(a), after: a + increaseCapOf(a) }))

/** 적용범위 기준 시행일·최우선변제 기준 시행일 문구 */
export const SCOPE_FROM_TEXT = korDate(SCOPE_THRESHOLDS_FROM)
export const SMALL_FROM_TEXT = korDate(SMALL_TENANT_FROM)

/* ─── 한 줄 답 ─── */
export function commercialLeaseQuickAnswer(): QuickAnswerSpec {
  const seoul = SCOPE_THRESHOLDS[regionDef('seoul').scopeTier]
  return {
    q: '상가 환산보증금 계산법과 임대료 인상 상한은?',
    a: `환산보증금은 ${FORMULA_TEXT}입니다. 서울은 ${wonKo(seoul)} 이하면 상가건물 임대차보호법이 전부 적용돼 증액 청구가 보증금·월세 각각 ${CAP_PCT_TEXT} 안으로 제한됩니다.`,
    em: FORMULA_TEXT,
    short: `${FORMULA_TEXT} · 증액은 ${CAP_PCT_TEXT}까지`,
    note: `상가건물 임대차보호법 제2조·제11조, 시행령 제2조·제4조 기준`,
  }
}
