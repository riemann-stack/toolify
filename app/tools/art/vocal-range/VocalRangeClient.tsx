'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useMemo, useRef, useState } from 'react'
import styles from './vocal-range.module.css'
import { todayStr } from '@/lib/date'
import {
  VocalAnalyzer, PitchSample, StableNote,
  detectStableNotes, calcRangeStats, type MicErrorCode,
} from './pitchAnalyzer'
import { midiToNote, midiCents, NOTE_NAMES } from './noteUtils'
import {
  VOCAL_RANGES, LEGACY_CLASS_NAMES, classifyVocalRange, matchSongs, type VocalGender,
} from './vocalData'

type Tab = 'live' | 'measure' | 'result' | 'log'

const TABS: { id: Tab; name: string; icon: string }[] = [
  { id: 'live',    name: '실시간',     icon: '🎤' },
  { id: 'measure', name: '음역 측정',   icon: '🎯' },
  { id: 'result',  name: '결과·노래',   icon: '⭐' },
  { id: 'log',     name: '측정 기록',   icon: '📊' },
]

const TAB_ACTIVE: Record<Tab, string> = {
  live:    styles.tabActive,
  measure: styles.tabActiveMeasure,
  result:  styles.tabActiveResult,
  log:     styles.tabActiveLog,
}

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

export default function VocalRangeClient() {
  const [tab, setTab] = useState<Tab>('live')
  const analyzerRef = useRef<VocalAnalyzer | null>(null)

  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentSample, setCurrentSample] = useState<PitchSample | null>(null)
  const [volume, setVolume] = useState(0)
  const [samples, setSamples] = useState<PitchSample[]>([])
  const samplesRef = useRef<PitchSample[]>([])
  /* 그래프용 샘플 버퍼(최근 600프레임)에서 밀려난 구간의 안정 음 — 세션 전체 음역을 유지 */
  const [archivedStable, setArchivedStable] = useState<StableNote[]>([])
  const [gender, setGender] = useState<VocalGender | null>(null)

  // 측정 단계 — manual lowest / highest 기록
  const [measuredLowMidi, setMeasuredLowMidi] = useState<number | null>(null)
  const [measuredHighMidi, setMeasuredHighMidi] = useState<number | null>(null)
  const [falsettoHighMidi, setFalsettoHighMidi] = useState<number | null>(null)
  const [measureStep, setMeasureStep] = useState<'idle' | 'low' | 'high' | 'falsetto' | 'done'>('idle')
  /* 단계 시작 이전의 안정음(직전 단계·실시간 탭 잔향)이 즉시 기록되는 오염 방지 */
  const stepStartTimeRef = useRef(0)

  const beginStep = (step: 'low' | 'high' | 'falsetto') => {
    if (!running) startAnalyzer()
    stepStartTimeRef.current = Date.now()
    if (step === 'low') setMeasuredLowMidi(null)
    else if (step === 'high') setMeasuredHighMidi(null)
    else setFalsettoHighMidi(null)
    setMeasureStep(step)
  }

  const [history, setHistory] = useState<MeasureRecord[]>([])
  useEffect(() => { setHistory(loadHistory()) }, [])

  const [requesting, setRequesting] = useState(false)
  const startingRef = useRef(false)  // 상태 반영 전 더블클릭 방지 (동기 가드)

  const startAnalyzer = async () => {
    if (startingRef.current) return
    startingRef.current = true
    setRequesting(true)
    setError(null)
    if (analyzerRef.current) analyzerRef.current.stop()
    const a = new VocalAnalyzer()
    analyzerRef.current = a
    // 실패는 던지지 않고 onStatusChange('error', 코드)로 온다. 정지된 이전 분석기의 늦은 알림은 무시
    await a.start({
      onSample: s => {
        if (analyzerRef.current !== a) return
        setCurrentSample(s)
        let buf = [...samplesRef.current, s]
        if (buf.length > 600) {
          // 무음 공백(detectStableNotes의 MAX_GAP_MS 250ms 초과) 지점에서 잘라 안정 음 그룹이 쪼개지지 않게 하고,
          // 잘려 나가는 구간의 안정 음은 archivedStable에 보관 (최근 10초만 반영되던 문제)
          let cut = -1
          for (let i = buf.length - 300; i > 0; i--) {
            if (buf[i].timestamp - buf[i - 1].timestamp > 250) { cut = i; break }
          }
          if (cut < 0 && buf.length > 1200) cut = buf.length - 600
          if (cut > 0) {
            const archived = detectStableNotes(buf.slice(0, cut))
            if (archived.length) setArchivedStable(prev => [...prev, ...archived])
            buf = buf.slice(cut)
          }
        }
        samplesRef.current = buf
        setSamples(buf)
      },
      onFrame: (_kind, rms) => { if (analyzerRef.current === a) setVolume(rms) },
      onStatusChange: (status, code) => {
        if (analyzerRef.current !== a) return
        if (status === 'running') setRunning(true)
        if (status === 'stopped') setRunning(false)
        if (status === 'error') { setRunning(false); setCurrentSample(null); setVolume(0); setError(micErrorText(code)) }
      },
    })
    startingRef.current = false
    setRequesting(false)
  }

  const stopAnalyzer = () => {
    if (analyzerRef.current) {
      analyzerRef.current.stop()
      analyzerRef.current = null
    }
    setRunning(false)
    setCurrentSample(null)
    setVolume(0)
  }

  useEffect(() => () => { if (analyzerRef.current) analyzerRef.current.stop() }, [])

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

  /* 측정 진행 — 단계별 자동 갱신 */
  useEffect(() => {
    if (!running || measureStep === 'idle' || measureStep === 'done') return
    const recent = stableNotes.slice(-1)[0]
    if (!recent) return
    if (recent.startTime < stepStartTimeRef.current) return  // 단계 시작 전 소리 제외

    if (measureStep === 'low') {
      if (measuredLowMidi === null || recent.noteRoundedMidi < measuredLowMidi) {
        setMeasuredLowMidi(recent.noteRoundedMidi)
      }
    } else if (measureStep === 'high') {
      if (measuredHighMidi === null || recent.noteRoundedMidi > measuredHighMidi) {
        setMeasuredHighMidi(recent.noteRoundedMidi)
      }
    } else if (measureStep === 'falsetto') {
      if (falsettoHighMidi === null || recent.noteRoundedMidi > falsettoHighMidi) {
        setFalsettoHighMidi(recent.noteRoundedMidi)
      }
    }
  }, [stableNotes, measureStep, running, measuredLowMidi, measuredHighMidi, falsettoHighMidi])

  /* 결과 */
  const stats = useMemo(() => {
    if (measuredLowMidi !== null && measuredHighMidi !== null) {
      return {
        lowestMidi: measuredLowMidi,
        highestMidi: measuredHighMidi,
        rangeSemitones: measuredHighMidi - measuredLowMidi,
        octaves: Math.round(((measuredHighMidi - measuredLowMidi) / 12) * 10) / 10,
        noteCount: 0,
      }
    }
    return calcRangeStats(stableNotes)
  }, [measuredLowMidi, measuredHighMidi, stableNotes])

  /* 5반음 미만(한두 음만 측정)이면 중간점 분류가 무의미 — 분류 보류.
     성별 미선택이면 남성·여성 기준 분류를 함께 보여줌 (남녀 분류를 섞어 비교하면 여성 음역이 카운터테너로 잡힘).
     여성 기준표(소프라노 C4~C6 등)는 두성까지 포함한 범위라, 가성 최고음을 쟀으면 여성 기준에는 그 값을 쓴다
     — 진성 최고음만으로 비교하면 흔한 여성 음역이 한 단계 낮은 성부로 밀렸다(2026-12) */
  const classCandidates = useMemo(() => {
    if (!stats || stats.rangeSemitones < 5) return []
    const genders: VocalGender[] = gender ? [gender] : ['male', 'female']
    return genders
      .map(g => {
        const withFalsetto = g === 'female' && falsettoHighMidi !== null && falsettoHighMidi > stats.highestMidi
        const top = withFalsetto ? falsettoHighMidi : stats.highestMidi
        return { gender: g, withFalsetto, range: classifyVocalRange(stats.lowestMidi, top, g) }
      })
      .filter((c): c is { gender: VocalGender; withFalsetto: boolean; range: NonNullable<typeof c.range> } => c.range !== null)
  }, [stats, gender, falsettoHighMidi])
  const classification = classCandidates.length === 1 ? classCandidates[0].range : null
  const classLabel = classCandidates
    .map(c => `${gender ? '' : `${c.gender === 'male' ? '남성' : '여성'}이면 `}${c.range.name}${c.withFalsetto ? '(가성 포함 기준)' : ''}`)
    .join(' · ')

  const songMatches = useMemo(
    () => stats ? matchSongs(stats.lowestMidi, stats.highestMidi) : [],
    [stats],
  )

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

  /* 피치 그래프 좌표 */
  const chartData = useMemo(() => {
    if (samples.length < 2) return null
    const W = 600, H = 160, pad = { l: 30, r: 8, t: 8, b: 18 }
    const recent = samples.slice(-300)
    const minMidi = Math.min(...recent.map(s => s.midi)) - 1
    const maxMidi = Math.max(...recent.map(s => s.midi)) + 1
    const xScale = (i: number) => pad.l + ((W - pad.l - pad.r) * i) / Math.max(1, recent.length - 1)
    const yScale = (m: number) => pad.t + ((H - pad.t - pad.b) * (maxMidi - m)) / Math.max(0.1, maxMidi - minMidi)
    const points = recent.map((s, i) => `${xScale(i).toFixed(1)},${yScale(s.midi).toFixed(1)}`).join(' ')
    return { W, H, pad, points, minMidi, maxMidi, count: recent.length }
  }, [samples])

  const noteInfo = currentSample ? midiToNote(currentSample.midi) : null
  const cents = currentSample ? midiCents(currentSample.midi) : 0

  const lowNote = stats ? midiToNote(stats.lowestMidi) : null
  const highNote = stats ? midiToNote(stats.highestMidi) : null
  const falsettoNote = falsettoHighMidi !== null ? midiToNote(falsettoHighMidi) : null

  /* 피아노 건반 — C2~C7 (5옥타브) */
  const pianoKeys = useMemo(() => {
    const start = 36 // C2
    const end = 96 // C7
    const keys: { midi: number; isBlack: boolean; label: string }[] = []
    for (let m = start; m <= end; m++) {
      const idx = m % 12
      const isBlack = [1, 3, 6, 8, 10].includes(idx)
      const noteName = NOTE_NAMES[idx]
      const oct = Math.floor(m / 12) - 1
      keys.push({ midi: m, isBlack, label: idx === 0 ? `${noteName}${oct}` : '' })
    }
    return keys
  }, [])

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
      <div className={styles.tabs}>
        {TABS.map(t => (
          <button key={t.id} type="button" aria-pressed={tab === t.id}
            className={`${styles.tabBtn} ${tab === t.id ? TAB_ACTIVE[t.id] : ''}`}
            onClick={() => setTab(t.id)}>
            <span style={{ marginRight: 4 }}>{t.icon}</span>{t.name}
          </button>
        ))}
      </div>

      {/* 마이크 컨트롤 */}
      {!running ? (
        <button type="button" className={styles.startBtn} onClick={startAnalyzer} disabled={requesting}>
          {requesting ? '마이크 권한 요청 중...' : '마이크 시작 — 권한 허용 후 음정 감지'}
        </button>
      ) : (
        <button type="button" className={styles.stopBtn} onClick={stopAnalyzer}>
          ⏸️ 정지 — 마이크 권한 종료
        </button>
      )}

      {error && (
        <div className={styles.warnBox} role="alert">
          <strong>마이크 오류</strong> — {error}
        </div>
      )}

      {/* ─── 탭 1: 실시간 ─── */}
      {tab === 'live' && (
        <>
          <div className={`${styles.noteCard} ${!currentSample ? styles.noteCardIdle : ''}`}>
            <div className={styles.noteName}>
              {noteInfo ? noteInfo.name : '—'}
            </div>
            {noteInfo && <div className={styles.noteKorean}>{noteInfo.korean}</div>}
            {currentSample && (
              <>
                <div className={styles.noteFreq}>{currentSample.frequency.toFixed(1)} Hz</div>
                <div className={`${styles.noteCents} ${Math.abs(cents) <= 5 ? styles.centsAccurate : ''}`}>
                  {cents > 0 ? `+${cents}` : cents} cents
                  {Math.abs(cents) <= 5 ? ' · 정확' : Math.abs(cents) <= 20 ? ' · 가까움' : ' · 흔들림'}
                </div>
              </>
            )}
            {!currentSample && running && (
              <div className={styles.noteKorean}>마이크에 &lsquo;아—&rsquo; 음을 길게 내보세요</div>
            )}
            {!running && (
              <div className={styles.noteKorean}>위 버튼을 눌러 마이크를 시작하세요</div>
            )}

            {/* 볼륨 */}
            <div className={styles.volumeWrap}>
              <div className={styles.volumeBar}>
                <div className={styles.volumeFill} style={{ width: `${Math.min(100, volume * 1000)}%` }} />
              </div>
              <div className={styles.volumeLabel}>
                {volume < 0.01 ? '⚠️ 소리가 너무 작습니다 — 더 가까이' : volume < 0.05 ? '🔈 보통' : '🔊 충분'}
              </div>
            </div>
          </div>

          {/* 피치 그래프 */}
          {chartData && (
            <div className={styles.card}>
              <label className={styles.cardLabel}>최근 음정 흐름 (300프레임)</label>
              <div className={styles.chartWrap}>
                <svg viewBox={`0 0 ${chartData.W} ${chartData.H}`} className={styles.chartSvg} preserveAspectRatio="none">
                  <line x1={chartData.pad.l} y1={chartData.H - chartData.pad.b} x2={chartData.W - chartData.pad.r} y2={chartData.H - chartData.pad.b}
                    stroke="var(--border)" strokeWidth="1" />
                  <text x={4} y={chartData.pad.t + 8} className={styles.chartAxis}>
                    {midiToNote(Math.round(chartData.maxMidi)).name}
                  </text>
                  <text x={4} y={chartData.H - chartData.pad.b - 4} className={styles.chartAxis}>
                    {midiToNote(Math.round(chartData.minMidi)).name}
                  </text>
                  <polyline points={chartData.points} fill="none"
                    stroke="var(--cat-art)" strokeWidth="2" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
          )}

          {/* 안정 음 리스트 */}
          {stableNotes.length > 0 && (
            <div className={styles.card}>
              <div className={styles.cardLabel}>
                안정 음 ({stableNotes.length}건)
                <span style={{ fontSize: 13, color: 'var(--muted)', textTransform: 'none', letterSpacing: 0 }}>0.5초+ 유지</span>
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
                      <span className={styles.stableClarity}>{Math.round(n.avgClarity * 100)}%</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className={styles.guideBox}>
            💡 <strong>측정 가이드</strong>
            <ul>
              <li>조용한 환경 (반주·말소리 X)</li>
              <li>마이크 가까이 (15cm 이내)</li>
              <li>&lsquo;아&rsquo; 또는 &lsquo;오&rsquo; 모음으로 길게 (3초+) 안정적으로</li>
              <li>비브라토·떨림 없이 평탄하게</li>
            </ul>
          </div>
        </>
      )}

      {/* ─── 탭 2: 측정 ─── */}
      {tab === 'measure' && (
        <>
          <div className={styles.disclaimer}>
            🎯 <strong>3단계 음역 측정</strong> — 최저음 → 최고음(진성) → 가성 최고음(선택). 각 단계에서 안정적으로 0.5초 이상 유지된 음만 자동 기록됩니다.
          </div>

          {/* 1단계 */}
          <div className={`${styles.stepCard} ${measureStep === 'low' ? styles.stepCardActive : measuredLowMidi !== null ? styles.stepCardDone : ''}`}>
            <div className={styles.stepHeader}>
              <span className={styles.stepNum}>1단계</span>
              <span className={`${styles.stepStatus} ${measureStep === 'low' ? styles.stepStatusActive : measuredLowMidi !== null ? styles.stepStatusDone : ''}`}>
                {measureStep === 'low' ? '진행 중' : measuredLowMidi !== null ? '완료' : '대기'}
              </span>
            </div>
            <div className={styles.stepTitle}>최저음 측정</div>
            <div className={styles.stepDesc}>점점 낮게 &lsquo;아—&rsquo;를 5번 반복. 편한 가장 낮은 음에서 5초간 유지하세요.</div>
            {measuredLowMidi !== null && (
              <div className={styles.stepValue}>
                <span className={styles.stepValueLabel}>현재 최저</span>
                <span className={styles.stepValueNote} style={{ color: 'var(--success)' }}>
                  {midiToNote(measuredLowMidi).name} ({midiToNote(measuredLowMidi).korean})
                </span>
              </div>
            )}
            <button className={styles.copyBtn}
              onClick={() => beginStep('low')}
              disabled={measureStep === 'low'}>
              {measureStep === 'low' ? '측정 중...' : measuredLowMidi !== null ? '다시 측정' : '▶ 시작'}
            </button>
            {measureStep === 'low' && (
              <button className={styles.copyBtn} style={{ marginTop: 5 }}
                onClick={() => setMeasureStep('idle')}>
                ✓ 1단계 완료
              </button>
            )}
          </div>

          {/* 2단계 */}
          <div className={`${styles.stepCard} ${measureStep === 'high' ? styles.stepCardActive : measuredHighMidi !== null ? styles.stepCardDone : ''}`}>
            <div className={styles.stepHeader}>
              <span className={styles.stepNum}>2단계 — 진성 최고음</span>
              <span className={`${styles.stepStatus} ${measureStep === 'high' ? styles.stepStatusActive : measuredHighMidi !== null ? styles.stepStatusDone : ''}`}>
                {measureStep === 'high' ? '진행 중' : measuredHighMidi !== null ? '완료' : '대기'}
              </span>
            </div>
            <div className={styles.stepTitle}>진성 최고음 측정</div>
            <div className={styles.stepDesc}>점점 높게 &lsquo;아—&rsquo;를 5번 반복. 편안한 음질과 호흡을 유지할 수 있는 가장 높은 음까지만 — 억지로 쥐어짜지 마세요.</div>
            {measuredHighMidi !== null && (
              <div className={styles.stepValue}>
                <span className={styles.stepValueLabel}>현재 최고 (진성)</span>
                <span className={styles.stepValueNote}>
                  {midiToNote(measuredHighMidi).name} ({midiToNote(measuredHighMidi).korean})
                </span>
              </div>
            )}
            <button className={styles.copyBtn}
              onClick={() => beginStep('high')}
              disabled={measureStep === 'high'}>
              {measureStep === 'high' ? '측정 중...' : measuredHighMidi !== null ? '다시 측정' : '▶ 시작'}
            </button>
            {measureStep === 'high' && (
              <button className={styles.copyBtn} style={{ marginTop: 5 }}
                onClick={() => setMeasureStep('idle')}>
                ✓ 2단계 완료
              </button>
            )}
          </div>

          {/* 3단계 (선택) */}
          <div className={`${styles.stepCard} ${measureStep === 'falsetto' ? styles.stepCardActive : falsettoHighMidi !== null ? styles.stepCardDone : ''}`}>
            <div className={styles.stepHeader}>
              <span className={styles.stepNum}>3단계 — 가성 (선택)</span>
              <span className={`${styles.stepStatus} ${measureStep === 'falsetto' ? styles.stepStatusActive : falsettoHighMidi !== null ? styles.stepStatusDone : ''}`}>
                {measureStep === 'falsetto' ? '진행 중' : falsettoHighMidi !== null ? '완료' : '대기'}
              </span>
            </div>
            <div className={styles.stepTitle}>가성 최고음 측정</div>
            <div className={styles.stepDesc}>가성으로 가장 높은 음을 길게 내보세요. 무리하지 마세요.</div>
            {falsettoHighMidi !== null && (
              <div className={styles.stepValue}>
                <span className={styles.stepValueLabel}>가성 최고</span>
                <span className={styles.stepValueNote} style={{ color: 'var(--cat-sports)' }}>
                  {midiToNote(falsettoHighMidi).name} ({midiToNote(falsettoHighMidi).korean})
                </span>
              </div>
            )}
            <div className={styles.optionRow}>
              <button className={styles.copyBtn}
                onClick={() => beginStep('falsetto')}
                disabled={measureStep === 'falsetto'}>
                {measureStep === 'falsetto' ? '측정 중...' : '▶ 시작'}
              </button>
              <button className={styles.copyBtn} onClick={() => setMeasureStep('idle')}>
                {measureStep === 'falsetto' ? '✓ 완료' : '⏭️ 건너뛰기'}
              </button>
              <button className={styles.copyBtn}
                onClick={() => { stopAnalyzer(); setTab('result') }}>
                결과 보기 →
              </button>
            </div>
          </div>

          {currentSample && (
            <div className={styles.noteCard} style={{ padding: '20px 18px' }}>
              <div className={styles.noteName} style={{ fontSize: 'clamp(40px, 12vw, 72px)' }}>
                {midiToNote(currentSample.midi).name}
              </div>
              <div className={styles.noteKorean}>{midiToNote(currentSample.midi).korean} · {currentSample.frequency.toFixed(1)} Hz</div>
            </div>
          )}

          <div className={styles.warnBox}>
            ⚠️ <strong>안전 주의</strong> — 무리한 고음·저음은 성대 손상 위험이 있습니다. 통증·이상 시 즉시 중단하세요. 충분한 워밍업 후 측정을 권장합니다.
          </div>
        </>
      )}

      {/* ─── 탭 3: 결과·노래 ─── */}
      {tab === 'result' && (
        <>
          {!stats || !lowNote || !highNote ? (
            <div className={styles.empty}>
              <div className={styles.emptyTitle}>먼저 음역 측정을 완료하세요</div>
              [실시간] 또는 [음역 측정] 탭에서 안정 음을 기록하면 결과가 표시됩니다
            </div>
          ) : (
            <>
              <div className={styles.optionRow} role="group" aria-label="성부 분류 기준 성별">
                {([[null, '성별 선택 안 함'], ['female', '여성 기준'], ['male', '남성 기준']] as const).map(([g, label]) => (
                  <button key={label} type="button" aria-pressed={gender === g}
                    className={`${styles.optionBtn} ${gender === g ? styles.optionActive : ''}`}
                    onClick={() => setGender(g)}>
                    {label}
                  </button>
                ))}
              </div>
              <div className={`${styles.hero} ui-receipt`} role="status">
                <div className={styles.heroLabel}>당신의 음역대</div>
                <div className={styles.heroRange}>
                  {lowNote.name} <span style={{ color: 'var(--muted)', fontSize: '0.7em' }}>~</span> {highNote.name}
                </div>
                <div className={styles.heroOctaves}>
                  <RollingNumber value={String(stats.octaves)} /> 옥타브 · <RollingNumber value={String(stats.rangeSemitones)} /> 반음
                </div>
                <div className={styles.heroKorean}>
                  {lowNote.korean} ~ {highNote.korean}
                </div>
                {falsettoNote && (
                  <div className={styles.heroKorean} style={{ color: 'var(--cat-sports)' }}>
                    가성 최고: {falsettoNote.name} ({falsettoNote.korean})
                  </div>
                )}
                {classification ? (
                  <span className={styles.heroClass}
                    style={{ background: `color-mix(in srgb, ${classification.color} 13%, transparent)`, color: 'var(--text)', border: `1px solid color-mix(in srgb, ${classification.color} 40%, transparent)` }}>
                    가장 가까운 성부: {classLabel}
                  </span>
                ) : classCandidates.length > 0 ? (
                  <>
                    <span className={styles.heroClass}
                      style={{ background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)' }}>
                      가장 가까운 성부 — {classLabel}
                    </span>
                    <div className={styles.heroKorean} style={{ marginTop: 6 }}>
                      성별을 고르면 해당 성별 기준 분류 하나로 좁혀 보여줍니다.
                    </div>
                  </>
                ) : (
                  <div className={styles.heroKorean} style={{ marginTop: 6 }}>
                    측정 범위가 5반음 미만이라 성부 분류를 보류합니다 — [음역 측정] 탭에서 최저음과 최고음을 모두 측정해 보세요.
                  </div>
                )}
              </div>

              {/* 피아노 건반 */}
              <div className={styles.card}>
                <label className={styles.cardLabel}>피아노 건반 시각화 (C2~C7)</label>
                <div className={styles.pianoWrap}>
                  <div className={styles.piano}>
                    {pianoKeys.filter(k => !k.isBlack).map(k => {
                      const inRange = k.midi >= stats.lowestMidi && k.midi <= stats.highestMidi
                      const inFalsetto = falsettoHighMidi !== null && k.midi > stats.highestMidi && k.midi <= falsettoHighMidi
                      const isCurrent = currentSample !== null && Math.round(currentSample.midi) === k.midi
                      return (
                        <div key={k.midi}
                          className={`${styles.pianoKey} ${isCurrent ? styles.pianoKeyCurrent : inFalsetto ? styles.pianoKeyHiliteFalsetto : inRange ? styles.pianoKeyHilite : ''}`}>
                          {k.label && <span className={styles.pianoKeyLabel}>{k.label}</span>}
                        </div>
                      )
                    })}
                    {/* 검은 건반 */}
                    {pianoKeys.filter(k => k.isBlack).map(k => {
                      const inRange = k.midi >= stats.lowestMidi && k.midi <= stats.highestMidi
                      const inFalsetto = falsettoHighMidi !== null && k.midi > stats.highestMidi && k.midi <= falsettoHighMidi
                      const isCurrent = currentSample !== null && Math.round(currentSample.midi) === k.midi
                      // 검은 건반 위치 — 흰 건반 인덱스 기반
                      const whitesBefore = pianoKeys.filter(x => !x.isBlack && x.midi < k.midi).length
                      return (
                        <div key={k.midi}
                          className={`${styles.pianoKeyBlack} ${isCurrent ? styles.pianoKeyCurrent : inFalsetto ? styles.pianoKeyHiliteFalsetto : inRange ? styles.pianoKeyHilite : ''}`}
                          style={{ left: `${(whitesBefore / pianoKeys.filter(x => !x.isBlack).length) * 100}%` }} />
                      )
                    })}
                  </div>
                </div>
                <div className={styles.pianoLegend}>
                  <span><i style={{ background: 'rgba(16,185,129,0.55)' }} />진성 음역</span>
                  {falsettoNote && <span><i style={{ background: 'rgba(161,98,7,0.55)' }} />가성 음역</span>}
                  <span><i style={{ background: 'rgba(255,107,217,0.85)' }} />현재 음 (실시간)</span>
                </div>
              </div>

              {/* 음역 분류 안내 */}
              {classCandidates.length > 0 && (
              <div className={styles.card}>
                <label className={styles.cardLabel}>성부 기준표 {VOCAL_RANGES.length}가지</label>
                <p style={{ fontSize: 14, color: 'var(--muted)', margin: '0 0 8px', lineHeight: 1.7 }}>
                  측정 범위의 중간점과 가장 가까운 성부를 고르는 <strong>간이 분류</strong>로, 음색·성구 전환점은 반영하지 않습니다. 여성 기준표는 두성까지 포함한 범위라 가성 최고음을 쟀으면 그 값으로 비교합니다. 참고용으로만 보세요.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {VOCAL_RANGES.map(r => {
                    const isCurrent = classCandidates.some(c => c.range.id === r.id)
                    return (
                      <div key={r.id} style={{
                        background: isCurrent ? `color-mix(in srgb, ${r.color} 8%, var(--bg2))` : 'var(--bg3)',
                        border: `1px solid ${isCurrent ? r.color : 'var(--border)'}`,
                        borderLeft: `4px solid ${r.color}`,
                        borderRadius: 'var(--radius-s)', padding: '8px 14px',
                        display: 'grid', gridTemplateColumns: '1fr auto auto',
                        gap: 10, alignItems: 'center',
                        fontSize: 15, fontFamily: 'var(--font-sans)',
                        opacity: isCurrent ? 1 : 0.7,
                      }}>
                        <span style={{ color: 'var(--text)', fontWeight: isCurrent ? 700 : 600 }}>
                          {r.name}
                          {isCurrent && <small style={{ display: 'block', color: 'var(--muted)', fontSize: 13, fontWeight: 400 }}>가장 가까움</small>}
                        </span>
                        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--text)' }}>
                          {r.low}~{r.high}
                        </span>
                        <span style={{ fontSize: 13, color: 'var(--muted)' }}>{r.gender === 'male' ? '남성' : r.gender === 'female' ? '여성' : ''}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
              )}

              {/* 노래 매칭 */}
              {songMatches.length > 0 && (
                <div className={styles.card}>
                  <label className={styles.cardLabel}>
                    음역에 들어오는 곡 ({songMatches.length}곡)
                    <span style={{ fontSize: 13, color: 'var(--muted)', textTransform: 'none', letterSpacing: 0 }}>키 ±6 안에서</span>
                  </label>
                  <div className={styles.songList}>
                    <div className={`${styles.songRow} ${styles.headerRow}`}>
                      <span>곡 / 가수</span>
                      <span style={{ textAlign: 'right' }}>원곡 음역</span>
                      <span style={{ textAlign: 'right' }}>키 변경</span>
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
                            <small>{s.artist} · {s.headroom > 0 ? `최고음 여유 ${s.headroom}반음` : '최고음까지 꽉 참'}</small>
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
                  <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
                    키를 맞춘 뒤 곡 최고음이 내 최고음보다 1~3반음 낮은 곡(여유)을 먼저, 그다음 4반음 이상 낮은 곡, 내 최고음까지 꽉 차는 곡 순서로 보여 줍니다. 같은 묶음에서는 키 변경이 작은 곡이 먼저입니다.
                    곡 음역은 이 도구가 정리한 참고값(출처 없음)이라 음원 버전·라이브 키에 따라 다를 수 있고, 최저·최고음만 비교해 멜로디·리듬·발성 난이도는 반영하지 않습니다.
                  </p>
                </div>
              )}

              <div className={styles.resultActions}>
                <button className={`${styles.copyBtn} ${copied ? styles.copied : ''}`}
                  onClick={() => copy(`내 음역대: ${lowNote.name}~${highNote.name} · ${stats.octaves}옥타브${classLabel ? ` · 가장 가까운 성부 ${classLabel}` : ''}${falsettoNote ? ` · 가성 ${falsettoNote.name}` : ''}`)}>
                  {copied ? '✓ 복사됨' : '결과 복사'}
                </button>
                <button className={`${styles.copyBtn} ${saved ? styles.copied : ''}`}
                  onClick={handleSave}>{saved ? '✓ 저장됨' : '💾 기록 저장'}</button>
                <button className={styles.copyBtn} onClick={() => setTab('measure')}>다시 측정</button>
              </div>
            </>
          )}
        </>
      )}

      {/* ─── 탭 4: 기록 ─── */}
      {tab === 'log' && (
        <>
          <div className={styles.disclaimer}>
            📊 <strong>측정 기록</strong> — localStorage에 최대 30개 저장 (서버 전송 X). 보컬 트레이닝 진행 추적에 활용하세요.
          </div>

          {history.length === 0 ? (
            <div className={styles.empty}>
              <div className={styles.emptyTitle}>저장된 측정 기록이 없습니다</div>
              [결과] 탭에서 [💾 기록 저장] 버튼으로 저장할 수 있습니다
            </div>
          ) : (
            <>
              <div className={styles.card}>
                <div className={styles.cardLabel}>
                  최근 측정 ({history.length}/30)
                  <button type="button" className={`${styles.miniBtn} ${styles.miniDanger}`} onClick={clearHistory}>전체 삭제</button>
                </div>
                <div className={styles.historyTable}>
                  <div className={`${styles.historyRow} ${styles.headerRow}`}>
                    <span>날짜</span>
                    <span style={{ textAlign: 'right' }}>최저</span>
                    <span style={{ textAlign: 'right' }}>최고</span>
                    <span style={{ textAlign: 'right' }}>음역</span>
                    <span>분류</span>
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
                        <span className={styles.historyNote}>{midiToNote(h.lowestMidi).name}</span>
                        <span className={styles.historyNote}>{midiToNote(h.highestMidi).name}</span>
                        <span className={styles.historyNote}>{h.rangeSemitones}반</span>
                        <span className={styles.historyClass}>
                          {clsNames}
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
                    💡 <strong>변화 추세</strong> — 첫 측정({first.date.slice(0, 10)}) → 최근({last.date.slice(0, 10)})
                    <ul>
                      <li>최저음: {lowDelta === 0 ? '변화 없음' : lowDelta < 0 ? `${Math.abs(lowDelta)}반음 낮아짐 ↓` : `${lowDelta}반음 높아짐 ↑`}</li>
                      <li>최고음: {highDelta === 0 ? '변화 없음' : highDelta > 0 ? `${highDelta}반음 높아짐 ↑` : `${Math.abs(highDelta)}반음 낮아짐 ↓`}</li>
                      <li>음역: {rangeDelta === 0 ? '변화 없음' : rangeDelta > 0 ? `${rangeDelta}반음 늘어남` : `${Math.abs(rangeDelta)}반음 줄어듦`}</li>
                    </ul>
                    {rangeDelta > 0 && '보컬 트레이닝 효과가 추정됩니다.'}
                  </div>
                )
              })()}
            </>
          )}
        </>
      )}

      {/* 하단 면책 강화 */}
      <div className={styles.warnBox}>
        🔒 <strong>개인정보·안전</strong> — 마이크 음성은 브라우저 내에서만 분석되며 서버 전송 X. 측정 기록은 localStorage에만 저장됩니다.
        무리한 고음·저음 발성은 성대 손상 위험이 있으니 통증·이상 시 즉시 중단하세요.
      </div>
    </div>
  )
}
