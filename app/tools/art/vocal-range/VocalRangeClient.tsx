'use client'
/* eslint-disable react-hooks/set-state-in-effect -- 측정 단계 값·기록 불러오기는 effect에서 상태로 옮긴다(레포 관례) */

import { useEffect, useMemo, useRef, useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'
import ShareResult from '@/components/ShareResult'
import { useUrlParams } from '@/components/useUrlParams'
import styles from './vocal-range.module.css'
import { todayStr } from '@/lib/date'
import {
  VocalAnalyzer, PITCH_LIMITS, detectStableNotes, calcRangeStats,
  type PitchSample, type StableNote, type FrameKind, type MicErrorCode,
} from './pitchAnalyzer'
import { midiToNote, midiCents, NOTE_NAMES } from './noteUtils'
import {
  VOCAL_RANGES, LEGACY_CLASS_NAMES, matchSongs, vocalClassCandidates, vocalShare, vocalShareInput, type VocalGender,
} from './vocalData'

type Tab = 'live' | 'measure' | 'result' | 'log'

const TABS: { id: Tab; name: string }[] = [
  { id: 'live',    name: '실시간' },
  { id: 'measure', name: '음역 측정' },
  { id: 'result',  name: '결과·노래' },
  { id: 'log',     name: '측정 기록' },
]

type Step = 'low' | 'high' | 'falsetto'
const STEPS: { id: Step; title: string; desc: string; valueLabel: string }[] = [
  { id: 'low', title: '최저음', valueLabel: '최저',
    desc: '‘아—’를 점점 낮게 내려 보세요. 편하게 낼 수 있는 가장 낮은 음에서 1~2초 유지하면 기록돼요.' },
  { id: 'high', title: '진성 최고음', valueLabel: '진성 최고',
    desc: '‘아—’를 점점 높게 올려 보세요. 편안한 음색과 호흡을 유지할 수 있는 음까지만 — 억지로 쥐어짜지 마세요.' },
  { id: 'falsetto', title: '가성 최고음 (선택)', valueLabel: '가성 최고',
    desc: '가성으로 가장 높은 음을 길게 내 보세요. 무리하지 마세요.' },
]

interface MeasureRecord {
  id: string
  date: string
  lowestMidi: number
  highestMidi: number
  rangeSemitones: number
  classId: string
}

const STORAGE_KEY = 'youtil_vocal_range_v1'

/* 마이크 오류 — DOMException.name(+ pitchAnalyzer가 붙이는 코드)별 안내. 영어 원문 메시지는 보여 주지 않는다.
   이름 근거: MDN getUserMedia 'Exceptions'(NotAllowedError·NotFoundError·NotReadableError·OverconstrainedError·SecurityError·AbortError·TypeError).
   실제 아이폰·앱 안 브라우저에서 시험하지 않은 문구다(2026-12) */
const MIC_ERROR_TEXT: Record<string, string> = {
  NotAllowedError: '마이크 사용이 허용되지 않았어요. 주소창의 사이트 설정(자물쇠 또는 aA 아이콘)에서 마이크를 허용으로 바꾼 뒤 페이지를 새로고침해 주세요.',
  SecurityError: '이 화면에서는 보안 정책 때문에 마이크를 쓸 수 없어요. Safari나 Chrome에서 이 주소를 직접 열어 주세요.',
  NotFoundError: '연결된 마이크를 찾지 못했어요. 마이크(이어폰 마이크 포함)가 연결돼 있는지 확인해 주세요.',
  OverconstrainedError: '연결된 마이크를 찾지 못했어요. 마이크(이어폰 마이크 포함)가 연결돼 있는지 확인해 주세요.',
  NotReadableError: '마이크를 열 수 없어요. 통화·녹음 중인 다른 앱이나 다른 탭이 마이크를 쓰고 있다면 끄고 다시 시작해 주세요.',
  AbortError: '마이크를 열 수 없어요. 통화·녹음 중인 다른 앱이나 다른 탭이 마이크를 쓰고 있다면 끄고 다시 시작해 주세요.',
  NotSupportedError: '이 브라우저에서는 마이크 입력을 쓸 수 없어요. 카카오톡·인스타그램 같은 앱 안 브라우저라면 Safari나 Chrome으로 열어 주세요.',
  NoMediaDevices: '이 브라우저에서는 마이크 입력을 쓸 수 없어요. 카카오톡·인스타그램 같은 앱 안 브라우저라면 Safari나 Chrome으로 열어 주세요.',
  NoAudioContext: '이 브라우저에서는 마이크 입력을 쓸 수 없어요. 카카오톡·인스타그램 같은 앱 안 브라우저라면 Safari나 Chrome으로 열어 주세요.',
  TypeError: '이 브라우저에서는 마이크 입력을 쓸 수 없어요. 카카오톡·인스타그램 같은 앱 안 브라우저라면 Safari나 Chrome으로 열어 주세요.',
  Interrupted: '전화·알림·다른 앱 때문에 마이크 입력이 멈췄어요. 다시 시작해 주세요.',
  TrackEnded: '마이크 연결이 끊겼어요(다른 앱이 마이크를 가져갔거나 기기가 빠졌어요). 다시 시작해 주세요.',
}
const micErrorText = (code: MicErrorCode | undefined) =>
  (code && MIC_ERROR_TEXT[code]) || '마이크를 시작하지 못했어요. 페이지를 새로고침한 뒤 다시 시작해 주세요.'

/* 화면 갱신은 초당 20번까지 — 분석은 매 프레임(120Hz 화면이면 초당 120번) 돌고, 리렌더만 줄인다(2026-12) */
const FLUSH_MS = 50
/* 창은 시간 기준 — 프레임 수 기준이면 화면 주사율(60·120Hz)에 따라 길이가 두 배 달라진다 */
const BUFFER_MS = 12_000  // 음 기록 버퍼(넘으면 앞부분의 안정 음을 보관하고 자른다)
const KEEP_MS = 6_000     // 자를 때 최근 이만큼은 남긴다
const CHART_MS = 5_000    // 음정 흐름 그래프
const STALE_MS = 300      // 이만큼 음이 안 잡히면 '지금 음' 표시를 지운다
const HINT_WINDOW_MS = 2_000

/* 기록이 안 될 때 이유 — 분석기의 프레임 판정(소리 작음·불분명·음높이 있음)으로 가른다 */
type Hint = 'quiet' | 'noisy' | 'unsteady'
const HINT_TEXT: Record<Hint, string> = {
  quiet: '소리가 작아 음을 재지 못하고 있어요. 마이크에 15cm 안으로 다가가 조금 더 크게 내 보세요.',
  noisy: '주변 소리가 섞여 음을 잡지 못하고 있어요. 반주·말소리가 없는 조용한 곳에서 다시 해 보세요.',
  unsteady: '음은 잡히는데 한 음으로 0.5초 넘게 이어지지 않아요. 떨림을 줄이고 같은 음을 고르게 끌어 보세요.',
}
interface FrameMark { t: number; kind: FrameKind }

/** 최근 2초 동안 소리는 나는데 2.5초 넘게 안정 음이 없으면 이유를 고른다(소리 없음·쉬는 중이면 null) */
function pickHint(frames: FrameMark[], samples: PitchSample[], now: number, runStart: number): Hint | null {
  if (now - runStart < HINT_WINDOW_MS || frames.length < 10) return null
  let quiet = 0, unclear = 0, pitched = 0
  for (const f of frames) {
    if (f.kind === 'quiet') quiet++
    else if (f.kind === 'unclear') unclear++
    else if (f.kind === 'pitched') pitched++
  }
  const voiced = quiet + unclear + pitched
  if (voiced < frames.length * 0.6) return null
  let i = samples.length
  while (i > 0 && samples[i - 1].timestamp >= now - 4_000) i--
  const st = detectStableNotes(samples.slice(i))
  const last = st[st.length - 1]
  if (last && now - (last.startTime + last.durationMs) < 2_500) return null
  if (pitched >= voiced * 0.5) return 'unsteady'
  return quiet >= unclear ? 'quiet' : 'noisy'
}

function loadHistory(): MeasureRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // 무검증 as T 금지 — 필드·범위 검증 통과 항목만
    return parsed.filter((h): h is MeasureRecord =>
      h && typeof h.id === 'string' && typeof h.date === 'string' &&
      Number.isFinite(h.lowestMidi) && Number.isFinite(h.highestMidi) &&
      Number.isFinite(h.rangeSemitones) && typeof h.classId === 'string')
  } catch { return [] }
}
function saveHistory(items: MeasureRecord[]) {
  if (typeof window === 'undefined') return
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 30))) } catch { /* */ }
}

const classColor = (c: string) => ({ '--vr-c': c } as React.CSSProperties)
/** 단계 시작 시각 — 버튼 처리기에서만 부른다(렌더 중 아님). 분석기 표본의 timestamp(Date.now)와 같은 시계 */
const wallClock = () => Date.now()

export default function VocalRangeClient() {
  const [tab, setTab] = useState<Tab>('live')
  const analyzerRef = useRef<VocalAnalyzer | null>(null)
  const tabsRef = useRef<HTMLDivElement>(null)

  const [running, setRunning] = useState(false)
  const [requesting, setRequesting] = useState(false)
  const startingRef = useRef(false)  // 상태 반영 전 더블클릭 방지 (동기 가드)
  const [error, setError] = useState<string | null>(null)

  /* 분석 루프가 매 프레임 쓰는 값(ref) → FLUSH_MS마다 화면 상태로 옮긴다 */
  const samplesRef = useRef<PitchSample[]>([])
  const samplesDirtyRef = useRef(false)
  const framesRef = useRef<FrameMark[]>([])
  const lastSampleRef = useRef<PitchSample | null>(null)
  const rmsRef = useRef(0)
  const lastFlushRef = useRef(0)
  const runStartRef = useRef(0)

  const [currentSample, setCurrentSample] = useState<PitchSample | null>(null)
  const [volume, setVolume] = useState(0)
  const [samples, setSamples] = useState<PitchSample[]>([])
  /* 버퍼에서 잘려 나간 구간의 안정 음 — 세션 전체 음역을 유지 */
  const [archivedStable, setArchivedStable] = useState<StableNote[]>([])
  const [hint, setHint] = useState<Hint | null>(null)
  const [gender, setGender] = useState<VocalGender | null>(null)

  // 측정 단계 — 최저 / 진성 최고 / 가성 최고
  const [measuredLowMidi, setMeasuredLowMidi] = useState<number | null>(null)
  const [measuredHighMidi, setMeasuredHighMidi] = useState<number | null>(null)
  const [falsettoHighMidi, setFalsettoHighMidi] = useState<number | null>(null)
  const [measureStep, setMeasureStep] = useState<'idle' | Step>('idle')
  /* 단계 시작 이전의 안정음(직전 단계·실시간 탭 잔향)이 즉시 기록되는 오염 방지 */
  const stepStartTimeRef = useRef(0)
  const stepRefs = useRef<Record<Step, HTMLElement | null>>({ low: null, high: null, falsetto: null })
  const scrollStepRef = useRef<Step | null>(null)
  const scrollTabsRef = useRef(false)

  const [history, setHistory] = useState<MeasureRecord[]>([])
  useEffect(() => { setHistory(loadHistory()) }, [])

  /* 공유 링크(?lo=48&hi=67&f=72&g=f)로 연 '받은 음역대' — 마운트 뒤 1회, 허용 값만(vocalShareInput).
     결과 탭에 받은 값으로 보여 주고(제목 '받은 음역대', 공유·기록 저장 없음), 내가 측정을 시작하면 지운다(dropLinkResult) */
  const [fromLink, setFromLink] = useState(false)
  useUrlParams((p) => {
    const i = vocalShareInput(p)
    if (!i) return
    setMeasuredLowMidi(i.lo)
    setMeasuredHighMidi(i.hi)
    setFalsettoHighMidi(i.f)
    setGender(i.g)
    setFromLink(true)
    setTab('result')
  })
  const dropLinkResult = () => {
    if (!fromLink) return
    setFromLink(false)
    setMeasuredLowMidi(null)
    setMeasuredHighMidi(null)
    setFalsettoHighMidi(null)
  }

  const resetLive = () => {
    lastSampleRef.current = null
    rmsRef.current = 0
    framesRef.current = []
    setCurrentSample(null)
    setVolume(0)
    setHint(null)
  }

  const flush = (now: number) => {
    lastFlushRef.current = now
    const buf = samplesRef.current
    if (buf.length && now - buf[0].timestamp > BUFFER_MS) {
      // 최근 KEEP_MS는 남기고, 그 앞의 0.25초 넘는 공백(별개 발성의 경계)에서 잘라 안정 음 그룹이 쪼개지지 않게 한다
      let cut = -1
      for (let i = buf.length - 1; i > 0; i--) {
        if (buf[i].timestamp > now - KEEP_MS) continue
        if (buf[i].timestamp - buf[i - 1].timestamp > 250) { cut = i; break }
      }
      if (cut < 0 && now - buf[0].timestamp > 2 * BUFFER_MS) cut = buf.findIndex(s => s.timestamp >= now - BUFFER_MS)
      if (cut > 0) {
        const archived = detectStableNotes(buf.slice(0, cut))
        if (archived.length) setArchivedStable(prev => [...prev, ...archived])
        samplesRef.current = buf.slice(cut)
        samplesDirtyRef.current = true
      }
    }
    if (samplesDirtyRef.current) {
      samplesDirtyRef.current = false
      setSamples(samplesRef.current.slice())
    }
    const last = lastSampleRef.current
    setCurrentSample(last && now - last.timestamp <= STALE_MS ? last : null)
    setVolume(rmsRef.current)
    setHint(pickHint(framesRef.current, samplesRef.current, now, runStartRef.current))
  }

  const startAnalyzer = async () => {
    if (startingRef.current) return
    dropLinkResult()
    startingRef.current = true
    setRequesting(true)
    setError(null)
    analyzerRef.current?.stop()
    const a = new VocalAnalyzer()
    analyzerRef.current = a
    // 실패는 던지지 않고 onStatusChange('error', 코드)로 온다. 정지된 이전 분석기의 늦은 알림은 무시
    await a.start({
      onSample: s => {
        if (analyzerRef.current !== a) return
        samplesRef.current.push(s)
        samplesDirtyRef.current = true
        lastSampleRef.current = s
      },
      onFrame: (kind, rms, now) => {
        if (analyzerRef.current !== a) return
        const fr = framesRef.current
        fr.push({ t: now, kind })
        while (fr.length && fr[0].t < now - HINT_WINDOW_MS) fr.shift()
        rmsRef.current = rms
        if (now - lastFlushRef.current >= FLUSH_MS) flush(now)
      },
      onStatusChange: (status, code) => {
        if (analyzerRef.current !== a) return
        if (status === 'running') {
          runStartRef.current = Date.now()
          framesRef.current = []
          setRunning(true)
        } else if (status === 'stopped') {
          setRunning(false)
          resetLive()
        } else if (status === 'error') {
          analyzerRef.current = null
          setRunning(false)
          resetLive()
          setMeasureStep('idle')
          setError(micErrorText(code))
        }
      },
    }).catch(() => setError(micErrorText(undefined)))  // 설계상 던지지 않지만, 던져도 버튼이 '기다리는 중'에 묶이지 않게
    startingRef.current = false
    setRequesting(false)
  }

  const stopAnalyzer = () => {
    const a = analyzerRef.current
    analyzerRef.current = null
    a?.stop()
    setRunning(false)
    resetLive()
  }

  useEffect(() => () => { analyzerRef.current?.stop() }, [])

  /* 결과·기록 탭에서는 마이크를 쓰지 않는다 — 버튼이 없는 화면에서 마이크가 켜진 채 남지 않게 */
  const selectTab = (t: Tab) => {
    if ((t === 'result' || t === 'log') && analyzerRef.current) stopAnalyzer()
    if (t !== 'measure') setMeasureStep('idle')  // 다른 탭에서 낸 소리가 펼쳐 둔 단계에 기록되지 않게
    setTab(t)
  }
  const stopMeasuring = () => {
    stopAnalyzer()
    setMeasureStep('idle')
  }

  const beginStep = (step: Step) => {
    dropLinkResult()
    if (!running) startAnalyzer()
    stepStartTimeRef.current = wallClock()
    if (step === 'low') setMeasuredLowMidi(null)
    else if (step === 'high') setMeasuredHighMidi(null)
    else setFalsettoHighMidi(null)
    scrollStepRef.current = step
    setMeasureStep(step)
  }
  /* 펼쳐진 단계 카드(지금 음·완료 버튼)가 화면 안에 들어오도록 필요한 만큼만 스크롤 — 이미 보이면 그대로 */
  useEffect(() => {
    const step = scrollStepRef.current
    if (!step || step !== measureStep) return
    scrollStepRef.current = null
    const el = stepRefs.current[step]
    requestAnimationFrame(() => el?.scrollIntoView({ block: 'nearest' }))
  }, [measureStep])

  /* 결과 보기 — 마이크를 끄고 단계를 접은 뒤 결과 탭의 맨 위(탭 바로 아래 결과)로 이동 */
  const showResult = () => {
    stopAnalyzer()
    setMeasureStep('idle')
    scrollTabsRef.current = true
    setTab('result')
  }
  useEffect(() => {
    if (!scrollTabsRef.current) return
    scrollTabsRef.current = false
    requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ block: 'start' }))
  }, [tab])

  /* 안정 음 감지 (실시간) */
  const stableNotes = useMemo(
    () => [...archivedStable, ...detectStableNotes(samples)],
    [archivedStable, samples],
  )
  const clearLiveNotes = () => {
    samplesRef.current = []
    setSamples([])
    setArchivedStable([])
  }

  /* 측정 진행 — 단계 시작 뒤의 안정 음으로 최저·최고를 갱신 */
  useEffect(() => {
    if (!running || measureStep === 'idle') return
    const since = stepStartTimeRef.current
    let lo: number | null = null
    let hi: number | null = null
    for (const n of stableNotes) {
      if (n.startTime < since) continue
      if (lo === null || n.noteRoundedMidi < lo) lo = n.noteRoundedMidi
      if (hi === null || n.noteRoundedMidi > hi) hi = n.noteRoundedMidi
    }
    if (lo === null || hi === null) return
    if (measureStep === 'low') {
      if (measuredLowMidi === null || lo < measuredLowMidi) setMeasuredLowMidi(lo)
    } else if (measureStep === 'high') {
      if (measuredHighMidi === null || hi > measuredHighMidi) setMeasuredHighMidi(hi)
    } else if (falsettoHighMidi === null || hi > falsettoHighMidi) {
      setFalsettoHighMidi(hi)
    }
  }, [stableNotes, measureStep, running, measuredLowMidi, measuredHighMidi, falsettoHighMidi])

  /* 결과 */
  const stats = useMemo(() => {
    if (measuredLowMidi !== null && measuredHighMidi !== null) {
      // 최저음 단계에서 더 높은 음을 냈으면(순서를 바꿔 낸 경우) 두 값의 아래·위로 맞춘다 — 음역이 음수로 나오지 않게
      const lo = Math.min(measuredLowMidi, measuredHighMidi)
      const hi = Math.max(measuredLowMidi, measuredHighMidi)
      return { lowestMidi: lo, highestMidi: hi, rangeSemitones: hi - lo, octaves: Math.round(((hi - lo) / 12) * 10) / 10, noteCount: 0 }
    }
    return calcRangeStats(stableNotes)
  }, [measuredLowMidi, measuredHighMidi, stableNotes])

  /* 가장 가까운 성부 — 5반음 미만이면 보류, 성별 미선택이면 남녀 기준을 함께, 여성 기준은 가성 최고음까지(vocalData — 공유 카드와 같은 함수) */
  const classCandidates = useMemo(
    () => (stats ? vocalClassCandidates(stats.lowestMidi, stats.highestMidi, falsettoHighMidi, gender) : []),
    [stats, gender, falsettoHighMidi],
  )
  const classLabel = classCandidates
    .map(c => `${gender ? '' : `${c.gender === 'male' ? '남성' : '여성'}이면 `}${c.range.name}${c.withFalsetto ? '(가성 포함 기준)' : ''}`)
    .join(' · ')

  const songMatches = useMemo(
    () => stats ? matchSongs(stats.lowestMidi, stats.highestMidi) : [],
    [stats],
  )

  /* 결과 공유 — 내가 잰 결과만(받은 음역대는 다시 공유하지 않는다) */
  const share = useMemo(() => {
    if (!stats || fromLink) return null
    const f = falsettoHighMidi !== null && falsettoHighMidi > stats.highestMidi ? falsettoHighMidi : null
    return vocalShare({ lo: stats.lowestMidi, hi: stats.highestMidi, f, g: gender })
  }, [stats, fromLink, falsettoHighMidi, gender])

  /* 저장 */
  const [saved, setSaved] = useState(false)
  const handleSave = () => {
    if (!stats) return
    const item: MeasureRecord = {
      id: Date.now().toString(36),
      date: todayStr(),
      lowestMidi: stats.lowestMidi,
      highestMidi: stats.highestMidi,
      rangeSemitones: stats.rangeSemitones,
      classId: classCandidates.map(c => c.range.id).join('/'),
    }
    const next = [item, ...history].slice(0, 30)
    setHistory(next); saveHistory(next)
    setSaved(true); setTimeout(() => setSaved(false), 1500)
  }
  const removeRecord = (id: string) => {
    const next = history.filter(h => h.id !== id)
    setHistory(next); saveHistory(next)
  }
  const clearHistory = () => {
    if (!confirm('모든 측정 기록을 삭제할까요?')) return
    setHistory([]); saveHistory([])
  }

  /* 복사 */
  const [copied, setCopied] = useState(false)
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* */ }
  }

  /* 음정 흐름 그래프 — 마지막 음 기준 최근 CHART_MS. 세로축은 5~95 백분위라 음 끝의 1~2프레임 튐이 축을 늘리지 않는다 */
  const chartData = useMemo(() => {
    if (samples.length < 2) return null
    const end = samples[samples.length - 1].timestamp
    const t0 = end - CHART_MS
    const recent = samples.filter(s => s.timestamp >= t0)
    if (recent.length < 2) return null
    const W = 600, H = 140, pad = { l: 0, r: 4, t: 6, b: 6 }
    const sorted = recent.map(s => s.midi).sort((a, b) => a - b)
    const q = (p: number) => sorted[Math.round(p * (sorted.length - 1))]
    const minMidi = Math.floor(q(0.05)) - 1
    const maxMidi = Math.ceil(q(0.95)) + 1
    const x = (t: number) => pad.l + ((W - pad.l - pad.r) * (t - t0)) / CHART_MS
    const y = (m: number) => pad.t + ((H - pad.t - pad.b) * (maxMidi - Math.min(maxMidi, Math.max(minMidi, m)))) / (maxMidi - minMidi)
    const lines: string[] = []
    let cur: string[] = []
    recent.forEach((s, i) => {
      if (i > 0 && s.timestamp - recent[i - 1].timestamp > 250) { if (cur.length > 1) lines.push(cur.join(' ')); cur = [] }
      cur.push(`${x(s.timestamp).toFixed(1)},${y(s.midi).toFixed(1)}`)
    })
    if (cur.length > 1) lines.push(cur.join(' '))
    return { W, H, lines, minMidi, maxMidi }
  }, [samples])

  const noteInfo = currentSample ? midiToNote(currentSample.midi) : null
  const cents = currentSample ? midiCents(currentSample.midi) : 0

  const lowNote = stats ? midiToNote(stats.lowestMidi) : null
  const highNote = stats ? midiToNote(stats.highestMidi) : null
  const falsettoNote = falsettoHighMidi !== null ? midiToNote(falsettoHighMidi) : null
  const canShowResult = measuredLowMidi !== null && measuredHighMidi !== null
  const primaryStep: Step | null = measuredLowMidi === null ? 'low' : measuredHighMidi === null ? 'high' : null

  /* 피아노 건반 — C2~C7 (5옥타브) */
  const pianoKeys = useMemo(() => {
    const keys: { midi: number; isBlack: boolean; label: string }[] = []
    for (let m = 36; m <= 96; m++) {
      const idx = m % 12
      keys.push({ midi: m, isBlack: [1, 3, 6, 8, 10].includes(idx), label: idx === 0 ? `${NOTE_NAMES[idx]}${Math.floor(m / 12) - 1}` : '' })
    }
    return keys
  }, [])
  const whiteCount = pianoKeys.filter(k => !k.isBlack).length

  const errorBox = error && (
    <div className={styles.errorBox} role="alert">
      <strong>마이크 오류</strong> — {error}
    </div>
  )
  const volumeWord = volume < PITCH_LIMITS.MIN_RMS ? '작음' : volume < 0.05 ? '보통' : '충분'

  /* ──────────────────── 렌더 ──────────────────── */
  return (
    <div className={styles.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/art/frequency', label: '주파수↔음정 변환' },
          { href: '/tools/art/capo', label: '기타 카포 계산기' },
          { href: '/tools/art/scale', label: '스케일 음계' }
        ]}
      >
        참고용·재미용 도구
      </Disclaimer>

      {/* 탭 */}
      <div ref={tabsRef} className={`ui-seg ${styles.tabs}`} role="tablist" aria-label="음역대 측정기 화면">
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" id={`vr-tab-${t.id}`} aria-selected={tab === t.id}
            aria-controls={`vr-panel-${t.id}`} onClick={() => selectTab(t.id)}>
            {t.name}
          </button>
        ))}
      </div>

      {/* ─── 탭 1: 실시간 ─── */}
      {tab === 'live' && (
        <div className={styles.panel} role="tabpanel" id="vr-panel-live" aria-labelledby="vr-tab-live">
          {!running ? (
            <button type="button" className="ui-btn ui-btn-primary ui-btn-block" onClick={startAnalyzer} disabled={requesting}>
              {requesting ? '마이크 권한을 기다리는 중…' : '마이크 시작'}
            </button>
          ) : (
            <button type="button" className="ui-btn ui-btn-outline ui-btn-block" onClick={stopAnalyzer}>
              정지 — 마이크 끄기
            </button>
          )}
          {errorBox}

          <div className={`${styles.noteCard} ${!currentSample ? styles.noteCardIdle : ''}`}>
            <div className={styles.noteName}>{noteInfo ? noteInfo.name : '—'}</div>
            {noteInfo && currentSample ? (
              <>
                <div className={styles.noteKorean}>{noteInfo.korean}</div>
                <div className={styles.noteFreq}>{currentSample.frequency.toFixed(1)} Hz</div>
                <div className={`${styles.noteCents} ${Math.abs(cents) <= 5 ? styles.centsAccurate : ''}`}>
                  {cents > 0 ? `+${cents}` : cents}센트 · {Math.abs(cents) <= 5 ? '정확' : Math.abs(cents) <= 20 ? '가까움' : '흔들림'}
                </div>
              </>
            ) : (
              <div className={styles.noteKorean}>
                {running ? '마이크에 ‘아—’ 소리를 길게 내 보세요' : '마이크를 시작하면 지금 내는 음이 여기에 보여요'}
              </div>
            )}
            {running && (
              <div className={styles.volumeWrap}>
                <div className={styles.volumeBar} aria-hidden="true">
                  <div className={styles.volumeFill} style={{ transform: `scaleX(${Math.min(1, volume * 10)})` }} />
                </div>
                <div className={styles.volumeLabel}>소리 크기 {volumeWord}</div>
              </div>
            )}
            {running && hint && <p className={styles.hint}>{HINT_TEXT[hint]}</p>}
          </div>

          {/* 음정 흐름 그래프 */}
          {chartData && (
            <div className={styles.card}>
              <h3 className={styles.cardTitle}>최근 5초 음정 흐름</h3>
              <div className={styles.chartWrap}>
                <div className={styles.chartAxis} aria-hidden="true">
                  <span>{midiToNote(chartData.maxMidi).name}</span>
                  <span>{midiToNote(chartData.minMidi).name}</span>
                </div>
                <svg viewBox={`0 0 ${chartData.W} ${chartData.H}`} className={styles.chartSvg} preserveAspectRatio="none" aria-hidden="true">
                  {chartData.lines.map((pts, i) => (
                    <polyline key={i} points={pts} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke" />
                  ))}
                </svg>
              </div>
            </div>
          )}

          {/* 안정 음 리스트 */}
          {stableNotes.length > 0 && (
            <div className={styles.card}>
              <div className={styles.cardHead}>
                <h3 className={styles.cardTitle}>안정 음 {stableNotes.length}건 <span className={styles.cardSub}>0.5초 넘게 유지</span></h3>
                <button type="button" className={styles.miniBtn} onClick={clearLiveNotes}>기록 지우기</button>
              </div>
              <div className={styles.stableList}>
                {[...stableNotes].reverse().slice(0, 12).map((n, i) => {
                  const info = midiToNote(n.noteRoundedMidi)
                  return (
                    <div key={i} className={styles.stableRow}>
                      <span className={styles.stableNote}>
                        {info.name}
                        <small>{info.korean} · {n.avgFreq.toFixed(1)}Hz</small>
                      </span>
                      <span className={styles.stableDuration}>{(n.durationMs / 1000).toFixed(1)}초</span>
                      <span className={styles.stableClarity}>명료도 {Math.round(n.avgClarity * 100)}%</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className={styles.guideBox}>
            <strong>측정 가이드</strong>
            <ul>
              <li>반주·말소리가 없는 조용한 곳에서</li>
              <li>마이크에서 15cm 안쪽으로</li>
              <li>&lsquo;아&rsquo;나 &lsquo;오&rsquo; 모음으로 한 음을 1초 넘게 고르게</li>
              <li>떨림(비브라토)은 앞뒤 0.09초씩 평균해서 보지만, 폭이 아주 크면 기록되지 않아요</li>
            </ul>
          </div>
        </div>
      )}

      {/* ─── 탭 2: 측정 ─── */}
      {tab === 'measure' && (
        <div className={styles.panel} role="tabpanel" id="vr-panel-measure" aria-labelledby="vr-tab-measure">
          <p className={styles.intro}>
            단계마다 <b>시작</b>을 누르고 &lsquo;아—&rsquo;를 0.5초 넘게 고르게 내면 그 음이 기록돼요. 다 냈으면 <b>완료</b>.
          </p>
          {errorBox}

          {STEPS.map((st, i) => {
            const value = st.id === 'low' ? measuredLowMidi : st.id === 'high' ? measuredHighMidi : falsettoHighMidi
            const active = measureStep === st.id
            const valueNote = value !== null ? midiToNote(value) : null
            return (
              <section key={st.id} ref={el => { stepRefs.current[st.id] = el }}
                className={`${styles.stepCard} ${active ? styles.stepCardActive : valueNote ? styles.stepCardDone : ''}`}
                aria-labelledby={`vr-step-${st.id}`}>
                <div className={styles.stepHead}>
                  <div className={styles.stepHeadText}>
                    <h3 className={styles.stepTitle} id={`vr-step-${st.id}`}>
                      <span className={styles.stepNum}>{i + 1}단계</span>{st.title}
                    </h3>
                    {!active && valueNote && (
                      <p className={styles.stepValueLine}><b>{valueNote.name}</b> {valueNote.korean}</p>
                    )}
                  </div>
                  {active ? (
                    <span className={styles.stepStatusActive}>측정 중</span>
                  ) : (
                    <button type="button" className={`ui-btn ui-btn-sm ${primaryStep === st.id && measureStep === 'idle' ? 'ui-btn-primary' : 'ui-btn-outline'}`}
                      onClick={() => beginStep(st.id)}>
                      {valueNote ? '다시 측정' : '시작'}
                    </button>
                  )}
                </div>
                {active && (
                  <div className={styles.stepBody}>
                    <p className={styles.stepDesc}>{st.desc}</p>
                    <div className={styles.stepLive}>
                      {noteInfo && currentSample ? (
                        <>
                          <b className={styles.stepLiveNote}>{noteInfo.name}</b>
                          <span>{noteInfo.korean} · {currentSample.frequency.toFixed(0)}Hz</span>
                        </>
                      ) : (
                        <span>{running ? '소리를 내면 지금 음이 여기에 보여요' : requesting ? '마이크 권한을 기다리는 중…' : '마이크가 꺼져 있어요 — 다시 측정해 주세요'}</span>
                      )}
                    </div>
                    {running && hint && <p className={styles.hint}>{HINT_TEXT[hint]}</p>}
                    <div className={styles.stepValue}>
                      <span className={styles.stepValueLabel}>지금까지 {st.valueLabel}</span>
                      <span className={styles.stepValueNote}>
                        {valueNote ? <>{valueNote.name} <small>{valueNote.korean}</small></> : '—'}
                      </span>
                    </div>
                    <button type="button" className="ui-btn ui-btn-primary ui-btn-block" onClick={() => setMeasureStep('idle')}>
                      {i + 1}단계 완료
                    </button>
                  </div>
                )}
              </section>
            )
          })}

          <div className={styles.measureActions}>
            <button type="button" className={`ui-btn ui-btn-block ${canShowResult && measureStep === 'idle' ? 'ui-btn-primary' : 'ui-btn-outline'}`}
              onClick={showResult}>
              결과 보기
            </button>
            {running && (
              <button type="button" className="ui-btn ui-btn-outline ui-btn-block" onClick={stopMeasuring}>마이크 끄기</button>
            )}
          </div>
        </div>
      )}

      {/* ─── 탭 3: 결과·노래 ─── */}
      {tab === 'result' && (
        <div className={styles.panel} role="tabpanel" id="vr-panel-result" aria-labelledby="vr-tab-result">
          {!stats || !lowNote || !highNote ? (
            <div className={styles.empty}>
              <div className={styles.emptyTitle}>먼저 음역을 측정해 주세요</div>
              [실시간] 또는 [음역 측정] 탭에서 안정 음을 기록하면 결과가 여기에 나와요
            </div>
          ) : (
            <>
              <div className={`ui-chips ${styles.genderRow}`} role="group" aria-label="성부 분류 기준 성별">
                {([[null, '남녀 모두'], ['female', '여성 기준'], ['male', '남성 기준']] as const).map(([g, label]) => (
                  <button key={label} type="button" className="ui-chip" aria-pressed={gender === g} onClick={() => setGender(g)}>
                    {label}
                  </button>
                ))}
              </div>
              <ResultBand title="측정 결과" live={false}>
                <div className={`${styles.hero} ui-receipt`} role="status">
                  <div className={styles.heroLabel}>{fromLink ? '받은 음역대' : '당신의 음역대'}</div>
                  <div className={styles.heroRange}>
                    {lowNote.name}<span className={styles.heroTilde}> ~ </span>{highNote.name}
                  </div>
                  <div className={styles.heroOctaves}>
                    <RollingNumber value={String(stats.octaves)} /> 옥타브 · <RollingNumber value={String(stats.rangeSemitones)} /> 반음
                  </div>
                  <div className={styles.heroKorean}>
                    {lowNote.korean} ~ {highNote.korean}
                  </div>
                  {falsettoNote && (
                    <div className={styles.heroKorean}>가성 최고: {falsettoNote.name} ({falsettoNote.korean})</div>
                  )}
                  {classCandidates.length > 0 ? (
                    <div className={styles.heroClassWrap}>
                      <span className={styles.heroClassHead}>가장 가까운 성부</span>
                      {classCandidates.map(c => (
                        <span key={c.gender} className={styles.heroClass} style={classColor(c.range.color)}>
                          {gender ? '' : `${c.gender === 'male' ? '남성' : '여성'}이면 `}{c.range.name}
                          {c.withFalsetto && <small>가성 포함</small>}
                        </span>
                      ))}
                      {!gender && <div className={styles.heroNote}>성별을 고르면 그 성별 기준 하나로 좁혀 보여 줘요.</div>}
                    </div>
                  ) : (
                    <div className={styles.heroNote}>
                      측정 폭이 5반음 미만이라 성부 분류를 보류해요 — [음역 측정] 탭에서 최저음과 최고음을 모두 재 보세요.
                    </div>
                  )}
                </div>
              </ResultBand>

              {/* 결과 공유 — 내가 잰 음역만. 링크로 받은 음역이면 내 음역 재 보기로 */}
              {fromLink ? (
                <div className={styles.linkNote}>
                  <p>링크로 받은 음역대예요. 이 음역에 들어오는 노래는 아래에서 볼 수 있어요.</p>
                  <button type="button" className="ui-btn ui-btn-primary ui-btn-block" onClick={() => selectTab('measure')}>내 음역 재 보기</button>
                </div>
              ) : share && (
                <ShareResult {...share} path="/tools/art/vocal-range" fileName="youtil-vocal-range" />
              )}

              {/* 피아노 건반 */}
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>피아노 건반으로 보기 (C2~C7)</h3>
                <div className={styles.pianoWrap}>
                  <div className={styles.piano}>
                    {pianoKeys.filter(k => !k.isBlack).map(k => {
                      const inRange = k.midi >= stats.lowestMidi && k.midi <= stats.highestMidi
                      const inFalsetto = falsettoHighMidi !== null && k.midi > stats.highestMidi && k.midi <= falsettoHighMidi
                      return (
                        <div key={k.midi}
                          className={`${styles.pianoKey} ${inFalsetto ? styles.pianoKeyHiliteFalsetto : inRange ? styles.pianoKeyHilite : ''}`}>
                          {k.label && <span className={styles.pianoKeyLabel}>{k.label}</span>}
                        </div>
                      )
                    })}
                    {pianoKeys.filter(k => k.isBlack).map(k => {
                      const inRange = k.midi >= stats.lowestMidi && k.midi <= stats.highestMidi
                      const inFalsetto = falsettoHighMidi !== null && k.midi > stats.highestMidi && k.midi <= falsettoHighMidi
                      // 검은 건반 위치 — 흰 건반 인덱스 기반
                      const whitesBefore = pianoKeys.filter(x => !x.isBlack && x.midi < k.midi).length
                      return (
                        <div key={k.midi}
                          className={`${styles.pianoKeyBlack} ${inFalsetto ? styles.pianoKeyHiliteFalsetto : inRange ? styles.pianoKeyHilite : ''}`}
                          style={{ left: `${(whitesBefore / whiteCount) * 100}%` }} />
                      )
                    })}
                  </div>
                </div>
                <div className={styles.pianoLegend}>
                  <span><i className={styles.legendRange} />진성 음역</span>
                  {falsettoNote && <span><i className={styles.legendFalsetto} />가성 음역</span>}
                </div>
              </div>

              {/* 성부 기준표 */}
              {classCandidates.length > 0 && (
                <div className={styles.card}>
                  <h3 className={styles.cardTitle}>성부 기준표 {VOCAL_RANGES.length}가지</h3>
                  <p className={styles.note}>
                    측정 범위의 중간점과 가장 가까운 성부를 고르는 <strong>간이 분류</strong>로, 음색·성구 전환점은 반영하지 않습니다. 여성 기준표는 두성까지 포함한 범위라 가성 최고음을 쟀으면 그 값으로 비교합니다. 참고용으로만 보세요.
                  </p>
                  <div className={styles.classList}>
                    {VOCAL_RANGES.map(r => {
                      const isCurrent = classCandidates.some(c => c.range.id === r.id)
                      return (
                        <div key={r.id} className={`${styles.classRow} ${isCurrent ? styles.classRowCurrent : ''}`} style={classColor(r.color)}>
                          <span className={styles.classRowName}>
                            {r.name}
                            {isCurrent && <small>가장 가까움</small>}
                          </span>
                          <span className={styles.classRowRange}>{r.low}~{r.high}</span>
                          <span className={styles.classRowGender}>{r.gender === 'male' ? '남성' : r.gender === 'female' ? '여성' : ''}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* 노래 매칭 */}
              {songMatches.length > 0 && (
                <div className={styles.card}>
                  <h3 className={styles.cardTitle}>음역에 들어오는 곡 {songMatches.length}곡 <span className={styles.cardSub}>키 ±6 안에서</span></h3>
                  <div className={styles.songList}>
                    <div className={`${styles.songRow} ${styles.headerRow}`}>
                      <span>곡 / 가수</span>
                      <span style={{ textAlign: 'right' }}>원곡 음역</span>
                      <span style={{ textAlign: 'right' }}>키</span>
                      <span style={{ textAlign: 'center' }}>난이도</span>
                    </div>
                    {songMatches.map((s, i) => {
                      const shiftClass = s.bestKeyShift === 0 ? styles.songShiftZero
                        : Math.abs(s.bestKeyShift) <= 2 ? styles.songShiftSmall : styles.songShiftLarge
                      const diffClass = s.difficulty === '하' ? styles.diffEasy
                        : s.difficulty === '중' ? styles.diffMid
                        : s.difficulty === '중상' || s.difficulty === '상' ? styles.diffHard : styles.diffVeryHard
                      return (
                        <div key={i} className={styles.songRow}>
                          <span className={styles.songInfo}>
                            {s.title}
                            <small>{s.artist}</small>
                            <small>{s.headroom > 0 ? `최고음 여유 ${s.headroom}반음` : '최고음까지 꽉 참'}</small>
                          </span>
                          <span className={styles.songRange}>{s.lowest}~{s.highest}</span>
                          <span className={`${styles.songShift} ${shiftClass}`}>
                            {s.bestKeyShift === 0 ? '원키' : s.bestKeyShift > 0 ? `+${s.bestKeyShift}` : `${s.bestKeyShift}`}
                          </span>
                          <span className={`${styles.songDifficulty} ${diffClass}`}>{s.difficulty}</span>
                        </div>
                      )
                    })}
                  </div>
                  <p className={styles.note} style={{ marginTop: 10 }}>
                    키를 맞춘 뒤 곡 최고음이 내 최고음보다 1~3반음 낮은 곡(여유)을 먼저, 그다음 4반음 이상 낮은 곡, 내 최고음까지 꽉 차는 곡 순서로 보여 줍니다. 같은 묶음에서는 키 변경이 작은 곡이 먼저입니다.
                    곡 음역은 이 도구가 정리한 참고값(출처 없음)이라 음원 버전·라이브 키에 따라 다를 수 있고, 최저·최고음만 비교해 멜로디·리듬·발성 난이도는 반영하지 않습니다.
                  </p>
                </div>
              )}

              {!fromLink && <div className={styles.resultActions}>
                <button type="button" className={`ui-btn ui-btn-outline ui-btn-block ${copied ? styles.done : ''}`}
                  onClick={() => copy(`내 음역대: ${lowNote.name}~${highNote.name} · ${stats.octaves}옥타브${classLabel ? ` · 가장 가까운 성부 ${classLabel}` : ''}${falsettoNote ? ` · 가성 ${falsettoNote.name}` : ''}`)}>
                  {copied ? '복사됨' : '결과 복사'}
                </button>
                <button type="button" className={`ui-btn ui-btn-outline ui-btn-block ${saved ? styles.done : ''}`}
                  onClick={handleSave}>{saved ? '저장됨' : '기록 저장'}</button>
                <button type="button" className="ui-btn ui-btn-outline ui-btn-block" onClick={() => setTab('measure')}>다시 측정</button>
              </div>}
            </>
          )}
        </div>
      )}

      {/* ─── 탭 4: 기록 ─── */}
      {tab === 'log' && (
        <div className={styles.panel} role="tabpanel" id="vr-panel-log" aria-labelledby="vr-tab-log">
          <p className={styles.intro}>
            측정 기록은 이 브라우저(localStorage)에 최대 30개까지 저장돼요(서버 전송 없음). 같은 환경에서 반복해 재면 변화 추세를 볼 수 있어요.
          </p>

          {history.length === 0 ? (
            <div className={styles.empty}>
              <div className={styles.emptyTitle}>저장된 측정 기록이 없어요</div>
              [결과·노래] 탭의 [기록 저장]으로 저장할 수 있어요
            </div>
          ) : (
            <>
              <div className={styles.card}>
                <div className={styles.cardHead}>
                  <h3 className={styles.cardTitle}>최근 측정 {history.length}/30</h3>
                  <button type="button" className={`${styles.miniBtn} ${styles.miniDanger}`} onClick={clearHistory}>전체 삭제</button>
                </div>
                <div className={styles.historyTable}>
                  <div className={`${styles.historyRow} ${styles.headerRow}`}>
                    <span>날짜</span>
                    <span>음역 · 가까운 성부</span>
                    <span></span>
                  </div>
                  {history.map(h => {
                    const clsNames = h.classId
                      .split('/')
                      .filter(Boolean)
                      .map(id => VOCAL_RANGES.find(r => r.id === id)?.name ?? LEGACY_CLASS_NAMES[id] ?? id)
                      .join(' / ')
                    return (
                      <div key={h.id} className={styles.historyRow}>
                        <span className={styles.historyDate}>{h.date.slice(0, 10)}</span>
                        <span className={styles.historyMain}>
                          <b>{midiToNote(h.lowestMidi).name}~{midiToNote(h.highestMidi).name}</b> · {h.rangeSemitones}반음
                          {clsNames && <small>{clsNames}</small>}
                        </span>
                        <button type="button" aria-label={`${h.date.slice(0, 10)} 측정 기록 삭제`} className={`${styles.miniBtn} ${styles.miniDanger}`}
                          onClick={() => removeRecord(h.id)}>×</button>
                      </div>
                    )
                  })}
                </div>
              </div>

              {history.length >= 2 && (() => {
                const first = history[history.length - 1]
                const last = history[0]
                const lowDelta = last.lowestMidi - first.lowestMidi
                const highDelta = last.highestMidi - first.highestMidi
                const rangeDelta = last.rangeSemitones - first.rangeSemitones
                return (
                  <div className={styles.guideBox}>
                    <strong>변화 추세</strong> — 첫 측정({first.date.slice(0, 10)}) → 최근({last.date.slice(0, 10)})
                    <ul>
                      <li>최저음: {lowDelta === 0 ? '변화 없음' : lowDelta < 0 ? `${Math.abs(lowDelta)}반음 낮아짐` : `${lowDelta}반음 높아짐`}</li>
                      <li>최고음: {highDelta === 0 ? '변화 없음' : highDelta > 0 ? `${highDelta}반음 높아짐` : `${Math.abs(highDelta)}반음 낮아짐`}</li>
                      <li>음역: {rangeDelta === 0 ? '변화 없음' : rangeDelta > 0 ? `${rangeDelta}반음 늘어남` : `${Math.abs(rangeDelta)}반음 줄어듦`}</li>
                    </ul>
                    한두 번의 차이는 컨디션·마이크 위치로도 생기니, 같은 환경에서 여러 번 잰 추세로 보세요.
                  </div>
                )
              })()}
            </>
          )}
        </div>
      )}

      {/* 하단 개인정보·안전 */}
      <p className={styles.privacy}>
        <strong>개인정보·안전</strong> — 마이크 소리는 이 브라우저 안에서만 분석하고 서버로 보내지 않아요. 측정 기록은 이 브라우저(localStorage)에만 저장돼요.
        무리한 고음·저음 발성은 성대를 다치게 할 수 있으니 통증이나 이상이 느껴지면 바로 멈추세요.
      </p>
    </div>
  )
}
