'use client'
/* 반려동물 예방접종 일정 계산기 — 입력 카드 1장(종류·생일·이미 맞은 종합백신) + 접는 세부(간격·광견병 기록·생활 환경)
   → 결과 띠(다음 접종 D-day + 날짜표 + 캘린더 파일) → 생활에 따라 상의할 백신.
   계산은 petVaccineData.planVaccines(순수 함수, 페이지 해설·검산과 같은 함수). 오늘은 useToday(buildDate) — SSG·하이드레이션은
   빌드 날짜, 그 뒤 기기 날짜로 다시 그린다. 입력은 이 기기에만 저장(youtil:pet-vaccine:input-v1). */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import styles from './pet-vaccine.module.css'
import ResultBand from '@/components/ResultBand'
import RollingNumber from '@/components/RollingNumber'
import UiIcon from '@/components/UiIcon'
import { useToday } from '@/components/useToday'
import {
  planVaccines, estimateBirth, adviceFor, buildIcs, fmtDate, ddayText, parseYmd, addDays, ymd,
  INTERVALS, DEFAULT_INTERVAL, SPECIES_LABEL, LIFESTYLE_LABEL, CLASS_LABEL, ERROR_TEXT, ICS_FILE_NAME, RABIES_LAW,
  type Species, type IntervalWeeks, type Lifestyle, type AgeUnit, type VaccineError,
} from './petVaccineData'

const STORAGE_KEY = 'youtil:pet-vaccine:input-v1'
const COUNTS = [0, 1, 2, 3, 4, 5] as const
const SPECIES: Species[] = ['dog', 'cat']
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const isDate = (v: unknown): v is string => typeof v === 'string' && DATE_RE.test(v) && parseYmd(v) !== null

export default function PetVaccineClient({ buildDate }: { buildDate: string }) {
  const today = useToday(buildDate)
  const [species, setSpecies] = useState<Species>('dog')
  /* 기본 예시: 빌드 날 기준 생후 8주 강아지(첫 화면에 일정이 바로 보이게) */
  const [birth, setBirth] = useState(() => ymd(addDays(parseYmd(buildDate) ?? new Date(2026, 11, 9), -56)))
  const [unknownBirth, setUnknownBirth] = useState(false)
  const [adopt, setAdopt] = useState(buildDate)
  const [estAge, setEstAge] = useState('8')
  const [estUnit, setEstUnit] = useState<AgeUnit>('week')
  const [coreGiven, setCoreGiven] = useState(0)
  const [coreLast, setCoreLast] = useState('')
  const [rabiesGiven, setRabiesGiven] = useState(false)
  const [rabiesLast, setRabiesLast] = useState('')
  const [interval, setIntervalWeeks] = useState<IntervalWeeks>(DEFAULT_INTERVAL)
  const [life, setLife] = useState<Lifestyle>('none')
  const [optsOpen, setOptsOpen] = useState(false)
  const [icsMsg, setIcsMsg] = useState<'idle' | 'ok' | 'fail'>('idle')
  const icsTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const countRefs = useRef<(HTMLButtonElement | null)[]>([])
  const speciesRefs = useRef<(HTMLButtonElement | null)[]>([])
  const loaded = useRef(false)

  /* localStorage 복원 — 값마다 검증(무검증 as 금지) */
  useEffect(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null
      if (raw) {
        const j: unknown = JSON.parse(raw)
        if (j && typeof j === 'object') {
          const o = j as Record<string, unknown>
          /* eslint-disable react-hooks/set-state-in-effect -- 마운트 1회 localStorage 복원 */
          if (o.species === 'dog' || o.species === 'cat') setSpecies(o.species)
          if (isDate(o.birth)) setBirth(o.birth)
          if (typeof o.unknownBirth === 'boolean') setUnknownBirth(o.unknownBirth)
          if (isDate(o.adopt)) setAdopt(o.adopt)
          if (typeof o.estAge === 'string' && /^\d{1,4}$/.test(o.estAge)) setEstAge(o.estAge)
          if (o.estUnit === 'week' || o.estUnit === 'month') setEstUnit(o.estUnit)
          if (typeof o.coreGiven === 'number' && COUNTS.includes(o.coreGiven as (typeof COUNTS)[number])) setCoreGiven(o.coreGiven)
          if (isDate(o.coreLast)) setCoreLast(o.coreLast)
          if (typeof o.rabiesGiven === 'boolean') setRabiesGiven(o.rabiesGiven)
          if (isDate(o.rabiesLast)) setRabiesLast(o.rabiesLast)
          const iv = o.interval
          if (iv === 2 || iv === 3 || iv === 4) setIntervalWeeks(iv)
          if (o.life === 'none' || o.life === 'indoor' || o.life === 'social') setLife(o.life)
          /* 세부 조건이 기본값과 다르면 펼친 채로 */
          if ((iv === 2 || iv === 4) || o.rabiesGiven === true || o.life === 'indoor' || o.life === 'social') setOptsOpen(true)
          /* eslint-enable react-hooks/set-state-in-effect */
        }
      }
    } catch { /* 저장소를 못 쓰면 기본값 */ }
    loaded.current = true
  }, [])
  useEffect(() => {
    if (!loaded.current) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ species, birth, unknownBirth, adopt, estAge, estUnit, coreGiven, coreLast, rabiesGiven, rabiesLast, interval, life }))
    } catch { /* 저장 실패는 무시 */ }
  }, [species, birth, unknownBirth, adopt, estAge, estUnit, coreGiven, coreLast, rabiesGiven, rabiesLast, interval, life])
  useEffect(() => () => { if (icsTimer.current) clearTimeout(icsTimer.current) }, [])

  const estNum = estAge === '' ? NaN : Number(estAge)
  const effBirth = unknownBirth ? (estimateBirth(adopt, estNum, estUnit) ?? '') : birth
  const plan = useMemo(() => planVaccines({
    species, birth: effBirth, coreGiven, coreLast: coreGiven > 0 ? coreLast : '',
    rabiesLast: rabiesGiven ? rabiesLast : '', interval, today,
  }), [species, effBirth, coreGiven, coreLast, rabiesGiven, rabiesLast, interval, today])
  const err: VaccineError | null = plan.ok ? null : plan.error
  /* 광견병을 '맞았다'고 했지만 날짜가 비었으면 기록 없음으로 계산하고 알려 준다 */
  const rabiesMissing = rabiesGiven && !rabiesLast
  const advice = useMemo(() => adviceFor(species, life), [species, life])

  function onSpeciesKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const i = SPECIES.indexOf(species)
    const ni = (i + (e.key === 'ArrowRight' ? 1 : -1) + SPECIES.length) % SPECIES.length
    setSpecies(SPECIES[ni])
    speciesRefs.current[ni]?.focus()
  }
  function onCountKey(e: KeyboardEvent<HTMLButtonElement>) {
    const i = COUNTS.indexOf(coreGiven as (typeof COUNTS)[number])
    let ni = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') ni = Math.min(COUNTS.length - 1, i + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ni = Math.max(0, i - 1)
    else return
    e.preventDefault()
    setCoreGiven(COUNTS[ni])
    countRefs.current[ni]?.focus()
  }

  function downloadIcs() {
    if (!plan.ok) return
    let ok = false
    try {
      const blob = new Blob([buildIcs(plan, new Date())], { type: 'text/calendar;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = ICS_FILE_NAME
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1500)
      ok = true
    } catch { ok = false }
    setIcsMsg(ok ? 'ok' : 'fail')
    if (icsTimer.current) clearTimeout(icsTimer.current)
    icsTimer.current = setTimeout(() => setIcsMsg('idle'), 1500)
  }

  const lifeLabels = LIFESTYLE_LABEL[species]
  const who = SPECIES_LABEL[species]

  return (
    <div className={styles.wrap}>
      <div className={`ui-card ${styles.card}`} id="pv-form">
        <div className="ui-seg" role="tablist" aria-label="반려동물 종류">
          {SPECIES.map((sp, i) => (
            <button key={sp} type="button" role="tab" aria-selected={species === sp} aria-controls="pv-form"
              tabIndex={species === sp ? 0 : -1} ref={el => { speciesRefs.current[i] = el }}
              onClick={() => setSpecies(sp)} onKeyDown={onSpeciesKey}>{SPECIES_LABEL[sp]}</button>
          ))}
        </div>

        {/* 생일 — 모르면 데려온 날 + 그때 나이(추정) */}
        <div className="ui-field">
          <div className={styles.labelRow}>
            {unknownBirth
              ? <span className="ui-label" id="pv-est-head">데려온 날과 그때 나이</span>
              : <label className="ui-label" htmlFor="pv-birth">생일</label>}
            <button type="button" className={styles.linkBtn} aria-pressed={unknownBirth}
              onClick={() => setUnknownBirth(v => !v)}>{unknownBirth ? '생일을 알아요' : '생일을 몰라요'}</button>
          </div>
          {unknownBirth ? (
            <div className={styles.estRow} role="group" aria-labelledby="pv-est-head">
              <div className={styles.estDate}>
                <label className={styles.subLabel} htmlFor="pv-adopt">데려온 날</label>
                <div className="ui-input ui-text ui-sm">
                  <input id="pv-adopt" type="date" value={adopt} max={today} onChange={e => setAdopt(e.target.value)}
                    aria-invalid={err === 'birth' || err === 'future-birth' || undefined} />
                </div>
              </div>
              <div className={styles.estAge}>
                <label className={styles.subLabel} htmlFor="pv-est">그때 나이(추정)</label>
                <div className={styles.ageLine}>
                  <div className={`ui-input ui-sm ${styles.ageInput}`}>
                    <input id="pv-est" type="text" inputMode="numeric" autoComplete="off" value={estAge}
                      onChange={e => setEstAge(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      aria-invalid={err === 'birth' || err === 'too-old' || undefined} />
                    <span className="ui-unit">{estUnit === 'week' ? '주' : '개월'}</span>
                  </div>
                  <div className={styles.unitChips} role="group" aria-label="나이 단위">
                    {(['week', 'month'] as AgeUnit[]).map(u => (
                      <button key={u} type="button" className="ui-chip" aria-pressed={estUnit === u} onClick={() => setEstUnit(u)}>{u === 'week' ? '주' : '개월'}</button>
                    ))}
                  </div>
                </div>
              </div>
              {effBirth && plan.ok && <p className="ui-helper">추정 생일 <strong>{fmtDate(effBirth)}</strong> · 오늘 {plan.ageTextToday}</p>}
            </div>
          ) : (
            <>
              <div className="ui-input ui-text">
                <input id="pv-birth" type="date" value={birth} max={today} onChange={e => setBirth(e.target.value)}
                  aria-invalid={err === 'birth' || err === 'future-birth' || err === 'too-old' || undefined} aria-describedby="pv-birth-help" />
              </div>
              <p className="ui-helper" id="pv-birth-help">{plan.ok ? `오늘 ${plan.ageTextToday}` : '태어난 날을 고르세요'}</p>
            </>
          )}
          {(err === 'birth' || err === 'future-birth' || err === 'too-old') && <p className="ui-helper ui-err" role="alert">{ERROR_TEXT[err]}</p>}
        </div>

        {/* 이미 맞은 종합백신 */}
        <div className="ui-field">
          <div className="ui-label"><span id="pv-count-label">이미 맞은 종합백신</span><span className="ui-hint">병원 수첩 기준</span></div>
          <div className="ui-numgrid" role="radiogroup" aria-labelledby="pv-count-label">
            {COUNTS.map((c, i) => (
              <button key={c} type="button" role="radio" aria-checked={coreGiven === c} tabIndex={coreGiven === c ? 0 : -1}
                ref={el => { countRefs.current[i] = el }} onClick={() => setCoreGiven(c)} onKeyDown={onCountKey}>
                {c === 0 ? '없음' : c === 5 ? '5회+' : `${c}회`}
              </button>
            ))}
          </div>
          {coreGiven > 0 && (
            <div className={styles.subField}>
              <label className={styles.subLabel} htmlFor="pv-core-last">마지막으로 맞은 날</label>
              <div className="ui-input ui-text ui-sm">
                <input id="pv-core-last" type="date" value={coreLast} min={effBirth || undefined} max={today}
                  onChange={e => setCoreLast(e.target.value)} aria-invalid={err === 'core-last' || err === 'core-last-range' || undefined} />
              </div>
              {(err === 'core-last' || err === 'core-last-range') && <p className="ui-helper ui-err" role="alert">{ERROR_TEXT[err]}</p>}
            </div>
          )}
        </div>

        <details className={`ui-opts ${styles.opts}`} open={optsOpen} onToggle={e => setOptsOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">세부 조건</span>
            <span className="ui-optsV">
              간격 <b>{interval}주</b> · 광견병 <b>{rabiesGiven && rabiesLast ? fmtDate(rabiesLast).slice(0, 10) : '기록 없음'}</b> · 생활 <b>{life === 'none' ? '고르지 않음' : lifeLabels[life]}</b>
            </span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <div className="ui-field">
              <div className="ui-label"><span id="pv-int-label">종합백신 간격</span><span className="ui-hint">WSAVA 2~4주</span></div>
              <div className="ui-chips" role="group" aria-labelledby="pv-int-label">
                {INTERVALS.map(iv => (
                  <button key={iv} type="button" className="ui-chip" aria-pressed={interval === iv} onClick={() => setIntervalWeeks(iv)}>{iv}주</button>
                ))}
              </div>
              <p className="ui-helper">동물병원에서 정한 간격이 있으면 그 간격으로 맞추세요.</p>
            </div>
            <div className="ui-field">
              <div className="ui-label"><span id="pv-rab-label">광견병</span></div>
              <div className="ui-chips" role="group" aria-labelledby="pv-rab-label">
                <button type="button" className="ui-chip" aria-pressed={!rabiesGiven} onClick={() => setRabiesGiven(false)}>아직 안 맞음</button>
                <button type="button" className="ui-chip" aria-pressed={rabiesGiven} onClick={() => setRabiesGiven(true)}>맞은 적 있음</button>
              </div>
              {rabiesGiven && (
                <div className={styles.subField}>
                  <label className={styles.subLabel} htmlFor="pv-rab-last">마지막 광견병 접종일</label>
                  <div className="ui-input ui-text ui-sm">
                    <input id="pv-rab-last" type="date" value={rabiesLast} min={effBirth || undefined} max={today}
                      onChange={e => setRabiesLast(e.target.value)} aria-invalid={err === 'rabies-last-range' || undefined} />
                  </div>
                  {err === 'rabies-last-range' && <p className="ui-helper ui-err" role="alert">{ERROR_TEXT[err]}</p>}
                  {rabiesMissing && <p className="ui-helper">날짜를 넣기 전에는 &lsquo;아직 안 맞음&rsquo;으로 계산합니다.</p>}
                </div>
              )}
            </div>
            <div className="ui-field">
              <div className="ui-label"><span id="pv-life-label">생활 환경</span><span className="ui-hint">상의할 백신 문구만 바뀝니다</span></div>
              <div className="ui-chips" role="group" aria-labelledby="pv-life-label">
                {(['indoor', 'social'] as const).map(l => (
                  <button key={l} type="button" className="ui-chip" aria-pressed={life === l} onClick={() => setLife(life === l ? 'none' : l)}>{lifeLabels[l]}</button>
                ))}
              </div>
            </div>
          </div>
        </details>
      </div>

      {plan.ok && (
        <ResultBand>
          <div className={`ui-receipt ${styles.receipt}`}>
            <div className={styles.heroBox} role="status" data-result-label={`다음 접종 · ${plan.next.title}`}>
              <p className={styles.rLabel}>{who} · 오늘 {plan.ageTextToday}</p>
              <p className={styles.rTitle}>다음 접종 <b>{plan.next.title}</b></p>
              <p className={styles.hero} data-result-value=""><RollingNumber value={ddayText(plan.next.dday)} /></p>
              <p className={styles.heroSub}>
                {fmtDate(plan.next.date)} · {plan.next.ageText}{plan.next.dday === 0 ? ' · 오늘 맞힐 수 있어요' : ''}
              </p>
              {plan.next.overdue && (
                <p className={styles.overdue}>
                  <UiIcon name="alert" size={16} />
                  <span>예정일 {fmtDate(plan.next.planned)}이 지났어요. 가능한 빨리 맞히고, 맞은 날을 &lsquo;이미 맞은 종합백신&rsquo;에 넣으면 다음 날짜를 다시 계산합니다.</span>
                </p>
              )}
            </div>

            <ol className={styles.timeline} aria-label={`${who} 접종 일정`}>
              {plan.lastCore && (
                <li className={styles.row} data-state="done">
                  <span className={styles.mark} aria-hidden="true"><UiIcon name="check" size={14} /></span>
                  <div className={styles.rowMain}>
                    <p className={styles.rowTitle}>종합백신 {plan.lastCore.count === 5 ? '5회 이상' : `${plan.lastCore.count}차까지`} 맞음</p>
                    <p className={styles.rowMeta}>마지막 {fmtDate(plan.lastCore.date)} · {plan.lastCore.ageText}</p>
                  </div>
                  <span className={styles.rowDday}>완료</span>
                </li>
              )}
              {plan.lastRabies && (
                <li className={styles.row} data-state="done">
                  <span className={styles.mark} aria-hidden="true"><UiIcon name="check" size={14} /></span>
                  <div className={styles.rowMain}>
                    <p className={styles.rowTitle}>광견병 맞음</p>
                    <p className={styles.rowMeta}>{fmtDate(plan.lastRabies.date)} · {plan.lastRabies.ageText}</p>
                  </div>
                  <span className={styles.rowDday}>완료</span>
                </li>
              )}
              {plan.doses.map(d => (
                <li key={d.id} className={styles.row} data-kind={d.kind} data-now={d.dday === 0 ? '' : undefined}>
                  <span className={styles.mark} aria-hidden="true" />
                  <div className={styles.rowMain}>
                    <p className={styles.rowTitle}>
                      <span className={styles.kind}>{d.kind === 'core' ? '종합' : '광견병'}</span>{d.title}
                    </p>
                    <p className={styles.rowMeta}>{fmtDate(d.date)} · {d.ageText}</p>
                    <p className={styles.rowNote}>
                      {d.overdue ? `예정일(${fmtDate(d.planned)})이 지나 오늘로 당겼어요. ` : ''}{d.note}{d.repeat ? ` · ${d.repeat}` : ''}
                    </p>
                  </div>
                  <span className={styles.rowDday}>{ddayText(d.dday)}</span>
                </li>
              ))}
            </ol>

            <div className={styles.icsRow}>
              <button type="button" className={`ui-btn ui-btn-outline ui-btn-sm ${styles.icsBtn}`} onClick={downloadIcs}>
                <UiIcon name="calendar" size={18} />{icsMsg === 'ok' ? '캘린더 파일을 받았어요' : icsMsg === 'fail' ? '이 브라우저에서는 받지 못했어요' : '캘린더 파일(.ics) 받기'}
              </button>
              <p className={styles.icsNote}>받은 파일을 열면 휴대폰 캘린더에 위 일정이 하루 종일 일정으로 들어가고, 전날 오전 9시에 알림이 옵니다.</p>
            </div>
          </div>
        </ResultBand>
      )}

      {/* 생활에 따라 상의할 백신 — 날짜를 만들지 않는다 */}
      <section className={`ui-card ${styles.advice}`} aria-labelledby="pv-advice-title">
        <p className={styles.adviceTitle} id="pv-advice-title">생활에 따라 수의사와 상의할 백신</p>
        <p className={styles.adviceLead}>{advice.lead}</p>
        <ul className={styles.adviceList}>
          {advice.items.map(v => (
            <li key={v.name} className={styles.adviceItem}>
              <p className={styles.aName}>{v.name}<span className={styles.aCls} data-cls={v.cls}>{CLASS_LABEL[v.cls]}</span></p>
              {v.when && <p className={styles.aWhen}>{v.when}</p>}
              {v.timing !== '—' && <p className={styles.aTiming}>WSAVA 2024: {v.timing}</p>}
            </li>
          ))}
        </ul>
        <p className={styles.lawNote}>
          <UiIcon name="gavel" size={16} />
          <span>
            광견병은 {RABIES_LAW.lawName}에 따라 시장·군수·구청장이 접종을 명령할 수 있고({RABIES_LAW.order}), 맞지 않은 개·고양이가 건물 밖을 돌아다니면 소유자 부담으로 억류 등 조치를 받을 수 있습니다({RABIES_LAW.roaming}).
            접종 나이·기간은 사는 시·군·구 고시를 확인하세요.
          </span>
        </p>
      </section>
    </div>
  )
}
