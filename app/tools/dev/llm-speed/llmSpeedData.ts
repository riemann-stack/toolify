/* ──────────────────────────────────────────────────────
   dev/llm-speed/llmSpeedData.ts
   로컬 LLM 생성 속도(tok/s)·전기요금 추정 — 모델·양자화는 VRAM 계산기(dev/llm-vram/llmVramData)를 그대로 쓴다
   ──────────────────────────────────────────────────────
   [계산]
   · 토큰을 하나 만들 때마다(디코드, 배치 1) 가중치 전체(MoE는 활성 파라미터만)와 지금까지의 KV 캐시를 메모리에서 한 번씩 읽는다.
     이때는 계산보다 메모리 읽기가 병목이라  tok/s ≈ 메모리 대역폭 × 보정 계수 η ÷ 토큰당 읽는 바이트.
   · 토큰당 바이트 = 활성 파라미터 × bpw ÷ 8 (llmVramData.weightsBytes) + 지금 대화 길이의 KV 캐시(kvCacheBytes, F16 = 2바이트).
   · η(보정 계수) = 실측 tg128 × 벤치 모델 크기 ÷ 대역폭. 벤치 모델은 세 토론 모두 Llama 2 7B Q4_0
     — llama-bench 출력 'llama 7B Q4_0 | 3.56 GiB | 6.74 B'. tg128은 빈 컨텍스트에서 128토큰을 만드는 시험이라 KV 읽기는 넣지 않았다.
     실측이 빌드·드라이버에 따라 달라 η도 그만큼 흔들린다 → 화면에는 '추정', 사용자가 η를 바꿀 수 있다.
   · 프롬프트(입력) 처리(pp512)는 행렬 곱이 몰려 계산이 병목 — 이 식으로 추정하지 않는다(가이드에 실측 비율만 보인다).

   [실측 출처 — 2026-12-09 확인]
   · NVIDIA: llama.cpp Discussion #15013 'Performance of llama.cpp on Nvidia CUDA'
     — 'CUDA Scoreboard for Llama 2 7B, Q4_0 (no FA)' 표. https://github.com/ggml-org/llama.cpp/discussions/15013
     RTX 4060 Ti 행은 8GB 카드(표의 메모리 칸 '8 GB / GDDR6 / 128 bit') — 16GB 카드와 대역폭(288GB/s)이 같아 그대로 쓴다.
   · Apple: llama.cpp Discussion #4167 'Performance of llama.cpp on Apple Silicon M-series' 요약표의 Q4_0 TG(같은 칩은 GPU 코어가 가장 많은 행).
     https://github.com/ggml-org/llama.cpp/discussions/4167 — M1~M4 행은 2023-11 빌드(8e672ef)라 지금 빌드보다 느릴 수 있다(토론 본문).
     M5 Max·M5 Ultra·M6 행은 c1d0e7a, M5 Pro 20코어 행도 c1d0e7a.
   · AMD: llama.cpp Discussion #10879 'Performance of llama.cpp with Vulkan' — 'AMD Ryzen AI Max+ 300 Series' 행(no FA, fb4b273).
     https://github.com/ggml-org/llama.cpp/discussions/10879 — 표에 395라고 적혀 있지는 않다. Max+ 300 시리즈는 모두 256-bit LPDDR5X 최대 256GB/s.

   [대역폭·전력 출처 — 2026-12-09 확인]
   · NVIDIA: 위키백과 'GeForce 30 series'·'GeForce 40 series'·'GeForce 50 series' 사양표의 메모리 대역폭(GB/s)·TDP(W).
     (TechPowerUp GPU Database는 이 작업 환경에서 403으로 막혀 읽지 못했다 — 같은 값을 위키백과 표에서 확인)
   · Apple: Mac 비교 페이지 https://www.apple.com/mac/compare/ — M3 Ultra 819GB/s, M5 Ultra 1.2TB/s, M5 Max 최대 614GB/s(40코어 GPU),
     M5 Pro 307GB/s, M6 최대 170GB/s(24·32GB 구성, 16GB는 153GB/s — MacBook Pro 기술 사양).
     M4 Pro 273GB/s · M4 Max 최대 546GB/s: Apple 뉴스룸 2024-10-30 'Apple introduces M4 Pro and M4 Max'.
     M2 Ultra 800GB/s: Apple 뉴스룸 2023-06-05 'Apple introduces M2 Ultra'.
     Apple은 칩 전력을 공개하지 않는다 → powerW null(사용자가 넣는다). 기계 전체 상한은 기술 사양의 '최대 연속 전력'
     — Mac Studio 480W, Mac mini 155W(https://www.apple.com/mac-studio/specs/ · https://www.apple.com/mac-mini/specs/).
   · AMD: 위키백과 'List of AMD Ryzen processors' Strix Halo 표 — Ryzen AI MAX+ 395: LPDDR5X 256-bit 최대 256GB/s, TDP 45–120W.
     설정 범위의 위 끝(120W)을 기본값으로 둔다.
   ────────────────────────────────────────────────────── */

import { GIB, MODELS, MOE_MODELS, QUANTS, calcVram, fitGpu, kvCacheBytes, weightsBytes, type FitLevel, type ModelSpec } from '../llm-vram/llmVramData'
import { KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH } from '@/lib/krElectricityRates'

/* ── 벤치 모델 (세 토론 공통) ── */
export const BENCH_MODEL = { label: 'Llama 2 7B Q4_0', gib: 3.56, paramsB: 6.74 } as const
/** 벤치 모델 파일 크기(바이트) — 3.56 GiB */
export const BENCH_BYTES = BENCH_MODEL.gib * GIB

export type HwKind = 'nvidia' | 'apple' | 'amd'

export interface BenchRow {
  /** 토론 표의 이름 그대로 */
  row: string
  /** 프롬프트 처리 pp512 (tok/s) */
  pp512: number
  /** 생성 tg128 (tok/s) */
  tg128: number
  /** 표에 적힌 llama.cpp 빌드 */
  build: string
  src: 'cuda' | 'apple' | 'vulkan'
}

export interface HwPreset {
  id: string
  name: string
  kind: HwKind
  /** 메모리 대역폭 (GB/s, 10진) */
  bandwidthGBs: number
  /** 보드 전력(TDP) W — Apple은 공개하지 않아 null */
  powerW: number | null
  /** 전용 VRAM(카드 표기 GB = GiB). 통합 메모리는 구성마다 달라 null */
  vramGb: number | null
  bench: BenchRow
}

export const BENCH_SOURCES = {
  cuda: { label: 'llama.cpp #15013 (CUDA)', href: 'https://github.com/ggml-org/llama.cpp/discussions/15013' },
  apple: { label: 'llama.cpp #4167 (Apple Silicon)', href: 'https://github.com/ggml-org/llama.cpp/discussions/4167' },
  vulkan: { label: 'llama.cpp #10879 (Vulkan)', href: 'https://github.com/ggml-org/llama.cpp/discussions/10879' },
} as const

export const HW_PRESETS: HwPreset[] = [
  // NVIDIA — 대역폭·TDP: 위키백과 GeForce 30/40/50 series 표 · 실측: #15013 no FA
  { id: 'rtx5090', name: 'RTX 5090 (32GB)', kind: 'nvidia', bandwidthGBs: 1792, powerW: 575, vramGb: 32,
    bench: { row: 'RTX 5090', pp512: 14073.41, tg128: 290.02, build: '8cf6b42', src: 'cuda' } },
  { id: 'rtx4090', name: 'RTX 4090 (24GB)', kind: 'nvidia', bandwidthGBs: 1008, powerW: 450, vramGb: 24,
    bench: { row: 'RTX 4090', pp512: 11992.70, tg128: 186.21, build: '2241453', src: 'cuda' } },
  { id: 'rtx4080s', name: 'RTX 4080 SUPER (16GB)', kind: 'nvidia', bandwidthGBs: 736, powerW: 320, vramGb: 16,
    bench: { row: 'RTX 4080 SUPER', pp512: 8125.15, tg128: 148.33, build: '81086cd', src: 'cuda' } },
  { id: 'rtx4070tis', name: 'RTX 4070 Ti SUPER (16GB)', kind: 'nvidia', bandwidthGBs: 672, powerW: 285, vramGb: 16,
    bench: { row: 'RTX 4070 Ti SUPER', pp512: 6924.53, tg128: 132.26, build: '9c35706', src: 'cuda' } },
  { id: 'rtx4060ti16', name: 'RTX 4060 Ti (16GB)', kind: 'nvidia', bandwidthGBs: 288, powerW: 165, vramGb: 16,
    bench: { row: 'RTX 4060 Ti (8GB)', pp512: 3394.63, tg128: 63.86, build: '89d1029', src: 'cuda' } },
  { id: 'rtx3090', name: 'RTX 3090 (24GB)', kind: 'nvidia', bandwidthGBs: 936, powerW: 350, vramGb: 24,
    bench: { row: 'RTX 3090', pp512: 5174.69, tg128: 158.16, build: 'c76b420', src: 'cuda' } },
  { id: 'rtx3060', name: 'RTX 3060 (12GB)', kind: 'nvidia', bandwidthGBs: 360, powerW: 170, vramGb: 12,
    bench: { row: 'RTX 3060', pp512: 2137.50, tg128: 75.57, build: 'baa9255', src: 'cuda' } },
  // Apple — 대역폭: apple.com/mac/compare·뉴스룸 · 실측: #4167 Q4_0 (전력 미공개)
  { id: 'm5ultra', name: 'M5 Ultra (GPU 80코어)', kind: 'apple', bandwidthGBs: 1200, powerW: null, vramGb: null,
    bench: { row: 'M5 Ultra 80코어', pp512: 4944.66, tg128: 179.10, build: 'c1d0e7a', src: 'apple' } },
  { id: 'm5max', name: 'M5 Max (GPU 40코어)', kind: 'apple', bandwidthGBs: 614, powerW: null, vramGb: null,
    bench: { row: 'M5 Max 40코어', pp512: 3219.99, tg128: 119.92, build: 'c1d0e7a', src: 'apple' } },
  { id: 'm5pro', name: 'M5 Pro (GPU 20코어)', kind: 'apple', bandwidthGBs: 307, powerW: null, vramGb: null,
    bench: { row: 'M5 Pro 20코어', pp512: 1620.64, tg128: 66.33, build: 'c1d0e7a', src: 'apple' } },
  { id: 'm6', name: 'M6 (24·32GB)', kind: 'apple', bandwidthGBs: 170, powerW: null, vramGb: null,
    bench: { row: 'M6 12코어', pp512: 988.93, tg128: 35.74, build: 'c1d0e7a', src: 'apple' } },
  { id: 'm4max', name: 'M4 Max (GPU 40코어)', kind: 'apple', bandwidthGBs: 546, powerW: null, vramGb: null,
    bench: { row: 'M4 Max 40코어', pp512: 885.68, tg128: 83.06, build: '8e672ef', src: 'apple' } },
  { id: 'm4pro', name: 'M4 Pro (GPU 20코어)', kind: 'apple', bandwidthGBs: 273, powerW: null, vramGb: null,
    bench: { row: 'M4 Pro 20코어', pp512: 439.78, tg128: 50.74, build: '8e672ef', src: 'apple' } },
  { id: 'm3ultra', name: 'M3 Ultra (GPU 80코어)', kind: 'apple', bandwidthGBs: 819, powerW: null, vramGb: null,
    bench: { row: 'M3 Ultra 80코어', pp512: 1471.24, tg128: 92.14, build: '8e672ef', src: 'apple' } },
  { id: 'm2ultra', name: 'M2 Ultra (GPU 76코어)', kind: 'apple', bandwidthGBs: 800, powerW: null, vramGb: null,
    bench: { row: 'M2 Ultra 76코어', pp512: 1238.48, tg128: 94.27, build: '8e672ef', src: 'apple' } },
  // AMD — 대역폭·TDP: 위키백과 List of AMD Ryzen processors · 실측: #10879 Vulkan no FA
  { id: 'ryzenaimax395', name: 'Ryzen AI Max+ 395', kind: 'amd', bandwidthGBs: 256, powerW: 120, vramGb: null,
    bench: { row: 'AMD Ryzen AI Max+ 300 Series', pp512: 1487.08, tg128: 51.81, build: 'fb4b273', src: 'vulkan' } },
]

export const KIND_LABEL: Record<HwKind, string> = { nvidia: 'NVIDIA', apple: 'Apple', amd: 'AMD' }

/** 기본 하드웨어 — VRAM 계산기의 기본 GPU(RTX 3060 12GB)와 같게 */
export const DEFAULT_HW_ID = 'rtx3060'
export const CUSTOM_HW_ID = 'custom'

export function findHw(id: string): HwPreset | undefined {
  return HW_PRESETS.find((h) => h.id === id)
}

/** 보정 계수 η = 실측 tg128 × 벤치 모델 크기 ÷ 공표 대역폭 */
export function etaOf(hw: Pick<HwPreset, 'bandwidthGBs' | 'bench'>): number {
  return (hw.bench.tg128 * BENCH_BYTES) / (hw.bandwidthGBs * 1e9)
}

function median(xs: number[]): number {
  const a = [...xs].sort((x, y) => x - y)
  const m = Math.floor(a.length / 2)
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

/** '직접 입력' 하드웨어의 기본 η — 프리셋 16종 η의 가운데값 */
export const DEFAULT_ETA = median(HW_PRESETS.map(etaOf))
/** η 입력 허용 범위(%) */
export const ETA_MIN_PCT = 10
export const ETA_MAX_PCT = 100

/* ── 모델 ── */
/** 속도 계산기의 모델 목록 — 밀집 모델(VRAM 계산기와 같음) + MoE */
export const SPEED_MODELS: ModelSpec[] = [...MODELS, ...MOE_MODELS]
export const DEFAULT_MODEL_ID = 'llama31-8b'
export const DEFAULT_QUANT_ID = 'Q4_K_M'
export const CUSTOM_MODEL_ID = 'custom'

export function findModel(id: string): ModelSpec | undefined {
  return SPEED_MODELS.find((m) => m.id === id)
}

export function bpwOf(quantId: string): number {
  const q = QUANTS.find((x) => x.id === quantId)
  if (!q) throw new Error(`llm-speed: 양자화 없음 ${quantId}`)
  return q.bpw
}

/** 대화 길이(생성할 때 KV 캐시에 쌓여 있는 토큰 수) 선택지 */
export const CTX_CHOICES = [1024, 4096, 16384, 32768] as const
export const DEFAULT_CTX = 4096
/** KV 캐시 원소 크기 — llama.cpp 기본 F16 */
export const KV_ELEM_BYTES = 2

export interface TokenBytes {
  weights: number
  kv: number
  total: number
}

/** 토큰 하나를 만들 때 읽는 바이트 — 활성 가중치 + 지금 대화 길이의 KV 캐시. 모델 구조를 모르면(직접 입력, layers 0) KV는 0 */
export function bytesPerToken(m: Pick<ModelSpec, 'paramsB' | 'activeParamsB' | 'layers' | 'kvHeads' | 'headDim' | 'swa'>, bpw: number, ctx: number): TokenBytes {
  const weights = weightsBytes(m.activeParamsB ?? m.paramsB, bpw)
  const kv = m.layers > 0 ? kvCacheBytes(m, ctx, KV_ELEM_BYTES) : 0
  return { weights, kv, total: weights + kv }
}

/** 직접 입력 모델 — 구조를 모르므로 layers 0(KV 캐시 0으로 계산) */
export function customModel(paramsB: number, activeParamsB: number | null): ModelSpec {
  return {
    id: CUSTOM_MODEL_ID, name: '직접 입력', paramsB,
    ...(activeParamsB !== null && activeParamsB > 0 && activeParamsB < paramsB ? { activeParamsB } : {}),
    layers: 0, kvHeads: 0, headDim: 0, nativeCtx: 131072, maxCtx: 131072,
  }
}

/** 예상 생성 속도 (tok/s) */
export function decodeTokPerSec(bandwidthGBs: number, eta: number, bytes: number): number {
  if (!(bandwidthGBs > 0) || !(eta > 0) || !(bytes > 0)) return 0
  return (bandwidthGBs * 1e9 * eta) / bytes
}

/* ── 전기요금 ── */
/** 기본 단가 — 한전 주택용(저압) 2단계 전력량요금. 이미 1단계(월 200kWh, 하계 300kWh)를 넘겨 쓰는 집에서
    컴퓨터가 더 쓰는 전기는 2단계 단가로 붙는다. 기본요금·기후환경·연료비조정요금·부가세·기금은 넣지 않았다 */
export const DEFAULT_KRW_PER_KWH = KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH.tier2
export const KRW_PER_KWH_MAX = 1000
/** 한 달 = 30일 */
export const DAYS_PER_MONTH = 30

export type UsageMode = 'hours' | 'tokens'
export const DEFAULT_HOURS = 2
export const DEFAULT_TOKENS = 100_000
export const HOURS_MAX = 24
export const TOKENS_MAX = 100_000_000
export const POWER_MAX_W = 3000
export const BANDWIDTH_MAX_GBS = 20000

export interface UsageResult {
  /** 1,000토큰 만드는 데 걸리는 초 */
  secPer1k: number
  /** 하루 생성 시간(초) — 시간 기준이면 입력 그대로, 토큰 기준이면 토큰 ÷ 속도 */
  genSecPerDay: number
  tokensPerDay: number
  /** 전력을 모르면 null */
  kwhPerDay: number | null
  krwPerDay: number | null
  kwhPerMonth: number | null
  krwPerMonth: number | null
  /** 100만 토큰 만드는 데 드는 전기요금(원) */
  krwPer1M: number | null
  /** 토큰 기준인데 하루 24시간이 넘게 걸림 */
  over24h: boolean
}

/** 전력(W)으로 초만큼 돌릴 때의 kWh */
export function kwhFor(powerW: number, seconds: number): number {
  return (powerW * seconds) / 3.6e6
}

export function calcUsage(tps: number, mode: UsageMode, amount: number, powerW: number | null, krwPerKwh: number): UsageResult | null {
  if (!(tps > 0) || !(amount > 0)) return null
  const genSecPerDay = mode === 'hours' ? amount * 3600 : amount / tps
  const tokensPerDay = mode === 'hours' ? tps * genSecPerDay : amount
  const hasPower = powerW !== null && powerW > 0
  const kwhPerDay = hasPower ? kwhFor(powerW, genSecPerDay) : null
  const krwPerDay = kwhPerDay === null ? null : kwhPerDay * krwPerKwh
  return {
    secPer1k: 1000 / tps,
    genSecPerDay,
    tokensPerDay,
    kwhPerDay,
    krwPerDay,
    kwhPerMonth: kwhPerDay === null ? null : kwhPerDay * DAYS_PER_MONTH,
    krwPerMonth: krwPerDay === null ? null : krwPerDay * DAYS_PER_MONTH,
    krwPer1M: hasPower ? kwhFor(powerW, 1e6 / tps) * krwPerKwh : null,
    over24h: genSecPerDay > 24 * 3600,
  }
}

/* ── 메모리 확인 — 전용 VRAM이 있는 카드만(통합 메모리는 구성마다 달라 판정하지 않는다) ── */
export interface MemCheck {
  needGB: number
  fit: FitLevel | null
}
export function memCheck(hw: Pick<HwPreset, 'vramGb'> | null, m: ModelSpec, bpw: number, ctx: number): MemCheck {
  const r = calcVram(m, bpw, Math.min(ctx, m.maxCtx), KV_ELEM_BYTES)
  return { needGB: r.totalGB, fit: hw && hw.vramGb ? fitGpu(r.totalBytes, hw.vramGb) : null }
}

/* ── 한 번에: 프리셋 하드웨어 × 모델 × 양자화 ── */
export interface SpeedEstimate {
  eta: number
  bytes: TokenBytes
  tps: number
}
export function estimate(hw: Pick<HwPreset, 'bandwidthGBs' | 'bench'>, m: ModelSpec, bpw: number, ctx: number, eta = etaOf(hw)): SpeedEstimate {
  const bytes = bytesPerToken(m, bpw, Math.min(ctx, m.maxCtx))
  return { eta, bytes, tps: decodeTokPerSec(hw.bandwidthGBs, eta, bytes.total) }
}

/* ── 표시 ── */
const nf = (d: number) => new Intl.NumberFormat('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d })
/** tok/s — 100 이상은 정수, 10 이상은 소수 1자리, 그 아래는 소수 2자리 */
export function fmtTps(t: number): string {
  if (t >= 100) return nf(0).format(Math.round(t))
  if (t >= 10) return nf(1).format(t)
  return nf(2).format(t)
}
/** 걸리는 시간 — 60초 미만은 소수 1자리 초, 1시간 미만은 분·초, 그 위는 시간·분 */
export function fmtDuration(sec: number): string {
  if (sec < 60) return `${nf(1).format(sec)}초`
  const s = Math.round(sec)
  if (s < 3600) {
    const m = Math.floor(s / 60), r = s % 60
    return r ? `${m}분 ${r}초` : `${m}분`
  }
  const totalMin = Math.round(sec / 60)
  const h = Math.floor(totalMin / 60), m = totalMin % 60
  return m ? `${nf(0).format(h)}시간 ${m}분` : `${nf(0).format(h)}시간`
}
/** 원 — 10원 미만은 소수 1자리, 그 위는 반올림 정수 */
export function fmtWon(krw: number): string {
  return krw < 10 ? nf(1).format(krw) : nf(0).format(Math.round(krw))
}
/** kWh — 1 미만은 소수 3자리, 그 위는 소수 2자리 */
export function fmtKwh(kwh: number): string {
  return kwh < 1 ? nf(3).format(kwh) : nf(2).format(kwh)
}
export function fmtInt(n: number): string {
  return nf(0).format(Math.round(n))
}
/** η 퍼센트(소수 1자리) */
export function fmtEtaPct(eta: number): string {
  return nf(1).format(eta * 100)
}
export function fmtCtx(c: number): string {
  return c >= 1024 ? `${Math.round(c / 1024)}K` : String(c)
}
