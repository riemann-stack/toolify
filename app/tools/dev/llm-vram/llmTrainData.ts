/* ──────────────────────────────────────────────────────
   llm-vram/llmTrainData.ts — 'LoRA·QLoRA 학습' 탭: 미세조정(파인튜닝) GPU 메모리 추정
   ──────────────────────────────────────────────────────
   확인 2026-12-09. 바이트·계수는 아래 문서에 적힌 값 그대로 — 나머지는 이 파일이 밝힌 가정.
   ▸ Hugging Face Transformers 문서 'GPU memory usage'
       https://huggingface.co/docs/transformers/model_memory_anatomy
       - 혼합 정밀도 가중치 6바이트/파라미터(fp16 사본 2 + fp32 주 사본 4)
       - Adam 옵티마이저 상태 8바이트(fp32 모멘텀 4 + 분산 4) — bitsandbytes 양자화 Adam이면 2바이트
       - 그래디언트 4바이트(fp32)
       - 활성값은 배치 × 길이 × 깊이 × 폭에 따라 달라진다. 어텐션 점수 행렬(길이의 제곱)은
         'different attention backends exist to avoid materializing the full matrix in memory'
       - 예: 4B 모델을 혼합 정밀도·배치 16으로 학습하면 약 85GB
   ▸ QLoRA 논문 — Dettmers 외 2023, https://arxiv.org/abs/2305.14314
       - NF4 4비트, 블록 64에 32비트 상수 = 32/64 = 0.5비트/파라미터.
         이중 양자화(상수를 8비트·블록 256으로 다시 양자화) 뒤 8/64 + 32/(64·256) = 0.127비트(0.373비트 절감, 65B에서 약 3GB)
       - 16비트 전체 미세조정: LLaMA 65B > 780GB, QLoRA < 48GB
       - LLaMA 7B·배치 1: LoRA 입력 그래디언트 567MB, LoRA 파라미터(원본의 0.2%) 26MB,
         그래디언트 체크포인팅이면 입력 그래디언트가 시퀀스당 평균 18MB, 4비트 기본 모델 5,048MB(실측)
       - 페이징 옵티마이저: 긴 시퀀스에서 생기는 메모리 급증을 NVIDIA 통합 메모리로 CPU에 넘겨 OOM을 막는 장치
         (부록 G: 33B는 24GB에 다 들어가지 않아 페이징이 필요 — 배치 1·길이 512·체크포인팅 기준)
       - 모든 선형층에 LoRA를 달아야 전체 미세조정 성능에 맞먹는다(4장)
   ▸ Korthikanti 외 2022 'Reducing Activation Recomputation in Large Transformer Models'
       https://arxiv.org/abs/2205.05198
       - 식 (1): 층 하나의 활성값 = sbh(34 + 5as/h) 바이트(16비트 저장, s 길이·b 배치·h 폭·a 헤드)
       - 출력층(임베딩 드롭아웃 제외): 4sbh(1 + v/h) = 4sbh + 4sbv (로짓은 fp32)
       - 층 단위 전체 재계산(체크포인팅)이면 층 활성값 합계가 2sbhL
       - 전체 재계산의 시간 부담 30~40%(논문 관측)
   이 도구의 가정(추정이라 화면에 밝힌다):
   ▸ 5as/h(어텐션 점수 행렬) 항은 뺀다 — FlashAttention·SDPA처럼 행렬을 메모리에 두지 않는 어텐션 백엔드를 가정.
   ▸ 체크포인팅을 켜면 2sbh × 층 수에, 뒤로 가며 다시 계산하는 층 하나 몫(34sbh)을 더한다.
   ▸ 34는 논문의 GPT 구조(드롭아웃·4h MLP) 계수 — Llama 계열 SwiGLU·드롭아웃 없는 구조와는 차이가 난다.
   ▸ QLoRA는 트랜스포머 층의 선형 가중치(q·k·v·o·gate·up·down)만 4비트로 두고, 임베딩·출력층·노름·그 밖
     (Gemma 3의 비전 인코더 포함)은 16비트로 둔다 — 그 밖 = 전체 파라미터 − 층 수 × 층의 선형 파라미터(config.json 값으로 계산).
     논문의 7B 실측(5,048MB)이 4비트 산술값보다 큰 까닭도 이런 16비트 몫과 런타임 몫이다.
   ▸ LoRA 학습 파라미터도 전체 미세조정과 같은 혼합 정밀도 셈(가중치 6 + 그래디언트 4 + 옵티마이저 8 또는 2)으로 넉넉히 잡는다.
   ▸ 그 밖 런타임 몫(CUDA 컨텍스트·임시 텐서)은 추론 탭과 같은 OVERHEAD_GB.
   ▸ 페이징 옵티마이저는 순간 급증을 막는 장치라 평소 사용량(이 계산)은 줄이지 않는다.
   ────────────────────────────────────────────────────── */
import { MODELS, MODEL_ARCH, OVERHEAD_GB, GPUS, fitGpu, type ModelSpec, type ModelArch, type FitLevel, type GpuOption } from './llmVramData'

export type TrainMethod = 'full' | 'lora' | 'qlora'
export type LoraTarget = 'all' | 'attn'
export type OptimId = 'adamw' | 'adamw8bit'

/** 혼합 정밀도 가중치: fp16 사본 2 + fp32 주 사본 4 (HF 문서) */
export const MIXED_WEIGHT_BYTES = 6
/** fp32 그래디언트 (HF 문서) */
export const GRAD_BYTES = 4
/** Adam 상태 — fp32 모멘텀·분산 8, bitsandbytes 양자화 Adam 2 (HF 문서) */
export const OPTIM_BYTES: Record<OptimId, number> = { adamw: 8, adamw8bit: 2 }
/** 얼려 둔 16비트(bf16) 가중치 */
export const FROZEN_16BIT_BYTES = 2
/** QLoRA NF4 4비트 */
export const NF4_BITS = 4
/** 이중 양자화 뒤 양자화 상수 — 8/64 + 32/(64·256) (QLoRA 논문) */
export const DQ_CONST_BITS = 8 / 64 + 32 / (64 * 256)
/** 이중 양자화 없이 32비트 상수·블록 64 — 32/64 (QLoRA 논문, 비교용) */
export const PLAIN_CONST_BITS = 32 / 64
/** Korthikanti 식 (1)의 sbh 계수 — 어텐션 점수 항(5as/h)은 뺀다 */
export const ACT_COEF = 34
/** 층 단위 체크포인팅: 층마다 입력 2sbh만 남긴다 */
export const CKPT_COEF = 2
/** 출력층 4sbh(1 + v/h) */
export const OUT_COEF = 4

export const SEQ_CHOICES = [512, 1024, 2048, 4096, 8192]
export const BATCH_CHOICES = [1, 2, 4, 8]
export const RANK_CHOICES = [8, 16, 32, 64]

export const METHOD_LABEL: Record<TrainMethod, string> = { full: '전체 학습', lora: 'LoRA', qlora: 'QLoRA' }
export const TARGET_LABEL: Record<LoraTarget, string> = { all: '모든 선형층', attn: '어텐션만' }
export const OPTIM_LABEL: Record<OptimId, string> = { adamw: 'AdamW 32비트', adamw8bit: '8비트 Adam' }

export interface TrainOptions {
  method: TrainMethod
  seq: number
  batch: number
  ckpt: boolean
  rank: number
  target: LoraTarget
  optim: OptimId
}

export const TRAIN_DEFAULT: TrainOptions = { method: 'qlora', seq: 2048, batch: 1, ckpt: true, rank: 16, target: 'all', optim: 'adamw' }
export const DEFAULT_TRAIN_MODEL_ID = 'llama31-8b'
/** 학습 탭 GPU — 통합 메모리(Mac)는 뺀다(이 셈은 CUDA 학습 기준) */
export const TRAIN_GPUS: GpuOption[] = GPUS.filter((g) => g.gb > 0)
export const DEFAULT_TRAIN_GPU_ID = '3060'

export interface TrainModel { spec: ModelSpec; arch: ModelArch }

/** 구조(config.json)가 확인된 밀집 모델만 */
export const TRAIN_MODELS: TrainModel[] = MODELS.filter((m) => MODEL_ARCH[m.id]).map((spec) => ({ spec, arch: MODEL_ARCH[spec.id] }))

export function findTrainModel(id: string): TrainModel {
  return TRAIN_MODELS.find((t) => t.spec.id === id) ?? TRAIN_MODELS.find((t) => t.spec.id === DEFAULT_TRAIN_MODEL_ID)!
}

/** 층 하나의 선형 가중치 수 — q·o: 폭 × (헤드 × head_dim), k·v: 폭 × (KV 헤드 × head_dim), gate·up·down: 폭 × 중간 폭 */
export function layerLinearParams({ spec, arch }: TrainModel): number {
  const q = arch.heads * spec.headDim
  const kv = spec.kvHeads * spec.headDim
  return arch.hidden * (2 * q + 2 * kv) + 3 * arch.hidden * arch.inter
}

/** 층 하나의 LoRA 파라미터 = r × Σ(입력 폭 + 출력 폭) */
export function loraParamsPerLayer({ spec, arch }: TrainModel, rank: number, target: LoraTarget): number {
  const h = arch.hidden
  const q = arch.heads * spec.headDim
  const kv = spec.kvHeads * spec.headDim
  const attn = 2 * (h + q) + 2 * (h + kv)   // q_proj·o_proj, k_proj·v_proj
  const mlp = 3 * (h + arch.inter)           // gate·up·down
  return rank * (target === 'all' ? attn + mlp : attn)
}

/** 활성값(바이트) — Korthikanti 식, 어텐션 점수 항 제외 */
export function activationBytes({ spec, arch }: TrainModel, seq: number, batch: number, ckpt: boolean): number {
  const sbh = seq * batch * arch.hidden
  const perLayer = ACT_COEF * sbh
  const layers = ckpt ? spec.layers * CKPT_COEF * sbh + perLayer : spec.layers * perLayer
  const output = OUT_COEF * sbh + OUT_COEF * seq * batch * arch.vocab
  return layers + output
}

export interface TrainBreakdown {
  weights: number
  grads: number
  optim: number
  acts: number
  overhead: number
}

export interface TrainResult {
  method: TrainMethod
  /** 학습하는 파라미터 수 */
  trainable: number
  /** 전체 파라미터 수 */
  total: number
  /** 4비트로 두는 층 선형 가중치 수(QLoRA) · 16비트로 남는 나머지 */
  quantParams: number
  otherParams: number
  /** 바이트 */
  parts: TrainBreakdown
  totalBytes: number
  totalGB: number
}

export const BREAKDOWN_KEYS: (keyof TrainBreakdown)[] = ['weights', 'grads', 'optim', 'acts', 'overhead']

export function trainMemory(tm: TrainModel, o: TrainOptions): TrainResult {
  const total = tm.spec.paramsB * 1e9
  const quantParams = tm.spec.layers * layerLinearParams(tm)
  const otherParams = Math.max(0, total - quantParams)
  const lora = tm.spec.layers * loraParamsPerLayer(tm, o.rank, o.target)
  const trainable = o.method === 'full' ? total : lora

  let weights: number
  if (o.method === 'full') weights = total * MIXED_WEIGHT_BYTES
  else if (o.method === 'lora') weights = total * FROZEN_16BIT_BYTES + lora * MIXED_WEIGHT_BYTES
  else weights = (quantParams * (NF4_BITS + DQ_CONST_BITS)) / 8 + otherParams * FROZEN_16BIT_BYTES + lora * MIXED_WEIGHT_BYTES

  const parts: TrainBreakdown = {
    weights,
    grads: trainable * GRAD_BYTES,
    optim: trainable * OPTIM_BYTES[o.optim],
    acts: activationBytes(tm, o.seq, o.batch, o.ckpt),
    overhead: OVERHEAD_GB * 1e9,
  }
  const totalBytes = BREAKDOWN_KEYS.reduce((a, k) => a + parts[k], 0)
  return { method: o.method, trainable, total, quantParams, otherParams, parts, totalBytes, totalGB: totalBytes / 1e9 }
}

export function fitTrainGpu(r: TrainResult, gpu: GpuOption): FitLevel {
  return fitGpu(r.totalBytes, gpu.gb)
}

/** 이 GPU에 들어가는 가장 긴 시퀀스(체크포인팅·배치 그대로) — 없으면 null */
export function maxSeqFor(tm: TrainModel, o: TrainOptions, gpu: GpuOption): number | null {
  let best: number | null = null
  for (const seq of SEQ_CHOICES) {
    if (fitTrainGpu(trainMemory(tm, { ...o, seq }), gpu) !== 'no') best = seq
  }
  return best
}

// ─── 표기 ────────────────────────────────────────────────
export const fmtGB = (bytes: number, d = 1) => (bytes / 1e9).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d })
export function fmtParams(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}B`
  return `${(n / 1e6).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}M`
}
export const fmtSeq = (n: number) => (n >= 1024 ? `${n / 1024}K` : String(n))
