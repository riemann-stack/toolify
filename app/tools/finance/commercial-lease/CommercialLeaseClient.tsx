'use client'

/* 상가 환산보증금·임대료 인상 상한 계산기 — 인터랙션 전용.
   환산 배수·지역 기준·5% 상한·최우선변제 금액은 commercialLeaseUtils → lib/krCommercialLease(상가건물 임대차보호법·시행령) */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import ResultHero, { BreakdownTable, type BreakdownRow } from '@/components/ResultHero'
import UiIcon from '@/components/UiIcon'
import { useUrlParams } from '@/components/useUrlParams'
import { commaDisplay, stripComma } from '@/lib/numInput'
import { LEASE_REGIONS, RENT_MULTIPLIER, INCREASE_INTERVAL_YEARS, PRIORITY_BUILDING_SHARE, isLeaseRegion } from '@/lib/krCommercialLease'
import s from './commercial-lease.module.css'
import {
  DEFAULT_STATE, REQUEST_MODES, APPLY_ROWS, CAP_PCT_TEXT, VAT_PCT_TEXT, VERDICT_TEXT, CONVERSION_RULE_TEXT,
  mergeState, queryToState, stateToQuery, hasRequest, computeLease, verdictOf, diffText, summaryText, applies, rateInput,
  num, wonKo, pctText,
  type LeaseState, type RequestMode, type Verdict,
} from './commercialLeaseUtils'

const STORAGE_KEY = 'youtil:commercial-lease:inputs-v1'

type CopyKind = 'result' | 'link'
type CopyFlash = '' | CopyKind | `${CopyKind}-fail`

function MoneyField({ id, label, hint, value, onChange, helper, placeholder = '0' }: {
  id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; helper: ReactNode; placeholder?: string
}) {
  return (
    <div className="ui-field">
      <label className="ui-label" htmlFor={id}>{label}{hint && <span className="ui-hint">{hint}</span>}</label>
      <div className="ui-input">
        <input id={id} type="text" inputMode="numeric" autoComplete="off" aria-describedby={`${id}-help`}
          value={commaDisplay(value)} onChange={e => onChange(stripComma(e.target.value).slice(0, 12))} placeholder={placeholder} />
        <span className="ui-unit">원</span>
      </div>
      <p className="ui-helper" id={`${id}-help`}>{helper}</p>
    </div>
  )
}

/** 네이티브 라디오 세그먼트 — 화살표 키 이동·라벨 연결을 브라우저가 처리 */
function Seg<T extends string>({ name, legend, value, options, onChange }: {
  name: string; legend: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void
}) {
  return (
    <fieldset className={`ui-fieldset ${s.fs}`}>
      <legend className="ui-label">{legend}</legend>
      <div className={s.seg}>
        {options.map(o => (
          <label key={o.id} className={s.segOpt}>
            <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const BADGE: Record<Verdict, string> = { ok: s.bOk, over: s.bOver, down: s.bNeutral, check: s.bCheck, free: s.bNeutral }

export default function CommercialLeaseClient() {
  const [st, setSt] = useState<LeaseState>(DEFAULT_STATE)
  const [hydrated, setHydrated] = useState(false)
  const [copied, setCopied] = useState<CopyFlash>('')
  /* 인상 요청 접는 칸 — 저장·링크 값에 요청이 있으면 펼친 채로 */
  const [optsOpen, setOptsOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  /* 복원 — localStorage (mergeState로 검증). 링크 값은 아래 useUrlParams가 이 뒤에 덮어쓴다 */
  useEffect(() => {
    if (typeof window === 'undefined') return
    let next: LeaseState | null = null
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) next = mergeState(JSON.parse(raw))
    } catch { next = null }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (next) { setSt(next); if (hasRequest(next)) setOptsOpen(true) }
    setHydrated(true)
  }, [])
  useUrlParams(p => {
    const next = queryToState(p)
    if (!next) return
    setSt(next)
    if (hasRequest(next)) setOptsOpen(true)
  })
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)) } catch { /* 저장 불가 환경 무시 */ }
  }, [hydrated, st])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const set = <K extends keyof LeaseState>(k: K, v: LeaseState[K]) => setSt(p => ({ ...p, [k]: v }))

  const v = useMemo(() => computeLease(st), [st])
  const { r, request } = v

  const flash = (k: CopyFlash) => {
    setCopied(k)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(''), 1500)
  }
  const copy = async (text: string, k: CopyKind) => {
    try { await navigator.clipboard.writeText(text); flash(k) } catch { flash(`${k}-fail`) }
  }
  const shareUrl = () => (typeof window === 'undefined' ? '' : `${window.location.origin}${window.location.pathname}?${stateToQuery(st)}`)

  /* 접는 칸 요약 줄 — 지금 값 */
  const reqSummary = !request ? '넣지 않음'
    : request.ratePct !== null ? `인상률 ${pctText(request.ratePct)}`
      : `보증금 ${wonKo(request.deposit.to)} · 월세 ${wonKo(request.rent.to)}`

  const judge: BreakdownRow[] = [
    { label: '보증금', cols: [num(r.deposit)] },
    { label: `월세 × ${RENT_MULTIPLIER}`, note: '시행령 제2조③', cols: [num(r.rentPart)] },
    { label: '환산보증금', kind: 'sum', cols: [num(r.converted)] },
    { label: `${r.region.label} 기준`, note: '시행령 제2조① — 이하이면 법 전부 적용', cols: [num(r.threshold)] },
    { label: r.fullyProtected ? '기준까지 남은 금액' : '기준을 넘는 금액', kind: 'net', cols: [num(Math.abs(r.margin))] },
  ]

  const formula = (
    <>보증금 <b>{num(r.deposit)}</b> + 월세 <b>{num(r.monthlyRent)}</b> × {RENT_MULTIPLIER} = <b>{num(r.converted)}원</b></>
  )

  const reqRows = request ? ([['보증금', request.deposit, 'deposit'], ['월세', request.rent, 'rent']] as const) : []
  const applied = APPLY_ROWS.filter(row => applies(row, r))
  const notApplied = APPLY_ROWS.filter(row => !applies(row, r) && row.scope !== 'above')

  return (
    <div className={s.wrap}>
      <section className={`ui-card ${s.inputCard}`} aria-label="임대차 조건 입력">
        <div className={`ui-field ${s.first}`}>
          <label className="ui-label" htmlFor="cl-region">상가 소재지<span className="ui-hint">시행령 제2조 지역</span></label>
          <select id="cl-region" className={s.select} value={st.region} aria-describedby="cl-region-help"
            onChange={e => { const x = e.target.value; if (isLeaseRegion(x)) set('region', x) }}>
            {LEASE_REGIONS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
          <p className="ui-helper" id="cl-region-help">{r.region.areas}</p>
        </div>

        <div className="ui-row2">
          <MoneyField id="cl-deposit" label="보증금" value={st.deposit} onChange={x => set('deposit', x)}
            helper={<strong>{wonKo(r.deposit)}</strong>} />
          <MoneyField id="cl-rent" label="월세" hint={`부가세 ${VAT_PCT_TEXT} 빼고`} value={st.rent} onChange={x => set('rent', x)}
            helper={<><strong>{wonKo(r.monthlyRent)}</strong> · 한 달 금액</>} />
        </div>

        {/* 인상 요청 — 받은(보낼) 요청이 상한 안인지 볼 때만 쓰므로 접어 두고 지금 값을 보인다 */}
        <details className={`ui-opts ${s.opts}`} open={optsOpen} onToggle={e => setOptsOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">인상 요청 확인</span>
            <span className="ui-optsV"><b>{reqSummary}</b></span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <Seg<RequestMode> name="cl-mode" legend="요청 방식" value={st.mode} options={REQUEST_MODES} onChange={x => set('mode', x)} />
            {st.mode === 'amount' ? (
              <div className="ui-row2">
                <MoneyField id="cl-new-deposit" label="요청 보증금" value={st.newDeposit} onChange={x => set('newDeposit', x)}
                  placeholder={commaDisplay(st.deposit) || '0'}
                  helper={request && st.newDeposit !== '' ? <strong>{wonKo(request.deposit.to)}</strong> : '비우면 지금 보증금 그대로'} />
                <MoneyField id="cl-new-rent" label="요청 월세" value={st.newRent} onChange={x => set('newRent', x)}
                  placeholder={commaDisplay(st.rent) || '0'}
                  helper={request && st.newRent !== '' ? <strong>{wonKo(request.rent.to)}</strong> : '비우면 지금 월세 그대로'} />
              </div>
            ) : (
              <div className="ui-field">
                <label className="ui-label" htmlFor="cl-rate">요청 인상률<span className="ui-hint">보증금·월세에 같은 비율</span></label>
                <div className="ui-input ui-sm">
                  <input id="cl-rate" type="text" inputMode="decimal" autoComplete="off" placeholder="0" aria-describedby="cl-rate-help"
                    value={st.rate} onChange={e => set('rate', rateInput(e.target.value))} />
                  <span className="ui-unit">%</span>
                </div>
                <p className="ui-helper" id="cl-rate-help">임대인이 &lsquo;몇 % 올리겠다&rsquo;고 했다면 그 비율을 넣으세요.</p>
              </div>
            )}
          </div>
        </details>
      </section>

      <ResultHero
        label="환산보증금"
        value={v.hasValue ? num(r.converted) : undefined}
        unit="원"
        pill={r.fullyProtected ? '법 전부 적용' : '일부 조항만 적용'}
        empty="보증금이나 월세를 넣으면 환산보증금과 인상 상한이 표시됩니다"
        sub={<>
          <span>{r.region.label} 기준 <b className={s.nw}>{wonKo(r.threshold)}</b> {r.fullyProtected ? '이하' : '초과'}</span>
          <span className={s.nw}>{r.fullyProtected ? <>증액 청구 <b>{CAP_PCT_TEXT}</b> 상한</> : <>증액 {CAP_PCT_TEXT} 상한 없음</>}</span>
        </>}
        formula={formula}
        actions={
          <div className="ui-btnRow">
            <button type="button" className="ui-btn ui-btn-secondary" onClick={() => copy(shareUrl(), 'link')}>
              <UiIcon name={copied === 'link' ? 'check' : 'share'} size={18} />{copied === 'link' ? '링크 복사됨' : copied === 'link-fail' ? '복사 실패' : '링크 공유'}
            </button>
            <button type="button" className="ui-btn ui-btn-primary" onClick={() => copy(summaryText(st, v), 'result')}>
              <UiIcon name={copied === 'result' ? 'check' : 'copy'} size={18} />{copied === 'result' ? '복사됨' : copied === 'result-fail' ? '복사 실패' : '결과 복사'}
            </button>
          </div>
        }
      >
        <BreakdownTable caption="환산보증금 판정" unit="원" head={['항목', '금액']} rows={judge} />

        {r.cap ? (
          <BreakdownTable caption={`증액 청구 상한 (각각 ${CAP_PCT_TEXT})`} unit="원" head={['항목', '최대 인상액', '올린 뒤 최대']} rows={[
            { label: '보증금', cols: [num(r.cap.deposit), num(r.cap.depositAfter)] },
            { label: '월세', cols: [num(r.cap.rent), num(r.cap.rentAfter)] },
          ]} />
        ) : (
          <p className={s.warn}>
            <UiIcon name="alert" size={16} />
            <span>기준을 넘어 <b>증액 {CAP_PCT_TEXT} 상한(법 제11조)이 적용되지 않습니다.</b> 갱신 때 당사자는 조세·공과금·주변 상가의 차임과 보증금 등을 고려해 증감을 청구할 수 있습니다(법 제10조의2).</span>
          </p>
        )}

        {request && (
          <div className={s.req}>
            <p className={s.reqCap}>요청 금액 확인{request.ratePct !== null && <span>인상률 {pctText(request.ratePct)}</span>}</p>
            <ul className={s.reqList}>
              {reqRows.map(([label, c, item]) => {
                const vd = verdictOf(c, v, item)
                return (
                  <li key={item}>
                    <span className={s.reqL}>{label}<small>{diffText(c)}</small></span>
                    <span className={s.reqV}>{num(c.to)}원</span>
                    <span className={`${s.badge} ${BADGE[vd]}`}>{vd === 'ok' || vd === 'over' ? <UiIcon name={vd === 'ok' ? 'check' : 'x'} size={14} /> : null}{VERDICT_TEXT[vd]}</span>
                    {vd === 'over' && <small className={s.reqNote}>최대 {num(c.from + c.max)}원(+{num(c.max)}원)</small>}
                  </li>
                )
              })}
            </ul>
            {request.conversion && r.fullyProtected && (
              <p className={s.info}><UiIcon name="info" size={16} /><span>보증금을 줄이고 월세를 올리는 조정은 <b>보증금의 월세 전환(법 제12조)</b>일 수 있습니다. 전환으로 늘어나는 월세 × 12는 줄인 보증금에 {CONVERSION_RULE_TEXT}을 곱한 금액을 넘을 수 없어, 그때의 한국은행 기준금리를 확인해야 합니다.</span></p>
            )}
          </div>
        )}

        {v.vat.flips && (
          <p className={s.warn}>
            <UiIcon name="alert" size={16} />
            <span>월세에 부가세 {VAT_PCT_TEXT}를 더해 셈하면 환산보증금이 <b>{num(v.vat.converted)}원</b>으로 기준을 넘습니다. &lsquo;부가세 별도&rsquo;로 정한 부가세는 차임에 넣지 않는다는 하급심 판결(수원지방법원 2008나27056)이 있지만, 기준 근처라면 계약서 문구를 함께 확인하세요.</span>
          </p>
        )}

        <ul className={s.notes}>
          <li>
            <UiIcon name="calc" size={16} />
            <span>{v.rentRoom === null
              ? <>보증금만으로 기준({wonKo(r.threshold)})을 넘습니다.</>
              : <>이 보증금이면 월세 <b>{num(v.rentRoom)}원</b>까지 기준 안에 듭니다.</>}</span>
          </li>
          <li>
            <UiIcon name="shield" size={16} />
            <span>{r.small.eligible
              ? <>소액임차인 최우선변제 대상 — 경매·공매 때 보증금 중 <b>{num(r.small.amount)}원</b>까지 다른 담보물권자보다 먼저 받습니다(경매신청 등기 전 대항요건, 건물가액의 {PRIORITY_BUILDING_SHARE.den}분의 {PRIORITY_BUILDING_SHARE.num} 한도).</>
              : <>최우선변제: 환산보증금이 {r.region.label} 기준 {wonKo(r.small.limit)}을 넘어 해당하지 않습니다.</>}</span>
          </li>
          {r.fullyProtected && (
            <li>
              <UiIcon name="info" size={16} />
              <span>증액 뒤 {INCREASE_INTERVAL_YEARS}년 안에는 다시 청구할 수 없습니다(법 제11조②). 서로 합의해 올리거나 기간이 끝난 뒤 새로 계약하면 이 상한이 적용되지 않는다는 대법원 판결(2013다80481)이 있습니다.</span>
            </li>
          )}
        </ul>
      </ResultHero>

      {v.hasValue && (
        <section className={`ui-card ${s.apply}`} aria-labelledby="cl-apply-h">
          <h2 className={s.applyH} id="cl-apply-h">이 임대차에 적용되는 주요 조항</h2>
          <p className={s.applyLead}>{r.fullyProtected
            ? '환산보증금이 기준 이하라 상가건물 임대차보호법이 전부 적용됩니다.'
            : '기준을 넘는 임대차에는 법 제2조제3항이 정한 조항만 적용됩니다.'}</p>
          <ul className={s.applyList}>
            {applied.map(row => (
              <li key={row.jo} className={s.yes}><UiIcon name="check" size={16} /><span>{row.title}<small>{row.jo}</small></span></li>
            ))}
            {notApplied.map(row => (
              <li key={row.jo} className={s.no}><UiIcon name="x" size={16} /><span>{row.title}<small>{row.jo} · 적용 안 됨</small></span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
