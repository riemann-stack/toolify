'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './bmr.module.css'
import {
  Gender, FormulaId,
  FORMULAS, ACTIVITY_FACTORS, JOB_ACTIVITY_LEVELS, EXERCISE_INTENSITIES,
  GOAL_PRESETS, FOOD_REFERENCES,
  calcBMR, calcAllFormulas, calcDetailedTDEE, calcAllGoals,
  calcMacros, checkSafety,
  loadBmrHistory, saveBmrHistory, newBmrId, BmrRecord,
} from './bmrUtils'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'

type Tab = 'bmr' | 'budget'
type ActivityMode = 'simple' | 'detailed'

const TABS: { id: Tab; name: string }[] = [
  { id: 'bmr',      name: 'BMR·TDEE' },
  { id: 'budget',   name: '칼로리 예산' },
]

const TAB_ACTIVE: Record<Tab, string> = {
  bmr:      styles.tabActive,
  budget:   styles.tabActiveBudget,
}

const fmt = (n: number) => Math.round(n).toLocaleString('ko-KR')

export default function BmrClient() {
  const [tab, setTab] = useState<Tab>('bmr')

  /* ── 공통 입력 ── */
  const [gender, setGender] = useState<Gender>('male')
  const [height, setHeight] = useState('170')
  const [weight, setWeight] = useState('65')
  const [age, setAge]       = useState('30')
  const [bodyFat, setBodyFat] = useState('')
  const [leanMass, setLeanMass] = useState('')

  const [formula, setFormula] = useState<FormulaId>('mifflin')
  const [actIdx, setActIdx]   = useState(2)
  const [actMode, setActMode] = useState<ActivityMode>('simple')
  const [optsOpen, setOptsOpen] = useState(false)

  const heightN = parseFloat(height)
  const weightN = parseFloat(weight)
  const ageN    = parseInt(age, 10)
  const bodyFatN = parseFloat(bodyFat) || undefined
  const leanMassN = parseFloat(leanMass) || undefined

  const inputValid = (
    Number.isFinite(heightN) && heightN >= 100 && heightN <= 250
    && Number.isFinite(weightN) && weightN >= 20 && weightN <= 300
    && Number.isFinite(ageN) && ageN >= 10 && ageN <= 100
  )

  const formulaInput = useMemo(() => ({
    gender, height: heightN, weight: weightN, age: ageN,
    bodyFat: bodyFatN, leanMass: leanMassN,
  }), [gender, heightN, weightN, ageN, bodyFatN, leanMassN])

  const allFormulas = useMemo(() => {
    if (!inputValid) return []
    return calcAllFormulas(formulaInput)
  }, [inputValid, formulaInput])

  // 선택한 공식에 필요한 체지방률·LBM이 없거나 범위 밖이면 Mifflin으로 계산(선택은 유지)
  const formulaFallback = allFormulas.some(r => r.id === formula && !r.available)
  const effectiveFormula: FormulaId = formulaFallback ? 'mifflin' : formula
  const effectiveFormulaName = FORMULAS.find(f => f.id === effectiveFormula)?.name

  const bmr = useMemo(() => {
    if (!inputValid) return null
    return calcBMR(formulaInput, effectiveFormula)
  }, [inputValid, formulaInput, effectiveFormula])

  /* ─── 활동 정밀화 입력 ─── */
  const [jobLevel, setJobLevel] = useState('sedentary')
  const [weeklyExercises, setWeeklyExercises] = useState(3)
  const [exerciseDuration, setExerciseDuration] = useState(60)
  const [exerciseIntensity, setExerciseIntensity] = useState('high')
  const [dailySteps, setDailySteps] = useState(5800)

  const detailed = useMemo(() => {
    if (bmr === null) return null
    return calcDetailedTDEE(bmr, {
      jobLevel, weeklyExercises, exerciseDuration, exerciseIntensity, weight: weightN, dailySteps,
    })
  }, [bmr, jobLevel, weeklyExercises, exerciseDuration, exerciseIntensity, weightN, dailySteps])

  /* tdeeSimple: 현재 선택 모드 기준 통합 TDEE */
  const tdeeSimple = useMemo(() => {
    if (bmr === null) return null
    if (actMode === 'detailed' && detailed) return detailed.avgTDEE
    return Math.round(bmr * ACTIVITY_FACTORS[actIdx].factor)
  }, [bmr, actIdx, actMode, detailed])

  const allGoals = useMemo(() => {
    if (tdeeSimple === null) return []
    return calcAllGoals(tdeeSimple)
  }, [tdeeSimple])

  /* ─── 안전 검증 ─── */
  const dietGoal = allGoals.find(g => g.id === 'lose-fast')
  const safety = useMemo(() => {
    if (bmr === null || !dietGoal) return null
    return checkSafety(dietGoal.daily, gender, bmr, ageN)
  }, [bmr, dietGoal, gender, ageN])

  /* ─── 칼로리 예산 ─── */
  const [budgetGoalId, setBudgetGoalId] = useState('maintain')
  const budgetGoal = allGoals.find(g => g.id === budgetGoalId)

  const [macroRatio, setMacroRatio] = useState({ c: 50, p: 25, f: 25 })
  const macros = useMemo(() => {
    if (!budgetGoal) return null
    return calcMacros(budgetGoal.daily, macroRatio)
  }, [budgetGoal, macroRatio])

  /* ─── 복사 / 저장 ─── */
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current) }, [])
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1500)
    } catch { /* */ }
  }

  const [history, setHistory] = useState<BmrRecord[]>([])
  useEffect(() => { setHistory(loadBmrHistory()) }, [])

  const saveCurrent = () => {
    if (bmr === null || tdeeSimple === null) return
    const item: BmrRecord = {
      id: newBmrId(),
      date: new Date().toISOString(),
      height: heightN, weight: weightN, age: ageN,
      bmr, tdee: tdeeSimple, formula: effectiveFormula,
      ...(bodyFatN !== undefined ? { bodyFat: bodyFatN } : {}),
    }
    const next = [item, ...history].slice(0, 60)
    setHistory(next); saveBmrHistory(next)
  }
  const removeHistory = (id: string) => {
    const next = history.filter(h => h.id !== id)
    setHistory(next); saveBmrHistory(next)
  }
  const clearHistory = () => { setHistory([]); saveBmrHistory([]) }

  /* ─── 게이지 시각화 좌푯값 ─── */
  const tdeeBarSplit = bmr !== null && tdeeSimple !== null
    ? { bmrPct: (bmr / tdeeSimple) * 100, actPct: ((tdeeSimple - bmr) / tdeeSimple) * 100 }
    : null

  /* ─── 청소년 경고 ─── */
  const teenWarn = ageN < 18

  /* ──────────────── 렌더 ──────────────── */
  return (
    <div className={styles.wrap}>

      {/* 면책 */}
      <Disclaimer
        variant="medical"
        related={[
          { href: '/tools/health/bmi', label: 'BMI 계산기' },
          { href: '/tools/health/glycemic-load', label: '당부하지수(GL)' },
          { href: '/tools/health/weightloss', label: '체중감량 계산기' }
        ]}
        sources={[
          { label: '보건복지부 영양섭취기준', href: 'https://www.mohw.go.kr' },
          { label: '한국영양학회', href: 'https://www.kns.or.kr' },
        ]}
      >
        의학적 진단·치료 도구가 아닙니다.
      </Disclaimer>

      {/* 탭 */}
      <div className={styles.tabs} role="tablist" aria-label="계산 모드">
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`${styles.tabBtn} ${tab === t.id ? TAB_ACTIVE[t.id] : ''}`}
            onClick={() => setTab(t.id)}>
            {t.name}
          </button>
        ))}
      </div>

      {/* 입력 카드 한 장 — 신체 정보(1줄 4칸) + BMR 탭은 활동 수준, 예산 탭은 목표 */}
      <div className={`${styles.card} ${styles.inCard}`}>
        <div className={styles.statRow}>
          <div className={styles.statCell}>
            <span className={styles.statLabel} id="bmr-gender-label">성별</span>
            <div className={styles.toggleRow} role="group" aria-labelledby="bmr-gender-label">
              <button type="button" className={`${styles.toggleBtn} ${gender === 'male' ? styles.toggleActive : ''}`}
                onClick={() => setGender('male')} aria-label="남성" aria-pressed={gender === 'male'}>♂</button>
              <button type="button" className={`${styles.toggleBtn} ${gender === 'female' ? styles.toggleActive : ''}`}
                onClick={() => setGender('female')} aria-label="여성" aria-pressed={gender === 'female'}>♀</button>
            </div>
          </div>
          <div className={styles.statCell}>
            <label className={styles.statLabel} htmlFor="bmr-height">키</label>
            <div className={styles.inputRow}>
              <input id="bmr-height" className={styles.numInput} type="number" inputMode="decimal"
                placeholder="170" value={height} onChange={e => setHeight(e.target.value)} />
              <span className={styles.unit}>cm</span>
            </div>
          </div>
          <div className={styles.statCell}>
            <label className={styles.statLabel} htmlFor="bmr-weight">체중</label>
            <div className={styles.inputRow}>
              <input id="bmr-weight" className={styles.numInput} type="number" inputMode="decimal"
                placeholder="65" value={weight} onChange={e => setWeight(e.target.value)} />
              <span className={styles.unit}>kg</span>
            </div>
          </div>
          <div className={styles.statCell}>
            <label className={styles.statLabel} htmlFor="bmr-age">나이</label>
            <div className={styles.inputRow}>
              <input id="bmr-age" className={styles.numInput} type="number" inputMode="numeric"
                placeholder="30" value={age} onChange={e => setAge(e.target.value)} />
              <span className={styles.unit}>세</span>
            </div>
          </div>
        </div>

        {teenWarn && (
          <div className={`${styles.criticalBox} ${styles.teenBox}`}>
            <strong>18세 미만</strong> 청소년에게 본 도구는 부적합합니다 — 성장기 영양 필요량이 성인 공식과 다릅니다.
            소아청소년과 전문의 상담을 권장합니다.
          </div>
        )}

        {/* BMR 탭: 활동 수준 — 단순 5단계는 한 줄 버튼 + 고른 단계 한 줄 */}
        {tab === 'bmr' && (
          <div className={styles.sec}>
            <div className={styles.secHead}>
              <span className={styles.secLabel}>활동 수준</span>
              <span className={styles.secHint}>{actMode === 'simple' ? '빠른 추정 — BMR × 활동 계수' : '직업·걸음·운동 따로 계산'}</span>
            </div>
            <div className={styles.optionRow} role="group" aria-label="활동 수준 입력 방식">
              <button type="button" aria-pressed={actMode === 'simple'}
                className={`${styles.optionBtn} ${actMode === 'simple' ? styles.optionActive : ''}`}
                onClick={() => setActMode('simple')}>
                단순 (5단계)
              </button>
              <button type="button" aria-pressed={actMode === 'detailed'}
                className={`${styles.optionBtn} ${actMode === 'detailed' ? styles.optionActive : ''}`}
                onClick={() => setActMode('detailed')}>
                정밀 (직업·걸음·운동)
              </button>
            </div>
            {actMode === 'simple' ? (
              <>
                <div className={styles.activityGrid} role="group" aria-label="활동 수준 (단순 5단계)">
                  {ACTIVITY_FACTORS.map((a, i) => (
                    <button key={a.id} type="button" aria-pressed={actIdx === i}
                      className={`${styles.activityChip} ${actIdx === i ? styles.activityChipActive : ''}`}
                      onClick={() => setActIdx(i)}>
                      {a.name}
                    </button>
                  ))}
                </div>
                <p className={styles.selLine}>
                  <b>{ACTIVITY_FACTORS[actIdx].name} ×{ACTIVITY_FACTORS[actIdx].factor}</b> · {ACTIVITY_FACTORS[actIdx].desc}
                </p>
              </>
            ) : (
              <p className={styles.secNote}>
                직업 활동·일일 걸음·주간 운동을 분리하고 운동 칼로리에 체중(MET)까지 반영해 더 현실적으로 추정합니다.
              </p>
            )}
          </div>
        )}

        {tab === 'bmr' && actMode === 'detailed' && (
          <>
            <div className={styles.sec}>
              <span className={styles.secLabel}>직업 활동량</span>
              <div className={styles.optionRow4}>
                {JOB_ACTIVITY_LEVELS.map(j => (
                  <button key={j.id} type="button" aria-pressed={jobLevel === j.id}
                    className={`${styles.optionBtn} ${jobLevel === j.id ? styles.optionActive : ''}`}
                    onClick={() => setJobLevel(j.id)} title={j.desc}>
                    {j.name}
                    <br />
                    <small style={{ fontSize: 13, opacity: 0.7 }}>{j.desc}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.sec}>
              <div className={styles.secHead}>
                <span className={styles.secLabel}>운동 외 일일 걸음</span>
                <span className={styles.secValue}>{fmt(dailySteps)}보</span>
              </div>
              <input className={styles.slider} type="range"
                min="0" max="20000" step="100"
                aria-label="일일 걸음 수" aria-valuetext={`${fmt(dailySteps)}보`}
                value={dailySteps} onChange={e => setDailySteps(parseInt(e.target.value, 10))} />
              <p className={styles.secNote}>한국 성인 평균 약 5,800보</p>
            </div>

            <div className={styles.sec}>
              <div className={styles.secHead}>
                <span className={styles.secLabel}>주간 운동 횟수</span>
                <span className={styles.secValue}>{weeklyExercises}회</span>
              </div>
              <input className={styles.slider} type="range"
                min="0" max="7" step="1"
                aria-label="주간 운동 횟수" aria-valuetext={`주 ${weeklyExercises}회`}
                value={weeklyExercises} onChange={e => setWeeklyExercises(parseInt(e.target.value, 10))} />
              <div className={`${styles.secHead} ${styles.secHeadNext}`}>
                <span className={styles.secLabel}>1회 운동 시간</span>
                <span className={styles.secValue}>{exerciseDuration}분</span>
              </div>
              <input className={styles.slider} type="range"
                min="0" max="180" step="5"
                aria-label="1회 운동 시간" aria-valuetext={`${exerciseDuration}분`}
                value={exerciseDuration} onChange={e => setExerciseDuration(parseInt(e.target.value, 10))} />
            </div>

            <div className={styles.sec}>
              <span className={styles.secLabel}>운동 강도</span>
              <div className={styles.optionRow4}>
                {EXERCISE_INTENSITIES.map(e => (
                  <button key={e.id} type="button" aria-pressed={exerciseIntensity === e.id}
                    className={`${styles.optionBtn} ${exerciseIntensity === e.id ? styles.optionActive : ''}`}
                    onClick={() => setExerciseIntensity(e.id)}>
                    {e.name}
                    <br />
                    <small style={{ fontSize: 13, opacity: 0.7 }}>약 {fmt(e.met * (weightN || 70))}kcal/h</small>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* 예산 탭: 목표 */}
        {tab === 'budget' && !teenWarn && !!bmr && !!tdeeSimple && !!budgetGoal && (
          <div className={styles.sec}>
            <span className={styles.secLabel}>목표 선택</span>
            <div className={styles.optionRow4}>
              {allGoals.filter(g =>
                ['lose-normal', 'lose-slow', 'maintain', 'bulk-slow'].includes(g.id),
              ).map(g => (
                <button key={g.id} type="button" aria-pressed={budgetGoalId === g.id}
                  className={`${styles.optionBtn} ${budgetGoalId === g.id ? styles.optionActive : ''}`}
                  onClick={() => setBudgetGoalId(g.id)}>{g.name}</button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 고급 입력 — 공식·체성분(바꾸는 사람이 적어 접어 둠, 요약 줄에 지금 값) */}
      <details className={`ui-opts ${styles.opts}`} open={optsOpen}
        onToggle={e => setOptsOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>
          <span className="ui-optsL">고급 입력</span>
          <span className="ui-optsV">
            공식 <b>{FORMULAS.find(f => f.id === formula)?.name}</b> · 체지방률 <b>{bodyFat ? `${bodyFat}%` : '—'}</b> · LBM <b>{leanMass ? `${leanMass}kg` : '—'}</b>
          </span>
          <span className="ui-optsBtn" aria-hidden="true"><UiIcon name="chev-d" size={16} /></span>
        </summary>
        <div className="ui-optsBody">
          <p className={styles.optsNote}>체지방률은 Katch-McArdle, 제지방량(LBM)은 Cunningham 공식에 씁니다.</p>
          <div className={styles.pairRow}>
            <div>
              <label className={styles.subLabel} htmlFor="bmr-bodyfat">체지방률 (%)</label>
              <div className={styles.inputRow}>
                <input id="bmr-bodyfat" className={styles.numInput} type="number" inputMode="decimal"
                  placeholder="18" value={bodyFat} onChange={e => setBodyFat(e.target.value)} />
                <span className={styles.unit}>%</span>
              </div>
            </div>
            <div>
              <label className={styles.subLabel} htmlFor="bmr-lbm">제지방량 (LBM, kg)</label>
              <div className={styles.inputRow}>
                <input id="bmr-lbm" className={styles.numInput} type="number" inputMode="decimal"
                  placeholder="55" value={leanMass} onChange={e => setLeanMass(e.target.value)} />
                <span className={styles.unit}>kg</span>
              </div>
            </div>
          </div>
          <div className={styles.optsSec}>
            <span className={styles.secLabel}>공식 선택</span>
            <div className={styles.formulaGrid}>
              {FORMULAS.map(f => {
                const r = allFormulas.find(x => x.id === f.id)
                const disabled = r ? !r.available : false
                return (
                  <button key={f.id} type="button" aria-pressed={formula === f.id}
                    className={`${styles.optionBtn} ${formula === f.id ? styles.optionActive : ''}`}
                    onClick={() => setFormula(f.id)}
                    disabled={disabled}
                    style={disabled ? { opacity: 0.45, cursor: 'not-allowed' } : {}}
                    title={f.desc}>
                    {f.name}
                  </button>
                )
              })}
            </div>
            <p className={styles.secNote}>
              {FORMULAS.find(f => f.id === formula)?.desc} · 정확도: {FORMULAS.find(f => f.id === formula)?.accuracy}
            </p>
          </div>
        </div>
      </details>
      {formulaFallback && (
        <p className={styles.fallbackLine}>
          선택한 공식에 필요한 {formula === 'katch-mcardle' ? '체지방률(1~59%)' : '제지방량(LBM)'}이 없어 Mifflin-St Jeor로 계산하고 있습니다. 고급 입력에서 값을 넣어주세요.
        </p>
      )}

      {/* ────── 탭 1: BMR·TDEE ────── */}
      {tab === 'bmr' && (
        <>
          {bmr !== null && tdeeSimple !== null ? (
            <>
              <ResultBand>
                <div className={`${styles.hero} ui-receipt`} role="status">
                  <div className={styles.heroLabel}>BMR · 기초대사량</div>
                  <div className={styles.heroNum} style={{ color: 'var(--accent)' }}>
                    <RollingNumber value={fmt(bmr)} /><span className={styles.heroNumUnit}>kcal</span>
                  </div>
                  <div className={styles.heroSubLabel}>TDEE · 하루 총 소비</div>
                  <div className={styles.heroSub2}>
                    <RollingNumber value={fmt(tdeeSimple)} /><span className={styles.heroSubUnit}>kcal</span>
                  </div>
                  <div className={styles.heroDesc}>
                    {effectiveFormulaName} · {actMode === 'detailed' ? '정밀 (직업·걸음·운동)' : `${ACTIVITY_FACTORS[actIdx].name} (×${ACTIVITY_FACTORS[actIdx].factor})`}
                  </div>
                  <div className={styles.heroDisclaimer}>
                    BMR은 자동차 공회전, TDEE는 실제 주행 — 식단 설계는 TDEE 기준
                  </div>
                </div>
              </ResultBand>

              {/* 정밀 분석 — 결과의 내역이라 결과 뒤에 */}
              {actMode === 'detailed' && detailed && (
                <div className={styles.card}>
                  <label className={styles.cardLabel}>정밀 분석 — 주간 평균 / 휴식·운동일</label>
                  <div className={styles.detailTable}>
                    <div className={styles.detailRow}><span>BMR</span><span>{fmt(detailed.bmr)} kcal</span></div>
                    <div className={styles.detailRow}>
                      <span>직업 활동·소화(TEF) (×{JOB_ACTIVITY_LEVELS.find(j => j.id === jobLevel)?.factor}×1.1)</span>
                      <span>+{fmt(detailed.baseDailyTDEE - detailed.bmr)} kcal</span>
                    </div>
                    <div className={styles.detailRow}><span>운동 외 걸음 보너스 (5,000보 초과분)</span><span>+{fmt(detailed.dailyStepsBonus)} kcal</span></div>
                    <div className={styles.detailRow}>
                      <span>운동 일일 평균 ({weeklyExercises}회 × {exerciseDuration}분, 안정 대사 제외)</span>
                      <span>+{fmt(detailed.dailyExerciseAvg)} kcal</span>
                    </div>
                    <div className={styles.detailRow}><span>휴식일 TDEE</span><span>{fmt(detailed.restDayTDEE)} kcal</span></div>
                    <div className={styles.detailRow}><span>운동일 TDEE</span><span>{fmt(detailed.exerciseDayTDEE)} kcal</span></div>
                    <div className={`${styles.detailRow} ${styles.detailRowAccent}`}>
                      <span>주간 평균 TDEE</span><span>{fmt(detailed.avgTDEE)} kcal</span>
                    </div>
                  </div>
                </div>
              )}

              {/* BMR vs TDEE 가로 막대 */}
              {tdeeBarSplit && (
                <div className={styles.card}>
                  <label className={styles.cardLabel}>BMR vs 활동 분배</label>
                  <div className={styles.tdeeBar}>
                    <div className={styles.tdeeBarBmr} style={{ width: `${tdeeBarSplit.bmrPct}%` }}>
                      BMR {fmt(bmr)}
                    </div>
                    <div className={styles.tdeeBarActivity} style={{ width: `${tdeeBarSplit.actPct}%` }}>
                      활동 +{fmt(tdeeSimple - bmr)}
                    </div>
                  </div>
                  <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 8 }}>
                    BMR이 전체의 <strong style={{ color: 'var(--text)' }}>{Math.round(tdeeBarSplit.bmrPct)}%</strong> · 활동이 <strong style={{ color: 'var(--text)' }}>{Math.round(tdeeBarSplit.actPct)}%</strong>
                  </p>
                </div>
              )}

              {/* 4공식 비교 */}
              <div className={styles.card}>
                <label className={styles.cardLabel}>4공식 비교</label>
                <div className={styles.formulaCompare}>
                  {allFormulas.map(r => {
                    const baseline = allFormulas.find(x => x.id === 'mifflin')?.bmr ?? 0
                    const diff = r.bmr !== null && baseline > 0 ? r.bmr - baseline : 0
                    return (
                      <div key={r.id}
                        className={`${styles.formulaRow} ${formula === r.id ? styles.formulaRowActive : ''} ${!r.available ? styles.formulaUnavailable : ''}`}>
                        <span className={styles.formulaName}>
                          {r.name}
                          {!r.available && <small>· {r.reason}</small>}
                          {r.id === 'mifflin' && <small>· 기준</small>}
                        </span>
                        <span className={styles.formulaBmr}>
                          {r.bmr !== null ? `${fmt(r.bmr)} kcal` : '—'}
                        </span>
                        <span className={styles.formulaDiff}>
                          {r.id === 'mifflin' || !r.available ? '' : (diff > 0 ? `+${diff}` : `${diff}`)}
                        </span>
                      </div>
                    )
                  })}
                </div>
                <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
                  일반인은 <strong style={{ color: 'var(--text)' }}>Mifflin-St Jeor</strong>이 권장(현재 널리 사용), 체지방률 정확하면 <strong style={{ color: 'var(--text)' }}>Katch-McArdle</strong>이 더 정확. 모두 추정치로 ±10% 오차 가능합니다.
                </p>
              </div>

              {/* 목표별 칼로리 — 18세 미만은 성인 감량/증량 목표 차단 */}
              {teenWarn ? (
                <div className={styles.criticalBox}>
                  <strong>18세 미만</strong>은 성장기 영양 필요량이 성인 공식과 달라 <strong>감량·증량 목표 칼로리를 제공하지 않습니다.</strong> 위 BMR·TDEE는 참고용이며, 식단·체중 목표는 소아청소년과 전문의와 상담하세요.
                </div>
              ) : (
              <div className={styles.card}>
                <label className={styles.cardLabel}>목표별 칼로리 (TDEE 기준)</label>
                <div className={styles.goalTable}>
                  {allGoals.map(g => {
                    const isMaintain = g.id === 'maintain'
                    return (
                      <div key={g.id}
                        className={`${styles.goalRow} ${isMaintain ? styles.goalRowMaintain : ''} ${g.warning ? styles.goalWarning : ''}`}>
                        <span className={styles.goalName}>
                          {g.name}{g.warning && ' (주의)'}
                          <small>{GOAL_PRESETS.find(p => p.id === g.id)?.desc.split('/')[0].trim()}</small>
                        </span>
                        <span className={styles.goalKcal}>{fmt(g.daily)}</span>
                        <span className={styles.goalChange}>
                          {g.weeklyChangeKg === 0 ? '유지' :
                           g.weeklyChangeKg > 0 ? `+${g.weeklyChangeKg.toFixed(2)}kg/주` :
                           `${g.weeklyChangeKg.toFixed(2)}kg/주`}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
              )}

              {/* 안전 경고 */}
              {safety && safety.warnings.length > 0 && (
                <div className={styles.criticalBox}>
                  <strong>「빠른 감량(TDEE −20%)」 목표{dietGoal ? ` ${fmt(dietGoal.daily)}kcal` : ''}를 적용하면</strong>
                  <ul style={{ paddingLeft: 18, marginTop: 6, marginBottom: 0 }}>
                    {safety.warnings.map((w, i) => (
                      <li key={i} style={{ marginBottom: 4 }}>{w}</li>
                    ))}
                  </ul>
                  <p style={{ marginTop: 8, fontSize: 14, color: 'var(--muted)' }}>
                    체중 강박·식이 장애 우려 시 — 정신건강 위기상담 <strong style={{ color: 'var(--red-600)' }}>1577-0199</strong> · 자살예방 <strong style={{ color: 'var(--red-600)' }}>109</strong> (24시간)
                  </p>
                </div>
              )}

              <div className={styles.resultActions}>
                <button type="button" className={`${styles.copyBtn} ${copied ? styles.copied : ''}`}
                  onClick={() => copy(`BMR ${fmt(bmr)} / TDEE ${fmt(tdeeSimple)} kcal (${effectiveFormulaName}, ${actMode === 'detailed' ? '정밀' : ACTIVITY_FACTORS[actIdx].name})`)}>
                  {copied ? '✓ 복사됨' : '복사'}
                </button>
                <button type="button" className={styles.copyBtn} onClick={() => setTab('budget')}>칼로리 예산</button>
                <button type="button" className={styles.copyBtn} onClick={saveCurrent}>기록 저장</button>
              </div>
            </>
          ) : (
            <div className={styles.empty}>
              <div className={styles.emptyTitle}>키·체중·나이를 입력하세요</div>
              유효 범위: 키 100~250cm · 체중 20~300kg · 나이 10~100세
            </div>
          )}
        </>
      )}

      {/* ────── 탭 2: 칼로리 예산 ────── */}
      {tab === 'budget' && (
        <>
          {teenWarn ? (
            <div className={styles.criticalBox}>
              <strong>18세 미만</strong>은 성장기 영양 기준이 성인 공식과 달라 <strong>칼로리 예산·목표를 제공하지 않습니다.</strong> 소아청소년과 전문의와 상담하세요.
            </div>
          ) : !bmr || !tdeeSimple || !budgetGoal ? (
            <div className={styles.empty}>
              <div className={styles.emptyTitle}>BMR·TDEE 계산이 먼저 필요합니다</div>
              상단 입력값을 확인해주세요
            </div>
          ) : (
            <ResultBand>
              <div className={`${styles.hero} ui-receipt`} role="status">
                <div className={styles.heroLabel}>오늘의 칼로리 예산</div>
                <div className={styles.heroNum} style={{ color: 'var(--cyan-600)' }}>
                  <RollingNumber value={fmt(budgetGoal.daily)} /><span className={styles.heroNumUnit}>kcal</span>
                </div>
                <div className={styles.heroDesc}>{budgetGoal.name} 목표 적용</div>
              </div>
            </ResultBand>
          )}

          {/* 설명 — 입력과 결과 사이에 있던 것을 결과 뒤로 */}
          <div className={styles.disclaimer}>
            <strong>칼로리 = 돈</strong> — BMR은 고정 지출(월세), 활동은 변동 지출, 운동은 추가 지출, 감량 목표는 저축. 직관적으로 식단을 설계할 수 있습니다.
          </div>

          {teenWarn || !bmr || !tdeeSimple || !budgetGoal ? null : (
            <>
              {/* 칼로리 분포 막대 */}
              <div className={styles.card}>
                <label className={styles.cardLabel}>칼로리 구성</label>
                {(() => {
                  const activity = tdeeSimple - bmr
                  const adjustment = budgetGoal.daily - tdeeSimple
                  const total = bmr + activity + Math.max(0, adjustment) + Math.abs(Math.min(0, adjustment))
                  const bmrPct = (bmr / total) * 100
                  const actPct = (activity / total) * 100
                  const adjPct = (Math.abs(adjustment) / total) * 100
                  const isDeficit = adjustment < 0
                  return (
                    <>
                      <div className={styles.budgetBar}>
                        <div className={styles.budgetSeg} style={{ width: `${bmrPct}%`, background: 'var(--cyan-600)' }}>
                          <span>BMR</span><b>{fmt(bmr)}</b>
                        </div>
                        <div className={styles.budgetSeg} style={{ width: `${actPct}%`, background: 'var(--yellow-700)' }}>
                          <span>활동</span><b>+{fmt(activity)}</b>
                        </div>
                        {adjustment !== 0 && (
                          <div className={styles.budgetSeg} style={{
                            width: `${adjPct}%`,
                            background: isDeficit ? 'var(--red-600)' : 'var(--emerald-600)',
                          }}>
                            <span>{isDeficit ? '감량' : '증량'}</span>
                            <b>{isDeficit ? '−' : '+'}{fmt(Math.abs(adjustment))}</b>
                          </div>
                        )}
                      </div>
                      <div className={styles.budgetLegend}>
                        <div className={styles.budgetLegendItem}>
                          <span className={styles.budgetSwatch} style={{ background: 'var(--cyan-600)' }} />
                          기본 생명유지 (BMR) <b>{fmt(bmr)}</b>
                        </div>
                        <div className={styles.budgetLegendItem}>
                          <span className={styles.budgetSwatch} style={{ background: 'var(--yellow-700)' }} />
                          일상 활동·운동 <b>+{fmt(activity)}</b>
                        </div>
                        {adjustment !== 0 && (
                          <div className={styles.budgetLegendItem}>
                            <span className={styles.budgetSwatch} style={{
                              background: isDeficit ? 'var(--red-600)' : 'var(--emerald-600)',
                            }} />
                            {isDeficit ? '감량 차감' : '증량 추가'} <b>{isDeficit ? '−' : '+'}{fmt(Math.abs(adjustment))}</b>
                          </div>
                        )}
                      </div>
                    </>
                  )
                })()}
              </div>

              {/* 매크로 분배 */}
              {macros && (
                <div className={styles.card}>
                  <label className={styles.cardLabel}>
                    매크로 분배 — 탄 {macroRatio.c}% / 단 {macroRatio.p}% / 지 {macroRatio.f}%
                  </label>
                  <div className={styles.optionRow}>
                    <button type="button" aria-pressed={macroRatio.c === 50} className={`${styles.optionBtn} ${macroRatio.c === 50 ? styles.optionActive : ''}`}
                      onClick={() => setMacroRatio({ c: 50, p: 25, f: 25 })}>균형 (50/25/25)</button>
                    <button type="button" aria-pressed={macroRatio.c === 40} className={`${styles.optionBtn} ${macroRatio.c === 40 ? styles.optionActive : ''}`}
                      onClick={() => setMacroRatio({ c: 40, p: 30, f: 30 })}>고단백 (40/30/30)</button>
                  </div>
                  <div className={styles.optionRow} style={{ marginTop: 5 }}>
                    <button type="button" aria-pressed={macroRatio.c === 60} className={`${styles.optionBtn} ${macroRatio.c === 60 ? styles.optionActive : ''}`}
                      onClick={() => setMacroRatio({ c: 60, p: 20, f: 20 })}>지구력 (60/20/20)</button>
                    <button type="button" aria-pressed={macroRatio.c === 25} className={`${styles.optionBtn} ${macroRatio.c === 25 ? styles.optionActive : ''}`}
                      onClick={() => setMacroRatio({ c: 25, p: 30, f: 45 })}>저탄고지 (25/30/45)</button>
                  </div>
                  <div className={styles.macroTable} style={{ marginTop: 10 }}>
                    <div className={`${styles.macroRow} ${styles.headerRow}`}>
                      <span>매크로</span><span>비율</span><span>그램</span><span>칼로리</span>
                    </div>
                    <div className={styles.macroRow}>
                      <span>탄수화물</span><span>{macros.carb.percent}%</span><span>{macros.carb.grams}g</span><span>{fmt(macros.carb.kcal)}</span>
                    </div>
                    <div className={styles.macroRow}>
                      <span>단백질</span><span>{macros.protein.percent}%</span><span>{macros.protein.grams}g</span><span>{fmt(macros.protein.kcal)}</span>
                    </div>
                    <div className={styles.macroRow}>
                      <span>지방</span><span>{macros.fat.percent}%</span><span>{macros.fat.grams}g</span><span>{fmt(macros.fat.kcal)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* 음식 환산 */}
              <div className={styles.card}>
                <label className={styles.cardLabel}>음식 환산 (참고용)</label>
                <div className={styles.foodGrid}>
                  {FOOD_REFERENCES.map((f, i) => (
                    <div key={i} className={styles.foodItem}>
                      <span>{f.name}</span>
                      <span>{f.kcal}kcal</span>
                    </div>
                  ))}
                </div>
                <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
                  오늘 예산 <strong style={{ color: 'var(--cyan-600)' }}>{fmt(budgetGoal.daily)}kcal</strong> ≈ 밥 {Math.floor(budgetGoal.daily / 300)}공기 + 단백질·지방·야채 균형
                </p>
              </div>
            </>
          )}
        </>
      )}
      {/* 히스토리 */}
      {history.length > 0 && (
        <div className={styles.card}>
          <label className={styles.cardLabel}>
            저장된 기록 ({history.length}/60)
            <button type="button" className={`${styles.miniBtn} ${styles.miniDanger}`} onClick={clearHistory}>전체 삭제</button>
          </label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {history.slice(0, 8).map(h => (
              <div key={h.id} className={styles.historyRow}>
                <span className={styles.historyName}>
                  BMR {h.bmr} / TDEE {h.tdee}
                  <small>· {h.weight}kg · {new Date(h.date).toLocaleDateString('ko-KR')} · {FORMULAS.find(f => f.id === h.formula)?.name}</small>
                </span>
                <span className={styles.historyVal}>{fmt(h.tdee)} kcal</span>
                <button type="button" className={styles.miniBtn} onClick={() => removeHistory(h.id)} aria-label="기록 삭제">×</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 면책 강화 */}
      <div className={styles.warnBox}>
        <strong>BMR/TDEE는 추정치입니다.</strong> 의학적 진단·치료 도구가 아니며, 실제 소비량은 호르몬·근육·수면·약물·만성질환에 따라 다릅니다.
        체중 강박·식이 장애 우려 시 — 정신건강 위기상담 <strong>1577-0199</strong> · 자살예방 <strong>109</strong> (24시간).
      </div>
    </div>
  )
}
