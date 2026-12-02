'use client'

import { useEffect, useMemo, useState } from 'react'
import Disclaimer from '@/components/Disclaimer'
import ShareResult from '@/components/ShareResult'
import { useUrlParams, numParam, oneOf } from '@/components/useUrlParams'
import s from './historicalMoney.module.css'
import RollingNumber from '@/components/RollingNumber'
import {
  ERAS, REFORMS, PRICE_ITEMS,
  YEAR_MIN, YEAR_MAX,
  eraFromYear, convert, fmtRaw, fmtMoney, fmtCompact,
} from './historicalMoneyData'

const CURRENT_YEAR = YEAR_MAX
const STORAGE_KEY = 'youtil_hist_money_v1'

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
  const [amount, setAmount] = useState('10000')

  const selectYear = (y: number) => {
    setPastYear(y)
    setYearStr(String(y))
  }
  const commitYearStr = () => {
    const n = parseInt(yearStr, 10)
    if (!Number.isFinite(n)) { setYearStr(String(pastYear)); return }
    selectYear(Math.max(YEAR_MIN, Math.min(YEAR_MAX - 1, n)))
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

  // 결과 계산
  const result = useMemo(() => {
    if (!valid) return null
    if (direction === 'past_to_now') {
      return convert(amt, pastYear, CURRENT_YEAR)
    } else {
      return convert(amt, CURRENT_YEAR, pastYear)
    }
  }, [valid, amt, pastYear, direction])

  // 5년 단위 그래프 데이터 (입력 금액의 시대별 가치)
  const decadeSeries = useMemo(() => {
    if (!valid) return []
    const points: { year: number; value: number; era: string }[] = []
    const startYear = direction === 'past_to_now' ? pastYear : CURRENT_YEAR
    const endYear = direction === 'past_to_now' ? CURRENT_YEAR : pastYear
    const lo = Math.min(startYear, endYear)
    const hi = Math.max(startYear, endYear)
    for (let y = Math.ceil(lo / 5) * 5; y <= hi; y += 5) {
      const r = convert(amt, startYear, y)
      points.push({ year: y, value: r.outputAmount, era: r.outputEra.symbol })
    }
    if (points.length === 0 || points[points.length - 1].year !== hi) {
      const r = convert(amt, startYear, hi)
      points.push({ year: hi, value: r.outputAmount, era: r.outputEra.symbol })
    }
    return points
  }, [valid, amt, pastYear, direction])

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
        구매력 환산은 통계청 KOSIS 소비자물가지수(2020=100) 기반 <strong>추정치</strong>입니다. 1965년 이전은 한국은행·역사 자료 기반 추정이라 오차가 클 수 있으며, 품목별 인플레이션(식료품·집값·임금)은 평균과 다를 수 있습니다. 화폐개혁 환산(100圓=1환, 10환=1원)만 정확합니다.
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
            <label className={s.fieldLabel} htmlFor="hm-year">
              {direction === 'past_to_now' ? '과거 연도' : '비교할 과거 연도'}
              <span className={s.fieldHint}>{pastEra.label} ({pastEra.startYear}~{pastEra.endYear === 2100 ? '' : pastEra.endYear})</span>
            </label>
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
            />
            <div className={s.sliderHead}>
              <input
                id="hm-year"
                type="text" inputMode="numeric" maxLength={4}
                value={yearStr}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 4)
                  setYearStr(v)
                  const n = Number(v)
                  if (v.length === 4 && n >= YEAR_MIN && n <= YEAR_MAX - 1) setPastYear(n)
                }}
                onBlur={commitYearStr}
                onKeyDown={(e) => { if (e.key === 'Enter') commitYearStr() }}
                className={s.yearInput}
              />
              <span>년</span>
            </div>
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
              <p style={{ fontSize: 14, color: 'var(--amber-600)', lineHeight: 1.55, margin: '8px 0 0' }}>
                {pastYear === 1953
                  ? '⚠️ 1953년은 2월 15일 화폐개혁(100圓=1환) 이후 「환」 기준으로 계산됩니다. 개혁 전(1~2월) 圓 금액이라면 1952년을 선택하세요.'
                  : '⚠️ 1962년은 6월 10일 화폐개혁(10환=1원) 이후 「원」 기준으로 계산됩니다. 개혁 전(1~6월) 환 금액이라면 1961년을 선택하세요.'}
              </p>
            )}
          </div>

          <div className={s.inputField}>
            <label className={s.fieldLabel} htmlFor="historical-money-amount">
              금액
              <span className={s.fieldHint}>
                단위: {direction === 'past_to_now' ? pastEra.symbol : currentEra.symbol}
              </span>
            </label>
            <div className={s.amountRow}>
              <input id="historical-money-amount"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                className={s.amountInput}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <span className={s.amountUnit}>
                {direction === 'past_to_now' ? pastEra.symbol : currentEra.symbol}
              </span>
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
      {result && valid && (
        <div className={`${s.hero} ui-receipt`}>
          <div className={s.heroIn}>
            <div className={s.heroLabel}>{direction === 'past_to_now' ? '입력 금액' : '현재 금액'}</div>
            <div className={s.heroSmall}>
              {fmtRaw(amt)}{' '}<strong>{direction === 'past_to_now' ? pastEra.symbol : currentEra.symbol}</strong>
              <small>({direction === 'past_to_now' ? pastYear : CURRENT_YEAR}년 {direction === 'past_to_now' ? pastEra.label.split(' ')[0] : '원'})</small>
            </div>
          </div>
          <div className={s.heroArrow}>≈</div>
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
            <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 6, lineHeight: 1.4 }}>
              ※ {CURRENT_YEAR}년 물가는 확정 전 추정치 (전년 대비 +2% 가정)
            </div>
          </div>
        </div>
      )}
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
            basis: `통계청 소비자물가지수(CPI) 기준 추정 · ${CURRENT_YEAR}년 물가는 추정치`,
          } : {
            tool: '한국 화폐가치 환산기',
            context: `${CURRENT_YEAR}년 ${fmtRaw(amt)}${currentEra.symbol}`,
            label: `${pastYear}년 당시 가치로는`,
            value: `${fmtMoney(result.outputAmount)}${result.outputEra.symbol}`,
            basis: `통계청 소비자물가지수(CPI) 기준 추정 · ${CURRENT_YEAR}년 물가는 추정치`,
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
            <span className={s.cardHint}>입력 금액의 시점별 환산 가치</span>
          </span>
          <div className={s.timelineWrap}>
            {decadeSeries.map((p) => {
              const max = Math.max(...decadeSeries.map((x) => x.value))
              const pct = (p.value / max) * 100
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

      {/* 시대별 가격 비교 */}
      <div className={s.card}>
        <span className={s.cardLabel}>
          시대별 가격 비교 — 같은 금액의 체감 변화
          <span className={s.cardHint}>현재 가치(₩) 자동 환산</span>
        </span>
        <div className={s.priceGrid}>
          {PRICE_ITEMS.map((item) => {
            const years = Object.keys(item.prices).map(Number).sort((a, b) => a - b)
            const firstYear = years[0]
            const lastYear = years[years.length - 1]
            const firstPrice = item.prices[firstYear]
            const lastPrice = item.prices[lastYear]
            const firstEra = eraFromYear(firstYear)
            // 첫 가격을 현재(2026) 가치로 환산 — "≈ 현재 X원" 표시용
            const firstNowValue = convert(firstPrice, firstYear, CURRENT_YEAR).outputAmount
            // 실질 변동률은 끝 연도(lastYear) 기준으로 같은 시점끼리 비교
            const firstAtLastYear = convert(firstPrice, firstYear, lastYear).outputAmount
            const realChange = lastPrice / firstAtLastYear   // 1보다 크면 실질가격 상승, 작으면 하락
            return (
              <div key={item.name} className={s.priceCard}>
                <div className={s.priceHead}>
                  <span className={s.priceEmoji}>{item.emoji}</span>
                  <span className={s.priceName}>{item.name}</span>
                </div>
                <div className={s.priceRow}>
                  <div>
                    <div className={s.priceYear}>{firstYear}년</div>
                    <div className={s.priceVal}>{fmtRaw(firstPrice)}<small>{firstEra.symbol}</small></div>
                    <div className={s.priceConv}>≈ 현재 {fmtMoney(firstNowValue)}원</div>
                  </div>
                  <span className={s.priceArrow}>→</span>
                  <div>
                    <div className={s.priceYear}>{lastYear}년</div>
                    <div className={s.priceVal}>{fmtRaw(lastPrice)}<small>원</small></div>
                    <div className={s.priceConv} style={{ color: realChange > 1.5 ? 'var(--red-600)' : realChange < 0.7 ? 'var(--emerald-600)' : 'var(--muted)' }}>
                      실질 {realChange > 1 ? '+' : ''}{((realChange - 1) * 100).toFixed(0)}%
                    </div>
                  </div>
                </div>
                {item.note && <div className={s.priceNote}>{item.note}</div>}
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
