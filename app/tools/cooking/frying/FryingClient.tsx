'use client'

import Disclaimer from '@/components/Disclaimer'
import ResultBand from '@/components/ResultBand'
import { useState, useMemo, useEffect, useRef } from 'react'
import styles from './frying.module.css'

// prefers-reduced-motion 사용자는 스크롤 애니메이션 대신 즉시 이동
function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// ── Types & data ──────────────────────────────────────
type ColorTarget = 'light-yellow' | 'golden' | 'near-dark'
type SecondFry = 'recommended' | 'optional' | 'unnecessary'

interface FryingData {
  key: string
  name: string
  oilTemp: { min: number; max: number }
  time1: { min: number; max: number }
  time2: { min: number; max: number } | null
  secondFry: SecondFry
  targetColor: ColorTarget
  interiorCheck: boolean
  tip: string
  colorGuide: string
  airfryer: { temp: number; timeMinMin: number; timeMinMax: number }
}

const FRYING_DATA: FryingData[] = [
  { key: 'frenchFry',   name: '감자튀김',   oilTemp: { min: 160, max: 170 }, time1: { min: 180, max: 240 }, time2: { min: 60, max: 90 },
    secondFry: 'recommended', targetColor: 'golden', interiorCheck: false,
    tip: '1차 160°C에서 속까지 익히고, 2차 180°C에서 1분~1분 30초 겉면 바삭하게. 2차 튀김 후 소금은 즉시 뿌리기.',
    colorGuide: '2차 후 밝은 황금색이 목표. 진갈색은 과튀김.',
    airfryer: { temp: 200, timeMinMin: 15, timeMinMax: 20 } },
  { key: 'shrimp',      name: '새우튀김',   oilTemp: { min: 170, max: 180 }, time1: { min: 90, max: 150 }, time2: null,
    secondFry: 'unnecessary', targetColor: 'golden', interiorCheck: false,
    tip: '새우는 익으면 빠르게 수분이 날아가 질겨짐. 황금색 되면 즉시 꺼내기. 오래 튀기지 않는 것이 핵심.',
    colorGuide: '옅은 황금색 도달 즉시 완성. 진갈색은 과튀김.',
    airfryer: { temp: 190, timeMinMin: 8, timeMinMax: 10 } },
  { key: 'porkCutlet',  name: '돈까스',     oilTemp: { min: 160, max: 180 }, time1: { min: 240, max: 360 }, time2: { min: 60, max: 120 },
    secondFry: 'optional', targetColor: 'near-dark', interiorCheck: true,
    tip: '중온(160~165°C)으로 먼저 속까지 익힌 후, 마지막 1분 고온(180°C)으로 겉 바삭하게. 두꺼운 고기는 반드시 충분한 시간 확보.',
    colorGuide: '노릇노릇~진갈색 직전이 목표. 내부를 잘라 분홍기 없음 확인 필수.',
    airfryer: { temp: 180, timeMinMin: 12, timeMinMax: 15 } },
  { key: 'chicken',     name: '치킨',       oilTemp: { min: 160, max: 175 }, time1: { min: 720, max: 900 }, time2: { min: 120, max: 180 },
    secondFry: 'recommended', targetColor: 'golden', interiorCheck: true,
    tip: '가장 두꺼운 부위 기준으로 시간 설정. 뼈 있는 부위는 시간 추가. 내부 온도 75°C 이상 반드시 확인. 조각마다 크기가 다르면 따로 튀기기.',
    colorGuide: '황금색~진갈색 직전. 내부 육즙이 투명하게 나오면 완성.',
    airfryer: { temp: 180, timeMinMin: 20, timeMinMax: 25 } },
  { key: 'squid',       name: '오징어튀김', oilTemp: { min: 175, max: 185 }, time1: { min: 60, max: 120 }, time2: null,
    secondFry: 'unnecessary', targetColor: 'light-yellow', interiorCheck: false,
    tip: '오래 튀기면 질겨지고 수분 손실. 1~2분이면 충분. 반투명에서 불투명으로 바뀌면 완성. 고온에서 빠르게 튀기는 것이 핵심.',
    colorGuide: '옅은 노란색~밝은 황금색. 튀김옷이 하얗게 되면 완성.',
    airfryer: { temp: 190, timeMinMin: 6, timeMinMax: 9 } },
  { key: 'sweetPotato', name: '고구마튀김', oilTemp: { min: 160, max: 175 }, time1: { min: 180, max: 300 }, time2: null,
    secondFry: 'optional', targetColor: 'golden', interiorCheck: false,
    tip: '고구마는 당분이 많아 빠르게 탐. 중저온에서 천천히 익히는 것이 핵심. 젓가락이 쑥 들어가면 완성.',
    colorGuide: '황금색이 목표. 당분 때문에 탈 수 있으니 온도 주의.',
    airfryer: { temp: 180, timeMinMin: 15, timeMinMax: 20 } },
  { key: 'dumpling',    name: '만두',       oilTemp: { min: 165, max: 180 }, time1: { min: 240, max: 360 }, time2: null,
    secondFry: 'unnecessary', targetColor: 'golden', interiorCheck: true,
    tip: '냉동 만두는 과밀하게 넣으면 기름 온도 급락. 한 번에 5~6개 이내 권장. 터짐 방지를 위해 약간 해동 후 넣는 것도 좋음.',
    colorGuide: '황금갈색이 목표. 피가 기포 형성하면 속이 익는 신호.',
    airfryer: { temp: 180, timeMinMin: 10, timeMinMax: 12 } },
  { key: 'kimMali',     name: '김말이',     oilTemp: { min: 170, max: 180 }, time1: { min: 120, max: 180 }, time2: null,
    secondFry: 'unnecessary', targetColor: 'golden', interiorCheck: false,
    tip: '김이 타기 쉬우니 온도 조절 주의. 굴려가며 고르게 튀기기. 고온에서 빠르게 완성.',
    colorGuide: '황금갈색. 김이 검게 타지 않도록 주의.',
    airfryer: { temp: 180, timeMinMin: 7, timeMinMax: 10 } },
  { key: 'eggplant',    name: '가지튀김',   oilTemp: { min: 170, max: 180 }, time1: { min: 90, max: 150 }, time2: null,
    secondFry: 'unnecessary', targetColor: 'light-yellow', interiorCheck: false,
    tip: '가지는 기름 흡수가 많음. 과도한 기름 흡수 방지를 위해 고온에서 빠르게. 소금에 절여 수분 제거 후 튀기면 덜 기름짐.',
    colorGuide: '옅은 황금색이면 완성. 부드럽게 익은 상태가 목표.',
    airfryer: { temp: 190, timeMinMin: 6, timeMinMax: 9 } },
  { key: 'fish',        name: '생선튀김',   oilTemp: { min: 170, max: 185 }, time1: { min: 180, max: 300 }, time2: null,
    secondFry: 'optional', targetColor: 'golden', interiorCheck: true,
    tip: '생선살이 쉽게 부서지므로 터너로 조심히 다루기. 뒤집을 때 한 번만. 살이 불투명해지면 속이 익은 신호.',
    colorGuide: '황금갈색. 튀김옷 전체가 황금색이면 속도 익은 상태.',
    airfryer: { temp: 185, timeMinMin: 10, timeMinMax: 14 } },
]

type StateK = 'fresh' | 'fridge' | 'frozen'
type ThickK = 'thin' | 'medium' | 'thick'
type BatterK = 'none' | 'thin' | 'medium' | 'thick'
type QtyK = 'small' | 'medium' | 'large'

const STATE_F: Record<StateK, number> = { fresh: 1.0, fridge: 1.15, frozen: 1.4 }
const THICK_F: Record<ThickK, number> = { thin: 0.8, medium: 1.0, thick: 1.3 }
const BATTER_F: Record<BatterK, number> = { none: 0.85, thin: 0.95, medium: 1.0, thick: 1.2 }
const QTY_F: Record<QtyK, number> = { small: 0.95, medium: 1.0, large: 1.25 }

// ── Utils ──────────────────────────────────────
function fmtSec(sec: number): string {
  // 전체 초를 먼저 반올림 — 359.7초가 '5분 60초'가 되지 않도록
  const total = Math.round(sec)
  const m = Math.floor(total / 60)
  const s = total % 60
  if (m === 0) return `${s}초`
  if (s === 0) return `${m}분`
  return `${m}분 ${s}초`
}

function fmtTimerSec(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function tempFactor(actual: number, baseMid: number): number {
  const f = 1 - (actual - baseMid) * 0.015
  return Math.max(0.5, Math.min(2.0, f))
}

function colorMarkerPos(t: ColorTarget): number {
  // 0~100%
  if (t === 'light-yellow') return 28
  if (t === 'golden')       return 55
  return 82
}

function colorLabel(t: ColorTarget): string {
  if (t === 'light-yellow') return '옅은 노란색'
  if (t === 'golden')       return '황금색'
  return '진갈색 직전'
}

function secondFryLabel(s: SecondFry): string {
  if (s === 'recommended') return '필수·권장'
  if (s === 'optional')    return '선택'
  return '불필요'
}

// ── Component ──────────────────────────────────────
export default function FryingClient() {
  const [selected, setSelected] = useState<string[]>(['porkCutlet'])
  const [state, setState] = useState<StateK>('fresh')
  const [thick, setThick] = useState<ThickK>('medium')
  const [batter, setBatter] = useState<BatterK>('medium')
  const [oilTemp, setOilTemp] = useState<number>(180)
  const [customTemp, setCustomTemp] = useState('')
  const [qty, setQty] = useState<QtyK>('medium')
  const [showAir, setShowAir] = useState(true)
  const [showTimer, setShowTimer] = useState(true)
  const [timerSec, setTimerSec] = useState<number>(0)
  const [timerTotal, setTimerTotal] = useState<number>(0)
  const [timerRunning, setTimerRunning] = useState(false)
  const [timerDone, setTimerDone] = useState(false)
  const [timerSecond, setTimerSecond] = useState<SecondFry | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const toggleIng = (k: string) => {
    setSelected(prev => prev.includes(k)
      ? prev.filter(x => x !== k)
      : [...prev, k])
  }

  const selectedData = useMemo(
    () => FRYING_DATA.filter(d => selected.includes(d.key)),
    [selected]
  )

  // Calculate adjusted times per ingredient
  const adjustedFactor = STATE_F[state] * THICK_F[thick] * BATTER_F[batter] * QTY_F[qty]

  // Recommended oil temp: from first selected (or union range)
  const recTemp = useMemo(() => {
    if (!selectedData.length) return null
    // 교집합: 모든 재료에 공통으로 적합한 온도 구간
    const interMin = Math.max(...selectedData.map(d => d.oilTemp.min))
    const interMax = Math.min(...selectedData.map(d => d.oilTemp.max))
    if (interMin <= interMax) return { min: interMin, max: interMax, conflict: false }
    // 겹치는 온도가 없음 → 합집합 범위 + 충돌 표시 (재료별로 나눠 튀김 권장)
    const uniMin = Math.min(...selectedData.map(d => d.oilTemp.min))
    const uniMax = Math.max(...selectedData.map(d => d.oilTemp.max))
    return { min: uniMin, max: uniMax, conflict: true }
  }, [selectedData])

  const tempOutOfRange = recTemp && (oilTemp < recTemp.min - 5 || oilTemp > recTemp.max + 5)

  // Timer
  useEffect(() => {
    if (!timerRunning) return
    intervalRef.current = setInterval(() => {
      setTimerSec(s => {
        if (s <= 1) {
          setTimerRunning(false)
          setTimerDone(true)
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [timerRunning])

  const startTimerFor = (seconds: number, secondFry: SecondFry) => {
    setTimerTotal(seconds)
    setTimerSec(seconds)
    setTimerDone(false)
    setTimerRunning(true)
    setTimerSecond(secondFry)
    // scroll to timer
    setTimeout(() => {
      document.getElementById('frying-timer')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' })
    }, 100)
  }

  const toggleTimer = () => setTimerRunning(r => !r)
  const resetTimer = () => {
    setTimerRunning(false)
    setTimerSec(timerTotal)
    setTimerDone(false)
  }

  return (
    <div className={styles.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="safety"
        related={[
          { href: '/tools/cooking/recipe', label: '레시피 비율 계산기' },
          { href: '/tools/cooking/egg-timer', label: '계란 삶는 시간' },
          { href: '/tools/cooking/microwave', label: '전자레인지 환산' }
        ]}
      >
        튀김 시간·온도는 재료 두께·기름 양·화력에 따라 달라지는 <strong>참고용 가이드</strong>입니다. <strong>기름 과열은 화재 위험</strong>이 크니 조리 중 자리를 비우지 마시고, 기름에 불이 붙으면 물을 붓지 말고 뚜껑을 덮어 산소를 차단하세요. 어린이·반려동물 접근에 주의하세요.
      </Disclaimer>

      {/* 입력 카드 한 장 — 재료(한 줄 칩) → 상태·두께·튀김옷(이름표 왼쪽 줄) → 기름 온도 → 넣는 양. 결과 표시 옵션은 결과 뒤 */}
      <div className={`${styles.card} ${styles.inCard}`}>
        <div className={styles.secHead}>
          <span className={styles.secLabel} id="fry-lbl-ing">재료 선택</span>
          <span className={styles.secHint}>복수 선택 가능</span>
        </div>
        <div className={styles.ingGrid} role="group" aria-labelledby="fry-lbl-ing">
          {FRYING_DATA.map((d) => {
            const active = selected.includes(d.key)
            const badgeNum = active ? selected.indexOf(d.key) + 1 : 0
            return (
              <button key={d.key} type="button" aria-pressed={active}
                className={`${styles.ingBtn} ${active ? styles.ingActive : ''}`}
                onClick={() => toggleIng(d.key)}>
                <span className={styles.ingName}>{d.name}</span>
                {active && selected.length > 1 && (
                  <span className={styles.ingBadge}>{badgeNum}</span>
                )}
              </button>
            )
          })}
        </div>
        {selected.length > 1 && (
          <p className={styles.cardSub}>
            ✓ {selected.length}개 재료 선택됨 — 각 재료별로 결과 카드가 표시됩니다.
          </p>
        )}

        <div className={`${styles.sec} ${styles.lineGrid}`}>
          <span className={styles.lineLabel} id="fry-lbl-state">재료 상태</span>
          <div className={styles.chipRow} role="group" aria-labelledby="fry-lbl-state">
            {[
              { k: 'fresh',  label: '생재료', cls: styles.stateFresh },
              { k: 'fridge', label: '냉장',   cls: styles.stateFridge },
              { k: 'frozen', label: '냉동',   cls: styles.stateFrozen },
            ].map(s => (
              <button key={s.k} type="button" aria-pressed={state === s.k}
                className={`${styles.condBtn} ${s.cls} ${state === s.k ? styles.condActive : ''}`}
                onClick={() => setState(s.k as StateK)}>
                {s.label}
              </button>
            ))}
          </div>

          <span className={styles.lineLabel} id="fry-lbl-thick">크기·두께</span>
          <div className={styles.chipRow} role="group" aria-labelledby="fry-lbl-thick">
            {[
              { k: 'thin',   label: '얇음' },
              { k: 'medium', label: '보통' },
              { k: 'thick',  label: '두꺼움' },
            ].map(t => (
              <button key={t.k} type="button" aria-pressed={thick === t.k}
                className={`${styles.condBtn} ${thick === t.k ? styles.condActive : ''}`}
                onClick={() => setThick(t.k as ThickK)}>
                {t.label}
              </button>
            ))}
          </div>

          <span className={styles.lineLabel} id="fry-lbl-batter">튀김옷</span>
          <div className={styles.chipRow} role="group" aria-labelledby="fry-lbl-batter">
            {[
              { k: 'none',   label: '없음' },
              { k: 'thin',   label: '얇음' },
              { k: 'medium', label: '보통' },
              { k: 'thick',  label: '두꺼움' },
            ].map(b => (
              <button key={b.k} type="button" aria-pressed={batter === b.k}
                className={`${styles.condBtn} ${batter === b.k ? styles.condActive : ''}`}
                onClick={() => setBatter(b.k as BatterK)}>
                {b.label}
              </button>
            ))}
          </div>
        </div>
        {state === 'frozen' && (
          <div className={styles.warnNote}>
            냉동 상태에서 바로 튀기면 기름 온도가 급격히 낮아질 수 있습니다. 시간 +30~40% 보정 또는 해동 후 튀김 권장.
          </div>
        )}
        {batter === 'thick' && (
          <p className={styles.cardSub}>두꺼운 튀김옷은 속까지 열이 느리게 전달됩니다. 시간 +20% 보정.</p>
        )}

        <div className={styles.sec}>
          <div className={styles.secHead}>
            <span className={styles.secLabel} id="fry-lbl-temp">기름 온도</span>
            {recTemp && (
              <span className={styles.recBadge}>
                {recTemp.conflict ? '재료별 권장 온도 상이' : `권장 ${recTemp.min}~${recTemp.max}°C`}
              </span>
            )}
          </div>
          <div className={styles.chipRow} role="group" aria-labelledby="fry-lbl-temp">
            {[160, 170, 180, 190].map(t => {
              const isRec = recTemp && !recTemp.conflict && t >= recTemp.min && t <= recTemp.max
              return (
                <button key={t} type="button" aria-pressed={oilTemp === t}
                  className={`${styles.condBtn} ${styles.tempBtn} ${styles['temp' + t]} ${oilTemp === t ? styles.condActive : ''} ${isRec ? styles.tempRecBorder : ''}`}
                  onClick={() => { setOilTemp(t); setCustomTemp('') }}>
                  {t}°C
                </button>
              )
            })}
          </div>
          {recTemp?.conflict && (
            <div className={styles.warnNote}>
              선택한 재료들의 권장 기름 온도가 서로 겹치지 않습니다. 함께 튀기기 어려우니 재료별로 나눠 튀기는 것을 권장합니다.
            </div>
          )}
          <div className={styles.customTempRow}>
            <input
              type="number" inputMode="decimal"
              className={styles.customTempInput}
              aria-label="기름 온도 직접 입력 (°C)"
              placeholder="직접 입력"
              value={customTemp}
              min={100} max={220} step={1}
              onChange={e => {
                setCustomTemp(e.target.value)
                const v = parseInt(e.target.value, 10)
                if (!isNaN(v) && v >= 100 && v <= 220) setOilTemp(v)
              }} />
            <span style={{ fontSize: 15, color: 'var(--muted)' }}>°C</span>
          </div>
          {tempOutOfRange && (
            <div className={styles.warnNote}>
              선택한 재료 권장 온도 범위를 벗어납니다. {oilTemp < (recTemp?.min ?? 0) ? '속이 덜 익거나 기름 흡수 증가' : '겉이 타고 속이 덜 익을 위험'} 주의.
            </div>
          )}
        </div>

        <div className={styles.sec}>
          <span className={styles.secLabel} id="fry-lbl-qty">한 번에 넣는 양</span>
          <div className={styles.chipRow} role="group" aria-labelledby="fry-lbl-qty">
            {[
              { k: 'small',  label: '적음 (20%)',  cls: styles.qtySmall },
              { k: 'medium', label: '보통 (50%)',  cls: '' },
              { k: 'large',  label: '많음 (80%+)', cls: styles.qtyLarge },
            ].map(q => (
              <button key={q.k} type="button" aria-pressed={qty === q.k}
                className={`${styles.condBtn} ${styles.qtyBtn} ${q.cls} ${qty === q.k ? styles.condActive : ''}`}
                onClick={() => setQty(q.k as QtyK)}>
                {q.label}
              </button>
            ))}
          </div>
          {qty === 'large' && (
            <div className={styles.warnNote}>
              많이 넣으면 기름 온도 15~20°C 급락. 시간 +25% 보정됐습니다. 가능하면 나눠서 튀기세요.
            </div>
          )}
        </div>
      </div>

      {/* ── RESULTS ── */}
      {selectedData.length === 0 ? (
        <div className={styles.empty}>재료를 하나 이상 선택하세요</div>
      ) : (
        <ResultBand>
        {selectedData.map((d, i) => {
          const baseMid = (d.oilTemp.min + d.oilTemp.max) / 2
          const tf = tempFactor(oilTemp, baseMid)
          const t1min = d.time1.min * adjustedFactor * tf
          const t1max = d.time1.max * adjustedFactor * tf
          const t2min = d.time2 ? d.time2.min * adjustedFactor * tf : 0
          const t2max = d.time2 ? d.time2.max * adjustedFactor * tf : 0
          // 2차가 '필수·권장'인 재료만 휴지(2~3분)+2차를 총 시간에 포함. '선택'은 별도 안내, '불필요'는 1차만.
          const countsSecond = d.secondFry === 'recommended' && !!d.time2
          const REST_MIN = 120, REST_MAX = 180
          const totMin = t1min + (countsSecond ? REST_MIN + t2min : 0)
          const totMax = t1max + (countsSecond ? REST_MAX + t2max : 0)
          const markerLeft = colorMarkerPos(d.targetColor)
          const frozenNote = state === 'frozen' && d.interiorCheck
            ? '냉동 상태에서 바로 튀기면 내부가 덜 익을 수 있습니다. 해동 후 튀김 강력 권장.'
            : null

          return (
            <div key={d.key} className={styles.result}>
              <div className={styles.resultHead}>
                <div>
                  <div className={styles.resultName}>{d.name}</div>
                  <span className={styles.tempBadge}>
                    권장 {d.oilTemp.min}~{d.oilTemp.max}°C
                  </span>
                </div>
              </div>

              <div className={styles.timeGrid}>
                <div className={styles.timeBox}>
                  <div className={styles.timeLabel}>1차 튀김</div>
                  <div className={styles.timeValue}>
                    <span className={styles.nw}>{fmtSec(t1min)}</span><span className={styles.timeTilde}>~</span><wbr /><span className={styles.nw}>{fmtSec(t1max)}</span>
                  </div>
                </div>
                <div className={styles.timeBox}>
                  <div className={styles.timeLabel}>
                    2차 튀김 · {secondFryLabel(d.secondFry)}
                  </div>
                  {d.time2 ? (
                    <div className={styles.timeValue}>
                      <span className={styles.nw}>{fmtSec(t2min)}</span><span className={styles.timeTilde}>~</span><wbr /><span className={styles.nw}>{fmtSec(t2max)}</span>
                    </div>
                  ) : (
                    <div className={`${styles.timeValue} ${styles.timeValueAccent}`} style={{ fontSize: 18 }}>
                      {d.secondFry === 'optional' ? '생략 가능' : '불필요'}
                    </div>
                  )}
                </div>
              </div>

              {/* 첫 재료의 총 예상 시간이 주 결과(role=status 1개) — data-result-value: 범위 '3분 ~ 4분 30초' 전체를 레일·결과 보기·보관함이 읽는다 */}
              <div className={styles.totalBox} role={i === 0 ? 'status' : undefined}>
                <div className={styles.totalLabel}>총 예상 시간{d.secondFry === 'optional' ? ' (1차 기준)' : ''}</div>
                <div className={styles.totalValue} data-result-value={i === 0 ? '' : undefined}>
                  <span className={styles.nw}>{fmtSec(totMin)}</span> ~ <span className={styles.nw}>{fmtSec(totMax)}</span>
                </div>
                {countsSecond && (
                  <div className={styles.totalBreak}>
                    1차 {fmtSec(t1min)}~{fmtSec(t1max)} + 휴지 2~3분 + 2차 {fmtSec(t2min)}~{fmtSec(t2max)}
                  </div>
                )}
                {d.secondFry === 'optional' && (
                  <div className={styles.totalBreak}>
                    + 더 바삭하게(선택): 2~3분 휴지 후 2차 {d.time2 ? `${fmtSec(t2min)}~${fmtSec(t2max)}` : '30초~1분'} 추가
                  </div>
                )}
              </div>

              <div className={styles.adjList}>
                <div><strong>조건 보정:</strong> 기본 × {adjustedFactor.toFixed(2)} (상태·두께·튀김옷·양), 온도 × {tf.toFixed(2)}</div>
                {state !== 'fresh' && (
                  <div>· 상태 {state === 'fridge' ? '냉장 +15%' : '냉동 +40%'}</div>
                )}
                {thick !== 'medium' && (
                  <div>· 두께 {thick === 'thin' ? '얇음 −20%' : '두꺼움 +30%'}</div>
                )}
                {batter !== 'medium' && batter !== 'thick' && (
                  <div>· 튀김옷 {batter === 'none' ? '없음 −15%' : '얇음 −5%'}</div>
                )}
                {batter === 'thick' && <div>· 튀김옷 두꺼움 +20%</div>}
                {qty === 'large' && <div>· 양 많음 +25% (온도 급락 보정)</div>}
                {qty === 'small' && <div>· 양 적음 −5%</div>}
              </div>

              <div className={styles.colorWrap}>
                <div className={styles.colorLabel}>색상 기준 · 목표: {colorLabel(d.targetColor)}</div>
                <div className={styles.colorBarWrap}>
                  <div className={styles.colorMarker} style={{ left: `${markerLeft}%` }} />
                  <div className={styles.colorBar} />
                  <div className={styles.colorLabels}>
                    <span>연노랑</span>
                    <span>황금색</span>
                    <span>진갈색</span>
                  </div>
                </div>
                <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 8, lineHeight: 1.7 }}>
                  {d.colorGuide}
                </p>
              </div>

              <div className={styles.tipBox}>
                <strong>겉바속촉 포인트</strong><br />
                {d.tip}
              </div>

              {d.interiorCheck && (
                <div className={styles.warnBox}>
                  <strong>속 익힘 확인 필수</strong><br />
                  {/* 중심온도는 식약처 기준(육류·가금류 75°C, 어패류 85°C, 1분 이상)으로 통일 — USDA 수치는 page.tsx 참고 표에만 */}
                  {d.name === '치킨'
                    ? '닭고기 중심 온도 75°C에서 1분 이상(식약처 기준). 가장 두꺼운 부분을 잘랐을 때 분홍기·투명 육즙이 없어야 합니다.'
                    : d.name === '돈까스'
                    ? '돼지고기 중심 온도 75°C에서 1분 이상(식약처 기준). 가장 두꺼운 부분에 분홍기가 없어야 합니다.'
                    : d.name === '생선튀김'
                    ? '어패류 중심 온도 85°C에서 1분 이상(식약처 기준). 살이 불투명하고 포크로 쉽게 부서지면 익은 것입니다.'
                    : '중심부까지 완전히 익었는지 확인 후 꺼내세요. 덜 익으면 식중독 위험.'}
                  {frozenNote && <><br />{frozenNote}</>}
                </div>
              )}

              {showAir && (
                <div className={styles.airBox}>
                  <div className={styles.airHead}>에어프라이어로 변환</div>
                  <div className={styles.airGrid}>
                    <div className={styles.airItem}>
                      <div className={styles.airLabel}>온도</div>
                      <div className={styles.airVal}>{d.airfryer.temp}°C</div>
                    </div>
                    <div className={styles.airItem}>
                      <div className={styles.airLabel}>시간</div>
                      <div className={styles.airVal}>{d.airfryer.timeMinMin}~{d.airfryer.timeMinMax}분</div>
                    </div>
                  </div>
                  <div className={styles.airNote}>
                    예열 3~5분 권장 · 중간에 한 번 뒤집기 · 에어프라이어는 겉면에 식용유 분사 시 더 바삭해집니다.
                  </div>
                </div>
              )}

              {showTimer && (
                <button type="button"
                  className={styles.startBtn}
                  onClick={() => startTimerFor(Math.round(t1max), d.secondFry)}>
                  {fmtSec(t1max)} 타이머 시작 ({d.secondFry === 'unnecessary' ? '최대 튀김 시간 기준' : '1차 최대 시간 기준'})
                </button>
              )}
            </div>
          )
        })}
        </ResultBand>
      )}

      {/* ── TIMER ── */}
      {showTimer && timerTotal > 0 && (
        <div id="frying-timer" className={`${styles.timerCard} ${timerDone ? styles.timerCardDone : ''}`}>
          <div className={`${styles.timerTitle} ${timerDone ? styles.timerTitleDone : ''}`} role="status">
            {timerDone
              ? (timerSecond === 'unnecessary' ? '✓ 튀김 완료!' : '✓ 1차 튀김 완료!')
              : timerRunning ? '튀김 진행 중' : '일시정지'}
          </div>
          <TimerRing
            secondsLeft={timerSec}
            total={timerTotal}
            done={timerDone}
          />
          <div className={styles.timerBtns}>
            {!timerDone && (
              <button type="button" className={`${styles.timerBtn} ${styles.timerBtnPrimary}`} onClick={toggleTimer}>
                {timerRunning ? '일시정지' : '▶ 시작'}
              </button>
            )}
            <button type="button" className={styles.timerBtn} onClick={resetTimer}>
              ↻ 리셋
            </button>
          </div>
          {timerDone && (
            <div className={styles.timerDoneMsg}>
              {timerSecond === 'recommended'
                ? '2~3분 휴지 후 2차 튀김(고온 180~190°C)을 시작하세요. 2차까지 해야 바삭함이 오래 유지됩니다.'
                : timerSecond === 'optional'
                ? '기본은 여기서 완성! 더 바삭하게 원하면 2~3분 휴지 후 고온에서 2차 튀김하세요.'
                : '완성! 키친타월에 올려 기름을 충분히 빼세요.'}
            </div>
          )}
        </div>
      )}

      {/* 결과 표시 옵션 — 결과 카드의 에어프라이어 안내·타이머 버튼(둘 다 기본 켬) */}
      <div className={`${styles.card} ${styles.inCard}`}>
        <span className={styles.secLabel} id="fry-lbl-opt">결과 표시 옵션</span>
        <div className={styles.optRow} role="group" aria-labelledby="fry-lbl-opt">
          <label className={styles.optItem}>
            <input type="checkbox" checked={showAir} onChange={e => setShowAir(e.target.checked)} />
            에어프라이어 병행 안내 표시
          </label>
          <label className={styles.optItem}>
            <input type="checkbox" checked={showTimer} onChange={e => setShowTimer(e.target.checked)} />
            카운트다운 타이머 연동
          </label>
        </div>
      </div>
    </div>
  )
}

// ── Timer ring SVG ──
function TimerRing({ secondsLeft, total, done }: { secondsLeft: number; total: number; done: boolean }) {
  const size = 160
  const stroke = 8
  const r = (size - stroke) / 2
  const c = Math.PI * 2 * r
  const pct = total > 0 ? Math.max(0, Math.min(1, secondsLeft / total)) : 0
  const dashOffset = c * (1 - pct)
  const color = done ? 'var(--emerald-600)' : 'var(--accent)'

  return (
    <div className={styles.timerRing}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="var(--bg3)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.9s linear' }}
        />
      </svg>
      <div className={`${styles.timerCenter} ${done ? styles.timerCenterDone : ''}`} role="timer" aria-label="남은 튀김 시간">
        {done ? '완료!' : fmtTimerSec(secondsLeft)}
      </div>
    </div>
  )
}
