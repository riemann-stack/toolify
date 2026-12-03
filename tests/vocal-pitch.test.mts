/* 음역대 측정기 음높이 판정 회귀 테스트 (node:test) — 실행: npx tsx --test tests/vocal-pitch.test.mts
   app/tools/art/vocal-range/pitchAnalyzer.ts의 analyzeFrame(마이크 루프 tick()과 같은 함수)·detectStableNotes를
   합성 음으로 돌린다. 마이크 대신 2,048샘플 창을 초당 60번(화면 주사율) 잘라 넣는다.

   합성 음: 배음 1~150개(1/n 기울기) × 모음 /a/ 포먼트 3개(남 730·1090·2440Hz, 여 850·1220·2810Hz — 300Hz 미만은 남성 값),
   필요하면 기음만 dB로 줄이기(f0GainDb)·고역 통과(hpfHz, 작은 마이크·통화 경로 흉내)·떨림(vibCents·vibRate)·흰 잡음(snrDb).
   소리 크기는 RMS 0.05(약 −26dBFS)로 맞춘다. 난수는 시드 고정이라 결과가 매번 같다.

   기준(2026-12 고침 전 → 후, 48kHz D2~C#6 48음):
   - 기음 −10dB: 41/48(A4~E5 일곱 음이 한 옥타브 위로) → 48/48 — 옥타브 확인(correctOctaveUp)
   - 떨림 ±80센트 5.5Hz: 0/48(아무 음도 기록 안 됨) → 48/48 — ±90ms 떨림 평균(smoothMidi)
   - 깨끗한 음·사인파·잡음(SNR 9dB·고역 통과+SNR 10dB)·떨림 ±50센트: 48/48 그대로
   알려진 한계(여기서 확인하지 않음): 기음 −20dB는 B4~D#5가 아직 틀린다, ±120센트 4.5Hz 같은 큰 떨림·SNR 7dB 이하 잡음은 기록되지 않는다.
   끝의 두 묶음은 결과 화면의 순수 함수(vocalData — 곡 키 맞춤 순서·성부 분류)를 확인한다. */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { PitchDetector } from 'pitchy'
import {
  analyzeFrame, detectStableNotes, smoothMidi, correctOctaveUp, PITCH_LIMITS,
  type PitchSample, type FrameKind, type StableNote,
} from '../app/tools/art/vocal-range/pitchAnalyzer'
import { frequencyToMidi, noteNameToMidi } from '../app/tools/art/vocal-range/noteUtils'
import {
  VOCAL_RANGES, LEGACY_CLASS_NAMES, KOREAN_SONGS, classifyVocalRange, headroomTier, matchSongs,
} from '../app/tools/art/vocal-range/vocalData'

/* ── 합성 음 ─────────────────────────────────────────────── */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const MALE_A = [[730, 80], [1090, 90], [2440, 120]]
const FEMALE_A = [[850, 90], [1220, 100], [2810, 130]]
const formant = (f: number, set: number[][]) => set.reduce((g, [F, B]) => g * (F * F) / Math.sqrt((F * F - f * f) ** 2 + (B * f) ** 2), 1)
const hpf = (f: number, fc: number) => { const r = (f / fc) ** 2; return r / Math.sqrt(1 + r * r) }

interface Voice { kind: 'sine' | 'voice'; f0GainDb?: number; hpfHz?: number }
const TABLE = 4096
function waveTable(f0: number, v: Voice, seed: number): Float32Array {
  const t = new Float32Array(TABLE)
  if (v.kind === 'sine') { for (let i = 0; i < TABLE; i++) t[i] = Math.sin(2 * Math.PI * i / TABLE); return t }
  const rnd = mulberry32(seed)
  const set = f0 < 300 ? MALE_A : FEMALE_A
  const H = Math.min(150, Math.floor(5000 / f0))
  for (let h = 1; h <= H; h++) {
    const fh = h * f0
    let g = (1 / h) * formant(fh, set) / 4
    if (v.hpfHz) g *= hpf(fh, v.hpfHz)
    if (h === 1 && v.f0GainDb) g *= 10 ** (v.f0GainDb / 20)
    const ph = rnd() * 2 * Math.PI
    for (let i = 0; i < TABLE; i++) t[i] += g * Math.sin(h * 2 * Math.PI * i / TABLE + ph)
  }
  return t
}

/** f0 0 = 쉼. fEnd가 있으면 그 구간 동안 지수적으로 미끄러진다(글리산도). 구간 사이 위상은 이어진다(레가토) */
interface Seg { dur: number; f0: number; fEnd?: number }
interface RenderOpts { sr: number; voice: Voice; vibCents?: number; vibRate?: number; rms?: number; snrDb?: number; seed: number }
function render(segs: Seg[], o: RenderOpts): Float32Array {
  const total = Math.round(segs.reduce((s, x) => s + x.dur, 0) * o.sr)
  const out = new Float32Array(total)
  const voiced = new Uint8Array(total)
  let idx = 0, cyc = 0
  for (const seg of segs) {
    const n = Math.round(seg.dur * o.sr)
    if (seg.f0 <= 0) { idx += n; cyc = 0; continue }
    const tb = waveTable(seg.f0, o.voice, o.seed)
    const fB = seg.fEnd ?? seg.f0
    for (let i = 0; i < n && idx < total; i++, idx++) {
      let f = seg.f0 * Math.pow(fB / seg.f0, i / n)
      if (o.vibCents) f *= Math.pow(2, (o.vibCents / 1200) * Math.sin(2 * Math.PI * (o.vibRate ?? 5.5) * idx / o.sr))
      cyc += f / o.sr
      const p = (cyc - Math.floor(cyc)) * TABLE, i0 = Math.floor(p), fr = p - i0
      out[idx] = tb[i0] * (1 - fr) + tb[(i0 + 1) % TABLE] * fr
      voiced[idx] = 1
    }
  }
  let ss = 0, c = 0
  for (let i = 0; i < total; i++) if (voiced[i]) { ss += out[i] * out[i]; c++ }
  const target = o.rms ?? 0.05
  const k = c ? target / Math.sqrt(ss / c) : 0
  for (let i = 0; i < total; i++) out[i] *= k
  if (o.snrDb !== undefined) addNoise(out, target / 10 ** (o.snrDb / 20), o.seed * 31 + 7)
  return out
}
/** 흰 잡음(가우스, Box–Muller) — 표준편차 sd */
function addNoise(out: Float32Array, sd: number, seed: number) {
  const rnd = mulberry32(seed)
  for (let i = 0; i < out.length; i += 2) {
    let u = 0
    while (u === 0) u = rnd()
    const v = rnd(), r = Math.sqrt(-2 * Math.log(u)) * sd
    out[i] += r * Math.cos(2 * Math.PI * v)
    if (i + 1 < out.length) out[i + 1] += r * Math.sin(2 * Math.PI * v)
  }
}

/** 마이크 루프 흉내 — 초당 60번, 그 시점까지의 마지막 2,048샘플을 analyzeFrame에 넣는다 */
function frames(sig: Float32Array, sr: number) {
  const det = PitchDetector.forFloat32Array(2048)
  const buf = new Float32Array(2048)
  const samples: PitchSample[] = []
  const kinds: FrameKind[] = []
  const step = 1000 / 60
  const durMs = (sig.length / sr) * 1000
  for (let k = 1; k * step <= durMs + 1e-9; k++) {
    const ms = k * step
    const end = Math.floor((ms / 1000) * sr)
    for (let i = 0; i < 2048; i++) { const n = end - 2048 + i; buf[i] = n >= 0 && n < sig.length ? sig[n] : 0 }
    const r = analyzeFrame(det, buf, sr)
    kinds.push(r.kind)
    if (r.kind === 'pitched') samples.push({ frequency: r.freq, clarity: r.clarity, midi: frequencyToMidi(r.freq), rms: r.rms, timestamp: Math.round(ms) })
  }
  return { samples, kinds }
}

const freqOf = (m: number) => 440 * 2 ** ((m - 69) / 12)
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const nameOf = (m: number) => `${NAMES[((Math.round(m) % 12) + 12) % 12]}${Math.floor(Math.round(m) / 12) - 1}`
const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)

interface Case { voice: Voice; vibCents?: number; vibRate?: number; snrDb?: number; rms?: number }
/** 0.3초 쉼 → 1.2초 한 음 → 0.3초 쉼 */
function heldNote(m: number, sr: number, c: Case): StableNote[] {
  const sig = render([{ dur: 0.3, f0: 0 }, { dur: 1.2, f0: freqOf(m) }, { dur: 0.3, f0: 0 }],
    { sr, voice: c.voice, vibCents: c.vibCents, vibRate: c.vibRate, snrDb: c.snrDb, rms: c.rms, seed: m * 7 + sr })
  return detectStableNotes(frames(sig, sr).samples)
}

/** 음마다 '안정 음이 하나 이상 + 전부 그 음 + 평균 주파수 오차 ≤ maxCents'인지. 틀린 음은 '이름→잡힌 음'으로 모은다 */
function sweep(midis: number[], sr: number, c: Case, maxCents = 25) {
  const bad: string[] = []
  let worstCents = 0
  for (const m of midis) {
    const st = heldNote(m, sr, c)
    if (st.length === 0) { bad.push(`${nameOf(m)}→없음`); continue }
    if (!st.every(n => n.noteRoundedMidi === m)) { bad.push(`${nameOf(m)}→${st.map(n => nameOf(n.noteRoundedMidi)).join('/')}`); continue }
    for (const n of st) {
      const cents = Math.abs(1200 * Math.log2(n.avgFreq / freqOf(m)))
      worstCents = Math.max(worstCents, cents)
      if (cents > maxCents) bad.push(`${nameOf(m)} ${cents.toFixed(1)}센트`)
    }
  }
  return { bad, worstCents }
}

const D2 = 38, CS6 = 85, A4 = 69, E5 = 76
const VOICE: Voice = { kind: 'voice' }

/* ── 테스트 ─────────────────────────────────────────────── */
describe('음높이 — 깨끗한 합성 음 D2~C#6', () => {
  for (const sr of [48000, 44100]) {
    test(`${sr}Hz 48음 모두 제 음(±25센트 안)`, () => {
      const { bad, worstCents } = sweep(range(D2, CS6), sr, { voice: VOICE })
      assert.deepEqual(bad, [])
      assert.ok(worstCents < 5, `최대 오차 ${worstCents.toFixed(2)}센트`)
    })
  }
})

describe('음높이 — 기음이 약한 고음(옥타브 확인)', () => {
  // 고치기 전: 기음 −10dB에서 A4~E5 일곱 음이 한 옥타브 위로 잡혔다
  for (const sr of [48000, 44100]) {
    test(`기음 −10dB A4~E5 · ${sr}Hz — 한 옥타브 위로 잡히지 않음`, () => {
      assert.deepEqual(sweep(range(A4, E5), sr, { voice: { kind: 'voice', f0GainDb: -10 } }).bad, [])
    })
  }
  test('기음 −10dB D2~C#6 전체 · 48kHz', () => {
    assert.deepEqual(sweep(range(D2, CS6), 48000, { voice: { kind: 'voice', f0GainDb: -10 } }).bad, [])
  })
  test('옥타브 확인은 깨끗한 음의 주파수를 바꾸지 않는다', () => {
    const sr = 48000
    for (const m of [45, 57, 64, 69, 76, 81]) {
      const sig = render([{ dur: 0.2, f0: freqOf(m) }], { sr, voice: VOICE, seed: m })
      const buf = sig.subarray(sig.length - 2048)
      const [f] = correctOctaveUp(buf, sr, freqOf(m), 0.95)
      assert.equal(f, freqOf(m), nameOf(m))
    }
  })
  test('주기의 절반을 고른 경우(한 옥타브 위) 절반으로 되돌린다', () => {
    const sr = 48000
    const m = 72 // C5, 기음 −10dB
    const sig = render([{ dur: 0.2, f0: freqOf(m) }], { sr, voice: { kind: 'voice', f0GainDb: -10 }, seed: 5 })
    const buf = sig.subarray(sig.length - 2048)
    const [f] = correctOctaveUp(buf, sr, freqOf(m + 12), 0.9)
    assert.ok(Math.abs(1200 * Math.log2(f / freqOf(m))) < 1, `${f.toFixed(1)}Hz`)
  })
})

describe('음높이 — 회귀 없음(사인파·잡음·고역 통과·떨림 ±50센트)', () => {
  const cases: [string, Case][] = [
    ['사인파', { voice: { kind: 'sine' } }],
    ['고역 통과 150Hz + SNR 10dB', { voice: { kind: 'voice', hpfHz: 150 }, snrDb: 10 }],
    ['흰 잡음 SNR 9dB', { voice: VOICE, snrDb: 9 }],
    ['떨림 ±50센트 5.5Hz', { voice: VOICE, vibCents: 50 }],
  ]
  for (const [label, c] of cases) {
    test(`${label} — D2~C#6 48음 · 48kHz`, () => {
      assert.deepEqual(sweep(range(D2, CS6), 48000, c).bad, [])
    })
  }
})

describe('떨림 평균 — 비브라토가 있는 음도 기록', () => {
  // 고치기 전: ±80·±100센트 떨림은 한 음도 기록되지 않았다(인접 프레임 차이가 ±0.7반음을 넘어 그룹이 끊김)
  test('±80센트 5.5Hz — D2~C#6 48음 · 48kHz', () => {
    assert.deepEqual(sweep(range(D2, CS6), 48000, { voice: VOICE, vibCents: 80 }).bad, [])
  })
  test('±80센트 7Hz·±100센트 6Hz — 세 음에 하나씩 · 44.1kHz', () => {
    const midis = range(D2, CS6).filter((_, i) => i % 3 === 0)
    assert.deepEqual(sweep(midis, 44100, { voice: VOICE, vibCents: 80, vibRate: 7 }).bad, [])
    assert.deepEqual(sweep(midis, 44100, { voice: VOICE, vibCents: 100, vibRate: 6 }).bad, [])
  })
})

describe('음역 바닥 — C2까지 기록, B1·전원 험 제외', () => {
  test(`MIN_FREQ ${PITCH_LIMITS.MIN_FREQ}Hz는 B1(61.7Hz)과 C2(65.4Hz) 사이`, () => {
    assert.ok(freqOf(35) < PITCH_LIMITS.MIN_FREQ && PITCH_LIMITS.MIN_FREQ < freqOf(36))
  })
  for (const sr of [48000, 44100]) {
    test(`C2~E2 · ${sr}Hz`, () => {
      assert.deepEqual(sweep(range(36, 40), sr, { voice: VOICE }).bad, [])
    })
    test(`B1은 기록하지 않음 · ${sr}Hz`, () => {
      assert.deepEqual(heldNote(35, sr, { voice: VOICE }), [])
    })
    test(`50·60Hz 전원 험(사인파)은 음높이로 잡지 않음 · ${sr}Hz`, () => {
      for (const f of [50, 60]) {
        const sig = render([{ dur: 1.5, f0: f }], { sr, voice: { kind: 'sine' }, seed: 3 })
        const { kinds } = frames(sig, sr)
        assert.equal(kinds.filter(k => k === 'pitched').length, 0, `${f}Hz`)
      }
    })
  }
})

describe('안정 음 — 레가토·글리산도', () => {
  test('끊지 않고 이어 부른 C4–D4–E4(각 0.8초)는 세 음', () => {
    const sr = 48000
    const sig = render([
      { dur: 0.3, f0: 0 }, { dur: 0.8, f0: freqOf(60) }, { dur: 0.8, f0: freqOf(62) }, { dur: 0.8, f0: freqOf(64) }, { dur: 0.3, f0: 0 },
    ], { sr, voice: VOICE, seed: 11 })
    const st = detectStableNotes(frames(sig, sr).samples)
    assert.deepEqual(st.map(n => n.noteRoundedMidi), [60, 62, 64])
  })
  test('떨림 ±80센트로 이어 부른 C4–D4–E4도 세 음', () => {
    const sr = 48000
    const sig = render([
      { dur: 0.3, f0: 0 }, { dur: 0.8, f0: freqOf(60) }, { dur: 0.8, f0: freqOf(62) }, { dur: 0.8, f0: freqOf(64) }, { dur: 0.3, f0: 0 },
    ], { sr, voice: VOICE, vibCents: 80, seed: 12 })
    const st = detectStableNotes(frames(sig, sr).samples)
    assert.deepEqual(st.map(n => n.noteRoundedMidi), [60, 62, 64])
  })
  test('2초 동안 한 옥타브 미끄러지는 소리(C4→C5)는 안정 음이 없다', () => {
    const sr = 48000
    const sig = render([{ dur: 0.3, f0: 0 }, { dur: 2, f0: freqOf(60), fEnd: freqOf(72) }, { dur: 0.3, f0: 0 }], { sr, voice: VOICE, seed: 13 })
    const { samples } = frames(sig, sr)
    assert.ok(samples.length > 60, '음높이는 잡힌다')
    assert.deepEqual(detectStableNotes(samples), [])
  })
  test('0.4초짜리 짧은 음은 기록하지 않음(0.5초 이상만)', () => {
    const sr = 48000
    const sig = render([{ dur: 0.3, f0: 0 }, { dur: 0.4, f0: freqOf(64) }, { dur: 0.3, f0: 0 }], { sr, voice: VOICE, seed: 14 })
    assert.deepEqual(detectStableNotes(frames(sig, sr).samples), [])
  })
})

describe('프레임 판정 — 소리 없음·작음·불분명', () => {
  const sr = 48000
  test('무음은 silent', () => {
    const { kinds } = frames(new Float32Array(sr), sr)
    assert.ok(kinds.length > 50 && kinds.every(k => k === 'silent'))
  })
  test('약 −42dBFS 목소리는 quiet(음높이를 재지 않음)', () => {
    const sig = render([{ dur: 1, f0: freqOf(57) }], { sr, voice: VOICE, rms: 0.008, seed: 21 })
    const { kinds } = frames(sig, sr)
    const tail = kinds.slice(10) // 첫 창은 앞의 0으로 채워진다
    assert.ok(tail.every(k => k === 'quiet'), tail.join(','))
  })
  test('흰 잡음은 unclear', () => {
    const sig = new Float32Array(sr)
    addNoise(sig, 0.05, 99)
    const { kinds } = frames(sig, sr)
    const tail = kinds.slice(10)
    assert.equal(tail.filter(k => k === 'pitched').length, 0)
    assert.ok(tail.every(k => k === 'unclear'))
  })
  test('잡음에 묻힌 목소리(SNR 5dB)는 대부분 unclear', () => {
    const sig = render([{ dur: 1, f0: freqOf(57) }], { sr, voice: VOICE, snrDb: 5, seed: 22 })
    const { kinds } = frames(sig, sr)
    const tail = kinds.slice(10)
    assert.ok(tail.filter(k => k === 'unclear').length > tail.length * 0.8, tail.join(','))
  })
})

describe('smoothMidi — 시각 기준 ±ms 이동 평균', () => {
  const at = (ms: number, midi: number): PitchSample => ({ frequency: freqOf(midi), clarity: 0.95, midi, rms: 0.05, timestamp: ms })
  test('일정한 음은 그대로', () => {
    const s = range(0, 59).map(i => at(i * 17, 60))
    assert.ok(smoothMidi(s, 90).every(x => x.midi === 60))
  })
  test('±0.8반음 5.5Hz 떨림은 ±0.1반음 안으로 평탄해진다', () => {
    const s = range(0, 119).map(i => { const t = Math.round(i * 1000 / 60); return at(t, 60 + 0.8 * Math.sin(2 * Math.PI * 5.5 * t / 1000)) })
    const mid = smoothMidi(s, 90).slice(10, -10) // 가장자리는 한쪽 창
    assert.ok(mid.every(x => Math.abs(x.midi - 60) < 0.1), mid.map(x => x.midi.toFixed(2)).join(' '))
  })
  test('250ms 넘게 끊긴 두 발성은 섞지 않는다', () => {
    const a = range(0, 19).map(i => at(i * 17, 60))
    const b = range(0, 19).map(i => at(19 * 17 + 300 + i * 17, 72))
    const out = smoothMidi([...a, ...b], 90)
    assert.ok(out.slice(0, 20).every(x => x.midi === 60) && out.slice(20).every(x => x.midi === 72))
  })
  test('250ms 안의 공백은 이어서 평균한다', () => {
    const a = range(0, 19).map(i => at(i * 17, 60))
    const b = range(0, 19).map(i => at(19 * 17 + 60 + i * 17, 72))
    const out = smoothMidi([...a, ...b], 90)
    assert.ok(out[19].midi > 60 && out[20].midi < 72)
  })
  test('시각·주파수·신뢰도는 그대로 두고 midi만 바꾼다', () => {
    const s = [at(0, 60), at(17, 61), at(34, 62)]
    const out = smoothMidi(s, 90)
    assert.deepEqual(out.map(x => [x.timestamp, x.frequency, x.clarity]), s.map(x => [x.timestamp, x.frequency, x.clarity]))
    assert.equal(out.length, 3)
  })
})

describe('곡 키 맞춤 — 최고음 여유 순서', () => {
  const n = noteNameToMidi
  const USERS: [string, string][] = [['A2', 'A4'], ['C3', 'C5'], ['A3', 'E5'], ['F3', 'C5'], ['C4', 'E5'], ['E2', 'G4']]
  test('여유 묶음 경계 — 1~3반음 → 4반음 이상 → 0', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 9].map(headroomTier), [2, 0, 0, 0, 1, 1])
  })
  for (const [lo, hi] of USERS) {
    test(`${lo}~${hi}: 키를 맞춘 곡은 음역 안 · 가장 작은 키 변경 · 여유 = 내 최고음 − 곡 최고음`, () => {
      const L = n(lo), H = n(hi)
      const all = matchSongs(L, H, KOREAN_SONGS.length)
      for (const m of all) {
        const s = m.bestKeyShift
        assert.ok(L <= m.songLowMidi + s && m.songHighMidi + s <= H, m.title)
        assert.equal(m.headroom, H - (m.songHighMidi + s), m.title)
        for (let k = 0; k < Math.abs(s); k++) {
          for (const t of k === 0 ? [0] : [-k, k]) assert.ok(!(L <= m.songLowMidi + t && m.songHighMidi + t <= H), `${m.title} ${t}`)
        }
        if (s > 0) assert.ok(!(L <= m.songLowMidi - s && m.songHighMidi - s <= H), `${m.title}: 같은 폭이면 내리는 쪽`)
      }
      // ±6 안에서 안 맞는 곡은 빠진다
      const fits = (lowest: string, highest: string) => {
        for (let t = -6; t <= 6; t++) if (L <= n(lowest) + t && n(highest) + t <= H) return true
        return false
      }
      assert.equal(all.length, KOREAN_SONGS.filter((x) => fits(x.lowest, x.highest)).length)
    })
    test(`${lo}~${hi}: 순서 — 여유 묶음 → (4반음 이상은 여유 작은 곡부터) → 키 변경 작은 곡`, () => {
      const all = matchSongs(n(lo), n(hi), KOREAN_SONGS.length)
      const key = (m: (typeof all)[number]) => [headroomTier(m.headroom), headroomTier(m.headroom) === 1 ? m.headroom : 0, Math.abs(m.bestKeyShift)]
      for (let i = 1; i < all.length; i++) {
        const a = key(all[i - 1]), b = key(all[i])
        const cmp = a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
        assert.ok(cmp <= 0, `${all[i - 1].title} → ${all[i].title}`)
      }
    })
  }
  test('화면은 최대 12곡', () => {
    assert.equal(matchSongs(n('E2'), n('C6')).length, 12)
  })
  test('4반음 폭이면 들어오는 곡이 없다', () => {
    assert.deepEqual(matchSongs(n('C4'), n('E4')), [])
  })
})

describe('성부 분류 — 기준표', () => {
  const n = noteNameToMidi
  test('알토는 기준표에서 빠지고 예전 기록 이름만 남는다', () => {
    assert.ok(!VOCAL_RANGES.some((r) => r.id === 'alto'))
    assert.equal(LEGACY_CLASS_NAMES.alto, '알토')
  })
  test('가운데 음이 가장 가까운 성부', () => {
    assert.equal(classifyVocalRange(n('A2'), n('A4'), 'male')?.id, 'baritone')
    assert.equal(classifyVocalRange(n('C3'), n('C5'), 'male')?.id, 'tenor')
    assert.equal(classifyVocalRange(n('A3'), n('E5'), 'female')?.id, 'contralto')
  })
  test('여성 기준에 가성 최고음(A5)을 쓰면 한 단계 위 성부', () => {
    assert.equal(classifyVocalRange(n('A3'), n('A5'), 'female')?.id, 'mezzo')
    assert.equal(classifyVocalRange(n('C4'), n('C6'), 'female')?.id, 'soprano')
  })
  test('성부 색은 토큰(var(--…))만', () => {
    for (const r of VOCAL_RANGES) assert.match(r.color, /^var\(--[a-z0-9-]+\)$/, r.id)
  })
})
