/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import RollingNumber from '@/components/RollingNumber'
import { useInitialTab } from '@/components/useInitialTab'
import { todayStr } from '@/lib/date'
import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import s from './interval-training.module.css'
import {
  type Intensity, type SchedRaceType, INTENSITY_PCT, E_FAST_PCT, VDOT_MIN, VDOT_MAX, isVdotInRange,
  calcVDOT, getPace, KOREA_RACES, raceTiming, SCHED_DIST_M, SCHED_DEFAULT_RECORD, convertRecord, recoveryRule,
} from './intervalUtils'
import { paceFromVdot } from '@/lib/running'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'

// localStorage 키 (VDOT 자동 저장) — 기존 키 유지(개명 시 데이터 유실)
const STORAGE_KEY = 'youtil-interval-record-v1'

// [이지·LSD] 탭 (구 /tools/sports/lsd) — 탭을 열 때만 불러와 기본 탭 번들을 키우지 않는다
const EasyTab = dynamic(() => import('./EasyTab'), {
  loading: () => <p style={{ padding: '24px 0', color: 'var(--muted)', fontSize: 15 }}>불러오는 중…</p>,
})

type TabId = 'pace' | 'yasso' | 'schedule' | 'easy'
const TAB_IDS: readonly TabId[] = ['easy', 'pace', 'yasso', 'schedule']

// ─────────────────────────────────────────────
// 유틸
// ─────────────────────────────────────────────
const n = (v: string | number, d = 0): number => {
  const x = typeof v === 'string' ? parseFloat(v.replace(/,/g, '')) : v
  return Number.isFinite(x) ? x : d
}
const pad = (v: number) => v.toString().padStart(2, '0')
const fmtMS = (totalSec: number): string => {
  if (!Number.isFinite(totalSec) || totalSec < 0) return '-:--'
  let m = Math.floor(totalSec / 60)
  let sec = Math.round(totalSec - m * 60)
  if (sec === 60) { sec = 0; m += 1 }   // 59.5초 이상 반올림 시 "X:60" 방지
  return `${m}:${pad(sec)}`
}
const fmtHMS = (totalSec: number): string => {
  if (!Number.isFinite(totalSec) || totalSec < 0) return '-:--:--'
  let h = Math.floor(totalSec / 3600)
  let m = Math.floor((totalSec - h * 3600) / 60)
  let sec = Math.round(totalSec - h * 3600 - m * 60)
  if (sec === 60) { sec = 0; m += 1 }
  if (m === 60) { m = 0; h += 1 }
  return `${h}:${pad(m)}:${pad(sec)}`
}

// 회복 조깅 표시 — 규칙은 intervalUtils.recoveryRule(아래 '회복 시간·거리 가이드' 표와 같은 Daniels 기준)
function recoveryPlan(intensity: Intensity, distM: number, lapSec: number): { what: string; time: string; sec: number } | null {
  const r = recoveryRule(intensity, distM, lapSec)
  if (!r) return null
  const what = r.jogM === null ? '짧은 조깅·휴식' : `${r.jogM}m 조깅`
  const time = intensity === 'R' ? `${fmtMS(r.loSec)}~${fmtMS(r.hiSec)}` : intensity === 'I' ? `${fmtMS(r.hiSec)} 이내` : `약 ${fmtMS(r.hiSec)}`
  return { what, time, sec: r.sec }
}
const recoveryText = (m: { intensity: Intensity; dist: number; recovery: string }, lapSec: number): string => {
  const r = recoveryPlan(m.intensity, m.dist, lapSec)
  return r ? `${r.what} (${r.time})` : m.recovery
}
const toSec = (m: number, sec: number, h = 0) => h * 3600 + m * 60 + sec

// 훈련 목적 → VDOT 강도 매핑
const GOAL_INTENSITY: Record<'speed' | '5k' | '10k' | 'half' | 'marathon', Intensity> = {
  speed: 'R',
  '5k':  'I',
  '10k': 'I',
  half:  'T',
  marathon: 'I',
}

const GOALS: { key: 'speed' | '5k' | '10k' | 'half' | 'marathon'; label: string; intensity: string; cls: string }[] = [
  { key: 'speed',    label: '스피드',  intensity: 'R', cls: s.goalSpeed },
  { key: '5k',       label: '5km',     intensity: 'I', cls: s.goal5k },
  { key: '10k',      label: '10km',    intensity: 'I', cls: s.goal10k },
  { key: 'half',     label: '하프',    intensity: 'T', cls: s.goalHalf },
  { key: 'marathon', label: '풀코스',  intensity: 'I', cls: s.goalMar },
]

const INTERVAL_DISTANCES = [200, 400, 600, 800, 1000, 1200, 1600]
const STANDARD_DISTANCES = new Set([400, 800, 1000])

// ─────────────────────────────────────────────
// 컴포넌트
// ─────────────────────────────────────────────
export default function IntervalTrainingClient() {
  const [tab, setTab] = useState<TabId>('pace')
  // ?tab=easy 등 딥링크(구 /tools/sports/lsd 301 목적지) — 마운트 1회만 읽는다
  useInitialTab(TAB_IDS, setTab)
  // [이지·LSD] 탭은 처음 열 때 불러온 뒤 계속 마운트해 둔다 — 다른 탭을 다녀와도 입력값 유지
  // (다른 탭 상태가 이 컴포넌트에 있어 전환 후에도 남는 것과 동작을 맞춤)
  const [easyVisited, setEasyVisited] = useState(false)
  if (tab === 'easy' && !easyVisited) setEasyVisited(true)

  // ── TAB 1 STATE ─────────────────────────────
  const [inputMode, setInputMode] = useState<'record' | 'target'>('record')
  const [recordType, setRecordType] = useState<'5k' | '10k' | 'half'>('5k')
  // 5km 기록
  const [r5min, setR5min] = useState<string>('22')
  const [r5sec, setR5sec] = useState<string>('30')
  // 10km
  const [r10min, setR10min] = useState<string>('48')
  const [r10sec, setR10sec] = useState<string>('00')
  // half
  const [rHh, setRHh] = useState<string>('1')
  const [rHmin, setRHmin] = useState<string>('45')
  const [rHsec, setRHsec] = useState<string>('00')

  // 직접 페이스
  const [targetMin, setTargetMin] = useState<string>('4')
  const [targetSec, setTargetSec] = useState<string>('30')

  const [goal, setGoal] = useState<'speed' | '5k' | '10k' | 'half' | 'marathon'>('5k')
  const [selectedDistances, setSelectedDistances] = useState<Set<number>>(new Set([400, 800, 1000]))

  // ── TAB 2 STATE ─────────────────────────────
  const [yassoMode, setYassoMode] = useState<'A' | 'B'>('A')
  const [yMin, setYMin] = useState<string>('3')
  const [yYsec, setYYsec] = useState<string>('30')
  const [yReps, setYReps] = useState<number>(8)
  const [yRecMin, setYRecMin] = useState<string>('3')
  const [yRecSec, setYRecSec] = useState<string>('30')
  const [splitsRaw, setSplitsRaw] = useState<string[]>(Array(12).fill(''))
  const [showSplits, setShowSplits] = useState<boolean>(false)
  // 모드 B
  const [tgH, setTgH] = useState<string>('3')
  const [tgM, setTgM] = useState<string>('30')

  // ── TAB 3 STATE ─────────────────────────────
  const [weeklyKm, setWeeklyKm] = useState<number>(40)
  const [schedRaceType, setSchedRaceType] = useState<SchedRaceType>('10k')
  const [schedRecord, setSchedRecord] = useState<{ min: string; sec: string }>({ min: '48', sec: '00' })
  const [weeksLeft, setWeeksLeft] = useState<number>(8)
  const [experience, setExperience] = useState<'none' | 'some' | 'regular'>('some')
  const [trackOk, setTrackOk] = useState<boolean>(true)
  const [injuryHistory, setInjuryHistory] = useState<boolean>(false)
  const [intervalsPerWeek, setIntervalsPerWeek] = useState<1 | 2>(1)
  const [raceOpen, setRaceOpen] = useState(false)

  // ── COPY STATE ─────────────────────────────
  const [copiedKey, setCopiedKey] = useState<string>('')
  const [resultCopied, setResultCopied] = useState<boolean>(false)

  // ── 추천 인터벌 세션 (거리·횟수 직접 선택) ──
  const [customDist, setCustomDist] = useState<number>(800)
  const [customReps, setCustomReps] = useState<number>(8)

  // ── localStorage 자동 저장 ──
  const [hydrated, setHydrated] = useState(false)
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const data: unknown = JSON.parse(raw)
        if (data && typeof data === 'object' && !Array.isArray(data)) {
          const d = data as Record<string, unknown>
          // 숫자 문자열(0~999)만 복원 — 손상된 값은 기본값 유지
          const str = (v: unknown): string | null =>
            typeof v === 'string' && /^\d{1,3}(\.\d{1,2})?$/.test(v) ? v : null
          const r5m = str(d.r5min);   if (r5m) setR5min(r5m)
          const r5s = str(d.r5sec);   if (r5s) setR5sec(r5s)
          const r10m = str(d.r10min); if (r10m) setR10min(r10m)
          const r10s = str(d.r10sec); if (r10s) setR10sec(r10s)
          const hh = str(d.rHh);      if (hh) setRHh(hh)
          const hm = str(d.rHmin);    if (hm) setRHmin(hm)
          const hs = str(d.rHsec);    if (hs) setRHsec(hs)
          if (d.recordType === '5k' || d.recordType === '10k' || d.recordType === 'half') setRecordType(d.recordType)
          if (typeof d.weeklyKm === 'number' && Number.isFinite(d.weeklyKm) && d.weeklyKm >= 0 && d.weeklyKm <= 150) {
            setWeeklyKm(Math.round(d.weeklyKm / 5) * 5)
          }
          if (typeof d.lastSavedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.lastSavedAt)) setLastSavedAt(d.lastSavedAt)
        }
      }
    } catch {}
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      const data = {
        r5min, r5sec, r10min, r10sec, rHh, rHmin, rHsec, recordType, weeklyKm,
        lastSavedAt: todayStr(),
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {}
  }, [hydrated, r5min, r5sec, r10min, r10sec, rHh, rHmin, rHsec, recordType, weeklyKm])

  // ─────────────────────────────────────────────
  // VDOT 계산
  // ─────────────────────────────────────────────
  const vdotInfo = useMemo(() => {
    if (inputMode === 'target') {
      // 직접 입력 페이스 → 가상 VDOT (5km 기록으로 환산)
      const paceSec = toSec(n(targetMin, 0), n(targetSec, 0))
      if (paceSec <= 0) return { vdot: 0, baseTime: 0, baseDist: 5000, paceFromInput: 0 }
      const fakeFiveK = paceSec * 5
      return { vdot: calcVDOT(fakeFiveK, 5000), baseTime: paceSec, baseDist: 5000, paceFromInput: paceSec }
    }
    let timeSec = 0
    let distM = 5000
    if (recordType === '5k') {
      timeSec = toSec(n(r5min, 0), n(r5sec, 0))
      distM = 5000
    } else if (recordType === '10k') {
      timeSec = toSec(n(r10min, 0), n(r10sec, 0))
      distM = 10000
    } else {
      timeSec = toSec(n(rHmin, 0), n(rHsec, 0), n(rHh, 0))
      distM = 21097.5
    }
    return { vdot: calcVDOT(timeSec, distM), baseTime: timeSec, baseDist: distM, paceFromInput: 0 }
  }, [inputMode, recordType, r5min, r5sec, r10min, r10sec, rHh, rHmin, rHsec, targetMin, targetSec])

  // ─────────────────────────────────────────────
  // 인터벌 페이스 계산 (목적별 강도 적용)
  // ─────────────────────────────────────────────
  // 기록 모드에서 VDOT가 공식 적용 범위(20~85)를 벗어나면 페이스 대신 경고를 보여 준다
  const vdotOutOfRange = inputMode === 'record' && vdotInfo.vdot > 0 && !isVdotInRange(vdotInfo.vdot)
  const intervalPaceSec = useMemo(() => {
    if (vdotInfo.vdot <= 0) return 0
    if (inputMode === 'target') return vdotInfo.paceFromInput
    if (!isVdotInRange(vdotInfo.vdot)) return 0
    const intensity: Intensity = GOAL_INTENSITY[goal]
    let pace = getPace(vdotInfo.vdot, intensity)
    // 10km 기록 향상: I 페이스보다 약간 느림 (+5초)
    if (goal === '10k') pace += 5
    // 마라톤: I + M 혼합 (M에 가깝게 -10초 빠르게 = I 페이스 유지)
    return pace
  }, [vdotInfo, goal, inputMode])

  // ─────────────────────────────────────────────
  // 거리별 랩타임
  // ─────────────────────────────────────────────
  const lapRows = useMemo(() => {
    return INTERVAL_DISTANCES.filter(d => selectedDistances.has(d)).map(d => ({
      distance: d,
      lapSec: (intervalPaceSec * d) / 1000,
      laps: d / 400,
    }))
  }, [intervalPaceSec, selectedDistances])

  // ─────────────────────────────────────────────
  // 야소 800
  // ─────────────────────────────────────────────
  type YassoResult =
    | {
        mode: 'A'
        predictSec: number
        avg800: number
        reliability: 'low' | 'mid' | 'high'
        variation: number
        firstHalfAvg: number
        secondHalfAvg: number
        decline: number
        hasSplits: boolean
      }
    | { mode: 'B'; targetSecHr: number; yassoSec: number }

  const yassoCalc: YassoResult = useMemo<YassoResult>(() => {
    if (yassoMode === 'A') {
      const avg = toSec(n(yMin, 0), n(yYsec, 0))
      // 800m 시간(분:초) → 풀코스 시간(시:분) — 3:30/800m → 3:30:00
      const m = Math.floor(avg / 60)
      const s = Math.round(avg - m * 60)
      const predictSec = m * 3600 + s * 60
      // 신뢰도
      const validSplits = splitsRaw.slice(0, yReps).filter(v => v.trim() !== '')
      let variation = 0
      let firstHalfAvg = 0
      let secondHalfAvg = 0
      if (showSplits && validSplits.length === yReps && yReps >= 4) {
        const sec: number[] = validSplits.map(parseSplitToSec).filter((v): v is number => v > 0)
        if (sec.length === yReps) {
          const max = Math.max(...sec)
          const min = Math.min(...sec)
          variation = max - min
          const half = Math.floor(yReps / 2)
          firstHalfAvg = sec.slice(0, half).reduce<number>((a, b) => a + b, 0) / half
          secondHalfAvg = sec.slice(yReps - half).reduce<number>((a, b) => a + b, 0) / half
        }
      }
      let reliability: 'low' | 'mid' | 'high' = 'low'
      const hasSplits = showSplits && validSplits.length === yReps && firstHalfAvg > 0
      // '높은 신뢰도'는 회별 기록으로 편차를 확인했을 때만 부여
      if (hasSplits && yReps >= 10 && variation < 5) reliability = 'high'
      else if (yReps >= 6 && (!hasSplits || variation < 10)) reliability = 'mid'
      return {
        mode: 'A',
        predictSec,
        avg800: avg,
        reliability,
        variation,
        firstHalfAvg,
        secondHalfAvg,
        decline: secondHalfAvg - firstHalfAvg,
        hasSplits,
      }
    }
    // 모드 B: 목표 풀코스 → 야소 800 페이스
    const targetSecHr = n(tgH, 0) * 3600 + n(tgM, 0) * 60
    // 풀코스 X시간 Y분 → 야소 800: X분 Y초
    const yassoSec = n(tgH, 0) * 60 + n(tgM, 0)
    return { mode: 'B', targetSecHr, yassoSec }
  }, [yassoMode, yMin, yYsec, yReps, splitsRaw, showSplits, tgH, tgM])

  // ─────────────────────────────────────────────
  // 훈련 스케줄 생성
  // ─────────────────────────────────────────────
  const schedule = useMemo(() => {
    const recordSec = toSec(n(schedRecord.min, 0), n(schedRecord.sec, 0))
    // 입력 기록의 거리는 종목과 일치해야 VDOT가 정확 (하프/풀을 10km로 잡으면 VDOT 폭락)
    const dist = SCHED_DIST_M[schedRaceType]
    const vdot = calcVDOT(recordSec, dist)
    // 메뉴마다 목적 강도(R/I/T/M)가 다르므로 페이스를 개별 산출 (부상 이력 시 +10%)
    const injuryMult = injuryHistory ? 1.1 : 1
    const paceOf = (it: Intensity) => (vdot > 0 ? getPace(vdot, it) * injuryMult : 0)

    // recovery: 화면은 recoveryText()가 강도·랩타임으로 다시 계산한다(R·I·T). 여기 문구는 M 메뉴와 페이스가 없을 때의 대체값
    type Menu = { name: string; goal: string; intensity: Intensity; recovery: string; dist: number; reps: number }
    const menuPool: Record<typeof schedRaceType, Menu[]> = {
      '5k': [
        { name: '400m × 6회',  goal: '스피드',     intensity: 'R', recovery: '400m 조깅', dist: 400, reps: 6 },
        { name: '600m × 5회',  goal: '5km 페이스', intensity: 'I', recovery: '300m 조깅', dist: 600, reps: 5 },
        { name: '800m × 5회',  goal: '5km 페이스', intensity: 'I', recovery: '400m 조깅', dist: 800, reps: 5 },
        { name: '1km × 4회',   goal: 'V̇O2',       intensity: 'I', recovery: '500m 조깅', dist: 1000, reps: 4 },
        { name: '400m × 8회',  goal: '스피드',     intensity: 'R', recovery: '400m 조깅', dist: 400, reps: 8 },
      ],
      '10k': [
        { name: '800m × 5회',  goal: '10km 페이스', intensity: 'I', recovery: '400m 조깅', dist: 800, reps: 5 },
        { name: '800m × 6회',  goal: '10km 페이스', intensity: 'I', recovery: '400m 조깅', dist: 800, reps: 6 },
        { name: '1km × 5회',   goal: '10km 페이스', intensity: 'I', recovery: '500m 조깅', dist: 1000, reps: 5 },
        { name: '1.6km × 3회', goal: '역치',        intensity: 'T', recovery: '짧은 조깅·휴식', dist: 1600, reps: 3 },
        { name: '1.2km × 4회', goal: 'V̇O2',        intensity: 'I', recovery: '600m 조깅', dist: 1200, reps: 4 },
        { name: '1.6km × 4회', goal: '역치',        intensity: 'T', recovery: '짧은 조깅·휴식', dist: 1600, reps: 4 },
      ],
      half: [
        { name: '1km × 6회',   goal: '역치',        intensity: 'T', recovery: '짧은 조깅·휴식', dist: 1000, reps: 6 },
        { name: '1.6km × 4회', goal: '역치',        intensity: 'T', recovery: '짧은 조깅·휴식', dist: 1600, reps: 4 },
        { name: '2km × 3회',   goal: '역치',        intensity: 'T', recovery: '짧은 조깅·휴식', dist: 2000, reps: 3 },
        { name: '3km × 2회',   goal: '하프 페이스', intensity: 'T', recovery: '짧은 조깅·휴식', dist: 3000, reps: 2 },
        { name: '1.6km × 5회', goal: '역치',        intensity: 'T', recovery: '짧은 조깅·휴식', dist: 1600, reps: 5 },
      ],
      marathon: [
        { name: '800m × 6회 (야소)',   goal: '야소 800', intensity: 'I', recovery: '400m 조깅', dist: 800, reps: 6 },
        { name: '800m × 8회 (야소)',   goal: '야소 800', intensity: 'I', recovery: '400m 조깅', dist: 800, reps: 8 },
        { name: '800m × 10회 (야소)',  goal: '야소 800', intensity: 'I', recovery: '400m 조깅', dist: 800, reps: 10 },
        { name: '1.6km × 4회',         goal: '역치',     intensity: 'T', recovery: '짧은 조깅·휴식', dist: 1600, reps: 4 },
        { name: '2km × 3회 (M 페이스)', goal: 'M 페이스', intensity: 'M', recovery: '600m 조깅', dist: 2000, reps: 3 },
      ],
    }
    const pool = menuPool[schedRaceType]
    const expIdxStart = experience === 'none' ? 0 : experience === 'some' ? 1 : 2

    const weeks: {
      week: number
      label: string
      menu1: Menu
      menu2: Menu | null
      pace1: number
      phase: 'adapt' | 'develop' | 'recover' | 'peak' | 'taper'
    }[] = []

    for (let i = 0; i < weeksLeft; i++) {
      const w = i + 1
      const isLast = w === weeksLeft
      const isSecondLast = w === weeksLeft - 1
      const isRecover = (w % 4 === 0) && !isLast && !isSecondLast
      let phase: typeof weeks[number]['phase']
      let label: string
      let menuIdx: number
      let secondMenu: Menu | null = null

      if (isLast) {
        phase = 'taper'
        label = '테이퍼 · 대회 준비'
        menuIdx = 0
      } else if (isSecondLast) {
        phase = 'taper'
        label = '테이퍼 시작'
        menuIdx = Math.min(pool.length - 1, expIdxStart + 1)
      } else if (isRecover) {
        phase = 'recover'
        label = '회복주'
        menuIdx = 0
      } else if (w <= 2) {
        phase = 'adapt'
        label = '적응'
        menuIdx = expIdxStart + (w - 1)
      } else if (w <= weeksLeft - 3) {
        phase = w >= weeksLeft - 4 ? 'peak' : 'develop'
        label = phase === 'peak' ? '피크' : '발전'
        menuIdx = Math.min(pool.length - 1, expIdxStart + Math.floor((w - 1) / 2))
        if (intervalsPerWeek === 2 && w >= 3) {
          secondMenu = pool[Math.max(0, menuIdx - 1)]
        }
      } else {
        phase = 'peak'
        label = '피크'
        menuIdx = Math.min(pool.length - 1, expIdxStart + Math.floor((w - 1) / 2))
        if (intervalsPerWeek === 2) {
          secondMenu = pool[Math.max(0, menuIdx - 1)]
        }
      }

      const menu1 = pool[Math.min(pool.length - 1, menuIdx)]
      weeks.push({
        week: w, label, menu1, menu2: secondMenu,
        pace1: paceOf(menu1.intensity),
        phase,
      })
    }
    return { weeks, vdot }
  }, [schedRaceType, schedRecord, weeksLeft, experience, intervalsPerWeek, injuryHistory])

  // ─────────────────────────────────────────────
  // 헬퍼
  // ─────────────────────────────────────────────
  function toggleDist(d: number) {
    setSelectedDistances(prev => {
      const next = new Set(prev)
      if (next.has(d)) next.delete(d)
      else next.add(d)
      return next
    })
  }

  function parseSplitToSec(v: string): number {
    const s = v.trim()
    if (!s) return 0
    if (s.includes(':')) {
      const [m, sec] = s.split(':').map(Number)
      return m * 60 + (sec || 0)
    }
    return Number(s) || 0
  }

  async function copyLap(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(label)
      setTimeout(() => setCopiedKey(''), 1500)
    } catch {}
  }

  async function copyResult() {
    let text = ''
    if (tab === 'pace') {
      const headline = inputMode === 'record'
        ? `${vdotInfo.vdot > 0 ? `VDOT ${vdotInfo.vdot.toFixed(1)}` : '-'} · ${GOALS.find(g => g.key === goal)?.label} 목적`
        : '입력한 목표 페이스'
      text = [
        `[인터벌 페이스]`,
        headline,
        `1km ${inputMode === 'record' ? '인터벌' : '목표'} 페이스: ${fmtMS(intervalPaceSec)}/km`,
        ``,
        ...lapRows.map(r => `· ${r.distance}m: ${fmtMS(r.lapSec)} (${r.laps}바퀴)`),
        ``,
        `https://youtil.kr/tools/sports/interval-training`,
      ].join('\n')
    } else if (tab === 'yasso') {
      if (yassoCalc.mode === 'A') {
        text = [
          `[야소 800 풀코스 예측]`,
          `평균 800m: ${fmtMS(yassoCalc.avg800)} × ${yReps}회`,
          `예상 풀코스: ${fmtHMS(yassoCalc.predictSec)}`,
          `신뢰도: ${yassoCalc.reliability === 'high' ? '높음' : yassoCalc.reliability === 'mid' ? '보통' : '참고 수준'}`,
          ``,
          `https://youtil.kr/tools/sports/interval-training`,
        ].join('\n')
      } else {
        text = [
          `[야소 800 역산]`,
          `목표 풀코스: ${tgH}시간 ${tgM}분`,
          `필요 야소 800 페이스: ${fmtMS(yassoCalc.yassoSec)}/800m`,
          ``,
          `https://youtil.kr/tools/sports/interval-training`,
        ].join('\n')
      }
    } else {
      text = [
        `[인터벌 훈련 ${weeksLeft}주 스케줄]`,
        `목표: ${schedRaceType === '5k' ? '5km' : schedRaceType === '10k' ? '10km' : schedRaceType === 'half' ? '하프' : '풀코스'} · 주간 ${weeklyKm}km`,
        ``,
        ...schedule.weeks.map(w => `${w.week}주차 · ${w.menu1.name}${w.menu2 ? ' + ' + w.menu2.name : ''} (${w.label})`),
        ``,
        `https://youtil.kr/tools/sports/interval-training`,
      ].join('\n')
    }
    try {
      await navigator.clipboard.writeText(text)
      setResultCopied(true)
      setTimeout(() => setResultCopied(false), 1500)
    } catch {}
  }

  // ─────────────────────────────────────────────
  // 렌더
  // ─────────────────────────────────────────────
  return (
    <div className={s.wrap}>
      {/* 면책은 page.tsx 끝의 <Disclaimer variant="safety">(ToolPage가 페이지 맨 끝으로 옮김) — 계산기 위에 두면 모바일 첫 화면 입력칸이 밀린다 */}

      {/* 탭 */}
      <div className={s.tabs} role="tablist" aria-label="인터벌 계산 기능">
        <button type="button" role="tab" aria-selected={tab === 'pace'} className={`${s.tabBtn} ${tab === 'pace' ? s.tabActive : ''}`} onClick={() => setTab('pace')}>
          인터벌 페이스
        </button>
        <button type="button" role="tab" aria-selected={tab === 'yasso'} className={`${s.tabBtn} ${tab === 'yasso' ? s.tabActive : ''}`} onClick={() => setTab('yasso')}>
          야소 800
        </button>
        <button type="button" role="tab" aria-selected={tab === 'schedule'} className={`${s.tabBtn} ${tab === 'schedule' ? s.tabActive : ''}`} onClick={() => setTab('schedule')}>
          훈련 스케줄
        </button>
        <button type="button" role="tab" aria-selected={tab === 'easy'} className={`${s.tabBtn} ${tab === 'easy' ? s.tabActive : ''}`} onClick={() => setTab('easy')}>
          이지·LSD
        </button>
      </div>

      {/* ──────────── TAB 1 ──────────── */}
      {tab === 'pace' && (
        <>
          {/* 입력 — 기록·훈련 목적·인터벌 거리를 카드 하나의 구역으로 */}
          <div className={s.card}>
            <div className={s.cardLabel}>
              <span>기록 입력</span>
              {inputMode === 'record' && vdotInfo.vdot > 0
                ? <span className={s.vdotInline}>VDOT ≈ {vdotInfo.vdot.toFixed(1)}</span>
                : <span className={s.cardLabelHint}>VDOT 자동 계산</span>}
            </div>
            <div className={s.modeToggle}>
              <button type="button" aria-pressed={inputMode === 'record'} className={`${s.modeBtn} ${s.modeRecord} ${inputMode === 'record' ? s.modeActive : ''}`} onClick={() => setInputMode('record')}>최근 기록</button>
              <button type="button" aria-pressed={inputMode === 'target'} className={`${s.modeBtn} ${s.modeTarget} ${inputMode === 'target' ? s.modeActive : ''}`} onClick={() => setInputMode('target')}>목표 기록</button>
            </div>

            {inputMode === 'record' && (
              <>
                <div className={s.recordTabs} role="group" aria-label="최근 기록 거리">
                  <button type="button" aria-pressed={recordType === '5k'} className={`${s.recordTabBtn} ${recordType === '5k'   ? s.recordTabActive : ''}`} onClick={() => setRecordType('5k')}>5km</button>
                  <button type="button" aria-pressed={recordType === '10k'} className={`${s.recordTabBtn} ${recordType === '10k'  ? s.recordTabActive : ''}`} onClick={() => setRecordType('10k')}>10km</button>
                  <button type="button" aria-pressed={recordType === 'half'} className={`${s.recordTabBtn} ${recordType === 'half' ? s.recordTabActive : ''}`} onClick={() => setRecordType('half')}>하프</button>
                </div>
                <span className={s.subLabel}>현재 본인의 {recordType === '5k' ? '5km' : recordType === '10k' ? '10km' : '하프'} 기록 ({recordType === 'half' ? '시 : 분 : 초' : '분 : 초'})</span>
                {recordType === '5k' && (
                  <div className={s.timeInputRow}>
                    <input className={s.timeInput} aria-label="5km 기록 분" type="number" inputMode="numeric" min="0" value={r5min} onChange={e => setR5min(e.target.value)} />
                    <span className={s.timeColon}>:</span>
                    <input className={s.timeInput} aria-label="5km 기록 초" type="number" inputMode="numeric" min="0" max="59" value={r5sec} onChange={e => setR5sec(e.target.value)} />
                  </div>
                )}
                {recordType === '10k' && (
                  <div className={s.timeInputRow}>
                    <input className={s.timeInput} aria-label="10km 기록 분" type="number" inputMode="numeric" min="0" value={r10min} onChange={e => setR10min(e.target.value)} />
                    <span className={s.timeColon}>:</span>
                    <input className={s.timeInput} aria-label="10km 기록 초" type="number" inputMode="numeric" min="0" max="59" value={r10sec} onChange={e => setR10sec(e.target.value)} />
                  </div>
                )}
                {recordType === 'half' && (
                  <div className={s.timeInputRow3}>
                    <input className={s.timeInput} aria-label="하프 기록 시간" type="number" inputMode="numeric" min="0" value={rHh} onChange={e => setRHh(e.target.value)} />
                    <span className={s.timeColon}>:</span>
                    <input className={s.timeInput} aria-label="하프 기록 분" type="number" inputMode="numeric" min="0" max="59" value={rHmin} onChange={e => setRHmin(e.target.value)} />
                    <span className={s.timeColon}>:</span>
                    <input className={s.timeInput} aria-label="하프 기록 초" type="number" inputMode="numeric" min="0" max="59" value={rHsec} onChange={e => setRHsec(e.target.value)} />
                  </div>
                )}
                {vdotInfo.vdot > 0 && lastSavedAt && (
                  <p className={s.savedLine}>마지막 저장: {lastSavedAt}</p>
                )}
              </>
            )}

            {inputMode === 'target' && (
              <>
                <span className={s.subLabel}>목표 1km 페이스 (분 : 초) — 대회 목표 등 달성하고 싶은 페이스</span>
                <div className={s.timeInputRow}>
                  <input className={s.timeInput} aria-label="목표 1km 페이스 분" type="number" inputMode="numeric" min="0" value={targetMin} onChange={e => setTargetMin(e.target.value)} />
                  <span className={s.timeColon}>:</span>
                  <input className={s.timeInput} aria-label="목표 1km 페이스 초" type="number" inputMode="numeric" min="0" max="59" value={targetSec} onChange={e => setTargetSec(e.target.value)} />
                </div>
              </>
            )}

            {/* 훈련 목적 — 한 줄 다섯 칸, 고른 목적의 강도는 구역 머리 오른쪽에 */}
            {inputMode === 'record' && (
              <div className={s.sec}>
                <div className={s.cardLabel}>
                  <span id="interval-goal-label">훈련 목적</span>
                  <span className={s.cardLabelHint}><b className={s.goalIntensityNow}>{GOAL_INTENSITY[goal]} 페이스</b> 자동 적용</span>
                </div>
                <div className={s.goalGrid} role="group" aria-labelledby="interval-goal-label">
                  {GOALS.map(g => (
                    <button
                      key={g.key}
                      className={`${s.goalBtn} ${g.cls} ${goal === g.key ? s.goalActive : ''}`}
                      onClick={() => setGoal(g.key)}
                      type="button"
                      aria-pressed={goal === g.key}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                {(goal === 'marathon' || goal === 'half') && (
                  <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
                    {goal === 'marathon' ? '풀코스' : '하프'} 목적의 인터벌 페이스는 <strong style={{ color: 'var(--text)' }}>V̇O₂max·역치를 자극하는 보조 훈련</strong> 기준입니다. 실제 대회에서 유지할 목표 페이스(M)는 이보다 느립니다. 아래 결과의 강도별 페이스 표에서 M 페이스를 확인하세요.
                  </p>
                )}
              </div>
            )}

            {/* 인터벌 거리 — 한 줄 네 칸 */}
            <div className={s.sec}>
              <div className={s.cardLabel}>
                <span id="interval-dist-label">인터벌 거리 (복수 선택)</span>
                <span className={s.cardLabelHint}>800m = 야소 800</span>
              </div>
              <div className={s.distGrid} role="group" aria-labelledby="interval-dist-label">
                {INTERVAL_DISTANCES.map(d => (
                  <button
                    key={d}
                    className={`${s.distBtn} ${d === 800 ? s.dist800 : ''} ${selectedDistances.has(d) ? s.distActive : ''}`}
                    onClick={() => toggleDist(d)}
                    type="button"
                    aria-pressed={selectedDistances.has(d)}
                  >
                    {d === 1600 ? '1.6km' : d >= 1000 ? `${d / 1000}km` : `${d}m`}
                    {d === 800 && <span className={s.distYassoBadge}>야소</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* HERO */}
          <div role="status">
            {vdotOutOfRange && (
              <div className={s.warnCard}>
                <p className={s.warnTitle}>기록을 확인해 주세요</p>
                <p style={{ fontSize: 15, color: 'var(--text)', lineHeight: 1.7 }}>
                  입력한 기록의 VDOT는 {vdotInfo.vdot.toFixed(1)}로, 페이스를 계산하는 범위(VDOT {VDOT_MIN}~{VDOT_MAX})를 벗어납니다.
                  {vdotInfo.vdot < VDOT_MIN
                    ? ' 5km를 43분보다 느리게 달리는 단계라면 인터벌보다 편한 달리기로 기초를 먼저 다지는 편이 안전합니다.'
                    : ' 분·초 입력이나 기록 거리(5km·10km·하프)가 맞는지 확인하세요.'}
                </p>
              </div>
            )}
            {intervalPaceSec > 0 && (
              <ResultBand>
                <div className={`${s.hero} ui-receipt`}>
                  <p className={s.heroLead}>{inputMode === 'record' ? '인터벌 페이스' : '목표 페이스'}</p>
                  <div>
                    <span className={s.heroNum}><RollingNumber value={fmtMS(intervalPaceSec)} /></span>
                    <span className={s.heroUnit}>/km</span>
                  </div>
                  <p className={s.heroSub}>
                    {inputMode === 'record' ? (
                      <>
                        {vdotInfo.vdot > 0 && (
                          <>VDOT <span className={s.heroSubAccent}>{vdotInfo.vdot.toFixed(1)}</span> 러너 · </>
                        )}
                        {GOALS.find(g => g.key === goal)?.label} 목적 ·
                        {' '}<span className={s.heroSubAccent}>{GOAL_INTENSITY[goal]} 페이스</span>
                      </>
                    ) : (
                      <span className={s.heroSubAccent}>입력한 목표 페이스</span>
                    )}
                  </p>
                </div>
              </ResultBand>
            )}
          </div>

          {/* 강도별 페이스 (E·M·T·I·R) */}
          {inputMode === 'record' && intervalPaceSec > 0 && (
            <div className={s.card}>
              <div className={s.cardLabel}>
                <span>강도별 페이스</span>
                <span className={s.cardLabelHint}>VDOT {vdotInfo.vdot.toFixed(1)} 기준</span>
              </div>
              <table className={s.recoveryTable}>
                <thead>
                  <tr>
                    <th scope="col">강도</th>
                    <th scope="col">1km 페이스</th>
                    <th scope="col">400m</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>E 이지</td>
                    <td>{fmtMS(paceFromVdot(vdotInfo.vdot, E_FAST_PCT))}~{fmtMS(getPace(vdotInfo.vdot, 'E'))}</td>
                    <td>—</td>
                  </tr>
                  {(['M', 'T', 'I', 'R'] as const).map(k => (
                    <tr key={k}>
                      <td>{k} {k === 'M' ? '마라톤' : k === 'T' ? '역치' : k === 'I' ? '인터벌' : '반복주'}</td>
                      <td>{fmtMS(getPace(vdotInfo.vdot, k))}</td>
                      <td>{fmtMS(getPace(vdotInfo.vdot, k) * 0.4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
                ※ Daniels 공식의 %VO₂max 강도(E {Math.round(INTENSITY_PCT.E * 100)}~{Math.round(E_FAST_PCT * 100)}%, M {Math.round(INTENSITY_PCT.M * 100)}%, T {Math.round(INTENSITY_PCT.T * 100)}%, I {Math.round(INTENSITY_PCT.I * 100)}%, R {Math.round(INTENSITY_PCT.R * 100)}%)로 계산했습니다.
              </p>
            </div>
          )}

          {/* 거리별 랩타임 */}
          {lapRows.length > 0 && intervalPaceSec > 0 && (
            <div className={s.card}>
              <div className={s.cardLabel}>
                <span>거리별 랩타임</span>
                <span className={s.cardLabelHint}>트랙 1바퀴 = 400m</span>
              </div>
              <table className={s.lapTable}>
                <thead>
                  <tr>
                    <th scope="col">거리</th>
                    <th scope="col">랩타임</th>
                    <th scope="col">1바퀴</th>
                    <th scope="col">트랙</th>
                    <th scope="col"></th>
                  </tr>
                </thead>
                <tbody>
                  {lapRows.map(r => {
                    const label = `${r.distance}m`
                    const time = fmtMS(r.lapSec)
                    // 1바퀴(400m) 페이스 — 0.1초 반올림이 60.0이 되면 분으로 올림
                    const lapTime400 = (r.lapSec * 400) / r.distance
                    let min400 = Math.floor(lapTime400 / 60)
                    let sec400 = Math.round((lapTime400 - min400 * 60) * 10) / 10
                    if (sec400 >= 60) { sec400 -= 60; min400 += 1 }
                    const lap400Str = `${min400}:${sec400.toFixed(1).padStart(4, '0')}`
                    return (
                      <tr key={r.distance} className={STANDARD_DISTANCES.has(r.distance) ? s.standardRow : ''}>
                        <td>{r.distance >= 1000 ? `${r.distance / 1000}km` : `${r.distance}m`}</td>
                        <td>{time}</td>
                        <td style={{ color: 'var(--cyan-600)', fontFamily: 'var(--font-sans)', fontWeight: 700 }}>{lap400Str}</td>
                        <td>{r.laps}바퀴</td>
                        <td>
                          <button
                            className={`${s.lapCopyBtn} ${copiedKey === label ? s.copied : ''}`}
                            onClick={() => copyLap(label, time)}
                            type="button"
                          >
                            {copiedKey === label ? '✓' : '복사'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className={s.lapHint}>
                <strong>1바퀴(400m) 페이스 일정성</strong>이 인터벌 효과 ★. 첫 바퀴 너무 빠르면 후반 무너짐. GPS 시계로 200m·400m별 페이스 확인 권장.
              </p>
            </div>
          )}

          {/* 추천 인터벌 세션 — 거리·횟수 직접 선택 */}
          {intervalPaceSec > 0 && (
            <div className={s.recoCard}>
              <p className={s.recoTitle}>추천 인터벌 세션</p>
              <p className={s.recoSubLabel}>인터벌 거리와 반복 횟수를 고르면 워밍업~쿨다운 전체 세션을 정리해 드려요</p>

              <div className={s.customGrid}>
                <div>
                  <span className={s.subLabel}>인터벌 거리</span>
                  <div className={s.customDistGrid}>
                    {[200, 400, 600, 800, 1000, 1200, 1600, 2000].map(d => (
                      <button key={d} type="button" aria-pressed={customDist === d}
                        className={`${s.customDistBtn} ${customDist === d ? s.customDistBtnActive : ''}`}
                        onClick={() => setCustomDist(d)}>
                        {d >= 1000 ? `${d / 1000}km` : `${d}m`}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className={s.subLabel} htmlFor="interval-training-custom-reps">반복 횟수: {customReps}회</label>
                  <div className={s.sliderRow}>
                    <input id="interval-training-custom-reps" type="range" min={1} max={12} value={customReps}
                      onChange={e => setCustomReps(Number(e.target.value))} />
                    <span className={s.sliderValue}>{customReps}회</span>
                  </div>
                </div>
              </div>

              {(() => {
                const lapSec = (intervalPaceSec * customDist) / 1000
                const distLabel = customDist >= 1000 ? `${customDist / 1000}km` : `${customDist}m`
                const paceKm = fmtMS(intervalPaceSec)
                const recoveryReps = Math.max(0, customReps - 1)
                // 강도 표시는 실제로 쓰는 페이스를 따른다 — 기록 모드는 훈련 목적의 강도(R·I·T),
                // 목표 페이스 모드는 강도를 알 수 없어 거리로 어림한다(예전엔 항상 거리로 정해 5km 목적 400m가 I 페이스인데 'R'로 표시됨)
                const sessionIntensity: Intensity = inputMode === 'record'
                  ? GOAL_INTENSITY[goal]
                  : customDist <= 400 ? 'R' : customDist <= 1200 ? 'I' : 'T'
                const intensityLabel = sessionIntensity === 'R' ? 'R · 스피드 (반복주)'
                  : sessionIntensity === 'I' ? 'I · V̇O₂max (인터벌)'
                  : 'T · 역치 (템포)'
                // 회복은 강도 규칙을 따른다(예전엔 거리만 보고 200/400/600m로 잡아 R·T 회복이 아래 표와 어긋남)
                const rec = recoveryPlan(sessionIntensity, customDist, lapSec) ?? { what: '가벼운 조깅', time: '', sec: 0 }
                // Daniels: R은 한 번 2분 이내, I는 3~5분 반복이 기준 — 넘으면 거리를 줄이라는 안내
                const tooLong = sessionIntensity === 'R' ? lapSec > 120 : sessionIntensity === 'I' ? lapSec > 300 : false
                const warmupSec = 9 * 60   // 1.5km 가벼운 조깅
                const cooldownSec = 9 * 60
                const totalSec = lapSec * customReps + rec.sec * recoveryReps + warmupSec + cooldownSec
                const fastKm = (customDist * customReps) / 1000
                return (
                  <>
                  <div className={s.sessionPlan}>
                    <div className={s.sessionRow}>
                      <span className={s.sessionStage}>워밍업</span>
                      <span className={s.sessionDetail}>1.5km 가벼운 조깅 + 동적 스트레칭</span>
                    </div>
                    <div className={`${s.sessionRow} ${s.sessionRowMain}`}>
                      <span className={s.sessionStage}>러닝 (빠르게)</span>
                      <span className={s.sessionDetail}>
                        <strong>{distLabel}</strong>
                        <span className={s.sessionSep}>×</span>
                        <strong>{customReps}회</strong>
                        <span className={s.sessionPace}>{paceKm}/km</span>
                      </span>
                    </div>
                    {recoveryReps > 0 && (
                      <div className={s.sessionRow}>
                        <span className={s.sessionStage}>회복 (조깅)</span>
                        <span className={s.sessionDetail}>
                          <strong>{rec.what}</strong>
                          <span className={s.sessionSep}>×</span>
                          <strong>{recoveryReps}회</strong>
                          {rec.time && <span className={s.sessionPaceMuted}>({rec.time})</span>}
                        </span>
                      </div>
                    )}
                    <div className={s.sessionRow}>
                      <span className={s.sessionStage}>쿨다운</span>
                      <span className={s.sessionDetail}>1.5km 가벼운 조깅 + 정적 스트레칭</span>
                    </div>
                    <div className={s.sessionDivider} />
                    <div className={s.sessionRow}>
                      <span className={s.sessionStage}>총 빠른 거리</span>
                      <span className={s.sessionDetail}><strong>{fastKm.toFixed(1)}km</strong></span>
                    </div>
                    <div className={s.sessionRow}>
                      <span className={s.sessionStage}>예상 소요 시간</span>
                      <span className={s.sessionDetail}><strong>약 {Math.round(totalSec / 60)}분</strong></span>
                    </div>
                    <div className={s.sessionRow}>
                      <span className={s.sessionStage}>강도</span>
                      <span className={s.sessionDetail}>{intensityLabel}</span>
                    </div>
                  </div>
                  {tooLong && (
                    <p className={s.recoHint}>
                      ※ {sessionIntensity === 'R'
                        ? `R 강도는 한 번에 2분 이내(보통 200~400m) 반복이 기준입니다. ${distLabel} 1회가 ${fmtMS(lapSec)}라 R로 뛰기엔 길어요 — 거리를 줄이세요.`
                        : `I 강도는 한 번에 3~5분 반복이 기준입니다. ${distLabel} 1회가 ${fmtMS(lapSec)}로 5분을 넘으니 거리를 줄이세요.`}
                    </p>
                  )}
                  </>
                )
              })()}
              <p className={s.recoHint}>
                초보는 위 횟수의 50~70%부터, 컨디션이 좋으면 1~2회 추가. 회복 조깅을 너무 빠르게 하면 다음 구간이 무너집니다.
              </p>
            </div>
          )}

          {/* 회복 가이드 */}
          {intervalPaceSec > 0 && (
            <div className={s.card}>
              <div className={s.cardLabel}>
                <span>회복 시간·거리 가이드</span>
                <span className={s.cardLabelHint}>강도 ↑ → 회복 ↑</span>
              </div>
              <table className={s.recoveryTable}>
                <thead>
                  <tr>
                    <th scope="col">강도</th>
                    <th scope="col">회복 시간</th>
                    <th scope="col">회복 거리</th>
                  </tr>
                </thead>
                <tbody>
                  {/* Daniels' Running Formula 기준 — R 2~3배(또는 같은 거리 조깅) · I 같거나 짧게 · T 크루즈 인터벌 5분당 1분 */}
                  <tr><td>R 페이스</td><td>운동 시간의 2~3배</td><td>운동 거리와 같게</td></tr>
                  <tr><td>I 페이스</td><td>운동 시간과 같거나 짧게</td><td>운동 거리의 50% 안팎</td></tr>
                  <tr><td>T 페이스</td><td>5분 달리기당 약 1분</td><td>짧은 조깅·제자리 휴식</td></tr>
                </tbody>
              </table>
            </div>
          )}

          {/* 과훈련 경고 */}
          <div className={s.warnCard}>
            <p className={s.warnTitle}>안전한 인터벌 훈련을 위해</p>
            <ul className={s.warnList}>
              <li>1회 세션의 빠른 구간은 주간 거리의 T 10%·I 8%·R 5% 이내</li>
              <li>인터벌은 보통 주 1~2회까지 (초보 주 1회)</li>
              <li>전날 장거리주·고강도 후에는 피하기</li>
              <li>통증·이상 증상 시 즉시 중단</li>
              <li>부상 이력 있다면 단계적 진행 권장</li>
            </ul>
          </div>

          {intervalPaceSec > 0 && (
            <button className={`${s.copyBtn} ${resultCopied ? s.copied : ''}`} onClick={copyResult}>
              {resultCopied ? '✓ 복사됨' : '결과 복사하기'}
            </button>
          )}
        </>
      )}

      {/* ──────────── TAB 2: 야소 800 ──────────── */}
      {tab === 'yasso' && (
        <>
          <div className={s.card}>
            <div className={s.cardLabel}>
              <span>야소 800 모드</span>
              <span className={s.cardLabelHint}>기록 → 예측 / 목표 → 페이스 역산</span>
            </div>
            <div className={`${s.modeToggle} ${s.modeToggleStack}`}>
              <button type="button" aria-pressed={yassoMode === 'A'} className={`${s.modeBtn} ${s.modeRecord} ${yassoMode === 'A' ? s.modeActive : ''}`} onClick={() => setYassoMode('A')}>A. 800m 기록 → 풀코스 예측</button>
              <button type="button" aria-pressed={yassoMode === 'B'} className={`${s.modeBtn} ${s.modeTarget} ${yassoMode === 'B' ? s.modeActive : ''}`} onClick={() => setYassoMode('B')}>B. 목표 풀코스 → 야소 페이스</button>
            </div>

            {yassoMode === 'A' && (
              <>
                <span className={s.subLabel}>800m 평균 기록 (분 : 초)</span>
                <div className={s.timeInputRow}>
                  <input className={s.timeInput} aria-label="800m 평균 기록 분" type="number" inputMode="numeric" min="0" value={yMin} onChange={e => setYMin(e.target.value)} />
                  <span className={s.timeColon}>:</span>
                  <input className={s.timeInput} aria-label="800m 평균 기록 초" type="number" inputMode="numeric" min="0" max="59" value={yYsec} onChange={e => setYYsec(e.target.value)} />
                </div>
                <div style={{ marginTop: 12 }}>
                  <label className={s.subLabel} htmlFor="interval-training-yasso-reps">반복 횟수: {yReps}회</label>
                  <div className={s.sliderRow}>
                    <input id="interval-training-yasso-reps" type="range" min={1} max={12} value={yReps} onChange={e => setYReps(Number(e.target.value))} />
                    <span className={s.sliderValue}>{yReps}회</span>
                  </div>
                </div>
                <div style={{ marginTop: 12 }}>
                  <span className={s.subLabel}>회복 시간 (선택)</span>
                  <div className={s.timeInputRow}>
                    <input className={s.timeInput} aria-label="회복 시간 분" type="number" inputMode="numeric" min="0" value={yRecMin} onChange={e => setYRecMin(e.target.value)} />
                    <span className={s.timeColon}>:</span>
                    <input className={s.timeInput} aria-label="회복 시간 초" type="number" inputMode="numeric" min="0" max="59" value={yRecSec} onChange={e => setYRecSec(e.target.value)} />
                  </div>
                </div>

                <div style={{ marginTop: 14 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, color: 'var(--muted)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={showSplits} onChange={e => setShowSplits(e.target.checked)} />
                    회별 기록 입력 (후반 저하 분석)
                  </label>
                  {showSplits && (
                    <div style={{ marginTop: 10 }}>
                      <span className={s.subLabel}>각 회 기록 (분:초 또는 초)</span>
                      <div className={s.splitsRow}>
                        {Array.from({ length: yReps }, (_, i) => (
                          <input
                            key={i}
                            className={s.splitInput}
                            aria-label={`${i + 1}회차 800m 기록`}
                            type="text"
                            placeholder={`#${i + 1}`}
                            value={splitsRaw[i] ?? ''}
                            onChange={e => {
                              const next = [...splitsRaw]
                              next[i] = e.target.value
                              setSplitsRaw(next)
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {yassoMode === 'B' && (
              <>
                <span className={s.subLabel}>목표 풀코스 기록 (시 : 분)</span>
                <div className={s.timeInputRow}>
                  <input className={s.timeInput} aria-label="목표 풀코스 시간" type="number" inputMode="numeric" min="0" value={tgH} onChange={e => setTgH(e.target.value)} />
                  <span className={s.timeColon}>:</span>
                  <input className={s.timeInput} aria-label="목표 풀코스 분" type="number" inputMode="numeric" min="0" max="59" value={tgM} onChange={e => setTgM(e.target.value)} />
                </div>
              </>
            )}
          </div>

          {/* HERO */}
          <div role="status">
          {yassoCalc.mode === 'A' && yassoCalc.avg800 > 0 && (
            <ResultBand>
              <div className={`${s.hero} ui-receipt`}>
                <p className={s.heroLead}>야소 800 풀코스 예측</p>
                <div>
                  <span className={s.heroNum}><RollingNumber value={fmtHMS(yassoCalc.predictSec)} /></span>
                </div>
                <p className={s.heroSub}>
                  평균 800m <span className={s.heroSubAccent}>{fmtMS(yassoCalc.avg800)}</span> × {yReps}회
                </p>
                <span className={`${s.relBadge} ${yassoCalc.reliability === 'high' ? s.relHigh : yassoCalc.reliability === 'mid' ? s.relMid : s.relLow}`}>
                  {yassoCalc.reliability === 'high' ? '높은 신뢰도' : yassoCalc.reliability === 'mid' ? '✓ 일반적 신뢰도' : '참고 수준 (안정성 부족)'}
                </span>
                {!yassoCalc.hasSplits && yReps >= 10 && (
                  <p className={s.heroSub} style={{ marginTop: 8 }}>회별 기록을 입력하면 편차를 확인해 신뢰도를 더 정확히 판정합니다.</p>
                )}
              </div>
            </ResultBand>
          )}

          {yassoCalc.mode === 'B' && yassoCalc.yassoSec > 0 && (
            <ResultBand>
              <div className={`${s.hero} ui-receipt`}>
                <p className={s.heroLead}>필요 야소 800 페이스</p>
                <div>
                  <span className={s.heroNum}><RollingNumber value={fmtMS(yassoCalc.yassoSec)} /></span>
                  <span className={s.heroUnit}>/800m</span>
                </div>
                <p className={s.heroSub}>
                  목표 풀코스 <span className={s.heroSubAccent}>{tgH}:{pad(n(tgM, 0))}:00</span> 기준
                </p>
              </div>
            </ResultBand>
          )}
          </div>

          {/* 후반 저하 분석 */}
          {yassoCalc.mode === 'A' && yassoCalc.hasSplits && yassoCalc.firstHalfAvg > 0 && (
            <div className={s.card}>
              <div className={s.cardLabel}>
                <span>후반 저하 분석</span>
                <span className={s.cardLabelHint}>전반 vs 후반 평균</span>
              </div>
              <table className={s.recoveryTable}>
                <thead>
                  <tr>
                    <th scope="col">구간</th>
                    <th scope="col">평균 800m</th>
                    <th scope="col">차이</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>전반</td>
                    <td>{fmtMS(yassoCalc.firstHalfAvg)}</td>
                    <td>—</td>
                  </tr>
                  <tr>
                    <td>후반</td>
                    <td>{fmtMS(yassoCalc.secondHalfAvg)}</td>
                    <td style={{ color: yassoCalc.decline < 5 ? 'var(--emerald-600)' : yassoCalc.decline < 10 ? 'var(--yellow-700)' : 'var(--red-600)' }}>
                      {yassoCalc.decline > 0 ? '+' : ''}{yassoCalc.decline.toFixed(1)}초
                    </td>
                  </tr>
                </tbody>
              </table>
              <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
                ※ 후반 저하 <strong style={{ color: 'var(--text)' }}>5초 미만 양호</strong>, 10초 이상은 지구력 부족 가능성
              </p>
            </div>
          )}

          {/* 야소 800 안내 카드 */}
          <div className={s.yassoNote}>
            <p className={s.yassoNoteTitle}>야소 800은 풀코스 기록을 보장하는 공식이 아닙니다</p>
            <div className={s.yassoNoteText}>
              실제 풀코스 기록은 다음에 크게 좌우됩니다:
              <ul>
                <li>주간 누적 거리 (60km 이상 권장)</li>
                <li>장거리주 (30km 이상 1~2회)</li>
                <li>마라톤 페이스 지속주</li>
                <li>보급 전략·날씨·코스</li>
                <li>후반 페이스 유지력</li>
              </ul>
              <p style={{ marginTop: 10, color: 'var(--text)', fontWeight: 600 }}>
                야소 800은 <strong style={{ color: 'color-mix(in srgb, var(--orange-600) 75%, var(--text))' }}>스피드 능력 지표</strong>이며, 지구력 평가는 별도 필요합니다.
              </p>
            </div>
          </div>

          {/* 모드 B 단계적 추천 */}
          {yassoCalc.mode === 'B' && yassoCalc.yassoSec > 0 && (
            <div className={s.card}>
              <div className={s.cardLabel}>
                <span>야소 800 단계적 진행 (8주 추천)</span>
              </div>
              <table className={s.yassoTable}>
                <thead>
                  <tr><th scope="col">주차</th><th scope="col">메뉴</th><th scope="col">비고</th></tr>
                </thead>
                <tbody>
                  {[
                    { w: '1주차', m: '800m × 4회',           note: '시작' },
                    { w: '2주차', m: '800m × 5회',           note: '적응' },
                    { w: '3주차', m: '800m × 6회',           note: '발전' },
                    { w: '4주차', m: '800m × 6회 (회복주)',  note: '회복' },
                    { w: '5주차', m: '800m × 7회',           note: '강도 ↑' },
                    { w: '6주차', m: '800m × 8회',           note: '강도 ↑' },
                    { w: '7주차', m: '800m × 9회',           note: '피크' },
                    { w: '8주차', m: '800m × 10회',          note: '최종 평가' },
                  ].map((r, i) => (
                    <tr key={i}>
                      <td>{r.w}</td>
                      <td>{r.m}</td>
                      <td>{r.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
                목표 페이스: <strong style={{ color: 'var(--yellow-700)', fontFamily: 'var(--font-sans)' }}>{fmtMS(yassoCalc.yassoSec)}/800m</strong>, 회복: 같은 시간({fmtMS(yassoCalc.yassoSec)}) 조깅
              </p>
            </div>
          )}

          <button className={`${s.copyBtn} ${resultCopied ? s.copied : ''}`} onClick={copyResult}>
            {resultCopied ? '✓ 복사됨' : '결과 복사하기'}
          </button>
        </>
      )}

      {/* ──────────── TAB 3: 훈련 스케줄 ──────────── */}
      {tab === 'schedule' && (
        <>
          {/* 한국 인기 대회 빠른 입력 — 고르면 남은 주·종목을 채워 주는 도우미라 접어 둔다(펼치면 약 420px) */}
          <details className={`ui-opts ${s.opts}`} open={raceOpen} onToggle={e => setRaceOpen(e.currentTarget.open)}>
            <summary>
              <span className="ui-optsL">한국 인기 대회 빠른 선택</span>
              <span className="ui-optsV">고르면 대회까지 남은 주·종목 자동 입력</span>
              <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
            </summary>
            <div className="ui-optsBody">
            <div className={s.raceGrid} style={{ marginTop: 14 }}>
              {KOREA_RACES.map(race => {
                const { date, days, weeks } = raceTiming(race.rule)
                return (
                  <button key={race.name} type="button"
                    className={s.raceBtn}
                    onClick={() => {
                      setWeeksLeft(weeks)  // 스케줄은 4~16주 클램프, 표시는 실제 D-day
                      // 자동으로 풀 또는 하프 선택
                      const nextType: SchedRaceType = race.distances.includes('풀') ? 'marathon'
                        : race.distances.includes('하프') ? 'half' : '10k'
                      if (nextType !== schedRaceType) {
                        // 종목만 바꾸면 기존 기록(예: 10km 48:00)을 풀 기록으로 읽어 VDOT가 폭증하므로
                        // 같은 VDOT의 새 종목 환산 기록으로 함께 바꾼다
                        setSchedRecord(convertRecord(schedule.vdot, nextType))
                        setSchedRaceType(nextType)
                      }
                    }}>
                    <span className={s.raceMonth}>{date.getMonth() + 1}월 {date.getDate()}일경</span>
                    <span className={s.raceName}>{race.name}</span>
                    <span className={s.raceMeta}>{race.distances} · {days === 0 ? 'D-day' : `D-${days}`}</span>
                  </button>
                )
              })}
            </div>
            <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
              ※ 개최일은 최근 개최 요일을 기준으로 추정한 날짜라 실제와 다를 수 있으니 공식 공지를 확인하세요. 대회를 고르면 입력해 둔 기록이 같은 실력(VDOT)의 해당 종목 환산 기록으로 바뀝니다.
            </p>
            </div>
          </details>

          <div className={s.card}>
            <div className={s.cardLabel}>
              <span>현재 상태 입력</span>
            </div>
            <label className={s.subLabel} htmlFor="interval-training-weekly-km">주간 러닝 거리: {weeklyKm}km</label>
            <div className={s.sliderRow}>
              <input id="interval-training-weekly-km" type="range" min={0} max={150} step={5} value={weeklyKm} onChange={e => setWeeklyKm(Number(e.target.value))} />
              <span className={s.sliderValue}>{weeklyKm}km</span>
            </div>

            <div style={{ marginTop: 14 }}>
              <span className={s.subLabel}>최근 기록</span>
              <div className={`${s.recordTabs} ${s.recordTabs4}`}>
                <button type="button" aria-pressed={schedRaceType === '5k'} className={`${s.recordTabBtn} ${schedRaceType === '5k'   ? s.recordTabActive : ''}`} onClick={() => { setSchedRaceType('5k'); setSchedRecord(SCHED_DEFAULT_RECORD['5k']) }}>5km</button>
                <button type="button" aria-pressed={schedRaceType === '10k'} className={`${s.recordTabBtn} ${schedRaceType === '10k'  ? s.recordTabActive : ''}`} onClick={() => { setSchedRaceType('10k'); setSchedRecord(SCHED_DEFAULT_RECORD['10k']) }}>10km</button>
                <button type="button" aria-pressed={schedRaceType === 'half'} className={`${s.recordTabBtn} ${schedRaceType === 'half' ? s.recordTabActive : ''}`} onClick={() => { setSchedRaceType('half'); setSchedRecord(SCHED_DEFAULT_RECORD.half) }}>하프</button>
                <button type="button" aria-pressed={schedRaceType === 'marathon'} className={`${s.recordTabBtn} ${schedRaceType === 'marathon' ? s.recordTabActive : ''}`} onClick={() => { setSchedRaceType('marathon'); setSchedRecord(SCHED_DEFAULT_RECORD.marathon) }}>풀</button>
              </div>
              <div className={s.timeInputRow}>
                <input className={s.timeInput} aria-label="최근 기록 분" type="number" inputMode="numeric" min="0" value={schedRecord.min} onChange={e => setSchedRecord(r => ({ ...r, min: e.target.value }))} />
                <span className={s.timeColon}>:</span>
                <input className={s.timeInput} aria-label="최근 기록 초" type="number" inputMode="numeric" min="0" max="59" value={schedRecord.sec} onChange={e => setSchedRecord(r => ({ ...r, sec: e.target.value }))} />
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <label className={s.subLabel} htmlFor="interval-training-weeks-left">대회까지 남은 주: {weeksLeft}주</label>
              <div className={s.sliderRow}>
                <input id="interval-training-weeks-left" type="range" min={4} max={16} value={weeksLeft} onChange={e => setWeeksLeft(Number(e.target.value))} />
                <span className={s.sliderValue}>{weeksLeft}주</span>
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <span className={s.subLabel}>인터벌 경험</span>
              <div className={s.recordTabs}>
                <button type="button" aria-pressed={experience === 'none'} className={`${s.recordTabBtn} ${experience === 'none'    ? s.recordTabActive : ''}`} onClick={() => setExperience('none')}>없음</button>
                <button type="button" aria-pressed={experience === 'some'} className={`${s.recordTabBtn} ${experience === 'some'    ? s.recordTabActive : ''}`} onClick={() => setExperience('some')}>조금</button>
                <button type="button" aria-pressed={experience === 'regular'} className={`${s.recordTabBtn} ${experience === 'regular' ? s.recordTabActive : ''}`} onClick={() => setExperience('regular')}>꾸준히</button>
              </div>
            </div>

            {/* 두 체크박스 — 한 줄에 안 들어가면 통째로 다음 줄로(예전엔 반 칸에서 '(-10%)'가 꺾임) */}
            <div className={s.checkPair}>
              <label className={s.checkItem}>
                <input type="checkbox" checked={trackOk} onChange={e => setTrackOk(e.target.checked)} />
                트랙 이용 가능
              </label>
              <label className={s.checkItem}>
                <input type="checkbox" checked={injuryHistory} onChange={e => setInjuryHistory(e.target.checked)} />
                부상 이력 있음 (-10%)
              </label>
            </div>

            <div style={{ marginTop: 14 }}>
              <span className={s.subLabel}>주당 인터벌 횟수</span>
              <div className={s.modeToggle}>
                <button type="button" aria-pressed={intervalsPerWeek === 1} className={`${s.modeBtn} ${s.modeRecord} ${intervalsPerWeek === 1 ? s.modeActive : ''}`} onClick={() => setIntervalsPerWeek(1)}>주 1회 (안전)</button>
                <button type="button" aria-pressed={intervalsPerWeek === 2} className={`${s.modeBtn} ${s.modeTarget} ${intervalsPerWeek === 2 ? s.modeActive : ''}`} onClick={() => setIntervalsPerWeek(2)}>주 2회 (도전)</button>
              </div>
            </div>
          </div>

          {schedule.vdot > 0 && !isVdotInRange(schedule.vdot) && (
            <div className={s.warnCard} role="status">
              <p className={s.warnTitle}>기록을 확인해 주세요</p>
              <p style={{ fontSize: 15, color: 'var(--text)', lineHeight: 1.7 }}>
                입력한 기록의 VDOT는 {schedule.vdot.toFixed(1)}로, 스케줄을 만드는 범위(VDOT {VDOT_MIN}~{VDOT_MAX})를 벗어납니다. 기록이 선택한 종목(5km·10km·하프·풀)의 기록인지, 분·초가 맞는지 확인하세요.
              </p>
            </div>
          )}

          {/* 스케줄 표 + 좁은 칸용 주차 카드 — 칸 폭(컨테이너)으로 바꾼다. 아이폰 듀오 펼친 화면(867px)은
              옆 레일 때문에 칸이 좁아 6칸 표가 '800m × 6회'까지 꺾였다 */}
          <div className={s.schedArea}>
          {schedule.weeks.length > 0 && isVdotInRange(schedule.vdot) && (
            <div className={s.card}>
              <div className={s.cardLabel}>
                <span>{weeksLeft}주 인터벌 스케줄</span>
                <span className={s.cardLabelHint}>VDOT {schedule.vdot.toFixed(1)} 기준</span>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className={s.scheduleTable}>
                  <thead>
                    <tr>
                      <th scope="col">주차</th>
                      <th scope="col">메뉴</th>
                      <th scope="col" style={{ textAlign: 'right' }}>페이스</th>
                      <th scope="col">회복</th>
                      <th scope="col" style={{ textAlign: 'right' }}>총거리</th>
                      <th scope="col" style={{ textAlign: 'center' }}>강도</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedule.weeks.map(w => {
                      const lapSec = (w.pace1 * w.menu1.dist) / 1000
                      const distLabel = w.menu1.dist >= 1000 ? `${w.menu1.dist / 1000}km` : `${w.menu1.dist}m`
                      const fastKm = (w.menu1.dist * w.menu1.reps) / 1000
                      const fastKm2 = w.menu2 ? (w.menu2.dist * w.menu2.reps) / 1000 : 0
                      const totalKm = fastKm + fastKm2 + 3 * (w.menu2 ? 2 : 1) // 세션별 워밍업·쿨다운 각 3km
                      const phaseColor =
                        w.phase === 'adapt'   ? 'var(--emerald-600)' :
                        w.phase === 'develop' ? 'var(--yellow-700)' :
                        w.phase === 'recover' ? 'var(--cyan-600)' :
                        w.phase === 'peak'    ? 'var(--red-600)' :
                        'var(--orange-600)'
                      return (
                        <tr key={w.week}>
                          <td style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--text)' }}>{w.week}주차</td>
                          <td style={{ color: 'var(--text)', fontSize: 15, fontWeight: 500 }}>
                            {w.menu1.name}
                            {w.menu2 && <><br /><span style={{ fontSize: 13, color: 'var(--muted)' }}>+ {w.menu2.name}</span></>}
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--accent)', fontSize: 15 }}>
                            {fmtMS(lapSec)}<span style={{ fontSize: 13, color: 'var(--muted)', marginLeft: 2 }}>/{distLabel}</span>
                          </td>
                          <td style={{ color: 'var(--muted)', fontSize: 14 }}>{recoveryText(w.menu1, lapSec)}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--text)', fontSize: 15 }}>
                            {totalKm.toFixed(1)}km
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span className={s.phaseBadge} style={{ background: `color-mix(in srgb, ${phaseColor} 13%, transparent)`, color: `color-mix(in srgb, ${phaseColor} 75%, var(--text))`, borderColor: `color-mix(in srgb, ${phaseColor} 33%, transparent)` }}>
                              {w.label}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 모바일 카드 뷰 (xs 화면 전용) */}
          {schedule.weeks.length > 0 && isVdotInRange(schedule.vdot) && (
            <div className={s.scheduleCardsMobile}>
              {schedule.weeks.map(w => {
                const lapSec = (w.pace1 * w.menu1.dist) / 1000
                const distLabel = w.menu1.dist >= 1000 ? `${w.menu1.dist / 1000}km` : `${w.menu1.dist}m`
                const fastKm = (w.menu1.dist * w.menu1.reps) / 1000
                const fastKm2 = w.menu2 ? (w.menu2.dist * w.menu2.reps) / 1000 : 0
                const totalKm = fastKm + fastKm2 + 3 * (w.menu2 ? 2 : 1)
                const phaseColor =
                  w.phase === 'adapt'   ? 'var(--emerald-600)' :
                  w.phase === 'develop' ? 'var(--yellow-700)' :
                  w.phase === 'recover' ? 'var(--cyan-600)' :
                  w.phase === 'peak'    ? 'var(--red-600)' :
                  'var(--orange-600)'
                return (
                  <div key={w.week} className={s.weekCard} style={{ borderLeftColor: phaseColor }}>
                    <div className={s.weekCardHead}>
                      <span className={s.weekCardNum}>{w.week}주차</span>
                      <span className={s.phaseBadge} style={{ background: `color-mix(in srgb, ${phaseColor} 13%, transparent)`, color: `color-mix(in srgb, ${phaseColor} 75%, var(--text))`, borderColor: `color-mix(in srgb, ${phaseColor} 33%, transparent)` }}>
                        {w.label}
                      </span>
                    </div>
                    <div className={s.weekCardBody}>
                      <div><strong>{w.menu1.name}</strong>{w.menu2 && <span style={{ color: 'var(--muted)', fontSize: 13 }}> · + {w.menu2.name}</span>}</div>
                      <div className={s.weekCardMeta}>
                        <span>페이스: <strong style={{ color: 'var(--accent)' }}>{fmtMS(lapSec)}/{distLabel}</strong></span>
                        <span>회복: {recoveryText(w.menu1, lapSec)}</span>
                        <span>총: <strong>{totalKm.toFixed(1)}km</strong></span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          </div>

          {/* 워밍업·쿨다운 공통 안내 (별도 카드) */}
          {schedule.weeks.length > 0 && (
            <div className={s.warmupCard}>
              <p className={s.warmupTitle}>모든 주차 공통</p>
              <ul className={s.warmupList}>
                <li><strong>워밍업</strong>: 1.5km 가벼운 조깅 + 동적 스트레칭 5~10분</li>
                <li><strong>쿨다운</strong>: 1.5km 가벼운 조깅 + 정적 스트레칭</li>
                <li>인터벌 전날: 휴식 또는 30분 이내 가벼운 조깅</li>
                <li>주 {intervalsPerWeek}회 인터벌 (선택값 기준)</li>
                <li>컨디션 ↓ 또는 통증 시 즉시 중단·휴식</li>
                {!trackOk && <li style={{ color: 'var(--orange-600)' }}>트랙 없음: GPS 시계 거리 기반 또는 시간 기반 인터벌로 대체</li>}
              </ul>
            </div>
          )}

          {/* 마라톤 추가 안내 */}
          {schedRaceType === 'marathon' && (
            <div className={s.marathonExtra}>
              <strong>인터벌만으로는 풀코스 준비가 부족합니다</strong>
              <p style={{ marginTop: 6, color: 'var(--muted)' }}>다음 훈련도 함께 필요합니다:</p>
              <ul>
                <li>주말 장거리주 (점진적 증가, 30km까지)</li>
                <li>마라톤 페이스 지속주 (월 1~2회)</li>
                <li>보급 연습 (대회 페이스에서 젤·물 섭취)</li>
                <li>누적 주간 거리 60km 이상 (목표 3시간 30분 기준)</li>
              </ul>
            </div>
          )}

          <button className={`${s.copyBtn} ${resultCopied ? s.copied : ''}`} onClick={copyResult}>
            {resultCopied ? '✓ 복사됨' : '결과 복사하기'}
          </button>
        </>
      )}

      {/* ──────────── TAB 4: 이지·LSD (구 /tools/sports/lsd) ──────────── */}
      {/* 비활성 시 hidden(display:none) → 접근성 트리에서도 빠져 role="status"는 활성 탭 1개만 노출 */}
      {easyVisited && (
        <div hidden={tab !== 'easy'}>
          <EasyTab />
        </div>
      )}
    </div>
  )
}
