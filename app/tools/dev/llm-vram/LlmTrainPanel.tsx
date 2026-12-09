'use client'

/* llm-vram/LlmTrainPanel.tsx — 'LoRA·QLoRA 학습' 탭 (2026-12-09)
   계산·출처·가정은 llmTrainData.ts — 여기서는 입력·표시만. 값은 LlmVramClient가 들고 있어 탭을 오가도 남는다. */
import { useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'
import { GIB, type FitLevel } from './llmVramData'
import {
  TRAIN_MODELS, TRAIN_GPUS, TRAIN_DEFAULT, DEFAULT_TRAIN_MODEL_ID, DEFAULT_TRAIN_GPU_ID,
  SEQ_CHOICES, BATCH_CHOICES, RANK_CHOICES, METHOD_LABEL, TARGET_LABEL, OPTIM_LABEL, BREAKDOWN_KEYS,
  MIXED_WEIGHT_BYTES, GRAD_BYTES, OPTIM_BYTES, NF4_BITS, DQ_CONST_BITS,
  findTrainModel, trainMemory, fitTrainGpu, maxSeqFor, fmtGB, fmtParams, fmtSeq,
  type TrainOptions, type TrainMethod, type LoraTarget, type OptimId, type TrainBreakdown,
} from './llmTrainData'
import s from './llm-vram.module.css'
import t from './llm-train.module.css'

export interface TrainState {
  modelId: string
  o: TrainOptions
  gpuId: string
}

export const TRAIN_STATE_DEFAULT: TrainState = { modelId: DEFAULT_TRAIN_MODEL_ID, o: TRAIN_DEFAULT, gpuId: DEFAULT_TRAIN_GPU_ID }

const METHODS: TrainMethod[] = ['full', 'lora', 'qlora']
const TARGETS: LoraTarget[] = ['all', 'attn']
const OPTIMS: OptimId[] = ['adamw', 'adamw8bit']

/* 색은 데이터 토큰(종이 바탕에서 구분을 맞춘 순서) — 값은 범례에 글자로 함께 적는다 */
const PART_META: Record<keyof TrainBreakdown, { label: string; color: string }> = {
  weights: { label: '가중치', color: 'var(--data-1)' },
  grads: { label: '그래디언트', color: 'var(--data-4)' },
  optim: { label: '옵티마이저', color: 'var(--data-5)' },
  acts: { label: '활성값', color: 'var(--data-6)' },
  overhead: { label: '그 밖', color: 'var(--data-3)' },
}

const FIT_TEXT: Record<FitLevel, { short: string; cls: 'fitOk' | 'fitTight' | 'fitNo' }> = {
  ok: { short: '여유', cls: 'fitOk' },
  tight: { short: '빠듯', cls: 'fitTight' },
  no: { short: '불가', cls: 'fitNo' },
}

const METHOD_NOTE: Record<TrainMethod, (optim: OptimId) => string> = {
  full: (optim) => `모든 가중치를 학습 — 파라미터마다 가중치 ${MIXED_WEIGHT_BYTES} + 그래디언트 ${GRAD_BYTES} + 옵티마이저 ${OPTIM_BYTES[optim]}바이트`,
  lora: () => '16비트 원본은 얼려 두고 작은 어댑터(LoRA)만 학습',
  qlora: () => `원본을 ${NF4_BITS}비트(NF4·이중 양자화)로 얼려 두고 LoRA만 학습 — QLoRA 논문 방식`,
}

interface Props {
  value: TrainState
  onChange: (next: TrainState) => void
}

export default function LlmTrainPanel({ value, onChange }: Props) {
  const [optsOpen, setOptsOpen] = useState(false)
  const tm = findTrainModel(value.modelId)
  const o = value.o
  const setO = (patch: Partial<TrainOptions>) => onChange({ ...value, o: { ...o, ...patch } })
  const gpu = TRAIN_GPUS.find((g) => g.id === value.gpuId) ?? TRAIN_GPUS[0]

  const r = trainMemory(tm, o)
  const fit = fitTrainGpu(r, gpu)
  const gpuDecGb = (gpu.gb * GIB) / 1e9
  const compare = METHODS.map((m) => {
    const res = trainMemory(tm, { ...o, method: m })
    return { m, res, fit: fitTrainGpu(res, gpu) }
  })
  const maxSeq = maxSeqFor(tm, o, gpu)
  const pct = (part: number) => Math.max(1.5, (part / r.totalBytes) * 100)
  const isFull = o.method === 'full'
  const optsSummary = isFull ? OPTIM_LABEL[o.optim] : `r ${o.rank} · ${TARGET_LABEL[o.target]} · ${OPTIM_LABEL[o.optim]}`
  const trainablePct = (r.trainable / r.total) * 100

  return (
    <>
      <div className={s.card}>
        {/* 모델 */}
        <div className={`ui-field ${t.first}`}>
          <label className="ui-label" htmlFor="lt-model">모델</label>
          <select id="lt-model" className={t.select} value={tm.spec.id} onChange={(e) => onChange({ ...value, modelId: e.target.value })}>
            {TRAIN_MODELS.map((x) => <option key={x.spec.id} value={x.spec.id}>{x.spec.name}</option>)}
          </select>
          <p className="ui-helper">{tm.spec.paramsB}B · {tm.spec.layers}층 · 폭 {tm.arch.hidden.toLocaleString('en-US')} · 어휘 {tm.arch.vocab.toLocaleString('en-US')} (config.json)</p>
        </div>

        {/* 방법 */}
        <div className="ui-field">
          <p className="ui-label" id="lt-method-label">학습 방법</p>
          <div className={`ui-seg ${t.seg}`} role="group" aria-labelledby="lt-method-label">
            {METHODS.map((m) => (
              <button key={m} type="button" aria-pressed={o.method === m}
                onClick={() => setO({ method: m })}>{METHOD_LABEL[m]}</button>
            ))}
          </div>
          <p className="ui-helper">{METHOD_NOTE[o.method](o.optim)}</p>
        </div>

        {/* 길이 · 배치 */}
        <div className={s.ctxRow}>
          <div>
            <p className={s.groupLabel} id="lt-seq-label">시퀀스 길이 <span className={t.hint}>토큰</span></p>
            <div className={`${s.quantRow} ${t.grid5}`} role="group" aria-labelledby="lt-seq-label">
              {SEQ_CHOICES.map((n) => (
                <button key={n} type="button" className={`${s.pill} ${o.seq === n ? s.on : ''}`} aria-pressed={o.seq === n}
                  onClick={() => setO({ seq: n })}>{fmtSeq(n)}</button>
              ))}
            </div>
          </div>
          <div>
            <p className={s.groupLabel} id="lt-batch-label">배치 크기 <span className={t.hint}>한 번에 넣는 문장</span></p>
            <div className={`${s.quantRow} ${t.grid4}`} role="group" aria-labelledby="lt-batch-label">
              {BATCH_CHOICES.map((n) => (
                <button key={n} type="button" className={`${s.pill} ${o.batch === n ? s.on : ''}`} aria-pressed={o.batch === n}
                  onClick={() => setO({ batch: n })}>{n}</button>
              ))}
            </div>
          </div>
        </div>

        <div className={`ui-checks ${t.checks}`}>
          <label className="ui-check">
            <input type="checkbox" checked={o.ckpt} onChange={(e) => setO({ ckpt: e.target.checked })} />
            <span>그래디언트 체크포인팅<small>층 입력만 남기고 거꾸로 갈 때 다시 계산 — 활성값이 크게 줄고 학습은 느려져요</small></span>
          </label>
        </div>

        {/* 자주 안 바꾸는 값 */}
        <details className={`ui-opts ${t.opts}`} open={optsOpen} onToggle={(e) => setOptsOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">LoRA 설정 · 옵티마이저</span>
            <span className="ui-optsV"><b>{optsSummary}</b></span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <div className={t.optBlock}>
              <p className={s.groupLabel} id="lt-rank-label">LoRA 랭크 r {isFull && <span className={t.hint}>전체 학습에는 쓰지 않아요</span>}</p>
              <div className={`${s.quantRow} ${t.grid4}`} role="group" aria-labelledby="lt-rank-label">
                {RANK_CHOICES.map((n) => (
                  <button key={n} type="button" className={`${s.pill} ${o.rank === n ? s.on : ''}`} aria-pressed={o.rank === n}
                    disabled={isFull} onClick={() => setO({ rank: n })}>{n}</button>
                ))}
              </div>
            </div>
            <div className={t.optBlock}>
              <p className={s.groupLabel} id="lt-target-label">LoRA를 붙일 곳</p>
              <div className={`${s.quantRow} ${t.grid2}`} role="group" aria-labelledby="lt-target-label">
                {TARGETS.map((x) => (
                  <button key={x} type="button" className={`${s.pill} ${o.target === x ? s.on : ''}`} aria-pressed={o.target === x}
                    disabled={isFull} onClick={() => setO({ target: x })}>{TARGET_LABEL[x]}</button>
                ))}
              </div>
              <p className={s.groupNote}>모든 선형층 = q·k·v·o + gate·up·down, 어텐션만 = q·k·v·o. QLoRA 논문은 모든 선형층에 달아야 전체 학습 성능에 맞먹는다고 보고했어요.</p>
            </div>
            <div className={t.optBlock}>
              <p className={s.groupLabel} id="lt-optim-label">옵티마이저</p>
              <div className={`${s.quantRow} ${t.grid2}`} role="group" aria-labelledby="lt-optim-label">
                {OPTIMS.map((x) => (
                  <button key={x} type="button" className={`${s.pill} ${o.optim === x ? s.on : ''}`} aria-pressed={o.optim === x}
                    onClick={() => setO({ optim: x })}>{OPTIM_LABEL[x]}</button>
                ))}
              </div>
              <p className={s.groupNote}>Adam 상태는 파라미터마다 {OPTIM_BYTES.adamw}바이트(fp32 모멘텀·분산), bitsandbytes 8비트 Adam은 {OPTIM_BYTES.adamw8bit}바이트예요.</p>
            </div>
          </div>
        </details>
      </div>

      {/* 결과 */}
      <ResultBand>
        <div id="lt-result" className={`${s.resultCard} ui-receipt`} role="status">
          <p className={s.resultLabel}>{tm.spec.name} · {METHOD_LABEL[o.method]} · {fmtSeq(o.seq)} × 배치 {o.batch}{o.ckpt ? ' · 체크포인팅' : ''}</p>
          <p className={s.hero}>
            <RollingNumber value={fmtGB(r.totalBytes)} /><span className={s.heroUnit}>GB</span>
          </p>
          <p className={s.resultSub}>
            학습하는 파라미터 {fmtParams(r.trainable)}
            {isFull ? ' (전부)' : ` (전체의 ${trainablePct < 1 ? trainablePct.toFixed(2) : trainablePct.toFixed(1)}%)`}
          </p>
          <div className={s.stack} aria-hidden>
            {BREAKDOWN_KEYS.map((k) => (
              <div key={k} className={s.stackSeg} style={{ width: `${pct(r.parts[k])}%`, background: PART_META[k].color }} />
            ))}
          </div>
          <ul className={t.legend}>
            {BREAKDOWN_KEYS.map((k) => (
              <li key={k}><i className={s.dot} style={{ background: PART_META[k].color }} />{PART_META[k].label} <b>{fmtGB(r.parts[k])}GB</b></li>
            ))}
          </ul>
          <p className={t.note}>
            {o.method === 'qlora'
              ? `가중치 = 층 선형 가중치 ${fmtParams(r.quantParams)} × ${(NF4_BITS + DQ_CONST_BITS).toFixed(3)}비트 + 임베딩·출력층 등 ${fmtParams(r.otherParams)} × 16비트 + LoRA. `
              : o.method === 'lora'
                ? `가중치 = 원본 ${fmtParams(r.total)} × 16비트 + LoRA(혼합 정밀도 ${MIXED_WEIGHT_BYTES}바이트). `
                : `가중치 = ${fmtParams(r.total)} × ${MIXED_WEIGHT_BYTES}바이트(fp16 + fp32 사본). `}
            활성값은 FlashAttention처럼 어텐션 행렬을 두지 않는 학습을 가정한 추정이에요.
          </p>
        </div>
      </ResultBand>

      {/* GPU 판정 */}
      <div className={s.card}>
        <label className={s.groupLabel} htmlFor="lt-gpu" style={{ display: 'block' }}>내 GPU에서 학습할 수 있을까?</label>
        <div className={s.gpuRow}>
          <select id="lt-gpu" className={s.gpuSelect} value={gpu.id} onChange={(e) => onChange({ ...value, gpuId: e.target.value })}>
            {TRAIN_GPUS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </div>
        <p className={s.fitLine}>
          필요 {fmtGB(r.totalBytes)}GB / 가용 {gpuDecGb.toFixed(1)}GB ({gpu.gb}GiB) →{' '}
          <strong className={s[FIT_TEXT[fit].cls]}>
            {fit === 'ok' ? '여유 있게 들어가요' : fit === 'tight' ? '빠듯해요 — 길이·배치를 줄이면 안전' : '넘쳐요 — QLoRA·체크포인팅·짧은 길이를 써 보세요'}
          </strong>
        </p>
        <p className={s.groupNote}>
          {maxSeq === null
            ? `이 설정(배치 ${o.batch}${o.ckpt ? '·체크포인팅' : ''})으로는 ${fmtSeq(SEQ_CHOICES[0])} 길이도 이 GPU에 들어가지 않아요.`
            : `이 설정(배치 ${o.batch}${o.ckpt ? '·체크포인팅' : ''})으로 이 GPU에 들어가는 가장 긴 길이: ${fmtSeq(maxSeq)}`}
        </p>

        <div className={s.tableScroll}>
          <table className={s.refTable}>
            <thead>
              <tr>
                <th scope="col">방법</th>
                <th scope="col">가중치</th>
                <th scope="col">총 필요</th>
                <th scope="col">판정</th>
              </tr>
            </thead>
            <tbody>
              {compare.map(({ m, res, fit: f }) => (
                <tr key={m} className={m === o.method ? s.rowOn : undefined}>
                  <td><strong>{METHOD_LABEL[m]}</strong></td>
                  <td>{fmtGB(res.parts.weights)}GB</td>
                  <td>{fmtGB(res.totalBytes)}GB</td>
                  <td><span className={s[FIT_TEXT[f].cls]}>{FIT_TEXT[f].short}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={s.groupNote}>
          같은 길이·배치·LoRA 설정에서 방법만 바꾼 값이에요. 총 필요 = 가중치 + 그래디언트 + 옵티마이저 + 활성값 {fmtGB(r.parts.acts)}GB + 그 밖 {fmtGB(r.parts.overhead)}GB(활성값·그 밖은 세 방법이 같아요).
          카드 표기 용량은 GiB라 {gpu.gb}GB 카드는 약 {gpuDecGb.toFixed(1)}GB로 비교합니다.
        </p>
      </div>

      <Disclaimer
        variant="default"
        sources={[
          { label: 'Hugging Face Transformers — GPU memory usage', href: 'https://huggingface.co/docs/transformers/model_memory_anatomy' },
          { label: 'QLoRA 논문 (arXiv 2305.14314)', href: 'https://arxiv.org/abs/2305.14314' },
          { label: '활성값 재계산 논문 (arXiv 2205.05198)', href: 'https://arxiv.org/abs/2205.05198' },
        ]}
      >
        학습 메모리는 공개 문서의 바이트 셈(가중치·그래디언트·옵티마이저)과 논문의 활성값 계수로 낸 추정입니다. 실제 사용량은 프레임워크(Transformers·PEFT·Unsloth 등)·어텐션 구현·패딩·드라이버에 따라 크게 달라지므로 몇 GB 여유를 두고 판단하세요.
      </Disclaimer>
    </>
  )
}
