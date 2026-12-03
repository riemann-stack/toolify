/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import { useState, useMemo, useEffect } from 'react'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { todayStr } from '@/lib/date'
import s from './one-rm.module.css'
import {
  generateWarmup, suggestRestForIntensity, rpeAdjustReps, adjustLevels,
  AGE_BAND_LABEL, BIG3_BASE_LEVELS, REP_FACTOR, repFactor,
  type Gender, type AgeBand, type WarmupSet,
} from './oneRMUtils'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'

/* ════════════════════════════════════════════════════════════
   데이터
   ════════════════════════════════════════════════════════════ */
type Unit = 'kg' | 'lb'
type TabKey = 'calc' | 'training' | 'plate' | 'records'
type FormulaKey = 'auto' | 'epley' | 'brzycki' | 'lombardi' | 'oconner'

interface Exercise {
  key: string
  name: string
  levels?: { 초보: number; 중급: number; 상급: number; 엘리트: number }
}

const EXERCISES: Exercise[] = [
  { key: 'bench',         name: '벤치프레스',     levels: BIG3_BASE_LEVELS.bench },
  { key: 'squat',         name: '스쿼트',         levels: BIG3_BASE_LEVELS.squat },
  { key: 'deadlift',      name: '데드리프트',     levels: BIG3_BASE_LEVELS.deadlift },
  { key: 'ohp',           name: '오버헤드프레스', levels: { 초보: 0.35, 중급: 0.65, 상급: 0.85, 엘리트: 1.1 } },
  { key: 'row',           name: '바벨로우',       levels: { 초보: 0.5,  중급: 0.9,  상급: 1.15, 엘리트: 1.4 } },
  { key: 'incline-bench', name: '인클라인 벤치',  levels: { 초보: 0.4,  중급: 0.85, 상급: 1.05, 엘리트: 1.3 } },
  { key: 'front-squat',   name: '프론트 스쿼트',  levels: { 초보: 0.6,  중급: 1.0,  상급: 1.25, 엘리트: 1.6 } },
  { key: 'rdl',           name: '루마니안 데드',  levels: { 초보: 0.85, 중급: 1.3,  상급: 1.7,  엘리트: 2.1 } },
  { key: 'pullup',        name: '풀업 (체중+α)',  levels: { 초보: 0.05, 중급: 0.25, 상급: 0.5,  엘리트: 0.75 } },
  { key: 'dips',          name: '딥스 (체중+α)',  levels: { 초보: 0.05, 중급: 0.3,  상급: 0.55, 엘리트: 0.85 } },
  { key: 'chinup',        name: '친업 (체중+α)',  levels: { 초보: 0.05, 중급: 0.3,  상급: 0.55, 엘리트: 0.8 } },
  { key: 'other',         name: '기타' },
]


const FORMULA_META: { key: Exclude<FormulaKey, 'auto'>; name: string; note: string }[] = [
  { key: 'epley',    name: 'Epley',    note: '가장 널리 사용, 고반복에서 정확' },
  { key: 'brzycki',  name: 'Brzycki',  note: '저반복(1~10회)에서 정확' },
  { key: 'lombardi', name: 'Lombardi', note: '고반복 보수적 추정' },
  { key: 'oconner',  name: "O'Conner", note: '가장 보수적, 안전 마진' },
]

const INTENSITIES: { pct: number; reps: string; purpose: string; type: 'strong' | 'hyper' | 'end' }[] = [
  { pct: 95, reps: '1~2회',  purpose: '최대 근력',     type: 'strong' },
  { pct: 90, reps: '2~3회',  purpose: '고중량 훈련',   type: 'strong' },
  { pct: 85, reps: '3~5회',  purpose: '근력 강화',     type: 'strong' },
  { pct: 80, reps: '6~8회',  purpose: '근비대',        type: 'hyper' },
  { pct: 75, reps: '8~10회', purpose: '볼륨 훈련',     type: 'hyper' },
  { pct: 70, reps: '10~12회',purpose: '보조 훈련',     type: 'end'    },
  { pct: 65, reps: '12~15회',purpose: '지구력',        type: 'end'    },
  { pct: 60, reps: '15회+',  purpose: '워밍업',        type: 'end'    },
]

const PLATE_COLORS: Record<number, string> = {
  25:   '#FF4646',
  20:   'var(--cyan-600)',
  15:   'var(--yellow-700)',
  10:   'var(--orange-600)',
  5:    'var(--emerald-600)',
  2.5:  'var(--sky-500)',
  1.25: 'var(--amethyst)',
  0.5:  '#FFFFFF',
}
const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5]

// 맨몸(체중+α) 종목 — 바벨 포함 토글 비적용
const BODYWEIGHT_KEYS = ['pullup', 'dips', 'chinup']
// 표준 바 무게 (입력 단위 기준)
const STD_BAR = { kg: 20, lb: 45 }

/* ════════════════════════════════════════════════════════════
   유틸
   ════════════════════════════════════════════════════════════ */
const KG_PER_LB = 0.4536
const kgToLb = (kg: number) => kg / KG_PER_LB
const lbToKg = (lb: number) => lb * KG_PER_LB

function fmt(n: number, d = 1): string {
  if (!isFinite(n)) return '—'
  const r = Math.round(n * Math.pow(10, d)) / Math.pow(10, d)
  return r.toString()
}
function roundTo(val: number, unit: number): number {
  return Math.round(val / unit) * unit
}
// 표시 단위(kg/lb)에서 반올림 — 반올림 pill이 '2.5lb'면 lb 값을 2.5 단위로 맞춘다
function dispRound(kg: number, unit: Unit, step: number): number {
  return roundTo(unit === 'kg' ? kg : kgToLb(kg), step)
}

function copyText(text: string): Promise<void> {
  return navigator.clipboard?.writeText(text) ?? Promise.reject()
}

/* ════════════════════════════════════════════════════════════
   메인
   ════════════════════════════════════════════════════════════ */
interface HistoryRecord {
  id: string
  date: string  // YYYY-MM-DD
  exerciseKey: string
  exerciseName: string
  oneRM: number  // kg
}

const LS_KEY = 'youtil:one-rm:history'

export default function OneRMClient() {
  const [tab, setTab] = useState<TabKey>('calc')

  // 계산 입력
  const [exerciseKey, setExerciseKey] = useState('bench')
  const [weight, setWeight] = useState('80')
  const [unit, setUnit] = useState<Unit>('kg')
  const [includesBar, setIncludesBar] = useState(true)
  const [reps, setReps] = useState(5)
  const [rpe, setRpe] = useState<number>(10)  // RPE 6~10 (NEW)
  const [useRpe, setUseRpe] = useState(false)
  const [formulaKey, setFormulaKey] = useState<FormulaKey>('auto')
  const [roundUnit, setRoundUnit] = useState(2.5)
  const [bodyWeight, setBodyWeight] = useState('')  // kg
  const [gender, setGender] = useState<Gender>('male')         // NEW
  const [ageBand, setAgeBand] = useState<AgeBand>('20-30')      // NEW

  // 훈련 탭 직접 입력 overide
  const [trainingOverride, setTrainingOverride] = useState('')

  // 원판 탭
  const [targetWeight, setTargetWeight] = useState('100')
  const [barWeight, setBarWeight] = useState(20)
  const [barCustom, setBarCustom] = useState('')
  const [enabledPlates, setEnabledPlates] = useState<Set<number>>(new Set(DEFAULT_PLATES))

  // 기록
  const [history, setHistory] = useState<HistoryRecord[]>([])
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          // 요소 필드 검증 — 손상된 항목은 버림(기록 탭 크래시 방지)
          const valid = parsed.filter((r): r is HistoryRecord =>
            !!r && typeof r === 'object' &&
            typeof r.id === 'string' &&
            typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
            typeof r.exerciseKey === 'string' &&
            typeof r.exerciseName === 'string' &&
            typeof r.oneRM === 'number' && Number.isFinite(r.oneRM) && r.oneRM > 0)
          setHistory(valid)
        }
      }
    } catch { /* ignore */ }
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(history))
    } catch { /* ignore */ }
  }, [history, mounted])

  /* 1RM 계산 */
  const exercise = EXERCISES.find((e) => e.key === exerciseKey) ?? EXERCISES[0]
  const isBodyweight = BODYWEIGHT_KEYS.includes(exerciseKey)
  const bwKg = parseFloat(bodyWeight)
  const validBw = isFinite(bwKg) && bwKg > 0
  const weightKg = useMemo(() => {
    const raw = parseFloat(weight)
    // 맨몸 종목은 추가 중량 0(맨몸만)도 허용 — 빈칸도 0으로 본다
    const w = BODYWEIGHT_KEYS.includes(exerciseKey) && weight.trim() === '' ? 0 : raw
    if (!isFinite(w) || w < 0) return -1
    // '바벨 무게 포함' 해제 시 표준 바(20kg/45lb)를 더해 총 중량으로 환산.
    // 맨몸 종목은 바가 없으므로 토글과 무관하게 입력값(추가 중량)을 그대로 사용.
    const bw = BODYWEIGHT_KEYS.includes(exerciseKey)
    const total = (includesBar || bw) ? w : w + STD_BAR[unit]
    return unit === 'kg' ? total : lbToKg(total)
  }, [weight, unit, includesBar, exerciseKey])
  // 맨몸 종목은 체중이 필수: 반복 공식은 실제로 들어 올린 전체 부하(체중+추가) 기준이다
  const validCalc = reps >= 1 && (isBodyweight ? validBw && weightKg >= 0 : weightKg > 0)

  const oneRMs = useMemo(() => {
    if (!validCalc) return null
    // RPE 보정 — useRpe 활성화 시 reps 증가
    const effReps = useRpe ? rpeAdjustReps(reps, rpe) : reps
    // 맨몸 종목: 1RM(추가) = f(체중+추가, r) − 체중
    const base = isBodyweight ? bwKg : 0
    const load = weightKg + base
    const of = (k: keyof typeof REP_FACTOR) => load * REP_FACTOR[k](effReps) - base
    const vals = {
      epley:    of('epley'),
      brzycki:  of('brzycki'),
      lombardi: of('lombardi'),
      oconner:  of('oconner'),
    }
    const avg = (vals.epley + vals.brzycki + vals.lombardi + vals.oconner) / 4
    return { ...vals, auto: avg }
  }, [weightKg, reps, validCalc, useRpe, rpe, isBodyweight, bwKg])

  const oneRM = oneRMs ? oneRMs[formulaKey] : 0
  const oneRMDisplay = dispRound(oneRM, unit, roundUnit)
  // 저장·훈련 탭용 kg 값 — lb 모드는 표시값(lb 반올림)을 kg로 되돌려 히어로와 일치시킴
  const oneRMRounded = unit === 'kg' ? oneRMDisplay : lbToKg(oneRMDisplay)

  const rangeMin = oneRMs ? Math.min(oneRMs.epley, oneRMs.brzycki, oneRMs.lombardi, oneRMs.oconner) : 0
  const rangeMax = oneRMs ? Math.max(oneRMs.epley, oneRMs.brzycki, oneRMs.lombardi, oneRMs.oconner) : 0
  const rangeMinDisplay = dispRound(rangeMin, unit, roundUnit)
  const rangeMaxDisplay = dispRound(rangeMax, unit, roundUnit)

  const bwRatio = validBw && oneRM > 0 ? oneRM / bwKg : 0

  // 수준 판정 — 성별·연령 보정
  const adjustedLevels = exercise.levels ? adjustLevels(exercise.levels, gender, ageBand) : null
  let level: string | null = null
  if (validBw && adjustedLevels && (oneRM > 0 || (isBodyweight && oneRMs))) {
    const { 초보, 중급, 상급, 엘리트 } = adjustedLevels
    if (bwRatio >= 엘리트) level = '엘리트'
    else if (bwRatio >= 상급) level = '상급'
    else if (bwRatio >= 중급) level = '중급'
    else if (bwRatio >= 초보) level = '초보'
    else level = '입문'
  }

  /* 훈련 탭 1RM */
  const oneRMForTraining = useMemo(() => {
    const over = parseFloat(trainingOverride)
    if (isFinite(over) && over > 0) {
      return unit === 'kg' ? over : lbToKg(over)
    }
    return oneRMRounded > 0 ? oneRMRounded : 0
  }, [trainingOverride, unit, oneRMRounded])

  const addRecord = () => {
    if (!oneRMRounded || oneRMRounded <= 0) return
    const today = todayStr()
    const rec: HistoryRecord = {
      id: Math.random().toString(36).slice(2, 10),
      date: today,
      exerciseKey: exercise.key,
      exerciseName: exercise.name,
      oneRM: oneRMRounded,
    }
    setHistory((p) => [...p, rec])
  }

  return (
    <div className={s.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="safety"
        related={[
          { href: '/tools/sports/interval-training', label: '인터벌 훈련' },
          { href: '/tools/sports/pace', label: '러닝 페이스' },
          { href: '/tools/sports/vo2max', label: 'VO2max 계산기' }
        ]}
      >
        1RM은 공식 기반 <strong>추정치</strong>이며 개인의 근육 타입·경험·동작에 따라 차이가 큽니다. 실제 고중량 측정은 <strong>워밍업·보조자(스포터)·안전바</strong>를 갖추고 하시고, 통증·관절 이상 시 즉시 중단하세요. 부상 우려 시 정형외과·재활의학과 상담을 권장합니다.
      </Disclaimer>

      <div className={`${s.tabs} ${s.tabs4}`} role="tablist" aria-label="계산기 탭">
        <button type="button" role="tab" aria-selected={tab === 'calc'} className={`${s.tab} ${tab === 'calc' ? s.tabActive : ''}`} onClick={() => setTab('calc')}>1RM 계산</button>
        <button type="button" role="tab" aria-selected={tab === 'training'} className={`${s.tab} ${tab === 'training' ? s.tabActive : ''}`} onClick={() => setTab('training')}>훈련 중량</button>
        <button type="button" role="tab" aria-selected={tab === 'plate'} className={`${s.tab} ${tab === 'plate' ? s.tabActive : ''}`} onClick={() => setTab('plate')}>원판</button>
        <button type="button" role="tab" aria-selected={tab === 'records'} className={`${s.tab} ${tab === 'records' ? s.tabActive : ''}`} onClick={() => setTab('records')}>내 기록</button>
      </div>

      {tab === 'calc' && (
        <CalcTab
          exercise={exercise}
          exerciseKey={exerciseKey}
          setExerciseKey={setExerciseKey}
          weight={weight}
          setWeight={setWeight}
          unit={unit}
          setUnit={setUnit}
          includesBar={includesBar}
          setIncludesBar={setIncludesBar}
          isBodyweight={isBodyweight}
          reps={reps}
          setReps={setReps}
          rpe={rpe}
          setRpe={setRpe}
          useRpe={useRpe}
          setUseRpe={setUseRpe}
          gender={gender}
          setGender={setGender}
          ageBand={ageBand}
          setAgeBand={setAgeBand}
          formulaKey={formulaKey}
          setFormulaKey={setFormulaKey}
          roundUnit={roundUnit}
          setRoundUnit={setRoundUnit}
          bodyWeight={bodyWeight}
          setBodyWeight={setBodyWeight}
          oneRMs={oneRMs}
          oneRM={oneRM}
          oneRMDisplay={oneRMDisplay}
          rangeMinDisplay={rangeMinDisplay}
          rangeMaxDisplay={rangeMaxDisplay}
          bwRatio={bwRatio}
          level={level}
          adjustedLevels={adjustedLevels}
          validBw={validBw}
          addRecord={addRecord}
          historyCount={history.length}
        />
      )}

      {tab === 'training' && (
        <TrainingTab
          oneRMKg={oneRMForTraining}
          bodyLoadKg={isBodyweight && validBw ? bwKg : 0}
          noBar={isBodyweight || exercise.key === 'other'}
          formulaKey={formulaKey}
          unit={unit}
          setUnit={setUnit}
          roundUnit={roundUnit}
          trainingOverride={trainingOverride}
          setTrainingOverride={setTrainingOverride}
          exercise={exercise}
        />
      )}

      {tab === 'plate' && (
        <PlateTab
          targetWeight={targetWeight}
          setTargetWeight={setTargetWeight}
          unit={unit}
          setUnit={setUnit}
          barWeight={barWeight}
          setBarWeight={setBarWeight}
          barCustom={barCustom}
          setBarCustom={setBarCustom}
          enabledPlates={enabledPlates}
          setEnabledPlates={setEnabledPlates}
        />
      )}

      {tab === 'records' && (
        <RecordsTab
          history={history}
          setHistory={setHistory}
          mounted={mounted}
        />
      )}

      <div className={s.safetyCard}>
        <strong>안전 안내</strong> — 1RM은 추정값입니다. 실제 최대 중량 도전 시 반드시 안전 보조자(스포터) 또는 세이프티 랙이 있는 환경에서 진행하세요. 통증·부상 시 즉시 중단하고 의료진과 상담하세요.
      </div>

      <div className={s.injuryCard}>
        <strong>부상 예방 체크리스트</strong>
        <ul className={s.injuryList}>
          <li>관절·허리 통증이 있는 날에는 1RM 도전 금지</li>
          <li>워밍업 5세트(최소 3세트) 필수 — 빈 봉부터 점진적 증가</li>
          <li>스쿼트·벤치는 세이프티 바, 데드는 미끄럼 방지 신발</li>
          <li>호흡 멈춤(발살바)은 5초 이내, 어지러움 시 즉시 중단</li>
          <li>혼자 도전 X — 스포터 또는 랙 안전장치 필수</li>
        </ul>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════
   탭 1 — 1RM 계산
   ════════════════════════════════════════════════════════════ */
interface CalcTabProps {
  exercise: Exercise
  exerciseKey: string
  setExerciseKey: (k: string) => void
  weight: string
  setWeight: (v: string) => void
  unit: Unit
  setUnit: (u: Unit) => void
  includesBar: boolean
  setIncludesBar: (v: boolean) => void
  isBodyweight: boolean
  reps: number
  setReps: (v: number) => void
  rpe: number
  setRpe: (v: number) => void
  useRpe: boolean
  setUseRpe: (v: boolean) => void
  gender: Gender
  setGender: (g: Gender) => void
  ageBand: AgeBand
  setAgeBand: (a: AgeBand) => void
  formulaKey: FormulaKey
  setFormulaKey: (k: FormulaKey) => void
  roundUnit: number
  setRoundUnit: (v: number) => void
  bodyWeight: string
  setBodyWeight: (v: string) => void
  oneRMs: { auto: number; epley: number; brzycki: number; lombardi: number; oconner: number } | null
  oneRM: number
  oneRMDisplay: number
  rangeMinDisplay: number
  rangeMaxDisplay: number
  bwRatio: number
  level: string | null
  adjustedLevels: { 초보: number; 중급: number; 상급: number; 엘리트: number } | null
  validBw: boolean
  addRecord: () => void
  historyCount: number
}

function CalcTab(props: CalcTabProps) {
  const {
    exercise, exerciseKey, setExerciseKey,
    weight, setWeight, unit, setUnit,
    includesBar, setIncludesBar, isBodyweight, reps, setReps,
    rpe, setRpe, useRpe, setUseRpe,
    gender, setGender, ageBand, setAgeBand,
    formulaKey, setFormulaKey, roundUnit, setRoundUnit,
    bodyWeight, setBodyWeight,
    oneRMs, oneRMDisplay, rangeMinDisplay, rangeMaxDisplay,
    bwRatio, level, adjustedLevels, validBw,
    addRecord, historyCount,
  } = props

  const [optsOpen, setOptsOpen] = useState(false)
  const formulaLabel = formulaKey === 'auto' ? '자동 평균' : FORMULA_META.find((f) => f.key === formulaKey)?.name ?? formulaKey

  return (
    <>
      {/* 입력 — 한 장의 카드, 구분선으로 나눈 구역 */}
      <div className={s.card}>
        <span className={s.secLabel} id="one-rm-ex-label">운동 종목</span>
        <div className={s.exerciseGrid} role="group" aria-labelledby="one-rm-ex-label">
          {EXERCISES.map((e) => (
            <button
              key={e.key}
              type="button"
              aria-pressed={exerciseKey === e.key}
              className={`${s.exerciseBtn} ${exerciseKey === e.key ? s.exerciseBtnActive : ''}`}
              onClick={() => setExerciseKey(e.key)}
            >
              {e.name}
            </button>
          ))}
        </div>

        <div className={s.sec}>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="one-rm-weight">{isBodyweight ? '추가 중량' : '중량'}</label>
            {/* 입력칸 오른쪽에 kg·lb — 이름표 줄을 따로 두지 않는다 */}
            <div className={s.weightRow}>
              <input id="one-rm-weight" type="number" inputMode="decimal" className={s.input} value={weight} min={0}
                aria-label={isBodyweight ? `추가 중량 (${unit})` : `중량 (${unit})`}
                onChange={(e) => setWeight(e.target.value)} />
              <div className={s.unitToggle} role="group" aria-label="무게 단위">
                <button type="button" aria-pressed={unit === 'kg'} className={`${s.unitBtn} ${unit === 'kg' ? s.unitBtnActive : ''}`} onClick={() => setUnit('kg')}>kg</button>
                <button type="button" aria-pressed={unit === 'lb'} className={`${s.unitBtn} ${unit === 'lb' ? s.unitBtnActive : ''}`} onClick={() => setUnit('lb')}>lb</button>
              </div>
            </div>
            {isBodyweight ? (
              <p className={s.rpeHint} style={{ marginTop: 4 }}>※ 체중을 뺀 <strong>추가 중량</strong>만 입력하세요 (예: 풀업 벨트 20kg, 맨몸이면 0). 계산은 아래 <strong>체중</strong>을 더한 전체 부하로 합니다.</p>
            ) : (
              <label className={s.checkRow} style={{ marginTop: 4 }}>
                <input type="checkbox" checked={includesBar} onChange={(e) => setIncludesBar(e.target.checked)} />
                바벨 무게 포함 <span style={{ color: 'var(--muted)' }}>(해제 시 봉 {STD_BAR[unit]}{unit} 가산)</span>
              </label>
            )}
          </div>

          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="one-rm-reps">반복 횟수</label>
            <div className={s.sliderRow}>
              <input
                type="range"
                min={1}
                max={15}
                step={1}
                value={reps}
                aria-label="반복 횟수"
                aria-valuetext={`${reps}회`}
                onChange={(e) => setReps(parseInt(e.target.value))}
                className={`${s.slider} ${reps > 10 ? s.sliderWarn : ''}`}
              />
              <input
                id="one-rm-reps"
                type="number" inputMode="numeric"
                min={1}
                max={15}
                value={reps}
                aria-label="반복 횟수 직접 입력"
                onChange={(e) => setReps(Math.max(1, Math.min(15, parseInt(e.target.value) || 1)))}
                className={s.sliderValInput}
              />
            </div>
            {reps > 10 && (
              <div className={s.warnMsg}>10회 이상은 오차가 커질 수 있습니다.</div>
            )}
          </div>

          <div className={s.field} style={{ marginBottom: 0 }}>
            <label className={s.checkRow}>
              <input type="checkbox" checked={useRpe} onChange={(e) => setUseRpe(e.target.checked)} />
              RPE 보정 사용 (체감 강도)
            </label>
            {useRpe && (
              <div className={s.rpeRow}>
                <div className={s.rpeGrid}>
                  {[6, 7, 8, 9, 10].map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={rpe === v}
                      className={`${s.pill} ${rpe === v ? s.pillActive : ''}`}
                      onClick={() => setRpe(v)}
                    >RPE {v}</button>
                  ))}
                </div>
                <div className={s.rpeHint}>
                  {rpe === 10 && '한 번도 더 불가능 (AMRAP)'}
                  {rpe === 9 && '1회 더 가능'}
                  {rpe === 8 && '2회 더 가능'}
                  {rpe === 7 && '3회 더 가능'}
                  {rpe === 6 && '4회 이상 가능 (워밍업)'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 체중·성별·연령대 — 수준 판정(맨몸 종목은 체중 필수). 휴대폰에서도 한 줄 세 칸 */}
        <div className={s.sec}>
          <div className={s.bwGrid}>
            <div className={s.field} style={{ marginBottom: 0 }}>
              <label className={s.fieldLabel} htmlFor="one-rm-kg">{isBodyweight ? '체중 (필수)' : '체중 (선택)'}</label>
              <div className={s.unitInput}>
                <input id="one-rm-kg" type="number" inputMode="decimal" className={s.input} placeholder="75" value={bodyWeight} min={0} onChange={(e) => setBodyWeight(e.target.value)} />
                <span className={s.unitSuffix} aria-hidden="true">kg</span>
              </div>
            </div>
            <div className={s.field} style={{ marginBottom: 0 }}>
              <span className={s.fieldLabel} id="one-rm-gender-label">성별</span>
              <div className={s.genderRow} role="group" aria-labelledby="one-rm-gender-label">
                <button type="button" aria-pressed={gender === 'male'} className={`${s.genderBtn} ${gender === 'male' ? s.pillActive : ''}`} onClick={() => setGender('male')}>남성</button>
                <button type="button" aria-pressed={gender === 'female'} className={`${s.genderBtn} ${gender === 'female' ? s.pillActive : ''}`} onClick={() => setGender('female')}>여성</button>
              </div>
            </div>
            <div className={s.field} style={{ marginBottom: 0 }}>
              <label className={s.fieldLabel} htmlFor="one-rm-age">연령대</label>
              <select
                id="one-rm-age"
                className={s.select}
                value={ageBand}
                onChange={(e) => setAgeBand(e.target.value as AgeBand)}
              >
                {(Object.keys(AGE_BAND_LABEL) as AgeBand[]).map((k) => (
                  <option key={k} value={k}>{AGE_BAND_LABEL[k]}</option>
                ))}
              </select>
            </div>
          </div>
          {isBodyweight && !validBw ? (
            <div className={s.warnMsg}>맨몸 종목은 체중을 입력해야 1RM을 계산할 수 있어요. 반복 공식은 체중+추가 중량 전체에 적용됩니다.</div>
          ) : (
            <div className={s.rpeHint} style={{ marginTop: 6 }}>
              체중 대비 수준 판정용 (성별·연령대로 보정)
            </div>
          )}
        </div>
      </div>

      {/* 계산 공식·반올림 — 기본값(자동 평균·2.5)이면 접어 둠 */}
      <details className={`ui-opts ${s.opts}`} open={optsOpen} onToggle={(e) => setOptsOpen(e.currentTarget.open)}>
        <summary>
          <span className="ui-optsL">계산 공식 · 반올림</span>
          <span className="ui-optsV"><b>{formulaLabel}</b> · <b>{roundUnit}{unit}</b> 단위</span>
          <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
        </summary>
        <div className="ui-optsBody">
          <div className={s.field} style={{ marginTop: 14 }}>
            <span className={s.fieldLabel} id="one-rm-formula-label">계산 공식</span>
            <div className={s.pillRow} role="group" aria-labelledby="one-rm-formula-label">
              {(['auto', 'epley', 'brzycki', 'lombardi', 'oconner'] as FormulaKey[]).map((k) => {
                const label = k === 'auto' ? '자동 평균' : FORMULA_META.find((f) => f.key === k)?.name ?? k
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={formulaKey === k}
                    className={`${s.pill} ${formulaKey === k ? s.pillActive : ''}`}
                    onClick={() => setFormulaKey(k)}
                  >{label}</button>
                )
              })}
            </div>
          </div>

          <div className={s.field} style={{ marginBottom: 0 }}>
            <span className={s.fieldLabel} id="one-rm-round-label">반올림 단위</span>
            <div className={s.pillRow} role="group" aria-labelledby="one-rm-round-label">
              {[0.5, 1, 2.5, 5].map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={roundUnit === v}
                  className={`${s.pill} ${roundUnit === v ? s.pillActive : ''}`}
                  onClick={() => setRoundUnit(v)}
                >{v}{unit}</button>
              ))}
            </div>
          </div>
        </div>
      </details>

      {oneRMs && (
        <>
          <ResultBand>
            <div className={`${s.hero} ui-receipt`} role="status">
              <p className={s.heroLabel}>{isBodyweight ? '예상 1RM (추가 중량)' : '예상 1RM'}</p>
              <p className={s.heroValue}>약 {isBodyweight ? '+' : ''}<RollingNumber value={fmt(oneRMDisplay, 1)} />{unit}</p>
              <p className={s.heroRange}>
                범위: {fmt(rangeMinDisplay, 1)}~{fmt(rangeMaxDisplay, 1)}{unit} (공식별)
                {' · '}
                <span style={{ color: 'var(--text)' }}>
                  {formulaKey === 'auto' ? '자동 평균' : FORMULA_META.find((f) => f.key === formulaKey)?.name} 기준
                </span>
              </p>
              {validBw && (
                <p className={s.heroBodyweight}>
                  체중 {bodyWeight}kg 기준 <strong>{bwRatio.toFixed(2)}배</strong>
                  {level && <> · 수준 <strong>{level}</strong></>}
                </p>
              )}
            </div>
          </ResultBand>

          <div className={s.card}>
            <span className={s.cardLabel}>공식별 비교</span>
            <table className={s.resultTable}>
              {/* 공식 이름 아래에 특징 한 줄 — 세 칸이던 표의 특징 칸이 휴대폰에서 두세 줄로 꺾이던 것 */}
              <thead>
                <tr>
                  <th scope="col">공식 · 특징</th>
                  <th scope="col" className={s.thRight}>1RM 추정값</th>
                </tr>
              </thead>
              <tbody>
                {FORMULA_META.map((f) => {
                  const val = oneRMs[f.key]
                  const display = dispRound(val, unit, roundUnit)
                  return (
                    <tr key={f.key}>
                      <td className={s.formulaName}>{f.name}<span className={s.cellSub}>{f.note}</span></td>
                      <td className={`${s.formulaVal} ${s.tdRight}`}>{fmt(display, 1)}{unit}</td>
                    </tr>
                  )
                })}
                <tr className={s.rowAccent}>
                  <td className={s.formulaName}>평균<span className={s.cellSub}>4개 공식 평균</span></td>
                  <td className={`${s.formulaVal} ${s.tdRight}`}>{fmt(dispRound(oneRMs.auto, unit, roundUnit), 1)}{unit}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {validBw && adjustedLevels && level && (
            <div className={s.card}>
              <span className={s.cardLabel}>체중 대비 수준 ({gender === 'female' ? '여성' : '남성'} · {AGE_BAND_LABEL[ageBand]})</span>
              <div className={s.levelCard}>
                <div className={s.levelHead}>
                  <span className={s.levelLabel}>{exercise.name}</span>
                  <span>
                    <span className={s.levelValue}>{level}</span>
                    <span className={s.levelRatio} style={{ marginLeft: 8 }}>(체중의 {bwRatio.toFixed(2)}배)</span>
                  </span>
                </div>
                <div className={s.levelBar}>
                  {(() => {
                    const { 초보, 엘리트 } = adjustedLevels
                    const pct = Math.min(100, Math.max(0, ((bwRatio - 초보) / (엘리트 - 초보)) * 100))
                    return <div className={s.levelMarker} style={{ left: `${pct}%` }} />
                  })()}
                </div>
                <div className={s.levelLabels}>
                  <span>초보 ×{adjustedLevels.초보}</span>
                  <span>중급 ×{adjustedLevels.중급}</span>
                  <span>상급 ×{adjustedLevels.상급}</span>
                  <span>엘리트 ×{adjustedLevels.엘리트}</span>
                </div>
              </div>
              <p className={s.levelNote}>여성·고연령일수록 같은 무게가 더 높은 수준으로 평가됩니다.</p>
            </div>
          )}

          <div className={s.card}>
            <span className={s.cardLabel}>진행 추적 (로컬 저장)</span>
            <button type="button" className={s.addRecordBtn} onClick={addRecord}>
              + 오늘 기록 추가 ({exercise.name} · {isBodyweight ? '+' : ''}{fmt(oneRMDisplay, 1)}{unit})
            </button>
            <div className={s.recordsHint}>
              저장된 기록 <strong>{historyCount}개</strong> · <strong>내 기록</strong> 탭에서 진행 그래프를 확인하세요.
            </div>
          </div>
        </>
      )}
    </>
  )
}

function HistoryChart({ history }: { history: HistoryRecord[] }) {
  if (history.length < 2) {
    return (
      <div className={s.historyChart} style={{ fontSize: 14, color: 'var(--muted)', padding: '24px 12px', textAlign: 'center' }}>
        기록이 2개 이상 쌓이면 그래프가 표시됩니다.
      </div>
    )
  }
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date))
  const W = 600, H = 140, padL = 40, padR = 20, padT = 16, padB = 28
  const minV = Math.min(...sorted.map((r) => r.oneRM))
  const maxV = Math.max(...sorted.map((r) => r.oneRM))
  const yMin = minV * 0.95
  const yMax = maxV * 1.05
  const xOf = (i: number) => padL + (i / (sorted.length - 1)) * (W - padL - padR)
  const yOf = (v: number) => padT + (H - padT - padB) - ((v - yMin) / (yMax - yMin)) * (H - padT - padB)

  const pts = sorted.map((r, i) => `${xOf(i)},${yOf(r.oneRM)}`).join(' ')

  return (
    <div className={s.historyChart}>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.historyChartSvg} preserveAspectRatio="xMidYMid meet">
        <line x1={padL} y1={yOf(maxV)} x2={W - padR} y2={yOf(maxV)} stroke="var(--muted)" strokeWidth="1" strokeDasharray="3 3" opacity="0.4" />
        <line x1={padL} y1={yOf(minV)} x2={W - padR} y2={yOf(minV)} stroke="var(--muted)" strokeWidth="1" strokeDasharray="3 3" opacity="0.4" />
        <polyline points={pts} stroke="var(--accent)" strokeWidth="2" fill="none" strokeLinejoin="round" strokeLinecap="round" />
        {sorted.map((r, i) => (
          <circle key={r.id} cx={xOf(i)} cy={yOf(r.oneRM)} r={3} fill="var(--accent)" />
        ))}
        <text x={padL - 4} y={yOf(maxV) + 3} fill="var(--muted)" fontSize="10" textAnchor="end">{fmt(maxV, 0)}</text>
        <text x={padL - 4} y={yOf(minV) + 3} fill="var(--muted)" fontSize="10" textAnchor="end">{fmt(minV, 0)}</text>
        <text x={padL} y={H - 10} fill="var(--muted)" fontSize="10" textAnchor="start">{sorted[0].date.slice(5)}</text>
        <text x={W - padR} y={H - 10} fill="var(--muted)" fontSize="10" textAnchor="end">{sorted[sorted.length - 1].date.slice(5)}</text>
      </svg>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════
   탭 2 — 훈련 중량
   ════════════════════════════════════════════════════════════ */
interface TrainingTabProps {
  oneRMKg: number
  // 맨몸 종목이면 체중(kg) — 처방 중량 = (1RM추가 + 체중) × % − 체중. 바벨 종목은 0
  bodyLoadKg: number
  noBar: boolean
  formulaKey: FormulaKey
  unit: Unit
  setUnit: (u: Unit) => void
  roundUnit: number
  trainingOverride: string
  setTrainingOverride: (v: string) => void
  exercise: Exercise
}

function TrainingTab({ oneRMKg, bodyLoadKg, noBar, formulaKey, unit, setUnit, roundUnit, trainingOverride, setTrainingOverride, exercise }: TrainingTabProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [warmupPct, setWarmupPct] = useState<number>(80)
  const copy = async (text: string, key: string) => {
    try {
      await copyText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 1500)
    } catch { /* ignore */ }
  }

  const hasOneRM = oneRMKg > 0
  const isBw = bodyLoadKg > 0
  // 전체 부하 기준 1RM(맨몸 종목은 체중 포함)
  const totalOneRM = oneRMKg + bodyLoadKg
  // 전체 부하(kg) → 표시 문자열. 맨몸 종목은 체중을 뺀 추가/보조 중량으로 표시
  const loadLabel = (totalKg: number): string => {
    const kg = totalKg - bodyLoadKg
    const v = fmt(dispRound(Math.abs(kg), unit, roundUnit), 1)
    if (!isBw) return `${v}${unit}`
    return kg >= 0 ? `+${v}${unit}` : `보조 ${v}${unit}`
  }

  const warmupSets: WarmupSet[] = useMemo(() => {
    if (!hasOneRM || isBw) return []
    return generateWarmup(oneRMKg, warmupPct, { noBar })
  }, [oneRMKg, warmupPct, hasOneRM, isBw, noBar])

  const restAdvice = useMemo(() => suggestRestForIntensity(warmupPct), [warmupPct])

  const intensityRows = !hasOneRM ? [] :
    INTENSITIES.map((row) => ({ ...row, label: loadLabel((totalOneRM * row.pct) / 100) }))

  // 계산 탭에서 고른 공식의 역산 — 1회는 1RM 그대로(100%)
  const repsRows = !hasOneRM ? [] : [1, 2, 3, 5, 8, 10, 12, 15].map((r) => {
    const wKg = totalOneRM / repFactor(formulaKey, r)
    const pct = Math.round((wKg / totalOneRM) * 100)
    return { reps: r, label: loadLabel(wKg), pct }
  })

  return (
    <>
      <div className={s.card}>
        <label className={s.fieldLabel} htmlFor="one-rm-training-override">1RM 직접 입력 <span className={s.labelSub}>(비우면 계산 탭 값 사용)</span></label>
        <div className={s.weightRow} style={{ marginTop: 6 }}>
          <input
            id="one-rm-training-override"
            type="number"
            inputMode="decimal"
            className={s.input}
            placeholder={hasOneRM ? `${fmt(unit === 'kg' ? oneRMKg : kgToLb(oneRMKg), 1)}${unit} (계산 탭 값)` : '예: 100'}
            value={trainingOverride}
            onChange={(e) => setTrainingOverride(e.target.value)}
          />
          <div className={s.unitToggle} role="group" aria-label="무게 단위">
            <button type="button" aria-pressed={unit === 'kg'} className={`${s.unitBtn} ${unit === 'kg' ? s.unitBtnActive : ''}`} onClick={() => setUnit('kg')}>kg</button>
            <button type="button" aria-pressed={unit === 'lb'} className={`${s.unitBtn} ${unit === 'lb' ? s.unitBtnActive : ''}`} onClick={() => setUnit('lb')}>lb</button>
          </div>
        </div>
        {isBw && (
          <p className={s.rpeHint} style={{ marginTop: 6 }}>
            ※ 맨몸 종목은 1RM을 <strong>추가 중량</strong>으로 입력합니다. 아래 처방 중량은 체중 {fmt(bodyLoadKg, 1)}kg을 포함한 전체 부하의 %에서 체중을 뺀 값이며, &lsquo;보조&rsquo;는 밴드·머신으로 덜어 낼 무게입니다.
          </p>
        )}
      </div>

      {hasOneRM ? (
        <>
          <div className={s.card}>
            <span className={s.cardLabel}>강도별 훈련 중량</span>
            <div>
              {intensityRows.map((row) => {
                const typeClass = row.type === 'strong' ? s.intensityStrong : row.type === 'hyper' ? s.intensityHypertrophy : s.intensityEndurance
                const k = `int-${row.pct}`
                const decl = `${exercise.name} ${row.pct}% · ${row.label} · ${row.reps}`
                return (
                  <div key={row.pct} className={`${s.intensityRow} ${typeClass}`}>
                    <div className={s.intensityPct}>{row.pct}%</div>
                    <div className={s.intensityWt}>{row.label}</div>
                    <div className={s.intensityReps}>{row.reps}</div>
                    <div className={s.intensityPurpose}>{row.purpose}</div>
                    <button
                      type="button"
                      className={`${s.intensityCopy} ${copiedKey === k ? s.intensityCopyDone : ''}`}
                      onClick={() => copy(decl, k)}
                      aria-label="복사"
                    >{copiedKey === k ? '복사됨' : '복사'}</button>
                  </div>
                )
              })}
            </div>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>워밍업 자동 설계</span>
            <div className={s.field}>
              <label className={s.fieldLabel}>본 세트 강도 (%1RM)</label>
              <div className={s.pillRow}>
                {[60, 70, 75, 80, 85, 90, 95].map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={warmupPct === p}
                    className={`${s.pill} ${warmupPct === p ? s.pillActive : ''}`}
                    onClick={() => setWarmupPct(p)}
                  >{p}%</button>
                ))}
              </div>
            </div>
            {warmupSets.length > 0 ? (
              <>
                <table className={s.resultTable}>
                  <thead>
                    <tr>
                      <th scope="col">세트</th>
                      <th scope="col">중량</th>
                      <th scope="col">반복</th>
                      <th scope="col">휴식</th>
                    </tr>
                  </thead>
                  <tbody>
                    {warmupSets.map((w) => {
                      const display = dispRound(w.weightKg, unit, roundUnit)
                      return (
                        <tr key={w.setNumber}>
                          <td className={s.formulaName}><span className={s.nowrap}>{w.setNumber}세트 ({Math.round(w.weightPercent)}%)</span>{w.notes && <span className={s.cellSub}>{w.notes}</span>}</td>
                          <td className={s.formulaVal}>{fmt(display, 1)}{unit}</td>
                          <td className={`${s.formulaNote} ${s.nowrap}`}>×{w.reps}회</td>
                          <td className={`${s.formulaNote} ${s.nowrap}`}>{w.restSec}초</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <div className={s.warmupHint}>
                  본 세트 휴식 권장: <strong>{restAdvice.label}</strong> ({restAdvice.sec}초) — {warmupPct}% 강도 기준
                </div>
              </>
            ) : (
              <div className={s.warmupHint}>
                {isBw
                  ? '맨몸 종목은 맨몸 반복으로 몸을 푼 뒤 추가 중량을 단계적으로 올리세요. 바벨 기준 워밍업 표는 표시하지 않습니다.'
                  : '본 세트가 빈 봉(20kg)보다 가벼워 별도 워밍업 세트가 필요 없습니다. 가벼운 동작 반복으로 몸을 푸세요.'}
              </div>
            )}
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>반복수별 예상 중량</span>
            <table className={s.resultTable}>
              <thead>
                <tr>
                  <th scope="col">목표 반복수</th>
                  <th scope="col">예상 중량</th>
                  <th scope="col">강도</th>
                </tr>
              </thead>
              <tbody>
                {repsRows.map((r) => (
                  <tr key={r.reps}>
                    <td className={s.formulaName}>{r.reps}회</td>
                    <td className={s.formulaVal}>{r.label}</td>
                    <td className={s.formulaNote}>{r.pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>{exercise.name} 프로그램 예시</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(() => {
                const d = (pct: number) => loadLabel(totalOneRM * pct)
                return (
                  <>
                    <div className={s.programCard}>
                      <div className={s.programHead}>근력 중심 (저반복·고중량)</div>
                      <div className={s.programItem}><strong>5×5</strong> @ 80% — {d(0.8)} × 5회 × 5세트</div>
                    </div>
                    <div className={s.programCard}>
                      <div className={s.programHead}>근비대 (중반복)</div>
                      <div className={s.programItem}><strong>4×8~12</strong> @ 70~75% — {d(0.7)}~{d(0.75)} × 8~12회 × 4세트</div>
                    </div>
                    <div className={s.programCard}>
                      <div className={s.programHead}>볼륨/지구력</div>
                      <div className={s.programItem}><strong>3×15</strong> @ 60% — {d(0.6)} × 15회 × 3세트</div>
                    </div>
                  </>
                )
              })()}
            </div>
          </div>
        </>
      ) : (
        <div className={s.card}>
          <p style={{ fontSize: 15, color: 'var(--muted)', lineHeight: 1.7, textAlign: 'center', padding: '20px 0' }}>
            먼저 <strong style={{ color: 'var(--text)' }}>1RM 계산</strong> 탭에서 중량·반복을 입력하거나<br />
            위 입력란에 1RM 값을 직접 입력해주세요.
          </p>
        </div>
      )}
    </>
  )
}

/* ════════════════════════════════════════════════════════════
   탭 3 — 원판 계산
   ════════════════════════════════════════════════════════════ */
interface PlateTabProps {
  targetWeight: string
  setTargetWeight: (v: string) => void
  unit: Unit
  setUnit: (u: Unit) => void
  barWeight: number
  setBarWeight: (v: number) => void
  barCustom: string
  setBarCustom: (v: string) => void
  enabledPlates: Set<number>
  setEnabledPlates: (s: Set<number>) => void
}

function calcPlates(targetKg: number, barKg: number, available: number[]): {
  perSide: number[]
  totalPerSide: number
  achieved: number
  exact: boolean
  alt?: { lower: number; upper: number }
} {
  const perSideTarget = (targetKg - barKg) / 2
  if (perSideTarget < -1e-4) {
    return { perSide: [], totalPerSide: 0, achieved: barKg, exact: Math.abs(targetKg - barKg) < 0.01, alt: undefined }
  }
  if (perSideTarget < 1e-4) {
    return { perSide: [], totalPerSide: 0, achieved: barKg, exact: true, alt: undefined }
  }
  const plates = available.filter((p) => p > 0)
  if (plates.length === 0) {
    return { perSide: [], totalPerSide: 0, achieved: barKg, exact: Math.abs(targetKg - barKg) < 0.01, alt: undefined }
  }

  // 0.25kg 단위 정수 그리드 (1.25=5·0.5=2 등 모두 정수화) — 최소 매수 → 동률 시 최대 원판 최소화(밸런스)
  // greedy(큰 원판부터)가 놓치던 조합(예: 20/15판만으로 70kg→실제 80kg 가능)을 정확히 탐색
  const UNIT = 0.25
  const denom = plates.map((p) => Math.round(p / UNIT))
  const targetU = Math.round(perSideTarget / UNIT)
  const maxDenom = Math.max(...denom)
  const MAXU = targetU + maxDenom
  const dp: { count: number; maxPlate: number; from: number }[] =
    Array.from({ length: MAXU + 1 }, () => ({ count: Infinity, maxPlate: Infinity, from: -1 }))
  dp[0] = { count: 0, maxPlate: 0, from: -1 }
  for (let i = 1; i <= MAXU; i++) {
    for (const d of denom) {
      if (d > i) continue
      const prev = dp[i - d]
      if (prev.count === Infinity) continue
      const count = prev.count + 1
      const maxPlate = Math.max(prev.maxPlate, d)
      if (count < dp[i].count || (count === dp[i].count && maxPlate < dp[i].maxPlate)) {
        dp[i] = { count, maxPlate, from: d }
      }
    }
  }
  const reachable = (i: number) => i >= 0 && i <= MAXU && dp[i].count !== Infinity

  let lowerU = -1
  for (let i = Math.min(targetU, MAXU); i >= 0; i--) { if (reachable(i)) { lowerU = i; break } }
  let upperU = -1
  for (let i = targetU; i <= MAXU; i++) { if (reachable(i)) { upperU = i; break } }

  let chosenU: number
  if (reachable(targetU)) chosenU = targetU
  else if (lowerU < 0) chosenU = upperU
  else if (upperU < 0) chosenU = lowerU
  else chosenU = (targetU - lowerU <= upperU - targetU) ? lowerU : upperU

  const result: number[] = []
  let cur = chosenU
  while (cur > 0 && dp[cur].from > 0) {
    result.push(dp[cur].from * UNIT)
    cur -= dp[cur].from
  }
  result.sort((a, b) => b - a)

  const achievedPerSide = chosenU * UNIT
  const achieved = barKg + achievedPerSide * 2
  const exact = Math.abs(achieved - targetKg) < 0.01

  let alt: { lower: number; upper: number } | undefined
  if (!exact) {
    alt = {
      lower: lowerU >= 0 ? barKg + lowerU * UNIT * 2 : barKg,
      upper: upperU >= 0 ? barKg + upperU * UNIT * 2 : achieved,
    }
  }

  return { perSide: result, totalPerSide: achievedPerSide, achieved, exact, alt }
}

const PLATE_TARGET_MAX_KG = 1000 // 원판 계산 목표 상한 — 실제 바벨 중량보다 넉넉한 값(DP 배열 폭주 방지용)

function PlateTab({
  targetWeight, setTargetWeight, unit, setUnit,
  barWeight, setBarWeight, barCustom, setBarCustom,
  enabledPlates, setEnabledPlates,
}: PlateTabProps) {
  // 상한 클램프: calcPlates의 DP 배열 길이가 목표 무게에 비례 → 비정상적으로 큰 값은 탭 멈춤·RangeError로 이어짐
  const targetOverLimit = useMemo(() => {
    const v = parseFloat(targetWeight)
    return isFinite(v) && (unit === 'kg' ? v : lbToKg(v)) > PLATE_TARGET_MAX_KG
  }, [targetWeight, unit])
  const targetKg = useMemo(() => {
    const v = parseFloat(targetWeight)
    if (!isFinite(v) || v <= 0) return 0
    const kg = unit === 'kg' ? v : lbToKg(v)
    return kg > PLATE_TARGET_MAX_KG ? 0 : kg
  }, [targetWeight, unit])

  const actualBarKg = useMemo(() => {
    if (barWeight > 0) return barWeight
    const v = parseFloat(barCustom)
    if (!isFinite(v) || v <= 0) return 0
    return unit === 'kg' ? v : lbToKg(v)
  }, [barWeight, barCustom, unit])

  const available = Array.from(enabledPlates).sort((a, b) => b - a)

  const result = useMemo(() => {
    if (targetKg <= 0 || actualBarKg <= 0) return null
    return calcPlates(targetKg, actualBarKg, available)
  }, [targetKg, actualBarKg, available])

  const togglePlate = (p: number) => {
    const next = new Set(enabledPlates)
    if (next.has(p)) next.delete(p)
    else next.add(p)
    setEnabledPlates(next)
  }

  // 원판 집계
  const plateCounts = useMemo(() => {
    if (!result) return []
    const map = new Map<number, number>()
    for (const p of result.perSide) map.set(p, (map.get(p) ?? 0) + 1)
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0])
  }, [result])

  const displayWeight = (kg: number) => unit === 'kg' ? fmt(kg, 1) : fmt(kgToLb(kg), 1)
  const [platesOpen, setPlatesOpen] = useState(false)

  return (
    <>
      <div className={s.card}>
        <div className={s.field}>
          <label className={s.fieldLabel} htmlFor="one-rm-plate-target">목표 중량</label>
          <div className={s.weightRow}>
            <input id="one-rm-plate-target" type="number" inputMode="decimal" className={s.input} value={targetWeight} min={0} onChange={(e) => setTargetWeight(e.target.value)} />
            <div className={s.unitToggle} role="group" aria-label="무게 단위">
              <button type="button" aria-pressed={unit === 'kg'} className={`${s.unitBtn} ${unit === 'kg' ? s.unitBtnActive : ''}`} onClick={() => setUnit('kg')}>kg</button>
              <button type="button" aria-pressed={unit === 'lb'} className={`${s.unitBtn} ${unit === 'lb' ? s.unitBtnActive : ''}`} onClick={() => setUnit('lb')}>lb</button>
            </div>
          </div>
          {targetOverLimit && (
            <div className={s.warnMsg}>목표 중량은 {unit === 'kg' ? `${PLATE_TARGET_MAX_KG.toLocaleString('ko-KR')}kg` : `${Math.floor(kgToLb(PLATE_TARGET_MAX_KG)).toLocaleString('ko-KR')}lb`} 이하로 입력하세요.</div>
          )}
        </div>

        <div className={s.field} style={{ marginBottom: 0 }}>
          <span className={s.fieldLabel} id="one-rm-bar-label">바벨 종류</span>
          <div className={s.barGrid} role="group" aria-labelledby="one-rm-bar-label">
            {[
              { v: 20, label: '올림픽 (20kg)' },
              { v: 15, label: '여성용 (15kg)' },
              { v: 10, label: '이지바 (10kg)' },
              { v: 0,  label: '직접 입력' },
            ].map((b) => (
              <button
                key={b.v}
                type="button"
                aria-pressed={barWeight === b.v}
                className={`${s.pill} ${barWeight === b.v ? s.pillActive : ''}`}
                onClick={() => setBarWeight(b.v)}
              >{b.label}</button>
            ))}
          </div>
          {barWeight === 0 && (
            <input
              type="number"
              inputMode="decimal"
              className={s.input}
              style={{ marginTop: 8 }}
              placeholder={`바벨 무게 (${unit})`}
              aria-label={`바벨 무게 직접 입력 (${unit})`}
              value={barCustom}
              onChange={(e) => setBarCustom(e.target.value)}
            />
          )}
        </div>

      </div>

      {/* 사용 가능 원판 — 기본은 8종 모두라 접어 둠 */}
      <details className={`ui-opts ${s.opts}`} open={platesOpen} onToggle={(e) => setPlatesOpen(e.currentTarget.open)}>
        <summary>
          <span className="ui-optsL">사용 가능 원판</span>
          <span className="ui-optsV">{enabledPlates.size === DEFAULT_PLATES.length ? <><b>8종 모두</b> (25~0.5kg)</> : enabledPlates.size === 0 ? <b>고른 원판 없음</b> : <><b>{available.length}종</b> ({available.join('·')}kg)</>}</span>
          <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
        </summary>
        <div className="ui-optsBody">
          <div className={s.plateGrid} style={{ marginTop: 14 }}>
            {DEFAULT_PLATES.map((p) => (
              <div
                key={p}
                className={`${s.plateCheck} ${enabledPlates.has(p) ? s.plateCheckActive : ''}`}
                onClick={() => togglePlate(p)}
                role="button"
                aria-pressed={enabledPlates.has(p)}
                aria-label={`${p}kg 원판 ${enabledPlates.has(p) ? '사용' : '미사용'}`}
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePlate(p) } }}
              >{p}kg</div>
            ))}
          </div>
        </div>
      </details>

      {result && (
        <ResultBand>
        <div className={`${s.card} ui-receipt`} role="status">
          <span className={s.cardLabel}>원판 조합</span>

          <div className={s.plateResult}>
            <p className={s.plateResultLabel}>목표 {displayWeight(targetKg)}{unit} · 바 {displayWeight(actualBarKg)}{unit}</p>
            <p className={s.plateResultValue}>양쪽 각 <RollingNumber value={displayWeight(result.totalPerSide)} />{unit}</p>
            <p className={s.plateResultSub}>실제 합계: {displayWeight(result.achieved)}{unit}</p>
          </div>

          {result.perSide.length > 0 ? (
            <>
              <div className={s.plateListCard}>
                <strong>한쪽 원판 조합:</strong>
                {' '}
                {plateCounts.map(([p, c], i) => (
                  <span key={p}>
                    {i > 0 && ' + '}
                    {p}kg × {c}
                  </span>
                ))}
                {' = '}
                <strong>{displayWeight(result.totalPerSide)}{unit}</strong>
                <br />
                <span style={{ color: 'var(--muted)', fontSize: 14 }}>
                  → 전체 {displayWeight(actualBarKg)} + ({displayWeight(result.totalPerSide)} × 2) = <strong>{displayWeight(result.achieved)}{unit}</strong>
                  {result.exact ? ' ✓' : ' (근사)'}
                </span>
              </div>

              <div style={{ height: 12 }} />
              <PlateViz barKg={actualBarKg} perSide={result.perSide} />
            </>
          ) : available.length === 0 && targetKg > actualBarKg + 0.01 ? (
            <div className={s.plateError}>
              <strong>사용 가능 원판을 하나 이상 선택하세요.</strong>
            </div>
          ) : targetKg <= actualBarKg + 0.01 ? (
            <div className={s.plateError}>
              <strong>바 무게 이하의 목표는 원판이 필요 없습니다.</strong>
            </div>
          ) : null}

          {!result.exact && result.alt && available.length > 0 && (
            <div className={s.plateError} style={{ marginTop: 10 }}>
              선택한 원판으로 정확히 {displayWeight(targetKg)}{unit}을 만들 수 없습니다.<br />
              가능한 가장 가까운 중량: <strong>{displayWeight(result.alt.lower)}{unit}</strong>
              {result.alt.upper > result.alt.lower && <> 또는 <strong>{displayWeight(result.alt.upper)}{unit}</strong></>}
            </div>
          )}
        </div>
        </ResultBand>
      )}
    </>
  )
}

function PlateViz({ barKg, perSide }: { barKg: number; perSide: number[] }) {
  // perSide: 큰 → 작은 순으로 정렬된 원판 목록 (한쪽)
  const plates = [...perSide].sort((a, b) => b - a)

  const W = 520, H = 140
  const centerY = H / 2
  const barHeight = 12
  const barLen = W - 40
  const barLeft = 20

  // 원판 크기 설정
  const plateHeight = (p: number) => {
    // 25kg 가장 높음(100), 0.5kg 가장 낮음(40)
    const max = 100, min = 40
    const pMax = 25, pMin = 0.5
    return min + ((p - pMin) / (pMax - pMin)) * (max - min)
  }
  const plateWidth = 12

  // 슬리브 길이 확보 위해 한쪽에 최대 10개 원판
  const maxPerSide = Math.min(plates.length, 10)

  return (
    <div className={s.plateViz}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 520, height: H }}>
        {/* 바벨 봉 */}
        <rect x={barLeft} y={centerY - barHeight / 2} width={barLen} height={barHeight} fill="#888" rx="2" />
        {/* 중앙 그립 영역 (약간 어둡게) */}
        <rect x={W / 2 - 50} y={centerY - barHeight / 2 - 2} width="100" height={barHeight + 4} fill="#666" rx="2" />

        {/* 바벨 칼라 (양쪽) */}
        {[true, false].map((isLeft) => {
          const collarX = isLeft ? barLeft + (barLen / 2 - 60) : barLeft + (barLen / 2 + 56)
          return (
            <rect
              key={isLeft ? 'L' : 'R'}
              x={collarX}
              y={centerY - barHeight / 2 - 4}
              width="4"
              height={barHeight + 8}
              fill="#444"
            />
          )
        })}

        {/* 양쪽 원판 */}
        {[true, false].map((isLeft) => {
          let cursor = isLeft
            ? (W / 2 - 64 - plateWidth)  // 왼쪽: 안쪽 → 바깥쪽
            : (W / 2 + 64)               // 오른쪽: 안쪽 → 바깥쪽
          const dir = isLeft ? -1 : 1
          return plates.slice(0, maxPerSide).map((p, i) => {
            const h = plateHeight(p)
            const x = cursor
            cursor += dir * plateWidth
            const color = PLATE_COLORS[p] ?? '#888'
            return (
              <rect
                key={`${isLeft ? 'L' : 'R'}-${i}`}
                x={x}
                y={centerY - h / 2}
                width={plateWidth - 2}
                height={h}
                fill={color}
                stroke="rgba(0,0,0,0.3)"
                strokeWidth="0.5"
                rx="1"
              />
            )
          })
        })}

        {/* 라벨 */}
        <text x={W / 2} y={H - 10} fill="var(--muted)" fontSize="11" textAnchor="middle">
          바 {fmt(barKg, 0)}kg
        </text>
      </svg>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════
   탭 4 — 내 기록
   ════════════════════════════════════════════════════════════ */
interface RecordsTabProps {
  history: HistoryRecord[]
  setHistory: React.Dispatch<React.SetStateAction<HistoryRecord[]>>
  mounted: boolean
}

function RecordsTab({ history, setHistory, mounted }: RecordsTabProps) {
  const [filterKey, setFilterKey] = useState<string>('all')

  const exerciseKeys = useMemo(() => {
    const set = new Set(history.map((h) => h.exerciseKey))
    return Array.from(set)
  }, [history])

  const filtered = useMemo(() => {
    if (filterKey === 'all') return history
    return history.filter((h) => h.exerciseKey === filterKey)
  }, [history, filterKey])

  const stats = useMemo(() => {
    if (filtered.length === 0) return null
    const max = Math.max(...filtered.map((r) => r.oneRM))
    // 변화량은 같은 종목끼리만 의미 있음 — 여러 종목 혼합('전체') 시 비교 무의미
    const sameExercise = new Set(filtered.map((r) => r.exerciseKey)).size === 1
    const sorted = [...filtered].sort((a, b) => a.date.localeCompare(b.date))
    const diff = sameExercise ? sorted[sorted.length - 1].oneRM - sorted[0].oneRM : null
    return { max, diff, count: filtered.length, sameExercise }
  }, [filtered])

  if (!mounted) {
    return (
      <div className={s.card}>
        <p className={s.recordsEmpty}>로딩 중…</p>
      </div>
    )
  }

  if (history.length === 0) {
    return (
      <div className={s.card}>
        <p className={s.recordsEmpty}>
          아직 저장된 기록이 없습니다.<br />
          <strong style={{ color: 'var(--text)' }}>1RM 계산</strong> 탭에서 결과를 계산한 뒤 <strong style={{ color: 'var(--text)' }}>+ 오늘 기록 추가</strong> 버튼을 눌러주세요.<br />
          <span style={{ fontSize: 14 }}>※ 기록은 이 브라우저(localStorage)에만 저장됩니다.</span>
        </p>
      </div>
    )
  }

  return (
    <>
      <div className={s.card}>
        <span className={s.cardLabel}>운동 필터</span>
        <div className={s.pillRow}>
          <button
            type="button"
            aria-pressed={filterKey === 'all'}
            className={`${s.pill} ${filterKey === 'all' ? s.pillActive : ''}`}
            onClick={() => setFilterKey('all')}
          >전체</button>
          {exerciseKeys.map((k) => {
            const ex = EXERCISES.find((e) => e.key === k)
            return (
              <button
                key={k}
                type="button"
                aria-pressed={filterKey === k}
                className={`${s.pill} ${filterKey === k ? s.pillActive : ''}`}
                onClick={() => setFilterKey(k)}
              >{ex?.name ?? k}</button>
            )
          })}
        </div>
      </div>

      {stats && (
        <div className={s.statsGrid}>
          <div className={s.statCard}>
            <span className={s.statLabel}>기록 수</span>
            <span className={s.statValue}>{stats.count}회</span>
          </div>
          <div className={s.statCard}>
            <span className={s.statLabel}>최고 1RM</span>
            <span className={s.statValue}>{fmt(stats.max, 0)}kg</span>
          </div>
          <div className={s.statCard}>
            <span className={s.statLabel}>변화량{stats.diff === null ? ' (종목별)' : ''}</span>
            {stats.diff === null ? (
              <span className={s.statValue} style={{ fontSize: 15, color: 'var(--muted)' }}>종목 선택 시</span>
            ) : (
              <span className={`${s.statValue} ${stats.diff > 0 ? s.statUp : stats.diff < 0 ? s.statDown : ''}`}>
                {stats.diff > 0 ? '+' : ''}{fmt(stats.diff, 1)}kg
              </span>
            )}
          </div>
        </div>
      )}

      {filtered.length >= 1 && (
        <div className={s.card}>
          <span className={s.cardLabel}>진행 그래프</span>
          <HistoryChart history={filtered} />
          {stats && !stats.sameExercise && (
            <p className={s.recordsHint} style={{ marginTop: 8 }}>
              ※ 여러 종목이 섞여 있습니다 — 위 <strong>운동 필터</strong>에서 한 종목을 선택하면 단일 추세선으로 볼 수 있어요.
            </p>
          )}
        </div>
      )}

      <div className={s.card}>
        <span className={s.cardLabel}>전체 기록</span>
        <div className={s.historyList}>
          {filtered.slice().reverse().map((rec, idx, arr) => {
            const prev = arr.slice(idx + 1).find((h) => h.exerciseKey === rec.exerciseKey)
            const diff = prev ? rec.oneRM - prev.oneRM : 0
            const diffClass = diff > 0 ? s.historyDiffUp : diff < 0 ? s.historyDiffDown : s.historyDiffSame
            const diffText = prev ? (diff > 0 ? `+${fmt(diff, 1)}` : diff < 0 ? fmt(diff, 1) : '±0') : '—'
            return (
              <div key={rec.id} className={s.historyItem}>
                <span className={s.historyDate}>{rec.date}</span>
                <span className={s.historyEx}>{rec.exerciseName}</span>
                <span className={s.historyVal}>{fmt(rec.oneRM, 0)}kg</span>
                <span className={`${s.historyDiff} ${diffClass}`}>{diffText}</span>
                <button
                  type="button"
                  className={s.historyRemove}
                  onClick={() => setHistory((p) => p.filter((h) => h.id !== rec.id))}
                  aria-label="기록 삭제"
                >✕</button>
              </div>
            )
          })}
        </div>
        {history.length > 0 && (
          <button
            type="button"
            className={s.clearBtn}
            onClick={() => {
              if (confirm('모든 기록을 삭제하시겠습니까?')) setHistory([])
            }}
          >전체 기록 삭제</button>
        )}
      </div>
    </>
  )
}
