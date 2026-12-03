/* ──────────────────────────────────────────────────────
   music/vocal-range/pitchAnalyzer.ts
   마이크 입력 + pitchy (McLeod Pitch Method)
   ─ 프레임 하나의 판정(analyzeFrame)·옥타브 확인·떨림 평균·안정 음 판정은 순수 함수로 두고
     tests/vocal-pitch.test.mts가 합성 음으로 같은 함수를 검산한다(2026-12).
   ────────────────────────────────────────────────────── */

import { PitchDetector } from 'pitchy'
import { frequencyToMidi } from './noteUtils'

export interface PitchSample {
  frequency: number
  clarity: number
  midi: number
  rms: number
  timestamp: number
}

export interface StableNote {
  midi: number
  noteRoundedMidi: number
  durationMs: number
  avgClarity: number
  avgFreq: number
  startTime: number
}

export type AnalyzerStatus = 'idle' | 'requesting' | 'running' | 'error' | 'stopped'

/** 프레임 하나의 판정 — silent: 소리 없음 · quiet: 소리는 있으나 너무 작음 · unclear: 음높이가 또렷하지 않음(소음·숨소리)
 *  · pitched: 음높이로 기록. 화면의 안내 문구(소리가 작음·소음·떨림)를 고르는 데 쓴다 */
export type FrameKind = 'silent' | 'quiet' | 'unclear' | 'pitched'

/** 마이크 오류 코드 — DOMException.name 그대로(NotAllowedError·NotFoundError·NotReadableError·SecurityError …)
 *  + 이 파일이 붙이는 코드(NoMediaDevices·NoAudioContext·Interrupted·TrackEnded). 화면 문구는 VocalRangeClient가 고른다 */
export type MicErrorCode = string

export interface AnalyzerCallbacks {
  onSample?: (s: PitchSample) => void
  /** 매 프레임(화면 주사율) — 판정·소리 크기·시각 */
  onFrame?: (kind: FrameKind, rms: number, now: number) => void
  onStatusChange?: (status: AnalyzerStatus, error?: MicErrorCode) => void
}

/* 품질 필터 — 페이지 '작동 원리'가 이 값을 그대로 보여 준다 */
export const PITCH_LIMITS = {
  /** 60Hz 전원 잡음(험)은 넣지 않고 C2(65.4Hz)까지 — 합성 음 시험(tests/vocal-pitch)으로 C2~E2 확인 */
  MIN_FREQ: 63,
  MAX_FREQ: 2200,
  MIN_CLARITY: 0.85,
  /** 이보다 작으면 음높이를 재지 않는다(약 −40dBFS) */
  MIN_RMS: 0.01,
  /** 이보다 작으면 '소리 없음'(약 −50dBFS) — 쉬는 동안 '소리가 작아요' 안내가 뜨지 않게 */
  SILENT_RMS: 0.003,
} as const

/** 정규화 제곱차 함수(NSDF) 한 지연값 — pitchy가 고른 주기의 두 배가 더 잘 맞는지 확인하는 데 쓴다 */
export function nsdfAt(buf: ArrayLike<number>, lag: number): number {
  let r = 0, m = 0
  for (let i = 0; i + lag < buf.length; i++) {
    const a = buf[i], b = buf[i + lag]
    r += a * b
    m += a * a + b * b
  }
  return m > 0 ? (2 * r) / m : 0
}

/** 옥타브 확인 — 기음(가장 낮은 배음)이 2배음보다 약한 소리는 pitchy가 주기의 절반(한 옥타브 위)을 고를 수 있다.
 *  두 배 주기에서의 상관이 0.03 넘게 더 높으면 진짜 주기는 두 배 → 주파수를 절반으로.
 *  합성 음 시험: 기음 −10dB A4~E5에서 7음이 한 옥타브 위로 잡히던 것이 0음, 깨끗한 음·소음·떨림 ±50센트는 변화 없음 */
export function correctOctaveUp(buf: ArrayLike<number>, sampleRate: number, freq: number, clarity: number): [number, number] {
  if (!(freq > 0)) return [freq, clarity]
  const lag = sampleRate / freq
  if (2 * lag > 0.7 * buf.length) return [freq, clarity] // 창(2,048샘플)에 두 배 주기를 잴 만큼의 겹침이 없음
  const n1 = nsdfAt(buf, Math.round(lag))
  const n2 = nsdfAt(buf, Math.round(2 * lag))
  return n2 - n1 > 0.03 ? [freq / 2, Math.min(1, n2)] : [freq, clarity]
}

export interface FrameResult { kind: FrameKind; rms: number; freq: number; clarity: number }

/** 프레임 하나 판정 — 소리 크기(RMS) → pitchy 음높이·신뢰도 → 옥타브 확인 → 범위·신뢰도 필터. 마이크 루프(tick)와 테스트가 같이 쓴다 */
export function analyzeFrame(detector: PitchDetector<Float32Array>, buf: Float32Array, sampleRate: number): FrameResult {
  let sumSq = 0
  for (let i = 0; i < buf.length; i++) sumSq += buf[i] * buf[i]
  const rms = Math.sqrt(sumSq / buf.length)
  if (rms < PITCH_LIMITS.MIN_RMS) return { kind: rms < PITCH_LIMITS.SILENT_RMS ? 'silent' : 'quiet', rms, freq: 0, clarity: 0 }
  const [f0, c0] = detector.findPitch(buf, sampleRate)
  const [freq, clarity] = correctOctaveUp(buf, sampleRate, f0, c0)
  if (clarity < PITCH_LIMITS.MIN_CLARITY || freq < PITCH_LIMITS.MIN_FREQ || freq > PITCH_LIMITS.MAX_FREQ) {
    return { kind: 'unclear', rms, freq, clarity }
  }
  return { kind: 'pitched', rms, freq, clarity }
}

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext }

function errorCode(e: unknown): MicErrorCode {
  const name = (e as { name?: unknown } | null)?.name
  return typeof name === 'string' && name ? name : 'Error'
}

export class VocalAnalyzer {
  private audioContext: AudioContext | null = null
  private analyserNode: AnalyserNode | null = null
  private detector: PitchDetector<Float32Array> | null = null
  private buffer: Float32Array<ArrayBuffer> | null = null  // getFloatTimeDomainData는 ArrayBuffer 기반 배열만 받는다
  private rafId: number | null = null
  private mediaStream: MediaStream | null = null
  private cb: AnalyzerCallbacks = {}
  private status: AnalyzerStatus = 'idle'
  /* stop()이 getUserMedia 대기 중에 불리면, 늦게 도착한 스트림을 즉시 정리하기 위한 취소 토큰 */
  private cancelled = false

  /** 마이크를 연다. 실패는 던지지 않고 onStatusChange('error', 코드)로 알린다 */
  async start(callbacks: AnalyzerCallbacks): Promise<void> {
    this.cb = callbacks
    this.setStatus('requesting')

    try {
      // 앱 안 브라우저·오래된 브라우저는 mediaDevices가 없다 — TypeError 대신 이름 있는 코드로
      const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
      if (!md || typeof md.getUserMedia !== 'function') throw Object.assign(new Error('mediaDevices 없음'), { name: 'NoMediaDevices' })
      const AC = window.AudioContext || (window as WebkitWindow).webkitAudioContext
      if (!AC) throw Object.assign(new Error('AudioContext 없음'), { name: 'NoAudioContext' })

      // iOS Safari: 탭 안에서 만들고 바로 resume — getUserMedia 권한 창을 기다린 뒤에는 제스처가 끝나 suspended로 남을 수 있다
      this.audioContext = new AC()
      this.audioContext.resume?.().catch(() => { /* 아래에서 상태를 다시 본다 */ })

      const stream = await md.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
      if (this.cancelled) {
        // 대기 중 stop()됨 — 늦게 도착한 스트림을 버려 마이크 점유 잔류 방지
        stream.getTracks().forEach(t => t.stop())
        this.audioContext?.close().catch(() => { /* */ })
        this.audioContext = null
        return
      }
      this.mediaStream = stream
      // 다른 앱이 마이크를 가져가거나 기기가 빠지면 트랙이 끝난다 → 화면이 '정지'에 머물지 않게 알린다
      stream.getAudioTracks().forEach(t => t.addEventListener('ended', this.onTrackEnded))

      if (this.audioContext.state !== 'running') {
        try { await this.audioContext.resume() } catch { /* 상태로 판단 */ }
      }
      if (this.cancelled) return
      if (this.audioContext.state !== 'running') throw Object.assign(new Error('AudioContext가 시작되지 않음'), { name: 'Interrupted' })
      // 전화·시리·백그라운드 전환으로 Safari가 suspended·interrupted로 바꾸면 입력이 멈춘다
      this.audioContext.addEventListener('statechange', this.onStateChange)

      const source = this.audioContext.createMediaStreamSource(this.mediaStream)
      this.analyserNode = this.audioContext.createAnalyser()
      this.analyserNode.fftSize = 2048
      source.connect(this.analyserNode)

      this.detector = PitchDetector.forFloat32Array(this.analyserNode.fftSize)
      this.buffer = new Float32Array(this.detector.inputLength)

      this.setStatus('running')
      this.tick()
    } catch (e) {
      // 예외 경로에서도 이미 획득한 리소스 정리 (스트림·컨텍스트 잔류 방지)
      this.release()
      this.setStatus('error', errorCode(e))
    }
  }

  private setStatus(s: AnalyzerStatus, err?: MicErrorCode) {
    this.status = s
    this.cb.onStatusChange?.(s, err)
  }

  private onTrackEnded = () => { this.fail('TrackEnded') }
  private onStateChange = () => {
    const st = this.audioContext?.state as string | undefined
    if (st === 'suspended' || st === 'interrupted') this.fail('Interrupted')
  }
  private fail(code: MicErrorCode) {
    if (this.status !== 'running') return
    this.release()
    this.setStatus('error', code)
  }

  private tick = () => {
    if (!this.analyserNode || !this.detector || !this.buffer || !this.audioContext) return

    this.analyserNode.getFloatTimeDomainData(this.buffer)
    const f = analyzeFrame(this.detector, this.buffer, this.audioContext.sampleRate)
    const now = Date.now()
    if (f.kind === 'pitched') {
      this.cb.onSample?.({ frequency: f.freq, clarity: f.clarity, midi: frequencyToMidi(f.freq), rms: f.rms, timestamp: now })
    }
    this.cb.onFrame?.(f.kind, f.rms, now)

    this.rafId = requestAnimationFrame(this.tick)
  }

  /** 루프·스트림·컨텍스트 정리 (상태 알림 없음) */
  private release() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(t => {
        t.removeEventListener('ended', this.onTrackEnded)
        t.stop()
      })
      this.mediaStream = null
    }
    if (this.audioContext) {
      this.audioContext.removeEventListener('statechange', this.onStateChange)
      this.audioContext.close().catch(() => { /* */ })
      this.audioContext = null
    }
    this.analyserNode = null
    this.detector = null
    this.buffer = null
  }

  stop() {
    this.cancelled = true
    this.release()
    this.setStatus('stopped')
  }

  getStatus() { return this.status }
}

/* ─── 떨림 평균 ───
   시각 기준 앞뒤 halfMs 이동 평균(250ms 넘게 끊기면 새로 시작). ±90ms면 초당 4.5~7번 흔들리는 떨림(한 주기 0.14~0.22초)이
   거의 평탄해진다 — 합성 음 시험(tests/vocal-pitch): ±80센트 떨림은 평균 전 0음 → 전부 기록, 레가토 세 음·2초 글리산도 판정은 그대로 */
export function smoothMidi(s: PitchSample[], halfMs: number): PitchSample[] {
  const out: PitchSample[] = []
  let a = 0
  while (a < s.length) {
    let b = a + 1
    while (b < s.length && s[b].timestamp - s[b - 1].timestamp <= 250) b++
    let lo = a, hi = a, sum = 0
    for (let j = a; j < b; j++) {
      while (hi < b && s[hi].timestamp - s[j].timestamp <= halfMs) sum += s[hi++].midi
      while (s[j].timestamp - s[lo].timestamp > halfMs) sum -= s[lo++].midi
      out.push({ ...s[j], midi: sum / (hi - lo) })
    }
    a = b
  }
  return out
}

export const SMOOTH_HALF_MS = 90

/* ─── 안정 음 감지 ─── */
export function detectStableNotes(raw: PitchSample[]): StableNote[] {
  if (raw.length < 10) return []
  const samples = smoothMidi(raw, SMOOTH_HALF_MS)
  const stable: StableNote[] = []
  const MIN_DURATION_MS = 500
  const MIDI_TOLERANCE = 0.7  // 반음의 70% 이내 흔들림 허용
  const MAX_GAP_MS = 250      // 무음·저신뢰 프레임은 samples에 없으므로, 시간 공백이 크면 별개 발성으로 분리

  let groupStart = 0
  let groupSum = samples[0].midi  // 그룹 평균 앵커 — 인접 비교만 하면 느린 글리산도가 한 음으로 뭉침
  for (let i = 1; i <= samples.length; i++) {
    const isLast = i === samples.length
    const gap = isLast ? Infinity : samples[i].timestamp - samples[i - 1].timestamp
    const anchor = groupSum / (i - groupStart)
    const diff = isLast ? Infinity : Math.abs(samples[i].midi - anchor)

    if (diff > MIDI_TOLERANCE || gap > MAX_GAP_MS || isLast) {
      const group = samples.slice(groupStart, i)
      if (group.length >= 5) {
        const duration = group[group.length - 1].timestamp - group[0].timestamp
        if (duration >= MIN_DURATION_MS) {
          const avgMidi = group.reduce((s, x) => s + x.midi, 0) / group.length
          const avgClarity = group.reduce((s, x) => s + x.clarity, 0) / group.length
          const avgFreq = group.reduce((s, x) => s + x.frequency, 0) / group.length
          stable.push({
            midi: avgMidi,
            noteRoundedMidi: Math.round(avgMidi),
            durationMs: duration,
            avgClarity,
            avgFreq,
            startTime: group[0].timestamp,
          })
        }
      }
      groupStart = i
      if (!isLast) groupSum = samples[i].midi
    } else {
      groupSum += samples[i].midi
    }
  }
  return stable
}

/* ─── 음역 통계 ─── */
export interface RangeStats {
  lowestMidi: number   // 가장 낮은 안정 음
  highestMidi: number
  rangeSemitones: number
  octaves: number
  noteCount: number    // 안정 음 개수
}

export function calcRangeStats(stableNotes: StableNote[]): RangeStats | null {
  if (stableNotes.length === 0) return null
  const lowest = stableNotes.reduce((m, n) => n.noteRoundedMidi < m.noteRoundedMidi ? n : m)
  const highest = stableNotes.reduce((m, n) => n.noteRoundedMidi > m.noteRoundedMidi ? n : m)
  const range = highest.noteRoundedMidi - lowest.noteRoundedMidi
  return {
    lowestMidi: lowest.noteRoundedMidi,
    highestMidi: highest.noteRoundedMidi,
    rangeSemitones: range,
    octaves: Math.round((range / 12) * 10) / 10,
    noteCount: stableNotes.length,
  }
}
