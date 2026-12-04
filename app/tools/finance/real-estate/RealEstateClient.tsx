/* eslint-disable react-hooks/preserve-manual-memoization */
'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useMemo, useState } from 'react'
import {
  calcHouseAcquisitionTax, calcNonHouseAcquisitionTax,
  HOUSE_SURCHARGE_PCT, NATIONAL_HOUSING_AREA_M2, LOW_VALUE_HOUSE_MAX_STD_VALUE,
} from '@/lib/krAcquisitionTax'
import { calcBrokerageFee, ppmToPct, OFFICETEL_FEE, OTHER_PROPERTY_FEE, type BrokerageProperty } from '@/lib/krBrokerageFee'
import styles from './real-estate.module.css'
import ResultBand from '@/components/ResultBand'

/* ─────────────────────────────────────────────────────────
 * 한국어 단위 포맷터: 12345670 → "1,234만 5,670원" / "1억 2,345만원" 형태
 * ───────────────────────────────────────────────────────── */
function fmtKRW(n: number): string {
  const v = Math.round(n)
  if (!Number.isFinite(v)) return '0원'
  const sign = v < 0 ? '-' : ''
  const abs = Math.abs(v)
  if (abs === 0) return '0원'

  const eok = Math.floor(abs / 100_000_000)
  const man = Math.floor((abs % 100_000_000) / 10_000)
  const won = abs % 10_000

  const parts: string[] = []
  if (eok > 0) parts.push(`${eok.toLocaleString('ko-KR')}억`)
  if (man > 0) parts.push(`${man.toLocaleString('ko-KR')}만`)
  if (won > 0 && eok === 0 && man === 0) parts.push(`${won.toLocaleString('ko-KR')}`)
  if (parts.length === 0) return '0원'
  return `${sign}${parts.join(' ')}원`
}

/* "12,345,000" 같은 콤마 문자열 → 숫자 */
function parseNum(s: string): number {
  const cleaned = s.replace(/[^0-9.-]/g, '')
  const v = Number(cleaned)
  return Number.isFinite(v) ? v : 0
}

/* 입력 표시용: 빈 문자열은 그대로 비워 두고, 그 외엔 천단위 콤마 표시 */
function displayDigits(s: string): string {
  if (s === '') return ''
  return parseNum(s).toLocaleString('ko-KR')
}

/* ─────────────────────────────────────────────────────────
 * 한국 취득세 자동 계산 — 단일 소스 lib/krAcquisitionTax.ts
 * (지방세법 §11·§13의2 + 지방교육세 + 농어촌특별세, 조정대상지역·주택 수·전용면적 반영)
 * ───────────────────────────────────────────────────────── */
type AcqTarget = 'house' | 'non'
const HOME_COUNT_OPTIONS: { n: number; label: string }[] = [
  { n: 1, label: '1주택' },
  { n: 2, label: '2주택' },
  { n: 3, label: '3주택' },
  { n: 4, label: '4주택+' },
]
const pctText = (v: number) => `${v.toLocaleString('ko-KR', { maximumFractionDigits: 3 })}%`

/* 매매 중개보수 상한 (한쪽, 부가세 별도) — 단일 소스 lib/krBrokerageFee.ts
 * 주택: 공인중개사법 시행규칙 §20① 별표 1 / 주거용 오피스텔(전용 85㎡ 이하·전용 부엌·화장실·목욕시설): §20④1호 별표 2 /
 * 상가·토지·주거용 요건 미충족 오피스텔: §20④2호 0.9% 이내 협의의 상한.
 * 취득세의 '비주거'(오피스텔 전부 포함)와 중개보수 분류가 달라 중개 대상은 따로 고른다.
 * 옛 하드코딩(주택 요율만)과 주택은 원 미만까지 같다(원 미만 버림) — tests/golden/brokerageFee.test.mts */
function calcBrokerFee(price: number, property: BrokerageProperty): number {
  return calcBrokerageFee({ deal: 'sale', property, amount: price }).maxFee
}
const BROKER_PROPERTY_OPTIONS: { id: BrokerageProperty; label: string }[] = [
  { id: 'house', label: '주택' },
  { id: 'officetel', label: '주거용 오피스텔' },
  { id: 'other', label: '상가·토지 등' },
]
const brokerPropertyHint = (p: BrokerageProperty): string =>
  p === 'house' ? '주택 상한요율'
    : p === 'officetel' ? `주거용 오피스텔 ${ppmToPct(OFFICETEL_FEE.saleRatePpm)}% 상한`
      : `상가·토지 등 ${ppmToPct(OTHER_PROPERTY_FEE.ratePpm)}% 상한`

/* ─────────────────────────────────────────────────────────
 * 메인 컴포넌트
 * ───────────────────────────────────────────────────────── */
export default function RealEstateClient() {
  /* ── 모드 ── */
  const [mode, setMode] = useState<'simple' | 'detail'>('simple')

  /* ── 매물 정보 (필수) ── */
  const [priceStr,   setPriceStr]   = useState('500000000')   // 5억
  const [salePriceStr, setSalePriceStr] = useState('700000000') // 7억
  const [holdMonths, setHoldMonths] = useState(12)

  /* ── 대출 ── */
  const [loanMode, setLoanMode] = useState<'amount' | 'ltv'>('ltv')
  const [loanStr, setLoanStr]   = useState('350000000')       // 3.5억
  const [ltv,     setLtv]       = useState(70)
  const [loanRate, setLoanRate] = useState(4.5)

  /* ── 취득세 ── */
  const [acqMode, setAcqMode] = useState<'auto' | 'manual'>('auto')
  const [acqTarget, setAcqTarget] = useState<AcqTarget>('house')
  const [homeCount, setHomeCount] = useState(1)          // 이번 취득 후 1세대 주택 수 (4 = 4주택 이상)
  const [adjusted, setAdjusted] = useState(false)        // 취득 주택이 조정대상지역
  const [over85, setOver85] = useState(false)            // 전용 85㎡ 초과 (농어촌특별세)
  const [tempTwoHomes, setTempTwoHomes] = useState(false) // 조정 2주택 중 일시적 2주택
  const [lowValueHouse, setLowValueHouse] = useState(false) // 시가표준액 1억(비수도권 2억) 이하(정비구역 외) → 중과 제외
  const [acqStr, setAcqStr] = useState('0')

  /* ── 중개수수료 ── */
  const [brokerMode, setBrokerMode] = useState<'auto' | 'manual'>('auto')
  const [brokerProp, setBrokerProp] = useState<BrokerageProperty>('house') // 취득 대상 토글과 연동하되 따로 바꿀 수 있음
  const [brokerBuyStr,  setBrokerBuyStr]  = useState('0')
  const [brokerSellStr, setBrokerSellStr] = useState('0')

  /* ── 상세 모드: 추가 비용 ── */
  const [legalFeeStr,   setLegalFeeStr]   = useState('600000')
  const [interiorStr,   setInteriorStr]   = useState('0')
  const [relocateStr,   setRelocateStr]   = useState('0')
  const [earlyMode,     setEarlyMode]     = useState<'auto' | 'manual'>('manual')
  const [earlyStr,      setEarlyStr]      = useState('0')

  /* ── 상세 모드: 임대 ── */
  type RentType = 'monthly' | 'jeonse' | 'half' | 'self'
  const [rentType, setRentType] = useState<RentType>('self')
  const [depositStr,  setDepositStr]  = useState('0')
  const [monthlyRentStr, setMonthlyRentStr] = useState('0')
  const [rentMonthsCustom, setRentMonthsCustom] = useState<number | null>(null)
  const [vacancyMonths, setVacancyMonths] = useState(0)
  const [maintenancePayer, setMaintenancePayer] = useState<'tenant' | 'landlord'>('tenant')
  const [maintenanceStr, setMaintenanceStr] = useState('0')

  /* ── 상세 모드: 기타 비용 (자유 3행) ── */
  const [other1Name, setOther1Name] = useState('')
  const [other1Str,  setOther1Str]  = useState('0')
  const [other2Name, setOther2Name] = useState('')
  const [other2Str,  setOther2Str]  = useState('0')
  const [other3Name, setOther3Name] = useState('')
  const [other3Str,  setOther3Str]  = useState('0')

  /* 복사 피드백 */
  const [copied, setCopied] = useState(false)

  /* ─── 파생값 ─── */
  const price     = parseNum(priceStr)
  const salePrice = parseNum(salePriceStr)
  const loan      = loanMode === 'amount' ? parseNum(loanStr) : (price * ltv) / 100
  // 중과 대상 조합(조정 2주택+ · 비조정 3주택+)일 때만 저가주택 중과 제외 체크가 의미 있음
  const surchargeCombo = adjusted ? homeCount >= 2 : homeCount >= 3
  const acqBreakdown = acqTarget === 'non'
    ? calcNonHouseAcquisitionTax(price)
    : calcHouseAcquisitionTax({
        price, homeCount, adjusted, over85, temporaryTwoHomes: tempTwoHomes,
        lowValueHouse: surchargeCombo && lowValueHouse,
      })
  const acqTaxAuto = acqBreakdown.total   // 취득세 + 지방교육세 + 농어촌특별세
  const acqTax    = acqMode === 'auto' ? acqTaxAuto : parseNum(acqStr)
  const brokerBuyAuto  = calcBrokerFee(price, brokerProp)
  const brokerSellAuto = calcBrokerFee(salePrice, brokerProp)
  const brokerBuy  = brokerMode === 'auto' ? brokerBuyAuto  : parseNum(brokerBuyStr)
  const brokerSell = brokerMode === 'auto' ? brokerSellAuto : parseNum(brokerSellStr)

  const legalFee  = mode === 'detail' ? parseNum(legalFeeStr) : 600_000
  const interior  = mode === 'detail' ? parseNum(interiorStr) : 0
  const relocate  = mode === 'detail' ? parseNum(relocateStr) : 0

  /* 대출 이자: 보유 기간 내내 원금 상환 없이 이자만 납부한다고 단순 가정 (이자만 납부) */
  const totalInterest = (loan * (loanRate / 100) * holdMonths) / 12

  /* 중도상환 수수료: 보통 3년(36개월) 면제기간 내 상환 시 잔존기간 비례로 부과, 3년 후 0
   *  (이자만 납부 가정 → 잔여원금 = 대출 원금) */
  const earlyFeeAuto = loan * 0.012 * Math.max(0, 36 - holdMonths) / 36
  const earlyFee = mode === 'detail'
    ? (earlyMode === 'auto' ? earlyFeeAuto : parseNum(earlyStr))
    : 0

  /* 임대 수익 */
  // 보증금은 임대 중일 때만 자기자본에서 차감 ('자가'로 바꾸면 숨겨진 입력값이 남아 ROE가 과대되던 문제)
  const deposit       = mode === 'detail' && rentType !== 'self' ? parseNum(depositStr) : 0
  const monthlyRent   = mode === 'detail' ? parseNum(monthlyRentStr) : 0
  const rentMonths    = mode === 'detail'
    ? (rentMonthsCustom !== null ? rentMonthsCustom : holdMonths)
    : 0
  const landlordMaint = mode === 'detail' && maintenancePayer === 'landlord'
    ? parseNum(maintenanceStr)
    : 0
  const rentalIncome  = mode === 'detail' && rentType !== 'self'
    ? (monthlyRent * Math.max(0, rentMonths - vacancyMonths)) - (landlordMaint * rentMonths)
    : 0

  /* 기타 비용 합계 */
  const otherCosts = mode === 'detail'
    ? parseNum(other1Str) + parseNum(other2Str) + parseNum(other3Str)
    : 0

  /* 초기 자기자본 — 보증금·대출이 매입가+비용을 모두 충당하면 0 이하가 되어 ROE 산정 불가 */
  const upfrontCost = acqTax + brokerBuy + legalFee + interior + relocate
  const initialInvestment = price - loan + upfrontCost - deposit
  const equityPositive = initialInvestment > 0

  /* 총 비용 */
  const totalCost = upfrontCost + totalInterest + brokerSell + earlyFee + otherCosts

  /* 세전 순수익 */
  const profitBeforeTax = (salePrice - price) + rentalIncome - totalCost

  /* 자기자본 수익률 (ROE) — 자기자본 0 이하면 측정 불가(NaN) */
  const roe = equityPositive ? (profitBeforeTax / initialInvestment) * 100 : NaN

  /* 연환산 ROE */
  const annualizedROE = equityPositive && holdMonths > 0 ? (roe / holdMonths) * 12 : NaN

  /* ROE 표시 헬퍼 — 측정 불가 시 텍스트 */
  const fmtPct = (v: number) => Number.isFinite(v) ? `${v.toFixed(1)}%` : '측정 불가'

  /* 월 환산 수익 */
  const monthlyProfit = holdMonths > 0 ? profitBeforeTax / holdMonths : 0

  /* 손익분기 매도가 */
  const breakEvenPrice = price + totalCost - rentalIncome

  /* ─── 매도 시나리오 ─── */
  const scenarios = useMemo(() => {
    const buildScenario = (sp: number) => {
      const bSell = brokerMode === 'auto' ? calcBrokerFee(sp, brokerProp) : brokerSell
      const cost  = upfrontCost + totalInterest + bSell + earlyFee + otherCosts
      const profit = (sp - price) + rentalIncome - cost
      const roe_ = equityPositive ? (profit / initialInvestment) * 100 : NaN
      return { price: sp, profit, roe: roe_ }
    }
    return {
      conservative: buildScenario(salePrice * 0.9),
      base:         buildScenario(salePrice),
      optimistic:   buildScenario(salePrice * 1.1),
    }
  }, [salePrice, price, brokerMode, brokerSell, brokerProp, upfrontCost, totalInterest, earlyFee, otherCosts, rentalIncome, initialInvestment, equityPositive])

  /* ─── 전액 현금 매수 시 비교 ─── */
  const allCashCompare = useMemo(() => {
    // 중개수수료는 레버리지 경우와 동일 기준 사용 (사용자 직접 입력값 포함)
    const cashUpfront = acqTax + brokerBuy + legalFee + interior + relocate
    const cashCost = cashUpfront + brokerSell + otherCosts
    // 임대수익도 동일하게 적용 (전액현금이라 보증금 없음)
    const cashProfit = (salePrice - price) + (rentType !== 'self' ? monthlyRent * Math.max(0, rentMonths - vacancyMonths) - landlordMaint * rentMonths : 0) - cashCost
    const cashEquity = price + cashUpfront
    const cashROE = (cashProfit / cashEquity) * 100
    return {
      equity: cashEquity,
      profit: cashProfit,
      roe:    cashROE,
    }
  }, [price, salePrice, acqTax, brokerBuy, brokerSell, legalFee, interior, relocate, otherCosts, rentType, monthlyRent, rentMonths, vacancyMonths, landlordMaint])

  const leverageMultiplier = equityPositive && allCashCompare.roe !== 0
    ? Math.abs(roe / allCashCompare.roe)
    : 0

  const isLoss = profitBeforeTax < 0
  const belowBreakEven = salePrice < breakEvenPrice

  /* ─── 결과 복사 ─── */
  function handleCopy() {
    const txt = [
      '── 부동산 투자 수익률 시뮬레이션 ──',
      `매입가: ${fmtKRW(price)} / 매도가: ${fmtKRW(salePrice)} (${holdMonths}개월 보유)`,
      `대출: ${fmtKRW(loan)} (${loanRate}%)`,
      `세전 수익: ${profitBeforeTax >= 0 ? '+' : ''}${fmtKRW(profitBeforeTax)}`,
      `자기자본 수익률: ${fmtPct(roe)}`,
      `연환산: ${fmtPct(annualizedROE)}`,
      'youtil.kr/tools/finance/real-estate',
    ].join('\n')
    navigator.clipboard?.writeText(txt).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    })
  }

  /* ─── 한국어 단위 표기 헬퍼 (입력 즉시 표시) ─── */
  function inlineKRW(v: number, accent = false) {
    if (v <= 0) return null
    return (
      <p className={accent ? styles.koreanLabel : styles.koreanLabelMuted}>
        약 {fmtKRW(v)}
      </p>
    )
  }

  return (
    <div className={styles.wrap}>

      {/* 면책 ─ 최상단 */}
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/salary', label: '연봉 실수령액' },
          { href: '/tools/finance/loan', label: '대출이자 계산기' },
          { href: '/tools/finance/compound', label: '복리 계산기' }
        ]}
        sources={[
          { label: '국토교통부 실거래가', href: 'https://rt.molit.go.kr' },
          { label: '한국부동산원', href: 'https://www.reb.or.kr' },
        ]}
      >
        본 계산기는 단순 시뮬레이션이며 투자 권유가 아닙니다.
      </Disclaimer>

      {/* ── 모드 토글 ── */}
      <div className={styles.modeToggle} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'simple'}
          className={`${styles.modeBtn} ${mode === 'simple' ? styles.modeActive : ''}`}
          onClick={() => setMode('simple')}
        >
          간단 모드
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'detail'}
          className={`${styles.modeBtn} ${mode === 'detail' ? styles.modeActive : ''}`}
          onClick={() => setMode('detail')}
        >
          상세 모드
        </button>
      </div>

      {/* ── 매물 정보 카드 ── */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          <span>매물 정보</span>
        </div>

        <div className={styles.fieldHead}>
          <label htmlFor="re-price" className={styles.subLabel}>매입가</label>
          {price > 0 && <span className={styles.headVal}>약 <b>{fmtKRW(price)}</b></span>}
        </div>
        <div className={styles.inputRow}>
          <input id="re-price"
            className={styles.numInput}
            type="text"
            inputMode="numeric"
            value={displayDigits(priceStr)}
            onChange={e => setPriceStr(e.target.value.replace(/[^0-9]/g, ''))}
          />
          <span className={styles.unit}>원</span>
        </div>

        <div className={`${styles.fieldHead} ${styles.fieldGap}`}>
          <label htmlFor="re-sale-price" className={styles.subLabel}>매도 예상가</label>
          {salePrice > 0 && <span className={styles.headVal}>약 <b>{fmtKRW(salePrice)}</b></span>}
        </div>
        <div className={styles.inputRow}>
          <input id="re-sale-price"
            className={styles.numInput}
            type="text"
            inputMode="numeric"
            value={displayDigits(salePriceStr)}
            onChange={e => setSalePriceStr(e.target.value.replace(/[^0-9]/g, ''))}
          />
          <span className={styles.unit}>원</span>
        </div>

        <label htmlFor="re-hold-months" className={`${styles.subLabel} ${styles.fieldGap}`}>보유 기간 (개월)</label>
        <div className={styles.holdRow}>
        <div className={styles.inputRow}>
          <input id="re-hold-months"
            className={styles.numInput}
            type="number" inputMode="decimal"
            min={1}
            max={600}
            value={holdMonths}
            onChange={e => setHoldMonths(Math.max(1, Number(e.target.value) || 1))}
            style={{ maxWidth: 140 }}
          />
          <span className={styles.unit}>개월</span>
        </div>
        <div className={styles.holdPills} role="group" aria-label="보유 기간 빠른 선택 (개월)">
          {[12, 24, 36, 60].map(m => (
            <button
              key={m}
              type="button"
              aria-pressed={holdMonths === m}
              aria-label={`${m}개월`}
              className={`${styles.pill} ${holdMonths === m ? styles.pillActive : ''}`}
              onClick={() => setHoldMonths(m)}
            >
              {m}
            </button>
          ))}
        </div>
        </div>
        <div className={styles.sliderRow}>
          <input
            className={styles.slider}
            type="range"
            aria-label="보유 기간 (개월) 슬라이더"
            min={1}
            max={120}
            value={Math.min(120, holdMonths)}
            onChange={e => setHoldMonths(Number(e.target.value))}
          />
        </div>
      </div>

      {/* ── 대출 카드 ── */}
      <div className={styles.card}>
        <div className={`${styles.cardLabel} ${styles.cardLabelCtl}`}>
          <span>대출 <span className={styles.cardLabelHint}>이자만 납부 가정</span></span>
          <div className={styles.miniToggle} role="group" aria-label="대출 입력 방식">
          <button type="button" aria-pressed={loanMode === 'ltv'} className={`${styles.miniBtn} ${loanMode === 'ltv' ? styles.miniActive : ''}`} onClick={() => setLoanMode('ltv')}>LTV(%)</button>
          <button type="button" aria-pressed={loanMode === 'amount'} className={`${styles.miniBtn} ${loanMode === 'amount' ? styles.miniActive : ''}`} onClick={() => setLoanMode('amount')}>직접 금액</button>
          </div>
        </div>

        {loanMode === 'ltv' ? (
          <>
            <div className={styles.fieldHead}>
              <label htmlFor="re-ltv" className={styles.subLabel}>LTV (%)</label>
              <span className={styles.headVal}>대출금 <b>{fmtKRW(loan)}</b></span>
            </div>
            <div className={styles.inputRow}>
              <input id="re-ltv"
                className={styles.numInput}
                type="number" inputMode="decimal"
                min={0}
                max={100}
                aria-label="LTV (%)"
                value={ltv}
                onChange={e => setLtv(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                style={{ maxWidth: 140 }}
              />
              <span className={styles.unit}>%</span>
            </div>
            <div className={styles.ltvGrid} role="group" aria-label="LTV 빠른 선택">
              {[
                { v: 0,  label: '0% (현금)', cls: styles.ltvCash },
                { v: 40, label: '40%',        cls: styles.ltvNormal },
                { v: 50, label: '50%',        cls: styles.ltvNormal },
                { v: 60, label: '60%',        cls: styles.ltvNormal },
                { v: 70, label: '70%',        cls: styles.ltvHigh },
                { v: 80, label: '80%',        cls: styles.ltvHigh },
              ].map(p => (
                <button
                  key={p.v}
                  type="button"
                  aria-pressed={ltv === p.v}
                  className={`${styles.ltvBtn} ${p.cls} ${ltv === p.v ? styles.ltvActive : ''}`}
                  onClick={() => setLtv(p.v)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className={styles.fieldHead}>
              <label htmlFor="re-loan-amount" className={styles.subLabel}>대출 금액</label>
              {parseNum(loanStr) > 0 && <span className={styles.headVal}>약 <b>{fmtKRW(parseNum(loanStr))}</b></span>}
            </div>
            <div className={styles.inputRow}>
              <input id="re-loan-amount"
                className={styles.numInput}
                type="text"
                inputMode="numeric"
                aria-label="대출 금액 (원)"
                value={displayDigits(loanStr)}
                onChange={e => setLoanStr(e.target.value.replace(/[^0-9]/g, ''))}
              />
              <span className={styles.unit}>원</span>
            </div>
          </>
        )}

        <div className={`${styles.fieldHead} ${styles.fieldGap}`}>
          <label htmlFor="re-loan-rate" className={styles.subLabel}>대출 금리 (%/년)</label>
          <span className={styles.headVal}>{holdMonths}개월 누적 이자 <b>{fmtKRW(totalInterest)}</b></span>
        </div>
        <div className={styles.inputRow}>
          <input id="re-loan-rate"
            className={styles.smallInput}
            type="number" inputMode="decimal"
            step="0.1"
            min={0}
            value={loanRate}
            onChange={e => setLoanRate(Math.max(0, Number(e.target.value) || 0))}
          />
          <span className={styles.unit}>%</span>
        </div>
      </div>

      {/* ── 취득세 카드 ── */}
      <div className={styles.card}>
        <div className={`${styles.cardLabel} ${styles.cardLabelCtl}`}>
          <span>취득세</span>
          <div className={styles.miniToggle} role="group" aria-label="취득세 입력 방식">
            <button type="button" aria-pressed={acqMode === 'auto'} className={`${styles.miniBtn} ${acqMode === 'auto' ? styles.miniActive : ''}`} onClick={() => setAcqMode('auto')}>자동 계산</button>
            <button type="button" aria-pressed={acqMode === 'manual'} className={`${styles.miniBtn} ${acqMode === 'manual' ? styles.miniActive : ''}`} onClick={() => setAcqMode('manual')}>직접 입력</button>
          </div>
        </div>

        {acqMode === 'auto' ? (
          <>
            <div className={styles.acqGroup}>
              <span className={styles.subLabel}>취득 대상</span>
              <div className={`${styles.toggleGrid2} ${styles.targetGrid}`} role="group" aria-label="취득 대상">
                {([
                  { id: 'house', label: '주택' },
                  { id: 'non',   label: '비주거 (상가·오피스텔·토지)' },
                ] as const).map(o => (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={acqTarget === o.id}
                    className={`${styles.toggleBtn} ${acqTarget === o.id ? styles.toggleActive : ''}`}
                    onClick={() => {
                      setAcqTarget(o.id)
                      // 중개 대상 연동: 주택 → 주택, 비주거 → (주택이었다면) 상가·토지 등. 주거용 오피스텔 선택은 유지
                      setBrokerProp(p => (o.id === 'house' ? 'house' : p === 'house' ? 'other' : p))
                    }}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            {acqTarget === 'house' && (
              <>
                <div className={styles.acqGroup}>
                  <span className={styles.subLabel}>취득 후 세대 보유 주택 수 (이번 주택 포함)</span>
                  <div className={`${styles.toggleGrid4} ${styles.oneRow4}`} role="group" aria-label="취득 후 주택 수">
                    {HOME_COUNT_OPTIONS.map(o => (
                      <button
                        key={o.n}
                        type="button"
                        aria-pressed={homeCount === o.n}
                        className={`${styles.toggleBtn} ${homeCount === o.n ? styles.toggleActive : ''}`}
                        onClick={() => setHomeCount(o.n)}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.inlineGroup} role="group" aria-label="취득 주택 소재지">
                  <span className={styles.inlineLabel} aria-hidden="true">소재지</span>
                  {[
                    { v: false, label: '비조정지역' },
                    { v: true,  label: '조정대상지역' },
                  ].map(o => (
                    <button
                      key={o.label}
                      type="button"
                      aria-pressed={adjusted === o.v}
                      className={`${styles.toggleBtn} ${adjusted === o.v ? styles.toggleActive : ''}`}
                      onClick={() => setAdjusted(o.v)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>

                <div className={styles.inlineGroup} role="group" aria-label="전용면적">
                  <span className={styles.inlineLabel} aria-hidden="true">전용면적</span>
                  {[
                    { v: false, label: `${NATIONAL_HOUSING_AREA_M2}㎡ 이하` },
                    { v: true,  label: `${NATIONAL_HOUSING_AREA_M2}㎡ 초과` },
                  ].map(o => (
                    <button
                      key={o.label}
                      type="button"
                      aria-pressed={over85 === o.v}
                      className={`${styles.toggleBtn} ${over85 === o.v ? styles.toggleActive : ''}`}
                      onClick={() => setOver85(o.v)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>

                {surchargeCombo && (
                  <div className={styles.acqCheck}>
                    <input
                      id="re-low-value-house"
                      type="checkbox"
                      checked={lowValueHouse}
                      onChange={e => setLowValueHouse(e.target.checked)}
                    />
                    <label htmlFor="re-low-value-house">
                      시가표준액(공시가격) {LOW_VALUE_HOUSE_MAX_STD_VALUE.capital / 100_000_000}억원 이하 주택 (비수도권은 {LOW_VALUE_HOUSE_MAX_STD_VALUE.nonCapital / 100_000_000}억원 이하, 정비구역 외) → 중과 대신 표준세율
                    </label>
                  </div>
                )}

                {homeCount === 2 && adjusted && (
                  <div className={styles.acqCheck}>
                    <input
                      id="re-temp-two-homes"
                      type="checkbox"
                      checked={tempTwoHomes}
                      onChange={e => setTempTwoHomes(e.target.checked)}
                    />
                    <label htmlFor="re-temp-two-homes">
                      일시적 2주택 (종전 주택을 처분기한 내 매도 예정 → {HOUSE_SURCHARGE_PCT.two}% 중과 대신 표준세율)
                    </label>
                  </div>
                )}
              </>
            )}

            <div className={styles.autoResult} style={{ marginTop: 12 }}>
              <span>자동 산정 취득세 합계</span>
              <strong>{fmtKRW(acqTaxAuto)}</strong>
            </div>
            <p className={styles.acqDetail}>
              {acqBreakdown.label} · 취득세 {fmtKRW(acqBreakdown.acquisitionTax)}({pctText(acqBreakdown.acquisitionRate)})
              {' + '}지방교육세 {fmtKRW(acqBreakdown.educationTax)}({pctText(acqBreakdown.educationRate)})
              {' + '}농어촌특별세 {acqBreakdown.ruralTax > 0 ? `${fmtKRW(acqBreakdown.ruralTax)}(${pctText(acqBreakdown.ruralRate)})` : '비과세'}
              {' = '}실효 <strong>{pctText(acqBreakdown.totalRate)}</strong>
            </p>
          </>
        ) : (
          <>
            <div className={styles.inputRow}>
              <input
                className={styles.numInput}
                type="text"
                inputMode="numeric"
                aria-label="취득세 합계 직접 입력 (원)"
                value={displayDigits(acqStr)}
                onChange={e => setAcqStr(e.target.value.replace(/[^0-9]/g, ''))}
              />
              <span className={styles.unit}>원</span>
            </div>
            <p className={styles.acqDetail}>지방교육세·농어촌특별세까지 더한 합계</p>
          </>
        )}
      </div>

      {/* ── 중개수수료 카드 ── */}
      <div className={styles.card}>
        <div className={`${styles.cardLabel} ${styles.cardLabelCtl}`}>
          <span>중개수수료</span>
          <div className={styles.miniToggle} role="group" aria-label="중개수수료 입력 방식">
            <button type="button" aria-pressed={brokerMode === 'auto'} className={`${styles.miniBtn} ${brokerMode === 'auto' ? styles.miniActive : ''}`} onClick={() => setBrokerMode('auto')}>자동 계산</button>
            <button type="button" aria-pressed={brokerMode === 'manual'} className={`${styles.miniBtn} ${brokerMode === 'manual' ? styles.miniActive : ''}`} onClick={() => setBrokerMode('manual')}>직접 입력</button>
          </div>
        </div>

        {brokerMode === 'auto' ? (
          <>
            <div className={styles.acqGroup}>
              <div className={styles.fieldHead}>
                <span className={styles.subLabel}>중개 대상</span>
                <span className={styles.headNote}>{brokerPropertyHint(brokerProp)} · 매수·매도 별도</span>
              </div>
              <div className={styles.toggleGrid3} role="group" aria-label="중개 대상">
                {BROKER_PROPERTY_OPTIONS.map(o => (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={brokerProp === o.id}
                    className={`${styles.toggleBtn} ${brokerProp === o.id ? styles.toggleActive : ''}`}
                    onClick={() => setBrokerProp(o.id)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {brokerProp === 'officetel' && (
                <p className={styles.acqDetail}>
                  전용 {OFFICETEL_FEE.maxAreaM2}㎡ 이하이고 전용 입식 부엌·수세식 화장실·목욕시설을 모두 갖춘 오피스텔만 해당합니다. 하나라도 빠지면 &lsquo;상가·토지 등&rsquo;을 고르세요.
                </p>
              )}
            </div>
            <div className={styles.autoPair}>
              <div className={styles.autoResult}>
                <span>매수 중개수수료</span>
                <strong>{fmtKRW(brokerBuyAuto)}</strong>
              </div>
              <div className={styles.autoResult}>
                <span>매도 중개수수료</span>
                <strong>{fmtKRW(brokerSellAuto)}</strong>
              </div>
            </div>
          </>
        ) : (
          <>
            <label htmlFor="re-broker-buy" className={styles.subLabel}>매수 중개수수료</label>
            <div className={styles.inputRow}>
              <input id="re-broker-buy"
                className={styles.smallInput}
                type="text"
                inputMode="numeric"
                value={displayDigits(brokerBuyStr)}
                onChange={e => setBrokerBuyStr(e.target.value.replace(/[^0-9]/g, ''))}
              />
              <span className={styles.unit}>원</span>
            </div>
            <div style={{ height: 10 }} />
            <label htmlFor="re-broker-sell" className={styles.subLabel}>매도 중개수수료</label>
            <div className={styles.inputRow}>
              <input id="re-broker-sell"
                className={styles.smallInput}
                type="text"
                inputMode="numeric"
                value={displayDigits(brokerSellStr)}
                onChange={e => setBrokerSellStr(e.target.value.replace(/[^0-9]/g, ''))}
              />
              <span className={styles.unit}>원</span>
            </div>
          </>
        )}
      </div>

      {/* ─── 상세 모드 카드들 ─── */}
      {mode === 'detail' && (
        <>
          {/* 추가 비용 */}
          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span>추가 비용</span>
              <span className={styles.cardLabelHint}>법무·인테리어·중도상환</span>
            </div>

            <label htmlFor="re-legal-fee" className={styles.subLabel}>법무비 (등기비)</label>
            <div className={styles.inputRow}>
              <input id="re-legal-fee" className={styles.smallInput} type="text" inputMode="numeric" value={displayDigits(legalFeeStr)} onChange={e => setLegalFeeStr(e.target.value.replace(/[^0-9]/g, ''))} />
              <span className={styles.unit}>원</span>
            </div>

            <div style={{ height: 10 }} />
            <label htmlFor="re-interior" className={styles.subLabel}>인테리어 비용</label>
            <div className={styles.inputRow}>
              <input id="re-interior" className={styles.smallInput} type="text" inputMode="numeric" value={displayDigits(interiorStr)} onChange={e => setInteriorStr(e.target.value.replace(/[^0-9]/g, ''))} />
              <span className={styles.unit}>원</span>
            </div>

            <div style={{ height: 10 }} />
            <label htmlFor="re-relocate" className={styles.subLabel}>명도비</label>
            <div className={styles.inputRow}>
              <input id="re-relocate" className={styles.smallInput} type="text" inputMode="numeric" value={displayDigits(relocateStr)} onChange={e => setRelocateStr(e.target.value.replace(/[^0-9]/g, ''))} />
              <span className={styles.unit}>원</span>
            </div>

            <div style={{ height: 12 }} />
            <span className={styles.subLabel}>중도상환 수수료</span>
            <div className={styles.miniToggle} role="group" aria-label="중도상환 수수료 입력 방식">
              <button type="button" aria-pressed={earlyMode === 'manual'} className={`${styles.miniBtn} ${earlyMode === 'manual' ? styles.miniActive : ''}`} onClick={() => setEarlyMode('manual')}>직접 입력</button>
              <button type="button" aria-pressed={earlyMode === 'auto'} className={`${styles.miniBtn} ${earlyMode === 'auto' ? styles.miniActive : ''}`} onClick={() => setEarlyMode('auto')}>자동 (3년 잔존 비례)</button>
            </div>
            {earlyMode === 'manual' ? (
              <div className={styles.inputRow}>
                <input className={styles.smallInput} type="text" inputMode="numeric" aria-label="중도상환 수수료 (원)" value={displayDigits(earlyStr)} onChange={e => setEarlyStr(e.target.value.replace(/[^0-9]/g, ''))} />
                <span className={styles.unit}>원</span>
              </div>
            ) : (
              <div className={styles.autoResult}>
                <span>자동 산정 (3년 면제기간 잔존 비례, 3년 후 0)</span>
                <strong>{fmtKRW(earlyFeeAuto)}</strong>
              </div>
            )}
          </div>

          {/* 임대 수익 */}
          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span>임대 수익</span>
              <span className={styles.cardLabelHint}>월세·전세·자가</span>
            </div>

            <span className={styles.subLabel}>임대 형태</span>
            <div className={styles.toggleGrid4} role="group" aria-label="임대 형태">
              {[
                { id: 'monthly', label: '월세' },
                { id: 'jeonse',  label: '전세' },
                { id: 'half',    label: '반전세' },
                { id: 'self',    label: '자가' },
              ].map(o => (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={rentType === o.id}
                  className={`${styles.toggleBtn} ${rentType === o.id ? styles.toggleActive : ''}`}
                  onClick={() => setRentType(o.id as RentType)}
                >
                  {o.label}
                </button>
              ))}
            </div>

            {rentType !== 'self' && (
              <>
                <div style={{ height: 14 }} />
                <label htmlFor="re-deposit" className={styles.subLabel}>임대보증금</label>
                <div className={styles.inputRow}>
                  <input id="re-deposit" className={styles.smallInput} type="text" inputMode="numeric" value={displayDigits(depositStr)} onChange={e => setDepositStr(e.target.value.replace(/[^0-9]/g, ''))} />
                  <span className={styles.unit}>원</span>
                </div>
                {inlineKRW(parseNum(depositStr))}

                <div style={{ height: 10 }} />
                <label htmlFor="re-monthly-rent" className={styles.subLabel}>월세</label>
                <div className={styles.inputRow}>
                  <input id="re-monthly-rent" className={styles.smallInput} type="text" inputMode="numeric" value={displayDigits(monthlyRentStr)} onChange={e => setMonthlyRentStr(e.target.value.replace(/[^0-9]/g, ''))} />
                  <span className={styles.unit}>원/월</span>
                </div>

                <div style={{ height: 10 }} />
                <label htmlFor="re-rent-months" className={styles.subLabel}>임대 기간 (개월) — 비워두면 보유 기간과 동일</label>
                <div className={styles.inputRow}>
                  <input id="re-rent-months"
                    className={styles.smallInput}
                    type="number" inputMode="decimal"
                    min={0}
                    placeholder={String(holdMonths)}
                    value={rentMonthsCustom ?? ''}
                    onChange={e => {
                      const v = e.target.value
                      setRentMonthsCustom(v === '' ? null : Math.max(0, Number(v) || 0))
                    }}
                  />
                  <span className={styles.unit}>개월</span>
                </div>

                <div style={{ height: 10 }} />
                <label htmlFor="re-vacancy" className={styles.subLabel}>공실 기간 (개월)</label>
                <div className={styles.inputRow}>
                  <input id="re-vacancy"
                    className={styles.smallInput}
                    type="number" inputMode="decimal"
                    min={0}
                    value={vacancyMonths}
                    onChange={e => setVacancyMonths(Math.max(0, Number(e.target.value) || 0))}
                  />
                  <span className={styles.unit}>개월</span>
                </div>

                <div style={{ height: 12 }} />
                <span className={styles.subLabel}>관리비 부담 주체</span>
                <div className={styles.toggleGrid4} style={{ gridTemplateColumns: '1fr 1fr' }} role="group" aria-label="관리비 부담 주체">
                  <button type="button" aria-pressed={maintenancePayer === 'tenant'} className={`${styles.toggleBtn} ${maintenancePayer === 'tenant' ? styles.toggleActive : ''}`} onClick={() => setMaintenancePayer('tenant')}>임차인</button>
                  <button type="button" aria-pressed={maintenancePayer === 'landlord'} className={`${styles.toggleBtn} ${maintenancePayer === 'landlord' ? styles.toggleActive : ''}`} onClick={() => setMaintenancePayer('landlord')}>임대인</button>
                </div>
                {maintenancePayer === 'landlord' && (
                  <>
                    <div style={{ height: 10 }} />
                    <label htmlFor="re-maintenance" className={styles.subLabel}>월 관리비 (임대인 부담)</label>
                    <div className={styles.inputRow}>
                      <input id="re-maintenance" className={styles.smallInput} type="text" inputMode="numeric" value={displayDigits(maintenanceStr)} onChange={e => setMaintenanceStr(e.target.value.replace(/[^0-9]/g, ''))} />
                      <span className={styles.unit}>원/월</span>
                    </div>
                  </>
                )}

                <div className={styles.autoResult} style={{ marginTop: 12 }}>
                  <span>임대 수익 합계</span>
                  <strong>{fmtKRW(rentalIncome)}</strong>
                </div>
              </>
            )}
          </div>

          {/* 기타 비용 */}
          <div className={styles.card}>
            <div className={styles.cardLabel}>
              <span>기타 비용 (자유 입력)</span>
              <span className={styles.cardLabelHint}>최대 3개</span>
            </div>
            {[
              [other1Name, setOther1Name, other1Str, setOther1Str] as const,
              [other2Name, setOther2Name, other2Str, setOther2Str] as const,
              [other3Name, setOther3Name, other3Str, setOther3Str] as const,
            ].map(([n, sn, v, sv], i) => (
              <div key={i} className={styles.otherRow}>
                <input
                  className={styles.otherName}
                  type="text"
                  placeholder={`항목명 ${i + 1}`}
                  aria-label={`기타 비용 ${i + 1} 항목명`}
                  value={n}
                  onChange={e => sn(e.target.value)}
                />
                <input
                  className={styles.smallInput}
                  type="text"
                  inputMode="numeric"
                  placeholder="금액"
                  aria-label={`기타 비용 ${i + 1} 금액 (원)`}
                  value={v === '0' ? '' : displayDigits(v)}
                  onChange={e => sv(e.target.value.replace(/[^0-9]/g, ''))}
                />
              </div>
            ))}
          </div>
        </>
      )}

      {/* ─────────────────────────── 결과 ─────────────────────────── */}

      {price <= 0 ? (
        <div className={styles.hero} role="status">
          <p className={styles.heroLead}>매입가를 입력하면 수익률을 계산합니다</p>
        </div>
      ) : (<>
      {/* 손실 경고 (손익분기 미달 시) */}
      {belowBreakEven && (
        <div className={styles.lossWarn}>
          <span>
            <strong>현재 입력 매도가는 손익분기({fmtKRW(breakEvenPrice)})를 밑돕니다.</strong> 모든 거래 비용을 회수하지 못해 손실이 발생합니다. 매도가·보유 기간·대출 조건을 다시 살펴보세요.
          </span>
        </div>
      )}

      {/* 자기자본 0 이하 경고 (ROE 산정 불가) */}
      {!equityPositive && (
        <div className={styles.lossWarn}>
          <span>
            <strong>자기자본이 0 이하입니다.</strong> 보증금·대출이 매입가와 비용을 모두 충당하는 구조(무피·역전세성 갭투자)라 자기자본 수익률(ROE)을 산정할 수 없습니다. 절대 수익과 위험(보증금 반환·역전세)을 기준으로 판단하세요.
          </span>
        </div>
      )}

      {/* 히어로 — 세전 수익 */}
      <ResultBand>
        <div className={`${styles.hero} ui-receipt`} role="status">
          <p className={styles.heroLead}>예상 세전 수익</p>
          <p className={`${styles.heroNum} ${isLoss ? styles.heroNumLoss : ''}`}>
            {profitBeforeTax >= 0 ? '+' : ''}<RollingNumber value={fmtKRW(profitBeforeTax)} wrap />
          </p>
          <p className={styles.heroSub}>
            매입 {fmtKRW(price)} → 매도 {fmtKRW(salePrice)} · {holdMonths}개월 보유
          </p>
        </div>
      </ResultBand>

      {/* 핵심 KPI 3개 */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>자기자본 수익률 (ROE)</div>
          <div className={`${styles.kpiValue} ${isLoss ? styles.kpiValueNeg : styles.kpiValueAccent}`}>
            {fmtPct(roe)}
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>연환산 수익률</div>
          <div className={`${styles.kpiValue} ${isLoss ? styles.kpiValueNeg : styles.kpiValueAccent}`}>
            {fmtPct(annualizedROE)}
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>총 자기자본</div>
          <div className={styles.kpiValue}>{fmtKRW(initialInvestment)}</div>
        </div>
      </div>

      {/* 비용 breakdown */}
      <div className={styles.card}>
        <div className={styles.cardLabel}><span>비용 Breakdown</span></div>
        <table className={styles.breakdownTable}>
          <tbody>
            <tr><td>매입가</td><td>{fmtKRW(price)}</td></tr>
            <tr><td>취득세(교육세·농특세 포함)</td><td>{fmtKRW(acqTax)}</td></tr>
            <tr><td>법무비 (등기비)</td><td>{fmtKRW(legalFee)}</td></tr>
            <tr><td>매수 중개수수료</td><td>{fmtKRW(brokerBuy)}</td></tr>
            {mode === 'detail' && interior > 0 && <tr><td>인테리어</td><td>{fmtKRW(interior)}</td></tr>}
            {mode === 'detail' && relocate > 0 && <tr><td>명도비</td><td>{fmtKRW(relocate)}</td></tr>}
            <tr className={styles.rowHilight}><td>대출 이자 (총)</td><td>{fmtKRW(totalInterest)}</td></tr>
            <tr><td>매도 중개수수료</td><td>{fmtKRW(brokerSell)}</td></tr>
            {mode === 'detail' && earlyFee > 0 && <tr><td>중도상환 수수료</td><td>{fmtKRW(earlyFee)}</td></tr>}
            {mode === 'detail' && parseNum(other1Str) > 0 && <tr><td>{other1Name || '기타 1'}</td><td>{fmtKRW(parseNum(other1Str))}</td></tr>}
            {mode === 'detail' && parseNum(other2Str) > 0 && <tr><td>{other2Name || '기타 2'}</td><td>{fmtKRW(parseNum(other2Str))}</td></tr>}
            {mode === 'detail' && parseNum(other3Str) > 0 && <tr><td>{other3Name || '기타 3'}</td><td>{fmtKRW(parseNum(other3Str))}</td></tr>}
            <tr className={styles.rowTotal}><td>총 비용</td><td>{fmtKRW(totalCost)}</td></tr>
          </tbody>
        </table>
      </div>

      {/* 수익 breakdown */}
      <div className={styles.card}>
        <div className={styles.cardLabel}><span>수익 Breakdown</span></div>
        <table className={styles.breakdownTable}>
          <tbody>
            <tr><td>매도가</td><td>{fmtKRW(salePrice)}</td></tr>
            <tr><td>매매 차익</td><td className={salePrice >= price ? styles.posValue : styles.negValue}>{salePrice - price >= 0 ? '+' : ''}{fmtKRW(salePrice - price)}</td></tr>
            {mode === 'detail' && rentType !== 'self' && (
              <tr><td>임대 수익</td><td className={styles.posValue}>+{fmtKRW(rentalIncome)}</td></tr>
            )}
            <tr><td>총 비용</td><td className={styles.negValue}>-{fmtKRW(totalCost)}</td></tr>
            <tr className={`${styles.rowTotal} ${isLoss ? styles.totalNeg : ''}`}>
              <td>세전 순수익</td>
              <td>{profitBeforeTax >= 0 ? '+' : ''}{fmtKRW(profitBeforeTax)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 매도 시나리오 비교 */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          <span>매도 시나리오 비교</span>
          <span className={styles.cardLabelHint}>±10% 자동 시뮬레이션</span>
        </div>
        <div className={styles.scenarioGrid}>
          <div className={`${styles.scenarioCard} ${styles.scenarioConservative}`}>
            <span className={`${styles.scenarioArrow} ${styles.arrowDown}`}>▼</span>
            <p className={styles.scenarioLabel}>보수적 (-10%)</p>
            <p className={styles.scenarioPrice}>{fmtKRW(scenarios.conservative.price)}</p>
            <p className={`${styles.scenarioProfit} ${scenarios.conservative.profit >= 0 ? styles.posValue : styles.negValue}`}>
              {scenarios.conservative.profit >= 0 ? '+' : ''}{fmtKRW(scenarios.conservative.profit)}
            </p>
            <p className={styles.scenarioROE}>ROE <strong>{fmtPct(scenarios.conservative.roe)}</strong></p>
          </div>
          <div className={`${styles.scenarioCard} ${styles.scenarioBase}`}>
            <span className={`${styles.scenarioArrow} ${styles.arrowFlat}`}>●</span>
            <p className={styles.scenarioLabel}>기준</p>
            <p className={styles.scenarioPrice}>{fmtKRW(scenarios.base.price)}</p>
            <p className={`${styles.scenarioProfit} ${scenarios.base.profit >= 0 ? styles.posValue : styles.negValue}`}>
              {scenarios.base.profit >= 0 ? '+' : ''}{fmtKRW(scenarios.base.profit)}
            </p>
            <p className={styles.scenarioROE}>ROE <strong>{fmtPct(scenarios.base.roe)}</strong></p>
          </div>
          <div className={`${styles.scenarioCard} ${styles.scenarioOptimistic}`}>
            <span className={`${styles.scenarioArrow} ${styles.arrowUp}`}>▲</span>
            <p className={styles.scenarioLabel}>낙관적 (+10%)</p>
            <p className={styles.scenarioPrice}>{fmtKRW(scenarios.optimistic.price)}</p>
            <p className={`${styles.scenarioProfit} ${scenarios.optimistic.profit >= 0 ? styles.posValue : styles.negValue}`}>
              {scenarios.optimistic.profit >= 0 ? '+' : ''}{fmtKRW(scenarios.optimistic.profit)}
            </p>
            <p className={styles.scenarioROE}>ROE <strong>{fmtPct(scenarios.optimistic.roe)}</strong></p>
          </div>
        </div>
      </div>

      {/* 손익분기 안내 */}
      <div className={styles.breakEvenCard}>
        <p className={styles.breakEvenLead}>손익분기 매도가</p>
        <p className={styles.breakEvenValue}>{fmtKRW(breakEvenPrice)}</p>
        <p className={styles.breakEvenSub}>
          매입가 대비 최소 <strong>{price > 0 ? ((breakEvenPrice / price - 1) * 100).toFixed(1) : '—'}%</strong> 이상 상승해야 모든 거래 비용을 회수할 수 있습니다.
          {mode === 'detail' && rentType !== 'self' && rentalIncome > 0 && ' (임대 수익 반영)'}
        </p>
      </div>

      {/* 레버리지 효과 */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          <span>대출 레버리지 효과</span>
          <span className={styles.cardLabelHint}>대출 사용 vs 전액 현금</span>
        </div>
        <div className="tableScroll">
        <table className={styles.leverageTable}>
          <thead>
            <tr><th scope="col"></th><th scope="col">대출 사용</th><th scope="col">전액 현금</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>자기자본</td>
              <td>{fmtKRW(initialInvestment)}</td>
              <td>{fmtKRW(allCashCompare.equity)}</td>
            </tr>
            <tr>
              <td>세전 수익</td>
              <td>{profitBeforeTax >= 0 ? '+' : ''}{fmtKRW(profitBeforeTax)}</td>
              <td>{allCashCompare.profit >= 0 ? '+' : ''}{fmtKRW(allCashCompare.profit)}</td>
            </tr>
            <tr className={styles.roeRow}>
              <td><abbr title="자기자본 수익률">ROE</abbr></td>
              <td>
                {fmtPct(roe)}
                {leverageMultiplier > 1.05 && allCashCompare.roe > 0 && (
                  <span className={styles.leverageMultiplier}>×{leverageMultiplier.toFixed(1)}</span>
                )}
              </td>
              <td>{fmtPct(allCashCompare.roe)}</td>
            </tr>
          </tbody>
        </table>
        </div>

        {loan > 0 && equityPositive && allCashCompare.roe > 0 && (
          <div className={styles.leverageNote}>
            <strong>레버리지 효과</strong>: 대출을 활용하면 자기자본 대비 수익률이 약 <strong>{leverageMultiplier.toFixed(1)}배</strong> {roe > allCashCompare.roe ? '증가' : '감소'}합니다. 단, 부동산 가격 하락 시 손실도 동일한 비율로 확대되며, 금리 인상은 이자 부담을 키웁니다.
          </div>
        )}
      </div>

      {/* 월 환산 수익 */}
      <div className={styles.monthlyLine}>
        <span>{holdMonths}개월 기준 월 환산 세전 수익</span>
        <strong className={isLoss ? styles.lossText : ''}>
          약 {monthlyProfit >= 0 ? '' : ''}{fmtKRW(monthlyProfit)}/월
        </strong>
      </div>

      {/* 복사 버튼 */}
      <button
        type="button"
        className={`${styles.copyBtn} ${copied ? styles.copied : ''}`}
        onClick={handleCopy}
      >
        {copied ? '✓ 복사 완료' : '결과 텍스트 복사'}
      </button>
      </>)}

    </div>
  )
}
