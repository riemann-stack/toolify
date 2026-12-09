'use client'

import Disclaimer from '@/components/Disclaimer'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { todayStr, yearOf } from '@/lib/date'
import { pensionBaseAt, minHourlyWageFor, minHourlyWageYearFor } from '@/lib/krInsuranceRates'
import { WITHHOLDING_CHILD_AGE } from '@/lib/krIncomeTax'
import { childTaxCredit } from '@/lib/krYearEndTax'
import styles from './salary.module.css'
import RollingNumber from '@/components/RollingNumber'
import {
  NON_TAXABLE_ITEMS, salaryRateYearAt,
  calcSalary, reverseCalcSalary,
  calcHourlyWage, getSalaryPercentile,
  buildNetTargetTable,
  won, formatEok, parseAmount, manwonText,
} from './salaryUtils'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'

/* 공제 표 셀용 — 천단위 콤마만 (원 단위는 카드 라벨에 표기, 큰 금액도 열에 맞게) */
const wn = (n: number) => Math.round(n).toLocaleString('ko-KR')

/* 자녀 칸 안내 — 자녀 1명 세액공제 연액(lib/krYearEndTax)과 월 환산(만원, 소수 첫째 자리) */
/** 자녀세액공제(lib/krYearEndTax childTaxCredit) — 1명·2명 금액과 3명째부터 1명당 더하는 금액 */
const CHILD_CREDIT_ONE = childTaxCredit(1)
const CHILD_CREDIT_TWO = childTaxCredit(2)
const CHILD_CREDIT_EACH_MORE = childTaxCredit(3) - CHILD_CREDIT_TWO

/* 금액 입력 — 실시간 천 단위 콤마 (dsr 패턴) */
const comma = (v: string): string => {
  const n = v.replace(/[^\d]/g, '')
  return n ? parseInt(n, 10).toLocaleString('ko-KR') : ''
}

/* 기준일 — 4대보험 요율 연도(1월 1일)·국민연금 기준소득월액 상·하한(매년 7월 개정) 구간·최저시급 선택용.
   SSG와 hydration 첫 렌더는 page.tsx가 넘긴 빌드일을 같이 쓰고(불일치 없음), 직후 기기 날짜로 재평가
   (4-insurance · national-pension과 같은 패턴) — 12월 31일에 빌드한 화면을 1월 1일에 열어도 새해 요율로 다시 계산 */
const noopSubscribe = () => () => {}
function useAsOfDate(buildDate: string): string {
  return useSyncExternalStore(noopSubscribe, todayStr, () => buildDate)
}

type Tab = 'main' | 'reverse'

const TABS: { id: Tab; name: string }[] = [
  { id: 'main',    name: '실수령액', },
  { id: 'reverse', name: '역산',     },
]

const TAB_ACTIVE: Record<Tab, string> = {
  main:    styles.tabActive,
  reverse: styles.tabActiveReverse,
}

const PRESETS = [
  { label: '5,000만', value: 50_000_000 },
  { label: '1억',     value: 100_000_000 },
  { label: '1.5억',   value: 150_000_000 },
]

export default function SalaryClient({ buildDate }: { buildDate?: string }) {
  const [tab, setTab] = useState<Tab>('main')
  const asOf = useAsOfDate(buildDate ?? todayStr())
  const pensionBase = useMemo(() => pensionBaseAt(asOf), [asOf])
  const rateYear = salaryRateYearAt(asOf)
  const minWageYear = minHourlyWageYearFor(yearOf(asOf))
  const minWage = minHourlyWageFor(minWageYear)

  /* 공통 입력 */
  const [annualMan, setAnnualMan] = useState('5,000')
  const [dependents, setDependents] = useState(1)
  const [childrenCount, setChildrenCount] = useState(0)

  /* 비과세 */
  const [nonTaxableSelected, setNonTaxableSelected] = useState<Record<string, boolean>>({
    meal: false, transport: false, childcare: false, research: false,
  })
  const [extraNonTaxable, setExtraNonTaxable] = useState('0')

  const annualGross = useMemo(() => {
    const n = parseAmount(annualMan)
    return n * 10_000  // 만원 → 원
  }, [annualMan])

  const nonTaxableMonthly = useMemo(() => {
    let sum = 0
    for (const item of NON_TAXABLE_ITEMS) {
      if (nonTaxableSelected[item.id]) sum += item.monthlyMax
    }
    sum += parseAmount(extraNonTaxable)
    return sum
  }, [nonTaxableSelected, extraNonTaxable])

  /* 접힌 비과세 칸 요약 — 고른 항목 이름(+ 직접 입력) */
  const nonTaxablePicked = useMemo(() => [
    ...NON_TAXABLE_ITEMS.filter(it => nonTaxableSelected[it.id]).map(it => it.name),
    ...(parseAmount(extraNonTaxable) > 0 ? ['기타'] : []),
  ], [nonTaxableSelected, extraNonTaxable])

  const valid = annualGross >= 1_000_000 && annualGross <= 5_000_000_000

  const result = useMemo(() => {
    if (!valid) return null
    return calcSalary({
      grossYearly: annualGross, dependents, childrenCount,
      nonTaxableMonthly, isInsured: true, pensionBase, rateYear,
    })
  }, [valid, annualGross, dependents, childrenCount, nonTaxableMonthly, pensionBase, rateYear])

  const percentile = useMemo(() => getSalaryPercentile(annualGross), [annualGross])

  /* 탭 2 — 역산 */
  const [targetNetMan, setTargetNetMan] = useState('300')
  const targetNetMonthly = parseAmount(targetNetMan) * 10_000
  const reverseResult = useMemo(() => {
    if (targetNetMonthly < 500_000) return null
    return reverseCalcSalary({
      targetNetMonthly, dependents, childrenCount, nonTaxableMonthly, pensionBase, rateYear,
    })
  }, [targetNetMonthly, dependents, childrenCount, nonTaxableMonthly, pensionBase, rateYear])

  const targetTable = useMemo(
    () => buildNetTargetTable(dependents, childrenCount, nonTaxableMonthly, pensionBase, rateYear),
    [dependents, childrenCount, nonTaxableMonthly, pensionBase, rateYear],
  )

  /* 실수령액 탭 — 체감 시급 옵션 (통합) */
  const [showHourly, setShowHourly] = useState(false)
  const [weeklyHours, setWeeklyHours] = useState(40)
  const [weeklyOvertime, setWeeklyOvertime] = useState(5)
  const [dailyCommute, setDailyCommute] = useState(60)
  const [vacationDays, setVacationDays] = useState(15)

  const hourly = useMemo(() => {
    if (!result) return null
    return calcHourlyWage({
      yearly: annualGross, netYearly: result.netYearly,
      weeklyHours, weeklyOvertime, dailyCommuteMin: dailyCommute, vacationDays,
    })
  }, [result, annualGross, weeklyHours, weeklyOvertime, dailyCommute, vacationDays])

  /* 복사 */
  const [copied, setCopied] = useState(false)
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* */ }
  }

  /* 도넛 차트 */
  const donut = useMemo(() => {
    if (!result) return null
    const total = result.grossMonthly
    if (total <= 0) return null
    // 실수령 = 과세분 실수령 + 비과세(이미 실수령에 포함). 비과세를 별도 조각으로 보일 땐
    // 실수령에서 떼어내 중복 집계를 방지 → 모든 조각 합 = grossMonthly
    const hasNonTax = result.nonTaxableMonthly > 0
    const takeHomeTaxable = Math.max(0, result.netMonthly - result.nonTaxableMonthly)
    const segments = [
      { name: hasNonTax ? '실수령(과세분)' : '실수령', value: takeHomeTaxable, color: 'var(--accent)' },
      { name: '4대보험', value: result.totalInsurance, color: 'var(--cyan-600)' },
      { name: '세금',    value: result.totalTax,       color: 'var(--orange-600)' },
    ]
    if (hasNonTax) {
      segments.push({ name: '비과세 수당', value: result.nonTaxableMonthly, color: 'var(--emerald-600)' })
    }
    // 합계 = 과세실수령 + 비과세 + 4대보험 + 세금 = grossMonthly
    const sumForDonut = segments.reduce((s, x) => s + x.value, 0)
    let acc = 0
    const r = 56, cx = 80, cy = 80
    const arcs = segments.map(s => {
      const start = (acc / sumForDonut) * 2 * Math.PI - Math.PI / 2
      acc += s.value
      const end = (acc / sumForDonut) * 2 * Math.PI - Math.PI / 2
      const large = end - start > Math.PI ? 1 : 0
      const x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start)
      const x2 = cx + r * Math.cos(end),   y2 = cy + r * Math.sin(end)
      return {
        ...s,
        d: `M${cx},${cy} L${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${large} 1 ${x2.toFixed(2)},${y2.toFixed(2)} Z`,
      }
    })
    return { arcs, sumForDonut }
  }, [result])

  /* ─────────────────── 렌더 ─────────────────── */
  return (
    <div className={styles.wrap}>

      {/* 면책 */}
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/year-end-tax', label: '연말정산' },
          { href: '/tools/finance/loan', label: '대출이자 계산기' },
          { href: '/tools/finance/compound', label: '복리 계산기' }
        ]}
        sources={[
          { label: '국세청 홈택스', href: 'https://hometax.go.kr' },
          { label: '국민연금공단', href: 'https://www.nps.or.kr' },
          { label: '국민건강보험공단', href: 'https://www.nhis.or.kr' },
        ]}
      >
        {rateYear}년 4대보험 요율
      </Disclaimer>

      {/* 탭 */}
      <div className={styles.tabs} role="tablist" aria-label="연봉 계산 모드">
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`${styles.tabBtn} ${tab === t.id ? TAB_ACTIVE[t.id] : ''}`}
            onClick={() => setTab(t.id)}>
            {t.name}
          </button>
        ))}
      </div>

      {/* 입력 카드 한 장 — 탭별 주 입력 · 부양가족 · 자녀 · 비과세(접기) (휴대폰 입력 줄이기 2026-12) */}
      <div className={`${styles.card} ${styles.inputCard}`}>
        {tab === 'main' ? (
          /* 세전 연봉 — 실수령액 탭 */
          <div className={styles.sec}>
            <label className={styles.cardLabel} htmlFor="salary-salary">세전 연봉 (만원)</label>
            <div className={styles.inputRow}>
              <input id="salary-salary" className={styles.numInput} type="text" inputMode="numeric"
                placeholder="5,000" value={annualMan} onChange={e => setAnnualMan(comma(e.target.value))} />
              <span className={styles.unit}>만원</span>
            </div>
            <div className={`${styles.optionRow5} ${styles.presetRow}`}>
              {PRESETS.map(p => (
                <button key={p.value} type="button"
                  aria-pressed={parseAmount(annualMan) * 10_000 === p.value}
                  className={`${styles.optionBtn} ${parseAmount(annualMan) * 10_000 === p.value ? styles.optionActive : ''}`}
                  onClick={() => setAnnualMan(comma(String(p.value / 10_000)))}>
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* 원하는 월 실수령액 — 역산 탭 */
          <div className={styles.sec}>
            <label className={styles.cardLabel} htmlFor="salary-f6">원하는 월 실수령액 (만원)</label>
            <div className={styles.inputRow}>
              <input id="salary-f6" className={styles.numInput} type="text" inputMode="numeric"
                placeholder="300" value={targetNetMan} onChange={e => setTargetNetMan(comma(e.target.value))}
                aria-describedby="salary-f6-help" />
              <span className={styles.unit}>만원/월</span>
            </div>
            <div className={`${styles.optionRow5} ${styles.presetRow}`}>
              {[200, 250, 300, 400, 500].map(v => (
                <button key={v} type="button" aria-pressed={parseAmount(targetNetMan) === v}
                  className={`${styles.optionBtn} ${parseAmount(targetNetMan) === v ? styles.optionActive : ''}`}
                  onClick={() => setTargetNetMan(String(v))}>
                  {v}만
                </button>
              ))}
            </div>
            <p className={styles.secHint} id="salary-f6-help">월 실수령액 → 필요한 세전 연봉을 거꾸로 계산합니다</p>
          </div>
        )}

        {/* 부양가족 + 자녀 — 모든 탭 공통(공제 계산에 사용), 휴대폰에서도 한 줄 6칸 */}
        <div className={styles.sec}>
          <span className={styles.cardLabel} id="salary-dep-l">부양가족 (본인 포함)</span>
          <div className={styles.optionRow6} role="group" aria-labelledby="salary-dep-l">
            {[1, 2, 3, 4, 5, 6].map(n => (
              <button key={n} type="button" aria-pressed={dependents === n}
                className={`${styles.optionBtn} ${dependents === n ? styles.optionActive : ''}`}
                onClick={() => setDependents(n)}>{n === 6 ? '6+' : `${n}명`}</button>
            ))}
          </div>
          <p className={styles.secHint}>ⓘ 6명 이상은 6명으로 계산합니다 — 7명 이상이면 실제 원천징수액이 이보다 적을 수 있어요</p>
        </div>
        <div className={styles.sec}>
          {/* 간이세액표(매달 원천징수)의 자녀 기준(lib/krIncomeTax WITHHOLDING_CHILD_AGE) — 연말정산 자녀세액공제(lib/krYearEndTax, 2026 귀속 9세 이상)와 다르다. 일부러 8세 (/updates 2026-09-26) */}
          <span className={styles.cardLabel} id="salary-child-l">{WITHHOLDING_CHILD_AGE.min}세 이상 {WITHHOLDING_CHILD_AGE.max}세 이하 자녀 <span className={styles.cardLabelHint}>(만 나이)</span></span>
          <div className={styles.optionRow6} role="group" aria-labelledby="salary-child-l">
            {[0, 1, 2, 3, 4, 5].map(n => (
              <button key={n} type="button" aria-pressed={childrenCount === n}
                className={`${styles.optionBtn} ${childrenCount === n ? styles.optionActive : ''}`}
                onClick={() => setChildrenCount(n)}>{n === 5 ? '5+' : `${n}명`}</button>
            ))}
          </div>
          <p className={styles.secHint}>ⓘ 5명 이상 동일 처리 · 세액공제 연 1명 {manwonText(CHILD_CREDIT_ONE)}·2명 {manwonText(CHILD_CREDIT_TWO)}, 3명부터 1명당 {manwonText(CHILD_CREDIT_EACH_MORE)} 더</p>
        </div>

        {/* 비과세 — 접기(요약에 고른 항목·월 합계) */}
        <details className={`ui-opts ${styles.opts}`}>
          <summary>
            <span className="ui-optsL">비과세 항목</span>
            <span className="ui-optsV">
              {nonTaxablePicked.length > 0 ? nonTaxablePicked.join('·') : '식대 등 (선택)'} · 월 <b>{won(nonTaxableMonthly)}</b>
            </span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <div className={styles.checkRow}>
              {NON_TAXABLE_ITEMS.map(it => (
                <label key={it.id}
                  className={`${styles.checkItem} ${nonTaxableSelected[it.id] ? styles.checkItemActive : ''}`}>
                  <input type="checkbox"
                    checked={!!nonTaxableSelected[it.id]}
                    onChange={e => setNonTaxableSelected({ ...nonTaxableSelected, [it.id]: e.target.checked })} />
                  <strong>{it.name}{it.recommended && ' ★'}</strong>
                  <span className={styles.checkAmount}>월 {won(it.monthlyMax)}</span>
                  <small>{it.desc}</small>
                </label>
              ))}
            </div>
            <details style={{ marginTop: 8 }}>
              <summary style={{ cursor: 'pointer', fontSize: 14, color: 'var(--muted)' }}>
                기타 비과세 직접 입력
              </summary>
              <div className={styles.inputRow} style={{ marginTop: 8 }}>
                <input id="salary-extra-nontax" aria-label="기타 비과세 금액 (원/월)" className={styles.numInput} type="text" inputMode="numeric"
                  placeholder="0" value={extraNonTaxable} onChange={e => setExtraNonTaxable(comma(e.target.value))} />
                <span className={styles.unit}>원/월</span>
              </div>
            </details>
          </div>
        </details>
      </div>

      {/* 모바일 미니 결과 바는 사이트 공용 '결과 보기' 띠(components/ResultPeek, ToolPage가 자동)로 옮겼다(2026-12) */}

      {tab === 'main' && !valid && (
        <div className={styles.empty}>
          <div className={styles.emptyTitle}>세전 연봉을 입력하세요</div>
          유효 범위: 100만원 ~ 50억원
        </div>
      )}

      {/* ─────────── 탭 1: 실수령액 ─────────── */}
      {tab === 'main' && result && (
        <>
          <ResultBand>
            <div className={`${styles.hero} ui-receipt`} role="status">
              <div className={styles.heroLabel}>월 실수령액</div>
              <div className={styles.heroNum} style={{ color: 'var(--accent)' }}>
                <RollingNumber value={wn(result.netMonthly)} /><span className={styles.heroNumUnit}>원</span>
              </div>
              <div className={styles.heroSub}>
                연 실수령 {formatEok(result.netYearly)} · 실수령률 <strong style={{ color: 'var(--accent)' }}>{result.takeHomeRate.toFixed(1)}%</strong>
              </div>
              <div className={styles.heroDesc}>
                <span className={styles.nw}>세전 월급 {won(result.grossMonthly)}</span> · <span className={styles.nw}>총 공제 {won(result.totalDeduction)} ({result.effectiveRate.toFixed(1)}%)</span>
              </div>
            </div>
          </ResultBand>

          {/* 도넛 + 분포 */}
          {donut && (
            <div className={styles.card}>
              <label className={styles.cardLabel}>구성 비율</label>
              <div className={styles.donutWrap}>
                <svg viewBox="0 0 160 160" className={styles.donutSvg}>
                  {donut.arcs.map((a, i) => (
                    <path key={i} d={a.d} fill={a.color} stroke="var(--bg2)" strokeWidth="1" />
                  ))}
                  <circle cx="80" cy="80" r="32" fill="var(--bg2)" />
                  <text x="80" y="78" textAnchor="middle" fontSize="11" fill="var(--muted)">월급</text>
                  <text x="80" y="92" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--text)">{Math.round(result.grossMonthly / 10_000)}만</text>
                </svg>
                <div className={styles.donutLegend}>
                  {donut.arcs.map((a, i) => {
                    const total = donut.arcs.reduce((s, x) => s + x.value, 0)
                    const pct = total > 0 ? ((a.value / total) * 100).toFixed(1) : '0.0'
                    return (
                      <div key={i} className={styles.donutLegendItem}>
                        <i style={{ background: a.color }} />
                        <span>{a.name}</span>
                        <b style={{ color: `color-mix(in srgb, ${a.color} 75%, var(--text))` }}>{won(a.value)} <em style={{ fontSize: '13px', fontStyle: 'normal' }}>({pct}%)</em></b>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 공제 내역 */}
          <div className={styles.card}>
            <label className={styles.cardLabel}>공제 내역 상세 (단위: 원)</label>
            <div className={styles.deductionTable}>
              <div className={`${styles.deductionRow} ${styles.headerRow}`}>
                <span>항목</span><span>월</span><span>연</span>
              </div>
              <div className={styles.deductionRow}>
                <span>세전 월급</span>
                <span>{wn(result.grossMonthly)}</span>
                <span>{wn(result.grossMonthly * 12)}</span>
              </div>
              {result.nonTaxableMonthly > 0 && (
                <div className={styles.deductionRow} style={{ background: 'rgba(16,185,129,0.06)', borderColor: 'rgba(16,185,129,0.30)' }}>
                  <span>비과세</span>
                  <span style={{ color: 'var(--emerald-600)' }}>−{wn(result.nonTaxableMonthly)}</span>
                  <span style={{ color: 'var(--emerald-600)' }}>−{wn(result.nonTaxableMonthly * 12)}</span>
                </div>
              )}
              <div className={styles.deductionRow}>
                <span>과세 급여</span>
                <span>{wn(result.taxableMonthly)}</span>
                <span>{wn(result.taxableMonthly * 12)}</span>
              </div>
              <div className={`${styles.deductionRow} ${styles.deductionRowSection}`}>
                <span>국민연금</span>
                <span>{wn(result.pension)}</span>
                <span>{wn(result.pension * 12)}</span>
              </div>
              <div className={`${styles.deductionRow} ${styles.deductionRowSection}`}>
                <span>건강보험</span>
                <span>{wn(result.health)}</span>
                <span>{wn(result.health * 12)}</span>
              </div>
              <div className={`${styles.deductionRow} ${styles.deductionRowSection}`}>
                <span>장기요양</span>
                <span>{wn(result.longTermCare)}</span>
                <span>{wn(result.longTermCare * 12)}</span>
              </div>
              <div className={`${styles.deductionRow} ${styles.deductionRowSection}`}>
                <span>고용보험</span>
                <span>{wn(result.employment)}</span>
                <span>{wn(result.employment * 12)}</span>
              </div>
              <div className={`${styles.deductionRow} ${styles.deductionRowTax}`}>
                <span>소득세</span>
                <span>{wn(result.incomeTax)}</span>
                <span>{wn(result.incomeTax * 12)}</span>
              </div>
              <div className={`${styles.deductionRow} ${styles.deductionRowTax}`}>
                <span>지방소득세</span>
                <span>{wn(result.localTax)}</span>
                <span>{wn(result.localTax * 12)}</span>
              </div>
              <div className={`${styles.deductionRow} ${styles.deductionRowTotal}`}>
                <span>총 공제</span>
                <span>{wn(result.totalDeduction)}</span>
                <span>{wn(result.totalDeduction * 12)}</span>
              </div>
              <div className={`${styles.deductionRow} ${styles.deductionRowTotal}`}>
                <span>실수령</span>
                <span>{wn(result.netMonthly)}</span>
                <span>{wn(result.netYearly)}</span>
              </div>
            </div>
          </div>

          {/* 연봉 분포 */}
          <div className={styles.card}>
            <label className={styles.cardLabel}>한국 직장인 연봉 분포 위치 (참고)</label>
            <div style={{ position: 'relative', paddingBottom: 36, marginTop: 8 }}>
              <div className={styles.percentileBar}>
                <div className={styles.percentileSeg} style={{ background: 'var(--orange-600)' }}>하위 10%</div>
                <div className={styles.percentileSeg} style={{ background: 'var(--yellow-700)' }}>25%</div>
                <div className={styles.percentileSeg} style={{ background: 'var(--cyan-600)' }}>50%</div>
                <div className={styles.percentileSeg} style={{ background: 'var(--emerald-600)' }}>75%</div>
                <div className={styles.percentileSeg} style={{ background: 'var(--accent)' }}>상위 10%</div>
              </div>
              <div className={styles.percentileMarker} style={{ left: `${Math.min(98, percentile.percentile)}%`, top: '50%' }} />
              {/* 끝 쪽(상위·하위 15%)에서는 라벨을 표시점 안쪽으로 붙인다 — 가운데 맞춤이면 360px 화면에서 카드 밖으로 잘린다 */}
              <div className={styles.percentileLabel} style={{ left: `${Math.min(98, percentile.percentile)}%`, top: 'auto', bottom: 0, transform: percentile.percentile > 85 ? 'translateX(-100%)' : percentile.percentile < 15 ? 'none' : undefined }}>
                {percentile.description}
              </div>
            </div>
            <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 12, lineHeight: 1.7 }}>
              ⓘ 국세청 2024년 귀속 연말정산 기준 — 평균 총급여 4,475만원, 중위 약 3,400만원, 상위 10% 진입 약 8,800만원, 상위 5% 약 1.11억원.
              본 위치는 총급여 기준 근사값이며 업종·지역·연령에 따라 다릅니다.
            </p>
          </div>

          {/* 체감 시급 (옵션 — 통합) */}
          <div className={styles.card}>
            <label className={`${styles.checkItem} ${showHourly ? styles.checkItemActive : ''}`} style={{ margin: 0 }}>
              <input type="checkbox" checked={showHourly} onChange={e => setShowHourly(e.target.checked)} />
              <div>
                <strong>체감 시급 보기</strong>
                <small>야근·출퇴근 시간을 포함한 실질 시급까지 계산</small>
              </div>
            </label>
          </div>

          {showHourly && hourly && (
            <>
              <div className={styles.fieldRow}>
                <div className={styles.card}>
                  <label className={styles.cardLabel} htmlFor="salary-time">주 근무 시간 — {weeklyHours}시간</label>
                  <div className={styles.sliderRow}>
                    <input id="salary-time" className={styles.slider} type="range" min="20" max="60" step="1"
                      value={weeklyHours} onChange={e => setWeeklyHours(parseInt(e.target.value, 10))} />
                    <span className={styles.sliderVal}>{weeklyHours}h</span>
                  </div>
                </div>
                <div className={styles.card}>
                  <label className={styles.cardLabel} htmlFor="salary-time-2">주 야근 — {weeklyOvertime}시간</label>
                  <div className={styles.sliderRow}>
                    <input id="salary-time-2" className={styles.slider} type="range" min="0" max="30" step="1"
                      value={weeklyOvertime} onChange={e => setWeeklyOvertime(parseInt(e.target.value, 10))} />
                    <span className={styles.sliderVal}>{weeklyOvertime}h</span>
                  </div>
                </div>
              </div>

              <div className={styles.fieldRow}>
                <div className={styles.card}>
                  <label className={styles.cardLabel} htmlFor="salary-f4">일일 출퇴근 — {dailyCommute}분</label>
                  <div className={styles.sliderRow}>
                    <input id="salary-f4" className={styles.slider} type="range" min="0" max="180" step="5"
                      value={dailyCommute} onChange={e => setDailyCommute(parseInt(e.target.value, 10))} />
                    <span className={styles.sliderVal}>{dailyCommute}분</span>
                  </div>
                </div>
                <div className={styles.card}>
                  <label className={styles.cardLabel} htmlFor="salary-f5">연차 사용 — {vacationDays}일</label>
                  <div className={styles.sliderRow}>
                    <input id="salary-f5" className={styles.slider} type="range" min="0" max="30" step="1"
                      value={vacationDays} onChange={e => setVacationDays(parseInt(e.target.value, 10))} />
                    <span className={styles.sliderVal}>{vacationDays}일</span>
                  </div>
                </div>
              </div>

              <div className={`${styles.hero} ui-receipt`}>
                <div className={styles.heroLabel}>체감 시급 (출퇴근 포함)</div>
                <div className={styles.heroNum} style={{ color: 'var(--orange-600)' }}>
                  <RollingNumber value={wn(hourly.perceivedHourlyNet)} /><span className={styles.heroNumUnit}>원</span>
                </div>
                <div className={styles.heroSub}>
                  세전 시급 {won(hourly.baseHourlyGross)} · 세후 {won(hourly.baseHourlyNet)} · 야근 포함 {won(hourly.realHourlyNet)}
                </div>
                <div className={styles.heroDesc}>
                  연간 총 노동 시간(출퇴근 포함): 약 {hourly.yearlyTotalHours.toLocaleString()}시간
                </div>
              </div>

              <div className={styles.card}>
                <label className={styles.cardLabel}>4가지 시급 비교</label>
                <div className={styles.hourlyTable}>
                  {[
                    { name: '세전 시급',          desc: `연봉 ÷ (12 × ${hourly.baseMonthlyHours.toLocaleString('ko-KR')}시간)`, val: hourly.baseHourlyGross,    color: 'var(--muted)',  ratio: 1 },
                    { name: '세후 시급',          desc: `실수령 ÷ ${hourly.baseMonthlyHours.toLocaleString('ko-KR')}시간`,       val: hourly.baseHourlyNet,      color: 'var(--accent)', ratio: hourly.baseHourlyNet / hourly.baseHourlyGross },
                    { name: '야근 포함',          desc: '실수령 ÷ (근무 + 야근)', val: hourly.realHourlyNet,      color: 'var(--yellow-700)',       ratio: hourly.realHourlyNet / hourly.baseHourlyGross },
                    { name: '체감 (출퇴근 포함)', desc: '실수령 ÷ 총 시간',       val: hourly.perceivedHourlyNet, color: 'var(--orange-600)',       ratio: hourly.perceivedHourlyNet / hourly.baseHourlyGross },
                  ].map((row, i) => (
                    <div key={i} className={styles.hourlyRow}>
                      <div>
                        <div className={styles.hourlyName}>{row.name}<small>{row.desc}</small></div>
                        <div className={styles.hourlyBar}>
                          <div className={styles.hourlyBarFill} style={{ width: `${Math.min(100, row.ratio * 100)}%`, background: row.color }} />
                        </div>
                      </div>
                      <span className={styles.hourlyVal} style={{ color: row.color }}>{won(row.val)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {hourly.perceivedHourlyNet < minWage && (
                <div className={styles.warnBox}>
                  <strong>체감 시급이 {minWageYear}년 최저시급({won(minWage)})보다 낮습니다.</strong>
                  {' '}출퇴근·야근 부담이 큰 직장 환경입니다. 직장 환경 점검을 권장합니다.
                </div>
              )}

              <div className={styles.infoBox}>
                <strong>참고</strong> — {minWageYear}년 최저시급 {won(minWage)} · 연간 노동시간은 최근 OECD 통계 기준 한국 1,800시간대로 OECD 평균(약 1,750시간)보다 깁니다. 같은 연봉이라도 출퇴근 30분 vs 90분 차이로 체감 시급이 약 8% 차이날 수 있습니다.
              </div>
            </>
          )}

          <div className={styles.resultActions}>
            <button className={`${styles.copyBtn} ${copied ? styles.copied : ''}`}
              onClick={() => copy(`연봉 ${formatEok(annualGross)} → 월 실수령 ${won(result.netMonthly)} (실수령률 ${result.takeHomeRate.toFixed(1)}%)`)}>
              {copied ? '✓ 복사됨' : '복사'}
            </button>
          </div>
        </>
      )}

      {/* ─────────── 탭 2: 역산 ─────────── */}
      {tab === 'reverse' && (
        <>
          {reverseResult && (
            <>
              <ResultBand>
              <div className={`${styles.hero} ui-receipt`} role="status">
                <div className={styles.heroLabel}>필요 세전 연봉</div>
                <div className={styles.heroNum} style={{ color: 'var(--yellow-700)' }}>
                  <RollingNumber value={formatEok(reverseResult.grossYearly)} />
                </div>
                <div className={styles.heroSub}>
                  <span className={styles.nw}>월 세전 {won(reverseResult.grossMonthly)}</span> · <span className={styles.nw}>월 실수령 {won(reverseResult.netMonthly)}</span>
                </div>
                <div className={styles.heroDesc}>
                  실수령률 {reverseResult.takeHomeRate.toFixed(1)}% · 월 공제 약 {won(reverseResult.totalDeduction)}
                </div>
              </div>
              </ResultBand>

              <div className={styles.infoBox}>
                <strong>협상 안정 범위</strong> — {formatEok(reverseResult.rangeLow)} ~ {formatEok(reverseResult.rangeHigh)}.
                이직·연봉 협상 시 본 범위로 시작하면 안정적으로 목표 월 실수령에 도달할 수 있습니다.
              </div>

              <div className={styles.card}>
                <label className={styles.cardLabel}>월 실수령 목표별 표</label>
                <div className={styles.targetTable}>
                  <div className={`${styles.targetRow} ${styles.headerRow}`}>
                    <span>월 실수령</span>
                    <span style={{ textAlign: 'right' }}>필요 세전 연봉</span>
                    <span style={{ textAlign: 'right' }}>실수령률</span>
                  </div>
                  {targetTable.map(r => {
                    const isMatch = Math.abs(r.targetNetMonthly - targetNetMonthly) < 100_000
                    return (
                      <div key={r.targetNetMonthly}
                        className={styles.targetRow}
                        style={isMatch ? { background: 'var(--accent-dim)', borderColor: 'var(--accent)' } : {}}>
                        <span>{won(r.targetNetMonthly)}</span>
                        <span>{formatEok(r.grossYearly)}</span>
                        <span>{r.takeHomeRate.toFixed(1)}%</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className={styles.resultActions}>
                <button className={`${styles.copyBtn} ${copied ? styles.copied : ''}`}
                  onClick={() => copy(`월 실수령 ${won(targetNetMonthly)} → 필요 세전 연봉 ${formatEok(reverseResult.grossYearly)}`)}>
                  {copied ? '✓ 복사됨' : '복사'}
                </button>
                <button className={styles.copyBtn} onClick={() => {
                  setAnnualMan(comma(String(reverseResult.grossYearly / 10_000)))
                  setTab('main')
                }}>실수령 탭으로 적용</button>
              </div>
            </>
          )}
        </>
      )}

      {/* 면책 강화 */}
      <div className={styles.warnBox}>
        ⓘ <strong>본 도구는 추정 계산기입니다.</strong> 회사별 비과세 항목·복지 / 상여금·성과급(별도 과세) / 두루누리 사회보험 지원 / 연말정산 결과에 따라 실제 급여명세서와 차이가 날 수 있습니다.
        정확한 급여·연말정산은 회사 인사팀 또는 세무사 상담을 권장합니다.
      </div>
    </div>
  )
}
