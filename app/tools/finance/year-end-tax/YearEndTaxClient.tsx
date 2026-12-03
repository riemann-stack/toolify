'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  calcYearEnd,
  CARD_THRESHOLD_RATE,
  CARD_RATE_CREDIT,
  CARD_RATE_CHECK,
  CARD_RATE_MARKET,
  CARD_RATE_CULTURE,
  CARD_LOW_GROSS_CUT,
  PERSONAL_DEDUCTION,
  ELDERLY_ADD,
  ELDERLY_AGE,
  DISABLED_ADD,
  PENSION_SAVINGS_LIMIT,
  PENSION_TOTAL_LIMIT,
  STANDARD_TAX_CREDIT,
  INSURANCE_CREDIT_LIMIT,
  INSURANCE_CREDIT_RATE,
  RENT_GROSS_CAP,
  RENT_LIMIT,
  MEDICAL_FLOOR_RATE,
  MEDICAL_OTHERS_LIMIT,
  MEDICAL_RATE,
  MEDICAL_SENIOR_AGE,
  MEDICAL_INFANT_MAX_AGE,
  EDUCATION_RATE,
  DONATION_RATE_LOW,
  DONATION_RATE_HIGH,
  LOCAL_TAX_RATE,
  pensionAccountCreditRate,
  CARD_LIMIT_LOW,
  CARD_LIMIT_HIGH,
  CARD_CHILD_ADD_LOW,
  CARD_CHILD_ADD_HIGH,
  CARD_CHILD_ADD_MAX_KIDS,
  CARD_EXTRA_LIMIT_LOW,
  CARD_EXTRA_LIMIT_HIGH,
  YEAR_END_TAX_YEAR,
  childTaxCredit,
  childCreditAgeRule,
  childCreditBirthYears,
  CHILD_CREDIT_AGE_RULES,
  type YearEndInput,
} from '@/lib/krYearEndTax'
import {
  CARD_RATES_SHORT, DONATION_CUT_TEXT, MEDICAL_UNLIMITED_WHO, PENSION_RATE_TEXT, RENT_CAP_TEXT, RENT_RATE_TEXT, sameRateText,
} from './yearEndTaxUtils'
import RollingNumber from '@/components/RollingNumber'
import s from './yearEndTax.module.css'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'

const STORAGE_KEY = 'youtil:year-end-tax:inputs-v1'
/* 저장 형식 버전 — 키는 그대로 두고(개명 금지) 값 안에 표시. 2 = 자녀 칸이 '자녀세액공제 대상(출생연도 기준)'으로 바뀐 뒤.
   schema 없는 옛 값의 children은 개정 전 '8~20세 자녀 수'라 공제 대상이 아닌 자녀가 섞였을 수 있다. */
const STORAGE_SCHEMA = 2

/* 금액 입력 상한 — 20억 클램프 */
const AMOUNT_MAX = 2_000_000_000
const COUNT_MAX = 20

type PrepaidMode = 'income' | 'withLocal' // 소득세만 / 지방세 포함

const won = (n: number) => Math.round(n).toLocaleString('ko-KR')
const manwon = (n: number) => Math.round(n / 10_000).toLocaleString('ko-KR') // 만원 단위 표기

/* 자녀세액공제 대상 출생연도 — lib 나이 규칙(소득세법 §59의2, 2026.4.21 개정 부칙)에서 파생 */
const CHILD_RULE = childCreditAgeRule(YEAR_END_TAX_YEAR)
const CHILD_YEARS = childCreditBirthYears(YEAR_END_TAX_YEAR)
/* 옛 저장값(개정 전 나이 기준)으로 세었으면 '공제 대상'에 잘못 들어갔을 출생연도 — 개정 전 표의 최소 나이에서 파생 */
const PRE_REFORM_MIN_AGE = Math.min(...Object.values(CHILD_CREDIT_AGE_RULES).map((r) => r.minAge))
const LEGACY_CHILD_YEARS = { from: CHILD_YEARS.to + 1, to: YEAR_END_TAX_YEAR - PRE_REFORM_MIN_AGE }
const pct = (r: number) => `${Math.round(r * 100)}%`

/* 실시간 콤마 (금액 텍스트 입력) */
function commafy(v: string): string {
  const digits = v.replace(/[^0-9]/g, '')
  if (!digits) return ''
  return Number(digits).toLocaleString('ko-KR')
}
function parseAmount(v: string): number {
  const n = Number(v.replace(/[^0-9]/g, ''))
  return Number.isFinite(n) ? Math.min(AMOUNT_MAX, Math.max(0, n)) : 0
}
function parseCount(v: string): number {
  const n = parseInt(v.replace(/[^0-9]/g, ''), 10)
  return Number.isFinite(n) ? Math.min(COUNT_MAX, Math.max(0, n)) : 0
}

/* 비운 금액 → 0, 비운 nationalPension/otherInsurance/prepaid → null */
function amountOrNull(v: string): number | null {
  if (v.trim() === '') return null
  return parseAmount(v)
}

interface Stored {
  schema?: unknown
  gross?: unknown
  prepaid?: unknown
  prepaidMode?: unknown
  dependents?: unknown
  children?: unknown
  youngChildren?: unknown
  creditCard?: unknown
  checkCash?: unknown
  marketTransit?: unknown
  pensionSavings?: unknown
  irp?: unknown
  insurance?: unknown
  medical?: unknown
  medicalOthers?: unknown
  education?: unknown
  donation?: unknown
  monthlyRent?: unknown
  isHomeless?: unknown
  elderly?: unknown
  disabled?: unknown
  nationalPension?: unknown
  otherInsurance?: unknown
}

const isStr = (v: unknown): v is string => typeof v === 'string'
const isPrepaidMode = (v: unknown): v is PrepaidMode => v === 'income' || v === 'withLocal'

export default function YearEndTaxClient() {
  // [기본]
  const [gross, setGross] = useState('50,000,000')
  const [prepaid, setPrepaid] = useState('') // 비움 → 추정
  const [prepaidMode, setPrepaidMode] = useState<PrepaidMode>('withLocal')
  const [dependents, setDependents] = useState('0')
  const [children, setChildren] = useState('0')
  const [youngChildren, setYoungChildren] = useState('0')
  /* 옛 형식 저장값에서 자녀 수를 복원했으면 true — 자녀 칸을 고치기 전까지 안내 1줄 표시(저장값에도 유지) */
  const [legacyChildren, setLegacyChildren] = useState(false)
  // [신용카드]
  const [creditCard, setCreditCard] = useState('')
  const [checkCash, setCheckCash] = useState('')
  const [marketTransit, setMarketTransit] = useState('')
  // [연금·보험]
  const [pensionSavings, setPensionSavings] = useState('')
  const [irp, setIrp] = useState('')
  const [insurance, setInsurance] = useState('')
  // [의료·교육·기부]
  const [medical, setMedical] = useState('')
  const [medicalOthers, setMedicalOthers] = useState('')
  const [education, setEducation] = useState('')
  const [donation, setDonation] = useState('')
  // [월세]
  const [monthlyRent, setMonthlyRent] = useState('')
  const [isHomeless, setIsHomeless] = useState(false)
  // [고급]
  const [elderly, setElderly] = useState('0')
  const [disabled, setDisabled] = useState('0')
  const [nationalPension, setNationalPension] = useState('') // 비움 → 추정
  const [otherInsurance, setOtherInsurance] = useState('') // 비움 → 추정

  const [copied, setCopied] = useState(false)
  /* 기납부세액 접는 칸 — 값을 넣었거나 '소득세만'(기본값 아님)이면 펼친 채로 */
  const [prepaidOpen, setPrepaidOpen] = useState(false)

  /* localStorage 복원 — 무검증 as 금지: 타입 검증 후 사용 */
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j: Stored = JSON.parse(raw)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 마운트 1회 localStorage 복원 (dsr 패턴)
      if (isStr(j.gross)) setGross(commafy(j.gross))
      if (isStr(j.prepaid)) setPrepaid(commafy(j.prepaid))
      if (isPrepaidMode(j.prepaidMode)) setPrepaidMode(j.prepaidMode)
      if ((isStr(j.prepaid) && commafy(j.prepaid) !== '') || j.prepaidMode === 'income') setPrepaidOpen(true)
      if (isStr(j.dependents)) setDependents(String(parseCount(j.dependents)))
      if (isStr(j.children)) {
        setChildren(String(parseCount(j.children)))
        if (j.schema !== STORAGE_SCHEMA && parseCount(j.children) > 0) setLegacyChildren(true)
      }
      if (isStr(j.youngChildren)) setYoungChildren(String(parseCount(j.youngChildren)))
      if (isStr(j.creditCard)) setCreditCard(commafy(j.creditCard))
      if (isStr(j.checkCash)) setCheckCash(commafy(j.checkCash))
      if (isStr(j.marketTransit)) setMarketTransit(commafy(j.marketTransit))
      if (isStr(j.pensionSavings)) setPensionSavings(commafy(j.pensionSavings))
      if (isStr(j.irp)) setIrp(commafy(j.irp))
      if (isStr(j.insurance)) setInsurance(commafy(j.insurance))
      if (isStr(j.medical)) setMedical(commafy(j.medical))
      if (isStr(j.medicalOthers)) setMedicalOthers(commafy(j.medicalOthers))
      if (isStr(j.education)) setEducation(commafy(j.education))
      if (isStr(j.donation)) setDonation(commafy(j.donation))
      if (isStr(j.monthlyRent)) setMonthlyRent(commafy(j.monthlyRent))
      if (typeof j.isHomeless === 'boolean') setIsHomeless(j.isHomeless)
      if (isStr(j.elderly)) setElderly(String(parseCount(j.elderly)))
      if (isStr(j.disabled)) setDisabled(String(parseCount(j.disabled)))
      if (isStr(j.nationalPension)) setNationalPension(commafy(j.nationalPension))
      if (isStr(j.otherInsurance)) setOtherInsurance(commafy(j.otherInsurance))
    } catch {}
  }, [])

  /* 저장 */
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          // 자녀 칸을 아직 확인하지 않은 옛 값은 옛 형식으로 남겨 다음 방문에도 안내가 뜨게 한다
          schema: legacyChildren ? 1 : STORAGE_SCHEMA,
          gross, prepaid, prepaidMode, dependents, children, youngChildren,
          creditCard, checkCash, marketTransit,
          pensionSavings, irp, insurance,
          medical, medicalOthers, education, donation,
          monthlyRent, isHomeless, elderly, disabled,
          nationalPension, otherInsurance,
        }),
      )
    } catch {}
  }, [
    legacyChildren,
    gross, prepaid, prepaidMode, dependents, children, youngChildren,
    creditCard, checkCash, marketTransit,
    pensionSavings, irp, insurance,
    medical, medicalOthers, education, donation,
    monthlyRent, isHomeless, elderly, disabled,
    nationalPension, otherInsurance,
  ])

  const grossN = parseAmount(gross)

  /* 입력 → YearEndInput → calcYearEnd (전부 lib) */
  const input: YearEndInput = useMemo(() => ({
    gross: grossN,
    dependents: parseCount(dependents),
    children: parseCount(children),
    youngChildren: parseCount(youngChildren),
    elderly: parseCount(elderly),
    disabled: parseCount(disabled),
    creditCard: parseAmount(creditCard),
    checkCash: parseAmount(checkCash),
    marketTransit: parseAmount(marketTransit),
    pensionSavings: parseAmount(pensionSavings),
    irp: parseAmount(irp),
    insurance: parseAmount(insurance),
    medical: parseAmount(medical),
    medicalOthers: parseAmount(medicalOthers),
    education: parseAmount(education),
    donation: parseAmount(donation),
    monthlyRent: parseAmount(monthlyRent),
    isHomeless,
    nationalPension: amountOrNull(nationalPension),
    otherInsurance: amountOrNull(otherInsurance),
    prepaidTax: amountOrNull(prepaid),
    prepaidIncludesLocal: prepaidMode === 'withLocal',
  }), [
    grossN, dependents, children, youngChildren, elderly, disabled,
    creditCard, checkCash, marketTransit,
    pensionSavings, irp, insurance, medical, medicalOthers, education, donation,
    monthlyRent, isHomeless, nationalPension, otherInsurance, prepaid, prepaidMode,
  ])

  const r = useMemo(() => calcYearEnd(input), [input])

  /* 자녀 칸을 직접 고치면 옛 저장값 안내를 닫는다 */
  const onChildren = (v: string) => { setChildren(v); setLegacyChildren(false) }
  const onYoungChildren = (v: string) => { setYoungChildren(v); setLegacyChildren(false) }

  /* 근로소득공제 (표시용 역산) */
  const earnedDeduction = Math.max(0, grossN - r.earnedIncome)

  /* 정산 부호 */
  const isRefund = r.settlement < 0
  const settleAbs = Math.abs(r.settlement)
  const nearZero = settleAbs < 10_000 // 1만원 미만은 '정산 거의 없음'

  /* 신용카드 문턱 (총급여 25%) */
  const cardThreshold = grossN * CARD_THRESHOLD_RATE
  const cardUsed = parseAmount(creditCard) + parseAmount(checkCash) + parseAmount(marketTransit)
  const cardEntered = cardUsed > 0
  const cardOverThreshold = cardUsed > cardThreshold

  /* 절세 팁 — 연금계좌 잔여 한도 (PENSION_TOTAL_LIMIT − 현재대상) */
  const psEligible = Math.min(parseAmount(pensionSavings), PENSION_SAVINGS_LIMIT)
  const pensionCurrent = Math.min(psEligible + parseAmount(irp), PENSION_TOTAL_LIMIT)
  const pensionHeadroom = Math.max(0, PENSION_TOTAL_LIMIT - pensionCurrent)
  const pensionRate = pensionAccountCreditRate(grossN)
  /* 한도까지 채웠을 때 실제 줄어드는 결정세액(지방세 포함) — 결정세액이 남은 만큼만 줄어든다 */
  const pensionExtraRefund = useMemo(() => {
    if (pensionHeadroom <= 0) return 0
    const rMax = calcYearEnd({ ...input, irp: input.irp + pensionHeadroom })
    return Math.max(0, r.decidedTotal - rMax.decidedTotal)
  }, [input, r.decidedTotal, pensionHeadroom])
  const pensionUncappedRefund = Math.round(pensionHeadroom * pensionRate * (1 + LOCAL_TAX_RATE))
  const pensionTipCapped = pensionExtraRefund < pensionUncappedRefund - 10

  /* 자녀 수가 부양가족 수보다 많으면 lib에서 자녀 수만큼 부양가족으로 반영 — 안내용 */
  const kidsTotal = parseCount(children) + parseCount(youngChildren)
  const dependentsRaisedToKids = kidsTotal > parseCount(dependents)

  /* 복사 요약 */
  const summary = useMemo(() => {
    const head = nearZero
      ? '정산 거의 없음 (예상 환급·추가납부 ±1만원 이내)'
      : isRefund
        ? `예상 환급 ${won(settleAbs)}원`
        : `추가 납부 ${won(settleAbs)}원`
    return (
      `[연말정산 환급·추가납부 시뮬레이션]\n` +
      `${head}\n` +
      `· 총급여 ${won(grossN)}원\n` +
      `· 결정세액 ${won(r.decidedTotal)}원 (소득세 ${won(r.decidedIncomeTax)} + 지방세 ${won(r.localTax)})\n` +
      `· 기납부세액 ${won(r.prepaidTotal)}원${r.prepaidEstimated ? ' (추정)' : ''}\n` +
      `· 과세표준 ${won(r.taxBase)}원 · 적용 한계세율 ${r.marginalRatePct}%\n` +
      `※ 핵심 공제만 반영한 간이 추정 · youtil.kr`
    )
  }, [nearZero, isRefund, settleAbs, grossN, r])

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(summary)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  /* 금액 입력 헬퍼 — 콤마 적용 */
  const amountInput = (
    id: string,
    label: string,
    value: string,
    setter: (v: string) => void,
    placeholder = '0',
    help?: React.ReactNode,
  ) => (
    <div className={s.field}>
      <label className={s.fieldLabel} htmlFor={id}>{label}</label>
      <div className={s.inputUnit}>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          className={s.input}
          value={value}
          onChange={(e) => setter(commafy(e.target.value))}
          placeholder={placeholder}
        />
        <span className={s.unitSuffix}>원</span>
      </div>
      {help && <p className={s.helpText}>{help}</p>}
    </div>
  )

  /* 인원 수 — 이름표와 한 줄(휴대폰에서도), 짧은 설명은 이름표 아래 작은 글씨 */
  const countRow = (id: string, label: string, sub: React.ReactNode, value: string, setter: (v: string) => void) => (
    <div className={s.inlineField}>
      <label className={s.inlineLabel} htmlFor={id}>
        {label}
        {sub && <small>{sub}</small>}
      </label>
      <div className={`${s.inputUnit} ${s.countBox}`}>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          className={s.input}
          value={value}
          onChange={(e) => setter(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))}
          placeholder="0"
        />
        <span className={s.unitSuffix}>명</span>
      </div>
    </div>
  )

  const chevron = (
    <svg className={s.groupChevron} width="14" height="14" viewBox="0 0 12 12" aria-hidden>
      <path d="M3 4.5 L6 7.5 L9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )

  return (
    <div className={s.wrap}>
      {/* ── [기본] 항상 노출 — 한 카드: 총급여 · 가족 · 기납부세액(접기) ── */}
      <div className={s.card}>
        <span className={s.cardLabel}>기본 정보</span>

        <div className={`${s.inlineField} ${s.grossRow}`}>
          <label className={s.inlineLabel} htmlFor="yet-gross">
            총급여 (연간 세전)
            <small>식대 등 비과세 제외</small>
          </label>
          <div className={`${s.inputUnit} ${s.grossBox}`}>
            <input
              id="yet-gross"
              type="text"
              inputMode="numeric"
              className={s.input}
              value={gross}
              onChange={(e) => setGross(commafy(e.target.value))}
              placeholder="50,000,000"
            />
            <span className={s.unitSuffix}>원</span>
          </div>
        </div>

        <div className={s.sec}>
          {countRow('yet-dependents', '부양가족 수', '본인 외, 자녀 포함', dependents, setDependents)}
          {countRow('yet-children', '자녀세액공제 대상 자녀', `${CHILD_YEARS.from}~${CHILD_YEARS.to}년생`, children, onChildren)}
          {countRow('yet-young-children', '그 밖의 자녀', `${CHILD_YEARS.to + 1}년 이후 출생`, youngChildren, onYoungChildren)}
          {legacyChildren && (
            <p className={s.helpText}>
              <strong>저장된 자녀 수는 개정 전 기준({PRE_REFORM_MIN_AGE}세 이상)으로 입력한 값일 수 있습니다.</strong> {LEGACY_CHILD_YEARS.from === LEGACY_CHILD_YEARS.to ? LEGACY_CHILD_YEARS.from : `${LEGACY_CHILD_YEARS.from}~${LEGACY_CHILD_YEARS.to}`}년생 자녀를 포함했다면 &lsquo;그 밖의 자녀&rsquo;로 옮겨 주세요.
            </p>
          )}
          {dependentsRaisedToKids && (
            <p className={s.helpText}>입력한 부양가족 수가 자녀 수보다 적어 자녀 {kidsTotal}명을 부양가족으로 계산했습니다.</p>
          )}
        </div>

        {/* 기납부세액 — 비우면 추정. 요약에 지금 값(추정치 또는 입력값) */}
        <details className={`ui-opts ${s.optsInCard}`} open={prepaidOpen} onToggle={(e) => setPrepaidOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">기납부세액</span>
            <span className="ui-optsV">
              {prepaid
                ? <><b>{prepaid}원</b> · {prepaidMode === 'income' ? '소득세만' : '지방세 포함'}</>
                : <>비우면 추정 · 약 <b>{won(r.prepaidTotal)}원</b></>}
            </span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <div className={s.optsInner}>
              <label className={s.fieldLabel} htmlFor="yet-prepaid">기납부세액 (원천징수 합계)</label>
              <div className={s.inputUnit}>
                <input
                  id="yet-prepaid"
                  type="text"
                  inputMode="numeric"
                  className={s.input}
                  value={prepaid}
                  onChange={(e) => setPrepaid(commafy(e.target.value))}
                  placeholder={`비우면 추정 (약 ${won(r.prepaidEstimated ? r.prepaidTotal : 0)}원)`}
                />
                <span className={s.unitSuffix}>원</span>
              </div>
              <div className={s.segment} role="group" aria-label="기납부세액 포함 범위">
                {([
                  { id: 'income', label: '소득세만' },
                  { id: 'withLocal', label: '지방세 포함' },
                ] as { id: PrepaidMode; label: string }[]).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`${s.seg} ${prepaidMode === m.id ? s.segActive : ''}`}
                    onClick={() => setPrepaidMode(m.id)}
                    aria-pressed={prepaidMode === m.id}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className={s.helpText}>
                급여명세서에서 매월 떼인 소득세(지방세 포함 여부 선택)를 1년치 더한 값, 또는 근로소득 원천징수영수증의 기납부세액 란입니다. 결정세액이 아닙니다. 비우면 자동 추정합니다.
              </p>
            </div>
          </div>
        </details>
      </div>

      {/* ── 결과: 히어로 (role=status 1개) ── */}
      <ResultBand>
        <div
          className={`${s.hero} ${nearZero ? s.heroEven : isRefund ? s.heroRefund : s.heroPay} ui-receipt`}
        >
          <p className={s.heroLabel}>
            {nearZero ? '예상 정산 결과' : isRefund ? '예상 환급액' : '예상 추가 납부액'}
          </p>
          <p
            className={`${s.heroValue} ${nearZero ? s.heroValEven : isRefund ? s.heroValRefund : s.heroValPay}`}
            role="status"
          >
            {nearZero ? (
              <>정산 거의 없음</>
            ) : (
              <>
                <span className={s.heroSign}>{isRefund ? '환급 ' : '추가 납부 '}</span>
                <span className={s.heroAmount}>
                  <RollingNumber value={won(settleAbs)} />
                  <span className={s.heroUnit}>원</span>
                </span>
              </>
            )}
          </p>
          <div className={s.subline}>
            <span>결정세액 <strong>{won(r.decidedTotal)}원</strong></span>
            <span>기납부세액 <strong>{won(r.prepaidTotal)}원</strong>{r.prepaidEstimated && <span className={s.estBadge}>추정</span>}</span>
          </div>
          <button type="button" className={s.copyBtn} onClick={onCopy}>
            {copied ? '복사됨' : '결과 요약 복사'}
          </button>
        </div>
      </ResultBand>

      {/* ── 공제 항목 (접기) — 결과 바로 아래: 넣으면 위 결과가 바로 바뀐다 ── */}
      <div className={s.groups}>
        <p className={s.groupsHead}>공제 항목 더 넣기</p>

        <details className={s.group} open>
          <summary>
            <span className={s.groupTitle}>
              신용카드·현금영수증
              <span className={s.groupHint}>총급여 {pct(CARD_THRESHOLD_RATE)} 초과분 공제</span>
            </span>
            {chevron}
          </summary>
          <div className={s.groupBody}>
            {amountInput('yet-credit', '신용카드 사용액', creditCard, setCreditCard)}
            {amountInput('yet-check', '체크카드·현금영수증', checkCash, setCheckCash)}
            {amountInput('yet-market', '전통시장·대중교통', marketTransit, setMarketTransit)}

            {/* 신용카드 문턱 */}
            {cardEntered && (
              <div className={`${s.tipBox} ${cardOverThreshold ? s.thresholdHit : s.thresholdMiss}`}>
                {cardOverThreshold ? (
                  <>
                    <strong>✓ 신용카드 문턱 도달</strong> — 사용액 {manwon(cardUsed)}만원이 총급여 {pct(CARD_THRESHOLD_RATE)}({manwon(cardThreshold)}만원)를 넘어 소득공제 <strong>{won(r.cardDeduction)}원</strong>이 적용됐습니다. 문턱 초과분은 결제수단별 공제율({CARD_RATES_SHORT})이 적용됩니다.
                  </>
                ) : (
                  <>
                    <strong>아직 문턱 미도달</strong> — 신용카드 등 소득공제는 사용액이 총급여 {pct(CARD_THRESHOLD_RATE)}(<strong>{manwon(cardThreshold)}만원</strong>)를 넘는 분부터 적용됩니다. 현재 {manwon(cardUsed)}만원으로 약 {manwon(Math.max(0, cardThreshold - cardUsed))}만원 더 써야 공제가 시작됩니다.
                  </>
                )}
              </div>
            )}

            <p className={s.groupNote}>연간 사용액을 결제수단별로 입력하세요. 공제율은 <strong>신용카드 {pct(CARD_RATE_CREDIT)} · 체크/현금영수증 {pct(CARD_RATE_CHECK)} · 전통시장·대중교통 {pct(CARD_RATE_MARKET)}</strong>입니다. 공제액은 기본한도 {manwon(CARD_LIMIT_LOW)}만원(총급여 {manwon(CARD_LOW_GROSS_CUT)}만원 초과 {manwon(CARD_LIMIT_HIGH)}만원, 자녀 가산 별도)까지 먼저 채우고, 넘친 금액은 전통시장·대중교통 공제분(사용액의 {pct(CARD_RATE_MARKET)}) 안에서 최대 {manwon(CARD_EXTRA_LIMIT_LOW)}만원({manwon(CARD_LOW_GROSS_CUT)}만원 초과 {manwon(CARD_EXTRA_LIMIT_HIGH)}만원)까지 더 공제됩니다. 총급여 {manwon(CARD_LOW_GROSS_CUT)}만원 이하는 도서·공연·박물관·영화·체육시설 등 문화체육 사용분({pct(CARD_RATE_CULTURE)})도 이 추가한도에 함께 들어가지만, 이 계산기는 문화체육 사용액 입력이 없어 반영하지 않습니다.</p>
          </div>
        </details>

        <details className={s.group}>
          <summary>
            <span className={s.groupTitle}>
              연금계좌·보험
              <span className={s.groupHint}>연금저축 {manwon(PENSION_SAVINGS_LIMIT)}·합산 {manwon(PENSION_TOTAL_LIMIT)}만 한도</span>
            </span>
            {chevron}
          </summary>
          <div className={s.groupBody}>
            {amountInput('yet-pension', '연금저축 납입액', pensionSavings, setPensionSavings)}
            {amountInput('yet-irp', 'IRP·퇴직연금 추가납입', irp, setIrp)}
            {amountInput('yet-insurance', '보장성보험료', insurance, setInsurance, '0', <>한도 {manwon(INSURANCE_CREDIT_LIMIT)}만원 · 공제율 {pct(INSURANCE_CREDIT_RATE)}</>)}
            <p className={s.groupNote}>연금저축 한도 <strong>{manwon(PENSION_SAVINGS_LIMIT)}만원</strong> · IRP 합산 한도 <strong>{manwon(PENSION_TOTAL_LIMIT)}만원</strong> · 세액공제율 총급여 {PENSION_RATE_TEXT}.</p>
          </div>
        </details>

        <details className={s.group}>
          <summary>
            <span className={s.groupTitle}>
              의료비·교육비·기부금
              <span className={s.groupHint}>의료비 총급여 {pct(MEDICAL_FLOOR_RATE)} 초과분</span>
            </span>
            {chevron}
          </summary>
          <div className={s.groupBody}>
            {amountInput('yet-medical', `의료비 — ${MEDICAL_UNLIMITED_WHO} 등`, medical, setMedical, '0', <>한도 없음 · 두 칸 합계가 총급여 {pct(MEDICAL_FLOOR_RATE)}(약 {manwon(grossN * MEDICAL_FLOOR_RATE)}만원)를 넘는 분부터 공제</>)}
            {amountInput('yet-medical-others', '의료비 — 그 밖의 부양가족', medicalOthers, setMedicalOthers, '0', <>{pct(MEDICAL_FLOOR_RATE)} 문턱은 이 금액에서 먼저 빼고, 남는 공제 대상은 연 {manwon(MEDICAL_OTHERS_LIMIT)}만원까지</>)}
            {amountInput('yet-education', '교육비', education, setEducation)}
            {amountInput('yet-donation', '기부금', donation, setDonation)}
            <p className={s.groupNote}>의료비는 총급여 <strong>{pct(MEDICAL_FLOOR_RATE)} 초과분</strong>만 공제(공제율 {pct(MEDICAL_RATE)})합니다. {MEDICAL_UNLIMITED_WHO}·중증질환자 등의 의료비는 한도가 없고, 그 밖의 부양가족(배우자·{MEDICAL_SENIOR_AGE}세 미만 부모·{MEDICAL_INFANT_MAX_AGE + 1}세 이상 자녀 등) 의료비는 <strong>연 {manwon(MEDICAL_OTHERS_LIMIT)}만원</strong>까지입니다. 교육비·기부금 공제율 {sameRateText(EDUCATION_RATE, DONATION_RATE_LOW)}(기부금 {DONATION_CUT_TEXT} 초과분 {pct(DONATION_RATE_HIGH)}).</p>
          </div>
        </details>

        <details className={s.group}>
          <summary>
            <span className={s.groupTitle}>
              월세 (무주택 세대주)
              <span className={s.groupHint}>총급여 {RENT_CAP_TEXT} 이하</span>
            </span>
            {chevron}
          </summary>
          <div className={s.groupBody}>
            <div className={s.checkRow}>
              <input
                id="yet-homeless"
                type="checkbox"
                checked={isHomeless}
                onChange={(e) => setIsHomeless(e.target.checked)}
              />
              <label htmlFor="yet-homeless">무주택 세대주입니다 (월세공제 요건)</label>
            </div>
            {amountInput('yet-rent', '월세 연 납부액', monthlyRent, setMonthlyRent, '0',
              !isHomeless ? <>무주택 세대주 체크 시 공제가 적용됩니다.</> : grossN > RENT_GROSS_CAP ? <>총급여 {RENT_CAP_TEXT}원 초과 — 월세 세액공제 대상이 아닙니다.</> : undefined,
            )}
            <p className={s.groupNote}>무주택 세대주이고 총급여 <strong>{manwon(RENT_GROSS_CAP)}만원 이하</strong>일 때 연 월세 {manwon(RENT_LIMIT)}만원 한도로 세액공제(총급여 {RENT_RATE_TEXT}).</p>
          </div>
        </details>

        <details className={s.group}>
          <summary>
            <span className={s.groupTitle}>
              고급 (경로·장애·4대보험 직접입력)
              <span className={s.groupHint}>비우면 자동 추정</span>
            </span>
            {chevron}
          </summary>
          <div className={s.groupBody}>
            <div className={s.countRows}>
              {countRow('yet-elderly', '경로우대 수', `${ELDERLY_AGE}세 이상`, elderly, setElderly)}
              {countRow('yet-disabled', '장애인 수', null, disabled, setDisabled)}
            </div>
            <div className={s.row2}>
              {amountInput('yet-np', '국민연금 본인부담 (연)', nationalPension, setNationalPension, `비우면 추정 (약 ${won(r.pensionDeduction)}원)`)}
              {amountInput('yet-other-ins', '건강·고용보험 본인부담 (연)', otherInsurance, setOtherInsurance, `비우면 추정 (약 ${won(r.insurancePaid)}원)`)}
            </div>
            <p className={s.groupNote}>경로우대({ELDERLY_AGE}세↑) 1인당 {manwon(ELDERLY_ADD)}만 추가공제 · 장애인 1인당 {manwon(DISABLED_ADD)}만 추가공제. 국민연금·건강보험 본인부담을 비우면 총급여 기준으로 자동 추정합니다.</p>
          </div>
        </details>
      </div>

      {/* ── 핵심 수치 3분할 ── */}
      <div className={s.card}>
        <span className={s.cardLabel}>핵심 수치</span>
        <div className={s.statGrid}>
          <div className={s.statBox}>
            <p className={s.statLabel}>결정세액 (총)</p>
            <p className={s.statValue}>{won(r.decidedTotal)}원</p>
            <p className={s.statSub}>
              소득세 <strong>{won(r.decidedIncomeTax)}</strong> + 지방세 <strong>{won(r.localTax)}</strong>
            </p>
          </div>
          <div className={s.statBox}>
            <p className={s.statLabel}>
              기납부세액{r.prepaidEstimated && <span className={s.estBadge}>추정</span>}
            </p>
            <p className={s.statValue}>{won(r.prepaidTotal)}원</p>
            <p className={s.statSub}>
              {r.prepaidEstimated ? '의무공제만 반영한 원천징수 추정' : prepaidMode === 'income' ? `입력값 + 지방세 ${pct(LOCAL_TAX_RATE)} 환산` : '입력값(지방세 포함)'}
            </p>
          </div>
          <div className={s.statBox}>
            <p className={s.statLabel}>과세표준</p>
            <p className={s.statValue}>{won(r.taxBase)}원</p>
            <p className={s.statSub}>적용 한계세율 <strong>{r.marginalRatePct}%</strong></p>
          </div>
        </div>
      </div>

      {/* ── 공제 내역 분해 ── */}
      <div className={s.card}>
        <span className={s.cardLabel}>공제 내역 분해</span>
        <div className={s.tableScroll}>
          <table className={s.detailTable}>
            <tbody>
              <tr className={s.sectionRow}><td colSpan={2}>소득공제 (과세표준을 줄임)</td></tr>
              <tr>
                <td>근로소득공제</td>
                <td className={s.cellMono}>−{won(earnedDeduction)}원</td>
              </tr>
              <tr>
                <td>인적공제<span className={s.cellSub}>본인·부양·경로·장애</span></td>
                <td className={s.cellMono}>−{won(r.personalDeduction)}원</td>
              </tr>
              <tr>
                <td>연금보험료공제<span className={s.cellSub}>국민연금</span></td>
                <td className={s.cellMono}>−{won(r.pensionDeduction)}원</td>
              </tr>
              <tr>
                <td>
                  보험료 특별소득공제
                  <span className={s.cellSub}>건보·고용{r.usedStandard && <span className={s.estBadge}>표준 선택으로 미적용</span>}</span>
                </td>
                <td className={s.cellMono}>−{won(r.insuranceDeduction)}원</td>
              </tr>
              <tr>
                <td>신용카드 등 소득공제</td>
                <td className={s.cellMono}>−{won(r.cardDeduction)}원</td>
              </tr>
              <tr className={s.cellTotal}>
                <td><strong>= 과세표준</strong></td>
                <td className={`${s.cellMono} ${s.cellAccent}`}><strong>{won(r.taxBase)}원</strong></td>
              </tr>
              <tr>
                <td className={s.cellMuted}>× 누진세율<span className={s.cellSub}>→ 산출세액</span></td>
                <td className={`${s.cellMono} ${s.cellMuted}`}>{won(r.computedTax)}원</td>
              </tr>

              <tr className={s.sectionRow}><td colSpan={2}>세액공제 (산출세액에서 직접 차감)</td></tr>
              <tr>
                <td>근로소득세액공제</td>
                <td className={s.cellMono}>−{won(r.earnedCredit)}원</td>
              </tr>
              <tr>
                <td>자녀세액공제</td>
                <td className={s.cellMono}>−{won(r.childCredit)}원</td>
              </tr>
              <tr>
                <td>연금계좌세액공제</td>
                <td className={s.cellMono}>−{won(r.pensionAccountCredit)}원</td>
              </tr>
              <tr>
                <td>
                  {r.usedStandard ? '표준세액공제' : '특별·월세 세액공제'}
                  {r.usedStandard && <span className={s.cellSub}><span className={`${s.estBadge} ${s.badgeFlush}`}>표준 {manwon(STANDARD_TAX_CREDIT)}만 적용</span></span>}
                </td>
                <td className={s.cellMono}>−{won(r.appliedSpecialBlock)}원</td>
              </tr>
              {!r.usedStandard && r.rentCredit > 0 && (
                <tr>
                  <td className={`${s.cellMuted} ${s.cellIndent}`}>┗ 월세 세액공제<span className={s.cellSub}>위 금액에 포함</span></td>
                  <td className={`${s.cellMono} ${s.cellMuted}`}>{won(r.rentCredit)}원</td>
                </tr>
              )}
              <tr className={s.cellTotal}>
                <td><strong>= 결정세액</strong><span className={s.cellSub}>소득세</span></td>
                <td className={`${s.cellMono} ${s.cellAccent}`}><strong>{won(r.decidedIncomeTax)}원</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className={s.helpText}>
          <strong>표준세액공제 {won(STANDARD_TAX_CREDIT)}원</strong>은 건강·고용보험료 소득공제, 특별·월세 세액공제를 하나도 받지 않을 때만 적용됩니다. 두 경우를 모두 계산해 결정세액이 작은 쪽을 자동 적용합니다. 결정세액(소득세)에 지방소득세 {pct(LOCAL_TAX_RATE)}를 더한 값이 총 결정세액입니다.
        </p>
        <p className={s.helpText}>
          부양가족은 1인당 {manwon(PERSONAL_DEDUCTION)}만원 기본공제를 받습니다. 자녀세액공제(1명 {manwon(childTaxCredit(1))}만·2명 {manwon(childTaxCredit(2))}만원)는 {YEAR_END_TAX_YEAR}년 귀속부터 나이 기준이 {CHILD_RULE.minAge}세 이상{CHILD_RULE.excludeBirthYears.length > 0 && <>(단 {CHILD_RULE.excludeBirthYears.join('·')}년생 제외)</>}으로 올라, {CHILD_YEARS.from}~{CHILD_YEARS.to}년생 자녀만 받습니다. {CHILD_YEARS.to + 1}년 이후 출생 자녀는 &lsquo;그 밖의 자녀&rsquo;에 넣으면 기본공제와 카드 한도 가산만 반영됩니다. 자녀가 있으면 신용카드 공제 한도도 1인당 {manwon(CARD_CHILD_ADD_LOW)}만원(총급여 {manwon(CARD_LOW_GROSS_CUT)}만원 초과 {manwon(CARD_CHILD_ADD_HIGH)}만원), 최대 {CARD_CHILD_ADD_MAX_KIDS}명분까지 늘어납니다.
        </p>
      </div>

      {/* ── 절세 팁 (한계세율 기반) ── */}
      {((pensionHeadroom > 0 && pensionExtraRefund > 0) || r.usedStandard) && (
        <div className={s.card}>
          <span className={s.cardLabel}>막판 절세 팁</span>
          {pensionHeadroom > 0 && pensionExtraRefund > 0 && (
            <div className={s.tipBox}>
              연금저축·IRP를 <strong>{manwon(pensionHeadroom)}만원</strong> 더 넣으면(합산 한도 {manwon(PENSION_TOTAL_LIMIT)}만원까지) 세액공제율 {Math.round(pensionRate * 100)}% 적용으로 결정세액(지방세 포함)이 약 <strong>{won(pensionExtraRefund)}원</strong> 줄어 환급이 그만큼 늘 수 있습니다.
              {pensionTipCapped && <> 남은 결정세액이 적어 공제액 전부가 반영되지는 않으니, 이 금액만큼만 효과가 있다고 보세요.</>}
            </div>
          )}
          {r.usedStandard && (
            <div className={s.tipBox}>
              지금은 건강·고용보험료 소득공제와 특별·월세 세액공제를 받는 것보다 <strong>표준세액공제 {won(STANDARD_TAX_CREDIT)}원</strong>이 유리해 표준을 적용했습니다. 의료비·교육비·기부금·월세가 더 있으면 항목별 공제가 유리해지는 시점부터 환급이 늘어납니다.
            </div>
          )}
        </div>
      )}

      <a href="/tools/finance/salary" className={s.crossLink}>
        연봉 실수령액 계산기 → 매달 떼이는 세금·4대보험부터 확인
      </a>
    </div>
  )
}
