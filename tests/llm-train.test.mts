/* 로컬 LLM VRAM 계산기 'LoRA·QLoRA 학습' 탭 — app/tools/dev/llm-vram/llmTrainData.ts 검산 (node:test)
   실행: npx tsx --test tests/llm-train.test.mts
   · 바이트(2026-12-09 확인): Hugging Face Transformers 'GPU memory usage' — 혼합 정밀도 가중치 6, 그래디언트 4(fp32),
     Adam 8(bitsandbytes 양자화 Adam 2) / QLoRA 논문(arXiv 2305.14314) — NF4 4비트, 이중 양자화 상수 8/64 + 32/(64·256) = 0.127비트
     (32/64 = 0.5비트에서 0.373비트 절감)
   · 활성값: Korthikanti 외 2022(arXiv 2205.05198) 식 (1) sbh(34 + 5as/h) — 5as/h는 뺀다(어텐션 행렬을 두지 않는 구현 가정),
     층 단위 재계산이면 2sbhL, 출력층 4sbh(1 + v/h)
   · Llama 3.1 8B 구조는 config.json(hidden 4096 · intermediate 14336 · heads 32 · KV 8 · head_dim 128 · vocab 128256 · 32층) */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  MIXED_WEIGHT_BYTES, GRAD_BYTES, OPTIM_BYTES, FROZEN_16BIT_BYTES, NF4_BITS, DQ_CONST_BITS, PLAIN_CONST_BITS,
  ACT_COEF, CKPT_COEF, OUT_COEF, SEQ_CHOICES, BATCH_CHOICES, RANK_CHOICES, BREAKDOWN_KEYS,
  TRAIN_DEFAULT, TRAIN_MODELS, TRAIN_GPUS, DEFAULT_TRAIN_MODEL_ID, DEFAULT_TRAIN_GPU_ID,
  findTrainModel, layerLinearParams, loraParamsPerLayer, activationBytes, trainMemory, fitTrainGpu, maxSeqFor,
  fmtGB, fmtParams, fmtSeq,
  type TrainMethod, type TrainOptions,
} from '../app/tools/dev/llm-vram/llmTrainData'
import { MODELS, MODEL_ARCH, OVERHEAD_GB, GPUS } from '../app/tools/dev/llm-vram/llmVramData'

const METHODS: TrainMethod[] = ['full', 'lora', 'qlora']
const L8 = findTrainModel('llama31-8b')
const gpu = (id: string) => { const g = TRAIN_GPUS.find((x) => x.id === id); assert.ok(g, id); return g! }
const opts = (patch: Partial<TrainOptions> = {}): TrainOptions => ({ ...TRAIN_DEFAULT, ...patch })

describe('문서·논문 값', () => {
  test('HF 문서의 바이트 셈', () => {
    assert.equal(MIXED_WEIGHT_BYTES, 6)   // fp16 2 + fp32 4
    assert.equal(GRAD_BYTES, 4)
    assert.equal(OPTIM_BYTES.adamw, 8)
    assert.equal(OPTIM_BYTES.adamw8bit, 2)
    assert.equal(FROZEN_16BIT_BYTES, 2)
  })
  test('QLoRA 논문 — NF4·이중 양자화', () => {
    assert.equal(NF4_BITS, 4)
    assert.equal(PLAIN_CONST_BITS, 0.5)
    assert.equal(DQ_CONST_BITS, 0.126953125)
    assert.equal(DQ_CONST_BITS.toFixed(3), '0.127')
    assert.equal((PLAIN_CONST_BITS - DQ_CONST_BITS).toFixed(3), '0.373')
  })
  test('Korthikanti 식의 계수', () => {
    assert.equal(ACT_COEF, 34)
    assert.equal(CKPT_COEF, 2)
    assert.equal(OUT_COEF, 4)
  })
})

describe('모델 구조', () => {
  test('구조가 확인된 13개 밀집 모델 — MoE·직접 입력은 빠진다', () => {
    assert.equal(TRAIN_MODELS.length, 13)
    assert.deepEqual(TRAIN_MODELS.map((t) => t.spec.id), MODELS.filter((m) => MODEL_ARCH[m.id]).map((m) => m.id))
    for (const t of TRAIN_MODELS) {
      assert.ok(!t.spec.activeParamsB, t.spec.id)
      assert.ok(t.arch.hidden > 0 && t.arch.inter > t.arch.hidden && t.arch.heads > 0 && t.arch.vocab > 30000, t.spec.id)
    }
  })
  test('Llama 3.1 8B — 층 선형 가중치·LoRA 파라미터(정수 셈)', () => {
    // q·o 4096×4096, k·v 4096×1024, gate·up·down 4096×14336
    assert.equal(layerLinearParams(L8), 218_103_808)
    assert.equal(32 * layerLinearParams(L8), 6_979_321_856)
    // r 16: q·o 2×(4096+4096) + k·v 2×(4096+1024) + MLP 3×(4096+14336) = 81,920 × 16
    assert.equal(loraParamsPerLayer(L8, 16, 'all'), 1_310_720)
    assert.equal(32 * loraParamsPerLayer(L8, 16, 'all'), 41_943_040)
    assert.equal(32 * loraParamsPerLayer(L8, 16, 'attn'), 13_631_488)
  })
  test('그 밖(16비트로 남는 몫) = 전체 − 층 선형 — Llama 3.1 8B는 임베딩 + 출력층과 0.1% 안', () => {
    const r = trainMemory(L8, TRAIN_DEFAULT)
    const embedHead = 2 * L8.arch.vocab * L8.arch.hidden   // 1,050,673,152 (묶지 않은 임베딩·출력층)
    assert.ok(Math.abs(r.otherParams - embedHead) / embedHead < 0.001, String(r.otherParams))
  })
  test('모든 모델: 층 선형 가중치가 전체보다 작고, 그 밖은 임베딩 한 벌 이상', () => {
    for (const t of TRAIN_MODELS) {
      const r = trainMemory(t, TRAIN_DEFAULT)
      assert.ok(r.quantParams < r.total, t.spec.id)
      assert.ok(r.otherParams >= 0.95 * t.arch.vocab * t.arch.hidden, `${t.spec.id} ${r.otherParams}`)
      assert.ok(r.otherParams < 0.2 * r.total, t.spec.id)
    }
  })
  test('LoRA는 랭크에 비례하고, 어텐션만이면 줄어든다', () => {
    for (const t of TRAIN_MODELS) {
      assert.equal(loraParamsPerLayer(t, 32, 'all'), 2 * loraParamsPerLayer(t, 16, 'all'))
      assert.ok(loraParamsPerLayer(t, 16, 'attn') < loraParamsPerLayer(t, 16, 'all'))
    }
  })
})

describe('활성값', () => {
  const sbh = 2048 * 4096
  test('Llama 3.1 8B · 2K · 배치 1 — 식 그대로', () => {
    const logits = 4 * 2048 * 128256
    assert.equal(activationBytes(L8, 2048, 1, true), 32 * 2 * sbh + 34 * sbh + 4 * sbh + logits)    // 1,906,311,168
    assert.equal(activationBytes(L8, 2048, 1, false), 32 * 34 * sbh + 4 * sbh + logits)             // 10,211,033,088
    assert.equal(activationBytes(L8, 2048, 1, true), 1_906_311_168)
  })
  test('배치·길이에 정비례, 체크포인팅이 언제나 줄인다', () => {
    for (const t of TRAIN_MODELS) {
      for (const ckpt of [true, false]) {
        assert.equal(activationBytes(t, 1024, 4, ckpt), 4 * activationBytes(t, 1024, 1, ckpt))
        assert.equal(activationBytes(t, 4096, 1, ckpt), 2 * activationBytes(t, 2048, 1, ckpt))
      }
      assert.ok(activationBytes(t, 2048, 1, true) < activationBytes(t, 2048, 1, false), t.spec.id)
    }
  })
})

describe('학습 메모리', () => {
  test('방법별 셈 — 전체 = 파라미터 × 18바이트 + 활성값 + 그 밖', () => {
    const f = trainMemory(L8, opts({ method: 'full' }))
    assert.equal(f.trainable, f.total)
    assert.equal(f.parts.weights, f.total * 6)
    assert.equal(f.parts.grads, f.total * 4)
    assert.equal(f.parts.optim, f.total * 8)
    assert.equal(f.parts.overhead, OVERHEAD_GB * 1e9)
    const lora = 32 * loraParamsPerLayer(L8, 16, 'all')
    const l = trainMemory(L8, opts({ method: 'lora' }))
    assert.equal(l.trainable, lora)
    assert.equal(l.parts.weights, l.total * 2 + lora * 6)
    const q = trainMemory(L8, opts({ method: 'qlora' }))
    assert.ok(Math.abs(q.parts.weights - (q.quantParams * 4.126953125 / 8 + q.otherParams * 2 + lora * 6)) < 1)
    for (const r of [f, l, q]) assert.equal(r.totalBytes, BREAKDOWN_KEYS.reduce((a, k) => a + r.parts[k], 0))
  })
  test('모든 모델: 전체 학습 > LoRA > QLoRA, 활성값·그 밖은 방법과 무관', () => {
    for (const t of TRAIN_MODELS) {
      const [f, l, q] = METHODS.map((m) => trainMemory(t, opts({ method: m })))
      assert.ok(f.totalBytes > l.totalBytes && l.totalBytes > q.totalBytes, t.spec.id)
      assert.equal(f.parts.acts, q.parts.acts)
      assert.equal(l.parts.overhead, q.parts.overhead)
    }
  })
  test('8비트 Adam은 옵티마이저 몫을 1/4로', () => {
    for (const m of METHODS) {
      const a = trainMemory(L8, opts({ method: m, optim: 'adamw' }))
      const b = trainMemory(L8, opts({ method: m, optim: 'adamw8bit' }))
      assert.equal(b.parts.optim * 4, a.parts.optim)
      assert.equal(b.parts.weights, a.parts.weights)
    }
  })
  test('전체 학습에는 LoRA 설정이 영향을 주지 않는다', () => {
    const a = trainMemory(L8, opts({ method: 'full', rank: 8, target: 'attn' }))
    const b = trainMemory(L8, opts({ method: 'full', rank: 64, target: 'all' }))
    assert.equal(a.totalBytes, b.totalBytes)
  })
  test('기본 설정(QLoRA · 2K · 배치 1 · 체크포인팅 · r 16 모든 선형층 · AdamW) 값', () => {
    assert.deepEqual(TRAIN_DEFAULT, { method: 'qlora', seq: 2048, batch: 1, ckpt: true, rank: 16, target: 'all', optim: 'adamw' })
    const g = (id: string, m: TrainMethod) => fmtGB(trainMemory(findTrainModel(id), opts({ method: m })).totalBytes)
    assert.equal(g('llama31-8b', 'qlora'), '10.4')
    assert.equal(g('llama31-8b', 'lora'), '20.7')
    assert.equal(g('llama31-8b', 'full'), '148.4')
    assert.equal(g('llama33-70b', 'qlora'), '49.7')
    assert.equal(g('qwen3-32b', 'qlora'), '26.7')
  })
  test('논문과 같은 방향 — 16비트 전체 학습 70B는 780GB를 넘고, QLoRA는 그 1/10보다 작다', () => {
    const t = findTrainModel('llama33-70b')
    const full = trainMemory(t, opts({ method: 'full' })).totalBytes
    const q = trainMemory(t, opts({ method: 'qlora', seq: 512 })).totalBytes
    assert.ok(full > 780e9)
    assert.ok(q < full / 10)
  })
})

describe('GPU 판정', () => {
  test('학습 GPU 목록은 Mac(통합 메모리)을 뺀 NVIDIA 카드, 기본값은 목록 안', () => {
    assert.deepEqual(TRAIN_GPUS.map((g) => g.id), GPUS.filter((g) => g.id !== 'mac').map((g) => g.id))
    assert.ok(TRAIN_GPUS.some((g) => g.id === DEFAULT_TRAIN_GPU_ID))
    assert.equal(findTrainModel(DEFAULT_TRAIN_MODEL_ID).spec.id, 'llama31-8b')
    assert.equal(findTrainModel('없는 모델').spec.id, DEFAULT_TRAIN_MODEL_ID)
    assert.equal(findTrainModel('qwen3-30b-a3b').spec.id, DEFAULT_TRAIN_MODEL_ID)   // MoE는 학습 목록에 없다
  })
  test('Llama 3.1 8B QLoRA — 카드별 가장 긴 길이', () => {
    assert.equal(maxSeqFor(L8, TRAIN_DEFAULT, gpu('4060')), null)
    assert.equal(maxSeqFor(L8, TRAIN_DEFAULT, gpu('3080')), 2048)
    assert.equal(maxSeqFor(L8, TRAIN_DEFAULT, gpu('3060')), 4096)
    for (const id of ['4080', '3090', '5090']) assert.equal(maxSeqFor(L8, TRAIN_DEFAULT, gpu(id)), 8192)
    assert.equal(fitTrainGpu(trainMemory(L8, TRAIN_DEFAULT), gpu('3060')), 'ok')
    assert.equal(fitTrainGpu(trainMemory(L8, TRAIN_DEFAULT), gpu('3080')), 'tight')
  })
  test('큰 카드일수록 들어가는 길이가 줄지 않는다', () => {
    for (const t of TRAIN_MODELS) {
      for (const m of METHODS) {
        const o = opts({ method: m })
        let prev = -1
        for (const g of TRAIN_GPUS) {
          const s = maxSeqFor(t, o, g) ?? 0
          assert.ok(s >= prev, `${t.spec.id} ${m} ${g.id}`)
          prev = s
        }
      }
    }
  })
})

describe('고르기 값·표기', () => {
  test('pill 값', () => {
    assert.deepEqual(SEQ_CHOICES, [512, 1024, 2048, 4096, 8192])
    assert.deepEqual(BATCH_CHOICES, [1, 2, 4, 8])
    assert.deepEqual(RANK_CHOICES, [8, 16, 32, 64])
    assert.ok(SEQ_CHOICES.includes(TRAIN_DEFAULT.seq) && BATCH_CHOICES.includes(TRAIN_DEFAULT.batch) && RANK_CHOICES.includes(TRAIN_DEFAULT.rank))
  })
  test('표기', () => {
    assert.equal(fmtGB(1.5e9), '1.5')
    assert.equal(fmtGB(1_277_200_000_000), '1,277.2')
    assert.equal(fmtGB(1_050_673_152, 2), '1.05')
    assert.equal(fmtParams(41_943_040), '41.9M')
    assert.equal(fmtParams(8.03e9), '8.03B')
    assert.equal(fmtSeq(512), '512')
    assert.equal(fmtSeq(2048), '2K')
    assert.equal(fmtSeq(8192), '8K')
  })
})
