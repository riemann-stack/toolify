'use client'

import { useEffect, useMemo, useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import UiIcon from '@/components/UiIcon'
import s from './dsr.module.css'
import {
  calcDsr, fmtManwon, fmtPct, pctNum, pctText, appliedStressRate, rateTypeFactor,
  STRESS_PHASES, CURRENT_PHASE, RATE_TYPE_LABEL, DSR_DEFAULTS, DSR_LIMIT_PCT, PRICE_CAP_TEXT,
  type RepayMethod, type RateType,
} from './dsrUtils'
import {
  DSR_LIMIT_RATIO, DSR_LIMIT_RATIO_NONBANK, LTV_NON_REGULATED, LTV_FIRST_TIME_MAX,
  STRESS_RATE_FLOOR, STRESS_RATE_CEILING,
} from '@/lib/krLoanRules'
import ResultBand from '@/components/ResultBand'

// 키 형식이 컨벤션(youtil:<slug>:<용도>-v<n>)과 다르지만 저장값 유실을 막기 위해 개명하지 않는다
const STORAGE_KEY = 'youtil_dsr_v1'

const isStr = (v: unknown): v is string => typeof v === 'string'
const RATE_TYPES: RateType[] = ['variable', 'mixed', 'periodic', 'fixed']
const isRateType = (v: unknown): v is RateType => RATE_TYPES.includes(v as RateType)

const num = (v: string): number => {
  const x = parseFloat(v.replace(/,/g, ''))
  return Number.isFinite(x) ? x : 0
}
/* 비율·기간 칸은 '-'·소수 입력이 가능해(inputMode만 지정) 계산 전에 범위로 클램프.
   금리·만기가 너무 크면 (1+r)^n이 Infinity가 돼 'NaN만원'이 표시된다. */
const clampIn = (v: string, max: number): number => Math.min(max, Math.max(0, num(v)))
const MAX_RATE = 100      // 대출 금리 (연 %)
const MAX_YEARS = 50      // 만기 (년) — 주담대 최장 50년
const MAX_LIMIT = 100     // DSR·LTV 한도 (%)
const MAX_STRESS = 10     // 기준 스트레스 금리 (%p)
const comma = (v: string): string => {
  const n = v.replace(/[^\d]/g, '')
  return n ? parseInt(n, 10).toLocaleString('ko-KR') : ''
}

export default function DsrClient() {
  // 공통 입력 (만원)
  const [income, setIncome] = useState('6,000')
  const [existing, setExisting] = useState('300')
  const [homePrice, setHomePrice] = useState('50,000')
  const [loan, setLoan] = useState('35,000')
  const [rate, setRate] = useState('4.5')
  const [years, setYears] = useState('30')
  const [method, setMethod] = useState<RepayMethod>('equal')
  const [rateType, setRateType] = useState<RateType>('variable')

  // 규제 파라미터 (수정 가능) — 기본값은 DSR_DEFAULTS(lib/krLoanRules의 은행권 DSR 한도·비규제 LTV·기준 스트레스 금리) + 3단계
  const [dsrLimit, setDsrLimit] = useState(String(DSR_DEFAULTS.dsrLimitPct))
  const [ltvLimit, setLtvLimit] = useState(String(DSR_DEFAULTS.ltvLimitPct))
  const [baseStress, setBaseStress] = useState(String(DSR_DEFAULTS.baseStressPct))
  const [phase, setPhase] = useState<1 | 2 | 3>(3)
  const [priceCap, setPriceCap] = useState(false) // 수도권·규제지역 주택구입 → 주택가격별 한도
  /* 규제 기준값 접는 칸 — 저장값이 기본값(DSR_DEFAULTS·3단계)과 다르면 펼친 채로 */
  const [regOpen, setRegOpen] = useState(false)

  // 복원/저장
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        // 저장값은 타입 검증 후 사용 — 문자열이 아니면 num()의 replace가 렌더 중 TypeError를 던짐
        const j: Record<string, unknown> = JSON.parse(raw) ?? {}
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (isStr(j.income) && j.income) setIncome(j.income)
        if (isStr(j.existing) && j.existing) setExisting(j.existing)
        if (isStr(j.homePrice) && j.homePrice) setHomePrice(j.homePrice)
        if (isStr(j.loan) && j.loan) setLoan(j.loan)
        if (isStr(j.rate) && j.rate) setRate(j.rate)
        if (isStr(j.years) && j.years) setYears(j.years)
        if (j.method === 'equal' || j.method === 'principal') setMethod(j.method)
        if (isRateType(j.rateType)) setRateType(j.rateType)
        if (isStr(j.dsrLimit) && j.dsrLimit) setDsrLimit(j.dsrLimit)
        if (isStr(j.ltvLimit) && j.ltvLimit) setLtvLimit(j.ltvLimit)
        if (isStr(j.baseStress) && j.baseStress) setBaseStress(j.baseStress)
        if (j.phase === 1 || j.phase === 2 || j.phase === 3) setPhase(j.phase)
        if (typeof j.priceCap === 'boolean') setPriceCap(j.priceCap)
        const differs = (v: unknown, d: number) => isStr(v) && v !== '' && num(v) !== d
        if (differs(j.dsrLimit, DSR_DEFAULTS.dsrLimitPct) || differs(j.ltvLimit, DSR_DEFAULTS.ltvLimitPct) || differs(j.baseStress, DSR_DEFAULTS.baseStressPct) || j.phase === 1 || j.phase === 2) setRegOpen(true)
      }
    } catch {}
    setHydrated(true)
  }, [])
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        income, existing, homePrice, loan, rate, years, method, rateType, dsrLimit, ltvLimit, baseStress, phase, priceCap,
      }))
    } catch {}
  }, [hydrated, income, existing, homePrice, loan, rate, years, method, rateType, dsrLimit, ltvLimit, baseStress, phase, priceCap])

  // 입력 문자열을 한 번만 클램프해 memo 의존성으로 쓴다 (memo 안에서 다시 계산하면 React Compiler가 수동 메모이제이션을 보존하지 못함)
  const rateN = clampIn(rate, MAX_RATE)
  const yearsN = clampIn(years, MAX_YEARS)
  const dsrLimitN = clampIn(dsrLimit, MAX_LIMIT)
  const ltvLimitN = clampIn(ltvLimit, MAX_LIMIT)
  const baseStressN = clampIn(baseStress, MAX_STRESS)
  const phaseObj = STRESS_PHASES.find(p => p.id === phase) ?? CURRENT_PHASE
  const r = useMemo(() => calcDsr({
    annualIncome: num(income),
    existingAnnual: num(existing),
    homePrice: num(homePrice),
    loanAmount: num(loan),
    ratePct: rateN,
    years: yearsN,
    method,
    rateType,
    dsrLimitPct: dsrLimitN,
    ltvLimitPct: ltvLimitN,
    baseStressPct: baseStressN,
    phase: phaseObj,
    priceCapEnabled: priceCap,
  }), [income, existing, homePrice, loan, rateN, yearsN, method, rateType, dsrLimitN, ltvLimitN, baseStressN, phaseObj, priceCap])

  const stressAddPct = appliedStressRate(baseStressN, phaseObj, rateType)

  const dsrStatus = (v: number) => v <= dsrLimitN ? s.statusOk : v <= dsrLimitN + 5 ? s.statusWarn : s.statusOver
  const ltvStatus = r.ltv <= ltvLimitN ? s.statusOk : s.statusOver

  const gaugeColor = (v: number) => v <= dsrLimitN ? 'var(--emerald-600)' : v <= dsrLimitN + 5 ? 'var(--amber-600)' : 'var(--red-600)'

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/loan', label: '대출이자 계산기' },
          { href: '/tools/finance/housing-score', label: '청약 가점 계산기' },
          { href: '/tools/finance/real-estate', label: '부동산 수익률' },
        ]}
        sources={[
          { label: '금융위원회', href: 'https://www.fsc.go.kr' },
          { label: '여신금융협회 공시', href: 'https://www.crefia.or.kr' },
        ]}
      >
        DSR 한도({DSR_LIMIT_PCT}%)·LTV 한도·스트레스 가산금리는 정부 정책·규제지역·주택수·은행에 따라 수시로 바뀝니다. 본 계산은 입력값 기준 <strong>추정치</strong>이며, 실제 한도·금리는 반드시 해당 은행·금융위 발표를 확인하세요.
      </Disclaimer>

      {/* 공통 입력 */}
      <div className={s.card}>
        <div className={s.cardLabel}>
          <span>기본 정보</span>
          <span className={s.cardHint}>단위: 만원</span>
        </div>
        <div className={s.inputGrid}>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="dsr-income">연소득 <span className={s.fieldHint}>세전</span></label>
            <div className={s.inputRow}>
              <input id="dsr-income" className={s.numInput} inputMode="numeric" value={income} onChange={e => setIncome(comma(e.target.value))} />
              <span className={s.unit}>만원</span>
            </div>
          </div>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="dsr-f2">기존 대출 연 원리금</label>
            <div className={s.inputRow}>
              <input id="dsr-f2" className={s.numInput} inputMode="numeric" value={existing} onChange={e => setExisting(comma(e.target.value))} />
              <span className={s.unit}>만원</span>
            </div>
          </div>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="dsr-price">주택 가격</label>
            <div className={s.inputRow}>
              <input id="dsr-price" className={s.numInput} inputMode="numeric" value={homePrice} onChange={e => setHomePrice(comma(e.target.value))} />
              <span className={s.unit}>만원</span>
            </div>
          </div>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="dsr-amount">희망 대출 금액</label>
            <div className={s.inputRow}>
              <input id="dsr-amount" className={s.numInput} inputMode="numeric" value={loan} onChange={e => setLoan(comma(e.target.value))} />
              <span className={s.unit}>만원</span>
            </div>
          </div>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="dsr-rate">대출 금리</label>
            <div className={s.inputRow}>
              <input id="dsr-rate" className={s.numInput} inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} />
              <span className={s.unit}>% / 년</span>
            </div>
          </div>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="dsr-f6">대출 만기</label>
            <div className={s.inputRow}>
              <input id="dsr-f6" className={s.numInput} inputMode="numeric" value={years} onChange={e => setYears(e.target.value)} />
              <span className={s.unit}>년</span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div className={s.field}>
            <label className={`${s.fieldLabel} ${s.fieldLabelOneLine}`}>상환 방식</label>
            <div className={s.segRow} role="group" aria-label="상환 방식">
              {([['equal', '원리금균등'], ['principal', '원금균등']] as [RepayMethod, string][]).map(([k, lbl]) => (
                <button key={k} type="button" aria-pressed={method === k} className={`${s.segBtn} ${method === k ? s.segBtnActive : ''}`} onClick={() => setMethod(k)}>{lbl}</button>
              ))}
            </div>
          </div>
          <div className={s.field}>
            <label className={`${s.fieldLabel} ${s.fieldLabelOneLine}`}>금리 유형 <span className={s.fieldHint}>스트레스 적용</span></label>
            <div className={s.segRow} role="group" aria-label="금리 유형">
              {(['variable', 'mixed', 'periodic', 'fixed'] as RateType[]).map(k => (
                <button key={k} type="button" aria-pressed={rateType === k} className={`${s.segBtn} ${rateType === k ? s.segBtnActive : ''}`} onClick={() => setRateType(k)}>
                  {RATE_TYPE_LABEL[k].split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 12, fontSize: 15, color: 'var(--text)', cursor: 'pointer' }}>
          <input type="checkbox" checked={priceCap} onChange={e => setPriceCap(e.target.checked)} style={{ marginTop: 3 }} />
          <span>
            수도권·규제지역 주택 구입 목적 주담대
            <span className={s.fieldHint}> 주택가격별 한도 적용 ({PRICE_CAP_TEXT})</span>
          </span>
        </label>
      </div>

      {/* 최종 한도 히어로 */}
      <ResultBand>
        <div className={`${s.hero} ui-receipt`} role="status">
          <div className={s.heroLabel}>예상 최대 대출 한도</div>
          <div className={s.heroNum}><RollingNumber value={fmtManwon(r.finalMaxLoan)} /></div>
          <p className={s.heroSub}>
            {num(homePrice) > 0
              ? <>LTV {fmtManwon(r.ltvMaxLoan)} · 스트레스DSR {fmtManwon(r.stressMaxLoan)}{r.priceCapMaxLoan != null && <> · 가격별 한도 {fmtManwon(r.priceCapMaxLoan)}</>} 중 <strong>가장 작은 값</strong></>
              : <>주택 가격을 입력하면 담보(LTV)와 소득(스트레스DSR) 기준 중 작은 값으로 한도를 계산합니다</>}
          </p>
          {r.binding !== '-' && (
            <span className={s.bindBadge}>
              {r.binding === 'LTV' ? 'LTV(담보)에 묶임' : r.binding === 'CAP' ? '주택가격별 한도에 묶임' : 'DSR(소득)에 묶임'}
            </span>
          )}
        </div>
      </ResultBand>

      {/* 규제 기준값 — 결과 바로 아래 접는 칸(요약에 지금 값). 바꾸면 위 한도가 바로 바뀐다 */}
      <details className={`ui-opts ${s.regOpts}`} open={regOpen} onToggle={e => setRegOpen(e.currentTarget.open)}>
        <summary>
          <span className="ui-optsL">규제 기준값</span>
          <span className="ui-optsV">
            DSR <b>{fmtPct(dsrLimitN)}%</b> · LTV <b>{fmtPct(ltvLimitN)}%</b> · 스트레스 <b>{fmtPct(baseStressN)}%p</b> · <b>{phase}단계</b>
          </span>
          <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
        </summary>
        <div className="ui-optsBody">
          <div className={`${s.inputGrid} ${s.regGrid}`}>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="dsr-dsr">DSR 한도 <span className={s.fieldHint}>은행 {pctNum(DSR_LIMIT_RATIO)} / 2금융 {pctNum(DSR_LIMIT_RATIO_NONBANK)}</span></label>
              <div className={s.inputRow}>
                <input id="dsr-dsr" className={s.numInput} inputMode="decimal" value={dsrLimit} onChange={e => setDsrLimit(e.target.value)} />
                <span className={s.unit}>%</span>
              </div>
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="dsr-ltv">LTV 한도 <span className={s.fieldHint}>비규제 {LTV_NON_REGULATED} / 생애최초 {LTV_FIRST_TIME_MAX}</span></label>
              <div className={s.inputRow}>
                <input id="dsr-ltv" className={s.numInput} inputMode="decimal" value={ltvLimit} onChange={e => setLtvLimit(e.target.value)} />
                <span className={s.unit}>%</span>
              </div>
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="dsr-rate-2">기준 스트레스 금리 <span className={s.fieldHint}>하한 {STRESS_RATE_FLOOR.toFixed(1)} ~ 상한 {STRESS_RATE_CEILING.toFixed(1)}</span></label>
              <div className={s.inputRow}>
                <input id="dsr-rate-2" className={s.numInput} inputMode="decimal" value={baseStress} onChange={e => setBaseStress(e.target.value)} />
                <span className={s.unit}>%p</span>
              </div>
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel}>스트레스 단계</label>
              <div className={s.segRow} role="group" aria-label="스트레스 단계">
                {STRESS_PHASES.map(p => (
                  <button key={p.id} type="button" aria-pressed={phase === p.id} className={`${s.segBtn} ${phase === p.id ? s.segBtnActive : ''}`} onClick={() => setPhase(p.id)}>
                    {p.id}단계
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className={s.note}>
            ⓘ 적용 스트레스 금리 = 기준({fmtPct(baseStressN)}%p) × 단계율({pctText(phaseObj.ratio)}) × 유형율({RATE_TYPE_LABEL[rateType].split(' ')[0]} {pctText(rateTypeFactor(rateType, phaseObj.id))}) = <strong>+{fmtPct(stressAddPct)}%p</strong>.
            {(rateType === 'mixed' || rateType === 'periodic') && <> 혼합·주기형 비율은 고정기간(금리변동주기)이 만기의 30% 미만인 보통 상품 기준이에요 — 비중이 더 크면 낮아지고, 5년 미만이면 변동형과 같습니다(아래 해설 표).</>}
            기본값(DSR {DSR_DEFAULTS.dsrLimitPct}%·스트레스 {DSR_DEFAULTS.baseStressPct.toFixed(2)}%p·3단계 {pctText(CURRENT_PHASE.ratio)})은 금융위 공고·보도자료 기준 2026년 12월 확인값이며, 정책 변경 시 달라질 수 있어 직접 수정할 수 있습니다.
          </p>
        </div>
      </details>

      {/* DSR 결과 */}
      <div className={s.card}>
        <div className={s.cardLabel}>
          <span>DSR (총부채원리금상환비율)</span>
          <span className={s.cardHint}>한도 {fmtPct(dsrLimitN)}%</span>
        </div>

        <div className={s.gauge}>
          <div className={s.gaugeFill} style={{ width: `${Math.min(100, r.dsr)}%`, background: gaugeColor(r.dsr) }} />
          <div className={s.gaugeLimit} style={{ left: `${Math.min(100, dsrLimitN)}%` }} />
        </div>
        <div className={s.gaugeLabel}><span>기본 DSR</span><span className={dsrStatus(r.dsr)}>{fmtPct(r.dsr)}%</span></div>

        <div className={s.gauge} style={{ marginTop: 10 }}>
          <div className={s.gaugeFill} style={{ width: `${Math.min(100, r.stressDsr)}%`, background: gaugeColor(r.stressDsr) }} />
          <div className={s.gaugeLimit} style={{ left: `${Math.min(100, dsrLimitN)}%` }} />
        </div>
        <div className={s.gaugeLabel}>
          <span>스트레스 DSR (가산 +{fmtPct(stressAddPct)}%p)</span>
          <span className={dsrStatus(r.stressDsr)}>{fmtPct(r.stressDsr)}%</span>
        </div>

        <div className={s.resultGrid} style={{ marginTop: 10 }}>
          <div className={s.resRow}>
            <span className={s.resName}>신규 대출 연 원리금{method === 'principal' && <small>원금균등 1년차(최대) 기준</small>}</span>
            <span className={s.resVal}>{fmtManwon(r.newAnnual)}</span>
          </div>
          <div className={s.resRow}>
            <span className={s.resName}>스트레스 적용 연 원리금<small>금리 {fmtPct(rateN)}% → {fmtPct(rateN + stressAddPct)}% 가정</small></span>
            <span className={s.resVal}>{fmtManwon(r.stressNewAnnual)}</span>
          </div>
          <div className={s.resRow}>
            <span className={s.resName}>DSR 한도 내 신규 상환여력<small>연 {fmtPct(dsrLimitN)}% − 기존 대출</small></span>
            <span className={s.resVal}>{fmtManwon(r.dsrCapacityAnnual)}/년</span>
          </div>
        </div>
        <p className={s.note}>
          {r.stressDsr <= dsrLimitN
            ? <>✓ 스트레스 DSR <strong>{fmtPct(r.stressDsr)}%</strong>로 한도({fmtPct(dsrLimitN)}%) 이내입니다.</>
            : <>스트레스 DSR <strong className={s.statusOver}>{fmtPct(r.stressDsr)}%</strong>가 한도({fmtPct(dsrLimitN)}%)를 초과합니다. 대출 금액을 줄이거나 만기를 늘려야 합니다.</>}
        </p>
        {method === 'principal' && (
          <p className={s.note}>
            ⓘ <strong>원금균등</strong>은 상환 초기(1년차) 부담이 가장 커서, DSR도 <strong>1년차 최대 상환액</strong> 기준으로 보수적으로 계산됩니다. 그래서 같은 조건이라도 원리금균등보다 DSR이 높게(=한도가 낮게) 나옵니다.
          </p>
        )}
      </div>

      {/* LTV 결과 */}
      <div className={s.card}>
        <div className={s.cardLabel}>
          <span>LTV (담보인정비율)</span>
          <span className={s.cardHint}>한도 {fmtPct(ltvLimitN)}%</span>
        </div>
        <div className={s.gauge}>
          <div className={s.gaugeFill} style={{ width: `${Math.min(100, r.ltv)}%`, background: r.ltv <= ltvLimitN ? 'var(--emerald-600)' : 'var(--red-600)' }} />
          <div className={s.gaugeLimit} style={{ left: `${Math.min(100, ltvLimitN)}%` }} />
        </div>
        <div className={s.gaugeLabel}><span>현재 희망대출 LTV</span><span className={ltvStatus}>{fmtPct(r.ltv)}%</span></div>
        <div className={s.resultGrid} style={{ marginTop: 10 }}>
          <div className={s.resRow}>
            <span className={s.resName}>LTV 한도 내 최대 대출</span>
            <span className={s.resVal}>{fmtManwon(r.ltvMaxLoan)}</span>
          </div>
        </div>
        <p className={s.note}>
          {r.ltv <= ltvLimitN
            ? <>✓ LTV <strong>{fmtPct(r.ltv)}%</strong>로 한도({fmtPct(ltvLimitN)}%) 이내입니다.</>
            : <>LTV <strong className={s.statusOver}>{fmtPct(r.ltv)}%</strong>가 한도를 초과합니다. 담보 대비 대출이 과합니다.</>}
        </p>
      </div>

    </div>
  )
}
