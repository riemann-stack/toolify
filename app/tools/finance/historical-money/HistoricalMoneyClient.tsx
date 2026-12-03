'use client'

import { useEffect, useMemo, useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import ShareResult from '@/components/ShareResult'
import { useUrlParams, numParam, oneOf } from '@/components/useUrlParams'
import s from './historicalMoney.module.css'
import RollingNumber from '@/components/RollingNumber'
import {
  ERAS, REFORMS, PRICE_ITEMS, CPI_LATEST,
  YEAR_MIN, YEAR_MAX,
  eraFromYear, convert, priceCard, valueSeries, fmtRaw, fmtMoney, fmtCompact, fmtCardWon, fmtRealPct,
} from './historicalMoneyData'
import ResultBand from '@/components/ResultBand'

const CURRENT_YEAR = YEAR_MAX
// 키 규칙(youtil:<slug>:…)보다 먼저 생긴 키 — 바꾸면 저장된 입력이 사라지므로 그대로 둔다
const STORAGE_KEY = 'youtil_hist_money_v1'
/** 가격 카드 계산값 — 입력과 무관하므로 한 번만 */
const PRICE_CARDS = PRICE_ITEMS.map(priceCard)

type Direction = 'past_to_now' | 'now_to_past'

const PRESET_YEARS = [1950, 1960, 1970, 1980, 1990]
const PRESET_AMOUNTS = [1000, 10000, 100000, 1000000, 10000000]

/** 누적 배수 표기 — 10배 미만은 소수 둘째 자리(×1.23), 이상은 정수 */
const fmtFactor = (f: number): string => (f < 10 ? f.toFixed(2) : Math.round(f).toLocaleString('ko-KR'))

export default function HistoricalMoneyClient() {
  const [direction, setDirection] = useState<Direction>('past_to_now')
  const [pastYear, setPastYear] = useState(1970)
  // 연도 직접 입력칸은 문자열로 따로 둔다 — 매 키 입력마다 클램프하면 '1985'를 칠 수 없음(첫 '1'에서 1945로 튐)
  const [yearStr, setYearStr] = useState('1970')
  const [amount, setAmount] = useState('10000')   // 숫자 문자열(콤마 없음) — localStorage·공유 링크 형식 그대로
  const [yearNote, setYearNote] = useState('')

  const selectYear = (y: number) => {
    setPastYear(y)
    setYearStr(String(y))
    setYearNote('')
  }
  const commitYearStr = () => {
    // 4자리를 다 치기 전에 벗어나면 직전 연도로 되돌린다('19' → 1945로 튀지 않게)
    if (!/^\d{4}$/.test(yearStr)) { setYearStr(String(pastYear)); return }
    const n = Number(yearStr)
    const c = Math.max(YEAR_MIN, Math.min(YEAR_MAX - 1, n))
    selectYear(c)
    if (c !== n) setYearNote(`${YEAR_MIN}~${YEAR_MAX - 1}년 사이만 계산해요 — ${c}년으로 맞췄어요`)
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed: unknown = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
      const j = parsed as Record<string, unknown>
      /* eslint-disable react-hooks/set-state-in-effect */
      if (j.direction === 'past_to_now' || j.direction === 'now_to_past') setDirection(j.direction)
      if (typeof j.pastYear === 'number' && Number.isInteger(j.pastYear) && j.pastYear >= YEAR_MIN && j.pastYear <= YEAR_MAX - 1) {
        setPastYear(j.pastYear)
        setYearStr(String(j.pastYear))
      }
      if (typeof j.amount === 'string' && /^\d{0,15}(\.\d*)?$/.test(j.amount)) setAmount(j.amount)
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {}
  }, [])
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ direction, pastYear, amount })) } catch {}
  }, [direction, pastYear, amount])
  // 공유 링크(?d=p&y=1970&v=10000)로 열면 같은 입력으로 — 위 localStorage 복원보다 뒤에 선언해 링크 값이 이긴다
  useUrlParams((p) => {
    const d = oneOf(p, 'd', ['p', 'n'] as const)
    const y = numParam(p, 'y', YEAR_MIN, YEAR_MAX - 1)
    const v = numParam(p, 'v', 1, 1e15)
    if (d) setDirection(d === 'p' ? 'past_to_now' : 'now_to_past')
    if (y !== null && Number.isInteger(y)) { setPastYear(y); setYearStr(String(y)) }
    if (v !== null) setAmount(String(v))
  })

  const amt = parseFloat(amount) || 0
  const valid = amt > 0
  const pastEra = eraFromYear(pastYear)
  const currentEra = eraFromYear(CURRENT_YEAR)
  const inputSym = direction === 'past_to_now' ? pastEra.symbol : currentEra.symbol

  // 결과 계산
  const result = useMemo(() => {
    if (!valid) return null
    if (direction === 'past_to_now') {
      return convert(amt, pastYear, CURRENT_YEAR)
    } else {
      return convert(amt, CURRENT_YEAR, pastYear)
    }
  }, [valid, amt, pastYear, direction])

  // 5년 단위 그래프 데이터 (입력 금액의 시대별 가치) — 막대 길이는 현재 원으로 맞춘 won끼리 비교(valueSeries 주석)
  const decadeSeries = useMemo(() => {
    if (!valid) return []
    return direction === 'past_to_now'
      ? valueSeries(amt, pastYear, CURRENT_YEAR)
      : valueSeries(amt, CURRENT_YEAR, pastYear)
  }, [valid, amt, pastYear, direction])
  const seriesMax = Math.max(1e-9, ...decadeSeries.map((x) => x.won))

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/compound', label: '복리 계산기' },
          { href: '/tools/finance/salary',   label: '연봉 실수령액' },
          { href: '/tools/finance/savings',  label: '저축액 계산기' },
        ]}
        sources={[
          { label: '통계청 KOSIS', href: 'https://kosis.kr' },
          { label: '한국은행 경제통계시스템', href: 'https://ecos.bok.or.kr' },
        ]}
      >
        구매력 환산은 통계청 KOSIS 소비자물가지수(2020=100) 기반 <strong>추정치</strong>입니다. 1965년 이전은 공식 지수가 없어 <strong>자릿수 참고용 추정</strong>이고, {CPI_LATEST.note}입니다. 품목별 인플레이션(식료품·집값·임금)은 평균과 다를 수 있습니다. 화폐개혁 환산(100圓=1환, 10환=1원)만 정확합니다.
      </Disclaimer>

      {/* 방향 토글 */}
      <div className={s.card}>
        <span className={s.cardLabel}>변환 방향</span>
        <div className={s.dirRow} role="group" aria-label="변환 방향">
          <button
            type="button"
            aria-pressed={direction === 'past_to_now'}
            className={`${s.dirBtn} ${direction === 'past_to_now' ? s.dirBtnActive : ''}`}
            onClick={() => setDirection('past_to_now')}
          >과거 → 현재</button>
          <button
            type="button"
            aria-pressed={direction === 'now_to_past'}
            className={`${s.dirBtn} ${direction === 'now_to_past' ? s.dirBtnActive : ''}`}
            onClick={() => setDirection('now_to_past')}
          >현재 → 과거</button>
        </div>
      </div>

      {/* 입력 */}
      <div className={s.card}>
        <span className={s.cardLabel}>
          {direction === 'past_to_now' ? '1. 과거 시점·금액' : '1. 비교할 과거 연도 + 현재 금액'}
        </span>
        <div className={s.inputGrid}>
          <div className={s.inputField}>
            {/* 힌트는 label 밖에 두고 aria-describedby로 잇는다 — label 안에 두면 접근 이름이 '과거 연도원 (1962~)'처럼 붙는다 */}
            <div className={s.fieldHead}>
              <label className={s.fieldLabel} htmlFor="hm-year">
                {direction === 'past_to_now' ? '과거 연도' : '비교할 과거 연도'}
              </label>
              <span className={s.fieldHint} id="hm-year-hint">{pastEra.label} ({pastEra.startYear}~{pastEra.endYear === 2100 ? '' : pastEra.endYear})</span>
            </div>
            <input
              type="range"
              min={YEAR_MIN}
              max={YEAR_MAX - 1}
              step={1}
              value={pastYear}
              onChange={(e) => selectYear(+e.target.value)}
              className={s.slider}
              aria-label="과거 연도"
              aria-valuetext={`${pastYear}년`}
              aria-describedby="hm-year-hint"
            />
            <div className={s.sliderHead}>
              <input
                id="hm-year"
                type="text" inputMode="numeric" maxLength={4} autoComplete="off"
                aria-describedby="hm-year-hint"
                value={yearStr}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 4)
                  setYearStr(v)
                  const n = Number(v)
                  if (v.length === 4 && n >= YEAR_MIN && n <= YEAR_MAX - 1) { setPastYear(n); setYearNote('') }
                }}
                onBlur={commitYearStr}
                onKeyDown={(e) => { if (e.key === 'Enter') commitYearStr() }}
                className={s.yearInput}
              />
              <span>년</span>
            </div>
            {yearNote && <p className={s.yearNote} aria-live="polite">{yearNote}</p>}
            <div className={s.presetRow} role="group" aria-label="연도 빠른 선택">
              {PRESET_YEARS.map((y) => (
                <button key={y} type="button"
                  aria-pressed={pastYear === y}
                  className={`${s.presetBtn} ${pastYear === y ? s.presetBtnActive : ''}`}
                  onClick={() => selectYear(y)}>
                  {y}
                </button>
              ))}
            </div>
            {(pastYear === 1953 || pastYear === 1962) && (
              <p className={s.yearWarn}>
                {pastYear === 1953
                  ? '1953년은 2월 15일 화폐개혁(100圓=1환) 이후 「환」 기준으로 계산됩니다. 개혁 전(1~2월) 圓 금액이라면 1952년을 선택하세요.'
                  : '1962년은 6월 10일 화폐개혁(10환=1원) 이후 「원」 기준으로 계산됩니다. 개혁 전(1~6월) 환 금액이라면 1961년을 선택하세요.'}
              </p>
            )}
          </div>

          <div className={s.inputField}>
            <div className={s.fieldHead}>
              <label className={s.fieldLabel} htmlFor="historical-money-amount">금액</label>
              <span className={s.fieldHint} id="hm-amount-hint">단위: {inputSym}</span>
            </div>
            <div className={s.amountRow}>
              {/* 금액은 text + 숫자 키패드 + 실시간 콤마 — type=number는 '1e3'·음수·소수를 받아 결과가 말없이 사라졌다 */}
              <input id="historical-money-amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                aria-describedby="hm-amount-hint"
                className={s.amountInput}
                value={amount ? Number(amount).toLocaleString('ko-KR') : ''}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15))}
              />
              <span className={s.amountUnit} aria-hidden="true">{inputSym}</span>
            </div>
            <div className={s.presetRow} role="group" aria-label="금액 빠른 선택">
              {PRESET_AMOUNTS.map((v) => (
                <button key={v} type="button"
                  aria-pressed={amt === v}
                  className={`${s.presetBtn} ${amt === v ? s.presetBtnActive : ''}`}
                  onClick={() => setAmount(String(v))}>
                  {fmtCompact(v)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 결과 — 상시 래퍼: 첫 결과부터 스크린리더 낭독 */}
      <div role="status">
      {result && valid ? (
        <ResultBand>
          <div className={`${s.hero} ui-receipt`}>
            <div className={s.heroIn}>
              <div className={s.heroLabel}>{direction === 'past_to_now' ? '입력 금액' : '현재 금액'}</div>
              <div className={s.heroSmall}>
                {fmtRaw(amt)}{' '}<strong>{inputSym}</strong>
                <small>({direction === 'past_to_now' ? pastYear : CURRENT_YEAR}년 {direction === 'past_to_now' ? pastEra.label.split(' ')[0] : '원'})</small>
              </div>
            </div>
            <div className={s.heroArrow} aria-hidden="true">≈</div>
            <div className={s.heroOut}>
              <div className={s.heroLabel}>{direction === 'past_to_now' ? `${CURRENT_YEAR}년 현재 가치` : `${pastYear}년 당시 가치`}</div>
              <div className={s.heroBig}>
                <RollingNumber value={fmtMoney(result.outputAmount)} />
                <span className={s.heroUnit}>{result.outputEra.symbol}</span>
              </div>
              {direction === 'past_to_now' && result.inflationFactor > 1 && (
                <div className={s.heroNote}>
                  누적 인플레 <strong className={s.factorAccent}>×{fmtFactor(result.inflationFactor)}</strong>
                </div>
              )}
              <div className={s.heroBasis}>※ 물가 기준: {CPI_LATEST.note}</div>
            </div>
          </div>
        </ResultBand>
      ) : amount !== '' ? (
        // 숫자를 넣지 않는다 — 레일 미니 결과·보관함(resultProbe)이 status 안의 숫자를 결과로 읽는다
        <p className={s.amountWarn}>환산할 금액을 넣어 주세요.</p>
      ) : null}
      </div>

      {/* 결과 공유 — 연도·금액·방향을 링크에 담는다 */}
      {result && valid && (
        <ShareResult
          card={direction === 'past_to_now' ? {
            tool: '한국 화폐가치 환산기',
            context: `${pastYear}년 ${fmtRaw(amt)}${pastEra.symbol}`,
            label: `${CURRENT_YEAR}년 돈으로 바꾸면`,
            value: `${fmtMoney(result.outputAmount)}${result.outputEra.symbol}`,
            lines: result.inflationFactor > 1 ? [{ label: '누적 물가 배수', value: `×${fmtFactor(result.inflationFactor)}` }] : [],
            basis: `통계청 소비자물가지수(CPI) 기준 추정 · ${CPI_LATEST.note}`,
          } : {
            tool: '한국 화폐가치 환산기',
            context: `${CURRENT_YEAR}년 ${fmtRaw(amt)}${currentEra.symbol}`,
            label: `${pastYear}년 당시 가치로는`,
            value: `${fmtMoney(result.outputAmount)}${result.outputEra.symbol}`,
            basis: `통계청 소비자물가지수(CPI) 기준 추정 · ${CPI_LATEST.note}`,
          }}
          path="/tools/finance/historical-money"
          params={{ d: direction === 'past_to_now' ? 'p' : 'n', y: pastYear, v: amt }}
          text={direction === 'past_to_now'
            ? `${pastYear}년 ${fmtRaw(amt)}${pastEra.symbol}은 지금 돈으로 약 ${fmtMoney(result.outputAmount)}${result.outputEra.symbol}`
            : `지금 ${fmtRaw(amt)}${currentEra.symbol}은 ${pastYear}년에 약 ${fmtMoney(result.outputAmount)}${result.outputEra.symbol}`}
          fileName="youtil-historical-money"
        />
      )}

      {/* 시대별 가치 시계열 */}
      {result && valid && decadeSeries.length > 1 && (
        <div className={s.card}>
          <span className={s.cardLabel}>
            5년 단위 가치 변화
            <span className={s.cardHint}>막대는 현재 원으로 맞춰 비교</span>
          </span>
          <div className={s.timelineWrap}>
            {decadeSeries.map((p) => {
              const pct = (p.won / seriesMax) * 100
              return (
                <div key={p.year} className={s.tlRow}>
                  <span className={s.tlYear}>{p.year}년</span>
                  <span className={s.tlBarTrack}>
                    <span className={s.tlBarFill} style={{ width: `${Math.max(2, pct)}%` }} />
                  </span>
                  <span className={s.tlVal}>{fmtMoney(p.value)}<small>{p.era}</small></span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 시대별 가격 비교 — 값마다 출처(historicalMoneyData PRICE_ITEMS) */}
      <div className={s.card}>
        <span className={s.cardLabel}>
          시대별 가격 비교
          <span className={s.cardHint}>실질 = 물가 상승을 뺀 가격 변동</span>
        </span>
        <div className={s.priceGrid}>
          {PRICE_CARDS.map((c) => {
            const chg = c.realChange > 1.5 ? s.chgUp : c.realChange < 0.7 ? s.chgDown : ''
            return (
              <div key={c.item.name} className={s.priceCard}>
                <div className={s.priceHead}>
                  <span className={s.priceName}>{c.item.name}</span>
                  {c.item.note && <span className={s.priceTag}>{c.item.note}</span>}
                </div>
                <div className={s.priceRow}>
                  <div>
                    <div className={s.priceYear}>{c.firstYear}년</div>
                    <div className={s.priceVal}>{fmtRaw(c.firstPrice)}<small>{eraFromYear(c.firstYear).symbol}</small></div>
                    <div className={s.priceConv}>≈ 현재 {fmtCardWon(c.firstNowValue)}원</div>
                  </div>
                  <span className={s.priceArrow} aria-hidden="true">→</span>
                  <div>
                    <div className={s.priceYear}>{c.lastYear}년</div>
                    <div className={s.priceVal}>{fmtRaw(c.lastPrice)}<small>원</small></div>
                    <div className={`${s.priceConv} ${chg}`}>
                      실질 {fmtRealPct(c.realChange)}
                    </div>
                  </div>
                </div>
                <p className={s.priceSrc}>자료: {c.item.source}</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* 화폐개혁 타임라인 */}
      <div className={s.card}>
        <span className={s.cardLabel}>한국 화폐개혁 연표</span>
        <div className={s.timeline}>
          <div className={s.eraBand}>
            {ERAS.map((era) => (
              <div key={era.id} className={`${s.eraBox} ${s['era_' + era.id]}`}>
                <div className={s.eraLabel}>{era.label}</div>
                <div className={s.eraYears}>
                  {era.startYear}~{era.endYear === 2100 ? '현재' : era.endYear}
                </div>
              </div>
            ))}
          </div>
          <div className={s.reformList}>
            {REFORMS.map((r) => (
              <div key={r.date} className={s.reformItem}>
                <div className={s.reformDate}>{r.date}</div>
                <div className={s.reformBody}>
                  <div className={s.reformTitle}>
                    <strong>{r.title}</strong>
                    <span className={s.reformRatio}>{r.from} → {r.to}</span>
                  </div>
                  <p className={s.reformDesc}>{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
