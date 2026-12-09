'use client'
/* 분유 수유량 계산기 — 몸무게·월령·하루 횟수(+ 분유통 표기) → 하루 수유량 범위·1회 양·이 시기 수유
   ─ 계산·문구는 formulaFeedingUtils(값은 lib/infantFeeding). 생일 입력의 '오늘'은 useToday(buildDate) — SSG·하이드레이션은 빌드 날짜,
     마운트 뒤 기기 날짜로 다시 센다. 처음 그림은 개월 입력(오늘과 무관)이라 서버·브라우저가 같다.
   ─ 하루 횟수는 손으로 바꾸기 전까지 월령의 기본값을 따른다(feedsTouched). */
/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'
import { useToday } from '@/components/useToday'
import { FORMULA_DAILY_MAX_ML, FORMULA_DAILY_MAX_OZ, kgToLb, mlToOz } from '@/lib/infantFeeding'
import {
  AGE_MODES, AGE_MODE_LABEL, DEFAULT_INPUTS, FEEDS_MAX, FEEDS_MIN, WEIGHT_MAX_KG, WEIGHT_MIN_KG, SCOOP_MAX_ML, SCOOP_MIN_ML,
  ageSummary, calcFeeding, convertAge, fmtMl, fmtOz, loadInputs, parseScoopMl, parseWeight, rangeText, resolveAge, saveInputs,
  scoopPlan, stageFor, stageGuide, RULE_TEXT,
  type AgeMode, type AgeReason, type FeedInputs,
} from './formulaFeedingUtils'
import s from './formula-feeding.module.css'

const AGE_ERROR: Record<AgeReason, (mode: AgeMode) => string> = {
  empty: m => (m === 'birth' ? '아기 생일을 고르세요.' : m === 'months' ? '몇 개월인지 넣으세요.' : '몇 주인지 넣으세요.'),
  invalid: m => (m === 'birth' ? '날짜를 다시 확인해 주세요.' : '0 이상의 정수로 넣어 주세요.'),
  future: () => '오늘보다 늦은 날이에요. 생일을 다시 확인해 주세요.',
  over: () => '이 계산기는 돌 전(0~11개월) 아기용이에요.',
  monthsZero: () => '1개월이 안 됐으면 주나 생일로 넣어 주세요 — 첫 주에는 1회 양의 상한이 따로 있어요.',
  weeksZero: () => '생후 1주가 안 됐으면 생일로 넣어 주세요 — 첫 하루이틀과 그 뒤의 1회 양이 달라요.',
}

/** 온스 소수 한 자리(끝 0 유지) — 결과의 '약 27.6~32.0온스' */
const ozFixed1 = (oz: number) => oz.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export default function FormulaFeedingClient({ buildDate }: { buildDate: string }) {
  const today = useToday(buildDate)
  const [inp, setInp] = useState<FeedInputs>(DEFAULT_INPUTS)
  const [loaded, setLoaded] = useState(false)
  const [optsOpen, setOptsOpen] = useState(false)
  const [feedsDraft, setFeedsDraft] = useState<string | null>(null)
  const tabRefs = useRef<Record<AgeMode, HTMLButtonElement | null>>({ birth: null, months: null, weeks: null })

  // 저장값 되살리기(마운트 뒤 한 번) — 분유통 표기를 넣어 둔 사람은 접힌 칸을 연 채로
  useEffect(() => {
    const saved = loadInputs()
    if (saved) {
      setInp(saved)
      if (saved.scoopMl) setOptsOpen(true)
    }
    setLoaded(true)
  }, [])
  useEffect(() => { if (loaded) saveInputs(inp) }, [inp, loaded])

  const set = (patch: Partial<FeedInputs>) => setInp(p => ({ ...p, ...patch }))

  const ageRes = useMemo(
    () => resolveAge(inp.mode, { birth: inp.birth, months: inp.months, weeks: inp.weeks }, today),
    [inp.mode, inp.birth, inp.months, inp.weeks, today],
  )
  const stage = ageRes.ok ? stageFor(ageRes.age) : null
  const feeds = !inp.feedsTouched && stage ? stage.defaultFeeds : inp.feeds
  const kg = parseWeight(inp.weight)
  const result = stage && kg !== null ? calcFeeding(kg, stage, feeds) : null
  const guide = result ? stageGuide(result.stage, result.kg) : null
  const scoopMl = parseScoopMl(inp.scoopMl)
  const scoops = result && scoopMl !== null ? scoopPlan(result.perFeedMl, scoopMl) : null

  const switchMode = (to: AgeMode) => {
    if (to === inp.mode) return
    setInp(p => ({ ...p, ...convertAge(p.mode, to, { birth: p.birth, months: p.months, weeks: p.weeks }, today), mode: to }))
  }
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = AGE_MODES.indexOf(inp.mode)
    const next = e.key === 'ArrowRight' ? AGE_MODES[(i + 1) % AGE_MODES.length]
      : e.key === 'ArrowLeft' ? AGE_MODES[(i + AGE_MODES.length - 1) % AGE_MODES.length]
        : e.key === 'Home' ? AGE_MODES[0] : e.key === 'End' ? AGE_MODES[AGE_MODES.length - 1] : null
    if (!next) return
    e.preventDefault()
    switchMode(next)
    tabRefs.current[next]?.focus()
  }

  const setFeeds = (n: number) => set({ feeds: Math.min(FEEDS_MAX, Math.max(FEEDS_MIN, n)), feedsTouched: true })

  const weightErr = inp.weight.trim() !== '' && kg === null
  const ageInputId = `ff-age-${inp.mode}`
  const daily = result?.dailyMl
  const per = result?.perFeedMl
  const dailyText = daily ? rangeText(daily[0], daily[1]) : ''

  return (
    <>
      <div className={`ui-card ${s.card}`}>
        {/* 몸무게 */}
        <div className={s.field}>
          <label className="ui-label" htmlFor="ff-weight">아기 몸무게</label>
          <div className="ui-input">
            <input id="ff-weight" type="text" inputMode="decimal" autoComplete="off" placeholder="예: 5.2"
              aria-invalid={weightErr || undefined} aria-describedby="ff-weight-help"
              value={inp.weight}
              onChange={e => set({ weight: e.target.value.replace(/[^0-9.]/g, '').slice(0, 5) })} />
            <span className="ui-unit">kg</span>
          </div>
          <p id="ff-weight-help" className={`ui-helper ${weightErr ? 'ui-err' : ''}`}>
            {weightErr
              ? `${WEIGHT_MIN_KG}~${WEIGHT_MAX_KG} kg 사이로 넣어 주세요.`
              : kg !== null ? `약 ${kgToLb(kg).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}파운드 · AAP 기준 계산에 쓰는 값` : '최근에 잰 몸무게를 넣으세요.'}
          </p>
        </div>

        {/* 월령 */}
        <div className={s.field}>
          <div className={s.ageHead}>
            <label className="ui-label" htmlFor={ageInputId}>아기 월령</label>
            <div className={`ui-seg ${s.seg}`} role="tablist" aria-label="월령 넣는 방식">
              {AGE_MODES.map(m => (
                <button key={m} type="button" role="tab" id={`ff-tab-${m}`}
                  aria-selected={inp.mode === m} aria-controls="ff-age-panel" tabIndex={inp.mode === m ? 0 : -1}
                  ref={el => { tabRefs.current[m] = el }}
                  onClick={() => switchMode(m)} onKeyDown={onTabKey}>
                  {AGE_MODE_LABEL[m]}
                </button>
              ))}
            </div>
          </div>
          <div role="tabpanel" id="ff-age-panel" aria-labelledby={`ff-tab-${inp.mode}`}>
            {inp.mode === 'birth' ? (
              <div className="ui-input ui-text">
                <input id={ageInputId} type="date" max={today} aria-describedby="ff-age-help"
                  aria-invalid={(!ageRes.ok && ageRes.reason !== 'empty') || undefined}
                  value={inp.birth} onChange={e => set({ birth: e.target.value })} />
              </div>
            ) : (
              <div className="ui-input">
                <input id={ageInputId} type="text" inputMode="numeric" autoComplete="off"
                  placeholder={inp.mode === 'months' ? '예: 2' : '예: 9'} aria-describedby="ff-age-help"
                  aria-invalid={(!ageRes.ok && ageRes.reason !== 'empty') || undefined}
                  value={inp.mode === 'months' ? inp.months : inp.weeks}
                  onChange={e => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 2)
                    set(inp.mode === 'months' ? { months: v } : { weeks: v })
                  }} />
                <span className="ui-unit">{inp.mode === 'months' ? '개월' : '주'}</span>
              </div>
            )}
            <p id="ff-age-help" className={`ui-helper ${!ageRes.ok && ageRes.reason !== 'empty' ? 'ui-err' : ''}`}>
              {ageRes.ok
                ? <>{ageSummary(ageRes.age)} · <strong>{stage?.label}</strong> 기준</>
                : AGE_ERROR[ageRes.reason](inp.mode)}
            </p>
          </div>
        </div>

        {/* 하루 수유 횟수 */}
        <div className={s.field}>
          <label className="ui-label" htmlFor="ff-feeds">하루 수유 횟수</label>
          <div className={s.stepper}>
            <button type="button" className={s.stepBtn} aria-label="하루 수유 횟수 1번 줄이기"
              onClick={() => setFeeds(feeds - 1)} disabled={feeds <= FEEDS_MIN}>
              <UiIcon name="minus" size={20} />
            </button>
            <div className={s.stepMid}>
              <input id="ff-feeds" className={s.stepInput} type="text" inputMode="numeric" autoComplete="off"
                aria-describedby="ff-feeds-help"
                value={feedsDraft ?? String(feeds)}
                onChange={e => {
                  const t = e.target.value.replace(/\D/g, '').slice(0, 2)
                  setFeedsDraft(t)
                  const v = parseInt(t, 10)
                  if (v >= FEEDS_MIN && v <= FEEDS_MAX) setFeeds(v)
                }}
                onBlur={() => setFeedsDraft(null)} />
              <span className={s.stepUnit}>번</span>
            </div>
            <button type="button" className={s.stepBtn} aria-label="하루 수유 횟수 1번 늘리기"
              onClick={() => setFeeds(feeds + 1)} disabled={feeds >= FEEDS_MAX}>
              <UiIcon name="plus" size={20} />
            </button>
          </div>
          <p id="ff-feeds-help" className="ui-helper">
            {stage ? (
              inp.feedsTouched && inp.feeds !== stage.defaultFeeds ? (
                <>이 월령 기본은 <strong>{stage.defaultFeeds}번</strong>이에요.{' '}
                  <button type="button" className={s.linkBtn} onClick={() => set({ feedsTouched: false, feeds: stage.defaultFeeds })}>
                    기본 {stage.defaultFeeds}번으로
                  </button>
                </>
              ) : <>이 월령 기본 <strong>{stage.defaultFeeds}번</strong> — 바꾸면 1회 양이 다시 나뉘어요.</>
            ) : `${FEEDS_MIN}~${FEEDS_MAX}번 사이로 고를 수 있어요.`}
          </p>
        </div>

        {/* 분유통 표기(선택) */}
        <details className={`ui-opts ${s.opts}`} open={optsOpen} onToggle={e => setOptsOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">분유 스푼 수</span>
            <span className="ui-optsV">
              {scoopMl !== null ? <>분유통 표기 물 <b>{scoopMl.toLocaleString('ko-KR')} mL</b>에 1스푼</> : <>분유통 표기를 넣으면 1회 스푼 수</>}
            </span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <label className={`ui-label ${s.optLabel}`} htmlFor="ff-scoop">분유통 표기 — 물 몇 mL에 1스푼인가요?</label>
            <div className="ui-input ui-sm">
              <span className={s.pre} aria-hidden="true">물</span>
              <input id="ff-scoop" type="text" inputMode="decimal" autoComplete="off" placeholder="통에 적힌 값"
                aria-describedby="ff-scoop-help"
                aria-invalid={(inp.scoopMl.trim() !== '' && scoopMl === null) || undefined}
                value={inp.scoopMl}
                onChange={e => set({ scoopMl: e.target.value.replace(/[^0-9.]/g, '').slice(0, 5) })} />
              <span className="ui-unit">mL에 1스푼</span>
            </div>
            <p id="ff-scoop-help" className={`ui-helper ${inp.scoopMl.trim() !== '' && scoopMl === null ? 'ui-err' : ''}`}>
              {inp.scoopMl.trim() !== '' && scoopMl === null
                ? `${SCOOP_MIN_ML}~${SCOOP_MAX_ML} mL 사이로 넣어 주세요.`
                : '제품마다 다르니 지금 먹이는 분유통의 설명을 그대로 옮기세요. 계산기는 1회 양을 물 양으로 보고 나눕니다.'}
            </p>
          </div>
        </details>
      </div>

      <ResultBand>
        <div className={`${s.receipt} ui-receipt`} role="status">
          {/* '하루 수유량'만 따로 — 레일 미니 결과·보관함이 숫자 없는 짧은 글자를 결과 이름으로 읽는다(resultProbe) */}
          <p className={s.rLabel}>
            <span>하루 수유량</span>{result ? <> · 하루 {result.feeds}번 기준</> : null}
          </p>
          {result && daily && per ? (
            <>
              <p className={s.hero} data-result-value="">
                <RollingNumber value={dailyText} /><span className={s.heroUnit}>mL</span>
              </p>
              <p className={s.heroSub}>
                약 {rangeText(mlToOz(daily[0]), mlToOz(daily[1]), ozFixed1)}온스
                {' '}· 1회 <strong>{rangeText(per[0], per[1])} mL</strong>
              </p>

              <dl className={s.rows}>
                <div className={s.row}>
                  <dt>1회 양 ({result.feeds}번)</dt>
                  <dd><b>{rangeText(per[0], per[1])} mL</b><span className={s.rowSub}>약 {rangeText(mlToOz(per[0]), mlToOz(per[1]), ozFixed1)}온스</span></dd>
                </div>
                <div className={s.row}>
                  <dt>몸무게로 본 하루</dt>
                  <dd>
                    {result.weightMl !== null
                      ? <><b>{fmtMl(result.weightMl)} mL</b><span className={s.rowSub}>{result.kg.toLocaleString('ko-KR')} kg × {RULE_TEXT.mlPerKg} mL</span></>
                      : <span className={s.rowSub}>{result.stage.id === 'm8' ? '이유식과 함께 먹는 시기라 쓰지 않음' : '첫 주라 쓰지 않음'}</span>}
                  </dd>
                </div>
                <div className={s.row}>
                  <dt>월령으로 본 하루</dt>
                  <dd>
                    <b>{rangeText(result.ageMl[0], result.ageMl[1])} mL</b>
                    <span className={s.rowSub}>1회 {rangeText(result.stage.perFeedOz[0], result.stage.perFeedOz[1], fmtOz)}온스 × {result.feeds}번</span>
                  </dd>
                </div>
                <div className={s.row}>
                  <dt>하루 최대</dt>
                  <dd><b>{fmtMl(FORMULA_DAILY_MAX_ML)} mL</b><span className={s.rowSub}>{FORMULA_DAILY_MAX_OZ}온스</span></dd>
                </div>
                {scoops && scoopMl !== null && (
                  <div className={s.row}>
                    <dt>분유 스푼(1회)</dt>
                    <dd>
                      <b className={s.scoopVal}>{scoops.options.map(o => `${o.scoops}스푼 · 물 ${o.waterMl.toLocaleString('ko-KR')} mL`).join(' 또는 ')}</b>
                      <span className={s.rowSub}>
                        {scoops.fits ? `1회 양 안에서 온 스푼으로` : `1회 양 범위에 딱 맞는 온 스푼이 없어 가까운 양`} · 계산상 {rangeText(scoops.exact[0], scoops.exact[1], x => x.toLocaleString('ko-KR', { maximumFractionDigits: 1 }))}스푼
                      </span>
                    </dd>
                  </div>
                )}
              </dl>

              {(result.capped || result.overCap || !result.stage.useWeightRule) && (
                <ul className={s.flags}>
                  {result.overCap && (
                    <li>하루 {result.feeds}번이면 이 월령의 1회 양만으로도 하루 최대({FORMULA_DAILY_MAX_OZ}온스)를 넘어요. AAP는 하루 {FORMULA_DAILY_MAX_OZ}온스 넘게 먹으려 하면 소아청소년과와 이유식 시작을 상의하라고 안내해요.</li>
                  )}
                  {result.capped && !result.overCap && <li>위 끝은 하루 최대 {FORMULA_DAILY_MAX_OZ}온스(약 {fmtMl(FORMULA_DAILY_MAX_ML)} mL)에서 끊었어요.</li>}
                  {!result.stage.useWeightRule && result.stage.id !== 'm8' && <li>생후 첫 주에는 몸무게 어림 대신 1회 양의 상한을 따라요.</li>}
                  {result.stage.id === 'm8' && <li>8개월부터는 몸무게 어림 대신 AAP 8~12개월 예시 식단의 1회 양을 써요.</li>}
                </ul>
              )}
              <p className={s.note}>아기마다 먹는 양이 달라요. 배고픔·배부름 신호를 먼저 보고, 늘 더 먹으려 하거나 덜 먹으면 소아청소년과와 상의하세요.</p>
            </>
          ) : (
            <p className={s.empty}>몸무게와 월령을 넣으면 하루 수유량 범위와 1회 양을 계산해요.</p>
          )}
        </div>

        {result && guide && (
          <section className={s.guideCard} aria-labelledby="ff-guide-h">
            <p id="ff-guide-h" className={s.guideH}>
              <span>{result.stage.label}</span> 수유 흐름
            </p>
            <p className={s.rhythm}>{guide.rhythm}</p>
            <ul className={s.guideList}>
              <li>1회 양: {result.stage.perFeedBasis}.</li>
              {guide.notes.map(n => <li key={n}>{n}</li>)}
              <li>기본 횟수 {result.stage.defaultFeeds}번: {result.stage.feedsBasis}.</li>
            </ul>
          </section>
        )}
      </ResultBand>
    </>
  )
}
