import Link from 'next/link'
import LlmVramClient from './LlmVramClient'
import { buildMetadata } from '@/lib/seo'
import { GuideDivider } from '@/components/ToolSection'
import Faq from '@/components/Faq'
import Callout from '@/components/Callout'
import UpdatedMeta from '@/components/UpdatedMeta'
import ToolIconBadge from '@/components/ToolIconBadge'
import ToolPage from '@/components/ToolPage'
import DataFigure from '@/components/DataFigure'
import { MODELS, QUANTS, GIB, OVERHEAD_GB, calcVram, fitGpu, macGpuRatio, type ModelSpec, type FitLevel } from './llmVramData'
import {
  TRAIN_MODELS, TRAIN_DEFAULT, TRAIN_GPUS, SEQ_CHOICES, METHOD_LABEL, TARGET_LABEL, OPTIM_LABEL,
  MIXED_WEIGHT_BYTES, GRAD_BYTES, OPTIM_BYTES, FROZEN_16BIT_BYTES, NF4_BITS, DQ_CONST_BITS, PLAIN_CONST_BITS,
  ACT_COEF, CKPT_COEF, OUT_COEF,
  trainMemory, fitTrainGpu, maxSeqFor, activationBytes, fmtGB as fmtTrainGB, fmtParams, fmtSeq,
  type TrainModel, type TrainMethod, type TrainResult,
} from './llmTrainData'

export const metadata = buildMetadata({
  path: '/tools/dev/llm-vram',
  title: '로컬 LLM VRAM 계산기 — 이 모델, 내 GPU에 돌아갈까?',
  description: '로컬 LLM 필요 VRAM 계산 — GGUF 양자화(Q4_K_M 등)별 가중치 + KV 캐시(컨텍스트) + 오버헤드. Llama·Qwen·Gemma·EXAONE 프리셋과 RTX·Mac 적합 판정. LoRA·QLoRA 학습 메모리도.',
  keywords: [
    'LLM VRAM 계산', '로컬 LLM 사양', 'GGUF 양자화 크기', 'Q4_K_M 용량',
    'KV 캐시 계산', 'ollama 메모리', '라마 70B VRAM', 'EXAONE 실행 사양',
    'QLoRA VRAM', 'LoRA 학습 메모리', '파인튜닝 GPU 메모리',
  ],
})

/* 가이드 표·FAQ 수치는 전부 위 계산기와 같은 엔진(llmVramData)으로 빌드 시 계산한다 — 손으로 옮겨 적지 않는다 */
const model = (name: string): ModelSpec => {
  const m = MODELS.find((x) => x.name === name)
  if (!m) throw new Error(`llm-vram: 모델 없음 ${name}`)
  return m
}
const bpwOf = (id: string) => {
  const q = QUANTS.find((x) => x.id === id)
  if (!q) throw new Error(`llm-vram: 양자화 없음 ${id}`)
  return q.bpw
}
const gb1 = (n: number) => n.toFixed(1)
const L8 = model('Llama 3.1 8B')
const Q4 = bpwOf('Q4_K_M')
const v8b4k = calcVram(L8, Q4, 4096, 2)
const v8b8k = calcVram(L8, Q4, 8192, 2)
const L70 = model('Llama 3.3 70B')
const v70q4 = calcVram(L70, Q4, 8192, 2)
const v70q2 = calcVram(L70, bpwOf('Q2_K'), 8192, 2)

/* 학습 탭(LoRA·QLoRA) — 가이드 표·FAQ도 학습 탭과 같은 엔진(llmTrainData)으로 계산한다 */
const trainModel = (name: string): TrainModel => {
  const t = TRAIN_MODELS.find((x) => x.spec.name === name)
  if (!t) throw new Error(`llm-vram: 학습 구조 없음 ${name}`)
  return t
}
const TRAIN_METHODS: TrainMethod[] = ['full', 'lora', 'qlora']
const trainOf = (tm: TrainModel, method: TrainMethod, optim = TRAIN_DEFAULT.optim) => trainMemory(tm, { ...TRAIN_DEFAULT, method, optim })
const gbT = (bytes: number) => fmtTrainGB(bytes)
const TRAIN_SETTING = `길이 ${fmtSeq(TRAIN_DEFAULT.seq)} · 배치 ${TRAIN_DEFAULT.batch}${TRAIN_DEFAULT.ckpt ? ' · 그래디언트 체크포인팅' : ''} · LoRA r ${TRAIN_DEFAULT.rank}(${TARGET_LABEL[TRAIN_DEFAULT.target]}) · ${OPTIM_LABEL[TRAIN_DEFAULT.optim]}`
const FULL_BYTES = MIXED_WEIGHT_BYTES + GRAD_BYTES + OPTIM_BYTES.adamw
/** 결과가 '불가'가 아닌 가장 작은 카드 — 없으면 null */
const smallestCard = (r: TrainResult) => {
  const g = TRAIN_GPUS.find((x) => fitTrainGpu(r, x) !== 'no')
  return g ? { gb: g.gb, tight: fitTrainGpu(r, g) === 'tight' } : null
}
const T8 = trainModel('Llama 3.1 8B')
const t8 = Object.fromEntries(TRAIN_METHODS.map((m) => [m, trainOf(T8, m)])) as Record<TrainMethod, TrainResult>
const t8full8bit = trainOf(T8, 'full', 'adamw8bit')
const t8LoraCard = smallestCard(t8.lora)
const T70 = trainModel('Llama 3.3 70B')
const t70q = trainOf(T70, 'qlora')
const GPU_MAX = TRAIN_GPUS[TRAIN_GPUS.length - 1]
const GPU12 = TRAIN_GPUS.find((g) => g.gb === 12)!
const GPU8 = TRAIN_GPUS.find((g) => g.gb === 8)!
const fit8b12 = fitTrainGpu(t8.qlora, GPU12)
const max8b8 = maxSeqFor(T8, TRAIN_DEFAULT, GPU8)
const FIT_WORD: Record<FitLevel, string> = { ok: '여유 있게 들어가고', tight: '빠듯하게 들어가고', no: '들어가지 않고' }
const actOf = (seq: number, ckpt: boolean) => gbT(activationBytes(T8, seq, 1, ckpt))
const SEQ_LONG = SEQ_CHOICES[SEQ_CHOICES.length - 1]

const T8_ROWS = TRAIN_METHODS.map((m) => ({
  m,
  weights: gbT(t8[m].parts.weights),
  state: gbT(t8[m].parts.grads + t8[m].parts.optim),
  total: gbT(t8[m].totalBytes),
}))
const TRAIN_ROWS = ['Llama 3.1 8B', 'Qwen3 14B', 'Mistral Small 3 24B', 'Gemma 3 27B', 'Qwen3 32B', 'Llama 3.3 70B'].map((name) => {
  const tm = trainModel(name)
  const q = trainOf(tm, 'qlora')
  const card = smallestCard(q)
  return { name, qlora: gbT(q.totalBytes), lora: gbT(trainOf(tm, 'lora').totalBytes), card: card ? `${card.gb}GB${card.tight ? ' (빠듯)' : ''}` : '—' }
})

const FAQ_LD = [
  {
    q: '왜 모델 파일 크기보다 VRAM이 더 필요한가요?',
    a: 'VRAM에는 가중치(=파일 크기) 외에 두 가지가 더 올라갑니다. ① <strong>KV 캐시</strong> — 대화 컨텍스트를 기억하는 메모리로, 컨텍스트 길이에 정비례해 커집니다(Llama 3.1 8B는 토큰당 128KiB → 32K 컨텍스트에서 약 4.3GB). ② <strong>런타임 오버헤드</strong> — CUDA 컨텍스트와 연산 버퍼로 1~2GB. 그래서 4.9GB짜리 Q4_K_M 8B 모델도 8GB GPU에서 긴 컨텍스트를 쓰면 빠듯해집니다.',
  },
  {
    q: '양자화는 어떤 걸 골라야 하나요?',
    a: '커뮤니티 기본 추천은 <strong>Q4_K_M</strong>(약 4.89bit/가중치)입니다 — 원본 대비 품질 저하가 작으면서 용량이 F16의 약 30%예요. VRAM에 여유가 있으면 Q5_K_M·Q6_K로 올리고, 부족하면 Q3_K_M까지 내려볼 수 있습니다. <strong>Q2_K는 품질 손실이 눈에 띄게 커서</strong> 큰 모델을 억지로 구겨 넣을 때의 최후 수단으로 보세요. 같은 양자화라도 모델에 따라 실효 bit이 ±1~2% 다릅니다.',
  },
  {
    q: '8GB GPU로는 어떤 모델까지 가능한가요?',
    a: `<strong>7~8B급 Q4_K_M(가중치 약 4.7~4.9GB)</strong>이 현실적인 상한입니다. 이 계산기 기준으로 컨텍스트 4K면 여유(약 ${gb1(v8b4k.totalGB)}GB), 8K면 빠듯(약 ${gb1(v8b8k.totalGB)}GB)합니다. 32K 이상은 KV 캐시를 Q8_0으로 줄여도 Q4_K_M은 8GB를 넘으므로, Q3_K_M으로 내리거나 컨텍스트를 줄여야 빠듯하게 들어가요. 12~14B는 Q2_K에 짧은 컨텍스트일 때만 겨우 들어가고 품질 손실이 큽니다. 위 계산기에서 GPU를 선택하면 양자화별 판정을 한눈에 볼 수 있어요.`,
  },
  {
    q: '70B 모델을 로컬에서 돌릴 수 있나요?',
    a: `Q4_K_M이면 이 계산기 기준 가중치만 <strong>약 ${gb1(v70q4.weightsGB)}GB</strong>(배포 GGUF 파일은 약 42.5GB)이고, 8K 컨텍스트를 더하면 총 약 ${gb1(v70q4.totalGB)}GB라 단일 소비자 GPU(최대 32GB)로는 불가능합니다. 현실적인 방법은 ① 24GB×2 등 <strong>멀티 GPU</strong>, ② <strong>Mac 통합메모리 64GB 이상</strong>(GPU 가용 48GiB, 10진 단위로 약 51.5GB), ③ Q2_K로 낮춰 32GB급에서 구동 — 계산기 기준 가중치 약 ${gb1(v70q2.weightsGB)}GB(배포 파일 약 26.4GB)에 KV 캐시·오버헤드를 더해 총 약 ${gb1(v70q2.totalGB)}GB로 &lsquo;빠듯&rsquo;이고 품질 저하도 감수해야 합니다. 계산기 가중치가 배포 파일보다 큰 것은 bit/가중치를 Llama 3.1 8B 실측값으로 일괄 적용하기 때문으로(70B급은 실효 bit이 조금 낮음), 판정이 안전한 쪽으로 기웁니다. CPU 오프로딩도 가능하지만 속도가 크게 떨어집니다.`,
  },
  {
    q: 'Mac 통합메모리는 왜 일부만 계산하나요?',
    a: 'macOS의 Metal은 기본적으로 <strong>통합메모리의 일부만 GPU 작업 영역</strong>으로 허용합니다(recommendedMaxWorkingSetSize). 관측치로는 36GB 이하 기기는 약 2/3, 그보다 큰 기기는 약 75%라서 이 계산기도 그렇게 잡습니다. 예를 들어 32GB Mac이면 GPU 가용은 약 21.3GiB(10진 단위로 약 22.9GB), 64GB Mac이면 48GiB(약 51.5GB)예요. 계산기는 필요량과 같은 10진 GB로 바꿔 비교합니다. <code>sysctl iogpu.wired_limit_mb</code>로 상한을 올릴 수 있지만 시스템용 메모리를 침범하므로 OS·앱용 여유를 남겨두는 게 안전합니다.',
  },
  {
    q: 'KV 캐시 양자화(Q8_0·Q4_0)는 써도 되나요?',
    a: 'llama.cpp의 <code>--cache-type-k/v</code> 옵션으로 KV 캐시를 F16의 절반(Q8_0)이나 1/4(Q4_0)로 줄일 수 있습니다. <strong>Q8_0은 품질 영향이 거의 없어 긴 컨텍스트의 표준 선택</strong>이고, Q4_0은 장문에서 품질·속도 저하 보고가 있어 신중하게 쓰세요. V 캐시 양자화는 플래시 어텐션 활성화가 필요합니다. 예: 8B 모델 32K 컨텍스트의 KV가 4.3GB→2.1GB로 줄어 16GB GPU 여유가 생깁니다.',
  },
  {
    q: 'Gemma 3는 왜 KV 캐시가 유난히 작게 나오나요?',
    a: 'Gemma 3는 <strong>슬라이딩 윈도 어텐션(SWA)</strong> 구조로, 6개 레이어 중 5개는 최근 1,024토큰만 보고 1개만 전체 컨텍스트를 봅니다. 그래서 일반 공식으로 계산하면 5~6배 과대 추정돼요(27B 128K 기준 나이브 약 67GB vs 실제 약 11GB). 이 계산기는 llama.cpp의 iSWA 구현 기준으로 글로벌/로컬 레이어를 분리 계산합니다.',
  },
  {
    q: 'QLoRA로 8B 모델을 미세조정하려면 VRAM이 얼마나 필요한가요?',
    a: `위 계산기의 &lsquo;LoRA·QLoRA 학습&rsquo; 탭 기준(${TRAIN_SETTING})으로 Llama 3.1 8B는 <strong>QLoRA 약 ${gbT(t8.qlora.totalBytes)}GB</strong>, 16비트 LoRA 약 ${gbT(t8.lora.totalBytes)}GB, 전체 학습 약 ${gbT(t8.full.totalBytes)}GB입니다. ${GPU12.label}에는 QLoRA가 ${FIT_WORD[fit8b12]}, ${GPU8.label}는 ${max8b8 === null ? `길이를 ${fmtSeq(SEQ_CHOICES[0])}로 줄여도 넘칩니다` : `길이 ${fmtSeq(max8b8)}까지 들어갑니다`}. QLoRA에서 메모리 대부분은 4비트로 얼려 둔 기본 모델(약 ${gbT(t8.qlora.parts.weights)}GB, LoRA 포함)이고, 학습하는 LoRA 파라미터는 ${fmtParams(t8.qlora.trainable)}개(전체의 ${((t8.qlora.trainable / t8.qlora.total) * 100).toFixed(2)}%)라 그래디언트·옵티마이저 몫은 ${gbT(t8.qlora.parts.grads + t8.qlora.parts.optim)}GB에 그칩니다. 길이·배치를 늘리거나 그래디언트 체크포인팅을 끄면 활성값이 빠르게 커지니 탭에서 바꿔 보세요. 프레임워크·어텐션 구현에 따라 실제 사용량은 달라지는 추정입니다.`,
  },
]

/** 컨텍스트 8K · KV F16 · 표기 용량(GiB 환산) 92% 이하 기준, 각 GPU에서 통과하는 최대 양자화 (본 계산기 엔진으로 산출) */
const MATRIX_MODELS = ['Llama 3.1 8B', 'Qwen3 14B', 'Mistral Small 3 24B', 'Qwen3 32B', 'Gemma 3 27B', 'Llama 3.3 70B']
const MATRIX_GPUS: { gpu: string; gib: number }[] = [
  { gpu: 'RTX 4060 (8GB)', gib: 8 },
  { gpu: 'RTX 4070 (12GB)', gib: 12 },
  { gpu: 'RTX 4080 / 5080 (16GB)', gib: 16 },
  { gpu: 'RTX 4090 / 3090 (24GB)', gib: 24 },
  { gpu: 'RTX 5090 (32GB)', gib: 32 },
  ...[32, 64].map((ram) => {
    const gib = ram * macGpuRatio(ram)
    return { gpu: `Mac ${ram}GB (가용 ${Number.isInteger(gib) ? '' : '약 '}${gb1(gib).replace(/\.0$/, '')}GiB≈${gb1((gib * GIB) / 1e9)}GB)`, gib }
  }),
]

type MatrixCell = [quant: string, size: string, tight?: boolean] | null

const GPU_MATRIX: { gpu: string; cells: MatrixCell[] }[] = MATRIX_GPUS.map(({ gpu, gib }) => ({
  gpu,
  cells: MATRIX_MODELS.map((name): MatrixCell => {
    const cap = gib * GIB
    let best: MatrixCell = null
    for (const q of QUANTS) {
      const r = calcVram(model(name), q.bpw, 8192, 2)
      if (r.totalBytes <= cap * 0.92) best = [q.id, `${gb1(r.totalGB)}GB`, fitGpu(r.totalBytes, gib) === 'tight']
    }
    return best
  }),
}))

/** Llama 3.1 8B · Q4_K_M · KV F16 — 컨텍스트별 KV/총량 (KV 비중은 두 값의 비) */
const CTX_ROWS = [4096, 8192, 32768, 131072].map((ctx) => {
  const r = calcVram(L8, Q4, ctx, 2)
  return [`${Math.round(ctx / 1024)}K (${ctx.toLocaleString('en-US')})`, `${r.kvGB.toFixed(2)}GB`, `${gb1(r.totalGB)}GB`, `${Math.round((r.kvGB / r.totalGB) * 100)}%`]
})
const ctx128 = calcVram(L8, Q4, 131072, 2)

/** Q4_K_M · 컨텍스트 8K · KV F16 — 모델별 소요량 분해 */
const Q4_ROWS = ['Llama 3.1 8B', 'Qwen3 14B', 'Mistral Small 3 24B', 'Gemma 3 27B', 'Qwen3 32B', 'Llama 3.3 70B'].map((name) => {
  const r = calcVram(model(name), Q4, 8192, 2)
  return [name, `${gb1(r.weightsGB)}GB`, `${r.kvGB.toFixed(2)}GB`, `${gb1(r.overheadGB)}GB`, `${gb1(r.totalGB)}GB`]
})
const q4_32b = calcVram(model('Qwen3 32B'), Q4, 8192, 2)

/** 양자화별 크기 — bit/가중치는 엔진 값(llama.cpp quantize README 실측), 파일 크기는 GGUF 저장소 공표값(외부 데이터) */
const QUANT_FILES: Record<string, [string, string, string]> = {
  Q2_K: ['3.18GB', '26.4GB', '최후 수단'],
  Q3_K_M: ['4.02GB', '34.3GB', 'VRAM 부족 시'],
  Q4_K_M: ['4.92GB', '42.5GB', '기본 추천'],
  Q5_K_M: ['5.73GB', '50.0GB', '여유 있으면'],
  Q6_K: ['6.60GB', '57.9GB', '고품질'],
  Q8_0: ['8.54GB', '75.0GB', '사실상 무손실'],
  F16: ['16.06GB', '141GB+', '원본'],
}

const RELATED = [
  { href: '/tools/dev/llm-speed', name: '로컬 LLM 속도·전기요금 계산기', desc: '초당 토큰·하루 전기요금' },
  { href: '/tools/dev/token-counter', name: 'AI 토큰 카운터', desc: 'GPT·Claude 토큰·비용' },
  { href: '/tools/dev/curl', name: 'cURL 변환기', desc: '로컬 LLM API 요청을 코드로 변환' },
  { href: '/tools/dev/json', name: 'JSON 포맷터', desc: '정렬·검증·타입 생성' },
  { href: '/tools/dev/base64', name: 'Base64 인코더', desc: '텍스트↔Base64 변환' },
  { href: '/tools/dev/number-base', name: '진법 변환기', desc: '2·8·10·16진수 변환' },
  { href: '/tools/unit/converter', name: '단위 변환기', desc: 'GB·GiB 등 14종 환산' },
]

export default function LlmVramPage() {
  return (
    <ToolPage width={760} slug="/tools/dev/llm-vram">
      <h1 className="tp-h1">
        <ToolIconBadge href="/tools/dev/llm-vram" />로컬 LLM VRAM 계산기
      </h1>
      <p className="tp-lead">
        이 모델, 내 GPU에 돌아갈까? — <strong style={{ color: 'var(--text)' }}>양자화별 가중치 + KV 캐시 + 오버헤드</strong>를 llama.cpp 실측 기준으로.
        학습 탭에서는 LoRA·QLoRA 미세조정에 드는 메모리를 추정해요.
      </p>

      <UpdatedMeta
        date="2026년 7월"
        basis="llama.cpp quantize README 실측 bpw · HuggingFace 공식 config.json (Llama·Qwen·Gemma·EXAONE 등 13종) · 학습 메모리는 Hugging Face Transformers 문서·QLoRA 논문·Korthikanti 외(2022)의 셈(2026년 12월 확인)"
        sources={[
          { label: 'llama.cpp', href: 'https://github.com/ggml-org/llama.cpp' },
          { label: 'HuggingFace', href: 'https://huggingface.co' },
          { label: 'Gemma 3 기술 보고서', href: 'https://arxiv.org/abs/2503.19786' },
          { label: 'Apple Metal recommendedMaxWorkingSetSize', href: 'https://developer.apple.com/documentation/metal/mtldevice/recommendedmaxworkingsetsize' },
          { label: 'Hugging Face Transformers — GPU memory usage', href: 'https://huggingface.co/docs/transformers/model_memory_anatomy' },
          { label: 'QLoRA 논문 (arXiv 2305.14314)', href: 'https://arxiv.org/abs/2305.14314' },
          { label: 'Reducing Activation Recomputation (arXiv 2205.05198)', href: 'https://arxiv.org/abs/2205.05198' },
        ]}
      />

      <LlmVramClient />

      <GuideDivider />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>

        {/* 1. 공식 */}
        <section>
          <h2 className="g-h2">필요 VRAM은 이렇게 계산해요</h2>
          <div style={{
            background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)',
            padding: '18px 20px', fontFamily: 'var(--font-mono)',
            fontSize: 13, color: 'var(--text)', lineHeight: 2.1, overflowX: 'auto',
          }}>
            <div><span style={{ color: 'var(--muted)' }}>가중치</span> = 파라미터 수 × 실효 bit ÷ 8</div>
            <div><span style={{ color: 'var(--muted)' }}>KV 캐시</span> = 2 × 레이어 × KV헤드 × head_dim × 컨텍스트 × 2B</div>
            <div><span style={{ color: 'var(--muted)' }}>총 필요</span> = 가중치 + KV 캐시 + 오버헤드(1~2GB 관행)</div>
          </div>
          <Callout tone="note" title="검산 앵커">
            Llama 3.1 8B Q4_K_M = 8.03B × 4.8944 ÷ 8 = <strong>{v8b4k.weightsGB.toFixed(2)}GB</strong> (실제 파일 4.92GB, 오차 0.2%) ·
            KV는 2(K·V) × 32레이어 × 8헤드 × 128차원 × 2바이트 = 토큰당 128KiB → 32K 컨텍스트에서 4.3GB. 최신 모델은 GQA(그룹 쿼리 어텐션) 덕분에 KV헤드가 8개 수준이라, 어텐션 헤드 수만큼 KV를 두던 구세대(MHA) 구조보다 KV 캐시가 4배 이상 작아요.
          </Callout>
        </section>

        {/* 2. 양자화 크기표 */}
        <section>
          <h2 className="g-h2">양자화별 크기 — Llama 3.1 8B 기준 실측</h2>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 440 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['양자화', 'bit/가중치', '8B 파일', '70B 파일', '용도'].map((h) => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {QUANTS.map((q) => [q.id, q.bpw.toFixed(2), ...(QUANT_FILES[q.id] ?? ['—', '—', q.hint])]).map((r, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid var(--border)', background: r[0] === 'Q4_K_M' ? 'color-mix(in srgb, var(--accent) 6%, transparent)' : i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--accent-ink)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{r[0]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{r[1]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{r[2]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{r[3]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)' }}>{r[4]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
            ※ bit/가중치는 llama.cpp quantize README의 Llama-3.1-8B 실측값(계산기와 같은 값), 파일 크기는 bartowski GGUF 저장소 공표값입니다. F16 8B는 README의 14.96GiB를 10진 GB로 환산했습니다(다른 행과 같은 단위). 모델·아키텍처에 따라 실효 bit은 ±1~2% 달라집니다.
          </p>
        </section>

        {/* 3. GPU × 모델 매트릭스 */}
        <section>
          <h2 className="g-h2">GPU별 돌아가는 모델 — 한눈에</h2>
          <p className="g-p">
            양자화별 크기를 알아도 &lsquo;그래서 내 카드엔 뭐가 올라가나&rsquo;가 남죠. 위 계산기를 모델 6종 × GPU 7종으로 돌려,
            각 조합에서 <strong style={{ color: 'var(--text)' }}>표기 용량(8GB=8GiB로 환산)의 92% 이하로 들어가는 가장 높은 양자화</strong>를 뽑았습니다.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 700 }}>
              <caption style={{ captionSide: 'bottom', fontSize: 13, color: 'var(--muted)', lineHeight: 1.7, textAlign: 'left', paddingTop: 10 }}>
                컨텍스트 8K · KV 캐시 F16 · GPU 표기 용량을 GiB(×2<sup>30</sup>)로 환산한 바이트의 92% 이하 사용 기준. 셀의 GB는 10진 GB라 표기 숫자끼리 나눈 비율은 이보다 커 보입니다(예: 24GB 카드의 22.7GB = 실제 88%). 본 계산기와 같은 공식으로 산출한 값 — 실측은 런타임(llama.cpp·ollama·vLLM)·OS·드라이버에 따라 다릅니다.
              </caption>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  <th scope="col" style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13, minWidth: 130 }}>GPU (가용 VRAM)</th>
                  {MATRIX_MODELS.map((m) => (
                    <th scope="col" key={m} style={{ padding: '10px 10px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{m}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {GPU_MATRIX.map((row, i) => (
                  <tr key={row.gpu} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <th scope="row" style={{ padding: '9px 12px', textAlign: 'left', color: 'var(--text)', fontWeight: 700, fontSize: 13, fontFamily: 'var(--font-sans)' }}>{row.gpu}</th>
                    {row.cells.map((c, j) => (
                      <td key={j} style={{ padding: '9px 10px', verticalAlign: 'top' }}>
                        {c ? (
                          <>
                            <span style={{ color: 'var(--accent-ink)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{c[0]}{c[2] ? '†' : ''}</span>
                            <br />
                            <span style={{ color: 'var(--muted)', fontSize: 13 }}>{c[1]}</span>
                          </>
                        ) : (
                          <span style={{ color: 'var(--muted)' }}>—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 10, lineHeight: 1.75 }}>
            ※ <strong style={{ color: 'var(--text)' }}>—</strong> 는 8K 컨텍스트에서 92% 기준을 통과하는 양자화가 하나도 없다는 뜻 — 해당 GPU 단독으로는 어렵고 멀티 GPU·CPU 오프로딩·통합메모리를 검토해야 합니다.
            <strong style={{ color: 'var(--text)' }}> †</strong> 는 같은 GiB 환산 기준으로 90%를 넘겨 위 계산기가 <strong style={{ color: 'var(--warning)' }}>&lsquo;빠듯&rsquo;</strong>으로 판정하는 조합이에요.
            Mac은 Metal 기본 상한(통합메모리 36GB 이하 약 2/3, 그보다 크면 약 75%)을 가용 용량으로 잡았고, 총량에는 오버헤드 2.0GB가 포함돼 있습니다(공식 수치가 아닌 커뮤니티 관행치).
          </p>
          <Callout tone="note" title="읽는 법">
            <strong>24GB가 분수령</strong>입니다 — 8B는 F16 원본, 14B는 Q8_0, 24B·27B는 Q5~Q6까지 올라가요.
            16GB에서는 24B가 Q3_K_M, 27B가 Q2_K로 내려가 품질 타협이 시작되고, 32B를 Q6_K로 쓰려면 32GB가 필요합니다.
            70B는 Mac 64GB(가용 48GiB≈51.5GB)의 Q3_K_M이 표에서 유일한 통과 조합이에요.
            8GB가 Q3_K_M인 것도 컨텍스트 8K를 잡았기 때문 — 4K로 줄이면 Q4_K_M(아래 표의 총 {gb1(v8b4k.totalGB)}GB)도 같은 기준을 통과합니다.
          </Callout>
        </section>

        {/* 4. 컨텍스트 → VRAM */}
        <section>
          <h2 className="g-h2">컨텍스트가 VRAM을 얼마나 먹나</h2>
          <p className="g-p">
            KV 캐시는 컨텍스트 길이에 정비례합니다. 같은 모델·같은 양자화라도 컨텍스트를 어디까지 열어두느냐로 필요량이 <strong style={{ color: 'var(--text)' }}>3배 넘게</strong> 벌어져요.
          </p>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 440 }}>
              <caption style={{ captionSide: 'bottom', fontSize: 13, color: 'var(--muted)', lineHeight: 1.7, textAlign: 'left', paddingTop: 10 }}>
                Llama 3.1 8B · Q4_K_M · KV 캐시 F16 기준. 본 계산기와 같은 공식으로 산출한 값 — 실측은 런타임·OS·드라이버에 따라 다릅니다.
              </caption>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['컨텍스트', 'KV 캐시', '총 필요', 'KV 비중'].map((h) => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CTX_ROWS.map((r, i) => (
                  <tr key={r[0]} style={{ borderBottom: '1px solid var(--border)', background: i === CTX_ROWS.length - 1 ? 'color-mix(in srgb, var(--warning) 8%, transparent)' : i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{r[0]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{r[1]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--accent-ink)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{r[2]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{r[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="g-h3">
            Q4_K_M 기준 모델별 소요량 — 가중치 + KV + 오버헤드
          </h3>
          <div className="tableScroll">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 480 }}>
              <caption style={{ captionSide: 'bottom', fontSize: 13, color: 'var(--muted)', lineHeight: 1.7, textAlign: 'left', paddingTop: 10 }}>
                컨텍스트 8K · KV 캐시 F16 기준. 본 계산기와 같은 공식으로 산출한 값 — 실측은 런타임·OS·드라이버에 따라 다릅니다.
                오버헤드 2.0GB는 공식 규격이 아니라 CUDA 런타임 + 컴퓨트 버퍼를 잡아둔 <strong style={{ color: 'var(--text)' }}>커뮤니티 관행치</strong>입니다.
              </caption>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['모델', '가중치', 'KV(8K)', '오버헤드', '총 필요'].map((h) => (
                    <th scope="col" key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--muted)', fontWeight: 500, fontSize: 13 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Q4_ROWS.map((r, i) => (
                  <tr key={r[0]} style={{ borderBottom: '1px solid var(--border)', background: i % 2 === 0 ? 'transparent' : 'var(--bg2)' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontWeight: 700, fontSize: 13, fontFamily: 'var(--font-sans)' }}>{r[0]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{r[1]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>{r[2]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--muted)', fontFamily: 'var(--font-sans)' }}>{r[3]}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--accent-ink)', fontWeight: 700, fontFamily: 'var(--font-sans)' }}>{r[4]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Callout tone="note" title="실전 결론 — 128K는 가중치보다 캐시가 큰 영역">
            Llama 3.1 8B는 Q4_K_M 가중치가 {gb1(ctx128.weightsGB)}GB뿐이지만, 컨텍스트를 128K까지 열면 KV 캐시만 <strong>{ctx128.kvGB.toFixed(2)}GB</strong>로 불어나
            총 {gb1(ctx128.totalGB)}GB — 총량의 {Math.round((ctx128.kvGB / ctx128.totalGB) * 100)}%가 캐시입니다.
            즉 <strong>128K 컨텍스트는 8B 모델도 24GB급 카드가 필요</strong>합니다. 반대로 8K로 제한하면 같은 모델이 {gb1(v8b8k.totalGB)}GB로 끝나요.
            긴 컨텍스트가 꼭 필요하다면 KV 정밀도를 Q8_0으로 낮춰 캐시를 절반으로 줄이는 게 첫 카드고(위 계산기의 &lsquo;KV 캐시 정밀도&rsquo;에서 바로 비교 가능),
            32B급은 가중치 {gb1(q4_32b.weightsGB)}GB에 KV·오버헤드가 붙어 총 {gb1(q4_32b.totalGB)}GB가 되기 때문에 24GB 카드에서 Q3_K_M으로 내려가게 됩니다.
          </Callout>
        </section>

        {/* 5. 팁 카드 */}
        <section>
          <h2 className="g-h2">VRAM이 모자랄 때 — 우선순위 3가지</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {[
              { t: '1. KV 캐시 양자화', d: 'Q8_0 KV는 품질 영향이 거의 없이 캐시를 절반으로. 긴 컨텍스트를 쓴다면 가장 먼저 시도할 옵션이에요.' },
              { t: '2. 컨텍스트 줄이기', d: 'KV 캐시는 컨텍스트에 정비례합니다. 128K를 다 쓸 일이 없다면 8~16K로 제한하는 것만으로 수 GB가 절약돼요.' },
              { t: '3. 양자화 한 단계 아래로', d: `Q4_K_M→Q3_K_M은 8B 기준 약 ${gb1(calcVram(L8, Q4, 8192, 2).weightsGB - calcVram(L8, bpwOf('Q3_K_M'), 8192, 2).weightsGB)}GB 절약. 품질 타협이 시작되는 지점이라 마지막 카드로 쓰세요.` },
            ].map((c, i) => (
              <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', padding: '14px 16px' }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>{c.t}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.75 }}>{c.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. 학습 메모리 — 'LoRA·QLoRA 학습' 탭의 셈과 같은 엔진(llmTrainData) */}
        <section>
          <h2 className="g-h2">LoRA·QLoRA 학습에는 메모리가 얼마나 들까</h2>
          <p className="g-p">
            추론은 가중치와 KV 캐시만 올리면 되지만, 학습은 거꾸로 계산(역전파)할 거리를 더 들고 있어야 합니다.
            Hugging Face Transformers 문서의 셈으로 파라미터 하나에 <strong style={{ color: 'var(--text)' }}>혼합 정밀도 가중치 {MIXED_WEIGHT_BYTES}바이트</strong>(계산용 fp16 2 + 갱신용 fp32 4),
            {' '}<strong style={{ color: 'var(--text)' }}>그래디언트 {GRAD_BYTES}바이트</strong>, <strong style={{ color: 'var(--text)' }}>Adam 옵티마이저 상태 {OPTIM_BYTES.adamw}바이트</strong>(모멘텀·분산 fp32,
            bitsandbytes 8비트 Adam이면 {OPTIM_BYTES.adamw8bit}바이트)가 듭니다. 모두 학습하면 파라미터당 {FULL_BYTES}바이트이고, 여기에 길이·배치에 비례하는 활성값이 붙어요.
            같은 문서는 4B 모델을 혼합 정밀도·배치 16으로 학습하면 약 85GB가 든다고 적었습니다.
            LoRA는 원본을 얼려 두고 행렬마다 작은 어댑터(랭크 r)만 학습해 그래디언트·옵티마이저 몫을 거의 없애고, QLoRA는 얼려 둔 원본까지 4비트로 줄입니다.
          </p>
          <div style={{
            background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)',
            padding: '18px 20px', fontFamily: 'var(--font-mono)',
            fontSize: 13, color: 'var(--text)', lineHeight: 2.1, overflowX: 'auto',
          }}>
            <div><span style={{ color: 'var(--muted)' }}>전체 학습</span> = 파라미터 × {FULL_BYTES}B + 활성값</div>
            <div><span style={{ color: 'var(--muted)' }}>LoRA</span> = 파라미터 × {FROZEN_16BIT_BYTES}B + LoRA × {FULL_BYTES}B + 활성값</div>
            <div><span style={{ color: 'var(--muted)' }}>QLoRA</span> = 층 선형 가중치 × {(NF4_BITS + DQ_CONST_BITS).toFixed(3)}bit + 나머지 × {FROZEN_16BIT_BYTES}B + LoRA × {FULL_BYTES}B + 활성값</div>
            <div><span style={{ color: 'var(--muted)' }}>LoRA 파라미터</span> = r × (입력 폭 + 출력 폭) × 붙인 행렬 수 × 층 수</div>
            <div><span style={{ color: 'var(--muted)' }}>활성값</span> = 층 수 × {ACT_COEF}sbh (체크포인팅: 층 수 × {CKPT_COEF}sbh + {ACT_COEF}sbh) + {OUT_COEF}sbh + {OUT_COEF}sbv</div>
            <div><span style={{ color: 'var(--muted)' }}>총 필요</span> = 위 합계 + 그 밖 {OVERHEAD_GB.toFixed(1)}GB(추론 탭과 같은 관행치)</div>
          </div>

          <DataFigure
            n={1}
            title="Llama 3.1 8B 학습 메모리 — 방법별"
            unit="단위: GB"
            source={<>계산: 위 &lsquo;LoRA·QLoRA 학습&rsquo; 탭과 같은 식, {TRAIN_SETTING} 기준. 활성값 {gbT(t8.qlora.parts.acts)}GB와 그 밖 {OVERHEAD_GB.toFixed(1)}GB는 세 방법이 같아 총 필요에만 들어 있습니다.</>}
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">방법</th>
                  <th scope="col" className="r">가중치</th>
                  <th scope="col" className="r wrap">그래디언트 + 옵티마이저</th>
                  <th scope="col" className="r">총 필요</th>
                </tr>
              </thead>
              <tbody>
                {T8_ROWS.map((r) => (
                  <tr key={r.m}>
                    <th scope="row">{METHOD_LABEL[r.m]}</th>
                    <td className="r">{r.weights}</td>
                    <td className="r">{r.state}</td>
                    <td className="r em">{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>

          <p className="g-p">
            QLoRA 논문(Dettmers 외, 2023)이 줄인 것은 표의 가중치, 곧 얼려 둔 기본 모델입니다. 가중치를 NF4 4비트로 두고,
            블록 64개마다 붙는 32비트 양자화 상수(파라미터당 {PLAIN_CONST_BITS}비트)를 다시 8비트로 양자화(이중 양자화)해 {DQ_CONST_BITS.toFixed(3)}비트로 낮췄어요 —
            파라미터당 {(PLAIN_CONST_BITS - DQ_CONST_BITS).toFixed(3)}비트, 65B 모델에서 약 3GB를 아끼는 셈입니다.
            그렇게 16비트 전체 미세조정이면 780GB 넘게 드는 LLaMA 65B를 48GB GPU 한 장에서 학습했습니다.
            논문이 잰 LLaMA 7B(배치 1)에서도 4비트 기본 모델이 5,048MB를 차지한 반면, 원본의 0.2%인 LoRA 파라미터는 26MB,
            LoRA 입력 그래디언트는 567MB(그래디언트 체크포인팅이면 시퀀스당 평균 18MB)였어요. 메모리를 먹는 것은 어댑터가 아니라 기본 모델과 활성값이라는 뜻입니다.
          </p>

          <DataFigure
            n={2}
            title="모델별 QLoRA·16비트 LoRA 학습 메모리와 QLoRA가 들어가는 카드"
            unit="단위: GB"
            source={<>계산: {TRAIN_SETTING} 기준. 카드는 학습 탭 GPU 목록({TRAIN_GPUS.map((g) => g.gb).join('·')}GB) 가운데 판정이 &lsquo;불가&rsquo;가 아닌 가장 작은 것 — 표기 용량을 GiB로 환산해 비교하고, 90%를 넘으면 빠듯. —는 목록의 어느 카드에도 들어가지 않는다는 뜻입니다.</>}
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">모델</th>
                  <th scope="col" className="r">QLoRA</th>
                  <th scope="col" className="r">LoRA</th>
                  <th scope="col">QLoRA 카드</th>
                </tr>
              </thead>
              <tbody>
                {TRAIN_ROWS.map((r) => (
                  <tr key={r.name}>
                    <th scope="row" className="wrap">{r.name}</th>
                    <td className="r em">{r.qlora}</td>
                    <td className="r">{r.lora}</td>
                    <td>{r.card}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataFigure>

          <p className="g-p">
            16비트 LoRA는 기본 모델을 그대로 올려 8B도 {gbT(t8.lora.totalBytes)}GB라
            {t8LoraCard ? ` 이 목록에서는 ${t8LoraCard.gb}GB 카드부터 들어가고` : ' 이 목록의 어느 카드에도 들어가지 않고'},
            전체 학습은 8B가 {gbT(t8.full.totalBytes)}GB(8비트 Adam으로 옵티마이저를 줄여도 {gbT(t8full8bit.totalBytes)}GB)라 소비자 카드 한 장으로는 할 수 없습니다.
            {fitTrainGpu(t70q, GPU_MAX) === 'no'
              ? ` 70B는 QLoRA로도 ${gbT(t70q.totalBytes)}GB라 목록에서 가장 큰 ${GPU_MAX.gb}GB 카드에도 들어가지 않아요.`
              : ` 70B는 QLoRA면 ${gbT(t70q.totalBytes)}GB로 ${GPU_MAX.gb}GB 카드에 들어갑니다.`}
          </p>

          <Callout tone="note" title="길이·배치와 그래디언트 체크포인팅">
            활성값은 Korthikanti 외(2022)의 식으로 층 하나에 sbh({ACT_COEF} + 5as/h)바이트입니다(s 길이·b 배치·h 폭·a 헤드 수, 16비트로 저장).
            5as/h는 어텐션 점수 행렬 몫인데, 요즘 어텐션 구현(FlashAttention 등)은 이 행렬을 메모리에 통째로 만들지 않아 이 계산기는 {ACT_COEF}sbh만 셉니다.
            층마다 입력만 남기고 거꾸로 갈 때 다시 계산하는 그래디언트 체크포인팅을 켜면 층 활성값이 층 수 × {CKPT_COEF}sbh로 줄지만, 논문 관측으로 계산 시간이 30~40% 늘어요.
            출력층의 로짓은 fp32라 {OUT_COEF}sbv바이트(v 어휘 수)가 그대로 남으므로, 어휘가 {T8.arch.vocab.toLocaleString('en-US')}개인 Llama 3.1 8B는 배치 {TRAIN_DEFAULT.batch}·길이 {fmtSeq(TRAIN_DEFAULT.seq)}에서 이 몫만 {fmtTrainGB(OUT_COEF * TRAIN_DEFAULT.seq * TRAIN_DEFAULT.batch * T8.arch.vocab, 2)}GB입니다.
            같은 모델·배치 1이면 활성값이 길이 {fmtSeq(TRAIN_DEFAULT.seq)}에서 체크포인팅을 켜면 <strong>{actOf(TRAIN_DEFAULT.seq, true)}GB</strong>, 끄면 <strong>{actOf(TRAIN_DEFAULT.seq, false)}GB</strong>이고,
            길이 {fmtSeq(SEQ_LONG)}에서는 {actOf(SEQ_LONG, true)}GB와 {actOf(SEQ_LONG, false)}GB로 벌어집니다.
          </Callout>

          <p className="g-p">
            QLoRA 논문의 페이징 옵티마이저(paged optimizer)는 긴 시퀀스를 만날 때 순간적으로 치솟는 메모리를 NVIDIA 통합 메모리로 CPU 쪽에 넘겨 메모리 부족 오류를 막는 장치입니다.
            평소 사용량을 줄이는 것은 아니어서 이 계산기는 따로 빼지 않아요 — 논문도 33B는 배치 1·길이 512·그래디언트 체크포인팅에서 24GB에 다 들어가지 않아 페이징이 필요했다고 적었습니다.
            학습 탭의 GPU 목록을 NVIDIA 카드로만 둔 것도 이 구현이 NVIDIA 기능을 쓰기 때문이에요. 결과는 문서·논문의 바이트 셈으로 낸 추정이라
            프레임워크(Transformers·PEFT 등)·어텐션 구현·패딩에 따라 몇 GB 달라질 수 있으니 여유를 두고 보세요.
          </p>
        </section>

        {/* 7. FAQ */}
        <section>
          <Faq items={FAQ_LD} />
        </section>

        {/* 8. 관련 도구 */}
        <section>
          <h2 className="g-h2">함께 쓰면 좋은 도구</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {RELATED.map((t, i) => (
              <Link key={i} href={t.href} style={{ display: 'block', padding: '14px 16px', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-m)', textDecoration: 'none' }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{t.name}</p>
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>{t.desc}</p>
              </Link>
            ))}
          </div>
        </section>

      </div>
    </ToolPage>
  )
}
