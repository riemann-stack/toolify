/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import { Fragment, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import UiIcon from '@/components/UiIcon'
import s from './severance.module.css'
import {
  PENSIONS,
  type PensionMode,
  parseDate, isoDate, daysBetween, addDays,
  periodEndDate, hasServedYears, taxServiceYears,
  calcThreeMonthPeriod,
  calcThreeMonthTotal, calcAverageWageDaily, calcOrdinaryWageDaily,
  calcSeverance, calcSeveranceTax, checkEligibility,
  fmt, fmtMan, fmtDate,
  BONUS_SHARE_TEXT, DC_SHARE_TEXT, LOCAL_TAX_PCT,
} from './severanceUtils'
import ResultBand from '@/components/ResultBand'
import { AVG_WAGE_MONTHS, RETIREMENT_PAY } from '@/lib/krLabor'
import { MONTHLY_WORK_HOURS } from '@/lib/krInsuranceRates'
import { RETIREMENT_ANNUALIZE_MONTHS } from '@/lib/krIncomeTax'
import { commaDisplay, stripComma } from '@/lib/numInput'

type Tab = 'calc' | 'compare' | 'sim' | 'total'

const STORAGE_KEY = 'youtil_severance_v1'

/* 오늘 날짜 ISO */
function todayIso(): string {
  return isoDate(new Date())
}
function isoOffset(days: number): string {
  return isoDate(addDays(new Date(), days))
}
/** YYYY-MM-DD 형식 + 유효한 날짜인지 (계산 게이트·localStorage 복원 검증용)
 *  round-trip 비교로 '2026-02-31' 같은 롤오버 날짜(엔진에 따라 3/3로 해석)도 차단 */
function isValidIso(iso: unknown): iso is string {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  const d = parseDate(iso)
  return !Number.isNaN(d.getTime()) && isoDate(d) === iso
}
/** localStorage 복원용 — 숫자 입력칸 문자열(부호·소수 허용, 길이 제한)만 통과 */
function isNumStr(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0 && v.length <= 10 && /^-?\d*\.?\d*$/.test(v)
}

export default function SeveranceClient() {
  const [tab, setTab] = useState<Tab>('calc')

  /* 공통 입력 — SSR/Client 일치를 위해 빈 값으로 시작 후 useEffect에서 설정 */
  const [startIso, setStartIso] = useState('')
  const [endIso, setEndIso] = useState('')
  useEffect(() => {
    setStartIso(isoDate(addDays(new Date(), -730)))  // 2년 전
    setEndIso(isoOffset(30))                          // 30일 후
  }, [])
  const [weekHours, setWeekHours] = useState('40')
  const [dailyHours, setDailyHours] = useState('8')
  /* 소정 근로시간 접는 칸 — 기본값(주 40·하루 8)이 아니게 복원되면 펼쳐 둔다 */
  const [hoursOpen, setHoursOpen] = useState(false)

  /* 월별 임금 (3구간) */
  const [m1Base, setM1Base] = useState('250')
  const [m2Base, setM2Base] = useState('250')
  const [m3Base, setM3Base] = useState('250')
  const [m1Allow, setM1Allow] = useState('20')
  const [m2Allow, setM2Allow] = useState('20')
  const [m3Allow, setM3Allow] = useState('20')

  /* 추가 */
  const [yearlyBonus, setYearlyBonus] = useState('300')
  const [unusedLeave, setUnusedLeave] = useState('100')

  /* 통상임금 (탭 2) */
  const [monthlyOrdinary, setMonthlyOrdinary] = useState('270')

  /* 탭 4: 퇴사월 입금 */
  const [pensionMode, setPensionMode] = useState<PensionMode>('normal')
  const [lastSalary, setLastSalary] = useState('250')
  const [extraLeave, setExtraLeave] = useState('100')
  const [insuranceAdj, setInsuranceAdj] = useState('0')
  const [otherDeduct, setOtherDeduct] = useState('0')

  /* 탭 3: 시뮬레이터 슬라이더 (퇴사일 −30~+90일) */
  const [simOffset, setSimOffset] = useState(0)

  /* localStorage */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed: unknown = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object') return
      const j = parsed as Record<string, unknown>
      if (isValidIso(j.startIso)) setStartIso(j.startIso)
      if (isValidIso(j.endIso)) setEndIso(j.endIso)
      if (isNumStr(j.weekHours)) setWeekHours(j.weekHours)
      if (isNumStr(j.dailyHours)) setDailyHours(j.dailyHours)
      if ((isNumStr(j.weekHours) && j.weekHours !== '40') || (isNumStr(j.dailyHours) && j.dailyHours !== '8')) setHoursOpen(true)
      if (isNumStr(j.m1Base)) setM1Base(j.m1Base)
      if (isNumStr(j.m2Base)) setM2Base(j.m2Base)
      if (isNumStr(j.m3Base)) setM3Base(j.m3Base)
      if (isNumStr(j.m1Allow)) setM1Allow(j.m1Allow)
      if (isNumStr(j.m2Allow)) setM2Allow(j.m2Allow)
      if (isNumStr(j.m3Allow)) setM3Allow(j.m3Allow)
      if (isNumStr(j.yearlyBonus)) setYearlyBonus(j.yearlyBonus)
      if (isNumStr(j.unusedLeave)) setUnusedLeave(j.unusedLeave)
      if (isNumStr(j.monthlyOrdinary)) setMonthlyOrdinary(j.monthlyOrdinary)
    } catch {}
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        startIso, endIso, weekHours, dailyHours,
        m1Base, m2Base, m3Base, m1Allow, m2Allow, m3Allow,
        yearlyBonus, unusedLeave, monthlyOrdinary,
      }))
    } catch {}
  }, [startIso, endIso, weekHours, dailyHours, m1Base, m2Base, m3Base, m1Allow, m2Allow, m3Allow, yearlyBonus, unusedLeave, monthlyOrdinary])

  /* 계산 */
  const startDate = parseDate(startIso)
  const endDate = parseDate(endIso)
  /* 날짜 유효성 게이트 — 빈 값(SSG 첫 렌더 포함)·잘못된 날짜·퇴사일≤입사일이면 결과를 렌더하지 않음 */
  const datesValid = isValidIso(startIso) && isValidIso(endIso) && endDate.getTime() > startDate.getTime()
  const weekHrs = parseFloat(weekHours) || 0
  const dailyHrs = parseFloat(dailyHours) || 8

  const eligibility = useMemo(() => checkEligibility(startDate, endDate, weekHrs), [startDate, endDate, weekHrs])
  const period = useMemo(() => calcThreeMonthPeriod(endDate), [endDate])

  const wageInputs = useMemo(() => ({
    monthlyBase: [parseFloat(m1Base) || 0, parseFloat(m2Base) || 0, parseFloat(m3Base) || 0],
    monthlyAllowance: [parseFloat(m1Allow) || 0, parseFloat(m2Allow) || 0, parseFloat(m3Allow) || 0],
    yearlyBonusMan: parseFloat(yearlyBonus) || 0,
    unusedLeaveMan: parseFloat(unusedLeave) || 0,
  }), [m1Base, m2Base, m3Base, m1Allow, m2Allow, m3Allow, yearlyBonus, unusedLeave])

  const totals = useMemo(() => calcThreeMonthTotal(wageInputs), [wageInputs])
  const dailyAvgWage = calcAverageWageDaily(totals.total, period.days)
  const dailyOrdWage = calcOrdinaryWageDaily(parseFloat(monthlyOrdinary) || 0, dailyHrs)
  const dailyAppliedWage = Math.max(dailyAvgWage, dailyOrdWage)
  const appliedReason = dailyAvgWage >= dailyOrdWage ? '평균임금 적용' : '통상임금 적용 (평균 < 통상)'

  const severanceMan = useMemo(() => calcSeverance(dailyAppliedWage, eligibility.daysWorked), [dailyAppliedWage, eligibility.daysWorked])
  /* 자격 미충족(1년 미만·주15h 미만)이면 법정 퇴직금 0 — 표시·세금·총입금 모두 0 처리 */
  const displaySev = eligibility.eligible ? severanceMan : 0
  /* 세법상 근속연수 — 달력 기준 만 연수 + 1년 미만 절상 (재직일수/365 올림 아님) */
  const serviceYearsTax = datesValid ? taxServiceYears(startDate, endDate) : 0
  const tax = useMemo(() => calcSeveranceTax(displaySev, serviceYearsTax), [displaySev, serviceYearsTax])

  /* 시뮬레이터: 퇴사일 −30~+90일 */
  const simData = useMemo(() => {
    const points: { offset: number; days: number; severance: number }[] = []
    for (let off = -30; off <= 90; off += 1) {
      const newEnd = addDays(endDate, off)
      const days = daysBetween(startDate, newEnd)
      /* 주 15시간 미만이면 일수와 무관하게 법정 퇴직금 0 · 1년 요건은 달력 기준(윤일 포함 구간은 366일) */
      if (weekHrs < RETIREMENT_PAY.minWeeklyHours || !hasServedYears(startDate, newEnd, RETIREMENT_PAY.minServiceYears) || days > 365 * 50) {
        points.push({ offset: off, days, severance: 0 })
        continue
      }
      const sev = calcSeverance(dailyAppliedWage, days)
      points.push({ offset: off, days, severance: sev })
    }
    return points
  }, [startDate, endDate, dailyAppliedWage, weekHrs])

  /* 마일스톤 (1년/2년/3년/5년/10년) 도달 일자 — 달력 기준 만료일(응당일 전날, 윤일 반영) */
  const milestones = useMemo(() => {
    return [1, 2, 3, 5, 10].map((y) => {
      const target = periodEndDate(startDate, 12 * y)
      const offset = Math.round((target.getTime() - endDate.getTime()) / 86400000)
      return { years: y, days: daysBetween(startDate, target), target, offset }
    }).filter((m) => Math.abs(m.offset) <= 90)
  }, [startDate, endDate])

  /* 탭 4: 퇴사월 총 입금 */
  const lastSalaryN = parseFloat(lastSalary) || 0
  const extraLeaveN = parseFloat(extraLeave) || 0
  const insN = parseFloat(insuranceAdj) || 0
  const othN = parseFloat(otherDeduct) || 0
  const totalDeposit = tax.netSeverance + lastSalaryN + extraLeaveN - insN - othN

  /* 입력값 초기화 (localStorage 포함) */
  const resetAll = () => {
    try { localStorage.removeItem(STORAGE_KEY) } catch {}
    setStartIso(isoDate(addDays(new Date(), -730)))
    setEndIso(isoOffset(30))
    setWeekHours('40'); setDailyHours('8')
    setM1Base('250'); setM2Base('250'); setM3Base('250')
    setM1Allow('20'); setM2Allow('20'); setM3Allow('20')
    setYearlyBonus('300'); setUnusedLeave('100'); setMonthlyOrdinary('270')
    setLastSalary('250'); setExtraLeave('100'); setInsuranceAdj('0'); setOtherDeduct('0')
  }

  return (
    <div className={s.wrap}>
      {/* 안내 */}
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/salary', label: '연봉 실수령액' },
          { href: '/tools/finance/loan', label: '대출이자 계산기' },
          { href: '/tools/finance/compound', label: '복리 계산기' }
        ]}
        sources={[
          { label: '고용노동부', href: 'https://www.moel.go.kr' },
          { label: '국세청 홈택스', href: 'https://hometax.go.kr' },
        ]}
      >
        사용 안내 이 계산기는 <strong>입력값 기준 모의계산</strong>이며, 실제 퇴직금은 임금 항목·해석·회사 정산에 따라 달라질 수 있습니다. 평균임금·통상임금 판단은 노무사 영역입니다. 퇴직소득세는 <strong>2023년 개정 세법</strong> 기준이며, 매년 변동될 수 있습니다.
      </Disclaimer>

      {/* 탭 */}
      <div className={`${s.tabs} ${s.tabs4}`} role="tablist" aria-label="퇴직금 계산 탭">
        {([
          { id: 'calc',    label: '퇴직금' },
          { id: 'compare', label: '평균 vs 통상' },
          { id: 'sim',     label: '퇴사일 시뮬' },
          { id: 'total',   label: '퇴사월 총입금' },
        ] as { id: Tab; label: string }[]).map((t) => (
          <button
            key={t.id}
            className={`${s.tab} ${tab === t.id ? s.tabActive : ''}`}
            onClick={() => setTab(t.id)}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 입력 카드 한 장 — 근무 기간(공통) + 탭별 입력, 칸 사이 구분선 */}
      <div className={`${s.card} ${s.inputCard}`}>
        <div className={s.sec}>
          <span className={s.cardLabel}>근무 기간 · 소정 근로시간</span>
          <div className={`${s.row2} ${s.pair}`}>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="severance-f1">입사일</label>
              <input id="severance-f1" type="date" className={s.input} value={startIso} onChange={(e) => setStartIso(e.target.value)} />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="severance-f2">퇴사일</label>
              <input id="severance-f2" type="date" className={s.input} value={endIso} onChange={(e) => setEndIso(e.target.value)} />
            </div>
          </div>
          <div className={s.helpText}>
            {datesValid ? (
              <>
                재직일수: <strong className={s.cellAccent}>{eligibility.daysWorked.toLocaleString()}일</strong>
                {' · '}<strong>{eligibility.yearsRaw.toFixed(2)}년</strong>
              </>
            ) : (
              <>입사일과 퇴사일을 입력하면 재직일수가 계산됩니다</>
            )}
          </div>
          <details className={`ui-opts ${s.opts}`} open={hoursOpen} onToggle={(e) => setHoursOpen(e.currentTarget.open)}>
            <summary>
              <span className="ui-optsL">소정 근로시간</span>
              <span className="ui-optsV"><b>주 {weekHours || '—'}시간</b> · <b>하루 {dailyHours || '—'}시간</b></span>
              <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
            </summary>
            <div className="ui-optsBody">
              <div className={s.row2}>
                <div className={s.field}>
                  <label className={s.fieldLabel} htmlFor="severance-time">주 소정 근로시간 (시간)</label>
                  <input id="severance-time" type="number" inputMode="decimal" className={s.input} value={weekHours} onChange={(e) => setWeekHours(e.target.value)} min={1} max={70} step={1} />
                </div>
                <div className={s.field}>
                  <label className={s.fieldLabel} htmlFor="severance-time-2">1일 소정 근로시간 (시간)</label>
                  <input id="severance-time-2" type="number" inputMode="decimal" className={s.input} value={dailyHours} onChange={(e) => setDailyHours(e.target.value)} min={1} max={12} step={0.5} />
                </div>
              </div>
            </div>
          </details>
        </div>

        {/* 탭 1 입력 — 3개월 급여는 한 표(행: 달, 열: 기본급 · 고정수당) */}
        {datesValid && tab === 'calc' && (
          <>
            <div className={s.sec}>
              <span className={s.cardLabel}>퇴사 직전 {AVG_WAGE_MONTHS}개월 급여 (만원)</span>
              <div className={s.monthTable}>
                <span className={s.mtHead} aria-hidden="true" />
                <span className={s.mtHead} aria-hidden="true">기본급</span>
                <span className={s.mtHead} aria-hidden="true">고정수당<small>식대·교통 등</small></span>
                {['3개월 전', '2개월 전', '직전 1개월'].map((mLabel, i) => {
                  const baseGetter = [m1Base, m2Base, m3Base][i]
                  const baseSetter = [setM1Base, setM2Base, setM3Base][i]
                  const allowGetter = [m1Allow, m2Allow, m3Allow][i]
                  const allowSetter = [setM1Allow, setM2Allow, setM3Allow][i]
                  return (
                    <Fragment key={i}>
                      <span className={s.mtRow} aria-hidden="true">{mLabel}</span>
                      <div>
                        <label className="srOnly" htmlFor={`severance-m${i + 1}-base`}>{mLabel} 급여 — 기본급 (만원)</label>
                        <input id={`severance-m${i + 1}-base`} type="text" inputMode="decimal" className={s.input} value={commaDisplay(baseGetter)} onChange={(e) => baseSetter(stripComma(e.target.value, true))} />
                      </div>
                      <div>
                        <label className="srOnly" htmlFor={`severance-m${i + 1}-allow`}>{mLabel} 급여 — 고정수당 (식대·교통 등, 만원)</label>
                        <input id={`severance-m${i + 1}-allow`} type="text" inputMode="decimal" className={s.input} value={commaDisplay(allowGetter)} onChange={(e) => allowSetter(stripComma(e.target.value, true))} />
                      </div>
                    </Fragment>
                  )
                })}
              </div>
              <p className={s.helpLine}>
                <span className={s.nw}>평균임금 산정기간 <strong className={s.cellAccent}>{period.days}일</strong></span>{' '}
                <span className={s.nw}>({fmtDate(period.start)} ~ {fmtDate(period.end)})</span>
              </p>
            </div>

            <div className={s.sec}>
              <span className={s.cardLabel}>상여금 · 연차수당 (만원)</span>
              <div className={`${s.row2} ${s.pair}`}>
                <div className={s.field}>
                  <label className={s.fieldLabel} htmlFor="severance-f5">최근 1년 상여금 총액<span className="srOnly"> (만원)</span></label>
                  <input id="severance-f5" type="text" inputMode="decimal" className={s.input} value={commaDisplay(yearlyBonus)} onChange={(e) => setYearlyBonus(stripComma(e.target.value, true))} />
                </div>
                <div className={s.field}>
                  <label className={s.fieldLabel} htmlFor="severance-f6">미사용 연차수당<span className="srOnly"> (만원)</span></label>
                  <input id="severance-f6" type="text" inputMode="decimal" className={s.input} value={commaDisplay(unusedLeave)} onChange={(e) => setUnusedLeave(stripComma(e.target.value, true))} />
                </div>
              </div>
              <p className={s.helpLine}>상여금·연차수당은 × {BONUS_SHARE_TEXT} 만큼 평균임금에 반영</p>
            </div>
          </>
        )}

        {/* 탭 2 입력 */}
        {datesValid && tab === 'compare' && (
          <div className={s.sec}>
            <div className={s.field}>
              <label className={`${s.fieldLabel} ${s.labelSub}`} htmlFor="severance-f7">월 통상임금 (만원)<small>기본급 + 고정수당 + 정기상여금÷12</small></label>
              <input id="severance-f7" type="text" inputMode="decimal" className={s.input} value={commaDisplay(monthlyOrdinary)} onChange={(e) => setMonthlyOrdinary(stripComma(e.target.value, true))} />
            </div>
          </div>
        )}

        {/* 탭 3 입력 */}
        {datesValid && tab === 'sim' && (
          <div className={s.sec}>
            <span className={s.cardLabel}>퇴사일 −30~+90일 슬라이더</span>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="severance-sim">현재 퇴사일 ({fmtDate(endDate)}) 기준 −30~+90일</label>
              <input
                id="severance-sim"
                type="range"
                min={-30}
                max={90}
                step={1}
                value={simOffset}
                onChange={(e) => setSimOffset(parseInt(e.target.value))}
                className={s.slider}
                aria-label="퇴사일 조정 (일)"
                aria-valuetext={`${simOffset > 0 ? `+${simOffset}` : simOffset}일 (${fmtDate(addDays(endDate, simOffset))})`}
              />
              <div className={s.helpText}>
                슬라이더 위치: <strong className={s.cellAccent}>{simOffset > 0 ? `+${simOffset}` : simOffset}일</strong>
                {' '}(퇴사일 → {fmtDate(addDays(endDate, simOffset))})
              </div>
            </div>
          </div>
        )}

        {/* 탭 4 입력 */}
        {datesValid && tab === 'total' && (
          <>
            <div className={s.sec}>
              <span className={s.cardLabel}>퇴직 제도 모드</span>
              <div className={`${s.pillRow} ${s.pillGrid}`} role="group" aria-label="퇴직 제도 모드 선택">
                {PENSIONS.map((p) => (
                  <button
                    key={p.id}
                    className={`${s.pill} ${pensionMode === p.id ? s.pillActive : ''}`}
                    onClick={() => setPensionMode(p.id)}
                    type="button"
                    title={p.desc}
                    aria-pressed={pensionMode === p.id}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <p className={s.helpLine}>
                {PENSIONS.find((p) => p.id === pensionMode)!.desc}
              </p>
            </div>

            <div className={s.sec}>
              <span className={s.cardLabel}>마지막 월급·수당·공제 (만원)</span>
              <div className={`${s.row2} ${s.pair}`}>
                <div className={s.field}>
                  <label className={s.fieldLabel} htmlFor="severance-salary">마지막 월급 (실수령)<span className="srOnly"> (만원)</span></label>
                  <input id="severance-salary" type="text" inputMode="decimal" className={s.input} value={commaDisplay(lastSalary)} onChange={(e) => setLastSalary(stripComma(e.target.value, true))} />
                </div>
                <div className={s.field}>
                  <label className={s.fieldLabel} htmlFor="severance-f9">미사용 연차수당<span className="srOnly"> (만원)</span></label>
                  <input id="severance-f9" type="text" inputMode="decimal" className={s.input} value={commaDisplay(extraLeave)} onChange={(e) => setExtraLeave(stripComma(e.target.value, true))} />
                </div>
              </div>
              <div className={`${s.row2} ${s.pair} ${s.pairNext}`}>
                <div className={s.field}>
                  <label className={`${s.fieldLabel} ${s.labelSub}`} htmlFor="severance-f10">4대보험 정산<span className="srOnly"> (만원)</span><small>환급은 음수</small></label>
                  <input id="severance-f10" type="number" inputMode="decimal" className={s.input} value={insuranceAdj} onChange={(e) => setInsuranceAdj(e.target.value)} min={-200} max={500} step={1} />
                </div>
                <div className={s.field}>
                  <label className={s.fieldLabel} htmlFor="severance-f11">기타 공제<span className="srOnly"> (만원)</span></label>
                  <input id="severance-f11" type="text" inputMode="decimal" className={s.input} value={commaDisplay(otherDeduct)} onChange={(e) => setOtherDeduct(stripComma(e.target.value, true))} />
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 적격성 경고 — 날짜가 유효할 때만 판정 (NaN 비교는 자격 충족으로 오판됨) */}
      {datesValid && !eligibility.eligible && (
        <div className={s.warnCardStrong}>
          <strong>법정 퇴직금 발생 X</strong>
          <p>
            {eligibility.reasons.map((r, i) => <span key={i}>{r}<br /></span>)}
            계속근로기간 {RETIREMENT_PAY.minServiceYears}년 이상 + 주 {RETIREMENT_PAY.minWeeklyHours}시간 이상이어야 법정 퇴직금 발생 (근로자퇴직급여 보장법 §4).
          </p>
        </div>
      )}
      {datesValid && eligibility.warnings.length > 0 && (
        <div className={s.warnCard}>
          <strong>주의</strong>
          <p>{eligibility.warnings.join(' · ')}</p>
        </div>
      )}

      {/* 날짜 미입력·오류 — 결과 대신 빈 상태 안내 */}
      {!datesValid && (
        <div className={s.empty}>입사일과 퇴사일을 입력하세요 (퇴사일은 입사일 이후)</div>
      )}

      {/* ════════ 탭 1: 퇴직금 계산 ════════ */}
      {datesValid && tab === 'calc' && (
        <>
          {/* 메인 결과 */}
          <ResultBand>
            <div className={`${s.hero} ui-receipt`} role="status" aria-label="예상 퇴직금">
              <p className={s.heroLabel}>예상 퇴직금</p>
              <p className={s.heroValue}>
                세전 <strong><RollingNumber value={fmtMan(displaySev)} /></strong>
              </p>
              {eligibility.eligible ? (
                <p className={s.heroSub}>
                  실수령 <strong style={{ color: 'var(--accent)' }}>{fmtMan(tax.netSeverance)}</strong>
                  {' · '}세금 <strong>{fmtMan(tax.totalTax)}</strong> ({tax.taxRatePct.toFixed(1)}%)
                </p>
              ) : (
                <p className={s.heroSub}>
                  법정 퇴직금 발생 요건 미충족 ({RETIREMENT_PAY.minServiceYears}년 이상 + 주 {RETIREMENT_PAY.minWeeklyHours}시간 이상)
                  <br />
                  <span style={{ color: 'var(--muted)' }}>참고 — 요건 충족 시라면 약 {fmtMan(severanceMan)}</span>
                </p>
              )}
            </div>
          </ResultBand>

          {/* SVG 막대 비교 */}
          <div className={s.card}>
            <span className={s.cardLabel}>세전 / 세금 / 실수령 비교</span>
            <SeveranceBarChart pre={displaySev} tax={tax.totalTax} net={tax.netSeverance} />
          </div>

          {/* 적용 임금 */}
          <div className={s.card}>
            <span className={s.cardLabel}>적용 임금 분석</span>
            <div className={s.tableScroll}>
              <table className={s.detailTable}>
                <tbody>
                  <tr><td>1일 평균임금</td><td className={s.cellMono}>{fmt(dailyAvgWage * 10000, 0)}원</td></tr>
                  <tr><td>1일 통상임금</td><td className={s.cellMono}>{fmt(dailyOrdWage * 10000, 0)}원</td></tr>
                  <tr><td>적용</td><td className={`${s.cellMono} ${s.cellAccent}`}>{appliedReason} ({fmt(dailyAppliedWage * 10000, 0)}원)</td></tr>
                  <tr><td>{AVG_WAGE_MONTHS}개월 임금 총액</td><td className={s.cellMono}>{fmtMan(totals.total)}</td></tr>
                  <tr><td>┗ 기본급+수당</td><td className={s.cellMono}>{fmtMan(totals.baseTotal + totals.allowanceTotal)}</td></tr>
                  <tr><td>┗ 상여금 (×{BONUS_SHARE_TEXT})</td><td className={s.cellMono}>{fmtMan(totals.bonusPortion)}</td></tr>
                  <tr><td>┗ 연차수당 (×{BONUS_SHARE_TEXT})</td><td className={s.cellMono}>{fmtMan(totals.leavePortion)}</td></tr>
                  <tr><td>{AVG_WAGE_MONTHS}개월 총일수</td><td className={s.cellMono}>{period.days}일</td></tr>
                </tbody>
              </table>
            </div>
            <div className={s.tipBox}>
              평균임금({fmt(dailyAvgWage * 10000, 0)}원) {dailyAvgWage >= dailyOrdWage ? '≥' : '<'} 통상임금({fmt(dailyOrdWage * 10000, 0)}원)
              → <strong>{appliedReason}</strong> (근로기준법 §2)
            </div>
            {/* 입력 칸 사이에 있던 산정 방법 설명 — 결과 뒤로 */}
            <p className={s.helpText}>
              퇴직금 계산은 퇴사 전 {AVG_WAGE_MONTHS}개월의 임금 총액을 총일수로 나눈 1일 평균임금이 기준입니다.
              월마다 89~92일로 다르니 자동 계산이 안전.
              퇴사 직전 {AVG_WAGE_MONTHS}개월의 월 급여를 각각 입력하세요 (월급제는 월 급여 그대로).
              평균임금 = ({AVG_WAGE_MONTHS}개월 급여 합 + 상여·연차 환산) ÷ 산정기간 {period.days}일.
              산정기간이 달력상 {AVG_WAGE_MONTHS + 1}개월에 걸쳐도 {AVG_WAGE_MONTHS}개월치 급여로 계산합니다.
            </p>
          </div>

          {/* 퇴직소득세 상세 */}
          <div className={s.card}>
            <span className={s.cardLabel}>퇴직소득세 계산 상세 (2023 개정)</span>
            <div className={s.tableScroll}>
              <table className={s.detailTable}>
                <tbody>
                  <tr><td>세법상 근속연수</td><td className={s.cellMono}>{tax.yearsTax}년 (1년 미만 절상)</td></tr>
                  <tr><td>근속연수공제</td><td className={s.cellMono}>{fmtMan(tax.yearsDeduction)}</td></tr>
                  <tr><td>환산급여</td><td className={s.cellMono}>{fmtMan(tax.envWage)}</td></tr>
                  <tr><td>환산급여공제</td><td className={s.cellMono}>{fmtMan(tax.envDeduction)}</td></tr>
                  <tr><td>과세표준</td><td className={s.cellMono}>{fmtMan(tax.taxBase)}</td></tr>
                  <tr><td>산출세액</td><td className={s.cellMono}>{fmtMan(tax.rawTax)}</td></tr>
                  <tr><td>퇴직소득세</td><td className={s.cellMono}>{fmtMan(tax.incomeTax)}</td></tr>
                  <tr><td>지방소득세 ({LOCAL_TAX_PCT}%)</td><td className={s.cellMono}>{fmtMan(tax.localTax)}</td></tr>
                  <tr><td>총 세금</td><td className={`${s.cellMono} ${s.cellAccent}`}>{fmtMan(tax.totalTax)}</td></tr>
                  <tr><td>실수령액</td><td className={`${s.cellMono} ${s.cellAccent}`}>{fmtMan(tax.netSeverance)}</td></tr>
                </tbody>
              </table>
            </div>
            <p className={s.helpText}>
              ※ 환산급여 = (퇴직금 − 근속연수공제) × {RETIREMENT_ANNUALIZE_MONTHS} / 근속연수<br />
              ※ 퇴직소득세 = 산출세액 × 근속연수 / {RETIREMENT_ANNUALIZE_MONTHS}<br />
              ※ 본 계산은 일반 사례 기준이며, 외국인·중간정산 이력 등은 별도 적용
            </p>
          </div>
        </>
      )}

      {/* ════════ 탭 2: 평균 vs 통상 비교 ════════ */}
      {datesValid && tab === 'compare' && (
        <>
          <div className={`${s.hero} ui-receipt`}>
            <p className={s.heroLabel}>적용 결과</p>
            <p className={s.heroValue}>
              {/* 문장 결과 — 결과 숫자 서체(DM Mono)가 아닌 본문 서체, 줄은 괄호 앞에서만 */}
              <strong className={s.heroText} style={{ color: 'var(--accent)' }}>
                {appliedReason.split(' (').map((part, i) => (
                  <Fragment key={i}>{i > 0 && ' '}<span className={s.nw}>{i > 0 ? `(${part}` : part}</span></Fragment>
                ))}
              </strong>
            </p>
            <p className={s.heroSub}>
              {dailyAvgWage >= dailyOrdWage
                ? '평균임금이 통상임금 이상이라 평균임금이 적용됩니다.'
                : <>계산된 평균임금이 통상임금보다 낮아, 통상임금을 평균임금으로 봅니다 <span className={s.nw}>(근로기준법 §2).</span></>}
            </p>
          </div>

          <div className={s.compareGrid}>
            {/* 평균임금 카드 */}
            <div className={`${s.compareCard} ${dailyAvgWage >= dailyOrdWage ? s.compareWin : ''}`}>
              <p className={s.compareTitle}>평균임금</p>
              <p className={s.compareValue}>{fmt(dailyAvgWage * 10000, 0)} 원/일</p>
              <p className={s.compareDesc}>
                {AVG_WAGE_MONTHS}개월 임금 총액({fmtMan(totals.total)}) ÷ 총일수({period.days}일)
              </p>
              <ul className={s.compareList}>
                <li>기본급 + 고정수당</li>
                <li>+ 상여금 ×{BONUS_SHARE_TEXT}</li>
                <li>+ 연차수당 ×{BONUS_SHARE_TEXT}</li>
              </ul>
            </div>

            {/* 통상임금 카드 */}
            <div className={`${s.compareCard} ${dailyOrdWage > dailyAvgWage ? s.compareWin : ''}`}>
              <p className={s.compareTitle}>통상임금</p>
              <p className={s.compareValue}>{fmt(dailyOrdWage * 10000, 0)} 원/일</p>
              <p className={s.compareDesc}>
                월 통상임금({monthlyOrdinary}만원) ÷ {MONTHLY_WORK_HOURS}시간 × {dailyHrs}시간
              </p>
              <ul className={s.compareList}>
                <li>기본급 + 고정수당</li>
                <li>+ 정기상여금 ÷12 (재직조건 무관)</li>
                <li>성과급·연장수당·연차수당 X</li>
              </ul>
            </div>
          </div>

          <div className={s.warnCard}>
            <strong>평균임금 vs 통상임금</strong>
            <p>
              근로기준법 §2 ②: <strong>평균임금이 통상임금보다 적으면 통상임금을 평균임금으로 함.</strong><br />
              → 근로자에게 유리한 큰 금액 적용 원칙.<br />
              <br />
              일반적으로 성과급·연장근로수당 같은 변동급이 많은 직장은 평균임금이 더 크지만,
              고정급(정기상여금 포함) 위주라면 통상임금이 더 클 수 있어요.<br />
              <br />
              통상임금 = 소정근로 대가로 정기적·일률적으로 지급하기로 정한 임금 — 기본급·고정수당(직책수당·식대 등)에 정기상여금 연액÷12를 더합니다. 재직조건이 붙어도 포함(대법원 2024.12.19. 2020다247190 전원합의체), 성과급·연장수당은 제외
            </p>
          </div>
        </>
      )}

      {/* ════════ 탭 3: 퇴사일 시뮬레이터 ════════ */}
      {datesValid && tab === 'sim' && (
        <>
          <SimChart points={simData} highlight={simOffset} />

          {/* 마일스톤 */}
          {milestones.length > 0 && (
            <div className={s.card}>
              <span className={s.cardLabel}>근속 마일스톤</span>
              <div className={s.milestoneGrid}>
                {milestones.map((m) => (
                  <div key={m.years} className={s.milestoneCard}>
                    <p className={s.milestoneYear}>{m.years}년</p>
                    <p className={s.milestoneDate}>{fmtDate(m.target)}</p>
                    <p className={s.milestoneOffset} style={{ color: m.offset > 0 ? 'var(--orange-600)' : 'var(--accent)' }}>
                      {m.offset > 0 ? `${m.offset}일 더 근무 필요` : m.offset === 0 ? '✓ 도달' : `이미 ${-m.offset}일 초과`}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 비교표 */}
          <div className={s.card}>
            <span className={s.cardLabel}>퇴사일별 비교 (±5/15/30일)</span>
            <div className={`tableScroll ${s.tableScroll}`}>
              <table className={`${s.detailTable} ${s.wideTable}`}>
                <thead>
                  <tr>
                    <th scope="col">퇴사일</th>
                    <th scope="col">재직일수</th>
                    <th scope="col">예상 퇴직금</th>
                    <th scope="col">차이</th>
                  </tr>
                </thead>
                <tbody>
                  {[-30, -15, -5, 0, 5, 15, 30, 60, 90].map((off) => {
                    const target = simData.find((p) => p.offset === off)
                    const base = simData.find((p) => p.offset === 0)
                    if (!target || !base) return null
                    const diff = target.severance - base.severance
                    return (
                      <tr key={off} className={off === 0 ? s.rowActive : ''}>
                        <td>{fmtDate(addDays(endDate, off))}</td>
                        <td className={s.cellMono}>{target.days}일</td>
                        <td className={`${s.cellMono} ${off === 0 ? s.cellAccent : ''}`}>{target.severance > 0 ? fmtMan(target.severance) : '—'}</td>
                        <td className={s.cellMono} style={{ color: diff > 0 ? 'var(--accent)' : diff < 0 ? 'var(--pink-600)' : 'var(--muted)' }}>
                          {off === 0 ? '기준' : (diff > 0 ? '+' : '') + fmtMan(diff)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className={s.warnCard}>
            <strong>퇴사일 결정 팁</strong>
            <p>
              • <strong>유일한 절벽은 {RETIREMENT_PAY.minServiceYears}년</strong>: {RETIREMENT_PAY.minServiceYears}년 미만이면 0원, {RETIREMENT_PAY.minServiceYears}년을 채우는 순간 약 1개월치 발생<br />
              • {RETIREMENT_PAY.minServiceYears}년 이후엔 <strong>하루하루 근속일수에 비례</strong>해 꾸준히 증가 (2·3·5년에 특별한 점프 없음 — 마일스톤은 참고용 시점)<br />
              • 단, <strong>호봉·연차 인상으로 평균임금이 바뀌면</strong> 퇴직금도 함께 변동<br />
              • 회사 내부 규정·연차사용·인수인계 등도 함께 고려
            </p>
          </div>
        </>
      )}

      {/* ════════ 탭 4: 퇴사월 총 입금액 ════════ */}
      {datesValid && tab === 'total' && (
        <>
          {pensionMode === 'dc' && (
            <div className={s.warnCardStrong}>
              <strong>DC형은 별도 계산 필요</strong>
              <p>
                DC형 퇴직연금은 <strong>회사가 매년 임금총액의 {DC_SHARE_TEXT} 이상을 적립</strong>하고
                근로자 운용에 따라 결과가 달라집니다.<br />
                법정 퇴직금 계산과 다를 수 있으니 <strong>회사·금융사 IRP 계좌</strong>에서 정확히 확인하세요.<br />
                본 도구의 표시값은 일반 퇴직금 기준이며 DC형 추정과 다릅니다.
              </p>
            </div>
          )}

          <ResultBand>
            <div className={`${s.hero} ui-receipt`} role="status" aria-label="퇴사월 총 입금 예상액">
              <p className={s.heroLabel}>퇴사월 총 입금 예상액</p>
              <p className={s.heroValue}>
                <strong><RollingNumber value={fmtMan(totalDeposit)} /></strong>
              </p>
              <p className={s.heroSub}>
                <span className={s.nw}>퇴직금 + 마지막 월급</span>{' '}
                <span className={s.nw}>+ 연차수당</span>{' '}
                <span className={s.nw}>- 4대보험 - 기타 공제</span>
              </p>
            </div>
          </ResultBand>

          {/* 도넛 차트 + 항목 표 */}
          <div className={s.card}>
            <span className={s.cardLabel}>입금·공제 구성</span>
            <DonutChart
              data={[
                { id: 'sev',    label: '퇴직금 실수령', value: tax.netSeverance, color: 'var(--teal-600)' },
                { id: 'sal',    label: '마지막 월급',   value: lastSalaryN, color: 'var(--cyan-600)' },
                { id: 'leave',  label: '연차수당',     value: extraLeaveN, color: 'var(--amber-600)' },
              ].filter((d) => d.value > 0)}
              total={tax.netSeverance + lastSalaryN + extraLeaveN}
            />
            <div className={s.tableScroll} style={{ marginTop: 12 }}>
              <table className={s.detailTable}>
                <tbody>
                  <tr><td>퇴직금 (세전)</td><td className={s.cellMono}>{fmtMan(displaySev)}</td></tr>
                  <tr><td>퇴직소득세 + 지방소득세</td><td className={s.cellMono} style={{ color: 'var(--pink-600)' }}>−{fmtMan(tax.totalTax)}</td></tr>
                  <tr><td>퇴직금 실수령</td><td className={`${s.cellMono} ${s.cellAccent}`}>{fmtMan(tax.netSeverance)}</td></tr>
                  <tr><td>마지막 월급</td><td className={s.cellMono}>{fmtMan(lastSalaryN)}</td></tr>
                  <tr><td>미사용 연차수당</td><td className={s.cellMono}>{fmtMan(extraLeaveN)}</td></tr>
                  {insN !== 0 && <tr><td>4대보험 정산</td><td className={s.cellMono} style={{ color: insN > 0 ? 'var(--pink-600)' : 'var(--accent)' }}>{insN > 0 ? '−' : '+'}{fmtMan(Math.abs(insN))}</td></tr>}
                  {othN > 0 && <tr><td>기타 공제</td><td className={s.cellMono} style={{ color: 'var(--pink-600)' }}>−{fmtMan(othN)}</td></tr>}
                  <tr className={s.cellTotal}>
                    <td><strong>총 입금 예상</strong></td>
                    <td className={`${s.cellMono} ${s.cellAccent}`}><strong>{fmtMan(totalDeposit)}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className={s.warnCard}>
            <strong>퇴사 전 체크리스트</strong>
            <p>
              ✓ <strong>미사용 연차</strong>를 모두 사용·정산 받기<br />
              ✓ 마지막 월급 정확 계산 (일할 계산 X / O 회사 규정 확인)<br />
              ✓ 퇴직금 {RETIREMENT_PAY.payWithinDays}일 내 지급 의무 (지연 시 지연이자 발생)<br />
              ✓ 4대보험 상실 신고 → 다음 직장 또는 지역가입 전환<br />
              ✓ 퇴직소득세 원천징수 영수증 보관 (연말정산 시)<br />
              ✓ 300만원 초과 퇴직급여는 IRP 계좌 의무 이전({RETIREMENT_PAY.irpExemptAge}세 미만) — 사전 개설
            </p>
          </div>
        </>
      )}

      {/* 저장 안내 + 초기화 — 입력 전에 읽을 필요가 없어 결과 뒤로 */}
      <div className={s.card}>
        <p className={s.helpText} style={{ margin: 0 }}>
          입력한 입사·퇴사일·급여·상여·연차 정보는 <strong>이 브라우저(localStorage)에만 저장</strong>되며 서버로 전송되지 않습니다. 브라우저 데이터 삭제 시 사라지며, 공용 PC라면 사용 후 초기화하세요.
        </p>
        <button
          type="button"
          onClick={resetAll}
          style={{
            marginTop: 10, padding: '8px 16px', fontSize: 15, fontWeight: 600,
            background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius-s)', cursor: 'pointer',
          }}
        >
          입력값 초기화
        </button>
      </div>

      {/* 크로스링크 */}
      <Link href="/tools/finance/savings" className={s.crossLink}>
        월 저축 계산기 → 퇴직금으로 자산 형성·재무 진단
      </Link>
    </div>
  )
}

/* ─────────────────────────────────────────────
   세전·세금·실수령 막대 차트
   ───────────────────────────────────────────── */
function SeveranceBarChart({ pre, tax, net }: { pre: number; tax: number; net: number }) {
  const maxVal = Math.max(pre, 1)
  const items = [
    { label: '세전 퇴직금', value: pre, color: 'var(--cyan-600)' },
    { label: '세금 (퇴직+지방)', value: tax, color: 'var(--pink-600)' },
    { label: '실수령액', value: net, color: 'var(--teal-600)' },
  ]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {items.map((it) => {
        const w = (it.value / maxVal) * 100
        const barW = Math.max(w, 4)
        /* 짧은 막대(세금 등)는 금액을 막대 오른쪽 바깥에 — 막대 안에 두면 앞부분이 잘려 '원'만 보였다 */
        const inside = barW >= 35
        const valueStyle = { fontSize: 14, fontWeight: 800, color: 'var(--text)', fontFamily: 'var(--font-sans)' } as const
        return (
          <div key={it.label} style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: 10, alignItems: 'center' }}>
            <span style={{ fontSize: 14, color: 'var(--text)', fontWeight: 600 }}>{it.label}</span>
            <div style={{ height: 28, background: 'var(--bg3)', borderRadius: 5, overflow: 'hidden', position: 'relative' }}>
              <div style={{
                height: '100%',
                width: `${barW}%`,
                background: it.color,
                borderRadius: 5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                padding: '0 8px',
              }}>
                {inside && <span style={{ ...valueStyle, color: 'var(--gray-0)' }}>{fmtMan(it.value)}</span>}
              </div>
              {!inside && (
                <span style={{ ...valueStyle, position: 'absolute', top: 0, bottom: 0, left: `calc(${barW}% + 6px)`, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>{fmtMan(it.value)}</span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ─────────────────────────────────────────────
   퇴사일 시뮬레이션 라인 차트
   ───────────────────────────────────────────── */
function SimChart({ points, highlight }: { points: { offset: number; days: number; severance: number }[]; highlight: number }) {
  const W = 700
  const H = 200
  const padL = 50
  const padR = 12
  const padT = 16
  const padB = 30

  const offsets = points.map((p) => p.offset)
  const minOff = Math.min(...offsets)
  const maxOff = Math.max(...offsets)
  const sevs = points.map((p) => p.severance).filter((v) => v > 0)
  const minSev = sevs.length > 0 ? Math.min(...sevs) : 0
  const maxSev = sevs.length > 0 ? Math.max(...sevs) : 1

  const xScale = (off: number) => padL + ((off - minOff) / (maxOff - minOff || 1)) * (W - padL - padR)
  const yScale = (v: number) => H - padB - ((v - minSev) / (maxSev - minSev || 1)) * (H - padT - padB)

  const pathD = points.filter((p) => p.severance > 0).map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.offset)} ${yScale(p.severance)}`).join(' ')

  const highlightP = points.find((p) => p.offset === highlight)

  return (
    <div className="card" style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-card)', padding: '20px 22px' }}>
      <span style={{ display: 'block', fontSize: 13, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>
        퇴사일 변화 → 퇴직금 변화
      </span>
      <div style={{ overflowX: 'auto' }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ minWidth: 600, width: '100%' }}>
          {/* 축 */}
          <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="var(--border)" strokeWidth="1" />
          <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="var(--border)" strokeWidth="1" />

          {/* X축 라벨 */}
          {[-30, -15, 0, 15, 30, 60, 90].map((off) => {
            if (off < minOff || off > maxOff) return null
            return (
              <g key={off}>
                <line x1={xScale(off)} y1={H - padB - 2} x2={xScale(off)} y2={H - padB + 4} stroke="var(--muted)" strokeWidth="0.8" />
                <text x={xScale(off)} y={H - 10} fill="var(--muted)" fontSize="10" textAnchor="middle">
                  {off > 0 ? `+${off}` : off}일
                </text>
              </g>
            )
          })}

          {/* 0 라인 */}
          {minOff <= 0 && maxOff >= 0 && (
            <line x1={xScale(0)} y1={padT} x2={xScale(0)} y2={H - padB} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3,2" />
          )}

          {/* 라인 */}
          <path d={pathD} fill="none" stroke="var(--accent)" strokeWidth="2" />

          {/* 강조 점 */}
          {highlightP && highlightP.severance > 0 && (
            <g>
              <circle cx={xScale(highlightP.offset)} cy={yScale(highlightP.severance)} r={6} fill="var(--pink-600)" stroke="#000" strokeWidth="1" />
              <text x={xScale(highlightP.offset)} y={yScale(highlightP.severance) - 12} fill="var(--pink-600)" fontSize="11" textAnchor="middle" fontWeight="700">
                {fmtMan(highlightP.severance)}
              </text>
            </g>
          )}

          {/* Y축 값 (3개) */}
          {sevs.length > 0 && [minSev, (minSev + maxSev) / 2, maxSev].map((v, i) => (
            <text key={i} x={padL - 6} y={yScale(v) + 3} fill="var(--muted)" fontSize="9" textAnchor="end">{fmtMan(v)}</text>
          ))}
        </svg>
      </div>
    </div>
  )
}

/* ─────────────────────────────────────────────
   도넛 차트
   ───────────────────────────────────────────── */
interface DonutDatum { id: string; label: string; value: number; color: string }
function DonutChart({ data, total }: { data: DonutDatum[]; total: number }) {
  if (data.length === 0 || total <= 0) return <p style={{ fontSize: 14, color: 'var(--muted)' }}>입력값 없음</p>

  const cx = 100, cy = 100, rOuter = 80, rInner = 50

  function describeArc(startAngle: number, endAngle: number) {
    const x1 = cx + rOuter * Math.cos(startAngle)
    const y1 = cy + rOuter * Math.sin(startAngle)
    const x2 = cx + rOuter * Math.cos(endAngle)
    const y2 = cy + rOuter * Math.sin(endAngle)
    const x3 = cx + rInner * Math.cos(endAngle)
    const y3 = cy + rInner * Math.sin(endAngle)
    const x4 = cx + rInner * Math.cos(startAngle)
    const y4 = cy + rInner * Math.sin(startAngle)
    const large = endAngle - startAngle > Math.PI ? 1 : 0
    return `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${large} 0 ${x4} ${y4} Z`
  }

  const slices = data.reduce<{ d: DonutDatum; cum: number }[]>((acc, d) => {
    const last = acc.length > 0 ? acc[acc.length - 1] : null
    const cum = last ? last.cum + last.d.value : 0
    acc.push({ d, cum })
    return acc
  }, [])

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, alignItems: 'center', justifyItems: 'center' }}>
      <svg viewBox="0 0 200 200" width="100%" style={{ maxWidth: 220 }} role="img" aria-label="퇴직 시 입금·공제 구성 도넛 차트">
        {slices.map(({ d, cum }) => {
          const startAngle = (cum / total) * Math.PI * 2 - Math.PI / 2
          const endAngle = ((cum + d.value) / total) * Math.PI * 2 - Math.PI / 2
          return <path key={d.id} d={describeArc(startAngle, endAngle)} fill={d.color} opacity={0.85} />
        })}
        <circle cx={cx} cy={cy} r={rInner - 2} fill="var(--bg2)" />
        <text x={cx} y={cy - 4} fill="var(--muted)" fontSize="10" textAnchor="middle">총 입금</text>
        <text x={cx} y={cy + 14} fill="var(--accent)" fontSize="13" textAnchor="middle" fontWeight="800">
          {fmtMan(total)}
        </text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', maxWidth: 280 }}>
        {data.map((d) => (
          <div key={d.id} style={{ display: 'grid', gridTemplateColumns: '14px 1fr auto', alignItems: 'center', gap: 8, fontSize: 14 }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: d.color }} />
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{d.label}</span>
            <span style={{ fontFamily: 'var(--font-sans)', color: 'var(--muted)', fontWeight: 700 }}>{fmtMan(d.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* todayIso 사용 안 하지만 선언상 keep */
void todayIso
