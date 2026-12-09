'use client'

/* 교통 과태료·범칙금·벌점 계산기 — 인터랙션 전용.
   금액·벌점·기한·비율은 lib/krTrafficFines.ts(시행령 별표 6·7·8·10, 시행규칙 별표 28·39), 문구 조각은 trafficFineUtils.
   ─ 탭 두 개: 위반별 금액(현장 단속 범칙금+벌점 ↔ 무인 카메라 과태료) · 누적 벌점(면허 정지·취소 기준). ?tab=points로 두 번째 탭.
   ─ 오늘 날짜(2027.6.3 시행 상습 가중 안내): 서버·하이드레이션은 빌드 날짜(buildDate), 그 뒤 기기 날짜. */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import Link from 'next/link'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'
import { useInitialTab } from '@/components/useInitialTab'
import { stripComma } from '@/lib/numInput'
import { todayStr } from '@/lib/date'
import {
  EXPIRE, PARKING_LONG_HOURS, SPEED_BANDS, VEHICLE_CLASSES, VIOLATION_GROUPS, VIOLATIONS, ZONES,
  pointsStatus, quoteViolation, speedBandShort, speedBandText, vehicleDef, violationAllowed, violationDef,
  type SpeedBand, type VehicleClass, type ViolationId, type ZoneId,
} from '@/lib/krTrafficFines'
import {
  EXPIRE_TEXT, PLEDGE_EXCEPT_TEXT, PLEDGE_TEXT, ZONE_HOURS_TEXT, allowedViolations, fineStageRows, penaltyStageRows, placeText, pointsHeadline,
  quoteNotes, quoteTitle, reliefRows, shortTitle, verdictText, won, WINDOW_LABELS, WINDOW_YEARS_TEXT,
} from './trafficFineUtils'
import s from './traffic-fine.module.css'

type Tab = 'fine' | 'points'
const TABS: readonly Tab[] = ['fine', 'points']
const TAB_LABEL: Record<Tab, string> = { fine: '위반별 금액', points: '누적 벌점' }
const STORAGE_KEY = 'youtil:traffic-fine:inputs-v1'
const noopSubscribe = () => () => {}
/** 벌점 칸 — 숫자 3자리까지(999점) */
const ptsInput = (v: string) => stripComma(v).slice(0, 3).replace(/^0+(?=\d)/, '')
const num = (v: string) => (v ? Number(v) || 0 : 0)

interface Saved {
  vio: ViolationId; band: SpeedBand; veh: VehicleClass; zone: ZoneId; hours: boolean; long: boolean
  y1: string; y2: string; y3: string; add: boolean; executed: string; pledge: string
}
const isPts = (v: unknown): v is string => typeof v === 'string' && /^\d{0,3}$/.test(v)
/** 저장 값 검증 — 허용 값만, 어긋나면 그 칸만 버린다 */
function readSaved(raw: unknown): Partial<Saved> {
  if (!raw || typeof raw !== 'object') return {}
  const o = raw as Record<string, unknown>
  const out: Partial<Saved> = {}
  if (VIOLATIONS.some(v => v.id === o.vio)) out.vio = o.vio as ViolationId
  if (SPEED_BANDS.some(b => b.id === o.band)) out.band = o.band as SpeedBand
  if (VEHICLE_CLASSES.some(v => v.id === o.veh)) out.veh = o.veh as VehicleClass
  if (ZONES.some(z => z.id === o.zone)) out.zone = o.zone as ZoneId
  if (typeof o.hours === 'boolean') out.hours = o.hours
  if (typeof o.long === 'boolean') out.long = o.long
  if (typeof o.add === 'boolean') out.add = o.add
  for (const k of ['y1', 'y2', 'y3', 'executed', 'pledge'] as const) if (isPts(o[k])) out[k] = o[k] as string
  return out
}

export default function TrafficFineClient({ buildDate }: { buildDate: string }) {
  const today = useSyncExternalStore(noopSubscribe, todayStr, () => buildDate)
  const [tab, setTab] = useState<Tab>('fine')
  const [vio, setVio] = useState<ViolationId>('speed')
  const [band, setBand] = useState<SpeedBand>('to40')
  const [veh, setVeh] = useState<VehicleClass>('car')
  const [zone, setZone] = useState<ZoneId>('none')
  const [hours, setHours] = useState(true)
  const [long, setLong] = useState(false)
  const [y1, setY1] = useState('')
  const [y2, setY2] = useState('')
  const [y3, setY3] = useState('')
  const [add, setAdd] = useState(true)
  const [executed, setExecuted] = useState('')
  const [pledge, setPledge] = useState('')
  const [optsOpen, setOptsOpen] = useState(false)
  const [hydrated, setHydrated] = useState(false)
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ fine: null, points: null })

  useInitialTab(TABS, setTab)

  /* 복원 — 마운트 뒤 1회, 검증한 값만 */
  useEffect(() => {
    let saved: Partial<Saved> = {}
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
      if (raw) saved = readSaved(JSON.parse(raw))
    } catch { saved = {} }
    const v = saved.veh ?? 'car'
    /* eslint-disable react-hooks/set-state-in-effect */
    if (saved.veh) setVeh(saved.veh)
    if (saved.vio && violationAllowed(saved.vio, v)) setVio(saved.vio)
    if (saved.band) setBand(saved.band)
    if (saved.zone) setZone(saved.zone)
    if (saved.hours !== undefined) setHours(saved.hours)
    if (saved.long !== undefined) setLong(saved.long)
    if (saved.y1 !== undefined) setY1(saved.y1)
    if (saved.y2 !== undefined) setY2(saved.y2)
    if (saved.y3 !== undefined) setY3(saved.y3)
    if (saved.add !== undefined) setAdd(saved.add)
    if (saved.executed !== undefined) setExecuted(saved.executed)
    if (saved.pledge !== undefined) setPledge(saved.pledge)
    if (num(saved.executed ?? '') > 0 || num(saved.pledge ?? '') > 0) setOptsOpen(true)
    setHydrated(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return
    const v: Saved = { vio, band, veh, zone, hours, long, y1, y2, y3, add, executed, pledge }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(v)) } catch { /* 저장 불가 환경 무시 */ }
  }, [hydrated, vio, band, veh, zone, hours, long, y1, y2, y3, add, executed, pledge])

  const changeVeh = (v: VehicleClass) => {
    setVeh(v)
    if (!violationAllowed(vio, v)) setVio('speed')
  }
  const changeTab = (t: Tab) => setTab(t)
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const next: Tab = e.key === 'Home' ? 'fine' : e.key === 'End' ? 'points' : tab === 'fine' ? 'points' : 'fine'
    changeTab(next)
    tabRefs.current[next]?.focus()
  }

  const input = useMemo(() => ({ id: vio, vehicle: veh, zone, zoneHours: hours, band, long }), [vio, veh, zone, hours, band, long])
  const q = useMemo(() => quoteViolation(input), [input])
  const notes = useMemo(() => quoteNotes(input, q, today), [input, q, today])
  const fineRows = fineStageRows(q)
  const penRows = penaltyStageRows(q)
  const options = allowedViolations(veh)

  const pr = useMemo(() => pointsStatus({
    y1: num(y1) + (add ? q.points : 0), y2: num(y2), y3: num(y3), executed: num(executed), pledge: num(pledge),
  }), [y1, y2, y3, add, q.points, executed, pledge])
  const head = pointsHeadline(pr)
  const reached = pr.windows.find(w => w.reached)
  const heroNum = head.kind === 'suspend' ? pr.days : head.kind === 'revoke' && reached ? reached.total : pr.disposal
  const older = num(y2) + num(y3)
  const maybeExpired = num(y1) === 0 && older > 0 && older - num(executed) < EXPIRE.under
  const vd = vehicleDef(veh)

  return (
    <>
      <div className="ui-seg" role="tablist" aria-label="계산 종류">
        {TABS.map(t => (
          <button
            key={t} type="button" role="tab" id={`tf-tab-${t}`}
            aria-selected={tab === t} aria-controls={`tf-panel-${t}`} tabIndex={tab === t ? 0 : -1}
            ref={el => { tabRefs.current[t] = el }}
            onClick={() => changeTab(t)} onKeyDown={onTabKey}
          >{TAB_LABEL[t]}</button>
        ))}
      </div>

      {tab === 'fine' ? (
        <div role="tabpanel" id="tf-panel-fine" aria-labelledby="tf-tab-fine" className={s.panel}>
          <div className={`ui-card ${s.card}`}>
            <div>
              <label className="ui-label" htmlFor="tf-vio">위반 항목</label>
              <select id="tf-vio" className={s.select} value={vio} onChange={e => setVio(e.target.value as ViolationId)}>
                {VIOLATION_GROUPS.map(g => {
                  const list = options.filter(o => o.group === g)
                  return list.length ? (
                    <optgroup key={g} label={g}>
                      {list.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
                    </optgroup>
                  ) : null
                })}
              </select>
              <p className="ui-helper">음주운전 처벌 기준은 <Link href="/tools/health/blood-alcohol" className={s.inlineLink}>혈중알코올농도 계산기</Link>에서 볼 수 있어요.</p>
            </div>

            {vio === 'speed' && (
              <fieldset className={`ui-fieldset ${s.fs}`}>
                <legend className="ui-label">제한속도보다 빨랐던 만큼 <span className="ui-hint">km/h</span></legend>
                <div className={s.bandGrid} role="group" aria-label="초과 속도 구간">
                  {SPEED_BANDS.map(b => (
                    <button key={b.id} type="button" className={`ui-chip ${s.gridChip}`} aria-pressed={band === b.id} onClick={() => setBand(b.id)}>
                      {speedBandShort(b.id)}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            <fieldset className={`ui-fieldset ${s.fs}`}>
              <legend className="ui-label">차종</legend>
              <div className={s.vehGrid} role="group" aria-label="차종">
                {VEHICLE_CLASSES.map(v => (
                  <button key={v.id} type="button" className={`ui-chip ${s.gridChip}`} aria-pressed={veh === v.id} onClick={() => changeVeh(v.id)}>
                    {v.short}
                  </button>
                ))}
              </div>
              <p className="ui-helper"><strong>{vd.label}</strong> — {vd.members}</p>
            </fieldset>

            <fieldset className={`ui-fieldset ${s.fs}`}>
              <legend className="ui-label">장소</legend>
              <div className={`ui-chips ${s.chipsTop}`} role="group" aria-label="장소">
                {ZONES.map(z => (
                  <button key={z.id} type="button" className="ui-chip" aria-pressed={zone === z.id} onClick={() => setZone(z.id)}>{z.label}</button>
                ))}
              </div>
              {zone !== 'none' && (
                <div className="ui-chips" role="group" aria-label="위반 시각">
                  <button type="button" className="ui-chip" aria-pressed={hours} onClick={() => setHours(true)}>{ZONE_HOURS_TEXT}</button>
                  <button type="button" className="ui-chip" aria-pressed={!hours} onClick={() => setHours(false)}>그 밖의 시간</button>
                </div>
              )}
            </fieldset>

            {vio === 'parking' && (
              <label className={`ui-check ${s.check}`}>
                <input type="checkbox" checked={long} onChange={e => setLong(e.target.checked)} />
                <span>같은 곳에 {PARKING_LONG_HOURS}시간 이상 세워 둠<small>과태료 표의 괄호 금액으로 계산</small></span>
              </label>
            )}
          </div>

          <ResultBand>
            <div className={`ui-receipt ${s.rc}`} role="status" data-result-label={`${shortTitle(vio)} ${q.fine !== null ? '범칙금' : '과태료'}`}>
              <p className={s.rcTitle}>
                <b>{shortTitle(vio)}</b>
                <span>{vio === 'speed' ? speedBandText(band) : violationDef(vio).label}</span>
              </p>
              <p className={s.rcMeta}>{vd.label} · {placeText(zone, hours)}</p>

              <div className={s.cols}>
                <section className={s.col} aria-label="경찰 현장 단속">
                  <p className={s.colHead}>현장 단속</p>
                  <p className={s.colSub}>범칙금 · 운전자에게</p>
                  {q.fine !== null ? (
                    <p className={s.amt}><RollingNumber value={won(q.fine)} className={s.num} /><span className={s.unit}>원</span></p>
                  ) : (
                    <p className={s.amtText}>범칙금 대상 아님</p>
                  )}
                  <p className={q.points > 0 ? `${s.pts} ${s.ptsOn}` : s.pts}>
                    {q.points > 0 ? <>벌점 <b>{q.points}</b>점</> : '벌점 없음'}
                  </p>
                </section>
                <section className={s.col} aria-label="무인 카메라 단속">
                  <p className={s.colHead}>무인 카메라</p>
                  <p className={s.colSub}>과태료 · 차 주인(고용주등)에게</p>
                  {q.penalty !== null ? (
                    <p className={s.amt}><RollingNumber value={won(q.penalty)} className={s.num} /><span className={s.unit}>원</span></p>
                  ) : (
                    <p className={s.amtText}>과태료 없음</p>
                  )}
                  <p className={s.pts}>벌점 없음</p>
                </section>
              </div>

              <p className={s.verdict}>{verdictText(q)}</p>

              {fineRows.length > 0 && (
                <div className={s.stage}>
                  <p className={s.stageHead}>범칙금 낼 때</p>
                  <dl className={s.rows}>
                    {fineRows.map(r => (
                      <div key={r.label} className={s.row}>
                        <dt>{r.label}{r.note && <small>{r.note}</small>}</dt>
                        <dd className={/\d/.test(r.value) ? undefined : s.ddText}>{r.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
              {penRows.length > 0 && (
                <div className={s.stage}>
                  <p className={s.stageHead}>과태료 낼 때</p>
                  <dl className={s.rows}>
                    {penRows.map(r => (
                      <div key={r.label} className={s.row}>
                        <dt>{r.label}{r.note && <small>{r.note}</small>}</dt>
                        <dd className={/\d/.test(r.value) ? undefined : s.ddText}>{r.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {notes.length > 0 && (
                <ul className={s.notes}>
                  {notes.map(n => <li key={n.text} className={n.tone === 'warn' ? s.noteWarn : undefined}>{n.text}</li>)}
                </ul>
              )}
            </div>
          </ResultBand>
        </div>
      ) : (
        <div role="tabpanel" id="tf-panel-points" aria-labelledby="tf-tab-points" className={s.panel}>
          <div className={`ui-card ${s.card}`}>
            <p className={s.pLead}>지난 {WINDOW_YEARS_TEXT} 동안 받은 벌점을 기간별로 넣으세요. 이미 사라진(소멸한) 벌점은 빼고 넣습니다.</p>
            <div className={s.pgrid}>
              {([['y1', WINDOW_LABELS[0], y1, setY1], ['y2', WINDOW_LABELS[1], y2, setY2], ['y3', WINDOW_LABELS[2], y3, setY3]] as const).map(([k, label, v, set]) => (
                <div key={k} className={s.pfield}>
                  <label className="ui-label" htmlFor={`tf-${k}`}>{label}</label>
                  <div className={`ui-input ui-sm ${s.pinput}`}>
                    <input id={`tf-${k}`} type="text" inputMode="numeric" autoComplete="off" placeholder="0"
                      value={v} onChange={e => set(ptsInput(e.target.value))} />
                    <span className="ui-unit">점</span>
                  </div>
                </div>
              ))}
            </div>
            {/* 찾기쉬운 생활법령정보 https://www.easylaw.go.kr/CSA/template/hwp/csm/668/4-1-1-11/parsed/content.view.html (2026-12-09 확인) — 공동인증서 필요 */}
            <p className="ui-helper">남은 벌점은 경찰청 교통민원24(efine.go.kr)의 운전면허정보조회에서 볼 수 있어요(본인 인증 필요).</p>

            <label className={`ui-check ${s.check}`}>
              <input type="checkbox" checked={add} onChange={e => setAdd(e.target.checked)} />
              <span>이번 위반 벌점 더하기<small>{quoteTitle(vio, band)} — {WINDOW_LABELS[0]}에 더함</small></span>
              <b>+{q.points}점</b>
            </label>

            <details className={`ui-opts ${s.opts}`} open={optsOpen} onToggle={e => setOptsOpen(e.currentTarget.open)}>
              <summary>
                <span className="ui-optsL">처분·특혜점수</span>
                <span className="ui-optsV">이미 정지로 치른 벌점 <b>{num(executed)}점</b> · 서약 특혜 <b>{num(pledge)}점</b></span>
                <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
              </summary>
              <div className="ui-optsBody">
                <div className="ui-field">
                  <label className="ui-label" htmlFor="tf-executed">이미 정지처분으로 치른 벌점 <span className="ui-hint">지난 {WINDOW_YEARS_TEXT} 안</span></label>
                  <div className="ui-input ui-sm">
                    <input id="tf-executed" type="text" inputMode="numeric" autoComplete="off" placeholder="0"
                      value={executed} onChange={e => setExecuted(ptsInput(e.target.value))} />
                    <span className="ui-unit">점</span>
                  </div>
                  <p className="ui-helper">처분벌점은 누산점수에서 이미 정지로 집행된 벌점을 뺀 값입니다. 취소 기준(누산점수)에는 그대로 셉니다.</p>
                </div>
                <div className="ui-field">
                  <label className="ui-label" htmlFor="tf-pledge">착한운전 서약 특혜점수</label>
                  <div className="ui-input ui-sm">
                    <input id="tf-pledge" type="text" inputMode="numeric" autoComplete="off" placeholder="0"
                      value={pledge} onChange={e => setPledge(ptsInput(e.target.value))} />
                    <span className="ui-unit">점</span>
                  </div>
                  <p className="ui-helper">{PLEDGE_TEXT}. {PLEDGE_EXCEPT_TEXT}.</p>
                </div>
              </div>
            </details>
          </div>

          <ResultBand>
            <div className={`ui-receipt ${s.rc}`} role="status" data-result-label={head.kind === 'suspend' ? '면허 정지 기간' : head.kind === 'revoke' ? '취소 기준 누산점수' : '처분벌점'}>
              <p className={s.pkLabel}>{head.kind === 'suspend' ? '면허 정지' : head.kind === 'revoke' ? '면허 취소 기준에 닿음' : '처분벌점'}</p>
              <p className={`${s.hero} ${head.kind === 'revoke' ? s.heroDanger : head.kind === 'suspend' ? s.heroWarn : ''}`}>
                <RollingNumber value={String(heroNum)} className={s.heroNum} />
                <span className={s.heroUnit}>{head.kind === 'suspend' ? '일' : '점'}</span>
              </p>
              <p className={s.heroSub}>{head.kind === 'ok' ? `${head.title} — ${head.sub}` : head.sub}</p>

              <ul className={s.bars} aria-label="기간별 누산점수와 취소 기준">
                {pr.windows.map(w => (
                  <li key={w.years} className={s.barRow}>
                    <span className={s.barL}>{w.years}년 누산</span>
                    <span className={s.barV}><b>{w.total}</b> / {w.limit}점</span>
                    <span className={s.barTrack} aria-hidden="true">
                      <span className={w.reached ? `${s.barFill} ${s.barHit}` : s.barFill} style={{ width: `${Math.min(100, (w.total / w.limit) * 100)}%` }} />
                    </span>
                  </li>
                ))}
              </ul>

              {reliefRows(pr).length > 0 && (
                <div className={s.stage}>
                  <p className={s.stageHead}>{pr.suspend ? '정지 기간 줄이기' : '벌점 줄이기'}</p>
                  <dl className={s.rows}>
                    {reliefRows(pr).map(r => (
                      <div key={r.label} className={s.row}>
                        <dt>{r.label}{r.note && <small>{r.note}</small>}</dt>
                        <dd className={/\d/.test(r.value) ? undefined : s.ddText}>{r.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <ul className={s.notes}>
                {maybeExpired && <li className={s.noteWarn}>최근 {EXPIRE.years}년 동안 위반·사고가 없었다면 그 전 벌점은 {EXPIRE.under}점 미만이라 이미 사라졌을 수 있습니다 — 교통민원24에서 남은 벌점을 확인하세요.</li>}
                <li>{EXPIRE_TEXT}.</li>
                {pr.revoke && <li>취소 뒤 다시 면허를 따기까지의 기간(결격기간)은 이 계산에 넣지 않았습니다.</li>}
              </ul>
            </div>
          </ResultBand>
        </div>
      )}
    </>
  )
}
