'use client'

/* token-counter/MediaTokenPanel.tsx — '이미지·PDF' 탭 (2026-12-09)
   계산식·한도는 mediaTokenData.ts(각 사 공식 문서) — 여기서는 입력·표시만.
   값은 TokenCounterClient가 들고 있어 탭을 오가도 입력이 남는다. */
import { useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'
import { commaDisplay, stripComma } from '@/lib/numInput'
import { MODELS, PRICE_CHECKED, KRW_PER_USD, fmtContext } from './tokenCounterData'
import {
  MEDIA_MODELS, DEFAULT_MEDIA_MODEL_ID, MEDIA_RULES_CHECKED, findMediaModel, estimateMedia,
  SIZE_PRESETS, PAGE_PRESETS, IMAGE_COUNT_PRESETS, CALL_PRESETS, PX_MAX, IMAGES_MAX, PAGES_MAX, CALLS_MAX,
  CLAUDE_PDF_TEXT_PER_PAGE, CLAUDE_PDF_IMAGE_PER_PAGE_MAX, CLAUDE_PATCH_PX,
  CLAUDE_TIERS, GEMINI_MEDIA_DEFAULT,
  fmtTok, fmtUsd, fmtKrw, fmtPx,
  type MediaKind, type MediaInput, type MediaEstimate, type MediaWarning,
} from './mediaTokenData'
import s from './mediaToken.module.css'

export interface MediaState {
  kind: MediaKind
  w: string
  h: string
  images: string
  pages: string
  calls: string
  modelId: string
}

export const MEDIA_STATE_DEFAULT: MediaState = {
  kind: 'image', w: '1920', h: '1080', images: '1', pages: '10', calls: '1', modelId: DEFAULT_MEDIA_MODEL_ID,
}

const KIND_LABEL: Record<MediaKind, string> = { image: '이미지', pdf: 'PDF' }
const VENDORS = [
  { label: 'Anthropic', test: (id: string) => id.startsWith('claude') },
  { label: 'Google', test: (id: string) => id.startsWith('gemini') },
]
/** 이미지 규칙 문서에 아직 없는 OpenAI 모델 — 안내 문구용 */
const OPENAI_NAMES = MODELS.filter((m) => m.vendor === 'openai').map((m) => m.name).join('·')
/** 이 탭의 모델 중 긴 입력 할증이 있는 것 — '요청 횟수' 도움말 */
const LONG_NOTE = MEDIA_MODELS.filter((m) => m.info.longContext)
  .map((m) => `${m.info.name} ${fmtContext(m.info.longContext!.threshold)} 초과`).join(', ')
/** 빈 칸은 NaN */
const intOf = (v: string) => (v.trim() === '' ? NaN : parseInt(v, 10))
const inRange = (n: number, max: number) => Number.isFinite(n) && n >= 1 && n <= max
const fmtCount = (n: number) => n.toLocaleString('en-US')
/** 100만 토큰당 단가 — 가이드 표와 같은 소수 둘째 자리($0.10/1M) */
const fmtRate = (n: number) => `$${n.toFixed(2)}`
const pctOf = (part: number, whole: number) => {
  const p = (part / whole) * 100
  return p < 0.1 ? '0.1% 미만' : `${p < 10 ? p.toFixed(1) : Math.round(p)}%`
}

function warningText(w: MediaWarning, est: MediaEstimate): string {
  switch (w.code) {
    case 'too-large':
      return `한 변이 ${fmtCount(w.max)}px를 넘는 이미지는 Claude API가 받지 않아요. 먼저 줄여서 보내세요.`
    case 'many-images':
      return `한 요청에 ${w.count}장을 넘기면 장당 크기 한도가 더 엄격해져요. 문서는 각 변을 ${fmtCount(w.safePx)}px 이하로 줄이거나 한 요청을 ${w.count}장 이하로 나누라고 권합니다.`
    case 'too-many-items':
      return est.model.rule === 'gemini-res' && w.unit === '쪽'
        ? `Gemini는 PDF 한 파일에 ${fmtCount(w.max)}쪽까지예요. 파일을 나눠 보내세요.`
        : `${est.model.info.name}는 한 요청에 ${fmtCount(w.max)}${w.unit}까지예요. 나눠 보내세요.`
    case 'context':
      return `한 요청 입력(${fmtTok(est.perRequest)}토큰)이 컨텍스트 한도 ${fmtContext(w.limit)}를 넘어요. 나눠 보내야 합니다.`
  }
}

interface Props {
  value: MediaState
  onChange: (next: MediaState) => void
}

export default function MediaTokenPanel({ value, onChange }: Props) {
  const [optsOpen, setOptsOpen] = useState(false)
  const set = (patch: Partial<MediaState>) => onChange({ ...value, ...patch })

  const model = findMediaModel(value.modelId)
  const isImage = value.kind === 'image'
  const wIn = intOf(value.w)
  const hIn = intOf(value.h)
  const imagesIn = intOf(value.images)
  const pagesIn = intOf(value.pages)
  const callsIn = intOf(value.calls)
  const wBad = !inRange(wIn, PX_MAX)
  const hBad = !inRange(hIn, PX_MAX)
  const imagesBad = !inRange(imagesIn, IMAGES_MAX)
  const pagesBad = !inRange(pagesIn, PAGES_MAX)
  /* 호출 횟수는 텍스트 탭처럼 빈 값을 1회로 */
  const calls = inRange(callsIn, CALLS_MAX) ? callsIn : 1
  const inputBad = isImage ? wBad || hBad || imagesBad : pagesBad

  const input: MediaInput = { kind: value.kind, w: wIn, h: hIn, images: imagesIn, pages: pagesIn, calls }
  const est = inputBad ? null : estimateMedia(input, model)
  const rows = inputBad ? [] : MEDIA_MODELS.map((m) => estimateMedia(input, m))

  const what = isImage
    ? `이미지 ${wBad || hBad ? '크기 입력 필요' : fmtPx(wIn, hIn)}${imagesBad ? '' : ` × ${fmtCount(imagesIn)}장`}`
    : `PDF ${pagesBad ? '쪽수 입력 필요' : `${fmtCount(pagesIn)}쪽`}`

  return (
    <>
      <Disclaimer variant="default">
        이미지·PDF 토큰은 각 사 공식 문서의 규칙으로 셉니다({MEDIA_RULES_CHECKED} 확인). Claude PDF는 문서가 밝힌 쪽당 텍스트 토큰 범위({fmtTok(CLAUDE_PDF_TEXT_PER_PAGE.min)}~{fmtTok(CLAUDE_PDF_TEXT_PER_PAGE.max)})의 위쪽 끝에 쪽 이미지 상한({fmtTok(CLAUDE_PDF_IMAGE_PER_PAGE_MAX)})을 더한 넉넉한 값이고, Gemini는 문서 표의 media_resolution 기본값(대략값)이에요. OpenAI는 이미지 문서의 크기·배율 표에 {OPENAI_NAMES}가 아직 없어 넣지 않았습니다. 단가는 {PRICE_CHECKED}에 점검한 표준 단가, 원화는 1달러 {fmtCount(KRW_PER_USD)}원 고정 환율입니다.
      </Disclaimer>

      <div className={`ui-card ${s.card}`}>
        {/* 종류 */}
        <fieldset className={`ui-field ui-fieldset ${s.first}`}>
          <legend className="ui-label">무엇을 보내나요</legend>
          <div className="ui-seg" role="tablist" aria-label="파일 종류">
            {(['image', 'pdf'] as const).map((k) => (
              <button key={k} type="button" role="tab" id={`tc-kind-${k}`} aria-selected={value.kind === k} aria-controls="tc-media-input"
                onClick={() => set({ kind: k })}>{KIND_LABEL[k]}</button>
            ))}
          </div>
        </fieldset>

        <div id="tc-media-input" role="tabpanel" aria-labelledby={`tc-kind-${value.kind}`}>
          {isImage ? (
            <>
              <div className={s.row2}>
                <div className="ui-field">
                  <label className="ui-label" htmlFor="tc-img-w">가로</label>
                  <div className="ui-input ui-sm">
                    <input id="tc-img-w" type="text" inputMode="numeric" autoComplete="off" value={commaDisplay(value.w)}
                      aria-invalid={wBad || undefined}
                      onChange={(e) => set({ w: stripComma(e.target.value).slice(0, 6) })} />
                    <span className="ui-unit">px</span>
                  </div>
                </div>
                <div className="ui-field">
                  <label className="ui-label" htmlFor="tc-img-h">세로</label>
                  <div className="ui-input ui-sm">
                    <input id="tc-img-h" type="text" inputMode="numeric" autoComplete="off" value={commaDisplay(value.h)}
                      aria-invalid={hBad || undefined}
                      onChange={(e) => set({ h: stripComma(e.target.value).slice(0, 6) })} />
                    <span className="ui-unit">px</span>
                  </div>
                </div>
              </div>
              <div className={`ui-chips ${s.chips}`} role="group" aria-label="이미지 크기 예시">
                {SIZE_PRESETS.map((p) => (
                  <button key={p.id} type="button" className="ui-chip" aria-pressed={wIn === p.w && hIn === p.h}
                    title={p.note} onClick={() => set({ w: String(p.w), h: String(p.h) })}>{p.label}</button>
                ))}
              </div>
              <p className={`ui-helper ${wBad || hBad ? 'ui-err' : ''}`}>
                {wBad || hBad
                  ? `가로·세로를 1~${fmtCount(PX_MAX)}px로 넣어 주세요.`
                  : SIZE_PRESETS.find((p) => p.w === wIn && p.h === hIn)?.note ?? '원본 이미지의 픽셀 크기'}
              </p>

              <div className="ui-field">
                <label className="ui-label" htmlFor="tc-img-n">이미지 수 <span className="ui-hint">한 요청에</span></label>
                <div className="ui-input ui-sm">
                  <input id="tc-img-n" type="text" inputMode="numeric" autoComplete="off" value={commaDisplay(value.images)}
                    aria-invalid={imagesBad || undefined}
                    onChange={(e) => set({ images: stripComma(e.target.value).slice(0, 6) })} />
                  <span className="ui-unit">장</span>
                </div>
                <div className={`ui-chips ${s.chips}`} role="group" aria-label="이미지 수 빠른 선택">
                  {IMAGE_COUNT_PRESETS.map((n) => (
                    <button key={n} type="button" className="ui-chip" aria-pressed={imagesIn === n} onClick={() => set({ images: String(n) })}>{fmtCount(n)}장</button>
                  ))}
                </div>
                {imagesBad && <p className="ui-helper ui-err">1~{fmtCount(IMAGES_MAX)}장으로 넣어 주세요.</p>}
              </div>
            </>
          ) : (
            <div className="ui-field">
              <label className="ui-label" htmlFor="tc-pdf-pages">PDF 쪽수 <span className="ui-hint">한 요청에 PDF 하나</span></label>
              <div className="ui-input ui-sm">
                <input id="tc-pdf-pages" type="text" inputMode="numeric" autoComplete="off" value={commaDisplay(value.pages)}
                  aria-invalid={pagesBad || undefined}
                  onChange={(e) => set({ pages: stripComma(e.target.value).slice(0, 6) })} />
                <span className="ui-unit">쪽</span>
              </div>
              <div className={`ui-chips ${s.chips}`} role="group" aria-label="쪽수 빠른 선택">
                {PAGE_PRESETS.map((n) => (
                  <button key={n} type="button" className="ui-chip" aria-pressed={pagesIn === n} onClick={() => set({ pages: String(n) })}>{n}쪽</button>
                ))}
              </div>
              {pagesBad && <p className="ui-helper ui-err">1~{fmtCount(PAGES_MAX)}쪽으로 넣어 주세요.</p>}
            </div>
          )}
        </div>

        {/* 모델 */}
        <div className="ui-field">
          <label className="ui-label" htmlFor="tc-media-model">모델</label>
          <select id="tc-media-model" className={s.select} value={model.id} onChange={(e) => set({ modelId: e.target.value })}>
            {VENDORS.map((v) => (
              <optgroup key={v.label} label={v.label}>
                {MEDIA_MODELS.filter((m) => v.test(m.id)).map((m) => <option key={m.id} value={m.id}>{m.info.name}</option>)}
              </optgroup>
            ))}
          </select>
          <p className="ui-helper">
            {model.rule === 'gemini-res'
              ? <>media_resolution 기본값 — 이미지 장당 약 {fmtCount(GEMINI_MEDIA_DEFAULT.image)} · PDF 쪽당 약 {fmtCount(GEMINI_MEDIA_DEFAULT.pdf)} · 입력 {fmtRate(model.info.inputPricePerM)}/1M</>
              : (() => {
                  const t = CLAUDE_TIERS[model.rule === 'claude-high' ? 'high' : 'standard']
                  return <>{t.label} 등급 — 긴 변 {fmtCount(t.maxEdge)}px · {fmtCount(t.maxTokens)}토큰까지 · 입력 {fmtRate(model.info.inputPricePerM)}/1M</>
                })()}
          </p>
        </div>

        {/* 자주 안 바꾸는 값 */}
        <details className={`ui-opts ${s.opts}`} open={optsOpen} onToggle={(e) => setOptsOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">요청 횟수</span>
            <span className="ui-optsV"><b>{fmtCount(calls)}회</b> 같은 요청을 보낼 때</span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <div className="ui-field">
              <label className="ui-label" htmlFor="tc-media-calls">요청 횟수</label>
              <div className="ui-input ui-sm">
                <input id="tc-media-calls" type="text" inputMode="numeric" autoComplete="off" value={commaDisplay(value.calls)} placeholder="1"
                  onChange={(e) => set({ calls: stripComma(e.target.value).replace(/^0+/, '').slice(0, 8) })} />
                <span className="ui-unit">회</span>
              </div>
              <div className={`ui-chips ${s.chips}`} role="group" aria-label="요청 횟수 빠른 선택">
                {CALL_PRESETS.map((n) => (
                  <button key={n} type="button" className="ui-chip" aria-pressed={calls === n} onClick={() => set({ calls: String(n) })}>{fmtCount(n)}회</button>
                ))}
              </div>
              <p className="ui-helper">비워 두면 1회 · {fmtCount(CALLS_MAX)}회까지.{LONG_NOTE && ` 긴 입력 할증(${LONG_NOTE})은 한 요청 토큰으로 판단해요.`}</p>
            </div>
          </div>
        </details>
      </div>

      {/* 결과 */}
      <ResultBand>
        <div className={`${s.result} ui-receipt`} role="status">
          <p className={s.resultLabel}>{model.info.name} · {what}{est && calls > 1 ? ` × ${fmtCount(calls)}회` : ''}</p>
          {est ? (
            <>
              <p className={s.hero}>
                {est.upper && <span className={s.heroPre}>최대</span>}
                {est.approx && <span className={s.heroPre}>약</span>}
                <RollingNumber value={fmtTok(est.total)} /><span className={s.heroUnit}>토큰</span>
              </p>
              <p className={s.resultSub}>
                입력 비용 <strong>≈ {fmtKrw(est.costUsd)}</strong> ({fmtUsd(est.costUsd)}) · 입력 {fmtRate(est.inputPricePerM)}/1M
              </p>
              <dl className={s.rows}>
                {est.claude && (
                  <div>
                    <dt>처리 크기</dt>
                    <dd>
                      {est.claude.resized ? `${fmtPx(est.claude.size[0], est.claude.size[1])}로 줄임` : '줄이지 않음'}
                      <small>{est.claude.tier.label} 등급 · 긴 변 {fmtCount(est.claude.tier.maxEdge)}px · {fmtCount(est.claude.tier.maxTokens)}토큰까지</small>
                    </dd>
                  </div>
                )}
                <div>
                  <dt>{isImage ? '장당 토큰' : '쪽당 토큰'}</dt>
                  <dd>
                    {est.upper ? `최대 ${fmtTok(est.perItem)}` : fmtTok(est.perItem)}
                    <small>
                      {est.claude
                        ? `${est.claude.patches[0]} × ${est.claude.patches[1]} 패치(${CLAUDE_PATCH_PX}px 칸)`
                        : est.pdfTextRange
                          ? `텍스트 ${fmtTok(est.pdfTextRange.min)}~${fmtTok(est.pdfTextRange.max)}(보통) + 쪽 이미지 최대 ${fmtTok(CLAUDE_PDF_IMAGE_PER_PAGE_MAX)}`
                          : isImage
                            ? 'media_resolution 기본값 · 문서의 대략값(장당 최대)'
                            : 'media_resolution 기본값(대략값) · 내장 텍스트는 추가 토큰 없음'}
                    </small>
                  </dd>
                </div>
                <div>
                  <dt>한 요청 입력</dt>
                  <dd>
                    {fmtTok(est.perRequest)}토큰
                    <small>컨텍스트 {fmtContext(model.info.contextWindow)}의 {pctOf(est.perRequest, model.info.contextWindow)}</small>
                  </dd>
                </div>
              </dl>
              {est.warnings.map((w) => (
                <p key={w.code} className={`${s.note} ${w.code === 'many-images' ? s.warn : s.danger}`}>{warningText(w, est)}</p>
              ))}
              <p className={s.note}>
                이미지·PDF 몫만 셉니다 — 같이 보내는 질문 글과 답변(출력) 토큰은 따로예요.
                {est.upper ? ' 쪽마다 글 양이 달라 실제로는 이보다 적게 나오는 경우가 많아요. 정확한 값은 토큰 세기(count_tokens) API로 확인하세요.' : ''}
              </p>
            </>
          ) : (
            <p className={s.empty}>{isImage ? '가로·세로와 이미지 수를 넣으면 토큰과 비용이 나와요.' : '쪽수를 넣으면 토큰과 비용이 나와요.'}</p>
          )}
        </div>
      </ResultBand>

      {/* 모델별 비교 */}
      {rows.length > 0 && (
        <div className={`ui-card ${s.compare}`}>
          <p className={s.compareHead}>
            모델별 비교 <span className={s.compareHint}>{what}{calls > 1 ? ` × ${fmtCount(calls)}회` : ''}</span>
          </p>
          <div className={s.tableScroll}>
            <table className={s.cmpTable}>
              <thead>
                <tr>
                  <th scope="col">모델</th>
                  <th scope="col" className={s.r}>{isImage ? '장당' : '쪽당'}</th>
                  <th scope="col" className={s.r}>합계 토큰</th>
                  <th scope="col" className={s.r}>입력 비용</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.model.id} className={r.model.id === model.id ? s.rowOn : undefined}>
                    <th scope="row">{r.model.info.name}</th>
                    <td className={s.r}>{r.upper ? `≤${fmtTok(r.perItem)}` : fmtTok(r.perItem)}{r.approx ? <span className={s.mutedCell}> 약</span> : null}</td>
                    <td className={s.r}>{fmtTok(r.total)}</td>
                    <td className={s.r}>
                      {fmtKrw(r.costUsd)}
                      {r.warnings.some((w) => w.code !== 'many-images') && <span className={s.flag}> 한도 초과</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={s.cmpNote}>
            Claude PDF(≤)는 넉넉히 잡은 위쪽 끝, Gemini(약)는 문서 표의 media_resolution 기본값이에요. 한도 초과 줄은 한 요청으로는 보낼 수 없는 양입니다.
          </p>
        </div>
      )}
    </>
  )
}
