'use client'
/* 국가건강검진·암검진 대상 계산기 — 입력(출생연도·성별·가입 유형·검진 연도·고위험군) → 그해 받을 검진과 이유.
   계산·문구 조각은 healthCheckupUtils(→ lib/krHealthCheckup)에서 온다. 기준 연도는 buildDate(빌드 날짜) → 하이드레이션 뒤 기기 날짜. */
import { useEffect, useState, useSyncExternalStore } from 'react'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'
import { todayStr, yearOf } from '@/lib/date'
import { stripComma } from '@/lib/numInput'
import {
  HIGH_RISK_LOOKBACK_YEARS, INSURANCE_TYPES, LIVER_HIGH_RISK, LUNG_PACK_YEARS_MIN, LUNG_QUIT_YEARS_MAX, NHIS_PHONE, NHIS_SITE,
  SEX_LABEL, cancerRulesFor, isInsuranceType, packYears, type InsuranceType, type Sex,
} from '@/lib/krHealthCheckup'
import {
  AID_TRANSITION_NAME, GENERAL_NAME, PACKS_PER_DAY_MAX, SMOKE_YEARS_MAX, birthYearError, cancerName, checkupAge, clampNum,
  evaluateCheckup, fmtPack, isSmokeStatus, parseBirthYear, typeInfo, type SmokeStatus, type Status,
} from './healthCheckupUtils'
import s from './health-checkup.module.css'

/* 기준일 — SSG·하이드레이션 첫 렌더는 page.tsx가 넘긴 빌드 날짜, 그 뒤 기기 날짜(해가 바뀌어도 올해·내년 칩이 맞다). unemployment-benefit 패턴 */
const noopSubscribe = () => () => {}
function useAsOfDate(buildDate: string): string {
  return useSyncExternalStore(noopSubscribe, todayStr, () => buildDate)
}

const STORE_KEY = 'youtil:health-checkup:inputs-v1'

interface Saved {
  birth: string
  sex: Sex
  type: InsuranceType
  liverRisk: boolean
  smoke: SmokeStatus
  packs: string
  smokeYears: string
}

function loadSaved(): Partial<Saved> | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORE_KEY)
    if (!raw) return null
    const j: unknown = JSON.parse(raw)
    if (!j || typeof j !== 'object' || Array.isArray(j)) return null
    const o = j as Record<string, unknown>
    const out: Partial<Saved> = {}
    if (typeof o.birth === 'string' && /^\d{0,4}$/.test(o.birth)) out.birth = o.birth
    if (o.sex === 'M' || o.sex === 'F') out.sex = o.sex
    if (isInsuranceType(o.type)) out.type = o.type
    if (typeof o.liverRisk === 'boolean') out.liverRisk = o.liverRisk
    if (isSmokeStatus(o.smoke)) out.smoke = o.smoke
    if (typeof o.packs === 'string' && /^\d{0,2}(\.\d{0,1})?$/.test(o.packs)) out.packs = o.packs
    if (typeof o.smokeYears === 'string' && /^\d{0,2}$/.test(o.smokeYears)) out.smokeYears = o.smokeYears
    return out
  } catch {
    return null
  }
}

function saveInputs(v: Saved) {
  if (typeof window === 'undefined') return
  try { window.localStorage.setItem(STORE_KEY, JSON.stringify(v)) } catch { /* 저장 공간 없음·사생활 보호 모드 */ }
}

const SMOKE_OPTIONS: readonly { id: SmokeStatus; label: string; desc: string }[] = [
  { id: 'none', label: '해당 없음', desc: '피우지 않거나, 폐암검진 없이 끊었어요' },
  { id: 'current', label: '지금 피워요', desc: '흡연력(갑년)을 넣으면 대상인지 봐요' },
  { id: 'quitAfterScreen', label: '국가폐암검진을 받은 뒤 끊었어요', desc: `금연 ${LUNG_QUIT_YEARS_MAX}년 이내면 계속 대상이에요` },
]

const BADGE: Record<Status, string> = { due: s.bDue, offYear: s.bOff, conditional: s.bCond, notEligible: s.bNo, check: s.bCheck }
function badgeText(st: Status, nextYear: number | null): string {
  switch (st) {
    case 'due': return '대상'
    case 'offYear': return nextYear ? `${nextYear}년 차례` : '다음 해'
    case 'conditional': return '고위험군만'
    case 'check': return '공단 조회'
    default: return '해당 없음'
  }
}

export default function HealthCheckupClient({ buildDate }: { buildDate: string }) {
  const thisYear = yearOf(useAsOfDate(buildDate))
  const [birth, setBirth] = useState('')
  const [sex, setSex] = useState<Sex>('M')
  const [type, setType] = useState<InsuranceType>('office')
  const [yearOffset, setYearOffset] = useState<0 | 1>(0)
  const [liverRisk, setLiverRisk] = useState(false)
  const [smoke, setSmoke] = useState<SmokeStatus>('none')
  const [packs, setPacks] = useState('')
  const [smokeYears, setSmokeYears] = useState('')
  const [optsOpen, setOptsOpen] = useState(false)
  const [restored, setRestored] = useState(false)

  // 저장한 입력 복원(마운트 뒤 1회) — 고위험군 값이 기본값과 다르면 상세 조건을 펼쳐 둔다
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    const v = loadSaved()
    if (v) {
      if (v.birth !== undefined) setBirth(v.birth)
      if (v.sex) setSex(v.sex)
      if (v.type) setType(v.type)
      if (v.liverRisk !== undefined) setLiverRisk(v.liverRisk)
      if (v.smoke) setSmoke(v.smoke)
      if (v.packs !== undefined) setPacks(v.packs)
      if (v.smokeYears !== undefined) setSmokeYears(v.smokeYears)
      if (v.liverRisk || (v.smoke && v.smoke !== 'none')) setOptsOpen(true)
    }
    setRestored(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  useEffect(() => {
    if (!restored) return
    saveInputs({ birth, sex, type, liverRisk, smoke, packs, smokeYears })
  }, [restored, birth, sex, type, liverRisk, smoke, packs, smokeYears])

  const year = thisYear + yearOffset
  const birthYear = parseBirthYear(birth, year)
  const err = birthYearError(birth, year)
  const packsN = clampNum(packs, PACKS_PER_DAY_MAX)
  const yearsN = clampNum(smokeYears, SMOKE_YEARS_MAX)
  const py = packYears(packsN, yearsN)

  // 계산은 가벼워 그릴 때마다 한다(React Compiler가 알아서 기억한다)
  const input = birthYear === null ? null : { birthYear, sex, type, liverRisk, smoke, packsPerDay: packsN, smokeYears: yearsN }
  const res = input ? evaluateCheckup({ ...input, year }) : null
  /** 함께 보이는 다른 해 — 올해를 고르면 내년, 내년을 고르면 올해 */
  const otherYear = yearOffset === 0 ? year + 1 : year - 1
  const other = input && input.birthYear <= otherYear ? { year: otherYear, r: evaluateCheckup({ ...input, year: otherYear }) } : null

  const cancerRules = cancerRulesFor(year).rules.rules
  const lungMaxAge = cancerRules.find(r => r.id === 'lung')?.maxAge
  const smokeSummary = smoke === 'current' ? `폐암 흡연력 ${fmtPack(py)}갑년` : smoke === 'quitAfterScreen' ? '폐암검진 뒤 금연' : '폐암 해당 없음'
  const g = res?.general
  const gName = g?.track === 'aidTransition' ? AID_TRANSITION_NAME : GENERAL_NAME

  return (
    <div className={s.wrap}>
      <div className={s.card}>
        {/* 출생연도 */}
        <div className={s.field}>
          <label className="ui-label" htmlFor="hc-birth">
            출생연도
            {birthYear !== null && <span className="ui-hint">{year}년에 <b>{checkupAge(birthYear, year)}세</b>(연 나이)</span>}
          </label>
          <div className="ui-input">
            <input
              id="hc-birth" type="text" inputMode="numeric" autoComplete="bday-year" placeholder="1990" maxLength={4}
              value={birth} aria-invalid={err ? true : undefined} aria-describedby={err ? 'hc-birth-err' : undefined}
              onChange={e => setBirth(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
            />
            <span className="ui-unit">년생</span>
          </div>
          {err && <p className="ui-helper ui-err" id="hc-birth-err" role="alert">{err}</p>}
        </div>

        {/* 성별 */}
        <div className={s.field}>
          <p className="ui-label" id="hc-sex-l">성별</p>
          <div className={s.grid2} role="group" aria-labelledby="hc-sex-l">
            {(['M', 'F'] as const).map(v => (
              <button key={v} type="button" className={`ui-chip ${s.gchip}`} aria-pressed={sex === v} onClick={() => setSex(v)}>
                {SEX_LABEL[v]}
              </button>
            ))}
          </div>
        </div>

        {/* 가입 유형 */}
        <div className={s.field}>
          <p className="ui-label" id="hc-type-l">건강보험 가입 유형</p>
          <div className={s.grid2} role="group" aria-labelledby="hc-type-l">
            {INSURANCE_TYPES.map(t => (
              <button key={t.id} type="button" className={`ui-chip ${s.gchip}`} aria-pressed={type === t.id} onClick={() => setType(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* 검진 연도 */}
        <div className={s.field}>
          <p className="ui-label" id="hc-year-l">검진 연도</p>
          <div className={s.grid2} role="group" aria-labelledby="hc-year-l">
            {([0, 1] as const).map(o => (
              <button key={o} type="button" className={`ui-chip ${s.gchip}`} aria-pressed={yearOffset === o} onClick={() => setYearOffset(o)}>
                {thisYear + o}년({o === 0 ? '올해' : '내년'})
              </button>
            ))}
          </div>
        </div>

        {/* 고위험군 — 자주 쓰지 않는 조건이라 접어 둔다(요약 줄에 현재값) */}
        <details className={`ui-opts ${s.opts}`} open={optsOpen} onToggle={e => setOptsOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">간암·폐암 고위험군</span>
            <span className="ui-optsV"><b>{liverRisk ? '간암 고위험군' : '간암 해당 없음'}</b> · <b>{smokeSummary}</b></span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <p className={s.optH}>간암</p>
            <div className="ui-checks">
              <label className="ui-check">
                <input type="checkbox" checked={liverRisk} onChange={e => setLiverRisk(e.target.checked)} />
                <span>
                  간암 고위험군이에요
                  <small>{LIVER_HIGH_RISK.join(' · ')} — 검진 해 전 {HIGH_RISK_LOOKBACK_YEARS}년 사이 이 고위험군으로 확인됐거나, 지난 일반건강검진에서 B형간염 표면항원이나 C형간염 항체가 양성이었으면</small>
                </span>
              </label>
            </div>

            <p className={s.optH} id="hc-smoke-l">폐암 — 흡연</p>
            <div className="ui-checks" role="radiogroup" aria-labelledby="hc-smoke-l">
              {SMOKE_OPTIONS.map(o => (
                <label key={o.id} className="ui-check">
                  <input type="radio" name="hc-smoke" value={o.id} checked={smoke === o.id} onChange={() => setSmoke(o.id)} />
                  <span>{o.label}<small>{o.desc}</small></span>
                </label>
              ))}
            </div>

            {smoke === 'current' && (
              <>
                <div className={s.packRow}>
                  <div>
                    <label className="ui-label" htmlFor="hc-packs">하루 평균</label>
                    <div className="ui-input ui-sm">
                      <input id="hc-packs" type="text" inputMode="decimal" placeholder="1" autoComplete="off"
                        value={packs} onChange={e => setPacks(stripComma(e.target.value, true).match(/^\d{0,2}(\.\d?)?/)?.[0] ?? '')} />
                      <span className="ui-unit">갑</span>
                    </div>
                  </div>
                  <div>
                    <label className="ui-label" htmlFor="hc-smoke-years">피운 기간</label>
                    <div className="ui-input ui-sm">
                      <input id="hc-smoke-years" type="text" inputMode="numeric" placeholder="30" autoComplete="off"
                        value={smokeYears} onChange={e => setSmokeYears(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))} />
                      <span className="ui-unit">년</span>
                    </div>
                  </div>
                </div>
                <p className="ui-helper">
                  흡연력 <strong>{fmtPack(py)}갑년</strong> = 하루 평균 갑 × 피운 햇수 · 폐암검진은 {LUNG_PACK_YEARS_MIN}갑년 이상인 현재 흡연자 ·
                  공단은 검진 해 전 {HIGH_RISK_LOOKBACK_YEARS}년 안의 일반건강검진 문진표에 적은 흡연력으로 확인해요
                </p>
              </>
            )}
            {smoke === 'quitAfterScreen' && (
              <p className="ui-helper">
                국가폐암검진을 받은 고위험군은 끊은 뒤에도 금연 {LUNG_QUIT_YEARS_MAX}년 이내·{lungMaxAge}세까지 폐암검진 대상이에요.
              </p>
            )}
          </div>
        </details>
      </div>

      {/* 결과 */}
      <ResultBand>
        <div className={`${s.receipt} ui-receipt`} role="status">
          {res && g && birthYear !== null ? (
            <>
              <p className={s.rLabel}>{birthYear}년생 · {year}년 {res.age}세 · {SEX_LABEL[sex]} · {typeInfo(type).label}</p>
              <p className={s.rTitle}>{year}년에 받을 수 있는 국가검진</p>
              <p className={s.hero}>
                <RollingNumber value={String(res.dueCount)} /><span className={s.heroUnit}>가지</span>
              </p>
              <p className={s.heroSub}>{res.dueNames.length > 0 ? res.dueNames.join(' · ') : `${year}년에는 차례인 검진이 없어요`}</p>
              {other && (
                <p className={s.sub}>
                  {other.r.dueCount > 0
                    ? `${other.year}년에는 ${other.r.dueCount}가지 — ${other.r.dueNames.join(' · ')}`
                    : `${other.year}년에는 차례인 검진이 없어요`}
                </p>
              )}
              {res.conditionalNames.length > 0 && (
                <p className={s.sub}>고위험군이면 더해져요: {res.conditionalNames.join(' · ')} — 위 &lsquo;간암·폐암 고위험군&rsquo;에서 고르세요</p>
              )}

              <ul className={s.rows}>
                <li className={s.row}>
                  <div className={s.rowHead}>
                    <span className={g.status === 'notEligible' ? `${s.rowName} ${s.dim}` : s.rowName}>{gName}</span>
                    <span className={`${s.badge} ${BADGE[g.status]}`}>{badgeText(g.status, g.nextYear)}</span>
                  </div>
                  <p className={s.rowReason}>{g.reason}</p>
                  {g.baseItems.length > 0 && (
                    <p className={s.rowMeta}>기본 검사: {g.baseItems.join(', ')} · 본인부담 없음</p>
                  )}
                </li>
                {res.cancers.map(c => (
                  <li key={c.rule.id} className={s.row}>
                    <div className={s.rowHead}>
                      <span className={c.status === 'notEligible' ? `${s.rowName} ${s.dim}` : s.rowName}>{cancerName(c.rule)}</span>
                      <span className={`${s.badge} ${BADGE[c.status]}`}>{badgeText(c.status, c.nextYear)}</span>
                    </div>
                    <p className={s.rowReason}>{c.reason}</p>
                    {c.status !== 'notEligible' && (
                      <p className={s.rowMeta}>{c.rule.method}{c.rule.followUp ? ` → ${c.rule.followUp}` : ''} · {c.copay}</p>
                    )}
                  </li>
                ))}
              </ul>

              {g.items.length > 0 && g.itemsYear !== null && (
                <div className={s.items}>
                  <p className={s.itemsH}>
                    {g.itemsYear}년({g.itemsAge}세) {gName}에 더해지는 검사
                    {g.itemsFallback && <span className={s.itemsBasis}> · {g.itemsBasisYear}년 기준</span>}
                  </p>
                  <ul className={s.itemList}>
                    {g.items.map(h => (
                      <li key={h.item.id}>
                        <b>{h.item.name}</b>
                        <span>{h.when}{h.item.except ? ` · ${h.item.except}` : ''}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {g.notes.map(n => <p key={n} className={s.note}>{n}</p>)}

              <p className={s.basis}>
                기준: {gName} {g.notice}{g.fallback ? `(${year}년 고시 전이라 ${g.basisYear}년 기준)` : ''} · 암검진 {res.cancerNotice}{res.cancerFallback ? `(${year}년 고시 전이라 ${res.cancerBasisYear}년 기준)` : ''}
              </p>
              <p className={s.verify}>
                정확한 대상 여부는 국민건강보험공단 누리집({NHIS_SITE})의 &lsquo;건강검진 대상 조회&rsquo;, 공단 앱이나 고객센터{' '}
                <a href={`tel:${NHIS_PHONE.replace(/-/g, '')}`}>{NHIS_PHONE}</a>에서 확인하세요.
              </p>
            </>
          ) : (
            <p className={s.empty}>
              출생연도를 넣으면 {year}년에 받을 수 있는 일반건강검진과 {cancerRules.length}대 암검진({cancerRules.map(r => r.name.replace(/암$/, '')).join('·')})을 이유와 함께 알려 드려요.
            </p>
          )}
        </div>
      </ResultBand>
    </div>
  )
}
