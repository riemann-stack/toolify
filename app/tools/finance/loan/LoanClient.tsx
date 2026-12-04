'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useMemo, useState } from 'react'
import styles from './loan.module.css'
import {
  RepaymentMethod, PrepaymentMode,
  LOAN_PRESETS, KOREA_LOAN_RATES,
  calcEqualPayment, calcEqualPrincipal, calcInterestOnly,
  simulatePrepayment, simulateRefinance,
  simulateRateChanges, calcAffordableLoan, calcDSR,
  won, formatEok, parseAmount, DSR_LIMIT_PCT, PREPAY_FEE_YEARS,
} from './loanUtils'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'

/* 금액 입력 — 실시간 천 단위 콤마 (dsr 패턴) */
const comma = (v: string): string => {
  const n = v.replace(/[^\d]/g, '')
  return n ? parseInt(n, 10).toLocaleString('ko-KR') : ''
}

type Tab = 'main' | 'prepay' | 'refi' | 'rate' | 'reverse' | 'compare'

const TABS: { id: Tab; name: string }[] = [
  { id: 'main',    name: '기본 계산',  },
  { id: 'prepay',  name: '중도상환',   },
  { id: 'refi',    name: '갈아타기',   },
  { id: 'rate',    name: '금리 변동',   },
  { id: 'reverse', name: '역산',       },
  { id: 'compare', name: '비교표',     },
]

const TAB_ACTIVE: Record<Tab, string> = {
  main:    styles.tabActive,
  prepay:  styles.tabActivePrepay,
  refi:    styles.tabActiveRefi,
  rate:    styles.tabActiveRate,
  reverse: styles.tabActiveReverse,
  compare: styles.tabActiveCompare,
}

/* type=number의 min/max는 '-'·큰 값 타이핑을 막지 못한다 — 계산 전에 범위로 클램프.
   개월 상한 600(50년): 스케줄 배열·역산 이분법 반복이 입력값에 비례해 커지므로 프리즈 방지(갈아타기·역산 포함).
   금리 상한 100%: 그 이상은 (1+r)^n이 Infinity가 돼 NaN이 표시된다. */
const MAX_MONTHS = 600
const monthsIn = (v: string): number => Math.min(MAX_MONTHS, Math.max(0, parseInt(v, 10) || 0))
const rateIn = (v: string): number => Math.min(100, Math.max(0, parseFloat(v) || 0))

const PERIOD_PRESETS = [12, 24, 36, 60, 120, 240, 360]   // 기본값 360개월(30년)에 맞는 칩 포함
const GRACE_PRESETS = [0, 12, 24, 36, 60]

export default function LoanClient() {
  const [tab, setTab] = useState<Tab>('main')

  /* 공통 입력 */
  const [principal, setPrincipal] = useState('30,000')  // 만원
  const [rate, setRate] = useState('4.3')
  const [months, setMonths] = useState('360')
  const [graceMonths, setGraceMonths] = useState(0)
  const [method, setMethod] = useState<RepaymentMethod>('equal-payment')
  /* 거치기간 접는 칸 — 거치가 있으면 펼친 채 */
  const [graceOpen, setGraceOpen] = useState(false)

  const principalWon = parseAmount(principal) * 10_000
  const rateNum = parseFloat(rate) || 0
  // 상한 600개월(50년) — 극단 입력의 스케줄 배열 비대·프리즈 방지
  const monthsNum = monthsIn(months)
  // 프리셋 제거됨 — 주담대 기본 금리 참조만 유지
  const presetId = 'mortgage'

  // 금리 0%(무이자 할부 등)도 허용 — 엔진은 r===0 분기를 지원. 단 금리 칸은 비어있지 않아야 함
  const inputValid = principalWon > 0 && rate.trim() !== '' && rateNum >= 0 && rateNum <= 100 && monthsNum > 0

  /* 메인 계산 (3가지 동시) */
  const ep = useMemo(() => inputValid ? calcEqualPayment({
    principal: principalWon, annualRate: rateNum, months: monthsNum,
    graceMonths, method: 'equal-payment',
  }) : null, [inputValid, principalWon, rateNum, monthsNum, graceMonths])

  const epr = useMemo(() => inputValid ? calcEqualPrincipal({
    principal: principalWon, annualRate: rateNum, months: monthsNum, graceMonths,
  }) : null, [inputValid, principalWon, rateNum, monthsNum, graceMonths])

  const intOnly = useMemo(() => inputValid ? calcInterestOnly({
    principal: principalWon, annualRate: rateNum, months: monthsNum,
  }) : null, [inputValid, principalWon, rateNum, monthsNum])

  const activeResult = method === 'equal-principal' ? epr : method === 'interest-only' ? intOnly : ep

  /* 표시 — 첫 12개월 + 마일스톤 */
  const [showAll, setShowAll] = useState(false)
  const displaySchedule = useMemo(() => {
    if (!activeResult) return []
    const sch = activeResult.schedule
    if (showAll) return sch
    const milestones = [12, 24, 36, 60, 120, 180, 240, 300, 360]
    const indices = new Set<number>()
    for (let i = 0; i < Math.min(12, sch.length); i++) indices.add(i)
    for (const m of milestones) if (m <= sch.length) indices.add(m - 1)
    if (sch.length > 0) indices.add(sch.length - 1)
    return Array.from(indices).sort((a, b) => a - b).map(i => sch[i]).filter(Boolean)
  }, [activeResult, showAll])

  /* ─── 탭 2: 중도상환 ─── */
  const [prepaymentAmount, setPrepaymentAmount] = useState('1,000')
  const [prepaymentMonth, setPrepaymentMonth] = useState(24)
  const [prepaymentMode, setPrepaymentMode] = useState<PrepaymentMode>('reduce-period')
  const [prepaymentFeeRate, setPrepaymentFeeRate] = useState(1.2)
  // 엔진과 같은 규칙으로 시점을 보정 — 기간을 줄였을 때 라벨·슬라이더·계산 시점이 어긋나지 않게
  const prepayAvailable = monthsNum >= 2
  const effPrepayMonth = Math.max(1, Math.min(monthsNum - 1, prepaymentMonth))
  const prepaySliderMin = Math.min(6, Math.max(1, monthsNum - 1))
  const prepaySliderStep = monthsNum <= 24 ? 1 : 6

  const prepayResult = useMemo(() => {
    if (!inputValid || !prepayAvailable) return null
    const amount = parseAmount(prepaymentAmount) * 10_000
    if (amount <= 0) return null
    return simulatePrepayment({
      principal: principalWon, annualRate: rateNum, months: monthsNum, graceMonths,
      method: 'equal-payment',
      prepaymentMonth: effPrepayMonth, prepaymentAmount: amount, prepaymentMode, prepaymentFeeRate,
    })
  }, [inputValid, prepayAvailable, principalWon, rateNum, monthsNum, graceMonths,
      prepaymentAmount, effPrepayMonth, prepaymentMode, prepaymentFeeRate])

  /* ─── 탭 3: 갈아타기 ─── */
  const [refiCurrentRate, setRefiCurrentRate] = useState('5.0')
  const [refiRemaining, setRefiRemaining] = useState('25,000')   // 만원
  const [refiRemainMonths, setRefiRemainMonths] = useState('300')
  const [refiNewRate, setRefiNewRate] = useState('4.0')
  const [refiNewMonths, setRefiNewMonths] = useState('300')
  const [refiPrepayFee, setRefiPrepayFee] = useState('200')      // 만원
  const [refiOriginFee, setRefiOriginFee] = useState('100')      // 만원
  const [refiOtherFees, setRefiOtherFees] = useState('50')        // 만원

  const refiResult = useMemo(() => {
    const remaining = parseAmount(refiRemaining) * 10_000
    const remainingMonths = monthsIn(refiRemainMonths)
    const newMonths = monthsIn(refiNewMonths)
    // 잔여/신규 개월 0이면 비현실적인 월상환액이 표시됨 — 개월 > 0일 때만 계산
    if (remaining <= 0 || remainingMonths <= 0 || newMonths <= 0) return null
    return simulateRefinance({
      remainingPrincipal: remaining,
      currentRate: rateIn(refiCurrentRate),
      remainingMonths,
      currentPrepaymentFee: parseAmount(refiPrepayFee) * 10_000,
      newRate: rateIn(refiNewRate),
      newMonths,
      newOriginationFee: parseAmount(refiOriginFee) * 10_000,
      newOtherFees: parseAmount(refiOtherFees) * 10_000,
    })
  }, [refiRemaining, refiCurrentRate, refiRemainMonths, refiPrepayFee,
      refiNewRate, refiNewMonths, refiOriginFee, refiOtherFees])

  /* ─── 탭 4: 금리 변동 ─── */
  const rateScenarios = useMemo(() => inputValid ? simulateRateChanges({
    principal: principalWon, annualRate: rateNum, months: monthsNum, graceMonths,
  }) : [], [inputValid, principalWon, rateNum, monthsNum, graceMonths])

  /* ─── 탭 5: 역산 ─── */
  const [revMonthly, setRevMonthly] = useState('100')   // 만원
  const [revRate, setRevRate] = useState('4.5')
  const [revMonths, setRevMonths] = useState('360')
  const [revIncome, setRevIncome] = useState('5,000')      // 만원
  const [revOtherDebt, setRevOtherDebt] = useState('0')  // 만원

  const revRateNum = rateIn(revRate)
  const revMonthsNum = monthsIn(revMonths)
  const reverseResult = useMemo(() => {
    const monthly = parseAmount(revMonthly) * 10_000
    if (monthly <= 0 || revMonthsNum <= 0) return null
    return calcAffordableLoan({
      monthlyPayment: monthly,
      annualRate: revRateNum,
      months: revMonthsNum,
    })
  }, [revMonthly, revRateNum, revMonthsNum])

  const dsrResult = useMemo(() => {
    const monthly = parseAmount(revMonthly) * 10_000
    const income = parseAmount(revIncome) * 10_000
    const other = parseAmount(revOtherDebt) * 10_000 * 12  // 월 → 연
    if (monthly <= 0 || income <= 0) return null
    return calcDSR({
      annualIncome: income,
      yearlyPayment: monthly * 12,
      otherYearlyDebt: other,
    })
  }, [revMonthly, revIncome, revOtherDebt])

  /* 다른 금리·기간 비교 (역산용) */
  const reverseRateTable = useMemo(() => {
    const monthly = parseAmount(revMonthly) * 10_000
    const m = revMonthsNum
    if (monthly <= 0 || m <= 0) return []
    return [3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0].map(r => ({
      rate: r,
      result: calcAffordableLoan({ monthlyPayment: monthly, annualRate: r, months: m }),
    }))
  }, [revMonthly, revMonthsNum])

  const reverseTermTable = useMemo(() => {
    const monthly = parseAmount(revMonthly) * 10_000
    const r = revRateNum
    if (monthly <= 0 || r <= 0) return []
    return [120, 180, 240, 300, 360].map(m => ({
      months: m,
      result: calcAffordableLoan({ monthlyPayment: monthly, annualRate: r, months: m }),
    }))
  }, [revMonthly, revRateNum])

  /* ─── 탭 6: 비교표 ─── */
  const compareTermTable = useMemo(() => {
    if (!inputValid) return []
    return [120, 180, 240, 300, 360].map(m => {
      const r = calcEqualPayment({ principal: principalWon, annualRate: rateNum, months: m, graceMonths })
      return { months: m, monthlyPayment: r.monthlyPayment, totalInterest: r.totalInterest, totalPayment: r.totalPayment }
    })
  }, [inputValid, principalWon, rateNum, graceMonths])

  const compareRateTable = useMemo(() => {
    if (!inputValid || monthsNum <= 0) return []
    return [2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0].map(r => {
      const result = calcEqualPayment({ principal: principalWon, annualRate: r, months: monthsNum, graceMonths })
      return { rate: r, monthlyPayment: result.monthlyPayment, totalInterest: result.totalInterest }
    })
  }, [inputValid, principalWon, monthsNum, graceMonths])

  /* 복사 */
  const [copied, setCopied] = useState(false)
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* */ }
  }

  /* 공통 입력(원금·금리·기간·거치)을 쓰는 탭 — 갈아타기·역산은 자기 입력만 쓴다 */
  const usesCommon = tab === 'main' || tab === 'prepay' || tab === 'rate' || tab === 'compare'

  /* DSR 알림 — DSR 40% 초과 시 강한 경고 */
  const dsrWarning = dsrResult && dsrResult.dsr > DSR_LIMIT_PCT

  /* ─────────────────── 렌더 ─────────────────── */
  return (
    <div className={styles.wrap}>

      {/* 면책 */}
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/salary', label: '연봉 실수령액' },
          { href: '/tools/finance/dsr', label: 'DSR 계산기' },
          { href: '/tools/finance/compound', label: '복리 계산기' }
        ]}
        sources={[
          { label: '금융감독원 파인', href: 'https://fine.fss.or.kr' },
          { label: '금융위원회', href: 'https://www.fsc.go.kr' },
        ]}
      >
        참고용 추정 도구
      </Disclaimer>

      {/* 탭 */}
      <div className={styles.tabs} role="tablist" aria-label="대출 계산 모드">
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`${styles.tabBtn} ${tab === t.id ? TAB_ACTIVE[t.id] : ''}`}
            onClick={() => setTab(t.id)}>
            {t.name}
          </button>
        ))}
      </div>

      {/* 공통 입력 — 기본 계산·중도상환·금리 변동·비교표가 쓴다(갈아타기·역산 탭에서는 쓰지 않아 숨김).
          입력 카드 한 장: 원금 / 금리 · 기간 나란히 / 거치기간은 접기 (휴대폰 입력 줄이기 2026-12) */}
      {usesCommon && (
        <div className={`${styles.card} ${styles.inputCard}`}>
          <div className={styles.sec}>
            <label className={styles.cardLabel} htmlFor="loan-principal">대출 원금 (만원)</label>
            <div className={styles.inputRow}>
              <input id="loan-principal" className={styles.numInput} type="text" inputMode="numeric"
                placeholder="30,000" value={principal} onChange={e => setPrincipal(comma(e.target.value))} />
              <span className={styles.unit}>만원</span>
            </div>
            {parseAmount(principal) > 0 && (
              <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 6 }}>
                ≈ {formatEok(parseAmount(principal) * 10_000)}
              </p>
            )}
          </div>
          <div className={styles.sec}>
            <div className={styles.pair}>
              <div>
                <label className={styles.cardLabel} htmlFor="loan-rate">연 금리 (%)</label>
                <div className={styles.inputRow}>
                  <input id="loan-rate" className={styles.numInput} type="number" inputMode="decimal"
                    placeholder="4.3" value={rate} step="0.05"
                    onChange={e => setRate(e.target.value)} />
                  <span className={styles.unit}>%</span>
                </div>
              </div>
              <div>
                <label className={styles.cardLabel} htmlFor="loan-period">대출 기간 (개월)</label>
                <div className={styles.inputRow}>
                  <input id="loan-period" className={styles.numInput} type="number" inputMode="numeric"
                    placeholder="240" value={months} onChange={e => setMonths(e.target.value)} />
                  <span className={styles.unit}>개월</span>
                </div>
              </div>
            </div>
            {(() => {
              const preset = LOAN_PRESETS.find(p => p.id === presetId)
              const ref = preset?.rateRefId ? KOREA_LOAN_RATES.find(k => k.id === preset.rateRefId) : null
              return ref ? (
                <p style={{ fontSize: 14, color: 'var(--accent-ink)', marginTop: 6 }}>
                  {ref.name} 참고값 <strong>{ref.avg}%</strong> ({ref.min}~{ref.max}%)
                </p>
              ) : null
            })()}
            <div className={styles.chips} role="group" aria-label="대출 기간 빠른 선택">
              {PERIOD_PRESETS.map(m => (
                <button key={m} type="button" aria-pressed={months === String(m)}
                  className={`${styles.chip} ${months === String(m) ? styles.chipActive : ''}`}
                  onClick={() => setMonths(String(m))}>
                  {m >= 12 ? `${m / 12}년` : `${m}개월`}
                </button>
              ))}
            </div>
          </div>
          <details className={`ui-opts ${styles.opts}`} open={graceOpen} onToggle={e => setGraceOpen(e.currentTarget.open)}>
            <summary>
              <span className="ui-optsL">거치기간</span>
              <span className="ui-optsV"><b>{graceMonths > 0 ? `${graceMonths}개월` : '없음'}</b></span>
              <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
            </summary>
            <div className="ui-optsBody">
              <label className={styles.cardLabel} htmlFor="loan-grace">거치기간 (개월)</label>
              <div className={styles.inputRow}>
                <input id="loan-grace" className={styles.numInput} type="number" inputMode="numeric"
                  placeholder="0" value={graceMonths || ''}
                  onChange={e => setGraceMonths(Math.min(MAX_MONTHS, Math.max(0, parseInt(e.target.value, 10) || 0)))} />
                <span className={styles.unit}>개월</span>
              </div>
              <div className={styles.chips} role="group" aria-label="거치기간 빠른 선택">
                {GRACE_PRESETS.map(m => (
                  <button key={m} type="button" aria-pressed={graceMonths === m}
                    className={`${styles.chip} ${graceMonths === m ? styles.chipActive : ''}`}
                    onClick={() => setGraceMonths(m)}>
                    {m === 0 ? '없음' : `${m / 12}년`}
                  </button>
                ))}
              </div>
            </div>
          </details>
        </div>
      )}

      {usesCommon && !inputValid && (
        <div className={styles.empty}>
          <div className={styles.emptyTitle}>{rate.trim() !== '' && (rateNum < 0 || rateNum > 100) ? '금리는 연 0~100% 범위로 입력하세요' : '대출 원금·금리·기간을 입력하세요'}</div>
        </div>
      )}

      {/* ─── 탭 1: 기본 계산 ─── */}
      {tab === 'main' && ep && epr && intOnly && (
        <>
          {/* 3가지 상환 방식 — 컴팩트 카드 */}
          <div className={styles.compareGrid3} role="status">
            <div className={styles.compareCardCompact}>
              <div className={styles.compareTitle}>원리금균등</div>
              <div className={styles.compareMain}>{won(ep.monthlyPayment)}</div>
              <div className={styles.compareLabel}>월 (고정)</div>
              <div className={styles.compareMini}>총 이자 <strong>{formatEok(ep.totalInterest)}</strong></div>
            </div>
            <div className={`${styles.compareCardCompact} ${styles.compareCardAccent}`}>
              <div className={styles.compareTitle}>원금균등</div>
              <div className={styles.compareMain}>{won(epr.firstPayment)}</div>
              <div className={styles.compareLabel}>첫달 (점차↓)</div>
              <div className={styles.compareMini}>총 이자 <strong>{formatEok(epr.totalInterest)}</strong></div>
              <div className={styles.savingBadgeCompact}>이자 {formatEok(ep.totalInterest - epr.totalInterest)} ↓</div>
            </div>
            <div className={styles.compareCardCompact}>
              <div className={styles.compareTitle}>만기일시</div>
              <div className={styles.compareMain}>{won(intOnly.monthlyPayment)}</div>
              <div className={styles.compareLabel}>월 이자만</div>
              <div className={styles.compareMini}>총 이자 <strong>{formatEok(intOnly.totalInterest)}</strong></div>
            </div>
          </div>

          {/* 월별 상환 내역 */}
          {activeResult && (
            <div className={styles.card}>
              <label className={styles.cardLabel}>월별 상환 내역</label>
              {/* 상환 방식 선택 칩 */}
              <div className={styles.chips} style={{ marginBottom: 10 }} role="group" aria-label="상환 방식 선택">
                <button type="button" aria-pressed={method === 'equal-payment'}
                  className={`${styles.chip} ${method === 'equal-payment' ? styles.chipActive : ''}`}
                  onClick={() => setMethod('equal-payment')}>원리금균등</button>
                <button type="button" aria-pressed={method === 'equal-principal'}
                  className={`${styles.chip} ${method === 'equal-principal' ? styles.chipActive : ''}`}
                  onClick={() => setMethod('equal-principal')}>원금균등</button>
                <button type="button" aria-pressed={method === 'interest-only'}
                  className={`${styles.chip} ${method === 'interest-only' ? styles.chipActive : ''}`}
                  onClick={() => setMethod('interest-only')}>만기일시</button>
              </div>
              <div className={styles.scheduleHead}>
                <span>회차</span><span>원금</span><span>이자</span><span>납입액</span><span>잔액</span>
              </div>
              <div className={styles.scheduleBody}>
                {displaySchedule.map(row => {
                  const isMilestone = !showAll && [12, 24, 36, 60, 120, 180, 240, 300, 360].includes(row.month)
                  return (
                    <div key={row.month}
                      className={`${styles.scheduleRow} ${isMilestone ? styles.scheduleRowMilestone : ''}`}>
                      <span className={styles.scheduleMonth}>{row.month}회</span>
                      <span data-label="원금">{row.principal.toLocaleString()}</span>
                      <span data-label="이자">{row.interest.toLocaleString()}</span>
                      <span data-label="납입액">{row.payment.toLocaleString()}</span>
                      <span data-label="잔액">{row.balance.toLocaleString()}</span>
                    </div>
                  )
                })}
              </div>
              {activeResult.schedule.length > 12 && (
                <button className={styles.showAllBtn} onClick={() => setShowAll(v => !v)}>
                  {showAll ? `↑ 마일스톤만 보기` : `↓ 전체 ${activeResult.schedule.length}회 보기`}
                </button>
              )}
            </div>
          )}

          <div className={styles.resultActions}>
            <button className={`${styles.copyBtn} ${copied ? styles.copied : ''}`}
              onClick={() => {
                const r = activeResult ?? ep
                const label = method === 'equal-principal' ? '원금균등' : method === 'interest-only' ? '만기일시' : '원리금균등'
                const pay = method === 'equal-principal' ? `첫달 ${won(r.firstPayment)}` : `월 ${won(r.monthlyPayment)}`
                copy(`대출 ${formatEok(principalWon)} / ${rateNum}% / ${monthsNum}개월 / ${label} → ${pay} · 총 이자 ${formatEok(r.totalInterest)}`)
              }}>
              {copied ? '✓ 복사됨' : '복사'}
            </button>
          </div>
        </>
      )}

      {/* ─── 탭 2: 중도상환 ─── */}
      {tab === 'prepay' && ep && (
        <>
          {/* 중도상환 입력 카드 한 장: 금액 · 시점 · 수수료율 · 상환 모드 (휴대폰 입력 줄이기 2026-12) */}
          <div className={`${styles.card} ${styles.inputCard}`}>
            <div className={styles.sec}>
              <label className={styles.cardLabel} htmlFor="loan-amount">중도상환 금액 (만원)</label>
              <div className={styles.inputRow}>
                <input id="loan-amount" className={styles.numInput} type="text" inputMode="numeric"
                  placeholder="1,000" value={prepaymentAmount} onChange={e => setPrepaymentAmount(comma(e.target.value))} />
                <span className={styles.unit}>만원</span>
              </div>
            </div>
            <div className={styles.sec}>
              <label className={styles.cardLabel} htmlFor="loan-prepay-month">중도상환 시점 — {effPrepayMonth}개월차 ({(effPrepayMonth / 12).toFixed(1)}년)</label>
              <input id="loan-prepay-month" className={styles.slider} type="range"
                min={prepaySliderMin} max={Math.max(prepaySliderMin, monthsNum - 1)} step={prepaySliderStep}
                disabled={!prepayAvailable}
                aria-valuetext={`${effPrepayMonth}개월차`}
                value={effPrepayMonth} onChange={e => setPrepaymentMonth(parseInt(e.target.value, 10))} />
              {!prepayAvailable && (
                <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 6 }}>대출 기간이 2개월 이상이어야 중도상환을 계산할 수 있습니다.</p>
              )}
            </div>
            <div className={styles.sec}>
              <span className={styles.cardLabel}>수수료율 — {prepaymentFeeRate}%</span>
              <div className={styles.optionRow4} role="group" aria-label="중도상환 수수료율">
                {[0, 0.6, 1.2, 1.5].map(r => (
                  <button key={r} type="button" aria-pressed={prepaymentFeeRate === r}
                    title={r === 0.6 ? '2025.1.13 이후 신규 주담대 수준' : r >= 1.2 ? '2025.1.12 이전 약정 수준' : undefined}
                    className={`${styles.optionBtn} ${prepaymentFeeRate === r ? styles.optionActive : ''}`}
                    onClick={() => setPrepaymentFeeRate(r)}>
                    {r === 0 ? '면제' : `${r}%`}
                  </button>
                ))}
              </div>
              <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 6 }}>0.6%는 2025년 1월 13일 이후 신규 주담대, 1.2~1.5%는 그 이전 약정 수준입니다.</p>
            </div>
            <div className={styles.sec}>
              <span className={styles.cardLabel}>상환 모드</span>
              <div className={styles.toggleRow} role="group" aria-label="중도상환 상환 모드">
                <button type="button" aria-pressed={prepaymentMode === 'reduce-period'}
                  className={`${styles.toggleBtn} ${prepaymentMode === 'reduce-period' ? styles.toggleActive : ''}`}
                  onClick={() => setPrepaymentMode('reduce-period')}>
                  기간 단축<small>월 동일·기간 ↓</small>
                </button>
                <button type="button" aria-pressed={prepaymentMode === 'reduce-payment'}
                  className={`${styles.toggleBtn} ${prepaymentMode === 'reduce-payment' ? styles.toggleActive : ''}`}
                  onClick={() => setPrepaymentMode('reduce-payment')}>
                  월 상환액 감소<small>기간 동일</small>
                </button>
              </div>
            </div>
          </div>

          {prepayResult && (
            <>
              <ResultBand>
                <div className={`${styles.hero} ui-receipt`} role="status">
                  <div className={styles.heroLabel}>순절감액</div>
                  <div className={styles.heroNum}
                    style={{ color: prepayResult.netSaving > 0 ? 'var(--yellow-700)' : 'var(--danger)' }}>
                    {prepayResult.netSaving > 0 ? '−' : '+'}<RollingNumber value={formatEok(Math.abs(prepayResult.netSaving))} />
                  </div>
                  <div className={styles.heroSub}>
                    중도상환 {formatEok(parseAmount(prepaymentAmount) * 10_000)} · {effPrepayMonth}개월차 시점 ·
                    {' '}{prepaymentMode === 'reduce-period' ? `${prepayResult.monthsShortened}개월 단축` : `월 상환액 ${won(prepayResult.newMonthlyPayment)}`}
                  </div>
                </div>
              </ResultBand>

              <div className={styles.card}>
                <label className={styles.cardLabel}>비교</label>
                <div className={styles.detailTable}>
                  <div className={styles.detailRow}><span>기존 총 이자</span><span>{formatEok(prepayResult.originalTotalInterest)}</span></div>
                  <div className={styles.detailRow}><span>중도상환 후 총 이자</span><span>{formatEok(prepayResult.newTotalInterest)}</span></div>
                  <div className={`${styles.detailRow} ${styles.detailRowAccent}`}><span>줄어드는 이자</span><span>−{formatEok(prepayResult.interestSaved)}</span></div>
                  <div className={styles.detailRow}><span>중도상환수수료</span><span>+{won(prepayResult.prepaymentFee)}</span></div>
                  <div className={`${styles.detailRow} ${styles.detailRowAccent}`}><span>순절감액</span><span style={{ color: prepayResult.netSaving > 0 ? 'color-mix(in srgb, var(--yellow-700) 75%, var(--text))' : 'var(--danger)' }}>{prepayResult.netSaving > 0 ? '−' : '+'}{formatEok(Math.abs(prepayResult.netSaving))}</span></div>
                  {prepaymentMode === 'reduce-period' && prepayResult.monthsShortened > 0 && (
                    <div className={styles.detailRow}><span>단축되는 기간</span><span>{prepayResult.monthsShortened}개월 ({(prepayResult.monthsShortened / 12).toFixed(1)}년)</span></div>
                  )}
                  {prepaymentMode === 'reduce-payment' && (
                    <div className={styles.detailRow}><span>새 월 상환액</span><span>{won(prepayResult.newMonthlyPayment)}</span></div>
                  )}
                </div>
              </div>

            </>
          )}

          {/* 탭 설명 — 결과 뒤로(휴대폰에서 결과까지 덜 내리게) */}
          <div className={styles.disclaimer}>
            <strong>중도상환 시뮬</strong> — 잔여 원금을 일부 갚으면 총 이자를 줄일 수 있습니다. 중도상환수수료와 비교해 순절감액을 계산하세요. 수수료는 대출 후 {PREPAY_FEE_YEARS}년 동안 남은 기간에 비례해 줄어드는 방식({PREPAY_FEE_YEARS}년 경과 시 면제)으로 계산합니다. <strong>※ 원리금균등 상환 기준</strong>입니다.
          </div>

          {prepayResult && (
            <div className={styles.warnBox}>
              <strong>중도상환수수료는 은행·상품마다 다릅니다.</strong> 2025년 1월 13일 이후 신규 약정은 실비용 기준으로 낮아져 주담대 0.6% 안팎, 신용대출 0.1% 안팎이고, 그 이전 약정은 주담대 1.2~1.5% 수준이 많습니다. 보통 대출 후 {PREPAY_FEE_YEARS}년이 지나면 면제되고 정책 대출은 면제되거나 매우 낮습니다. 정확한 수수료는 본인 대출 약정서를 확인하세요.
            </div>
          )}
        </>
      )}

      {/* ─── 탭 3: 갈아타기 ─── */}
      {tab === 'refi' && (
        <>
          {/* 갈아타기 입력 카드 한 장: 기존 대출 · 새 대출 · 부대비용 (휴대폰 입력 줄이기 2026-12) */}
          <div className={`${styles.card} ${styles.inputCard}`}>
            <div className={styles.sec}>
              <span className={styles.cardLabel}>기존 대출</span>
              <label htmlFor="loan-refi-remaining" className={styles.subLabel}>잔액 (만원)</label>
              <div className={styles.inputRow}>
                <input id="loan-refi-remaining" className={styles.numInput} type="text" inputMode="numeric" value={refiRemaining} onChange={e => setRefiRemaining(comma(e.target.value))} />
                <span className={styles.unit}>만</span>
              </div>
              <div className={`${styles.pair} ${styles.pairNext}`}>
                <div>
                  <label htmlFor="loan-refi-rate" className={styles.subLabel}>현재 금리 (%)</label>
                  <div className={styles.inputRow}>
                    <input id="loan-refi-rate" className={styles.numInput} type="number" inputMode="decimal" step="0.05" value={refiCurrentRate} onChange={e => setRefiCurrentRate(e.target.value)} />
                    <span className={styles.unit}>%</span>
                  </div>
                </div>
                <div>
                  <label htmlFor="loan-refi-months" className={styles.subLabel}>남은 기간 (개월)</label>
                  <div className={styles.inputRow}>
                    <input id="loan-refi-months" className={styles.numInput} type="number" inputMode="numeric" value={refiRemainMonths} onChange={e => setRefiRemainMonths(e.target.value)} />
                    <span className={styles.unit}>개월</span>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.sec}>
              <span className={styles.cardLabel}>새 대출</span>
              <div className={styles.pair}>
                <div>
                  <label htmlFor="loan-refi-new-rate" className={styles.subLabel}>새 금리 (%)</label>
                  <div className={styles.inputRow}>
                    <input id="loan-refi-new-rate" className={styles.numInput} type="number" inputMode="decimal" step="0.05" value={refiNewRate} onChange={e => setRefiNewRate(e.target.value)} />
                    <span className={styles.unit}>%</span>
                  </div>
                </div>
                <div>
                  <label htmlFor="loan-refi-new-months" className={styles.subLabel}>새 기간 (개월)</label>
                  <div className={styles.inputRow}>
                    <input id="loan-refi-new-months" className={styles.numInput} type="number" inputMode="numeric" value={refiNewMonths} onChange={e => setRefiNewMonths(e.target.value)} />
                    <span className={styles.unit}>개월</span>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.sec}>
              <span className={styles.cardLabel}>부대비용 (만원)</span>
              <div className={styles.fee3}>
                <div>
                  <label htmlFor="loan-refi-prepay-fee" className={styles.subLabel}>중도상환수수료</label>
                  <input id="loan-refi-prepay-fee" className={styles.numInput} type="text" inputMode="numeric" value={refiPrepayFee} onChange={e => setRefiPrepayFee(comma(e.target.value))} />
                </div>
                <div>
                  <label htmlFor="loan-refi-origin-fee" className={styles.subLabel}>취급수수료</label>
                  <input id="loan-refi-origin-fee" className={styles.numInput} type="text" inputMode="numeric" value={refiOriginFee} onChange={e => setRefiOriginFee(comma(e.target.value))} />
                </div>
                <div>
                  <label htmlFor="loan-refi-other-fees" className={styles.subLabel}>인지·등록세</label>
                  <input id="loan-refi-other-fees" className={styles.numInput} type="text" inputMode="numeric" value={refiOtherFees} onChange={e => setRefiOtherFees(comma(e.target.value))} />
                </div>
              </div>
            </div>
          </div>

          {refiResult && (
            <>
              <ResultBand>
                <div className={`${styles.hero} ui-receipt`} role="status">
                  <div className={styles.heroLabel}>{refiResult.isWorthwhile ? '갈아타기 절감' : '갈아타기 손해'}</div>
                  <div className={styles.heroNum}
                    style={{ color: refiResult.isWorthwhile ? 'var(--success)' : 'var(--danger)' }}>
                    {refiResult.totalSaving > 0 ? '−' : '+'}<RollingNumber value={formatEok(Math.abs(refiResult.totalSaving))} />
                  </div>
                  <div className={styles.heroSub}>
                    월 상환액 차이 {refiResult.monthlyPaymentDiff > 0 ? '+' : ''}{won(refiResult.monthlyPaymentDiff)}
                    {refiResult.breakEvenMonths !== null && ` · 손익분기 ${refiResult.breakEvenMonths}개월`}
                  </div>
                </div>
              </ResultBand>

              <div className={styles.card}>
                <label className={styles.cardLabel}>비교</label>
                <div className={styles.detailTable}>
                  <div className={styles.detailRow}><span>기존 월 상환액</span><span>{won(refiResult.currentMonthly)}</span></div>
                  <div className={styles.detailRow}><span>새 월 상환액</span><span>{won(refiResult.newMonthly)}</span></div>
                  <div className={styles.detailRow}><span>기존 총 이자</span><span>{formatEok(refiResult.currentTotalInterest)}</span></div>
                  <div className={styles.detailRow}><span>새 총 이자</span><span>{formatEok(refiResult.newTotalInterest)}</span></div>
                  <div className={styles.detailRow}><span>부대비용 합계</span><span>{formatEok(refiResult.totalCostFees)}</span></div>
                  <div className={`${styles.detailRow} ${styles.detailRowAccent}`}>
                    <span>총 절감액</span>
                    <span style={{ color: refiResult.isWorthwhile ? 'var(--success)' : 'var(--danger)' }}>
                      {refiResult.totalSaving > 0 ? '−' : '+'}{formatEok(Math.abs(refiResult.totalSaving))}
                    </span>
                  </div>
                </div>
              </div>

              {refiResult.breakEvenMonths !== null && (
                <div className={styles.infoBox}>
                  <strong>손익분기 {refiResult.breakEvenMonths}개월</strong> — 부대비용 {formatEok(refiResult.totalCostFees)}을 회수하려면 {refiResult.breakEvenMonths}개월 이상 유지해야 합니다. 그 이전에 다시 갈아타거나 상환 완료 시 손해입니다.
                </div>
              )}

              <div className={styles.warnBox}>
                갈아타기 가능 여부는 본인 신용·소득·기존 대출 조건에 따라 다릅니다. 실제 갈아타기 전 새 은행 상담 필수.
              </div>
            </>
          )}

          {/* 탭 설명 — 결과 뒤로 */}
          <div className={styles.disclaimer}>
            <strong>대출 갈아타기 (Refinancing)</strong> — 새 대출로 기존 대출 상환. 손익분기 = 부대비용 ÷ 월 절감액. 이 기간 이상 유지해야 갈아타기가 이득입니다. <strong>※ 기존·새 대출 모두 원리금균등 상환 기준</strong>입니다.
          </div>
        </>
      )}

      {/* ─── 탭 4: 금리 변동 ─── */}
      {tab === 'rate' && ep && (
        <>
          <div className={styles.card}>
            <label className={styles.cardLabel}>금리 변화 시나리오 (현재 {rateNum}% 기준)</label>
            <div className={styles.scenarioTable}>
              <div className={`${styles.scenarioRow} ${styles.rateRow} ${styles.headerRow}`}>
                <span>변화</span>
                <span>새 금리</span>
                <span style={{ textAlign: 'right' }}>월 상환</span>
                <span style={{ textAlign: 'right' }}>총 이자 차이</span>
              </div>
              {rateScenarios.map(s => {
                const isBaseline = s.delta === 0
                const cls = s.delta > 0 ? styles.deltaPositive : s.delta < 0 ? styles.deltaNegative : styles.deltaZero
                return (
                  <div key={s.delta}
                    className={`${styles.scenarioRow} ${styles.rateRow} ${isBaseline ? styles.scenarioRowBaseline : ''}`}>
                    <span className={`${styles.scenarioDelta} ${cls}`}>
                      {s.delta > 0 ? '+' : ''}{s.delta}%p
                    </span>
                    <span>{s.newRate.toFixed(2)}%</span>
                    <span>{won(s.monthlyPayment)}<br /><small style={{ color: 'var(--muted)', fontWeight: 400 }}>{s.monthlyDiff > 0 ? '+' : ''}{won(s.monthlyDiff)}/월</small></span>
                    <span style={{ color: s.totalInterestDiff > 0 ? 'var(--red-600)' : s.totalInterestDiff < 0 ? 'var(--emerald-600)' : 'var(--muted)' }}>
                      {s.totalInterestDiff > 0 ? '+' : ''}{formatEok(s.totalInterestDiff)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 탭 설명 — 표 뒤로 */}
          <div className={styles.disclaimer}>
            <strong>금리 변동 시뮬</strong> — 변동금리 대출자가 금리 인상·인하 시 월 상환액과 총 이자가 어떻게 달라지는지 확인합니다 (현재 금리 {rateNum}% 기준).
          </div>

          <div className={styles.warnBox}>
            한국 변동금리는 보통 6개월·1년 주기로 갱신됩니다. 실제 금리 인상은 한국은행 기준금리 + 가산금리 변화에 따라 다르며, 변동금리 대출자는 비상금 6~12개월치 확보를 권장합니다.
          </div>
        </>
      )}

      {/* ─── 탭 5: 역산 ─── */}
      {tab === 'reverse' && (
        <>
          {/* 역산 입력 카드 한 장: 월 상환 가능액 / 금리 · 기간 나란히 (휴대폰 입력 줄이기 2026-12) */}
          <div className={`${styles.card} ${styles.inputCard}`}>
            <div className={styles.sec}>
              <label className={styles.cardLabel} htmlFor="loan-f6">월 상환 가능액 (만원)</label>
              <div className={styles.inputRow}>
                <input id="loan-f6" className={styles.numInput} type="text" inputMode="numeric" value={revMonthly} onChange={e => setRevMonthly(comma(e.target.value))} />
                <span className={styles.unit}>만원</span>
              </div>
            </div>
            <div className={styles.sec}>
              <div className={styles.pair}>
                <div>
                  <label className={styles.cardLabel} htmlFor="loan-rate-2">금리 (%)</label>
                  <div className={styles.inputRow}>
                    <input id="loan-rate-2" className={styles.numInput} type="number" inputMode="decimal" step="0.05" value={revRate} onChange={e => setRevRate(e.target.value)} />
                    <span className={styles.unit}>%</span>
                  </div>
                </div>
                <div>
                  <label className={styles.cardLabel} htmlFor="loan-period-2">기간 (개월)</label>
                  <div className={styles.inputRow}>
                    <input id="loan-period-2" className={styles.numInput} type="number" value={revMonths} onChange={e => setRevMonths(e.target.value)} />
                    <span className={styles.unit}>개월</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {reverseResult && (
            <ResultBand>
              <div className={`${styles.hero} ui-receipt`} role="status">
                <div className={styles.heroLabel}>감당 가능 대출 원금</div>
                <div className={styles.heroNum} style={{ color: 'var(--purple-600)' }}>
                  <RollingNumber value={formatEok(reverseResult.principal)} />
                </div>
                <div className={styles.heroSub}>
                  월 {won(parseAmount(revMonthly) * 10_000)} · {revRateNum}% · {revMonthsNum}개월 ({(revMonthsNum / 12).toFixed(0)}년)
                </div>
                <div className={styles.heroDesc}>
                  총 이자 {formatEok(reverseResult.totalInterest)} · 총 상환액 {formatEok(reverseResult.totalPayment)}
                </div>
              </div>
            </ResultBand>
          )}

          {/* 탭 설명 — 결과 뒤로 */}
          <div className={styles.disclaimer}>
            <strong>감당 가능 대출금 역산</strong> — 월 상환 가능액·금리·기간으로 빌릴 수 있는 원금을 자동 계산. DSR도 함께 점검할 수 있습니다.
          </div>

          <div className={styles.card}>
            <label className={styles.cardLabel}>DSR 참고 — 연소득과 기타 대출 입력</label>
            <div className={styles.twoCol}>
              <div>
                <label htmlFor="loan-rev-income" style={{ fontSize: 13, color: 'var(--muted)' }}>연소득 (만원)</label>
                <div className={styles.inputRow}>
                  <input id="loan-rev-income" className={styles.numInput} type="text" inputMode="numeric" value={revIncome} onChange={e => setRevIncome(comma(e.target.value))} />
                  <span className={styles.unit}>만</span>
                </div>
              </div>
              <div>
                <label htmlFor="loan-rev-other-debt" style={{ fontSize: 13, color: 'var(--muted)' }}>기타 대출 월 상환 (만원)</label>
                <div className={styles.inputRow}>
                  <input id="loan-rev-other-debt" className={styles.numInput} type="text" inputMode="numeric" value={revOtherDebt} onChange={e => setRevOtherDebt(comma(e.target.value))} />
                  <span className={styles.unit}>만</span>
                </div>
              </div>
            </div>
          </div>

          {dsrResult && (
            <div className={styles.dsrCard} style={{ borderColor: dsrResult.riskColor }}>
              <div className={styles.dsrValue} style={{ color: dsrResult.riskColor }}>
                DSR {dsrResult.dsr}%
              </div>
              <div className={styles.dsrBadge}
                style={{ background: `color-mix(in srgb, ${dsrResult.riskColor} 13%, transparent)`, color: `color-mix(in srgb, ${dsrResult.riskColor} 75%, var(--text))`, border: `1px solid color-mix(in srgb, ${dsrResult.riskColor} 40%, transparent)` }}>
                {dsrResult.riskLabel}
              </div>
              <div className={styles.dsrDesc}>{dsrResult.description}</div>
            </div>
          )}

          {dsrWarning && (
            <div className={styles.warnBox}>
              <strong>DSR {DSR_LIMIT_PCT}% 초과</strong> — 은행권 DSR 한도를 초과합니다. 실제 대출 한도가 크게 제한될 수 있으며, 다중 채무 위험도 있습니다.
              <br />채무 부담이 큰 경우 — <strong>한국 신용회복위원회 1397</strong> · <strong>한국 금융감독원 1332</strong> 상담 권장.
            </div>
          )}

          {reverseRateTable.length > 0 && (
            <div className={styles.card}>
              <label className={styles.cardLabel}>금리별 가능 원금 (월 {revMonthly}만원 · {revMonthsNum}개월)</label>
              <div className={styles.scenarioTable}>
                <div className={`${styles.scenarioRow} ${styles.headerRow}`}>
                  <span>금리</span>
                  <span style={{ textAlign: 'right' }}>가능 원금</span>
                  <span style={{ textAlign: 'right' }}>총 이자</span>
                  <span style={{ textAlign: 'right' }}>총 상환</span>
                </div>
                {reverseRateTable.map(r => (
                  <div key={r.rate} className={styles.scenarioRow}>
                    <span style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 800 }}>{r.rate}%</span>
                    <span data-label="가능 원금">{formatEok(r.result.principal)}</span>
                    <span data-label="총 이자">{formatEok(r.result.totalInterest)}</span>
                    <span data-label="총 상환">{formatEok(r.result.totalPayment)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className={styles.warnBox}>
            <strong>실제 대출 한도는 신용·소득·LTV·DSR에 따라 결정</strong>됩니다. 본 도구는 단순 계산이며 다음 요소가 추가로 영향 — 신용점수 / LTV(담보 인정 비율) / DSR(은행권 {DSR_LIMIT_PCT}% 한도) / 소득 인정 방식 / 기존 대출 보유 여부.
          </div>
        </>
      )}

      {/* ─── 탭 6: 비교표 ─── */}
      {tab === 'compare' && inputValid && (
        <>
          <div className={styles.card}>
            <label className={styles.cardLabel}>기간별 비교 ({rateNum}% 기준)</label>
            <div className={styles.scenarioTable}>
              <div className={`${styles.scenarioRow} ${styles.headerRow}`}>
                <span>기간</span>
                <span style={{ textAlign: 'right' }}>월 상환액</span>
                <span style={{ textAlign: 'right' }}>총 이자</span>
                <span style={{ textAlign: 'right' }}>총 상환</span>
              </div>
              {compareTermTable.map(r => (
                <div key={r.months}
                  className={`${styles.scenarioRow} ${r.months === monthsNum ? styles.scenarioRowBaseline : ''}`}>
                  <span style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 800 }}>{r.months / 12}년</span>
                  <span data-label="월 상환">{won(r.monthlyPayment)}</span>
                  <span data-label="총 이자">{formatEok(r.totalInterest)}</span>
                  <span data-label="총 상환">{formatEok(r.totalPayment)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.card}>
            <label className={styles.cardLabel}>금리별 비교 ({monthsNum}개월 기준)</label>
            <div className={styles.scenarioTable}>
              <div className={`${styles.scenarioRow} ${styles.headerRow}`}>
                <span>금리</span>
                <span style={{ textAlign: 'right' }}>월 상환액</span>
                <span style={{ textAlign: 'right' }}>총 이자</span>
              </div>
              {compareRateTable.map(r => (
                <div key={r.rate}
                  className={`${styles.scenarioRow} ${Math.abs(r.rate - rateNum) < 0.01 ? styles.scenarioRowBaseline : ''}`}>
                  <span style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 800 }}>{r.rate}%</span>
                  <span data-label="월 상환">{won(r.monthlyPayment)}</span>
                  <span data-label="총 이자">{formatEok(r.totalInterest)}</span>
                </div>
              ))}
            </div>
          </div>

          {ep && epr && (
            <div className={styles.card}>
              <label className={styles.cardLabel}>상환 방식 비교</label>
              <div className={styles.scenarioTable}>
                <div className={`${styles.scenarioRow} ${styles.headerRow}`}>
                  <span>방식</span>
                  <span style={{ textAlign: 'right' }}>월 상환</span>
                  <span style={{ textAlign: 'right' }}>총 이자</span>
                  <span style={{ textAlign: 'right' }}>총 상환</span>
                </div>
                <div className={styles.scenarioRow}>
                  <span style={{ fontWeight: 700, fontFamily: 'var(--font-sans)' }}>원리금균등</span>
                  <span data-label="월 상환">{won(ep.monthlyPayment)}</span>
                  <span data-label="총 이자">{formatEok(ep.totalInterest)}</span>
                  <span data-label="총 상환">{formatEok(ep.totalPayment)}</span>
                </div>
                <div className={styles.scenarioRow}>
                  <span style={{ fontWeight: 700, fontFamily: 'var(--font-sans)' }}>원금균등</span>
                  <span data-label="월 상환">{won(epr.firstPayment)}<small className={styles.rangeEnd}>~{won(epr.lastPayment)}</small></span>
                  <span data-label="총 이자">{formatEok(epr.totalInterest)}</span>
                  <span data-label="총 상환">{formatEok(epr.totalPayment)}</span>
                </div>
              </div>
            </div>
          )}

          {/* 탭 설명 — 표 뒤로 */}
          <div className={styles.disclaimer}>
            <strong>대출 조건별 비교</strong> — 입력한 원금({formatEok(principalWon)})·금리({rateNum}%)·기간({monthsNum}개월) 기준 다양한 시나리오를 표로 확인합니다.
          </div>
        </>
      )}

      {/* 탭 5 — 역산에서 사용 (reverseTermTable 표시) */}
      {tab === 'reverse' && reverseTermTable.length > 0 && (
        <div className={styles.card}>
          <label className={styles.cardLabel}>기간별 가능 원금 (월 {revMonthly}만원 · {revRateNum}%)</label>
          <div className={styles.scenarioTable}>
            <div className={`${styles.scenarioRow} ${styles.headerRow}`}>
              <span>기간</span>
              <span style={{ textAlign: 'right' }}>가능 원금</span>
              <span style={{ textAlign: 'right' }}>총 이자</span>
              <span style={{ textAlign: 'right' }}>총 상환</span>
            </div>
            {reverseTermTable.map(r => (
              <div key={r.months} className={styles.scenarioRow}>
                <span style={{ color: 'var(--accent)', fontFamily: 'var(--font-sans)', fontWeight: 800 }}>{r.months / 12}년</span>
                <span data-label="가능 원금">{formatEok(r.result.principal)}</span>
                <span data-label="총 이자">{formatEok(r.result.totalInterest)}</span>
                <span data-label="총 상환">{formatEok(r.result.totalPayment)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 면책 강화 */}
      <div className={styles.warnBox}>
        ⓘ <strong>본 도구는 표준 공식 기반 추정 도구입니다.</strong> 실제 대출 가능 여부·금리·수수료·DSR/LTV 규제는 신용·소득·은행·상품·정책에 따라 다릅니다.
        정확한 상품 조건은 거래 은행 상담 / 한국주택금융공사(주담대) / 금융감독원 e-금융민원센터 <strong>1332</strong> / 채무 상담 한국 신용회복위원회 <strong>1397</strong>.
      </div>
    </div>
  )
}
