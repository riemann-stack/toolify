'use client'

import { useMemo, useState } from 'react'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'
import { commaDisplay, stripComma } from '@/lib/numInput'
import { KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH } from '@/lib/krElectricityRates'
import { MODELS, MOE_MODELS, QUANTS } from '../llm-vram/llmVramData'
import {
  HW_PRESETS, KIND_LABEL, DEFAULT_HW_ID, CUSTOM_HW_ID, findHw, etaOf, DEFAULT_ETA, ETA_MIN_PCT, ETA_MAX_PCT,
  DEFAULT_MODEL_ID, DEFAULT_QUANT_ID, CUSTOM_MODEL_ID, findModel, customModel, bpwOf,
  CTX_CHOICES, DEFAULT_CTX, DEFAULT_KRW_PER_KWH, KRW_PER_KWH_MAX, DAYS_PER_MONTH,
  DEFAULT_HOURS, DEFAULT_TOKENS, HOURS_MAX, TOKENS_MAX, POWER_MAX_W, BANDWIDTH_MAX_GBS,
  estimate, decodeTokPerSec, bytesPerToken, calcUsage, memCheck,
  fmtTps, fmtDuration, fmtWon, fmtKwh, fmtInt, fmtEtaPct, fmtCtx,
  type HwKind, type UsageMode,
} from './llmSpeedData'
import s from './llm-speed.module.css'

const KINDS: HwKind[] = ['nvidia', 'apple', 'amd']
const TIERS = [
  { label: '1단계', v: KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH.tier1 },
  { label: '2단계', v: KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH.tier2 },
  { label: '3단계', v: KEPCO_RESIDENTIAL_LOW_KRW_PER_KWH.tier3 },
]
const HOUR_CHIPS = [1, 2, 4, 8]
const TOKEN_CHIPS = [{ v: 10_000, label: '1만' }, { v: 100_000, label: '10만' }, { v: 1_000_000, label: '100만' }]
const gb = (bytes: number) => (bytes / 1e9).toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const gb1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** 빈 칸·숫자 아님은 NaN */
const num = (v: string) => (v.trim() === '' ? NaN : parseFloat(v))
const wonStr = (v: number) => String(v)

export default function LlmSpeedClient() {
  const [hwId, setHwId] = useState(DEFAULT_HW_ID)
  const [customBw, setCustomBw] = useState('500')
  const [power, setPower] = useState(String(findHw(DEFAULT_HW_ID)?.powerW ?? ''))
  const [modelId, setModelId] = useState(DEFAULT_MODEL_ID)
  const [customParams, setCustomParams] = useState('8')
  const [customActive, setCustomActive] = useState('')
  const [quantId, setQuantId] = useState(DEFAULT_QUANT_ID)
  const [mode, setMode] = useState<UsageMode>('hours')
  const [hours, setHours] = useState(String(DEFAULT_HOURS))
  const [tokens, setTokens] = useState(String(DEFAULT_TOKENS))
  const [krw, setKrw] = useState(wonStr(DEFAULT_KRW_PER_KWH))
  const [ctx, setCtx] = useState<number>(DEFAULT_CTX)
  const [etaPct, setEtaPct] = useState('')
  const [optsOpen, setOptsOpen] = useState(false)

  const hw = hwId === CUSTOM_HW_ID ? null : findHw(hwId) ?? null
  const bwIn = num(customBw)
  const bwBad = !hw && !(bwIn > 0 && bwIn <= BANDWIDTH_MAX_GBS)
  const bandwidth = hw ? hw.bandwidthGBs : bwBad ? 0 : bwIn
  const etaDefault = hw ? etaOf(hw) : DEFAULT_ETA
  const etaIn = num(etaPct)
  const etaBad = etaPct !== '' && !(etaIn >= ETA_MIN_PCT && etaIn <= ETA_MAX_PCT)
  const eta = etaPct === '' || etaBad ? etaDefault : etaIn / 100

  const isCustomModel = modelId === CUSTOM_MODEL_ID
  const pIn = num(customParams)
  const aIn = num(customActive)
  const paramsBad = isCustomModel && !(pIn > 0 && pIn <= 2000)
  const activeBad = isCustomModel && customActive !== '' && !(aIn > 0 && aIn <= pIn)
  const model = useMemo(() => {
    if (!isCustomModel) return findModel(modelId) ?? findModel(DEFAULT_MODEL_ID)!
    return customModel(paramsBad ? 0 : pIn, activeBad || customActive === '' ? null : aIn)
  }, [isCustomModel, modelId, paramsBad, pIn, activeBad, customActive, aIn])
  const bpw = bpwOf(quantId)
  const effCtx = Math.min(ctx, model.maxCtx)

  const bytes = useMemo(() => bytesPerToken(model, bpw, effCtx), [model, bpw, effCtx])
  const tps = model.paramsB > 0 ? decodeTokPerSec(bandwidth, eta, bytes.total) : 0

  const pw = num(stripComma(power))
  const powerBad = power !== '' && !(pw > 0 && pw <= POWER_MAX_W)
  const powerW = power === '' || powerBad ? null : pw
  const krwIn = num(krw)
  const krwBad = !(krwIn > 0 && krwIn <= KRW_PER_KWH_MAX)
  const hoursIn = num(hours)
  const hoursBad = !(hoursIn > 0 && hoursIn <= HOURS_MAX)
  const tokensIn = num(tokens)
  const tokensBad = !(tokensIn > 0 && tokensIn <= TOKENS_MAX)
  const amount = mode === 'hours' ? (hoursBad ? 0 : hoursIn) : (tokensBad ? 0 : tokensIn)

  const usage = tps > 0 ? calcUsage(tps, mode, amount, krwBad ? null : powerW, krwBad ? 0 : krwIn) : null
  const usage1k = tps > 0 ? 1000 / tps : 0
  const mem = model.paramsB > 0 ? memCheck(hw, model, bpw, effCtx) : null

  const compare = useMemo(() => HW_PRESETS.map((h) => {
    const e = estimate(h, model, bpw, effCtx)
    const m = model.paramsB > 0 ? memCheck(h, model, bpw, effCtx) : null
    return { h, tps: model.paramsB > 0 ? e.tps : 0, fit: m?.fit ?? null }
  }), [model, bpw, effCtx])

  const pickHw = (id: string) => {
    setHwId(id)
    setEtaPct('')
    const p = findHw(id)
    if (p) setPower(p.powerW === null ? '' : String(p.powerW))
  }

  const optsSummary = `${krwBad ? '단가 확인' : `${krw}원/kWh`} · ${fmtCtx(effCtx)} · 보정 ${fmtEtaPct(eta)}%`
  const hwLabel = hw ? hw.name : `직접 입력 ${bwBad ? '' : `${fmtInt(bandwidth)}GB/s`}`.trim()
  const powerMissing = powerW === null

  return (
    <div className={s.wrap}>
      <div className={`ui-card ${s.card}`}>
        {/* 하드웨어 */}
        <div className={`ui-field ${s.first}`}>
          <label className="ui-label" htmlFor="ls-hw">하드웨어</label>
          <select id="ls-hw" className={s.select} value={hwId} onChange={(e) => pickHw(e.target.value)}>
            {KINDS.map((k) => (
              <optgroup key={k} label={KIND_LABEL[k]}>
                {HW_PRESETS.filter((h) => h.kind === k).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </optgroup>
            ))}
            <optgroup label="그 밖">
              <option value={CUSTOM_HW_ID}>직접 입력 (메모리 대역폭)</option>
            </optgroup>
          </select>
          {hw ? (
            <p className="ui-helper">
              메모리 대역폭 <strong>{fmtInt(hw.bandwidthGBs)}GB/s</strong>
              {hw.vramGb ? <> · VRAM {hw.vramGb}GB</> : <> · 통합 메모리</>}
              {hw.powerW ? <> · TDP {hw.powerW}W</> : null}
            </p>
          ) : (
            <div className="ui-field">
              <label className="ui-label" htmlFor="ls-bw">메모리 대역폭 <span className="ui-hint">제조사 사양표의 GB/s</span></label>
              <div className="ui-input ui-sm">
                <input id="ls-bw" type="text" inputMode="decimal" autoComplete="off" value={customBw}
                  aria-invalid={bwBad || undefined}
                  onChange={(e) => setCustomBw(stripComma(e.target.value, true))} />
                <span className="ui-unit">GB/s</span>
              </div>
              {bwBad && <p className="ui-helper ui-err">0보다 크고 {fmtInt(BANDWIDTH_MAX_GBS)} 이하로 넣어 주세요.</p>}
            </div>
          )}
        </div>

        {/* 모델 */}
        <div className="ui-field">
          <label className="ui-label" htmlFor="ls-model">모델</label>
          <select id="ls-model" className={s.select} value={modelId} onChange={(e) => setModelId(e.target.value)}>
            <optgroup label="밀집 모델">
              {MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </optgroup>
            <optgroup label="MoE (전문가 혼합)">
              {MOE_MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </optgroup>
            <optgroup label="그 밖">
              <option value={CUSTOM_MODEL_ID}>직접 입력 (파라미터 수)</option>
            </optgroup>
          </select>
          {isCustomModel ? (
            <div className={s.row2}>
              <div className="ui-field">
                <label className="ui-label" htmlFor="ls-params">파라미터</label>
                <div className="ui-input ui-sm">
                  <input id="ls-params" type="text" inputMode="decimal" autoComplete="off" value={customParams}
                    aria-invalid={paramsBad || undefined}
                    onChange={(e) => setCustomParams(stripComma(e.target.value, true))} />
                  <span className="ui-unit">B</span>
                </div>
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="ls-active">활성 <span className="ui-hint">MoE만</span></label>
                <div className="ui-input ui-sm">
                  <input id="ls-active" type="text" inputMode="decimal" autoComplete="off" value={customActive} placeholder="전체"
                    aria-invalid={activeBad || undefined}
                    onChange={(e) => setCustomActive(stripComma(e.target.value, true))} />
                  <span className="ui-unit">B</span>
                </div>
              </div>
              <p className={`ui-helper ${s.span2} ${paramsBad || activeBad ? 'ui-err' : ''}`}>
                {paramsBad ? '파라미터 수(10억 단위)를 넣어 주세요.' : activeBad ? '활성 파라미터는 전체보다 작게 넣어 주세요.' : '구조(레이어·헤드)를 모르므로 KV 캐시는 빼고 계산해요.'}
              </p>
            </div>
          ) : (
            <p className="ui-helper">
              {model.activeParamsB
                ? <>전체 <strong>{model.paramsB}B</strong> 중 토큰마다 <strong>{model.activeParamsB}B</strong>만 읽는 MoE</>
                : <><strong>{model.paramsB}B</strong> · {model.layers}층</>}
              {model.tag && model.tag !== 'MoE' ? <> · {model.tag}</> : null}
            </p>
          )}
        </div>

        {/* 양자화 */}
        <fieldset className="ui-field ui-fieldset">
          <legend className="ui-label">양자화 <span className="ui-hint">GGUF</span></legend>
          <div className={s.quantGrid} role="group" aria-label="양자화 선택">
            {QUANTS.map((q) => (
              <button key={q.id} type="button" className={s.qBtn} aria-pressed={q.id === quantId} onClick={() => setQuantId(q.id)}>{q.id}</button>
            ))}
          </div>
          <p className="ui-helper">{QUANTS.find((q) => q.id === quantId)?.hint} · 약 {bpw.toFixed(2)}bit/가중치</p>
        </fieldset>

        {/* 하루 사용량 */}
        <fieldset className="ui-field ui-fieldset">
          <legend className="ui-label">하루 사용량</legend>
          <div className="ui-seg" role="tablist" aria-label="사용량 기준">
            {([['hours', '생성 시간'], ['tokens', '생성 토큰 수']] as const).map(([m, label]) => (
              <button key={m} type="button" role="tab" id={`ls-mode-${m}`} aria-selected={mode === m} aria-controls="ls-usage"
                onClick={() => setMode(m)}>{label}</button>
            ))}
          </div>
          <div id="ls-usage" role="tabpanel" aria-labelledby={`ls-mode-${mode}`} className={s.usage}>
            {mode === 'hours' ? (
              <>
                <label className="srOnly" htmlFor="ls-hours">하루 생성 시간</label>
                <div className="ui-input ui-sm">
                  <input id="ls-hours" type="text" inputMode="decimal" autoComplete="off" value={hours}
                    aria-invalid={hoursBad || undefined}
                    onChange={(e) => setHours(stripComma(e.target.value, true))} />
                  <span className="ui-unit">시간</span>
                </div>
                <div className={`ui-chips ${s.chips}`} role="group" aria-label="생성 시간 빠른 선택">
                  {HOUR_CHIPS.map((h) => (
                    <button key={h} type="button" className="ui-chip" aria-pressed={hoursIn === h} onClick={() => setHours(String(h))}>{h}시간</button>
                  ))}
                </div>
                {hoursBad && <p className="ui-helper ui-err">0보다 크고 {HOURS_MAX}시간 이하로 넣어 주세요.</p>}
              </>
            ) : (
              <>
                <label className="srOnly" htmlFor="ls-tokens">하루 생성 토큰 수</label>
                <div className="ui-input ui-sm">
                  <input id="ls-tokens" type="text" inputMode="numeric" autoComplete="off" value={commaDisplay(tokens)}
                    aria-invalid={tokensBad || undefined}
                    onChange={(e) => setTokens(stripComma(e.target.value))} />
                  <span className="ui-unit">토큰</span>
                </div>
                <div className={`ui-chips ${s.chips}`} role="group" aria-label="생성 토큰 수 빠른 선택">
                  {TOKEN_CHIPS.map((t) => (
                    <button key={t.v} type="button" className="ui-chip" aria-pressed={tokensIn === t.v} onClick={() => setTokens(String(t.v))}>{t.label}</button>
                  ))}
                </div>
                {tokensBad && <p className="ui-helper ui-err">0보다 크고 {fmtInt(TOKENS_MAX)} 이하로 넣어 주세요.</p>}
              </>
            )}
          </div>
        </fieldset>

        {/* 소비 전력 */}
        <div className="ui-field">
          <label className="ui-label" htmlFor="ls-power">소비 전력 <span className="ui-hint">생성하는 동안</span></label>
          <div className="ui-input ui-sm">
            <input id="ls-power" type="text" inputMode="numeric" autoComplete="off" value={commaDisplay(power)}
              placeholder={hw && hw.powerW === null ? '측정값' : undefined}
              aria-invalid={powerBad || undefined}
              onChange={(e) => setPower(stripComma(e.target.value))} />
            <span className="ui-unit">W</span>
          </div>
          <p className={`ui-helper ${powerBad ? 'ui-err' : ''}`}>
            {powerBad ? `0보다 크고 ${fmtInt(POWER_MAX_W)}W 이하로 넣어 주세요.`
              : hw?.kind === 'apple' ? <>Apple은 칩 전력을 공개하지 않아요. 전력 측정 콘센트나 macOS <code>powermetrics</code>로 잰 값을 넣으면 전기요금이 나옵니다(기계 전체 상한: Mac Studio 480W · Mac mini 155W).</>
              : hw?.kind === 'amd' ? <>기본값은 TDP 설정 범위(45~120W)의 위 끝이에요. PC 전체 전력은 콘센트에서 재야 정확합니다.</>
              : hw ? <>기본값은 TDP(보드 전력 한도)라 실제 사용량은 이보다 적을 수 있어요. CPU·메인보드 몫까지 넣으려면 콘센트 측정값을 쓰세요.</>
              : <>콘센트에서 잰 값이나 사양표의 전력을 넣으세요.</>}
          </p>
        </div>

        {/* 자주 안 바꾸는 값 — 지금 값을 요약 줄에 */}
        <details className={`ui-opts ${s.opts}`} open={optsOpen} onToggle={(e) => setOptsOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">전기 단가 · 대화 길이 · 보정</span>
            <span className="ui-optsV"><b>{optsSummary}</b></span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <div className="ui-field">
              <label className="ui-label" htmlFor="ls-krw">전기 단가 <span className="ui-hint">한전 주택용(저압)</span></label>
              <div className="ui-input ui-sm">
                <input id="ls-krw" type="text" inputMode="decimal" autoComplete="off" value={krw}
                  aria-invalid={krwBad || undefined}
                  onChange={(e) => setKrw(stripComma(e.target.value, true))} />
                <span className="ui-unit">원/kWh</span>
              </div>
              <div className={`ui-chips ${s.chips}`} role="group" aria-label="누진 단계 단가">
                {TIERS.map((t) => (
                  <button key={t.label} type="button" className="ui-chip" aria-pressed={krwIn === t.v} onClick={() => setKrw(wonStr(t.v))}>{t.label} {t.v}</button>
                ))}
              </div>
              <p className={`ui-helper ${krwBad ? 'ui-err' : ''}`}>
                {krwBad ? `0보다 크고 ${fmtInt(KRW_PER_KWH_MAX)}원 이하로 넣어 주세요.`
                  : '전력량요금만이에요(기본요금·기후환경·연료비조정요금·부가세·기금 제외). 1단계를 넘겨 쓰는 집이면 더 쓰는 전기는 2단계 단가로 붙습니다.'}
              </p>
            </div>

            <fieldset className="ui-field ui-fieldset">
              <legend className="ui-label">대화 길이 <span className="ui-hint">생성할 때 쌓여 있는 토큰</span></legend>
              <div className={`ui-chips ${s.chips}`} role="group" aria-label="대화 길이">
                {CTX_CHOICES.map((c) => (
                  <button key={c} type="button" className="ui-chip" aria-pressed={ctx === c} onClick={() => setCtx(c)}>{fmtCtx(c)}</button>
                ))}
              </div>
              <p className="ui-helper">토큰마다 그때까지 쌓인 KV 캐시도 읽어서, 대화가 길수록 느려져요.{effCtx < ctx ? ` 이 모델은 ${fmtCtx(model.maxCtx)}까지예요.` : ''}</p>
            </fieldset>

            <div className="ui-field">
              <label className="ui-label" htmlFor="ls-eta">보정 계수 <span className="ui-hint">대역폭 중 실제로 쓰는 몫</span></label>
              <div className="ui-input ui-sm">
                <input id="ls-eta" type="text" inputMode="decimal" autoComplete="off" value={etaPct} placeholder={fmtEtaPct(etaDefault)}
                  aria-invalid={etaBad || undefined}
                  onChange={(e) => setEtaPct(stripComma(e.target.value, true))} />
                <span className="ui-unit">%</span>
              </div>
              <p className={`ui-helper ${etaBad ? 'ui-err' : ''}`}>
                {etaBad ? `${ETA_MIN_PCT}~${ETA_MAX_PCT}% 사이로 넣어 주세요.`
                  : hw ? <>비워 두면 <strong>{fmtEtaPct(etaDefault)}%</strong> — llama.cpp 실측({hw.bench.row}, Llama 2 7B Q4_0 생성 {hw.bench.tg128} tok/s)을 대역폭으로 나눈 값이에요.</>
                  : <>비워 두면 <strong>{fmtEtaPct(etaDefault)}%</strong> — 프리셋 {HW_PRESETS.length}종 실측 보정값의 가운데값이에요.</>}
              </p>
            </div>
          </div>
        </details>
      </div>

      {/* 결과 */}
      <ResultBand>
        <div className={`${s.result} ui-receipt`} role="status">
          <p className={s.resultLabel}>{hwLabel} · {model.paramsB > 0 ? model.name : '모델 입력 필요'} · {quantId}</p>
          {tps > 0 ? (
            <>
              <p className={s.hero}>
                <RollingNumber value={fmtTps(tps)} /><span className={s.heroUnit}>tok/s</span>
              </p>
              <p className={s.resultSub}>예상 생성 속도 · 1,000토큰에 <strong>{fmtDuration(usage1k)}</strong></p>
              <dl className={s.rows}>
                <div>
                  <dt>토큰마다 읽는 양</dt>
                  <dd>{gb(bytes.total)}GB<small>가중치 {gb(bytes.weights)} + KV {gb(bytes.kv)}</small></dd>
                </div>
                {usage && (mode === 'hours' ? (
                  <div><dt>하루 생성량</dt><dd>약 {fmtInt(usage.tokensPerDay)}토큰</dd></div>
                ) : (
                  <div><dt>하루 생성 시간</dt><dd>{fmtDuration(usage.genSecPerDay)}</dd></div>
                ))}
                <div>
                  <dt>하루 전기요금</dt>
                  <dd>{usage && usage.krwPerDay !== null ? <>{fmtWon(usage.krwPerDay)}원<small>{fmtKwh(usage.kwhPerDay!)}kWh</small></> : '—'}</dd>
                </div>
                <div>
                  <dt>한 달({DAYS_PER_MONTH}일) 전기요금</dt>
                  <dd>{usage && usage.krwPerMonth !== null ? <>{fmtWon(usage.krwPerMonth)}원<small>{fmtKwh(usage.kwhPerMonth!)}kWh</small></> : '—'}</dd>
                </div>
                <div>
                  <dt>100만 토큰 전기요금</dt>
                  <dd>{usage && usage.krwPer1M !== null ? `${fmtWon(usage.krwPer1M)}원` : '—'}</dd>
                </div>
              </dl>
              {powerMissing && !powerBad && <p className={s.note}>소비 전력(W)을 넣으면 전기요금이 계산돼요.</p>}
              {usage?.over24h && <p className={`${s.note} ${s.warn}`}>이 속도로는 하루 24시간이 넘게 걸려요.</p>}
              {mem && mem.fit === 'no' && hw?.vramGb && (
                <p className={`${s.note} ${s.danger}`}>
                  VRAM {hw.vramGb}GB에 다 들어가지 않아요(필요 약 {gb1(mem.needGB)}GB). 넘친 층은 CPU·시스템 메모리에서 돌아 이 추정보다 훨씬 느립니다.
                </p>
              )}
              {mem && mem.fit === 'tight' && hw?.vramGb && (
                <p className={`${s.note} ${s.warn}`}>VRAM {hw.vramGb}GB에 빠듯해요(필요 약 {gb1(mem.needGB)}GB) — 대화 길이를 줄이거나 양자화를 한 단계 낮춰 보세요.</p>
              )}
              {mem && !hw?.vramGb && hw && (
                <p className={s.note}>통합 메모리는 구성마다 달라 판정하지 않았어요 — 필요 메모리 약 {gb1(mem.needGB)}GB.</p>
              )}
              {model.activeParamsB && (
                <p className={s.note}>MoE는 토큰마다 고르는 전문가가 달라 읽기가 흩어지고 라우팅 계산이 더해져, 이 추정보다 느리게 나올 수 있어요.</p>
              )}
              <p className={s.note}>메모리 대역폭 기준의 추정이에요. 입력(프롬프트)을 읽는 속도는 계산이 병목이라 따로 훨씬 빠릅니다.</p>
            </>
          ) : (
            <p className={s.empty}>하드웨어의 메모리 대역폭과 모델 크기를 넣으면 계산해요.</p>
          )}
        </div>
      </ResultBand>

      {/* 다른 하드웨어 비교 */}
      <details className={`ui-card ${s.compare}`}>
        <summary className={s.compareSum}>
          <span>다른 하드웨어에서는?</span>
          <span className={s.compareHint}>같은 모델·양자화·대화 길이, {HW_PRESETS.length}종</span>
          <UiIcon name="chev-d" size={16} />
        </summary>
        <div className={s.tableScroll}>
          <table className={s.cmpTable}>
            <thead>
              <tr>
                <th scope="col">하드웨어</th>
                <th scope="col" className={s.r}>tok/s</th>
                <th scope="col" className={s.r}>1,000토큰</th>
                <th scope="col">VRAM</th>
              </tr>
            </thead>
            <tbody>
              {compare.map(({ h, tps: t, fit }) => (
                <tr key={h.id} className={h.id === hwId ? s.rowOn : undefined}>
                  <th scope="row">{h.name}</th>
                  <td className={s.r}>{t > 0 ? fmtTps(t) : '—'}</td>
                  <td className={s.r}>{t > 0 ? fmtDuration(1000 / t) : '—'}</td>
                  <td>{fit === null ? <span className={s.mutedCell}>통합</span> : fit === 'ok' ? <span className={s.fitOk}>여유</span> : fit === 'tight' ? <span className={s.fitTight}>빠듯</span> : <span className={s.fitNo}>초과</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={s.cmpNote}>각 하드웨어의 llama.cpp 실측 보정값으로 계산(위에서 바꾼 보정 계수는 고른 하드웨어에만). VRAM은 가중치 + KV 캐시 + 오버헤드 2GB 기준이고, &lsquo;초과&rsquo;면 실제 속도는 표보다 훨씬 느립니다.</p>
      </details>
    </div>
  )
}
