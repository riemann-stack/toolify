'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import Disclaimer from '@/components/Disclaimer'
import UiIcon from '@/components/UiIcon'
import ResultBand from '@/components/ResultBand'
import styles from './rent-jeonse.module.css'
import { todayStr, yearOf } from '@/lib/date'
import {
  HOUSING_RENT_LOAN, PENSION_CREDIT_GROSS_CUT, RENT_GROSS_CAP, RENT_LIMITS, RENT_RATE_HIGH, RENT_RATE_LOW, RENT_YOUTH_CREDIT,
  rentCreditRate, rentLimitFor,
} from '@/lib/krYearEndTax'
import {
  type CalcInputs, type OptionResult, type Option,
  compareAll, simulateOpportunity, assessRisk, jeonseLoanDeduction, rentCreditPayYear,
  fmtKRW,
} from './rentJeonseUtils'

/* 법정 수치 문구 — lib 값 보간 */
const man = (v: number) => `${(v / 10_000).toLocaleString('ko-KR')}만`
const pct = (r: number) => `${+(r * 100).toFixed(2)}%`
/** 월세 한도가 마지막으로 바뀐 해(2026년 세법 개정 — 이해 1월 이후 낸 월세부터) */
const RENT_LIMIT_CHANGE_YEAR = RENT_LIMITS[RENT_LIMITS.length - 1].fromYear
const YOUTH_AGES = `${RENT_YOUTH_CREDIT.minAge}~${RENT_YOUTH_CREDIT.maxAge}세`
/** 청년 공제율이 결과를 바꾸는 조건 — 그해가 청년 기간 안이고 총급여가 일반 고율 경계와 상한 사이 */
const youthMatters = (payYear: number, salary: number) =>
  payYear >= RENT_YOUTH_CREDIT.fromYear && payYear <= RENT_YOUTH_CREDIT.untilYear
  && salary > PENSION_CREDIT_GROSS_CUT && salary <= RENT_GROSS_CAP

/* 월세 지급연도는 오늘 날짜로 정한다. SSG(빌드)와 hydration 첫 렌더는 page.tsx가 넘긴 빌드 날짜를 같이 쓰고(불일치 없음),
   그 뒤 기기 날짜로 바뀐다 (vat 실입금 역산과 같은 방식) */
const noopSubscribe = () => () => {}
const useToday = (buildDate: string): string => useSyncExternalStore(noopSubscribe, todayStr, () => buildDate)

type TabKey = 'compare' | 'sim' | 'guide'
const STORAGE_KEY = 'youtil:rent-jeonse:v1'

const DEFAULT_INPUTS: CalcInputs = {
  marketPrice: 1_000_000_000,
  jeonseDeposit: 600_000_000,
  jeonseLoanRatio: 50,
  jeonseLoanRate: 4.0,
  hugInsurance: true,
  hugRateBp: 12.8,
  jeonseLoanDeductionEligible: true,
  monthlyDeposit: 50_000_000,
  monthlyRent: 1_500_000,
  monthlyTaxCreditEligible: false,
  monthlyTaxCreditYouth: false,
  monthlyDepositLoanRate: 6.0,
  conversionRate: 4.5,
  semiJeonseRatio: 30,
  maintenance: 200_000,
  totalSalary: 50_000_000,
  ownCapital: 300_000_000,
  months: 36,
  expectedReturn: 4.0,
  annualRentIncrease: 5.0,
}

/** localStorage 복원 — 알려진 필드만 타입·범위 검증 (문자열·NaN이 계산에 섞이지 않게) */
function sanitizeStored(raw: unknown): Partial<CalcInputs> {
  if (!raw || typeof raw !== 'object') return {}
  const o = raw as Record<string, unknown>
  const out: Partial<CalcInputs> = {}
  const numRanges: [keyof CalcInputs, number, number][] = [
    ['marketPrice', 0, 100_000_000_000], ['jeonseDeposit', 0, 100_000_000_000], ['jeonseLoanRatio', 0, 80],
    ['jeonseLoanRate', 0, 15], ['hugRateBp', 0, 100], ['monthlyDeposit', 0, 100_000_000_000],
    ['monthlyRent', 0, 100_000_000_000], ['monthlyDepositLoanRate', 0, 30], ['conversionRate', 2, 10],
    ['semiJeonseRatio', 10, 70], ['maintenance', 0, 100_000_000_000], ['totalSalary', 0, 100_000_000_000],
    ['ownCapital', 0, 100_000_000_000], ['months', 6, 120], ['expectedReturn', 0, 20], ['annualRentIncrease', 0, 20],
  ]
  for (const [k, min, max] of numRanges) {
    const v = o[k]
    if (typeof v === 'number' && Number.isFinite(v)) (out as Record<string, unknown>)[k] = Math.min(max, Math.max(min, v))
  }
  for (const k of ['hugInsurance', 'monthlyTaxCreditEligible', 'monthlyTaxCreditYouth', 'jeonseLoanDeductionEligible'] as const) {
    if (typeof o[k] === 'boolean') out[k] = o[k] as boolean
  }
  return out
}

const TABS = [
  { k: 'compare', l: '빠른 비교' },
  { k: 'sim',     l: '시뮬레이션' },
  { k: 'guide',   l: '가이드·체크리스트' },
] as const

export default function RentJeonseClient({ buildDate }: { buildDate?: string }) {
  const today = useToday(buildDate ?? todayStr())
  const payYear = rentCreditPayYear(today)
  /** 과세표준 근사의 4대보험 요율 해 — 빌드 날(SSG·하이드레이션) → 마운트 뒤 기기 날짜 */
  const rateYear = yearOf(today)
  const [tab, setTab] = useState<TabKey>('compare')
  const [inputs, setInputs] = useState<CalcInputs>(DEFAULT_INPUTS)
  const [mounted, setMounted] = useState(false)
  // 반전세 조건(전환율·전환 비율)은 접어 두고, 저장된 값이 기본과 다르면 펼친 채로 복원
  const [semiOpen, setSemiOpen] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = sanitizeStored(JSON.parse(raw))
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setInputs((prev) => ({ ...prev, ...parsed }))
        if ((parsed.conversionRate !== undefined && parsed.conversionRate !== DEFAULT_INPUTS.conversionRate)
          || (parsed.semiJeonseRatio !== undefined && parsed.semiJeonseRatio !== DEFAULT_INPUTS.semiJeonseRatio)) setSemiOpen(true)
      }
    } catch { /* ignore */ }
    setMounted(true)
  }, [])
  useEffect(() => {
    if (!mounted) return
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs)) } catch { /* ignore */ }
  }, [inputs, mounted])

  const update = <K extends keyof CalcInputs>(k: K, v: CalcInputs[K]) =>
    setInputs((prev) => ({ ...prev, [k]: v }))

  const { results, best, breakeven } = useMemo(() => compareAll(inputs, { payYear, rateYear }), [inputs, payYear, rateYear])

  return (
    <div className={styles.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/loan',         label: '대출이자 계산기' },
          { href: '/tools/finance/real-estate',  label: '부동산 투자 수익률' },
          { href: '/tools/finance/savings',      label: '저축액 계산기' },
        ]}
        sources={[
          { label: '국토교통부 실거래가', href: 'https://rt.molit.go.kr' },
          { label: '주택도시보증공사 HUG', href: 'https://www.khug.or.kr' },
        ]}
      >
        실제 계약은 공인중개사·법무사·HUG 사이트에서 확인 필수. 월세 세액공제는 {payYear}년에 낸 월세 기준이고, 금리·세법은 매년 변동 가능. 전세사기 위험 점수는 일반 가이드이므로 정확한 평가는 등기부·실거래가 확인 필요. 임대료 5% 인상은 계약갱신청구권 행사 시만 적용되며 신규 계약은 시세대로.
      </Disclaimer>

      <div className={styles.tabs} role="tablist" aria-label="월세·전세 비교 탭">
        {TABS.map((t) => (
          <button key={t.k}
            type="button"
            role="tab"
            aria-selected={tab === t.k}
            className={`${styles.tab} ${tab === t.k ? styles.tabActive : ''}`}
            onClick={() => setTab(t.k)}>
            {t.l}
          </button>
        ))}
      </div>

      {tab === 'compare' && <CompareTab inputs={inputs} update={update} results={results} best={best} semiOpen={semiOpen} setSemiOpen={setSemiOpen} payYear={payYear} />}
      {tab === 'sim'     && <SimTab inputs={inputs} results={results} breakeven={breakeven} />}
      {tab === 'guide'   && <GuideTab inputs={inputs} payYear={payYear} rateYear={rateYear} />}

    </div>
  )
}

/* ═════════════════════ TAB 1: 빠른 비교 ═════════════════════ */
function CompareTab({ inputs, update, results, best, semiOpen, setSemiOpen, payYear }: {
  inputs: CalcInputs
  update: <K extends keyof CalcInputs>(k: K, v: CalcInputs[K]) => void
  results: OptionResult[]
  best: Option
  semiOpen: boolean
  setSemiOpen: (open: boolean) => void
  payYear: number
}) {
  const rentRate = rentCreditRate(inputs.totalSalary, { payYear, youth: inputs.monthlyTaxCreditYouth })
  const years = Math.floor(inputs.months / 12), restMonths = inputs.months % 12
  const period = years && restMonths ? `${years}년 ${restMonths}개월` : years ? `${years}년` : `${restMonths}개월`
  return (
    <>
    <div className={`${styles.panel} ${styles.comparePanel}`}>
      {/* 입력 — 한 장 안에서 구역을 줄로 나눈다(카드 안 카드 대신). 반전세 조건은 접어 둔다 */}
      <div className={styles.inputs}>
        <section className={styles.sec}>
          <div className={styles.numberRow}>
            <label htmlFor="rj-market">매물 시세</label>
            <CompactInput id="rj-market" value={inputs.marketPrice} onChange={(n) => update('marketPrice', n)} />
          </div>
          <div className={styles.sliderRow}>
            <div className={styles.sliderHead}>
              <span>보유 예정 기간</span>
              <strong>{Math.floor(inputs.months / 12)}년 {inputs.months % 12}개월</strong>
            </div>
            <input type="range" min={6} max={120} step={6} value={inputs.months}
              onChange={(e) => update('months', +e.target.value)} className={styles.slider}
              aria-label="보유 예정 기간"
              aria-valuetext={`${Math.floor(inputs.months / 12)}년 ${inputs.months % 12}개월`} />
          </div>
        </section>

        {/* 전세 옵션 */}
        <section className={styles.sec}>
          <p className={styles.secTitle}>전세 옵션</p>
          <div className={styles.numberRow}>
            <label htmlFor="rj-jeonse-deposit">전세 보증금</label>
            <CompactInput id="rj-jeonse-deposit" value={inputs.jeonseDeposit} onChange={(n) => update('jeonseDeposit', n)} />
          </div>
          <div className={styles.sliderRow}>
            <div className={styles.sliderHead}>
              <span>전세대출 비율</span>
              <strong>{inputs.jeonseLoanRatio}% ({fmtKRW(inputs.jeonseDeposit * inputs.jeonseLoanRatio / 100)})</strong>
            </div>
            <input type="range" min={0} max={80} step={5} value={inputs.jeonseLoanRatio}
              onChange={(e) => update('jeonseLoanRatio', +e.target.value)} className={styles.slider}
              aria-label="전세대출 비율"
              aria-valuetext={`${inputs.jeonseLoanRatio}% (${fmtKRW(inputs.jeonseDeposit * inputs.jeonseLoanRatio / 100)})`} />
          </div>
          <div className={styles.numberRow}>
            <label htmlFor="rj-jeonse-rate">전세대출 금리</label>
            <PercentInput id="rj-jeonse-rate" value={inputs.jeonseLoanRate} onChange={(n) => update('jeonseLoanRate', n)} min={0} max={15} />
          </div>
          <label className={styles.checkLabel}>
            <input type="checkbox" checked={inputs.hugInsurance}
              onChange={(e) => update('hugInsurance', e.target.checked)} />
            <span>HUG 전세보증보험 가입<small>보증료 약 {(inputs.hugRateBp / 100).toFixed(3)}% 참고치</small></span>
          </label>
          <label className={styles.checkLabel}>
            <input type="checkbox" checked={inputs.jeonseLoanDeductionEligible}
              onChange={(e) => update('jeonseLoanDeductionEligible', e.target.checked)} />
            <span>전세대출 이자 소득공제 자격<small>무주택 세대주 + 전용 85㎡ 이하 + 금융기관 대출</small></span>
          </label>
        </section>

        {/* 월세 옵션 */}
        <section className={styles.sec}>
          <p className={styles.secTitle}>월세 옵션</p>
          <div className={styles.numberRow}>
            <label htmlFor="rj-monthly-deposit">월세 보증금</label>
            <CompactInput id="rj-monthly-deposit" value={inputs.monthlyDeposit} onChange={(n) => update('monthlyDeposit', n)} />
          </div>
          <div className={styles.numberRow}>
            <label htmlFor="rj-monthly-rent">월 임대료</label>
            <CompactInput id="rj-monthly-rent" value={inputs.monthlyRent} onChange={(n) => update('monthlyRent', n)} placeholder="1,500,000" />
          </div>
          <label className={styles.checkLabel}>
            <input type="checkbox" checked={inputs.monthlyTaxCreditEligible}
              onChange={(e) => update('monthlyTaxCreditEligible', e.target.checked)} />
            <span>월세 세액공제 자격<small>무주택 + 총급여 {man(RENT_GROSS_CAP)} 이하</small></span>
          </label>
          {inputs.monthlyTaxCreditEligible && youthMatters(payYear, inputs.totalSalary) && (
            <label className={styles.checkLabel}>
              <input type="checkbox" checked={inputs.monthlyTaxCreditYouth}
                onChange={(e) => update('monthlyTaxCreditYouth', e.target.checked)} />
              <span>청년({YOUTH_AGES})<small>총급여 {man(PENSION_CREDIT_GROSS_CUT)} 초과도 {pct(RENT_YOUTH_CREDIT.rate)} — {RENT_YOUTH_CREDIT.untilYear}년에 낸 월세까지</small></span>
            </label>
          )}
          {inputs.monthlyTaxCreditEligible && (
            <p className={styles.smallNote}>
              {rentRate === 0
                ? `✗ 총급여 ${man(RENT_GROSS_CAP)} 초과 — 공제 대상 아님`
                : `✓ 자동 적용: 연 ${man(rentLimitFor(payYear))} 한도 × ${pct(rentRate)} (${payYear}년에 낸 월세 기준)`}
            </p>
          )}
        </section>

        {/* 공통 */}
        <section className={styles.sec}>
          <p className={styles.secTitle}>공통 조건</p>
          <div className={styles.numberRow}>
            <label htmlFor="rj-maintenance">관리비 (월)</label>
            <CompactInput id="rj-maintenance" value={inputs.maintenance} onChange={(n) => update('maintenance', n)} placeholder="200,000" />
          </div>
          <div className={styles.numberRow}>
            <label htmlFor="rj-own-capital">본인 자기자본</label>
            <CompactInput id="rj-own-capital" value={inputs.ownCapital} onChange={(n) => update('ownCapital', n)} />
          </div>
          <div className={styles.numberRow}>
            <label htmlFor="rj-salary" className={styles.labelTwo}>본인 총급여<small>세액·소득공제용</small></label>
            <CompactInput id="rj-salary" value={inputs.totalSalary} onChange={(n) => update('totalSalary', n)} />
          </div>
          <div className={styles.numberRow}>
            <label htmlFor="rj-return">기회비용 기대수익률</label>
            <PercentInput id="rj-return" value={inputs.expectedReturn} onChange={(n) => update('expectedReturn', n)} min={0} max={20} />
          </div>
        </section>

        {/* 반전세 (전월세 전환율) — 기본값이 있는 조건이라 접어 둔다 */}
        <details className={`ui-opts ${styles.opts}`} open={semiOpen} onToggle={(e) => setSemiOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">반전세 조건</span>
            <span className="ui-optsV">전환율 <b>{inputs.conversionRate}%</b> · 보증금 <b>{inputs.semiJeonseRatio}%</b> 월세 전환</span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <p className={styles.optsLead}>반전세 시뮬 (전세 일부 → 월세 전환)</p>
            <div className={styles.numberRow}>
              <label htmlFor="rj-conversion">전월세 전환율</label>
              <PercentInput id="rj-conversion" value={inputs.conversionRate} onChange={(n) => update('conversionRate', n)} min={2} max={10} />
            </div>
            <div className={styles.sliderRow}>
              <div className={styles.sliderHead}>
                <span>월세로 전환할 비율</span>
                <strong>{inputs.semiJeonseRatio}% ({fmtKRW(inputs.jeonseDeposit * inputs.semiJeonseRatio / 100)})</strong>
              </div>
              <input type="range" min={10} max={70} step={5} value={inputs.semiJeonseRatio}
                onChange={(e) => update('semiJeonseRatio', +e.target.value)} className={styles.slider}
                aria-label="월세로 전환할 비율"
                aria-valuetext={`${inputs.semiJeonseRatio}% (${fmtKRW(inputs.jeonseDeposit * inputs.semiJeonseRatio / 100)})`} />
            </div>
            <p className={styles.note}>
              ※ 법정 한도 = 한국은행 기준금리 + 2% (주택임대차보호법). 기준금리 2.5% 기준 약 4.5% — 본인 대출금리({inputs.jeonseLoanRate}%)보다 전환율이 낮으면 반전세 유리.
            </p>
          </div>
        </details>
      </div>
    </div>

    {/* 결과 — 입력 카드 바로 아래 결과 띠: 권장 한 줄(주 결과)을 먼저, 그 아래 옵션별 카드 3장 */}
    <ResultBand title="비교 결과" note={`${period} 누적 기준`}>
      <div className={styles.bestSummary} role="status">
        <strong>권장:</strong> 입력 조건 기준 <strong className={styles.bestText}>{results.find((r) => r.option === best)?.label}</strong>가 누적 비용이 가장 낮습니다.
        가장 비싼 옵션 대비 <strong className={styles.bestText}>{fmtKRW(Math.max(...results.map((r) => r.cumulativeCost)) - Math.min(...results.map((r) => r.cumulativeCost)))}</strong> 절약.
      </div>
      <div className={styles.resultGrid}>
        {results.map((r) => (
          <ResultCard key={r.option} result={r} months={inputs.months} isBest={r.option === best} />
        ))}
      </div>
      <p className={styles.note}>
        ※ HUG 보증료율은 보증금액·주택유형·부채비율에 따라 약 0.097~0.211%로 달라집니다 (HUG 공식 산정 기준 확인 필요).
      </p>
    </ResultBand>
    </>
  )
}

/* ─── 결과 카드 컴포넌트 ─── */
function ResultCard({ result, months, isBest }: { result: OptionResult; months: number; isBest: boolean }) {
  const yearMonths = `${Math.floor(months/12)}년 ${months%12}개월`
  return (
    <div className={`${styles.resultCard} ${isBest ? styles.resultCardBest : ''}`}>
      {isBest && <span className={styles.bestBadge}>BEST</span>}
      <p className={styles.resultLabel}>{result.label}</p>
      <p className={styles.resultMonthly}>월 <strong>{fmtKRW(result.monthlyNetCost)}</strong></p>
      <p className={styles.resultCum}>{yearMonths} 누적 <strong>{fmtKRW(result.cumulativeCost)}</strong></p>

      <div className={styles.breakdown}>
        {result.monthlyInterest > 0 && <div><span>대출이자</span><span>{fmtKRW(result.monthlyInterest)}</span></div>}
        {result.monthlyOpportunity > 0 && <div><span>보증금 기회비용</span><span>{fmtKRW(result.monthlyOpportunity)}</span></div>}
        {result.monthlyRentPaid > 0 && <div><span>월 임대료</span><span>{fmtKRW(result.monthlyRentPaid)}</span></div>}
        {result.monthlyMaintenance > 0 && <div><span>관리비</span><span>{fmtKRW(result.monthlyMaintenance)}</span></div>}
        {result.monthlyInsurance > 0 && <div><span>HUG 보증료</span><span>{fmtKRW(result.monthlyInsurance)}</span></div>}
        {result.monthlyTaxSaving > 0 && <div className={styles.saving}><span>{result.option === 'jeonse' ? '소득공제 절세' : result.option === 'semi' ? '세액·소득공제 절세' : '세액공제'}</span><span>-{fmtKRW(result.monthlyTaxSaving)}</span></div>}
      </div>

      {result.taxCreditAnnual > 0 && (
        <p className={styles.taxBadge}>연 절세 <strong>{fmtKRW(result.taxCreditAnnual)}</strong></p>
      )}

      <div className={styles.riskBox}>
        <p className={styles.riskTitle}>위험 요인</p>
        {result.riskFactors.slice(0, 3).map((rf, i) => (
          <p key={i} className={styles.riskItem}>• {rf}</p>
        ))}
      </div>
    </div>
  )
}

/* ═════════════════════ TAB 2: 시간 시뮬 ═════════════════════ */
function SimTab({ inputs, results, breakeven }: {
  inputs: CalcInputs
  results: OptionResult[]
  breakeven: Record<string, number | null>
}) {
  // ROI 시나리오 — 자기자본 기준
  const roi = useMemo(() => simulateOpportunity(inputs.ownCapital, inputs.months), [inputs.ownCapital, inputs.months])

  return (
    <div className={styles.panel}>
      {/* 누적 비용 그래프 */}
      <section>
        <label className={styles.label}>누적 비용 시뮬레이션 <span className={styles.labelSub}>({inputs.months}개월)</span></label>
        <CumulativeChart results={results} />

        {/* 손익분기점 */}
        <div className={styles.breakevenBox}>
          {breakeven.jeonse_vs_monthly !== null && (
            <p>전세 ↔ 월세 손익분기점: <strong>{breakeven.jeonse_vs_monthly}개월 ({Math.floor(breakeven.jeonse_vs_monthly!/12)}년 {breakeven.jeonse_vs_monthly! % 12}개월)</strong></p>
          )}
          {breakeven.jeonse_vs_semi !== null && (
            <p>전세 ↔ 반전세 손익분기점: <strong>{breakeven.jeonse_vs_semi}개월</strong></p>
          )}
          {breakeven.monthly_vs_semi !== null && (
            <p>월세 ↔ 반전세 손익분기점: <strong>{breakeven.monthly_vs_semi}개월</strong></p>
          )}
          {Object.values(breakeven).every((v) => v === null) && (
            <p className={styles.note}>이 기간 내 손익분기점이 발생하지 않음 — 한 옵션이 일관되게 우위.</p>
          )}
        </div>
      </section>

      {/* ROI 시뮬 */}
      <section>
        <label className={styles.label}>자기자본 ROI 시뮬 <span className={styles.labelSub}>(보증금에 묶지 않고 운용 시)</span></label>
        {inputs.ownCapital > 0 ? (
          <RoiChart scenarios={roi} initial={inputs.ownCapital} months={inputs.months} />
        ) : (
          <p className={styles.note}>본인 자기자본을 입력하면 운용 시뮬레이션 차트가 표시됩니다.</p>
        )}
        <div className={styles.roiTable}>
          <div className={styles.roiHead}>
            <span>시나리오</span>
            <span>{Math.floor(inputs.months/12)}년 후 평가액</span>
            <span>증가액</span>
          </div>
          {roi.map((s) => (
            <div key={s.label} className={styles.roiRow}>
              <span>{s.label}</span>
              <span><strong>{fmtKRW(s.finalValue)}</strong></span>
              <span className={styles.roiGain}>+{fmtKRW(s.finalValue - inputs.ownCapital)}</span>
            </div>
          ))}
        </div>
        <p className={styles.note}>
          자기자본 {fmtKRW(inputs.ownCapital)}을 전세 보증금에 묶으면 위 수익을 포기하는 것 — 본 도구는 기대수익률 {inputs.expectedReturn}%로 기회비용을 자동 반영합니다.
        </p>
      </section>
    </div>
  )
}

/* SVG 누적 비용 차트 */
function CumulativeChart({ results }: { results: OptionResult[] }) {
  const W = 600, H = 320, padL = 80, padR = 20, padT = 18, padB = 48
  const allValues = results.flatMap((r) => r.monthlySeries)
  const maxV = Math.max(...allValues, 1)
  const months = results[0]?.monthlySeries.length || 1
  const colors: Record<Option, string> = { jeonse: 'var(--cyan-600)', monthly: 'var(--red-600)', semi: 'var(--sky-500)' }

  const xOf = (i: number) => padL + (i / Math.max(1, months - 1)) * (W - padL - padR)
  const yOf = (v: number) => padT + (H - padT - padB) - (v / maxV) * (H - padT - padB)

  return (
    <div className={styles.chartWrap}>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.chartSvg} preserveAspectRatio="xMidYMid meet">
        {/* y-axis grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={padL} y1={padT + (H - padT - padB) * (1 - t)} x2={W - padR} y2={padT + (H - padT - padB) * (1 - t)}
              stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" opacity={0.5} />
            <text x={padL - 8} y={padT + (H - padT - padB) * (1 - t) + 5}
              fill="var(--muted)" fontSize="15" textAnchor="end" fontWeight="600">
              {fmtKRW(maxV * t)}
            </text>
          </g>
        ))}

        {/* x-axis labels */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <text key={t} x={padL + (W - padL - padR) * t} y={H - 16}
            fill="var(--muted)" fontSize="15" textAnchor="middle" fontWeight="600">
            {Math.floor(months * t)}개월
          </text>
        ))}

        {/* lines */}
        {results.map((r) => (
          <polyline key={r.option}
            points={r.monthlySeries.map((v, i) => `${xOf(i)},${yOf(v)}`).join(' ')}
            stroke={colors[r.option]} strokeWidth="3" fill="none" strokeLinejoin="round" />
        ))}
      </svg>
      <div className={styles.legend}>
        {results.map((r) => (
          <span key={r.option} className={styles.legendItem}>
            <span className={styles.legendDot} style={{ background: colors[r.option] }} />
            {r.label} <strong>{fmtKRW(r.cumulativeCost)}</strong>
          </span>
        ))}
      </div>
    </div>
  )
}

/* ROI SVG 차트 */
function RoiChart({ scenarios, initial, months }: { scenarios: ReturnType<typeof simulateOpportunity>; initial: number; months: number }) {
  const W = 600, H = 260, padL = 90, padR = 20, padT = 18, padB = 40
  const all = scenarios.flatMap((s) => s.series)
  const maxV = Math.max(...all, initial)
  const colors = ['var(--cyan-600)', 'var(--sky-500)', 'var(--orange-600)', '#E11D48']

  const xOf = (i: number) => padL + (i / Math.max(1, months - 1)) * (W - padL - padR)
  const span = Math.max(1, maxV - initial * 0.95) // 자기자본 0원이면 분모 0 → NaN 좌표 방지
  const yOf = (v: number) => padT + (H - padT - padB) - ((v - initial * 0.95) / span) * (H - padT - padB)

  return (
    <div className={styles.chartWrap}>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.chartSvg} preserveAspectRatio="xMidYMid meet">
        {[0, 0.5, 1].map((t) => (
          <line key={t} x1={padL} y1={padT + (H - padT - padB) * (1 - t)} x2={W - padR} y2={padT + (H - padT - padB) * (1 - t)}
            stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" opacity={0.4} />
        ))}
        <text x={padL - 8} y={yOf(initial) + 5} fill="var(--muted)" fontSize="15" textAnchor="end" fontWeight="600">
          {fmtKRW(initial)}
        </text>
        <text x={padL - 8} y={yOf(maxV) + 5} fill="var(--muted)" fontSize="15" textAnchor="end" fontWeight="600">
          {fmtKRW(maxV)}
        </text>
        {/* x-axis labels */}
        {[0, 0.5, 1].map((t) => (
          <text key={t} x={padL + (W - padL - padR) * t} y={H - 12}
            fill="var(--muted)" fontSize="15" textAnchor="middle" fontWeight="600">
            {Math.floor(months * t)}개월
          </text>
        ))}
        {scenarios.map((s, idx) => (
          <polyline key={s.label}
            points={s.series.map((v, i) => `${xOf(i)},${yOf(v)}`).join(' ')}
            stroke={colors[idx]} strokeWidth="2.5" fill="none" strokeLinejoin="round" />
        ))}
      </svg>
      <div className={styles.legend}>
        {scenarios.map((s, idx) => (
          <span key={s.label} className={styles.legendItem}>
            <span className={styles.legendDot} style={{ background: colors[idx] }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  )
}

/* ═════════════════════ TAB 3: 가이드·체크리스트 ═════════════════════ */
function GuideTab({ inputs, payYear, rateYear }: { inputs: CalcInputs; payYear: number; rateYear: number }) {
  const [risk, setRisk] = useState({
    hugInsured: inputs.hugInsurance,
    registered: false,
    registryChecked: false,
    landlordVerified: false,
    realPriceChecked: false,
    multipleHouseholds: false,
  })

  // 시세 미입력(0)이면 전세가율 null(미판정) — 0으로 두면 '80% 이하 확인됨'이라는 거짓 안전 판정이 되고,
  // Math.max(1, 시세)는 보증금×100%라는 거짓 비율을 냈다. 미판정은 다른 미확인 항목처럼 점수에 가산한다.
  const hasMarketPrice = inputs.marketPrice > 0
  const jeonsePriceRatio = hasMarketPrice ? (inputs.jeonseDeposit / inputs.marketPrice) * 100 : null
  const assessment = useMemo(() => assessRisk({
    jeonsePriceRatio,
    ...risk,
  }), [jeonsePriceRatio, risk])

  const levelColor: Record<typeof assessment.level, string> = {
    low: 'var(--emerald-600)', medium: 'var(--amber-600)', high: 'var(--orange-600)', danger: 'var(--red-600)',
  }
  const levelText: Record<typeof assessment.level, string> = {
    low: '낮음 ✓', medium: '주의', high: '높음', danger: '위험',
  }

  return (
    <div className={styles.panel}>
      {/* 전세사기 위험 점수 */}
      <section>
        <label className={styles.label}>전세사기 위험 점수 <span className={styles.labelSub}>(체크박스 선택)</span></label>
        <div className={styles.riskScoreCard} style={{ borderColor: `color-mix(in srgb, ${levelColor[assessment.level]} 38%, transparent)` }}>
          <p className={styles.riskScoreLabel}>위험 점수</p>
          <p className={styles.riskScoreBig} style={{ color: levelColor[assessment.level] }}>
            {assessment.totalScore} <span className={styles.riskScoreUnit}>/{assessment.maxScore}</span>
          </p>
          <p className={styles.riskScoreLevel} style={{ color: levelColor[assessment.level] }}>
            {levelText[assessment.level]}
          </p>
          <p className={styles.note}>{jeonsePriceRatio !== null ? `전세가율 ${jeonsePriceRatio.toFixed(0)}% (시세 대비)` : '매물 시세를 입력하면 전세가율을 자동 판정합니다'} · 확인한 항목에 체크하면 점수가 내려갑니다</p>
        </div>

        <div className={styles.riskFactorsList}>
          {assessment.factors.map((f) => { const [main, sub] = splitLabel(f.safeLabel); return (
            <label key={f.id} className={`${styles.riskFactor} ${f.applied ? styles.riskFactorApplied : ''}`}>
              {f.id === 'high_ratio' ? (
                <input type="checkbox" checked={!f.applied} disabled />
              ) : (
                <input
                  type="checkbox"
                  checked={!f.applied}
                  onChange={(e) => {
                    const checked = e.target.checked
                    if (f.id === 'hug')        setRisk((p) => ({ ...p, hugInsured: checked }))
                    if (f.id === 'register')   setRisk((p) => ({ ...p, registered: checked }))
                    if (f.id === 'registry')   setRisk((p) => ({ ...p, registryChecked: checked }))
                    if (f.id === 'landlord')   setRisk((p) => ({ ...p, landlordVerified: checked }))
                    if (f.id === 'realprice')  setRisk((p) => ({ ...p, realPriceChecked: checked }))
                    if (f.id === 'multi')      setRisk((p) => ({ ...p, multipleHouseholds: !checked }))
                  }}
                />
              )}
              <div>
                <span className={styles.riskFactorLabel}>{main}{sub && <small>{sub}</small>}</span>
                <span className={styles.riskFactorWeight}>{f.applied ? `미확인 +${f.weight}점` : '확인됨'}</span>
              </div>
            </label>
          ) })}
        </div>

        {assessment.recommendations.length > 0 && (
          <div className={styles.optionCard}>
            <p className={styles.gapTitle}>권장 조치</p>
            <ul className={styles.recList}>
              {assessment.recommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 절세 가이드 */}
      <section className={styles.optionCard}>
        <p className={styles.gapTitle}>절세 가이드</p>
        <div className={styles.savingGuide}>
          <div>
            <p className={styles.savingTitle}>월세 세액공제</p>
            <p className={styles.savingDesc}>
              조건: <strong>무주택자 + 총급여 {man(RENT_GROSS_CAP)} 이하 + 근로소득자</strong>.
              연 {man(rentLimitFor(payYear))} 한도({payYear}년에 낸 월세) × {pct(RENT_RATE_LOW)} (총급여 {man(PENSION_CREDIT_GROSS_CUT)} 이하) / {pct(RENT_RATE_HIGH)} ({man(PENSION_CREDIT_GROSS_CUT)}~{man(RENT_GROSS_CAP)}). 월세 약 {man(Math.round(rentLimitFor(payYear) / 12 / 10_000) * 10_000)} 이상 납부 시 한도 도달.
              {RENT_LIMIT_CHANGE_YEAR}년 1월부터 낸 월세는 한도가 연 {man(rentLimitFor(RENT_LIMIT_CHANGE_YEAR - 1))}에서 {man(rentLimitFor(RENT_LIMIT_CHANGE_YEAR))}으로 늘고, {YOUTH_AGES} 청년은 총급여 {man(RENT_GROSS_CAP)} 이하면 {pct(RENT_YOUTH_CREDIT.rate)}입니다({RENT_YOUTH_CREDIT.fromYear}~{RENT_YOUTH_CREDIT.untilYear}년에 낸 월세, 2026년 12월 국회를 통과한 세법 개정).
              <strong>같은 월세액에 대해 현금영수증(신용카드 등) 소득공제와는 중복 불가</strong> — 둘 중 유리한 쪽 선택.
            </p>
          </div>
          <div>
            <p className={styles.savingTitle}>전세대출 이자 소득공제</p>
            <p className={styles.savingDesc}>
              원리금 상환액의 <strong>{pct(HOUSING_RENT_LOAN.rate)}, 한도 {man(HOUSING_RENT_LOAN.limit)}</strong>까지 소득공제. 무주택 세대주 + 국민주택규모(85㎡) 이하.
              한계세율만큼 절세 — 입력한 총급여라면 한도를 다 채울 때 연 약 {fmtKRW(jeonseLoanDeduction(HOUSING_RENT_LOAN.limit / HOUSING_RENT_LOAN.rate, inputs.totalSalary, true, rateYear))} (지방소득세 포함, 과세표준 근사).
              {HOUSING_RENT_LOAN.spouseFromYear}년 상환분부터는 세대주와 다른 시·군·구에 사는 세대주의 배우자(근로자)도 받을 수 있습니다(한도는 세대주와 합산).
            </p>
          </div>
          <div>
            <p className={styles.savingTitle}>현금영수증 (세액공제 자격 없을 때)</p>
            <p className={styles.savingDesc}>
              월세 세액공제 자격이 안 되면 대안. 임대인이 거부해도 홈택스에서 직접 신고 가능, 신용카드 등 소득공제로 반영.
              <strong>세액공제를 받는 월세액에는 중복 적용되지 않습니다.</strong>
            </p>
          </div>
        </div>
      </section>

      {/* 계약 전 체크리스트 */}
      <section>
        <label className={styles.label}>계약 전 체크리스트</label>
        <ol className={styles.contractList}>
          <li><strong>등기부등본 발급</strong> (대법원 인터넷등기소 700원) — 근저당·신탁·압류 확인</li>
          <li><strong>국토부 실거래가 확인</strong> (rt.molit.go.kr) — 시세 대비 전세가율 80% 미만 권장</li>
          <li><strong>임대인 신분증 vs 등기부 명의</strong> 일치 확인 — 대리계약 시 위임장·인감증명서</li>
          <li><strong>다가구·다세대 시 선순위 보증금 확인</strong> — 전체 보증금 합계가 시세 70% 이내</li>
          <li><strong>HUG 전세보증보험</strong> 가입 가능 여부 확인 (전세가율 90% 이하, 시세 7억 이하 등)</li>
          <li><strong>계약서 특약</strong> — 보증금 반환 지연 시 이자, 수리비 부담 등</li>
          <li><strong>잔금일 당일</strong> — 등기부 재확인 (계약 후 근저당 추가 가능) → 잔금 송금 → 확정일자 + 전입신고</li>
          <li><strong>입주 후</strong> — HUG 보증보험 가입 (신청기한은 전세계약기간의 1/2 경과 전 등 상품별 상이 — HUG 확인)</li>
        </ol>
      </section>

      {/* 관련 도구 */}
      <section className={styles.optionCard}>
        <p className={styles.gapTitle}>관련 도구</p>
        <ul className={styles.relatedList}>
          <li><Link href="/tools/finance/loan">대출이자 계산기</Link> — 전세자금대출 원리금균등·금리 시뮬</li>
          <li><Link href="/tools/finance/real-estate">부동산 수익률 계산기</Link> — 매수 결정 시</li>
          <li><Link href="/tools/finance/savings">저축액 계산기</Link> — 월세 절약분 저축 시뮬</li>
          <li><Link href="/tools/finance/compound">복리 계산기</Link> — 자기자본 운용 시 장기 수익</li>
        </ul>
      </section>
    </div>
  )
}

/** '이름 (조건)'·'이름 — 설명' → [이름, 조건] — 좁은 화면에서 괄호 안 조건이 이름을 두 줄로 접지 않게 작은 줄로 내린다 */
function splitLabel(s: string): [string, string] {
  const m = /^(.+?) \((.+)\)$/.exec(s) ?? /^(.+?) — (.+)$/.exec(s)
  return m ? [m[1], m[2]] : [s, '']
}

/* ─── 공통 입력 컴포넌트 ─── */
function CompactInput({ id, value, onChange, placeholder }: { id?: string; value: number; onChange: (n: number) => void; placeholder?: string }) {
  return (
    <div className={styles.compactInputWrap}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        className={styles.compactInput}
        value={value.toLocaleString()}
        placeholder={placeholder}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/[^0-9]/g, '')) || 0
          onChange(Math.min(100_000_000_000, n))
        }}
      />
      <span>원</span>
    </div>
  )
}

/** % 입력 — 문자열 버퍼로 빈칸·'4.' 같은 중간 입력을 허용하고, 범위 클램프는 blur 때만 (비우는 즉시 min으로 채워지던 문제 수정) */
function PercentInput({ id, value, onChange, min = 0, max = 20 }: { id?: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const [buf, setBuf] = useState<string | null>(null)
  const display = buf !== null ? buf : String(value)
  return (
    <div className={styles.compactInputWrap}>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        className={styles.percentInput}
        value={display}
        onChange={(e) => {
          const v = e.target.value.replace(/[^0-9.]/g, '')
          if (!/^\d{0,3}(\.\d{0,2})?$/.test(v)) return
          setBuf(v)
          const n = parseFloat(v)
          if (Number.isFinite(n) && n >= min && n <= max) onChange(n)
        }}
        onBlur={() => {
          if (buf !== null) {
            const n = parseFloat(buf)
            onChange(Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : value)
          }
          setBuf(null)
        }}
      />
      <span>%</span>
    </div>
  )
}
