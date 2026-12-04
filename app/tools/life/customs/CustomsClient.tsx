/* eslint-disable react-hooks/set-state-in-effect */
'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Disclaimer from '@/components/Disclaimer'
import UiIcon from '@/components/UiIcon'
import {
  NON_LISTED_DUTY_FREE_LIMIT_USD, US_LIST_CLEARANCE_LIMIT_USD, DUTY_FREE_LIMIT_USD,
  LIQUOR_DUTY_EXEMPT, LIQUOR_EDU_TAX_RATIO, EXCISE_EDU_TAX_RATIO,
} from '@/lib/krCustoms'
import s from './customs.module.css'
import {
  COUNTRIES, ITEMS, LISTED_CATEGORIES, SCENARIOS, DEFAULT_USD_KRW,
  type CountryId, type UsageType,
  getCountry, getItem, calcCustoms, isCountryId,
  fmt, fmtKrw, fmtCurrency,
  VAT_PCT, ratioPct, LIQUOR_QTY,
} from './customsUtils'
import ResultBand from '@/components/ResultBand'
import { commaDisplay, stripComma } from '@/lib/numInput'

type Tab = 'calc' | 'items' | 'countries' | 'scenarios'

const STORAGE_KEY = 'youtil_customs_v1'

/* 환율 요약 — 9.5원처럼 소수가 있으면 남기고(최대 둘째 자리), 1,400원은 콤마 */
const fmtRate = (n: number) => fmt(n, Number.isInteger(n) ? 0 : 2).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')

export default function CustomsClient() {
  const [tab, setTab] = useState<Tab>('calc')

  /* 입력 */
  const [countryId, setCountryId] = useState<CountryId>('us')
  const [itemId, setItemId] = useState('laptop')
  const [productPrice, setProductPrice] = useState('999')
  const [shippingFee, setShippingFee] = useState('25')
  const [exchangeRate, setExchangeRate] = useState('')
  /* 비USD 국가의 면세 판정용 USD 환율 (선택 입력) */
  const [usdRate, setUsdRate] = useState('')
  const [usage, setUsage] = useState<UsageType>('personal')
  /* 환율·사용 목적 접힘 — 직접 넣은 환율이나 사업자가 저장돼 있으면 펼친 채로 */
  const [optsOpen, setOptsOpen] = useState(false)

  /* localStorage */
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j: unknown = JSON.parse(raw)
      if (!j || typeof j !== 'object') return
      const o = j as Record<string, unknown>
      const str = (v: unknown) => (typeof v === 'string' ? v : null)
      if (isCountryId(o.countryId)) setCountryId(o.countryId)
      if (typeof o.itemId === 'string' && ITEMS.some((it) => it.id === o.itemId)) setItemId(o.itemId)
      if (str(o.productPrice)) setProductPrice(str(o.productPrice)!)
      if (str(o.shippingFee)) setShippingFee(str(o.shippingFee)!)
      if (str(o.exchangeRate)) setExchangeRate(str(o.exchangeRate)!)
      if (str(o.usdRate)) setUsdRate(str(o.usdRate)!)
      if (o.usage === 'personal' || o.usage === 'business') setUsage(o.usage)
      if (str(o.exchangeRate) || str(o.usdRate) || o.usage === 'business') setOptsOpen(true)
    } catch {}
  }, [])
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ countryId, itemId, productPrice, shippingFee, exchangeRate, usdRate, usage }))
    } catch {}
  }, [countryId, itemId, productPrice, shippingFee, exchangeRate, usdRate, usage])

  /* 국가 변경 — 통화가 바뀌면 이전 통화 기준으로 입력한 환율을 비움 */
  const changeCountry = (id: CountryId) => {
    if (getCountry(id).currency !== getCountry(countryId).currency) setExchangeRate('')
    setCountryId(id)
  }

  /* 계산 */
  const country = getCountry(countryId)
  const item = getItem(itemId)
  const rateBase = country.defaultRateBase ?? 1
  const rateValue = parseFloat(exchangeRate) || country.defaultRate
  const isUsd = country.currency === 'USD'
  /* 면세 판정 USD 환율: USD 국가는 입력 환율 그대로, 그 외는 USD 환율 입력값(없으면 기본값) */
  const usdKrw = isUsd ? rateValue : (parseFloat(usdRate) || DEFAULT_USD_KRW)
  const result = useMemo(() => calcCustoms({
    countryId,
    itemId,
    productPrice: parseFloat(productPrice) || 0,
    shippingFee: parseFloat(shippingFee) || 0,
    exchangeRate: rateValue,
    rateBase,
    toUsdRate: country.toUsdRate,
    usdKrw,
    usage,
  }), [countryId, itemId, productPrice, shippingFee, rateValue, rateBase, country.toUsdRate, usdKrw, usage])

  /* 시나리오 적용 */
  const applyScenario = (id: string) => {
    const sc = SCENARIOS.find((s) => s.id === id)
    if (!sc) return
    changeCountry(sc.countryId)
    setItemId(sc.itemId)
    setProductPrice(String(sc.productPrice))
    setShippingFee(String(sc.shippingFee))
    setUsage('personal')
    setTab('calc')
  }

  return (
    <div className={s.wrap}>
      {/* 안내 */}
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/life/travel-budget', label: '여행 예산' },
          { href: '/tools/life/lotto', label: '로또 번호 생성기' },
          { href: '/tools/life/dutch', label: '더치페이 계산기' }
        ]}
      >
        사용 안내 표시 관세율은 일반 가이드 — 정확한 HS Code·세율은 <strong>관세법령정보포털(UNI-PASS) 세율 조회</strong>로 확인. 환율은 사용자 입력 또는 <strong>관세청 주간 고시 환율</strong> 기준. 자가사용 vs 사업자 직구 면세 기준 다름 — 사업자는 면세 X.
      </Disclaimer>

      {/* 탭 */}
      <div className={`${s.tabs} ${s.tabs4}`} role="tablist" aria-label="관부가세 도구 모드">
        {([
          { id: 'calc',      label: '관부가세 계산' },
          { id: 'items',     label: '품목별 관세' },
          { id: 'countries', label: '국가별 한도' },
          { id: 'scenarios', label: '시나리오' },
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

      {/* ════════ 탭 1: 관부가세 계산 ════════ */}
      {tab === 'calc' && (
        <>
          {/* 입력 — 국가·품목·가격을 카드 하나에 (휴대폰에서 스크롤을 줄여 결과까지, 2026-12) */}
          <div className={s.card}>
            <span className={s.secLabel} id="customs-country-label">출발 국가</span>
            <div className={s.countryRow} role="group" aria-labelledby="customs-country-label">
              {COUNTRIES.map((c) => (
                <button
                  key={c.id}
                  aria-pressed={countryId === c.id}
                  aria-label={`${c.shortName} (면세 한도 $${c.dutyFreeUsd})`}
                  className={`${s.countryBtn} ${countryId === c.id ? s.countryBtnActive : ''}`}
                  onClick={() => changeCountry(c.id)}
                  type="button"
                >
                  {c.shortName}
                </button>
              ))}
            </div>
            {/* 고른 나라의 면세 한도 한 줄 (예전엔 버튼마다 '$150 면세' 두 줄) */}
            <p className={s.selNote}>
              면세 한도 <strong>${country.dutyFreeUsd}</strong>
              {country.dutyFreeUsd > NON_LISTED_DUTY_FREE_LIMIT_USD
                ? ` (영양제·식품은 $${NON_LISTED_DUTY_FREE_LIMIT_USD})`
                : ` (미국발 목록통관 물품만 $${US_LIST_CLEARANCE_LIMIT_USD})`}
            </p>

            {/* 품목 — 29개 두 줄 카드 격자(휴대폰 약 660px) 대신 고르기 상자, 관세율은 머리 오른쪽에 */}
            <div className={s.sec}>
              <div className={s.secHead}>
                <label className={s.secLabel} htmlFor="customs-item">품목 ({ITEMS.length}개)</label>
                <b className={s.secValue} style={{ color: item.dutyRate === 0 ? 'var(--teal-600)' : 'var(--accent-ink)' }}>관세 {item.dutyRate}%</b>
              </div>
              <div className={s.selectWrap}>
                <select id="customs-item" className={s.select} value={itemId} onChange={(e) => setItemId(e.target.value)}>
                  {ITEMS.map((it) => (
                    <option key={it.id} value={it.id}>{it.label} — 관세 {it.dutyRate}%</option>
                  ))}
                </select>
                <span className={s.selectArrow} aria-hidden="true"><UiIcon name="chev-d" size={16} /></span>
              </div>
              <p className={s.selNote}>{item.isListed ? '목록통관 가능' : '목록통관 배제 (일반 수입신고)'} · HS {item.hsCode} · 세율 전체는 &lsquo;품목별 관세&rsquo; 탭</p>
            </div>

            {/* 가격·배송비 — 휴대폰에서도 나란히 */}
            <div className={`${s.sec} ${s.pair}`}>
              <div className={s.field}>
                <label className={s.fieldLabel} htmlFor="customs-price">상품 가격 ({country.currencyUnit} {country.currency})</label>
                <input id="customs-price" type="text" className={s.input} value={commaDisplay(productPrice)} onChange={(e) => setProductPrice(stripComma(e.target.value, true))} aria-label={`상품 가격 (${country.currency}, 면세 한도 판정 기준)`} inputMode="decimal" />
              </div>
              <div className={s.field}>
                <label className={s.fieldLabel} htmlFor="customs-ship">국제 배송비 ({country.currencyUnit} {country.currency})</label>
                <input id="customs-ship" type="number" className={s.input} value={shippingFee} onChange={(e) => setShippingFee(e.target.value)} min={0} step={1} aria-label={`국제 배송비 (${country.currency}, 과세가격엔 포함·면세 한도엔 미포함)`} inputMode="decimal" />
              </div>
            </div>
            <p className={s.selNote}>면세 판정은 배송비를 뺀 <strong>상품 가격</strong> 기준이에요</p>
          </div>

          {/* 환율·사용 목적 — 기본 환율·자가사용이 대부분이라 접어 두고 요약에 지금 값. 바꾼 값이 있으면 펼친 채 */}
          <details className={`ui-opts ${s.opts}`} open={optsOpen} onToggle={(e) => setOptsOpen(e.currentTarget.open)}>
            <summary>
              <span className="ui-optsL">환율·사용 목적</span>
              <span className="ui-optsV">
                1{country.currencyUnit}{rateBase > 1 ? `(${rateBase})` : ''} <b>{fmtRate(rateValue)}원</b>{exchangeRate ? '' : '(기본)'}
                {' · '}<b>{usage === 'personal' ? '자가사용' : '사업자'}</b>
              </span>
              <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
            </summary>
            <div className="ui-optsBody">
              <div className={s.optsField}>
                <label className={s.fieldLabel} htmlFor="customs-rate">환율 (1{country.currencyUnit}{rateBase > 1 ? `(${rateBase})` : ''} = ? 원)</label>
                <input
                  id="customs-rate"
                  type="number"
                  className={s.input}
                  value={exchangeRate}
                  onChange={(e) => setExchangeRate(e.target.value)}
                  placeholder={String(country.defaultRate)}
                  min={0}
                  aria-label={`환율 (1${country.currencyUnit}${rateBase > 1 ? ` ${rateBase}단위` : ''} 당 원, 기본 ${country.defaultRate}원)`}
                  inputMode="decimal"
                />
                <p className={s.helpText}>기본값 {country.defaultRate}원(2026년 9월 시세 근사) · 관세청 주간 고시 환율 권장</p>
              </div>
              {!isUsd && (
                <div className={s.optsField}>
                  <label className={s.fieldLabel} htmlFor="customs-usd-rate">USD 환율 (1$ = ? 원, 면세 판정용)</label>
                  <input
                    id="customs-usd-rate"
                    type="text"
                    className={s.input}
                    value={commaDisplay(usdRate)}
                    onChange={(e) => setUsdRate(stripComma(e.target.value, true))}
                    placeholder={String(DEFAULT_USD_KRW)}
                   
                    inputMode="decimal"
                  />
                  <p className={s.helpText}>면세 한도는 달러 기준이라, 위 환율로 원화 환산한 금액을 이 USD 환율로 나눠 판정해요. 기본값 {DEFAULT_USD_KRW}원</p>
                </div>
              )}
              <div className={s.optsField}>
                <span className={s.fieldLabel} id="customs-usage-label">사용 목적</span>
                <div className={s.seg2} role="group" aria-labelledby="customs-usage-label">
                  <button aria-pressed={usage === 'personal'} className={`${s.segBtn} ${usage === 'personal' ? s.segBtnActive : ''}`} onClick={() => setUsage('personal')} type="button">
                    자가사용
                  </button>
                  <button aria-pressed={usage === 'business'} className={`${s.segBtn} ${usage === 'business' ? s.segBtnActive : ''}`} onClick={() => setUsage('business')} type="button">
                    사업자
                  </button>
                </div>
                <p className={s.helpText}>{usage === 'personal' ? '면세 한도 적용 가능' : '사업자 면세 X'}</p>
              </div>
            </div>
          </details>
          {/* 메인 결과 */}
          <ResultBand>
            <div className={`${s.hero} ui-receipt`} role="status" aria-live="polite">
              <p className={s.heroLabel}>
                {country.shortName} · {item.label}
              </p>
              <p className={s.heroValue} style={{ color: result.isDutyFree ? 'var(--teal-600)' : 'var(--pink-600)' }}>
                {result.isDutyFree ? '✓ 면세' : '✕ 과세'}
              </p>
              <p className={s.heroSub}>
                물품가격 <strong>${result.productUsd.toFixed(2)}</strong> <span style={{ fontSize: 13 }}>(면세 기준·배송 제외)</span>
                {' · '}과세가격 <strong>{fmtKrw(result.totalKrw)}</strong>
                <br />
                {result.isDutyFree
                  ? <>면세 한도 <strong>${result.dutyFreeLimit}</strong>까지 여유 <strong style={{ color: 'var(--accent)' }}>${Math.max(0, result.dutyFreeLimit - result.productUsd).toFixed(2)}</strong></>
                  : usage === 'business'
                    ? <>사업자 직구 — 면세 한도 적용 <strong style={{ color: 'var(--pink-600)' }}>X</strong></>
                    : result.liquorDutyExempt
                      ? <>주류 {LIQUOR_DUTY_EXEMPT.bottles}병·물품가격 ${result.dutyFreeLimit} 이하 — <strong style={{ color: 'var(--accent-ink)' }}>관세만 면제</strong>, 주세·교육세·부가세 <strong style={{ color: 'var(--pink-600)' }}>과세</strong></>
                    : item.dutyFreeExcluded
                      ? item.liquor
                        ? <>주류 물품가격 ${result.dutyFreeLimit} 초과 — <strong style={{ color: 'var(--pink-600)' }}>관세까지 모두 과세</strong></>
                        : <>소액면세 배제 품목 — 한도와 <strong style={{ color: 'var(--pink-600)' }}>무관하게 과세</strong></>
                      : <>면세 한도 <strong>${result.dutyFreeLimit}</strong> 초과 <strong style={{ color: 'var(--pink-600)' }}>${(result.productUsd - result.dutyFreeLimit).toFixed(2)}</strong></>
                }
              </p>
            </div>
          </ResultBand>

          {/* 판단 이유 */}
          <div className={result.isDutyFree ? s.warnCardGood : s.warnCardStrong}>
            <strong>{result.isDutyFree ? '✓ 면세 판단' : '✕ 과세 판단'}</strong>
            <p>{result.reason}</p>
            {result.nearLimit && !isUsd && usage === 'personal' && (!item.dutyFreeExcluded || item.liquor) && (
              <p>물품가격이 면세 한도 ±5% 안에 있어요. 실제 판정은 관세청이 매주 고시하는 과세환율로 하므로 결과가 바뀔 수 있습니다.</p>
            )}
          </div>

          {/* 최종 가격 */}
          <div className={s.heroFinal} aria-live="polite">
            <p className={s.heroLabel}>예상 결제액 (상품+배송+세금, 간이 추정)</p>
            <p className={s.heroValueLarge}>
              <strong>{fmtKrw(result.finalKrw)}</strong>
            </p>
            <p className={s.heroSub}>
              간이 예상세액 <strong style={{ color: result.totalTax > 0 ? 'var(--pink-600)' : 'var(--accent)' }}>
                {result.totalTax > 0 ? `+${fmtKrw(result.totalTax)}` : '0원'}
              </strong>
              <br /><span style={{ fontSize: 14 }}>※ HS코드·원산지·FTA·개별 규정 미반영 <strong>간이 예상치</strong>입니다. 통관 수수료·국내 판매가 비교는 품목·브랜드 편차가 커 제공하지 않아요. 정확한 세액은 <strong>관세청 예상세액 조회</strong>로 확인하세요.</span>
            </p>
          </div>

          {/* 상세 표 */}
          <div className={s.card}>
            <span className={s.cardLabel}>계산 상세</span>
            <div className={s.tableScroll}>
              <table className={`${s.detailTable} ${s.calcTable}`}>
                <tbody>
                  <tr><td>상품 가격</td><td className={s.cellMono}>{fmtCurrency(parseFloat(productPrice) || 0, country.currencyUnit, 2)}</td></tr>
                  <tr><td>배송비</td><td className={s.cellMono}>{fmtCurrency(parseFloat(shippingFee) || 0, country.currencyUnit, 2)}</td></tr>
                  <tr><td>물품가격 USD (면세 기준·배송 제외)</td><td className={s.cellMono}>${result.productUsd.toFixed(2)}</td></tr>
                  <tr><td>상품+배송 → 과세가격 (CIF)</td><td className={`${s.cellMono} ${s.cellAccent}`}>{fmtKrw(result.totalKrw)}</td></tr>
                  <tr className={s.cellSubtitle}><td colSpan={2}>세금 (면세 시 0)</td></tr>
                  <tr><td>관세 ({item.dutyRate}%{result.liquorDutyExempt ? ` — ${LIQUOR_DUTY_EXEMPT.bottles}병·$${LIQUOR_DUTY_EXEMPT.maxUsd} 이하 면제` : ''})</td><td className={s.cellMono}>{result.duty > 0 ? fmtKrw(result.duty) : '0원'}</td></tr>
                  {item.excise && (
                    <tr><td>개별소비세 (1개당 {fmt(item.excise.threshold / 10000)}만원 초과분 {item.excise.rate}%)</td><td className={s.cellMono}>{result.excise > 0 ? fmtKrw(result.excise) : '0원'}</td></tr>
                  )}
                  {item.liquor && (
                    <tr><td>주세 ({item.liquor.rate}%)</td><td className={s.cellMono}>{result.liquorTax > 0 ? fmtKrw(result.liquorTax) : '0원'}</td></tr>
                  )}
                  {(item.excise || item.liquor) && (
                    <tr><td>교육세 ({item.liquor ? `주세의 ${ratioPct(LIQUOR_EDU_TAX_RATIO)}` : `개소세의 ${ratioPct(EXCISE_EDU_TAX_RATIO)}`})</td><td className={s.cellMono}>{result.eduTax > 0 ? fmtKrw(result.eduTax) : '0원'}</td></tr>
                  )}
                  <tr><td>부가세 ({VAT_PCT})</td><td className={s.cellMono}>{result.vat > 0 ? fmtKrw(result.vat) : '0원'}</td></tr>
                  <tr><td>총 세금</td><td className={`${s.cellMono} ${s.cellAccent}`}>{fmtKrw(result.totalTax)}</td></tr>
                  <tr className={s.cellTotal}>
                    <td><strong>최종 구매가</strong></td>
                    <td className={`${s.cellMono} ${s.cellAccent}`}><strong>{fmtKrw(result.finalKrw)}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
            {item.note && (
              <div className={s.tipBox}><strong>{item.label}</strong> — {item.note}</div>
            )}
          </div>

          {/* 주류 경고 */}
          {item.liquor && (
            <div className={s.warnCardStrong}>
              <strong>주류 직구 주의</strong>
              <p>
                주류는 소액면세 대상이 아니어서 <strong>주세·교육세·부가세는 금액과 관계없이</strong> 부과됩니다. 자가사용 <strong>{LIQUOR_QTY}·물품가격 ${LIQUOR_DUTY_EXEMPT.maxUsd} 이하</strong>일 때만 관세가 면제되고, 이를 넘으면 관세까지 붙습니다. 도구는 입력을 1병으로 보고 계산합니다.
                또한 <strong>자가소비 수량 한도·식품 검역·통신판매 제한</strong> 등 별도 규정이 있어 통관이 거부될 수 있어요.
                위 수치는 간이 추정 — 정확한 세액·요건은 관세청에서 확인하세요.
              </p>
            </div>
          )}

          {/* 합산 과세 안내 */}
          <div className={s.warnCard}>
            <strong>합산 과세 기준 (현행)</strong>
            <p>
              <strong>같은 날, 같은 해외 판매자(쇼핑몰)</strong>에서 구매한 여러 건은 합산되어 면세 한도가 한 번만 적용됩니다.<br />
              <strong>서로 다른 날·다른 판매처</strong>에서 구매하면 같은 날 통관(입항)되어도 원칙적으로 합산하지 않습니다.<br />
              <strong>한 운송장(B/L)</strong>으로 들어온 물품을 나눠 신고해도 합산됩니다. ※ 구매일이 달라도 같은 날 입항하면 합산하던 기준은 2022년 11월 고시 개정으로 삭제됐습니다. 면세 한도를 노린 가족 명의·발송지 분산 등 인위적 회피는 권장하지 않으며, 명의 도용은 불법입니다.
            </p>
          </div>
        </>
      )}

      {/* ════════ 탭 2: 품목별 관세 매트릭스 ════════ */}
      {tab === 'items' && (
        <>
          <div className={s.hero}>
            <p className={s.heroLabel}>품목별 관세율 매트릭스</p>
            <p className={s.heroValue}>{ITEMS.length}개 품목</p>
            <p className={s.heroSub}>한국 직구 인기 품목 + HS Code (참고)</p>
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>전체 품목 (관세율 순)</span>
            <div className={s.tableScroll}>
              <table className={s.detailTable}>
                <thead>
                  <tr>
                    <th scope="col">품목</th>
                    <th scope="col">관세율</th>
                    <th scope="col">목록통관</th>
                    <th scope="col">HS Code</th>
                  </tr>
                </thead>
                <tbody>
                  {ITEMS.slice().sort((a, b) => a.dutyRate - b.dutyRate).map((it) => (
                    <tr
                      key={it.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${it.label} 관세율 ${it.dutyRate}% — 계산 탭에서 열기`}
                      onClick={() => { setItemId(it.id); setTab('calc') }}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setItemId(it.id); setTab('calc') } }}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>{it.label}</td>
                      <td className={s.cellMono} style={{ color: it.dutyRate === 0 ? 'var(--teal-600)' : it.dutyRate >= 15 ? 'var(--pink-600)' : 'var(--accent)' }}>
                        {it.dutyRate}%{it.dutyRate === 0 && ' ⭐'}
                      </td>
                      <td className={s.cellMono}>{it.isListed ? '✓' : '✕'}</td>
                      <td className={s.cellMono} style={{ fontSize: 13, color: 'var(--muted)' }}>{it.hsCode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={s.helpText} style={{ marginTop: 10 }}>
              품목 클릭 시 계산 탭으로 자동 이동.<br />
              ⭐ 무관세 품목 (노트북·핸드폰·키보드·모니터·디지털카메라·게임기·도서) — 부가세만 {VAT_PCT} 부담(도서는 부가세도 면제).
            </p>
          </div>

          {/* 목록통관 — 배제대상 관리 방식 */}
          <div className={s.card}>
            <span className={s.cardLabel}>목록통관 — 배제대상만 일반신고</span>
            <p className={s.helpText} style={{ marginTop: 0, marginBottom: 10 }}>
              목록통관은 <strong>허용 품목을 지정</strong>하는 방식이 아니라, <strong>배제대상</strong>만 따로 정해 그 외 대부분의 자가사용 소비재를 간이절차로 통관하는 방식입니다.
            </p>
            <p className={s.helpText} style={{ marginTop: 0, marginBottom: 6 }}><strong>✓ 목록통관 가능 (주요 예시)</strong></p>
            <div className={s.listedGrid}>
              {LISTED_CATEGORIES.map((c, i) => (
                <span key={i} className={s.listedChip}>{c}</span>
              ))}
            </div>
            <p className={s.helpText} style={{ marginTop: 10 }}>
              <strong>목록통관 배제대상 (일반·간이 수입신고)</strong>: 의약품·건강기능식품·의료기기·검역대상 식품/동식물·주류·담배·통신판매 부적합 품목 등.<br />
              배제대상도 <strong>자가사용 + 물품가격 ${NON_LISTED_DUTY_FREE_LIMIT_USD} 이하</strong>면 관세·부가세는 면제될 수 있으나(주류는 {LIQUOR_DUTY_EXEMPT.bottles}병·${LIQUOR_DUTY_EXEMPT.maxUsd} 이하여도 관세만 면제), 정식 수입신고 절차를 거칩니다. 미국 ${US_LIST_CLEARANCE_LIMIT_USD} 한도는 목록통관 물품에만 적용돼, 영양제·식품처럼 수입신고하는 물품은 미국발도 ${NON_LISTED_DUTY_FREE_LIMIT_USD}이 한도예요.
            </p>
          </div>
        </>
      )}

      {/* ════════ 탭 3: 국가별 한도 ════════ */}
      {tab === 'countries' && (
        <>
          <div className={s.hero}>
            <p className={s.heroLabel}>국가별 면세 한도</p>
            <p className={s.heroValue}>{`미국 $${US_LIST_CLEARANCE_LIMIT_USD} vs 기타 $${DUTY_FREE_LIMIT_USD}`}</p>
            <p className={s.heroSub}>가장 큰 면세 한도 = 미국. 한미 FTA 효과.</p>
          </div>

          <div className={s.countryGuideGrid}>
            {COUNTRIES.map((c) => (
              <button
                key={c.id}
                className={`${s.countryGuideCard} ${countryId === c.id ? s.countryGuideActive : ''}`}
                onClick={() => { changeCountry(c.id); setTab('calc') }}
                type="button"
              >
                <p className={s.countryGuideHead}>
                  <strong>{c.name}</strong>
                </p>
                <p className={s.countryGuideLimit}>면세 한도 <strong style={{ color: 'var(--accent)' }}>${c.dutyFreeUsd}</strong></p>
                <p className={s.countryGuideRow}><strong>인기 사이트:</strong> {c.popular}</p>
                <p className={s.countryGuideRow}><strong>배송:</strong> {c.shipDays}</p>
                <p className={s.countryGuideRec}>{c.recommend}</p>
              </button>
            ))}
          </div>

          <div className={s.warnCard}>
            <strong>환율 환산 기준</strong>
            <p>
              관세청은 수입신고일이 속한 주의 <strong>전주 월~금 기준환율(재정환율) 평균</strong>으로 과세환율을 정해 주 단위로 고시합니다(관세법 제18조).<br />
              본 도구는 <strong>USD 기준</strong>으로 면세 한도를 비교합니다. USD가 아닌 통화는 원화로 환산한 뒤 USD 환율로 나눠 계산해요.<br />
              실제 통관 시 ±5~10% 환율 변동 가능 — 안전하게 한도의 90%로 계산 권장.
            </p>
          </div>
        </>
      )}

      {/* ════════ 탭 4: 시나리오 프리셋 ════════ */}
      {tab === 'scenarios' && (
        <>
          <div className={s.hero}>
            <p className={s.heroLabel}>한국인 자주 가는 6 시나리오</p>
            <p className={s.heroValue}>아마존·알리·매치스·라쿠텐</p>
            <p className={s.heroSub}>원클릭 자동 입력</p>
          </div>

          <div className={s.scenarioGrid}>
            {SCENARIOS.map((sc) => {
              const country = getCountry(sc.countryId)
              const item = getItem(sc.itemId)
              const r = calcCustoms({
                countryId: sc.countryId, itemId: sc.itemId,
                productPrice: sc.productPrice, shippingFee: sc.shippingFee,
                exchangeRate: country.defaultRate, rateBase: country.defaultRateBase ?? 1, toUsdRate: country.toUsdRate,
                usdKrw: DEFAULT_USD_KRW,
                usage: 'personal',
              })
              return (
                <div key={sc.id} className={s.scenarioCard}>
                  <p className={s.scenarioHead}>
                    <strong>{sc.title}</strong>
                  </p>
                  <p className={s.scenarioDesc}>{sc.desc}</p>
                  <div className={s.scenarioMeta}>
                    <span>{country.shortName}</span>
                    <span>{item.shortLabel}</span>
                    <span>{fmtCurrency(sc.productPrice + sc.shippingFee, country.currencyUnit, 0)}</span>
                  </div>
                  <p className={s.scenarioResult} style={{ color: r.isDutyFree ? 'var(--teal-600)' : 'var(--pink-600)' }}>
                    {r.isDutyFree ? '✓ 면세' : `✕ 과세 +${fmtKrw(r.totalTax)}`} → {fmtKrw(r.finalKrw)}
                  </p>
                  <div className={s.scenarioNotes}>
                    {sc.notes.map((n, i) => (
                      <p key={i} className={s.scenarioNote}>{n}</p>
                    ))}
                  </div>
                  <button className={s.scenarioApply} onClick={() => applyScenario(sc.id)} type="button">
                    이 시나리오로 시작 →
                  </button>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* 크로스링크 */}
      <Link href="/tools/unit/size" className={s.crossLink}>
        사이즈 변환기 → US·EU·UK 한국 사이즈 환산
      </Link>
    </div>
  )
}

void fmt
