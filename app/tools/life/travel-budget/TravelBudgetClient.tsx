/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import s from './travelBudget.module.css'
import {
  CITIES, STYLES, SEASONS, AIRLINES, REGION_LABELS,
  type Style, type Season, type Airline,
  getCity, calcBudget, diagnose, autoFill, DEFAULT_SELECTION,
  fmtMan, fmtCurrency,
} from './travelBudgetUtils'
import ResultBand from '@/components/ResultBand'

type Tab = 'calc' | 'cities' | 'diagnose' | 'compare'

const STORAGE_KEY = 'youtil_travelbudget_v1'

/* 9개 비용 항목 id — 저장된 dirty 복원 시 검증용 */
const ITEM_IDS = ['flight', 'hotel', 'food', 'transport', 'shopping', 'ticket', 'comm', 'insurance', 'etc']

/* 한국인이 자주 가는 주요 도시 — 계산 탭 기본 노출(나머지는 "더보기") */
const POPULAR_CITY_IDS = ['tokyo', 'fukuoka', 'bangkok', 'danang', 'cebu', 'bali']

/* 첫 화면 9개 항목 = 기본 선택의 자동 채우기 값 — 결과가 '평균 대비 0%'로 시작하고 가이드 계산 예시와 일치 */
const D = DEFAULT_SELECTION
const INIT = autoFill(D)

export default function TravelBudgetClient() {
  const [tab, setTab] = useState<Tab>('calc')

  /* 공통 입력 */
  const [cityId, setCityId] = useState(D.cityId)
  const [style, setStyle] = useState<Style>(D.style)
  const [days, setDays] = useState(String(D.days))
  const [people, setPeople] = useState(String(D.people))
  const [season, setSeason] = useState<Season>(D.season)
  const [airline, setAirline] = useState<Airline>(D.airline)

  /* 9 항목 (만원) */
  const [flight, setFlight] = useState(String(INIT.flight))
  const [hotel, setHotel] = useState(String(INIT.hotel))
  const [food, setFood] = useState(String(INIT.food))
  const [transport, setTransport] = useState(String(INIT.transport))
  const [shopping, setShopping] = useState(String(INIT.shopping))
  const [ticket, setTicket] = useState(String(INIT.ticket))
  const [comm, setComm] = useState(String(INIT.comm))
  const [insurance, setInsurance] = useState(String(INIT.insurance))
  const [etc, setEtc] = useState(String(INIT.etc))

  const [reservePct, setReservePct] = useState(10)

  /* 환율 */
  const [krwRate, setKrwRate] = useState('')

  /* 검색 (탭 2) */
  const [search, setSearch] = useState('')
  const [showAllCities, setShowAllCities] = useState(false)

  /* 사용자가 직접 고친 항목 — 도시·스타일·시즌·항공사를 바꿀 때 이 항목은 다시 채우지 않음 */
  const [dirty, setDirty] = useState<Record<string, boolean>>({})

  /* localStorage */
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j: unknown = JSON.parse(raw)
      if (!j || typeof j !== 'object') return
      const o = j as Record<string, unknown>
      const str = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null)
      if (typeof o.cityId === 'string' && CITIES.some((c) => c.id === o.cityId)) setCityId(o.cityId)
      if (STYLES.some((st) => st.id === o.style)) setStyle(o.style as Style)
      if (str(o.days)) setDays(str(o.days)!)
      if (str(o.people)) setPeople(str(o.people)!)
      if (SEASONS.some((sn) => sn.id === o.season)) setSeason(o.season as Season)
      if (AIRLINES.some((a) => a.id === o.airline)) setAirline(o.airline as Airline)
      if (str(o.flight)) setFlight(str(o.flight)!)
      if (str(o.hotel)) setHotel(str(o.hotel)!)
      if (str(o.food)) setFood(str(o.food)!)
      if (str(o.transport)) setTransport(str(o.transport)!)
      if (str(o.shopping)) setShopping(str(o.shopping)!)
      if (str(o.ticket)) setTicket(str(o.ticket)!)
      if (str(o.comm)) setComm(str(o.comm)!)
      if (str(o.insurance)) setInsurance(str(o.insurance)!)
      if (str(o.etc)) setEtc(str(o.etc)!)
      // 0%도 유효값 — falsy 체크로 버리지 않음
      if (typeof o.reservePct === 'number' && Number.isFinite(o.reservePct) && o.reservePct >= 0 && o.reservePct <= 50) setReservePct(o.reservePct)
      if (str(o.krwRate)) setKrwRate(str(o.krwRate)!)
      /* 직접 고친 항목 표시 — 새로고침 뒤 선택을 바꿔도 사용자 값이 평균값으로 덮이지 않게 */
      if (o.dirty && typeof o.dirty === 'object' && !Array.isArray(o.dirty)) {
        setDirty(Object.fromEntries(
          Object.entries(o.dirty as Record<string, unknown>).filter(([k, v]) => ITEM_IDS.includes(k) && v === true),
        ) as Record<string, boolean>)
      }
    } catch {}
  }, [])
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        cityId, style, days, people, season, airline,
        flight, hotel, food, transport, shopping, ticket, comm, insurance, etc,
        reservePct, krwRate, dirty,
      }))
    } catch {}
  }, [cityId, style, days, people, season, airline, flight, hotel, food, transport, shopping, ticket, comm, insurance, etc, reservePct, krwRate, dirty])

  /* 자동 채움 — override 로 setState 직후의 stale state 회피.
     onlyClean=true면 사용자가 직접 고친(dirty) 항목은 건드리지 않음 */
  type Sel = { cityId?: string; style?: Style; season?: Season; airline?: Airline }
  const fillAuto = (override?: Style | Sel, onlyClean = false) => {
    const o: Sel = typeof override === 'string' ? { style: override } : (override ?? {})
    const a = autoFill({
      cityId: o.cityId ?? cityId, style: o.style ?? style,
      days: parseInt(days) || 1, people: parseInt(people) || 1,
      season: o.season ?? season, airline: o.airline ?? airline,
    })
    const put = (id: string, set: (v: string) => void, v: number) => { if (!onlyClean || !dirty[id]) set(String(v)) }
    put('flight', setFlight, a.flight)
    put('hotel', setHotel, a.hotel)
    put('food', setFood, a.food)
    put('transport', setTransport, a.transport)
    put('shopping', setShopping, a.shopping)
    put('ticket', setTicket, a.ticket)
    put('comm', setComm, a.comm)
    put('insurance', setInsurance, a.insurance)
    put('etc', setEtc, a.etc)
    if (!onlyClean) setDirty({})
  }

  /* 도시·스타일·시즌·항공사 변경 — 직접 고치지 않은 항목은 새 조건 평균으로 다시 채움 */
  const changeSelection = (sel: Sel) => {
    if (sel.cityId && sel.cityId !== cityId) {
      /* 통화가 다른 도시로 바꾸면 이전 통화 기준으로 입력한 환율을 비움 */
      if (getCity(sel.cityId).currency !== getCity(cityId).currency) setKrwRate('')
      setCityId(sel.cityId)
    }
    if (sel.style) setStyle(sel.style)
    if (sel.season) setSeason(sel.season)
    if (sel.airline) setAirline(sel.airline)
    fillAuto(sel, true)
  }

  /* 계산 */
  // 음수·이상 입력 방어: 모든 항목 0 이상으로 클램프
  const nn = (v: string) => Math.max(0, parseFloat(v) || 0)
  const inp = useMemo(() => ({
    cityId, style, days: parseInt(days) || 1, people: parseInt(people) || 1, season, airline,
    flight: nn(flight),
    hotel: nn(hotel),
    food: nn(food),
    transport: nn(transport),
    shopping: nn(shopping),
    ticket: nn(ticket),
    comm: nn(comm),
    insurance: nn(insurance),
    etc: nn(etc),
    reservePct,
  }), [cityId, style, days, people, season, airline, flight, hotel, food, transport, shopping, ticket, comm, insurance, etc, reservePct])

  const result = useMemo(() => calcBudget(inp), [inp])
  const city = getCity(cityId)
  const rawRate = parseFloat(krwRate)
  const rate = rawRate > 0 ? rawRate : city.defaultRate
  const rateBase = city.defaultRateBase ?? 1
  const totalNative = (result.total * 10000) / rate * rateBase

  /* 도시 평균 (1인 기준 만원) */
  // 평균 = 자동 추천(autoFill) 그대로의 예산. 결과와 같은 항목·예비비 기준이라
  // 자동값을 쓰면 "평균 대비 0%"가 나온다 (이전엔 입장권·통신·보험·예비비가 빠져 항상 +X%).
  const avgPerPerson = useMemo(() => {
    const a = autoFill({ cityId, style, days: inp.days, people: inp.people, season, airline })
    return calcBudget({ cityId, style, days: inp.days, people: inp.people, season, airline, ...a, reservePct }).perPerson
  }, [cityId, style, inp.days, inp.people, season, airline, reservePct])
  const myPerPerson = result.perPerson
  const vsAvgPct = avgPerPerson > 0 ? ((myPerPerson - avgPerPerson) / avgPerPerson) * 100 : 0

  /* 진단 (탭 3) */
  const diagnosis = useMemo(() => diagnose(inp), [inp])

  /* 3 스타일 비교 (탭 4) */
  const styleComparison = useMemo(() => {
    return STYLES.map((st) => {
      const a = autoFill({ cityId, style: st.id, days: inp.days, people: inp.people, season, airline })
      const r = calcBudget({
        ...inp, style: st.id,
        flight: a.flight, hotel: a.hotel, food: a.food, transport: a.transport,
        shopping: a.shopping, ticket: a.ticket, comm: a.comm, insurance: a.insurance, etc: a.etc,
      })
      return { style: st, result: r }
    })
  }, [cityId, inp, season, airline])

  /* 도시 검색 (탭 2) */
  const filteredCities = useMemo(() => {
    if (!search) return CITIES
    const q = search.toLowerCase()
    return CITIES.filter((c) => c.name.toLowerCase().includes(q) || c.shortName.toLowerCase().includes(q))
  }, [search])

  /* 계산 탭 도시 그리드 — 주요 도시(+선택 도시)만 기본, 더보기 시 전체 */
  const displayCities = useMemo(() => {
    if (showAllCities) return CITIES
    return CITIES.filter((c) => POPULAR_CITY_IDS.includes(c.id) || c.id === cityId)
  }, [showAllCities, cityId])

  return (
    <div className={s.wrap}>
      {/* 안내 */}
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/life/travel-tip', label: '해외여행 팁' },
          { href: '/tools/life/lotto', label: '로또 번호 생성기' },
          { href: '/tools/life/dutch', label: '더치페이 계산기' }
        ]}
      >
        사용 안내 평균 데이터는 일반 참고치 — 시기·환율·개인 취향에 따라 큰 차이. 항공권은 시즌·항공사·예매 시점에 따라 변동 큼 (스카이스캐너·구글 항공권 비교 권장). 환율은 사용자 입력 (실시간 X) — 환율 별도 확인 필요.
      </Disclaimer>

      {/* 탭 */}
      <div className={`${s.tabs} ${s.tabs4}`} role="tablist" aria-label="여행 예산 모드">
        {([
          { id: 'calc',     label: '예산 계산' },
          { id: 'cities',   label: '도시별 평균' },
          { id: 'diagnose', label: '항목 진단' },
          { id: 'compare',  label: '3 스타일' },
        ] as { id: Tab; label: string }[]).map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`${s.tab} ${tab === t.id ? s.tabActive : ''}`}
            onClick={() => setTab(t.id)}
            type="button"
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ════════ 탭 1: 예산 계산 ════════ */}
      {tab === 'calc' && (
        <>
          <div className={s.card}>
            <span className={s.cardLabel}>여행 도시 ({CITIES.length}개)</span>
            <div className={s.cityGrid} role="group" aria-label="여행 도시 선택">
              {displayCities.map((c) => (
                <button
                  key={c.id}
                  aria-pressed={cityId === c.id}
                  className={`${s.cityBtn} ${cityId === c.id ? s.cityBtnActive : ''}`}
                  onClick={() => changeSelection({ cityId: c.id })}
                  type="button"
                >
                  <span className={s.cityFlag} aria-hidden="true">{c.flag}</span>
                  <span className={s.cityName}>{c.shortName}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              className={s.pill}
              style={{ marginTop: 10 }}
              aria-expanded={showAllCities}
              onClick={() => setShowAllCities((v) => !v)}
            >
              {showAllCities ? '▲ 주요 도시만 보기' : `▼ 전체 ${CITIES.length}개 도시 보기`}
            </button>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>스타일 · 시즌 · 항공사</span>
            <div className={s.field}>
              <label className={s.fieldLabel}>여행 스타일</label>
              <div className={s.pillRow} role="group" aria-label="여행 스타일">
                {STYLES.map((st) => (
                  <button
                    key={st.id}
                    aria-pressed={style === st.id}
                    className={`${s.pill} ${style === st.id ? s.pillActive : ''}`}
                    onClick={() => changeSelection({ style: st.id })}
                    type="button"
                    style={{ borderColor: style === st.id ? st.color : undefined }}
                  >
                    {st.emoji} {st.label}
                  </button>
                ))}
              </div>
            </div>
            <div className={s.row2}>
              <div className={s.field}>
                <label className={s.fieldLabel}>시즌</label>
                <div className={s.pillRow} role="group" aria-label="여행 시즌">
                  {SEASONS.map((sn) => (
                    <button
                      key={sn.id}
                      aria-pressed={season === sn.id}
                      className={`${s.pill} ${season === sn.id ? s.pillActive : ''}`}
                      onClick={() => changeSelection({ season: sn.id })}
                      type="button"
                    >
                      {sn.emoji} {sn.label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
              <div className={s.field}>
                <label className={s.fieldLabel}>항공사</label>
                <div className={s.pillRow} role="group" aria-label="항공사 유형">
                  {AIRLINES.map((a) => (
                    <button
                      key={a.id}
                      aria-pressed={airline === a.id}
                      className={`${s.pill} ${airline === a.id ? s.pillActive : ''}`}
                      onClick={() => changeSelection({ airline: a.id })}
                      type="button"
                      title={a.desc}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button className={s.autoBtn} onClick={() => fillAuto()} type="button">
              도시·스타일·시즌으로 9 항목 자동 채우기
            </button>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>여행 기간 · 인원</span>
            <div className={s.row2}>
              <div className={s.field}>
                <label className={s.fieldLabel} id="tb-days-label">여행 일수 ({days}일)</label>
                <input
                  type="range"
                  min={1} max={30} step={1}
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                  className={s.slider}
                  aria-labelledby="tb-days-label"
                  aria-valuetext={`${days}일`}
                />
                <div className={s.pillRow} style={{ marginTop: 8 }} role="group" aria-label="여행 일수 빠른 선택">
                  {[3, 5, 7, 10, 14].map((d) => (
                    <button key={d} aria-pressed={parseInt(days) === d} className={`${s.pill} ${parseInt(days) === d ? s.pillActive : ''}`} onClick={() => setDays(String(d))} type="button">
                      {d}일
                    </button>
                  ))}
                </div>
              </div>
              <div className={s.field}>
                <label className={s.fieldLabel} id="tb-people-label">인원 ({people}명)</label>
                <input
                  type="range"
                  min={1} max={10} step={1}
                  value={people}
                  onChange={(e) => setPeople(e.target.value)}
                  className={s.slider}
                  aria-labelledby="tb-people-label"
                  aria-valuetext={`${people}명`}
                />
                <div className={s.pillRow} style={{ marginTop: 8 }} role="group" aria-label="인원 빠른 선택">
                  {[1, 2, 4, 6].map((p) => (
                    <button key={p} aria-pressed={parseInt(people) === p} className={`${s.pill} ${parseInt(people) === p ? s.pillActive : ''}`} onClick={() => setPeople(String(p))} type="button">
                      {p}명
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>9 항목 입력 (만원)</span>
            <div className={s.itemGrid}>
              {[
                { id: 'flight',    emoji: '✈️', label: '항공권 (왕복 1인)',  v: flight,    set: setFlight,    perPerson: true },
                { id: 'hotel',     emoji: '🏨', label: '숙박 (1박 1인)',      v: hotel,     set: setHotel,     perPerson: true },
                { id: 'food',      emoji: '🍽️', label: '식비 (1일 1인)',      v: food,      set: setFood,      perPerson: true },
                { id: 'transport', emoji: '🚕', label: '교통·투어 (1일 1인)', v: transport, set: setTransport, perPerson: true },
                { id: 'shopping',  emoji: '🛍️', label: '쇼핑 (총액)',         v: shopping,  set: setShopping,  perPerson: false },
                { id: 'ticket',    emoji: '🎟️', label: '입장권·액티비티 (총액)', v: ticket,   set: setTicket,    perPerson: false },
                { id: 'comm',      emoji: '📱', label: '통신·로밍 (총액)',    v: comm,      set: setComm,      perPerson: false },
                { id: 'insurance', emoji: '🛡️', label: '여행자보험 (1인)',    v: insurance, set: setInsurance, perPerson: true },
                { id: 'etc',       emoji: '💵', label: '기타 (총액)',         v: etc,       set: setEtc,       perPerson: false },
              ].map((it) => (
                <div key={it.id} className={s.itemCard}>
                  <label className={s.itemLabel} htmlFor={`tb-item-${it.id}`}>
                    {it.emoji} {it.label}
                  </label>
                  <input
                    id={`tb-item-${it.id}`}
                    type="number" inputMode="decimal"
                    className={s.input}
                    aria-label={`${it.label} (만원)`}
                    value={it.v}
                    onChange={(e) => { it.set(e.target.value); setDirty((d) => (d[it.id] ? d : { ...d, [it.id]: true })) }}
                    min={0}
                    step={1}
                  />
                </div>
              ))}
            </div>
            <p className={s.helpText}>💡 도시·스타일·시즌·항공사를 바꾸면 직접 고치지 않은 항목은 새 조건의 평균값으로 다시 채워져요. 숙박은 <strong style={{ color: 'var(--text)' }}>(여행일수 − 1)박</strong>으로 계산됩니다 (예: 5일 → 4박, 1일 → 0박). 식비·교통은 매일 발생. 모든 항목은 <strong style={{ color: 'var(--text)' }}>1인 단위</strong> — 2인 1실·택시 분담 시 실제는 더 저렴할 수 있어요.</p>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>예비비 · 환율</span>
            <div className={s.row2}>
              <div className={s.field}>
                <label className={s.fieldLabel}>예비비 ({reservePct}%)</label>
                <div className={s.pillRow} role="group" aria-label="예비비 비율">
                  {[5, 10, 15, 20].map((p) => (
                    <button
                      key={p}
                      aria-pressed={reservePct === p}
                      className={`${s.pill} ${reservePct === p ? s.pillActive : ''}`}
                      onClick={() => setReservePct(p)}
                      type="button"
                    >
                      {p}%
                    </button>
                  ))}
                </div>
                <p className={s.helpText}>일반 10%, 새 국가·장기 15~20% 권장</p>
              </div>
              <div className={s.field}>
                <label className={s.fieldLabel} htmlFor="tb-rate">환율 (1{city.currencyUnit}{city.defaultRateBase && city.defaultRateBase > 1 ? `(${city.defaultRateBase})` : ''} = ? 원)</label>
                <input
                  id="tb-rate"
                  type="number" inputMode="decimal"
                  className={s.input}
                  aria-label={`환율 1 ${city.currency} 당 원화`}
                  value={krwRate}
                  onChange={(e) => setKrwRate(e.target.value)}
                  placeholder={String(city.defaultRate)}
                />
                <p className={s.helpText}>기본값 {city.defaultRate}원</p>
              </div>
            </div>
          </div>

          {/* 메인 결과 */}
          <ResultBand>
            <div className={`${s.hero} ui-receipt`} role="status" aria-live="polite">
              <p className={s.heroLabel}>{city.flag} {city.shortName} · {STYLES.find((s) => s.id === style)!.label} · {inp.days}일 · {inp.people}명</p>
              <p className={s.heroValue}>
                총 <strong><RollingNumber value={fmtMan(result.total)} /></strong>
              </p>
              <p className={s.heroSub}>
                1인 <strong style={{ color: 'var(--accent)' }}>{fmtMan(result.perPerson)}</strong>
                {' · '}1인 하루 <strong style={{ color: 'var(--accent)' }}>{fmtMan(result.perPerson / inp.days)}</strong>
                {' · '}전체 하루 <strong>{fmtMan(result.perDay)}</strong>
                <br />현지 통화 ≈ <strong>{fmtCurrency(totalNative, city.currencyUnit, totalNative > 1000 ? 0 : 2)}</strong>
                {' · '}도시 평균 대비 <strong style={{ color: vsAvgPct > 30 ? 'var(--pink-600)' : vsAvgPct < -30 ? 'var(--teal-600)' : 'var(--text)' }}>
                  {vsAvgPct > 0 ? '+' : ''}{vsAvgPct.toFixed(0)}%
                </strong>
              </p>
            </div>
          </ResultBand>

          {/* 도넛 차트 */}
          <div className={s.card}>
            <span className={s.cardLabel}>항목별 비중</span>
            <DonutChart items={result.items} total={result.subTotal} />
          </div>

          {/* 항목별 표 */}
          <div className={s.card}>
            <span className={s.cardLabel}>항목별 상세</span>
            <div className={s.tableScroll}>
              <table className={s.detailTable}>
                <thead>
                  <tr>
                    <th scope="col">항목</th>
                    <th scope="col">1인</th>
                    <th scope="col">총액</th>
                    <th scope="col">비중</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((it) => (
                    <tr key={it.id}>
                      <td>{it.emoji} {it.label}</td>
                      <td className={s.cellMono}>{fmtMan(it.perPerson)}</td>
                      <td className={s.cellMono}>{fmtMan(it.total)}</td>
                      <td className={s.cellMono} style={{ color: it.color }}>{result.subTotal > 0 ? `${((it.total / result.subTotal) * 100).toFixed(1)}%` : '—'}</td>
                    </tr>
                  ))}
                  <tr className={s.cellSubtitle}><td colSpan={4}>소계의 100% (예비비 별도)</td></tr>
                  <tr><td>💰 예비비 ({reservePct}%)</td><td className={s.cellMono}>{fmtMan(result.reserve / inp.people)}</td><td className={s.cellMono}>{fmtMan(result.reserve)}</td><td className={s.cellMono}>+{reservePct}%</td></tr>
                  <tr className={s.cellTotal}>
                    <td><strong>총 합계 (소계+예비비)</strong></td>
                    <td className={`${s.cellMono} ${s.cellAccent}`}><strong>{fmtMan(result.perPerson)}</strong></td>
                    <td className={`${s.cellMono} ${s.cellAccent}`}><strong>{fmtMan(result.total)}</strong></td>
                    <td className={s.cellMono}>—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ════════ 탭 2: 도시별 평균 ════════ */}
      {tab === 'cities' && (
        <>
          <div className={s.card}>
            <span className={s.cardLabel}>도시 검색 ({CITIES.length}개)</span>
            <input
              type="text"
              className={s.input}
              aria-label="도시 검색"
              placeholder="도시 검색 (예: 도쿄, 파리, 발리)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className={s.cityCardGrid}>
            {filteredCities.map((c) => (
              <button
                key={c.id}
                className={`${s.cityCard} ${cityId === c.id ? s.cityCardActive : ''}`}
                onClick={() => {
                  changeSelection({ cityId: c.id })
                  setTab('calc')
                }}
                type="button"
              >
                <p className={s.cityCardHead}>
                  <span className={s.cityCardFlag}>{c.flag}</span>
                  <strong>{c.name}</strong>
                  <span className={s.cityCardRegion}>{REGION_LABELS[c.region]}</span>
                </p>
                <div className={s.cityCardStyles}>
                  {STYLES.map((st) => {
                    const sty = c.styles[st.id]
                    const total = sty.hotel + sty.food + sty.transport
                    return (
                      <div key={st.id} className={s.cityCardStyle}>
                        <span className={s.cityCardStyleLabel} style={{ color: st.color }}>{st.emoji} {st.label}</span>
                        <span className={s.cityCardStyleVal}>{total}만원/일</span>
                        <span className={s.cityCardStyleBreak}>
                          🏨{sty.hotel} 🍽️{sty.food} 🚕{sty.transport}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </button>
            ))}
          </div>

          <div className={s.warnCard}>
            <strong>데이터 안내</strong>
            <p>
              표시 금액은 <strong>1박 1인 기준 만원 단위 평균치</strong>입니다 (숙박+식비+교통/투어).<br />
              항공권은 별도 — 일본 LCC 비수기 약 25만원, 동남아 35만원, 미국·유럽 90~100만원.<br />
              실제 비용은 시기·환율·취향에 따라 ±30% 변동 — 본인 조건으로 계산해 보세요.
            </p>
          </div>
        </>
      )}

      {/* ════════ 탭 3: 항목 진단 ════════ */}
      {tab === 'diagnose' && (
        <>
          <div className={`${s.hero} ui-receipt`}>
            <p className={s.heroLabel}>본인 입력 vs {city.shortName} {STYLES.find((s) => s.id === style)!.label} 평균</p>
            <p className={s.heroValue}>
              {vsAvgPct > 0 ? '+' : ''}<strong><RollingNumber value={vsAvgPct.toFixed(0)} />%</strong>
            </p>
            <p className={s.heroSub}>
              본인 1인 {fmtMan(myPerPerson)} · 평균 약 {fmtMan(avgPerPerson)}
            </p>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>항목별 비교</span>
            <div className={s.diagGrid}>
              {diagnosis.map((d) => {
                const max = Math.max(d.user, d.avg, 1)
                const userW = (d.user / max) * 100
                const avgW = (d.avg / max) * 100
                const colorMap = {
                  low:    'var(--cyan-600)',
                  normal: 'var(--teal-600)',
                  high:   'var(--amber-600)',
                  over:   'var(--pink-600)',
                }
                return (
                  <div key={d.id} className={s.diagCard}>
                    <p className={s.diagHead}>
                      {d.emoji} <strong>{d.label}</strong>
                      <span className={s.diagDiff} style={{ color: colorMap[d.status] }}>
                        {d.diffPct > 0 ? '+' : ''}{d.diffPct.toFixed(0)}%
                      </span>
                    </p>
                    <div className={s.diagBars}>
                      <div className={s.diagBarRow}>
                        <span className={s.diagBarLabel}>본인</span>
                        <div className={s.diagBarTrack}>
                          <div className={s.diagBarFill} style={{ width: `${userW}%`, background: colorMap[d.status] }}>
                            <span>{fmtMan(d.user)}</span>
                          </div>
                        </div>
                      </div>
                      <div className={s.diagBarRow}>
                        <span className={s.diagBarLabel}>평균</span>
                        <div className={s.diagBarTrack}>
                          <div className={s.diagBarFill} style={{ width: `${avgW}%`, background: 'rgba(232, 151, 87, 0.5)' }}>
                            <span>{fmtMan(d.avg)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 절감 팁 */}
          <div className={s.card}>
            <span className={s.cardLabel}>절감 가능 항목 추천</span>
            <div className={s.tipGrid}>
              {[
                { emoji: '🏨', t: '숙박 절감', d: '호스텔(2~5만원)·에어비앤비·게스트하우스·유스호스텔 활용' },
                { emoji: '🍽️', t: '식비 절감', d: '로컬 식당(현지가)·편의점·시장·구글맵 평점 4.0+ 검색' },
                { emoji: '🚕', t: '교통 절감', d: '대중교통 패스(JR·도쿄 메트로·옥토퍼스)·도보·자전거 대여' },
                { emoji: '🛍️', t: '쇼핑 절감', d: '면세 환급(Tax Refund)·아울렛·세일 시즌·중고시장' },
                { emoji: '✈️', t: '항공권 절감', d: '비수기 + 화요일 새벽·LCC·경유편·3개월 전 예매' },
                { emoji: '📱', t: '통신 절감', d: 'eSim(코코·에어랄로 1주 1~3만원)·Wi-Fi 도시락' },
              ].map((t, i) => (
                <div key={i} className={s.tipCard}>
                  <p className={s.tipHead}>{t.emoji} <strong>{t.t}</strong></p>
                  <p className={s.tipDesc}>{t.d}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ════════ 탭 4: 3 스타일 비교 ════════ */}
      {tab === 'compare' && (
        <>
          <div className={s.hero}>
            <p className={s.heroLabel}>{city.flag} {city.shortName} · {inp.days}일 · {inp.people}명</p>
            <p className={s.heroValue}>3 스타일 동시 비교</p>
            <p className={s.heroSub}>같은 일정에 배낭·중간·럭셔리 견적</p>
          </div>

          <div className={s.styleCompareGrid}>
            {styleComparison.map((sc) => (
              <div
                key={sc.style.id}
                className={`${s.styleCompareCard} ${style === sc.style.id ? s.styleCompareActive : ''}`}
                style={{ borderTopColor: sc.style.color }}
              >
                <p className={s.styleCompareHead}>
                  <span style={{ fontSize: 28 }}>{sc.style.emoji}</span>
                  <strong>{sc.style.label}</strong>
                </p>
                <p className={s.styleCompareDesc}>{sc.style.desc}</p>
                <p className={s.styleCompareTotal} style={{ color: sc.style.color }}>
                  {fmtMan(sc.result.total)}
                </p>
                <p className={s.styleComparePer}>
                  1인 <strong>{fmtMan(sc.result.perPerson)}</strong><br />
                  하루 <strong>{fmtMan(sc.result.perDay)}</strong>
                </p>
                <button
                  className={s.styleSelectBtn}
                  onClick={() => {
                    setStyle(sc.style.id)
                    fillAuto({ style: sc.style.id })
                    setTab('calc')
                  }}
                  type="button"
                >
                  이 스타일로 시작
                </button>
              </div>
            ))}
          </div>

          {/* 차액 비교 */}
          <div className={s.card}>
            <span className={s.cardLabel}>차액 비교</span>
            <div className={s.tableScroll}>
              <table className={s.detailTable}>
                <thead>
                  <tr>
                    <th scope="col">스타일</th>
                    <th scope="col">총액</th>
                    <th scope="col">1인</th>
                    <th scope="col">배낭 대비</th>
                  </tr>
                </thead>
                <tbody>
                  {styleComparison.map((sc) => {
                    const diff = sc.result.total - styleComparison[0].result.total
                    return (
                      <tr key={sc.style.id}>
                        <td>{sc.style.emoji} {sc.style.label}</td>
                        <td className={`${s.cellMono} ${s.cellAccent}`}>{fmtMan(sc.result.total)}</td>
                        <td className={s.cellMono}>{fmtMan(sc.result.perPerson)}</td>
                        <td className={s.cellMono} style={{ color: diff > 0 ? 'var(--orange-600)' : 'var(--muted)' }}>
                          {diff === 0 ? '기준' : `+${fmtMan(diff)}`}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className={s.warnCard}>
            <strong>스타일 선택 팁</strong>
            <p>
              • <strong>🎒 배낭</strong>: 호스텔·로컬식·대중교통. 1인 하루 약 5~20만원, 자유로움<br />
              • <strong>🧳 중간</strong>: 3~4성 호텔·일반 식당·기본 투어. 1인 하루 약 12~40만원, 가성비 최고<br />
              • <strong>🥂 럭셔리</strong>: 5성·고급식·프라이빗. 1인 하루 약 30~100만원, 휴식·기념일<br />
              <span style={{ fontSize: 13, color: 'var(--muted)' }}>(현지비 1인 하루, 항공 제외 · 동남아 낮고 일본·유럽·미국 높음)</span><br />
              <br />
              일반 한국 여행객은 <strong>중간 스타일</strong>이 가장 만족도 ↑. 신혼·기념일은 럭셔리, 학생·장기여행은 배낭.
            </p>
          </div>
        </>
      )}

      {/* 크로스링크 */}
      <Link href="/tools/life/travel-tip" className={s.crossLink}>
        해외여행 팁 계산기 → 19개국 × 9 서비스 + 만족도 + 원화 환산
      </Link>
    </div>
  )
}

/* ─────────────────────────────────────────────
   도넛 차트
   ───────────────────────────────────────────── */
interface DonutItem { id: string; label: string; total: number; color: string; emoji: string }

function DonutChart({ items, total }: { items: DonutItem[]; total: number }) {
  const filtered = items.filter((it) => it.total > 0)
  if (filtered.length === 0 || total <= 0) return <p style={{ fontSize: 14, color: 'var(--muted)' }}>입력값 없음</p>

  const cx = 100, cy = 100, rOuter = 80, rInner = 50

  function describeArc(startAngle: number, endAngle: number) {
    const x1 = cx + rOuter * Math.cos(startAngle)
    const y1 = cy + rOuter * Math.sin(startAngle)
    const x2 = cx + rOuter * Math.cos(endAngle)
    const y2 = cy + rOuter * Math.sin(endAngle)
    const x3 = cx + rInner * Math.cos(endAngle)
    const y3 = cy + rInner * Math.sin(endAngle)
    const x4 = cx + rInner * Math.cos(startAngle)
    const y4 = cy + rInner * Math.sin(startAngle)
    const large = endAngle - startAngle > Math.PI ? 1 : 0
    return `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${large} 0 ${x4} ${y4} Z`
  }

  const slices = filtered.reduce<{ d: DonutItem; cum: number }[]>((acc, d) => {
    const last = acc.length > 0 ? acc[acc.length - 1] : null
    const cum = last ? last.cum + last.d.total : 0
    acc.push({ d, cum })
    return acc
  }, [])

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', gap: 14, alignItems: 'center' }}
      className="donut-wrap"
    >
      <svg viewBox="0 0 200 200" width="100%" style={{ maxWidth: 220 }} aria-hidden="true">
        {slices.map(({ d, cum }) => {
          const startAngle = (cum / total) * Math.PI * 2 - Math.PI / 2
          const endAngle = ((cum + d.total) / total) * Math.PI * 2 - Math.PI / 2
          return <path key={d.id} d={describeArc(startAngle, endAngle)} fill={d.color} opacity={0.85} />
        })}
        <circle cx={cx} cy={cy} r={rInner - 2} fill="var(--bg2)" />
        <text x={cx} y={cy - 4} fill="var(--muted)" fontSize="10" textAnchor="middle">총 (예비비 X)</text>
        <text x={cx} y={cy + 14} fill="var(--accent)" fontSize="13" textAnchor="middle" fontWeight="800">
          {fmtMan(total)}
        </text>
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((d) => (
          <div key={d.id} style={{ display: 'grid', gridTemplateColumns: '14px 1fr auto', alignItems: 'center', gap: 8, fontSize: 14 }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: d.color }} />
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{d.emoji} {d.label}</span>
            <span style={{ fontFamily: 'var(--font-sans)', color: 'var(--muted)', fontWeight: 700 }}>
              {fmtMan(d.total)} ({((d.total / total) * 100).toFixed(0)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
