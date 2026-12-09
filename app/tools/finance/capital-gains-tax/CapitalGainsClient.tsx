'use client'

import { useEffect, useMemo, useState } from 'react'
import { marginalRate } from '@/lib/krIncomeTax'
import {
  calcCapitalGains,
  CG_HIGH_PRICE_THRESHOLD,
  CG_LOCAL_TAX_RATE,
  CG_SHORT_UNDER1_RATE,
  CG_SHORT_UNDER2_RATE,
  CG_PRESALE_RATE,
  ltsdTable1Rate,
  ltsdTable2HoldRate,
  ltsdTable2LiveRate,
  type CapitalGainsInput,
  type PropertyType,
} from './capitalGainsUtils'
import {
  CG_LONG_RESIDENCE_DEDUCTION as LRD, LTSD_ONE_HOUSE_PERIODS, CG_SHORT_TERM_YEARS as U, CG_ONE_HOUSE_MIN_HOLD_YEARS,
  CG_ADJUSTED_LIVE_REQUIREMENT, LTSD_MIN_HOLD_YEARS, LTSD_TABLE2_MIN_LIVE_YEARS,
} from '@/lib/krCapitalGainsTax'
import { todayStr } from '@/lib/date'
import RollingNumber from '@/components/RollingNumber'
import s from './capitalGains.module.css'
import ResultBand from '@/components/ResultBand'

const STORAGE_KEY = 'youtil:capital-gains-tax:last-input-v1'

/* 입력 상한 — 1,000억 클램프 (그 이상은 비현실적·오타) */
const AMOUNT_MAX = 100_000_000_000
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/

const PROPERTY_TYPES: { id: PropertyType; label: string }[] = [
  { id: 'house', label: '주택·조합원입주권' },
  { id: 'presale', label: '분양권' },
]

/* ── 표시·파싱 유틸 (법정 수치 없음) ── */
function fmtWon(n: number): string {
  return Math.round(n).toLocaleString('ko-KR')
}
function commafy(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '')
  if (!digits) return ''
  return parseInt(digits, 10).toLocaleString('ko-KR')
}
function parseAmount(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '')
  return digits ? Math.min(AMOUNT_MAX, parseInt(digits, 10)) : 0
}
/** ISO(YYYY-MM-DD) → 로컬 자정 Date. 'T00:00:00' 접미로 UTC 해석 회피 (CLAUDE.md) */
function parseIso(iso: string): Date {
  return new Date(iso + 'T00:00:00')
}
function isValidIso(iso: string): boolean {
  if (!ISO_RE.test(iso)) return false
  const d = parseIso(iso)
  return !Number.isNaN(d.getTime())
}
/** 보유기간 = 달력 기준 만(滿) 연·월. 양도세는 취득일의 N년 후 같은 날에 만 N년이 되는
 *  '생일 계산식'을 쓰므로, 일수/365.25(윤년 미포함 시 만 1·2년이 경계 미달로 떨어짐)이 아니라
 *  연·월·일 분해로 산정한다. years(만 연수)가 단기세율·비과세·장특공 경계 판정의 기준. */
function holdPeriod(acquireIso: string, saleIso: string): { years: number; months: number } {
  if (!isValidIso(acquireIso) || !isValidIso(saleIso)) return { years: 0, months: 0 }
  const a = parseIso(acquireIso)
  const s = parseIso(saleIso)
  if (s.getTime() <= a.getTime()) return { years: 0, months: 0 }
  let total = (s.getFullYear() - a.getFullYear()) * 12 + (s.getMonth() - a.getMonth())
  if (s.getDate() < a.getDate()) total -= 1 // 일(day)이 덜 찼으면 직전 달까지만 만(滿)으로 인정
  total = Math.max(0, total)
  return { years: Math.floor(total / 12), months: total % 12 }
}
function fmtPct(rate: number): string {
  return `${(Math.round(rate * 1000) / 10).toLocaleString('ko-KR')}%`
}
/* 장기보유특별공제 공제율표(2027.12.31 양도분까지) — lib 함수로 그린다(손으로 치지 않기).
   표1(일반)·표2(1세대1주택 보유분 + 거주분, 합계는 보유·거주 최대의 합)의 한도에 닿은 칸에 '(한도)' */
const LTSD_MAX_T1 = ltsdTable1Rate(99)
const LTSD_MAX_HOLD = ltsdTable2HoldRate(99)
const LTSD_MAX_LIVE = ltsdTable2LiveRate(99)
const LTSD_ROWS = [3, 5, 10, 15].map((y, i, all) => {
  const t1 = ltsdTable1Rate(y), hold = ltsdTable2HoldRate(y), live = ltsdTable2LiveRate(y)
  const t2Full = hold === LTSD_MAX_HOLD && live === LTSD_MAX_LIVE
  const prevFull = i > 0 && ltsdTable2HoldRate(all[i - 1]) === LTSD_MAX_HOLD && ltsdTable2LiveRate(all[i - 1]) === LTSD_MAX_LIVE
  return {
    y: i === 0 || i === 1 ? `${y}년` : `${y}년 이상`,
    t1: `${fmtPct(t1)}${t1 === LTSD_MAX_T1 ? ' (한도)' : ''}`,
    t2: prevFull ? `${fmtPct(hold + live)} (한도)` : `보유 ${fmtPct(hold)} + 거주 ${fmtPct(live)}${t2Full ? ` = ${fmtPct(hold + live)}` : ''}`,
  }
})
/** 2,500만원 · 30억 — 법정 금액을 문장에 넣을 때 */
const fmtMan = (n: number) => `${(n / 10_000).toLocaleString('ko-KR')}만원`
const fmtEok = (n: number) => `${(n / 100_000_000).toLocaleString('ko-KR')}억원`
/** 'YYYY-MM-DD' → '2027년 1월 1일' */
function fmtKrDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일`
}
/** 2028.1.1 이후 양도분부터 장기보유특별공제가 장기거주 소득공제로 바뀐다(계산은 2027년까지의 공제율) */
const LTSD_REFORM_FROM = LTSD_ONE_HOUSE_PERIODS[1].from
/** 비과세 상한 '12억' — 배지·안내 문구 */
const TH_EOK = `${CG_HIGH_PRICE_THRESHOLD / 100_000_000}억`

interface Stored {
  salePrice?: unknown
  acquirePrice?: unknown
  expenses?: unknown
  acquireDate?: unknown
  saleDate?: unknown
  oneHouse?: unknown
  liveReqMet?: unknown
  liveYears?: unknown
  propertyType?: unknown
}
function isPropertyType(v: unknown): v is PropertyType {
  return v === 'house' || v === 'presale'
}

export default function CapitalGainsClient() {
  const [salePrice, setSalePrice] = useState('1,500,000,000')
  const [acquirePrice, setAcquirePrice] = useState('1,000,000,000')
  const [expenses, setExpenses] = useState('')
  const [acquireDate, setAcquireDate] = useState('2016-06-01')
  // 양도일 기본값(오늘)은 마운트 후 설정 — SSG 빌드일과 방문일이 달라도 hydration 불일치가 없도록
  const [saleDate, setSaleDate] = useState('')
  const [oneHouse, setOneHouse] = useState(true)
  const [liveReqMet, setLiveReqMet] = useState(true)
  const [liveYears, setLiveYears] = useState('10')
  const [propertyType, setPropertyType] = useState<PropertyType>('house')
  const [copied, setCopied] = useState(false)

  /* localStorage 복원 — 무검증 as 금지: 타입·형식·enum 검증 */
  useEffect(() => {
    if (typeof window === 'undefined') return
    let restoredSale: string | null = null
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j: Stored = JSON.parse(raw)
      if (typeof j.salePrice === 'string') setSalePrice(commafy(j.salePrice))
      if (typeof j.acquirePrice === 'string') setAcquirePrice(commafy(j.acquirePrice))
      if (typeof j.expenses === 'string') setExpenses(commafy(j.expenses))
      if (typeof j.acquireDate === 'string' && isValidIso(j.acquireDate)) setAcquireDate(j.acquireDate)
      if (typeof j.saleDate === 'string' && isValidIso(j.saleDate)) restoredSale = j.saleDate
      if (typeof j.oneHouse === 'boolean') setOneHouse(j.oneHouse)
      if (typeof j.liveReqMet === 'boolean') setLiveReqMet(j.liveReqMet)
      if (typeof j.liveYears === 'string' && /^\d{1,2}$/.test(j.liveYears)) setLiveYears(j.liveYears)
      if (isPropertyType(j.propertyType)) setPropertyType(j.propertyType)
    } catch {} finally {
      setSaleDate(restoredSale ?? todayStr())
    }
  }, [])

  /* 저장 */
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ salePrice, acquirePrice, expenses, acquireDate, saleDate, oneHouse, liveReqMet, liveYears, propertyType }),
      )
    } catch {}
  }, [salePrice, acquirePrice, expenses, acquireDate, saleDate, oneHouse, liveReqMet, liveYears, propertyType])

  /* 파싱 + 클램프 */
  const saleN = parseAmount(salePrice)
  const acquireN = parseAmount(acquirePrice)
  const expensesN = parseAmount(expenses)
  const liveYearsN = Math.min(50, Math.max(0, parseInt(liveYears, 10) || 0))
  const isPresale = propertyType === 'presale'

  const datesValid = isValidIso(acquireDate) && isValidIso(saleDate) && parseIso(saleDate).getTime() > parseIso(acquireDate).getTime()
  const period = useMemo(() => holdPeriod(acquireDate, saleDate), [acquireDate, saleDate])
  const holdYears = period.years // 만 연수 — calc 경계 판정 기준

  /* 1세대1주택·거주는 주택일 때만 의미 — 분양권이면 강제 false 전달 */
  const effOneHouse = !isPresale && oneHouse
  const effLiveReqMet = !isPresale && liveReqMet
  // 표2 거주기간은 '보유기간 중 거주'만 인정 (소득세법 §95④) — 보유 만 연수로 제한
  const liveCapped = effOneHouse && liveYearsN > holdYears
  const effLiveYears = effOneHouse ? Math.min(liveYearsN, holdYears) : 0

  const calcInput = useMemo<CapitalGainsInput>(
    () => ({
      salePrice: saleN,
      acquirePrice: acquireN,
      expenses: expensesN,
      holdYears,
      liveYears: effLiveYears,
      oneHouse: effOneHouse,
      liveReqMet: effLiveReqMet,
      propertyType,
      saleDate,
    }),
    [saleN, acquireN, expensesN, holdYears, effLiveYears, effOneHouse, effLiveReqMet, propertyType, saleDate],
  )
  const result = useMemo(() => calcCapitalGains(calcInput), [calcInput])

  /* 양도일이 2027.1.1 전이면 — 같은 보유·거주로 2027.1.1에 양도했을 때(10년 거주 1주택 기본공제 확대) 줄어드는 세액 */
  const laterSaving = useMemo(() => {
    if (!isValidIso(saleDate) || saleDate >= LRD.from) return 0
    const alt = calcCapitalGains({ ...calcInput, saleDate: LRD.from })
    return alt.longResidenceDeduction ? Math.max(0, result.totalTax - alt.totalTax) : 0
  }, [calcInput, saleDate, result.totalTax])
  const saleYear = saleDate.slice(0, 4)

  /* 입력 유효성 — 양도가액·취득가액·날짜가 들어와야 결과 노출 */
  const hasInputs = saleN > 0 && acquireN > 0 && datesValid
  const noGain = hasInputs && result.totalGain <= 0

  /* 적용세율 표기: 단기·분양권이면 70/60%(리터럴), 2년 이상 주택이면 한계세율(과표 구간) */
  const displayRate = marginalRate(result.taxBase)
  // 세율과 풀이를 따로 — 세액 분해 표에서는 풀이를 이름 아래 줄에, 복사 요약에서는 '세율 (풀이)' 한 줄
  const [rateMain, rateNote] = result.shortTerm === 'under1'
    ? [fmtPct(CG_SHORT_UNDER1_RATE), `${U.under1}년 미만 단기 중과`]
    : result.shortTerm === 'under2'
      ? [fmtPct(CG_SHORT_UNDER2_RATE), `${U.under2}년 미만 단기 중과`]
      : result.shortTerm === 'presale'
        ? [fmtPct(CG_PRESALE_RATE), `분양권 ${U.under1}년 이상 단일세율`]
        : [fmtPct(displayRate), '한계세율']
  const rateLabel = `${rateMain} (${rateNote})`

  const holdYearsLabel = period.years > 0 || period.months > 0 ? `만 ${period.years}년 ${period.months}개월` : '—'

  /* 복사 요약 */
  const summary = useMemo(() => {
    if (!hasInputs) return ''
    if (result.taxFree) {
      return (
        `[1주택 양도소득세]\n` +
        `비과세 (요건 충족 가정, 확정 아님)\n` +
        `· 양도가액 ${fmtWon(saleN)}원 · 양도차익 ${fmtWon(result.totalGain)}원\n` +
        `· 보유 ${holdYearsLabel} · 거주 ${effLiveYears}년\n` +
        `※ ${saleYear}년 양도 기준 추정 · youtil.kr`
      )
    }
    return (
      `[1주택 양도소득세]\n` +
      `총 납부세액 ${fmtWon(result.totalTax)}원 (양도세 ${fmtWon(result.computedTax)} + 지방세 ${fmtWon(result.localTax)})\n` +
      `· 과세표준 ${fmtWon(result.taxBase)}원 · 적용세율 ${rateLabel}\n` +
      `· 세후 실수령 차익 ${fmtWon(result.netGain)}원 · 유효세율 ${fmtPct(result.effectiveRate)}\n` +
      `· 보유 ${holdYearsLabel} · 거주 ${effLiveYears}년${result.ltsdTable > 0 ? ` · 장특공 표${result.ltsdTable} ${fmtPct(result.ltsdRate)}` : ''}\n` +
      (result.longResidenceDeduction ? `· 기본공제 ${fmtWon(result.basicDeduction)}원 (${LRD.minLiveYears}년 이상 거주 1주택)\n` : '') +
      `※ ${saleYear}년 양도 기준 추정${saleDate >= LTSD_REFORM_FROM && result.ltsdTable > 0 ? ` (${LTSD_REFORM_FROM.slice(0, 4)}년 장기거주 소득공제 개편 미반영)` : ''} · youtil.kr`
    )
  }, [hasInputs, result, saleN, holdYearsLabel, effLiveYears, rateLabel, saleYear, saleDate])

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(summary)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  return (
    <div className={s.wrap}>
      {/* ── 입력 — 가액·날짜·주택 종류를 카드 하나에, 구분선으로 나눔 (휴대폰 입력 줄이기 2026-12) ── */}
      <div className={s.card}>
        <span className={s.cardLabel}>양도·취득 가액</span>
        <div className={s.row2}>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="cg-sale">양도가액 (판 금액)</label>
            <input
              id="cg-sale"
              type="text"
              inputMode="numeric"
              className={s.input}
              value={salePrice}
              onChange={(e) => setSalePrice(commafy(e.target.value))}
              placeholder="1,500,000,000"
            />
          </div>
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="cg-acquire">취득가액 (산 금액)</label>
            <input
              id="cg-acquire"
              type="text"
              inputMode="numeric"
              className={s.input}
              value={acquirePrice}
              onChange={(e) => setAcquirePrice(commafy(e.target.value))}
              placeholder="1,000,000,000"
            />
          </div>
        </div>
        <div className={s.field} style={{ marginBottom: 0 }}>
          <label className={s.fieldLabel} htmlFor="cg-expenses">필요경비 (취득세·중개수수료·자본적지출 등)</label>
          <input
            id="cg-expenses"
            type="text"
            inputMode="numeric"
            className={s.input}
            value={expenses}
            onChange={(e) => setExpenses(commafy(e.target.value))}
            placeholder="0"
          />
          <p className={s.helpText}>도배·장판 같은 수익적지출은 제외</p>
        </div>

        {/* 취득·양도일 — 보유기간은 머리 오른쪽에 (예전: 날짜 아래 두 줄 상자) */}
        <div className={s.sec}>
          <div className={s.secHead}>
            <span className={s.cardLabel}>취득·양도일</span>
            {datesValid && <span className={s.headVal}>보유 <strong>{holdYearsLabel}</strong></span>}
          </div>
          <div className={s.dateRow}>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="cg-acquire-date">취득일</label>
              <input
                id="cg-acquire-date"
                type="date"
                className={s.input}
                value={acquireDate}
                onChange={(e) => setAcquireDate(e.target.value)}
              />
            </div>
            <div className={s.field}>
              <label className={s.fieldLabel} htmlFor="cg-sale-date">양도일 (잔금일)</label>
              <input
                id="cg-sale-date"
                type="date"
                className={s.input}
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
              />
            </div>
          </div>
          {datesValid ? (
            (isPresale || holdYears < U.under2) && (
              <p className={s.helpText} style={{ color: 'var(--danger)' }}>
                {isPresale
                  ? <>분양권 → {holdYears < U.under1 ? `${U.under1}년 미만 ${fmtPct(CG_SHORT_UNDER1_RATE)}` : `${U.under1}년 이상 ${fmtPct(CG_PRESALE_RATE)}`} 단일세율 적용</>
                  : <>만 {U.under2}년 미만 → 단기 중과세율 적용</>}
              </p>
            )
          ) : saleDate ? (
            <p className={s.helpText} style={{ color: 'var(--warning)' }}>양도일이 취득일보다 늦어야 합니다.</p>
          ) : null}
        </div>

        {/* 주택 종류 · 1세대1주택 · 거주 */}
        <div className={s.sec}>
          <span className={s.cardLabel}>주택 종류 · 비과세 요건</span>
          <div className={s.segment} role="radiogroup" aria-label="주택 종류 선택">
            {PROPERTY_TYPES.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={propertyType === p.id}
                className={`${s.seg} ${propertyType === p.id ? s.segActive : ''}`}
                onClick={() => setPropertyType(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
          {isPresale && (
            <p className={s.helpText}>
              분양권은 1세대1주택 비과세·장기보유특별공제가 적용되지 않습니다. 보유 {U.under1}년 미만이면 {fmtPct(CG_SHORT_UNDER1_RATE)}, {U.under1}년 이상이면 기간과 관계없이 {fmtPct(CG_PRESALE_RATE)} 단일세율로 과세됩니다.
            </p>
          )}

          {!isPresale && (
            <>
              <div className={s.toggleRow} style={{ marginTop: 10 }}>
                <label className={s.toggleLabel} htmlFor="cg-onehouse">
                  1세대 1주택
                  <span>해당 세대가 국내에 주택 1채만 보유</span>
                </label>
                <input
                  id="cg-onehouse"
                  type="checkbox"
                  checked={oneHouse}
                  onChange={(e) => setOneHouse(e.target.checked)}
                  style={{ width: 22, height: 22, accentColor: 'var(--accent)', cursor: 'pointer' }}
                />
              </div>

              {oneHouse && (
                <div className={s.checkRow} style={{ marginTop: 4 }}>
                  <input
                    id="cg-livereq"
                    type="checkbox"
                    checked={liveReqMet}
                    onChange={(e) => setLiveReqMet(e.target.checked)}
                  />
                  <label htmlFor="cg-livereq">
                    거주요건 충족
                    <span>취득 당시 조정대상지역이었다면 {CG_ADJUSTED_LIVE_REQUIREMENT.minLiveYears}년 이상 거주해야 비과세·표2 공제 가능 — 비조정지역은 거주요건 없음(보유 {CG_ONE_HOUSE_MIN_HOLD_YEARS}년)</span>
                  </label>
                </div>
              )}

              {oneHouse && (
                <div className={s.field} style={{ marginTop: 6, marginBottom: 0 }}>
                  <div className={s.inlineField}>
                    <label className={s.fieldLabel} htmlFor="cg-live-years">거주기간 (장기보유공제 표2용)</label>
                    <div className={`${s.inputUnit} ${s.inputShort}`}>
                      <input
                        id="cg-live-years"
                        type="text"
                        inputMode="numeric"
                        className={s.input}
                        value={liveYears}
                        onChange={(e) => setLiveYears(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))}
                      />
                      <span className={s.unitSuffix}>년</span>
                    </div>
                  </div>
                  <p className={s.helpText} style={{ marginTop: 4 }}>보유 중 실제 거주한 기간만(취득 전 전·월세 제외)</p>
                  {liveCapped && datesValid && (
                    <p className={s.helpText} style={{ color: 'var(--warning)' }}>
                      거주기간이 보유기간보다 길어 보유기간(만 {holdYears}년)으로 제한해 계산합니다.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ── 결과 ── */}
      {!hasInputs ? (
        <div className={s.hero}>
          <p className={s.heroLabel}>양도가액 · 취득가액 · 날짜를 입력하세요</p>
          <p className={s.heroValue} role="status" aria-live="polite">
            —
          </p>
        </div>
      ) : noGain ? (
        <ResultBand>
          <div className={`${s.heroFree} ui-receipt`}>
            <p className={s.heroFreeIcon} aria-hidden>−</p>
            <p className={s.heroFreeValue} role="status">양도차익 없음</p>
            <p className={s.heroFreeSub}>
              양도가액이 취득가액+필요경비 이하라 과세할 양도차익이 없습니다(양도차손).
            </p>
          </div>
        </ResultBand>
      ) : result.taxFree ? (
        <ResultBand>
          <div className={`${s.heroFree} ui-receipt`}>
            <p className={s.heroFreeIcon} aria-hidden>✓</p>
            <p className={s.heroFreeValue} role="status">비과세</p>
            <div className={s.badges}>
              <span className={`${s.badge} ${s.badgeFree}`}>요건 충족 가정 · 확정 아님</span>
            </div>
            <p className={s.heroFreeSub}>
              1세대 1주택·보유 {CG_ONE_HOUSE_MIN_HOLD_YEARS}년 이상·거주요건 충족 가정 시 양도가액 <strong>{fmtWon(CG_HIGH_PRICE_THRESHOLD)}원({TH_EOK}) 이하</strong>는 비과세입니다. 실제 비과세 판정은 세대·거주·조정대상지역 등 개별 요건 확인이 필요합니다.
            </p>
          </div>
        </ResultBand>
      ) : (
        <ResultBand>
          <div className={`${s.hero} ui-receipt`}>
            <p className={s.heroLabel}>총 납부세액 (양도세 + 지방소득세)</p>
            <p className={s.heroValue} role="status">
              <RollingNumber value={fmtWon(result.totalTax)} wrap />
              <span className={s.heroUnit}>원</span>
            </p>
            <div className={s.badges}>
              {result.highPriceApportioned && (
                <span className={`${s.badge} ${s.badgeApportion}`}>{TH_EOK} 초과분만 과세 (안분)</span>
              )}
              {result.shortTerm && (
                <span className={`${s.badge} ${s.badgeShort}`}>
                  {result.shortTerm === 'under1' ? `${U.under1}년 미만 단기 ${fmtPct(CG_SHORT_UNDER1_RATE)}` : result.shortTerm === 'presale' ? `분양권 ${fmtPct(CG_PRESALE_RATE)}` : `${U.under2}년 미만 단기 ${fmtPct(CG_SHORT_UNDER2_RATE)}`}
                </span>
              )}
            </div>
            <div className={s.subline}>
              <span>세후 실수령 차익 <strong>{fmtWon(result.netGain)}원</strong></span>
              <span>유효세율 <strong>{fmtPct(result.effectiveRate)}</strong></span>
            </div>
            <button type="button" className={s.copyBtn} onClick={onCopy}>
              {copied ? '복사됨' : '결과 요약 복사'}
            </button>
          </div>
        </ResultBand>
      )}

      {hasInputs && laterSaving > 0 && (
        <p className={s.tipBox} style={{ marginTop: 0 }}>
          양도일(잔금일)이 <strong>{fmtKrDate(LRD.from)} 이후</strong>면 {LRD.minLiveYears}년 이상 거주한 양도가액 {fmtEok(LRD.maxSalePrice)} 이하 1세대 1주택은 기본공제가 연 {fmtMan(LRD.amount)}으로 늘어, 같은 보유·거주 기준 총 납부세액이 <strong>{fmtWon(laterSaving)}원</strong> 줄어듭니다(2026년 12월 국회 통과 소득세법 개정).
        </p>
      )}

      {/* ── 상세 분해 ── */}
      {hasInputs && !noGain && !result.taxFree && (
        <div className={s.card}>
          <span className={s.cardLabel}>세액 분해</span>
          <div className={s.tableScroll}>
            <table className={s.detailTable}>
              <tbody>
                {/* 이름 아래 풀이 한 줄(cellSub) — 예전 '이름 (풀이)'가 반 칸에서 두 줄로 꺾이고, 표 최소 폭 380px 때문에 휴대폰에서 금액이 오른쪽 밖으로 밀렸다 */}
                <tr>
                  <td>전체 양도차익<span className={s.cellSub}>양도가액−취득가액−필요경비</span></td>
                  <td className={s.cellMono}>{fmtWon(result.totalGain)}원</td>
                </tr>
                {result.highPriceApportioned && (
                  <tr className={s.rowSub}>
                    <td>┗ 과세대상 양도차익<span className={s.cellSub}>{TH_EOK} 초과분 안분</span></td>
                    <td className={`${s.cellMono} ${s.cellAccent}`}>{fmtWon(result.taxableGain)}원</td>
                  </tr>
                )}
                <tr>
                  <td>
                    장기보유특별공제
                    <span className={s.cellSub}>{result.ltsdTable > 0 ? `표${result.ltsdTable} · ${fmtPct(result.ltsdRate)}` : `보유 ${LTSD_MIN_HOLD_YEARS}년 미만 미적용`}</span>
                  </td>
                  <td className={`${s.cellMono} ${result.ltsd > 0 ? s.cellMinus : ''}`}>
                    {result.ltsd > 0 ? '−' : ''}{fmtWon(result.ltsd)}원
                  </td>
                </tr>
                <tr>
                  <td>양도소득금액</td>
                  <td className={s.cellMono}>{fmtWon(result.gainIncome)}원</td>
                </tr>
                <tr>
                  <td>
                    기본공제
                    <span className={s.cellSub}>
                      {result.longResidenceDeduction ? `${LRD.minLiveYears}년 이상 거주 1주택 · ` : ''}연 {fmtWon(result.basicDeduction)}원
                    </span>
                  </td>
                  <td className={`${s.cellMono} ${s.cellMinus}`}>−{fmtWon(Math.min(result.gainIncome, result.basicDeduction))}원</td>
                </tr>
                <tr className={s.cellTotal}>
                  <td><strong>과세표준</strong></td>
                  <td className={s.cellMono}><strong>{fmtWon(result.taxBase)}원</strong></td>
                </tr>
                <tr className={s.rowNote}>
                  <td>적용세율<span className={s.cellSub}>{rateNote}</span></td>
                  <td className={s.cellMono}>{rateMain}</td>
                </tr>
                <tr>
                  <td>산출세액 (양도소득세)</td>
                  <td className={s.cellMono}>{fmtWon(result.computedTax)}원</td>
                </tr>
                <tr>
                  <td>지방소득세 ({fmtPct(CG_LOCAL_TAX_RATE)})</td>
                  <td className={s.cellMono}>{fmtWon(result.localTax)}원</td>
                </tr>
                <tr className={s.cellTotal}>
                  <td><strong>총 납부세액</strong></td>
                  <td className={s.cellMono}><strong>{fmtWon(result.totalTax)}원</strong></td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 적용근거 칩 */}
          <div className={s.basisRow}>
            <span className={s.basisChip}>보유 <strong>{holdYearsLabel}</strong></span>
            {effOneHouse && <span className={s.basisChip}>거주 <strong>{effLiveYears}년</strong></span>}
            <span className={s.basisChip}>
              {result.ltsdTable === 2 ? '장특공 표2(1세대1주택)' : result.ltsdTable === 1 ? '장특공 표1(일반)' : '장특공 미적용'}
              {result.ltsdTable > 0 && <> <strong>{fmtPct(result.ltsdRate)}</strong></>}
            </span>
            <span className={s.basisChip}>
              {result.shortTerm === 'presale' ? '분양권 단일세율' : result.shortTerm ? '단기 중과' : '기본 누진세율'}
            </span>
            {result.highPriceApportioned && <span className={s.basisChip}>{TH_EOK} 초과 안분</span>}
            {result.longResidenceDeduction && (
              <span className={s.basisChip}>{LRD.minLiveYears}년 거주 기본공제 <strong>{fmtMan(result.basicDeduction)}</strong></span>
            )}
          </div>

          {saleDate >= LTSD_REFORM_FROM && result.ltsdTable > 0 && (
            <p className={s.helpText} style={{ color: 'var(--warning)' }}>
              {fmtKrDate(LTSD_REFORM_FROM)}{' '}이후 양도분부터는 장기보유특별공제가 &lsquo;장기거주 소득공제&rsquo;로 바뀌어(2026년 12월 국회 통과) 공제율이 이 계산(2027년까지의 표)과 다릅니다. 아래 해설의 양도 시기별 공제율 표를 참고하세요.
            </p>
          )}

          {/* 한계세율 안내 (2년 이상) */}
          <details className={s.formulaDetails} style={{ marginTop: 14 }}>
            <summary>장기보유특별공제 공제율표 보기</summary>
            <div className={`${s.tableScroll} tableScroll`} style={{ marginTop: 10 }}>
              <table className={`${s.detailTable} ${s.ltsdTable}`}>
                <thead>
                  <tr>
                    <th scope="col">보유 / 거주 기간</th>
                    <th scope="col">표1 (일반)</th>
                    <th scope="col">표2 (1세대1주택, 보유+거주)</th>
                  </tr>
                </thead>
                <tbody>
                  {LTSD_ROWS.map((r, i) => (
                    <tr key={i}>
                      <td>{r.y}</td>
                      <td className={s.cellMono}>{r.t1}</td>
                      <td className={s.cellMono}>{r.t2}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={s.helpText}>
              표2는 보유분(연 {fmtPct(ltsdTable2HoldRate(LTSD_MIN_HOLD_YEARS) / LTSD_MIN_HOLD_YEARS)}, 최대 {fmtPct(LTSD_MAX_HOLD)})과 거주분(연 {fmtPct(ltsdTable2LiveRate(LTSD_MIN_HOLD_YEARS) / LTSD_MIN_HOLD_YEARS)}, 최대 {fmtPct(LTSD_MAX_LIVE)})을 합산하며 합계 한도 {fmtPct(LTSD_MAX_HOLD + LTSD_MAX_LIVE)}입니다. 거주 {LTSD_TABLE2_MIN_LIVE_YEARS}~{LTSD_MIN_HOLD_YEARS}년은 {fmtPct(ltsdTable2LiveRate(LTSD_TABLE2_MIN_LIVE_YEARS))} 특례.
            </p>
          </details>
        </div>
      )}

      <a href="/tools/finance/real-estate" className={s.crossLink}>
        부동산 수익률 계산기 → 매도 후 실투자수익률도 함께 확인
      </a>
    </div>
  )
}
