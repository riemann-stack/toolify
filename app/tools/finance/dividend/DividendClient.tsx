'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useState, useMemo, useCallback } from 'react'
import styles from './dividend.module.css'
import {
  TAX_ACCOUNTS,
  PROGRESSIVE_BRACKETS,
  COMPREHENSIVE_TAX_THRESHOLD,
  FREQUENCY_INFO,
  afterTaxRate,
  requiredPrincipal,
  reverseCalcMonthlyContribution,
  evaluateComprehensiveTax,
  calcPortfolio,
  compareTaxAccounts,
  calcCurrencyImpact,
  formatKRW,
  formatEok,
  parseAmount,
  fmtNumInput,
  GEN_PCT,
  WH_PCT,
  THRESHOLD_MAN,
  TOP_BRACKET_PCT,
  ISA_PCT, ANNUITY_PCT, CREDIT_HIGH_PCT, CREDIT_LOW_PCT, US_PCT, PENSION_AGE, ISA_FREE_RANGE, HIGH_DIV_YEARS, HIGH_DIV_RATE_RANGE, manEok,
  type Frequency,
  type PortfolioAsset,
} from './dividendUtils'
import { ratePct, ISA_ANNUAL_LIMIT, ISA_TOTAL_LIMIT } from '@/lib/krFinancialIncomeTax'
import { PENSION_SAVINGS_LIMIT, PENSION_TOTAL_LIMIT, PENSION_CREDIT_GROSS_CUT } from '@/lib/krYearEndTax'
import ResultBand from '@/components/ResultBand'
import { commaDisplay, stripComma } from '@/lib/numInput'

/* 종합과세 예시 세율 — 과표 5,000만~8,800만 구간(지방세 포함). lib/krIncomeTax 누진세율표에서 파생 (26.4) */
const MID_BRACKET_PCT = ratePct(PROGRESSIVE_BRACKETS[2].rate)
/** 「안전 한도」 — 종합과세 한도의 이 비율(이 도구의 여유 기준, 법정 수치 아님) */
const SAFE_RATIO = 0.8
const SAFE_INCOME = COMPREHENSIVE_TAX_THRESHOLD * SAFE_RATIO

type TabId = 'goal' | 'reverse' | 'comprehensive' | 'portfolio' | 'savings'

const MONTHLY_PRESETS = [500_000, 1_000_000, 2_000_000, 3_000_000, 5_000_000]
const RATE_PRESETS = [3, 4, 4.5, 5, 6, 7]
const TAX_PRESETS = [
  { label: '국내주식', v: GEN_PCT },
  { label: '해외ETF', v: US_PCT },
  { label: `종합과세 (${MID_BRACKET_PCT}%)`, v: MID_BRACKET_PCT },
  { label: `종합과세 (${TOP_BRACKET_PCT}%)`, v: TOP_BRACKET_PCT, warn: true },
]
const SAFETY_PRESETS = [100, 110, 120, 130] // 목표 안전계수(%) — 100은 딱 맞게, 110~130은 여유
const COMPARE_RATES = [3.0, 4.0, 4.5, 5.0, 6.0, 7.0, 8.0]
const REVERSE_YEARS_PRESETS = [5, 10, 15, 20, 30]

export default function DividendClient() {
  const [tab, setTab] = useState<TabId>('goal')

  /* ── 공통: 탭1 → 다른 탭 자동 연동용 ── */
  const [monthly, setMonthly] = useState('1,000,000')
  const [rate, setRate]       = useState('4.5')
  const [tax, setTax]         = useState(String(GEN_PCT))
  const [safety, setSafety]   = useState(100)
  const [current, setCurrent] = useState('')

  const monthlyV = parseAmount(monthly)
  const rateV = parseAmount(rate)
  const taxV = parseAmount(tax)
  const currentV = parseAmount(current)

  const required = useMemo(
    () => requiredPrincipal(monthlyV, rateV, taxV, safety),
    [monthlyV, rateV, taxV, safety],
  )
  const atr = afterTaxRate(rateV, taxV)
  const annualTarget = monthlyV * 12
  // 안전계수 반영 실효 수익률(%) = 세후 수익률 ÷ 안전계수 배수. safety는 퍼센트(100=1.0배)
  const effectiveRate = safety > 0 ? (atr * 100) / (safety / 100) : 0

  const additionalNeeded = isFinite(required) ? Math.max(0, required - currentV) : Infinity
  const achievement = isFinite(required) && required > 0
    ? Math.min(100, (currentV / required) * 100) : 0

  const valid = monthlyV > 0 && rateV > 0 && taxV >= 0 && taxV < 100

  /* ── 탭 2: 월 적립 역산 ── */
  const [revYears, setRevYears] = useState('10')
  const [capGain, setCapGain] = useState('3')
  const [reinvest, setReinvest] = useState(true)
  /* 기간 0~100년 — 기간×12가 이분법(최대 60회) 안 시뮬레이션 반복 횟수라 큰 값은 탭을 멈추게 했다.
     시세 차익 −50~50%/년 — 범위 밖은 월 성장률이 −100%를 넘어 잔액 부호가 뒤집힌다 */
  const revYearsN = Math.min(100, Math.max(0, parseAmount(revYears)))
  const capGainN = Math.min(50, Math.max(-50, parseFloat(capGain) || 0)) // 하락 시나리오(음수) 허용

  const reverseResult = useMemo(() => {
    if (tab !== 'reverse' || !valid) return null
    return reverseCalcMonthlyContribution({
      targetMonthly: monthlyV,
      targetYears: revYearsN,
      currentCapital: currentV,
      dividendYield: rateV,
      capitalGainRate: capGainN,
      reinvestDividends: reinvest,
      taxRate: taxV / 100,
      safety: safety / 100,
    })
  }, [tab, valid, monthlyV, revYearsN, currentV, rateV, capGainN, reinvest, taxV, safety])

  /* 다양한 기간·수익률 조합 표 (NEW) */
  const reverseScenarioTable = useMemo(() => {
    if (tab !== 'reverse' || !valid) return null
    const years = [5, 10, 15, 20, 30]
    const rates = [4, 4.5, 5, 6, 7]
    const matrix: { yr: number; row: { rate: number; m: number | null }[] }[] = []
    for (const yr of years) {
      const row = rates.map(r => {
        const res = reverseCalcMonthlyContribution({
          targetMonthly: monthlyV,
          targetYears: yr,
          currentCapital: currentV,
          dividendYield: r,
          capitalGainRate: capGainN,
          reinvestDividends: reinvest,
          taxRate: taxV / 100,
          safety: safety / 100,
        })
        return { rate: r, m: res ? res.requiredMonthly : null }
      })
      matrix.push({ yr, row })
    }
    return { years, rates, matrix }
  }, [tab, valid, monthlyV, currentV, capGainN, reinvest, taxV, safety])

  /* ── 탭 3: 종합과세 ── */
  const [annualDividend, setAnnualDividend] = useState('')   // 자동 또는 수동
  const [annualInterest, setAnnualInterest] = useState('200')   // 만원
  const [otherFinancial, setOtherFinancial] = useState('100')   // 만원

  const autoAnnualDividend = monthlyV * 12  // 탭1 기준
  const annualDividendVal = parseAmount(annualDividend) > 0 ? parseAmount(annualDividend) : autoAnnualDividend

  const compTaxResult = useMemo(() => {
    return evaluateComprehensiveTax(
      annualDividendVal,
      parseAmount(annualInterest) * 10_000,
      parseAmount(otherFinancial) * 10_000,
    )
  }, [annualDividendVal, annualInterest, otherFinancial])

  /* 종합과세 진입 시뮬 표 (배당수익률 기준 원금) */
  const compTaxSimRows = useMemo(() => {
    const rates = [3, 4, 4.5, 5, 6, 7]
    return rates.map(r => {
      const principal = COMPREHENSIVE_TAX_THRESHOLD / (r / 100)
      return { rate: r, principal: Math.round(principal) }
    })
  }, [])

  /* ── 탭 4: 포트폴리오 ── */
  const [assets, setAssets] = useState<PortfolioAsset[]>([
    { id: '1', name: '국내 배당주',         amount: 50_000_000, yieldPct: 4.0, frequency: 'quarterly', taxRate: GEN_PCT },
    { id: '2', name: '미국 ETF (SCHD)',     amount: 50_000_000, yieldPct: 3.5, frequency: 'quarterly', taxRate: US_PCT },
    { id: '3', name: '월배당 ETF (JEPI)',   amount: 30_000_000, yieldPct: 7.0, frequency: 'monthly',   taxRate: US_PCT },
    { id: '4', name: '한국 리츠',           amount: 20_000_000, yieldPct: 6.0, frequency: 'quarterly', taxRate: GEN_PCT },
  ])

  const updateAsset = (id: string, patch: Partial<PortfolioAsset>) => {
    setAssets(assets.map(a => a.id === id ? { ...a, ...patch } : a))
  }
  const removeAsset = (id: string) => setAssets(assets.filter(a => a.id !== id))
  const addAsset = () => {
    const id = String(Date.now())
    setAssets([...assets, { id, name: '', amount: 10_000_000, yieldPct: 4, frequency: 'quarterly', taxRate: GEN_PCT }])
  }

  const portfolioResult = useMemo(() => calcPortfolio(assets), [assets])

  /* 포트폴리오 종합과세 평가 */
  const portfolioCompTax = useMemo(() => {
    return evaluateComprehensiveTax(portfolioResult.annualPretax, 0, 0)
  }, [portfolioResult])

  /* 환율 영향 — 미국 자산만 */
  const usAssets = assets.filter(a => Math.abs(a.taxRate - US_PCT) < 0.1)
  const [fxBase, setFxBase] = useState('1380')  // 기준 환율 (원/$) — 사용자 입력
  const fxBaseNum = Math.min(5000, Math.max(1, parseFloat(fxBase.replace(/,/g, '')) || 1380))
  const usAnnualUSD = usAssets.reduce((s, a) => s + (a.amount * a.yieldPct / 100), 0) / fxBaseNum

  /* ── 탭 5: 절세 계좌 ── */
  const [savingsYears, setSavingsYears] = useState('30')
  const [savingsAnnualContribution, setSavingsAnnualContribution] = useState('360')   // 만원
  const [totalIncomeMan, setTotalIncomeMan] = useState('5000')   // 만원

  const savingsYearsN = Math.min(100, parseAmount(savingsYears)) // 0~100년 (표시·계산 같은 값)
  const savingsCompare = useMemo(() => {
    if (!valid) return null
    return compareTaxAccounts({
      annualDividend: annualDividendVal,
      years: savingsYearsN,
      annualContribution: parseAmount(savingsAnnualContribution) * 10_000,
      totalIncome: parseAmount(totalIncomeMan) * 10_000,
      dividendYield: rateV,
    })
  }, [valid, annualDividendVal, savingsYearsN, savingsAnnualContribution, totalIncomeMan, rateV])

  const bestSavings = useMemo(() => {
    if (!savingsCompare) return null
    return savingsCompare.reduce((best, cur) => cur.netBenefit > best.netBenefit ? cur : best)
  }, [savingsCompare])

  /* ── 차트: 월별 현금흐름 ── */
  const renderFlowChart = useCallback(() => {
    if (portfolioResult.monthlyFlow.every(v => v === 0)) return null
    const W = 600, H = 180, P = 30
    const max = Math.max(...portfolioResult.monthlyFlow) || 1
    const barW = (W - P * 2) / 12 - 4

    return (
      <svg className={styles.flowChartSvg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {[0, 0.5, 1].map(t => (
          <line key={t} x1={P} x2={W - P} y1={H - P - (H - P * 1.5) * t} y2={H - P - (H - P * 1.5) * t}
            stroke="var(--border)" strokeDasharray="3 3" />
        ))}
        {portfolioResult.monthlyFlow.map((v, i) => {
          const h = (H - P * 1.5) * (v / max)
          const x = P + i * ((W - P * 2) / 12) + 2
          const y = H - P - h
          return (
            <g key={i}>
              <rect x={x} y={y} width={barW} height={h} fill="var(--accent)" rx="2" />
              <text x={x + barW / 2} y={H - 8} textAnchor="middle" fill="var(--muted)"
                fontSize="10">{i + 1}</text>
              {v > max * 0.2 && (
                <text x={x + barW / 2} y={y - 4} textAnchor="middle" fill="var(--accent)"
                  fontSize="9" fontWeight="800">
                  {Math.round(v / 10_000)}만
                </text>
              )}
            </g>
          )
        })}
      </svg>
    )
  }, [portfolioResult.monthlyFlow])

  /* ──────────── RENDER ──────────── */
  return (
    <div className={styles.wrap}>

      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/salary', label: '연봉 실수령액' },
          { href: '/tools/finance/loan', label: '대출이자 계산기' },
          { href: '/tools/finance/compound', label: '복리 계산기' }
        ]}
        sources={[
          { label: '한국거래소 KRX', href: 'https://www.krx.co.kr' },
          { label: '금융감독원 전자공시 DART', href: 'https://dart.fss.or.kr' },
        ]}
      >
        투자 자문·종목 권유 도구가 아닙니다.
      </Disclaimer>

      {/* 탭 */}
      <div className={styles.tabs} role="tablist" aria-label="월배당 계산 모드">
        {[
          { id: 'goal',          label: '목표 원금',     cls: styles.tabActive },
          { id: 'reverse',       label: '월 적립 역산',  cls: styles.tabActiveReverse },
          { id: 'comprehensive', label: '종합과세 경계', cls: styles.tabActiveTax },
          { id: 'portfolio',     label: '포트폴리오',    cls: styles.tabActivePort },
          { id: 'savings',       label: '절세 계좌',     cls: styles.tabActiveSavings },
        ].map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`${styles.tabBtn} ${tab === t.id ? t.cls : ''}`}
            onClick={() => setTab(t.id as TabId)}
          >{t.label}</button>
        ))}
      </div>

      {/* ─── 공통 입력 — 목표 월배당·수익률·세율·안전계수를 카드 하나에, 구분선으로 나눔 (휴대폰 입력 줄이기 2026-12).
           포트폴리오 탭은 이 값을 쓰지 않고(자산 목록만으로 계산) 숨긴다 ─── */}
      {tab !== 'portfolio' && (
        <div className={styles.card}>
          <div className={styles.secHead}>
            <label className={styles.cardLabel} htmlFor="dividend-goal">목표 월배당금</label>
            {monthlyV > 0 && <span className={styles.headVal}><strong>{formatEok(monthlyV)}</strong> / 월</span>}
          </div>
          <div className={styles.inputRow}>
            <input id="dividend-goal"
              className={`${styles.numInput} ${styles.numInputBig}`}
              type="text" inputMode="numeric"
              placeholder="1,000,000"
              value={monthly}
              onChange={e => setMonthly(fmtNumInput(e.target.value))}
            />
            <span className={styles.unit}>원</span>
          </div>
          <div className={`${styles.presets} ${styles.presetGrid5}`}>
            {MONTHLY_PRESETS.map(v => (
              <button key={v} type="button" aria-pressed={monthlyV === v}
                className={`${styles.presetBtn} ${monthlyV === v ? styles.presetActive : ''}`}
                onClick={() => setMonthly(v.toLocaleString('ko-KR'))}
              >{v >= 10_000_000 ? `${v/10_000_000}천만` : `${v/10_000}만`}</button>
            ))}
          </div>

          <div className={styles.sec}>
            <label className={styles.cardLabel} htmlFor="dividend-yield">예상 연 배당수익률</label>
            <div className={styles.inputRow}>
              <input id="dividend-yield" className={styles.numInput} type="number" inputMode="decimal"
                placeholder="4.5" step={0.1} min={0.1} max={30}
                value={rate} onChange={e => setRate(e.target.value)} />
              <span className={styles.unit}>%</span>
            </div>
            <div className={`${styles.presets} ${styles.presetGrid6}`}>
              {RATE_PRESETS.map(r => (
                <button key={r} type="button" aria-pressed={rateV === r}
                  className={`${styles.presetBtn} ${rateV === r ? styles.presetActive : ''}`}
                  onClick={() => setRate(String(r))}
                >{r}%</button>
              ))}
            </div>
          </div>

          <div className={styles.sec}>
            <label className={styles.cardLabel} htmlFor="dividend-income">배당소득세율</label>
            <div className={styles.inputRow}>
              <input id="dividend-income" className={styles.numInput} type="number" inputMode="decimal"
                placeholder={String(GEN_PCT)} step={0.1} min={0} max={99}
                value={tax} onChange={e => setTax(e.target.value)} />
              <span className={styles.unit}>%</span>
            </div>
            <div className={`${styles.presets} ${styles.presetGrid2}`}>
              {TAX_PRESETS.map(p => (
                <button key={p.label} type="button" aria-pressed={taxV === p.v}
                  className={`${styles.presetBtn} ${p.warn ? styles.presetWarn : ''} ${taxV === p.v ? styles.presetActive : ''}`}
                  onClick={() => setTax(String(p.v))}
                >{p.label}</button>
              ))}
            </div>
          </div>

          {/* 안전계수 — 한 줄 네 칸 '100%·110%·120%·130%'(예전 '100% 딱 맞게'·'110% 여유' 2×2 두 줄) */}
          <div className={styles.sec}>
            <span className={styles.cardLabel} id="dividend-safety-label">목표 안전계수 (배당 삭감·공백기 대비)</span>
            <div className={styles.optionRow4} role="group" aria-labelledby="dividend-safety-label">
              {SAFETY_PRESETS.map(v => (
                <button key={v} type="button" aria-pressed={safety === v}
                  className={`${styles.optionBtn} ${safety === v ? styles.optionActive : ''}`}
                  onClick={() => setSafety(v)}
                >{v}%</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ──────────── TAB 1: 목표 원금 ──────────── */}
      {tab === 'goal' && (
        <>
          {valid && isFinite(required) && (
            <>
              <ResultBand>
                <div className={`${styles.hero} ${styles.heroAccent} ui-receipt`} role="status">
                  <div className={styles.heroLead}>
                    월 <strong style={{ color: 'var(--text)' }}>{formatKRW(monthlyV)}</strong>의 배당금을 받으려면
                  </div>
                  <div className={`${styles.heroNum} ${styles.heroNumAccent}`}><RollingNumber value={formatKRW(required)} wrap />원</div>
                  <div className={styles.heroSub}>{formatEok(required)} 필요</div>
                </div>
              </ResultBand>

              <div className={styles.metrics}>
                <div className={styles.metric}>
                  <div className={styles.metricLabel}>세전 배당수익률</div>
                  <div className={styles.metricValue}>{rateV.toFixed(2)}%</div>
                </div>
                <div className={styles.metric}>
                  <div className={styles.metricLabel}>세후 배당수익률</div>
                  <div className={`${styles.metricValue} ${styles.metricValueAccent}`}>{(atr * 100).toFixed(2)}%</div>
                </div>
                <div className={styles.metric}>
                  <div className={styles.metricLabel}>연간 필요 배당금</div>
                  <div className={styles.metricValue}>{formatKRW(annualTarget)}원</div>
                </div>
                <div className={styles.metric}>
                  <div className={styles.metricLabel}>실효 수익률 (안전계수)</div>
                  <div className={styles.metricValue}>{effectiveRate.toFixed(2)}%</div>
                </div>
              </div>

            </>
          )}

          {/* 현재 투자금 — 주 결과(필요 원금)에는 쓰이지 않고 '추가 필요'·달성률에만 쓰여 결과 뒤로, 그 결과와 한 카드에 (휴대폰 입력 줄이기 2026-12) */}
          <div className={styles.card}>
            <div className={styles.secHead}>
              <label className={styles.cardLabel} htmlFor="dividend-invest">현재 투자금 (선택)</label>
              {currentV > 0 && <span className={styles.headVal}><strong>{formatEok(currentV)}</strong></span>}
            </div>
            <div className={styles.inputRow}>
              <input id="dividend-invest" className={styles.numInput} type="text" inputMode="numeric"
                placeholder="50,000,000"
                value={current}
                onChange={e => setCurrent(fmtNumInput(e.target.value))} />
              <span className={styles.unit}>원</span>
            </div>
            <p className={styles.cardDesc}>배당 성장(DGI) 가정은 「월 적립 역산」 탭의 재투자·시세차익 옵션을 사용하세요.</p>
            {valid && isFinite(required) && currentV > 0 && (
              <div className={styles.sec}>
                <span className={styles.cardLabel}>현재 {formatEok(currentV)} 투자 중이라면</span>
                {additionalNeeded > 0 ? (
                  <>
                    <div style={{ fontFamily: 'var(--font-sans)', fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>
                      추가 필요 {formatKRW(additionalNeeded)}원
                    </div>
                    <div style={{ fontSize: 15, color: 'var(--muted)', marginTop: 4 }}>
                      {formatEok(additionalNeeded)} 더 모아야 합니다
                    </div>
                  </>
                ) : (
                  <div style={{ fontFamily: 'var(--font-sans)', fontSize: 20, fontWeight: 800, color: 'var(--success)' }}>
                    이미 목표 달성!
                  </div>
                )}
                <div className={styles.progressRow}>
                  <div className={styles.progressBar}>
                    <div className={styles.progressFill} style={{ width: `${achievement}%` }} />
                  </div>
                  <div className={styles.progressPct} style={{ color: 'var(--accent)' }}>{achievement.toFixed(1)}%</div>
                </div>
              </div>
            )}
          </div>

          {valid && isFinite(required) && (
            <>
              {/* 비교 표 */}
              <div className={styles.card}>
                <label className={styles.cardLabel}>배당수익률별 필요 원금 비교</label>
                <div className={`${styles.table} ${styles.tableGoal}`}>
                  <div className={styles.tableHead}>
                    <span>연 배당수익률</span><span>세후 수익률</span><span>필요 원금</span>
                  </div>
                  {COMPARE_RATES.map(r => {
                    const req = requiredPrincipal(monthlyV, r, taxV, safety)
                    const at = afterTaxRate(r, taxV) * 100
                    const isActive = Math.abs(r - rateV) < 0.01
                    const isWarn = r >= 8
                    return (
                      <div key={r}
                        className={`${styles.tableRow} ${isActive ? styles.tableRowActive : ''} ${isWarn ? styles.tableRowWarn : ''}`}>
                        <span className={styles.tableCell}>{r.toFixed(1)}%</span>
                        <span className={styles.tableCell}>{at.toFixed(2)}%</span>
                        <span className={styles.tableCellRight}>{formatEok(req)}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className={styles.interpret}>
                <p><strong>해석:</strong> 월배당 목표는 배당수익률보다 <strong>세후 수익률</strong> 기준이 더 현실적입니다.</p>
                <p>이 계산은 현재 배당수익률이 유지된다고 가정합니다.</p>
              </div>
            </>
          )}
        </>
      )}

      {/* ──────────── TAB 2: 월 적립 역산 ──────────── */}
      {tab === 'reverse' && (
        <>
          {/* 역산 입력 — 기간·시드·시세 차익·재투자 네 카드를 카드 하나에, 구분선으로 나눔 (휴대폰 입력 줄이기 2026-12) */}
          <div className={styles.card}>
            <label className={styles.cardLabel} htmlFor="dividend-period">목표 달성 기간</label>
            <div className={styles.inputRow}>
              <input id="dividend-period" className={styles.numInput} type="number" inputMode="numeric"
                value={revYears} onChange={e => setRevYears(e.target.value)} />
              <span className={styles.unit}>년</span>
            </div>
            <div className={`${styles.chips} ${styles.presetGrid5}`}>
              {REVERSE_YEARS_PRESETS.map(y => (
                <button key={y} type="button" aria-pressed={revYears === String(y)}
                  className={`${styles.chip} ${revYears === String(y) ? styles.chipActive : ''}`}
                  onClick={() => setRevYears(String(y))}
                >{y}년</button>
              ))}
            </div>

            <div className={styles.sec}>
              <div className={styles.secHead}>
                <label className={styles.cardLabel} htmlFor="dividend-invest-2">현재 투자금 (시드)</label>
                {currentV > 0 && <span className={styles.headVal}><strong>{formatEok(currentV)}</strong></span>}
              </div>
              <div className={styles.inputRow}>
                <input id="dividend-invest-2" className={styles.numInput} type="text" inputMode="numeric"
                  placeholder="0"
                  value={current}
                  onChange={e => setCurrent(fmtNumInput(e.target.value))} />
                <span className={styles.unit}>원</span>
              </div>
            </div>

            <div className={styles.sec}>
              <label className={styles.cardLabel} htmlFor="dividend-cagr">예상 시세 차익 (CAGR)</label>
              <div className={styles.inputRow}>
                <input id="dividend-cagr" className={styles.numInput} type="number" inputMode="decimal" step={0.5}
                  value={capGain} onChange={e => setCapGain(e.target.value)} />
                <span className={styles.unit}>%/년</span>
              </div>
              <p className={styles.cardDesc}>장기 평균 약 3~7% (보수적 기준 권장)</p>
            </div>

            <div className={styles.sec}>
              <span className={styles.cardLabel}>배당 재투자</span>
              <label className={styles.checkRow}>
                <input type="checkbox" checked={reinvest} onChange={e => setReinvest(e.target.checked)} />
                세후 배당을 매월 재투자한다 (복리 효과 ↑)
              </label>
              <p className={styles.cardDesc}>인출 X · 배당 자동 재투자 가정</p>
            </div>
          </div>

          {reverseResult && (
            <>
              <ResultBand>
                <div className={`${styles.hero} ${styles.heroGold} ui-receipt`} role="status">
                  <div className={styles.heroLead}>
                    월배당 <strong style={{ color: 'var(--text)' }}>{formatKRW(monthlyV)}</strong> · {revYearsN}년 목표
                  </div>
                  <div className={`${styles.heroNum} ${styles.heroNumGold}`}>
                    월 <RollingNumber value={formatEok(reverseResult.requiredMonthly)} /> 적립
                  </div>
                  <div className={styles.heroSub}>
                    필요 자산 {formatEok(reverseResult.requiredCapital)} · 현재 시드 {formatEok(currentV)}
                  </div>
                  <div className={styles.feasibilityBadge}
                    style={{ background: `color-mix(in srgb, ${reverseResult.feasibilityColor} 10%, transparent)`, color: `color-mix(in srgb, ${reverseResult.feasibilityColor} 75%, var(--text))`, border: `1px solid color-mix(in srgb, ${reverseResult.feasibilityColor} 33%, transparent)` }}>
                    {reverseResult.feasibilityLabel}
                  </div>
                  <div className={styles.feasibilityNote}>{reverseResult.feasibilityNote}</div>
                </div>
              </ResultBand>

              <div className={styles.metrics}>
                <div className={styles.metric}>
                  <div className={styles.metricLabel}>월 적립 필요</div>
                  <div className={`${styles.metricValue} ${styles.metricValueAccent}`}>{formatEok(reverseResult.requiredMonthly)}</div>
                </div>
                <div className={styles.metric}>
                  <div className={styles.metricLabel}>연 적립 필요</div>
                  <div className={styles.metricValue}>{formatEok(reverseResult.requiredYearly)}</div>
                </div>
                <div className={styles.metric}>
                  <div className={styles.metricLabel}>누적 납입 (시드 + 적립)</div>
                  <div className={styles.metricValue}>{formatEok(reverseResult.totalContribution)}</div>
                </div>
                <div className={styles.metric}>
                  <div className={styles.metricLabel}>예상 수익 (재투자·차익)</div>
                  <div className={`${styles.metricValue} ${styles.metricValueGreen}`}>{formatEok(reverseResult.totalGrowth)}</div>
                </div>
              </div>

              {/* 시나리오 표 */}
              {reverseScenarioTable && (
                <div className={styles.card}>
                  <label className={styles.cardLabel}>기간·수익률별 월 적립 비교 (현재 시드 {formatEok(currentV)} 가정)</label>
                  <div className={`${styles.compareTableWrap} tableScroll`}>
                    <table className={styles.compareTable} style={{ minWidth: 480 }}>
                      <thead>
                        <tr>
                          <th scope="col">기간 \ 수익률</th>
                          {reverseScenarioTable.rates.map(r => <th scope="col" key={r}>{r}%</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {reverseScenarioTable.matrix.map(({ yr, row }) => (
                          <tr key={yr} className={String(yr) === revYears ? styles.bestRow : ''}>
                            <td>{yr}년{String(yr) === revYears && ' ⭐'}</td>
                            {row.map((c, i) => (
                              <td key={i} style={{ color: c.m === null ? 'var(--muted)' : (c.m < 800_000 ? 'var(--emerald-600)' : c.m < 2_000_000 ? 'var(--yellow-700)' : 'var(--red-600)') }}>
                                {c.m === null ? '—' : `${Math.round(c.m / 10_000)}만`}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className={styles.cardLabelHint} style={{ marginTop: 10 }}>
                    ※ 기간을 2배로 늘리면 월 적립액이 약 1/3로 감소. 일찍 시작 + 꾸준한 적립 + 재투자 = 복리 효과 극대화.
                  </p>
                </div>
              )}

              <div className={styles.warnBox}>
                <strong>본 시뮬레이션은 가정 수익률 기준</strong>이며, 실제 시장은 변동성이 큽니다.
                보수적 가정 (배당수익률 4~5%, 시세 차익 3~5%) 권장.
              </div>
            </>
          )}
        </>
      )}

      {/* ──────────── TAB 3: 종합과세 경계 ──────────── */}
      {tab === 'comprehensive' && (
        <>
          {/* 금융소득 입력 — 세 카드를 카드 하나에, 이자·기타는 휴대폰에서도 나란히 (휴대폰 입력 줄이기 2026-12) */}
          <div className={styles.card}>
            <label className={styles.cardLabel} htmlFor="dividend-f8">예상 연 배당금</label>
            <div className={styles.inputRow}>
              <input id="dividend-f8" className={styles.numInput} type="text" inputMode="numeric"
                placeholder={formatKRW(autoAnnualDividend)}
                value={annualDividend}
                onChange={e => setAnnualDividend(fmtNumInput(e.target.value))} />
              <span className={styles.unit}>원</span>
            </div>
            <p className={styles.cardDesc}>비워두면 목표 월배당 × 12 자동 사용</p>
            <div className={`${styles.sec} ${styles.pair}`}>
              <div>
                <label className={styles.cardLabel} htmlFor="dividend-interest">예상 연 이자소득</label>
                <div className={styles.inputRow}>
                  <input id="dividend-interest" className={styles.numInput} type="text" inputMode="numeric"
                    value={commaDisplay(annualInterest)} onChange={e => setAnnualInterest(stripComma(e.target.value))} />
                  <span className={styles.unit}>만원</span>
                </div>
              </div>
              <div>
                <label className={styles.cardLabel} htmlFor="dividend-income-2">기타 금융소득</label>
                <div className={styles.inputRow}>
                  <input id="dividend-income-2" className={styles.numInput} type="text" inputMode="numeric"
                    value={commaDisplay(otherFinancial)} onChange={e => setOtherFinancial(stripComma(e.target.value))} />
                  <span className={styles.unit}>만원</span>
                </div>
              </div>
            </div>
          </div>

          <ResultBand>
            <div role="status" className={`${styles.hero} ${
            compTaxResult.level === 'over' ? styles.heroRed :
            compTaxResult.level === 'near' ? styles.heroOrange :
            compTaxResult.level === 'caution' ? styles.heroGold : styles.heroAccent
          } ui-receipt`}>
              <div className={styles.heroLabel}>
                {compTaxResult.level === 'over' ? '종합과세 진입' :
                 compTaxResult.level === 'near' ? '종합과세 임박' :
                 compTaxResult.level === 'caution' ? '한도까지 여유' : '안전 구간'}
              </div>
              <div className={`${styles.heroNum} ${
              compTaxResult.level === 'over' ? styles.heroNumRed :
              compTaxResult.level === 'near' ? styles.heroNumOrange :
              compTaxResult.level === 'caution' ? styles.heroNumGold : styles.heroNumAccent
            }`}>
                {compTaxResult.level === 'over' ? '초과 ' : '여유 '}
                <RollingNumber value={formatEok(compTaxResult.level === 'over' ? -compTaxResult.remainder : compTaxResult.remainder)} />
              </div>
              <div className={styles.heroSub}>
                금융소득 합계 {formatEok(compTaxResult.totalFinancialIncome)} / 한도 {formatEok(COMPREHENSIVE_TAX_THRESHOLD)} ({compTaxResult.pctOfThreshold}%)
              </div>
            </div>
          </ResultBand>

          <div className={styles.compTaxBar}>
            <div className={`${styles.compTaxFill} ${
              compTaxResult.level === 'over' ? styles.progressFillDanger :
              compTaxResult.level === 'near' ? styles.progressFillWarn :
              styles.progressFill
            }`} style={{ width: `${Math.min(100, compTaxResult.pctOfThreshold)}%` }} />
            <div className={styles.compTaxLine} style={{ left: '100%' }} />
          </div>
          <div className={styles.compTaxLabels}>
            <span>0원</span>
            <span>{formatEok(COMPREHENSIVE_TAX_THRESHOLD / 2)} (50%)</span>
            <span style={{ color: 'var(--red-600)' }}>한도 {formatEok(COMPREHENSIVE_TAX_THRESHOLD)}</span>
          </div>

          {/* 시뮬레이션 표 — 원금별 종합과세 진입 여부 */}
          <div className={styles.card}>
            <label className={styles.cardLabel}>배당수익률별 종합과세 진입 원금</label>
            <div className={`${styles.table} ${styles.tableComp}`}>
              <div className={styles.tableHead}>
                <span>배당수익률</span><span>진입 원금</span><span>안전 한도</span>
              </div>
              {compTaxSimRows.map(row => (
                <div key={row.rate} className={`${styles.tableRow} ${Math.abs(row.rate - rateV) < 0.01 ? styles.tableRowActive : ''}`}>
                  <span className={styles.tableCell}>{row.rate}%</span>
                  <span className={styles.tableCell}>{formatEok(row.principal)}</span>
                  <span className={styles.tableCellRight}>~ {formatEok(row.principal * SAFE_RATIO)}</span>
                </div>
              ))}
            </div>
            <p className={styles.cardLabelHint} style={{ marginTop: 10 }}>
              ※ 「안전 한도」는 종합과세 한도의 {Math.round(SAFE_RATIO * 100)}% 도달 지점입니다 (연 금융소득 {manEok(SAFE_INCOME)}원 — 한도까지 {manEok(COMPREHENSIVE_TAX_THRESHOLD - SAFE_INCOME)}원 여유).
            </p>
          </div>

          {/* 누진세율 표 */}
          <div className={styles.card}>
            <label className={styles.cardLabel}>종합과세 누진세율 (지방세 포함)</label>
            <div className={styles.compareTableWrap}>
              <table className={`${styles.compareTable} ${styles.compareTableFit}`}>
                <thead>
                  <tr>
                    <th scope="col">종합소득 과세표준</th>
                    <th scope="col">세율</th>
                  </tr>
                </thead>
                <tbody>
                  {/* 구간은 금융소득 합계가 아니라 근로·사업소득 등을 합친 종합소득 과세표준으로 정해지므로 특정 행을 강조하지 않음 */}
                  {PROGRESSIVE_BRACKETS.slice(0, 8).map((b, i) => {
                    return (
                      <tr key={i}>
                        <td>{b.label.split('(')[0].trim()}</td>
                        <td style={{ color: b.rate > 0.3 ? 'var(--red-600)' : b.rate > 0.2 ? 'var(--orange-600)' : 'var(--text)' }}>
                          {(b.rate * 100).toFixed(1)}%
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className={styles.cardLabelHint} style={{ marginTop: 10 }}>
              ※ 금융소득 중 {formatEok(COMPREHENSIVE_TAX_THRESHOLD)}까지는 {WH_PCT}%(지방세 포함 {GEN_PCT}%)가 유지되고, 초과분만 근로·사업소득 등과 합산해 위 세율이 적용됩니다. 다른 소득이 없으면 비교과세 때문에 실제 부담은 대체로 {GEN_PCT}% 근처에 머뭅니다.
            </p>
          </div>

          <div className={styles.infoBox}>
            <strong>종합과세 회피 전략:</strong><br />
            <strong style={{ color: 'color-mix(in srgb, var(--cyan-600) 75%, var(--text))' }}>① ISA 계좌</strong> — {ISA_FREE_RANGE} 비과세 + {ISA_PCT}% 분리과세, <strong>종합과세 비포함</strong> · 연 {manEok(ISA_ANNUAL_LIMIT)} 한도 / 총 {manEok(ISA_TOTAL_LIMIT)}<br />
            <strong style={{ color: 'color-mix(in srgb, var(--cyan-600) 75%, var(--text))' }}>② 연금저축·IRP</strong> — {ANNUITY_PCT}% 분리과세 ({PENSION_AGE}세 이후) + {CREDIT_HIGH_PCT}% 세액공제<br />
            <strong style={{ color: 'color-mix(in srgb, var(--cyan-600) 75%, var(--text))' }}>③ 자산 분산</strong> — 부부 명의 분산, 자녀 명의(증여세 별도), 시점 분산<br />
            <strong style={{ color: 'color-mix(in srgb, var(--cyan-600) 75%, var(--text))' }}>④ 고배당기업 배당 분리과세</strong> — {HIGH_DIV_YEARS}년 요건을 갖춘 국내 상장사 배당은 종합과세 대신 {HIGH_DIV_RATE_RANGE} 분리과세 선택 가능 (해외주식·ETF·리츠 제외)<br />
            본 도구의 「절세 계좌」 탭에서 정량 비교 가능합니다.
          </div>
        </>
      )}

      {/* ──────────── TAB 4: 포트폴리오 ──────────── */}
      {tab === 'portfolio' && (
        <>
          <div className={styles.card}>
            <label className={styles.cardLabel}>자산 목록 ({assets.length}개)</label>
            {assets.map((a, idx) => (
              <div key={a.id} className={styles.assetRow}>
                <input className={styles.textInput} type="text" placeholder="자산명" aria-label={`${idx + 1}번 자산명`}
                  value={a.name} onChange={e => updateAsset(a.id, { name: e.target.value })} />
                <input className={styles.numInput} type="text" inputMode="numeric" aria-label={`${idx + 1}번 투자금 (원)`}
                  placeholder="투자금" value={a.amount ? a.amount.toLocaleString('ko-KR') : ''}
                  onChange={e => updateAsset(a.id, { amount: parseAmount(e.target.value) })} />
                <input className={styles.numInput} type="number" inputMode="decimal" step={0.1} aria-label={`${idx + 1}번 배당수익률 (%)`}
                  placeholder="%" value={a.yieldPct || ''}
                  onChange={e => updateAsset(a.id, { yieldPct: parseAmount(e.target.value) })} />
                <select className={styles.assetSelect} value={a.frequency} aria-label={`${idx + 1}번 배당 주기`}
                  onChange={e => updateAsset(a.id, { frequency: e.target.value as Frequency })}>
                  {FREQUENCY_INFO.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
                <select className={styles.assetSelect} value={a.taxRate} aria-label={`${idx + 1}번 배당 세율`}
                  onChange={e => updateAsset(a.id, { taxRate: parseFloat(e.target.value) })}>
                  <option value={GEN_PCT}>국내 {GEN_PCT}%</option>
                  <option value={US_PCT}>해외 {US_PCT.toFixed(1)}%</option>
                </select>
                <button type="button" className={styles.deleteBtn}
                  onClick={() => removeAsset(a.id)}
                  disabled={assets.length === 1}
                  aria-label={`${idx + 1}번 자산 삭제`}
                  title="삭제">×</button>
              </div>
            ))}
            <button className={styles.addBtn} onClick={addAsset}>+ 자산 추가</button>

            {/* 고배당 함정 경고 */}
            {assets.some(a => a.yieldPct >= 10) && (
              <div className={styles.warnBox} style={{ marginTop: 12 }}>
                <strong>배당수익률 10%+ 자산이 있습니다 — 함정 배당 점검:</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 14 }}>
                  <li>주가 하락에 따른 분모 효과 (분자가 아님)</li>
                  <li>배당성향 100% 이상 — 지속 불가</li>
                  <li>커버드콜 ETF — 변동성 ↓ 시 분배금 ↓</li>
                  <li>리츠 — 금리 인상 시 이중 타격</li>
                </ul>
              </div>
            )}
            {assets.some(a => a.yieldPct >= 7 && a.yieldPct < 10) && (
              <div className={styles.warnBox} style={{ marginTop: 12, background: 'rgba(234,88,12,0.06)', borderColor: 'rgba(234,88,12,0.30)' }}>
                <strong style={{ color: 'var(--orange-600)' }}>7%+ 자산 (JEPI/QYLD 등 커버드콜 가능성)</strong> — 변동성 손실 위험 있음. 단순 배당주 대비 자본 손실 위험 있음.
              </div>
            )}
          </div>

          {/* 종합 결과 */}
          <ResultBand>
            <div className={`${styles.hero} ${styles.heroCyan} ui-receipt`} role="status">
              <div className={styles.heroLead}>
                총 자산 {formatEok(portfolioResult.totalAmount)} · 가중평균 {portfolioResult.weightedYieldPretax.toFixed(2)}% (세전)
              </div>
              <div className={`${styles.heroNum} ${styles.heroNumCyan}`}>
                월 평균 <RollingNumber value={formatEok(portfolioResult.monthlyAvg)} />
              </div>
              <div className={styles.heroSub}>
                세후 가중평균 {portfolioResult.weightedYieldAftertax.toFixed(2)}% · 연 {formatEok(portfolioResult.annualAftertax)}
              </div>
            </div>
          </ResultBand>

          <div className={styles.metrics}>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>총 투자금</div>
              <div className={styles.metricValue}>{formatEok(portfolioResult.totalAmount)}</div>
            </div>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>연 배당 (세전)</div>
              <div className={styles.metricValue}>{formatEok(portfolioResult.annualPretax)}</div>
            </div>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>연 배당 (세후)</div>
              <div className={`${styles.metricValue} ${styles.metricValueAccent}`}>{formatEok(portfolioResult.annualAftertax)}</div>
            </div>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>종합과세 한도까지</div>
              <div className={`${styles.metricValue} ${portfolioCompTax.level === 'over' ? styles.metricValueRed : portfolioCompTax.level === 'near' ? styles.metricValueRed : styles.metricValueGreen}`}>
                {portfolioCompTax.remainder >= 0 ? `+${formatEok(portfolioCompTax.remainder)}` : formatEok(portfolioCompTax.remainder)}
              </div>
            </div>
          </div>

          {/* 월별 현금흐름 차트 */}
          <div className={styles.card}>
            <label className={styles.cardLabel}>월별 현금흐름 (세후, 1~12월)</label>
            <div className={styles.flowChartWrap}>{renderFlowChart()}</div>
            <p className={styles.cardLabelHint} style={{ marginTop: 8 }}>
              분기 배당주(3·6·9·12월)는 큰 막대, 월배당 ETF는 매월 작은 막대로 안정적 현금흐름.
            </p>
          </div>

          {/* 자산별 상세 */}
          <div className={styles.card}>
            <label className={styles.cardLabel}>자산별 연 배당 (세후)</label>
            <div className={`${styles.compareTableWrap} tableScroll`}>
              <table className={styles.compareTable} style={{ minWidth: 480 }}>
                <thead>
                  <tr>
                    <th scope="col">자산</th>
                    <th scope="col">투자금</th>
                    <th scope="col">수익률</th>
                    <th scope="col">주기</th>
                    <th scope="col">연 배당 (세후)</th>
                  </tr>
                </thead>
                <tbody>
                  {portfolioResult.perAsset.map(a => (
                    <tr key={a.id}>
                      <td>{a.name || '(이름 없음)'}</td>
                      <td>{formatEok(a.amount)}</td>
                      <td style={{ color: a.yieldPct >= 10 ? 'var(--red-600)' : a.yieldPct >= 7 ? 'var(--orange-600)' : 'var(--text)' }}>
                        {a.yieldPct}%{a.yieldPct >= 7 && ' (주의)'}
                      </td>
                      <td>{FREQUENCY_INFO.find(f => f.id === a.frequency)?.name}</td>
                      <td style={{ color: 'var(--accent)' }}>{formatEok(a.annualAfterTax)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 종합과세 자동 경고 */}
          {portfolioResult.annualPretax >= COMPREHENSIVE_TAX_THRESHOLD * 0.9 && (
            <div className={styles.warnBox}>
              <strong>연 배당 {formatEok(portfolioResult.annualPretax)} — 종합과세 한도({THRESHOLD_MAN}) 임박:</strong>
              ISA·연금저축·IRP 절세 계좌 활용 권장. 「절세 계좌」 탭에서 비교.
            </div>
          )}

          {/* 환율 변동 영향 */}
          {usAssets.length > 0 && usAnnualUSD > 0 && (
            <div className={styles.card}>
              <label className={styles.cardLabel} htmlFor="dividend-fx-base">환율 변동 영향 — 미국 ETF (기준 환율 {fxBaseNum.toLocaleString()}원/$)</label>
              <div className={styles.inputRow} style={{ marginBottom: 10 }}>
                <input id="dividend-fx-base" className={styles.numInput} type="text" inputMode="decimal"
                  value={fxBase} onChange={e => setFxBase(e.target.value.replace(/[^\d.]/g, ''))} />
                <span className={styles.unit}>원/$</span>
              </div>
              <div className={styles.fxTable}>
                <div className={`${styles.fxRow} ${styles.headerRow}`}>
                  <span>변동</span><span>환율</span><span>원화 배당 (세전)</span>
                </div>
                {calcCurrencyImpact(usAnnualUSD, fxBaseNum, [-15, -10, -5, 0, 5, 10, 15]).map(row => (
                  <div key={row.deltaPct} className={`${styles.fxRow} ${row.deltaPct === 0 ? styles.fxRowBase : ''}`}>
                    <span className={`${styles.fxDelta} ${row.deltaPct > 0 ? styles.fxDeltaPos : row.deltaPct < 0 ? styles.fxDeltaNeg : styles.fxDeltaZero}`}>
                      {row.deltaPct > 0 ? `+${row.deltaPct}%` : `${row.deltaPct}%`}
                    </span>
                    <span>{Math.round(row.rate).toLocaleString()}원</span>
                    <span>{formatEok(row.krw)}</span>
                  </div>
                ))}
              </div>
              <p className={styles.cardLabelHint} style={{ marginTop: 10 }}>
                ※ USD/KRW ±15% 변동 시 원화 배당 ±15%. 환율 헤지 ETF 또는 분산 투자 권장.
              </p>
            </div>
          )}
        </>
      )}

      {/* ──────────── TAB 5: 절세 계좌 ──────────── */}
      {tab === 'savings' && (
        <>
          {/* 절세 비교 입력 — 세 카드를 카드 하나에, 기간·적립액은 휴대폰에서도 나란히 (휴대폰 입력 줄이기 2026-12) */}
          <div className={styles.card}>
            <div className={styles.pair}>
              <div>
                <label className={styles.cardLabel} htmlFor="dividend-period-2">비교 기간</label>
                <div className={styles.inputRow}>
                  <input id="dividend-period-2" className={styles.numInput} type="number" inputMode="numeric"
                    value={savingsYears} onChange={e => setSavingsYears(e.target.value)} />
                  <span className={styles.unit}>년</span>
                </div>
              </div>
              <div>
                <label className={styles.cardLabel} htmlFor="dividend-f12">연 적립액</label>
                <div className={styles.inputRow}>
                  <input id="dividend-f12" className={styles.numInput} type="text" inputMode="numeric"
                    value={commaDisplay(savingsAnnualContribution)} onChange={e => setSavingsAnnualContribution(stripComma(e.target.value))} />
                  <span className={styles.unit}>만원</span>
                </div>
              </div>
            </div>
            <div className={styles.sec}>
              <label className={styles.cardLabel} htmlFor="dividend-f13">본인 총급여 (세액공제용)</label>
              <div className={styles.inputRow}>
                <input id="dividend-f13" className={styles.numInput} type="text" inputMode="numeric"
                  value={commaDisplay(totalIncomeMan)} onChange={e => setTotalIncomeMan(stripComma(e.target.value))} />
                <span className={styles.unit}>만원</span>
              </div>
              <p className={styles.cardDesc}>{manEok(PENSION_CREDIT_GROSS_CUT)} 이하 {CREDIT_HIGH_PCT}%, 초과 {CREDIT_LOW_PCT}% 공제율</p>
            </div>
          </div>

          {savingsCompare && bestSavings && (
            <>
              <ResultBand>
                <div className={`${styles.hero} ${styles.heroPurple} ui-receipt`} role="status">
                  <div className={styles.heroLead}>
                    연 배당 {formatEok(annualDividendVal)} · {savingsYearsN}년 절세 비교
                  </div>
                  <div className={`${styles.heroNum} ${styles.heroNumPurple}`}>
                    {bestSavings.account.name}
                  </div>
                  <div className={styles.heroSub}>
                    일반 대비 약 {formatEok(bestSavings.netBenefit)} 더 많이 받음 (누적)
                  </div>
                </div>
              </ResultBand>

              <div className={`${styles.compareTableWrap} tableScroll`}>
                <table className={styles.compareTable}>
                  <thead>
                    <tr>
                      <th scope="col">계좌</th>
                      <th scope="col">연 세금</th>
                      <th scope="col">{savingsYearsN}년 누적 세금</th>
                      <th scope="col">{savingsYearsN}년 세액공제</th>
                      <th scope="col">일반 대비 이득</th>
                    </tr>
                  </thead>
                  <tbody>
                    {savingsCompare.map(r => {
                      const isBest = r.account.id === bestSavings.account.id
                      return (
                        <tr key={r.account.id} className={isBest ? styles.bestRow : ''}>
                          <td>{r.account.name}{isBest && ' ★'}</td>
                          <td>{formatEok(r.annualTax)}</td>
                          <td style={{ color: 'var(--red-600)' }}>{formatEok(r.totalTax)}</td>
                          <td style={{ color: r.taxCreditTotal > 0 ? 'var(--emerald-600)' : 'var(--muted)' }}>
                            {r.taxCreditTotal > 0 ? `+${formatEok(r.taxCreditTotal)}` : '—'}
                          </td>
                          <td style={{ color: r.netBenefit > 0 ? 'var(--emerald-600)' : r.netBenefit < 0 ? 'var(--red-600)' : 'var(--muted)' }}>
                            {r.netBenefit > 0 ? `+${formatEok(r.netBenefit)}` : r.netBenefit < 0 ? formatEok(r.netBenefit) : '기준'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <p className={styles.cardDesc} style={{ marginTop: 4 }}>
                ※ ISA는 총 납입 한도({manEok(ISA_TOTAL_LIMIT)})·연금저축 연 {manEok(PENSION_SAVINGS_LIMIT)}·IRP 연 {manEok(PENSION_TOTAL_LIMIT)} 등 <strong>납입 한도</strong>가 있어 큰 배당 흐름 전액을 절세 계좌에 담지 못합니다. 위 비교에서 ISA 한도(약 {formatEok(ISA_TOTAL_LIMIT * rateV / 100)}/년) 초과분은 일반 {GEN_PCT}% 과세로 반영했습니다. 연금·IRP는 적립 한도 기준이라 별도 분산이 필요합니다.
              </p>

              {/* 계좌별 상세 카드 */}
              <div className={styles.twoCol}>
                {TAX_ACCOUNTS.slice(0, 4).map(acc => {
                  const row = savingsCompare.find(r => r.account.id === acc.id)
                  if (!row) return null
                  const isBest = acc.id === bestSavings.account.id
                  return (
                    <div key={acc.id} className={`${styles.savingsCard} ${isBest ? styles.savingsCardWinner : ''}`}>
                      {isBest && <div className={styles.winnerBadge}>★ 최적</div>}
                      <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4, fontFamily: 'var(--font-sans)' }}>{acc.name}</p>
                      <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 10, lineHeight: 1.6 }}>{acc.desc}</p>
                      <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 22, color: row.netBenefit > 0 ? 'var(--emerald-600)' : 'var(--muted)' }}>
                        {row.netBenefit > 0 ? `+${formatEok(row.netBenefit)}` : '기준'}
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>{savingsYearsN}년 누적 이득</p>
                      <div style={{ marginTop: 12, fontSize: 14, color: 'var(--muted)', lineHeight: 1.7 }}>
                        ✓ {acc.pros}<br />
                        {acc.cons}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className={styles.warnBox}>
                 본 비교는 단순화된 가정입니다. ISA·연금저축은 의무 보유 기간 / 중도 해지 페널티가 있습니다.
                본인 자금 흐름·세무 상황에 따라 실제 효과가 다를 수 있으며, 가입 전 금융사·세무사 상담 권장.
                문의: 한국 금융감독원 e-금융민원 <strong>1332</strong>.
              </div>
            </>
          )}
        </>
      )}

      {!valid && tab !== 'portfolio' && (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>입력값을 확인해주세요</p>
          <p>목표 월배당금과 배당수익률을 입력하면 계산됩니다.</p>
        </div>
      )}
    </div>
  )
}
