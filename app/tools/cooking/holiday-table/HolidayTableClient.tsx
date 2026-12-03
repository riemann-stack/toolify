'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useCallback, useEffect, useMemo, useState } from 'react'
import s from './holiday-table.module.css'
import {
  HOLIDAYS, ITEMS, calcRows, CHARYE_LAYOUT, SAVING_TIPS,
  type Category, type HolidayId, type FormatId,
} from './holidayData'
import ResultBand from '@/components/ResultBand'

const STORAGE_KEY = 'youtil_holiday_table_v1'
const FORMAT_IDS: FormatId[] = ['formal', 'simple', 'meal']
const LIVE_TARGETS = ['mu', 'sagua', 'bae', 'gam', 'sigeumchi', 'hobak', 'daepa', 'maneul']

interface LivePrice {
  id: string
  price: number
  date: string
  source: 'kamis' | 'fallback'
}

const CATEGORIES: Category[] = ['정육', '수산', '채소·과일', '곡물·떡', '견과·제수', '음료·기타']

export default function HolidayTableClient() {
  const [holidayId, setHolidayId] = useState<HolidayId>('chuseok')
  const [formatId, setFormatId] = useState<FormatId>('simple')
  const [people, setPeople] = useState(6)
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({})
  const [livePrices, setLivePrices] = useState<Record<string, LivePrice>>({})
  const [priceLoading, setPriceLoading] = useState(false)
  const [priceLoaded, setPriceLoaded] = useState(false)
  const [priceError, setPriceError] = useState(false)
  const [copied, setCopied] = useState(false)

  /* 단가 입력 중인 문자열 — 칸을 비워도 기본가로 즉시 되돌아가지 않게 편집 중에는 따로 보관 */
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({})

  /* localStorage — 저장값은 목록·범위 검증 후에만 반영 (알 수 없는 holidayId로 깨지지 않게) */
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => {
    try {
      const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
      const j: unknown = raw ? JSON.parse(raw) : null
      if (j && typeof j === 'object' && !Array.isArray(j)) {
        const o = j as Record<string, unknown>
        if (typeof o.holidayId === 'string' && Object.prototype.hasOwnProperty.call(HOLIDAYS, o.holidayId)) setHolidayId(o.holidayId as HolidayId)
        if (FORMAT_IDS.includes(o.formatId as FormatId)) setFormatId(o.formatId as FormatId)
        if (typeof o.people === 'number' && Number.isInteger(o.people) && o.people >= 1 && o.people <= 20) setPeople(o.people)
        if (o.priceOverrides && typeof o.priceOverrides === 'object' && !Array.isArray(o.priceOverrides)) {
          const clean: Record<string, number> = {}
          for (const [k, v] of Object.entries(o.priceOverrides as Record<string, unknown>)) {
            if (Object.prototype.hasOwnProperty.call(ITEMS, k) && typeof v === 'number' && isFinite(v) && v >= 0) clean[k] = v
          }
          setPriceOverrides(clean)
        }
      }
    } catch {}
    setHydrated(true)
  }, [])
  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ holidayId, formatId, people, priceOverrides }))
    } catch {}
  }, [hydrated, holidayId, formatId, people, priceOverrides])

  /* 실시간 시세 조회 */
  const fetchLivePrices = useCallback(async () => {
    setPriceLoading(true)
    setPriceError(false)
    try {
      const res = await fetch(`/api/produce-price?items=${LIVE_TARGETS.join(',')}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json() as { ok: boolean; results?: LivePrice[] }
      if (data.ok && data.results) {
        const map: Record<string, LivePrice> = {}
        data.results.forEach(r => { map[r.id] = r })
        setLivePrices(map)
      }
    } catch {
      setPriceError(true)
    } finally {
      // 성공·실패 모두 '조회 끝' 처리 — 실패해도 평균가로 계산은 됨
      setPriceLoaded(true)
      setPriceLoading(false)
    }
  }, [])

  // 페이지 진입 시 자동 1회
  useEffect(() => {
    void fetchLivePrices()
  }, [fetchLivePrices])

  /* 계산 */
  const livePriceMap = useMemo(() => {
    const m: Record<string, number> = {}
    Object.entries(livePrices).forEach(([k, v]) => { m[k] = v.price })
    return m
  }, [livePrices])

  const rows = useMemo(
    () => calcRows(holidayId, formatId, people, priceOverrides, livePriceMap),
    [holidayId, formatId, people, priceOverrides, livePriceMap],
  )

  /* 카테고리별 그룹 + 합계 */
  const grouped = useMemo(() => {
    const map: Partial<Record<Category, typeof rows>> = {}
    for (const r of rows) {
      const cat = r.item.category
      if (!map[cat]) map[cat] = []
      map[cat]!.push(r)
    }
    return map
  }, [rows])

  const totalsByCategory = useMemo(() => {
    const o: Partial<Record<Category, number>> = {}
    for (const r of rows) {
      const cat = r.item.category
      o[cat] = (o[cat] ?? 0) + r.totalPriceWon
    }
    return o
  }, [rows])

  const grandTotal = rows.reduce((s, r) => s + r.totalPriceWon, 0)
  const perPersonCost = people > 0 ? Math.round(grandTotal / people) : 0

  // 제사 정석·간소 차림은 '영혼 1위(位)당' 분량 — 참석 인원이 아니라 모시는 위(位) 수 기준
  const isJesaRitual = holidayId === 'jesa' && formatId !== 'meal'
  const unitWord = isJesaRitual ? '위' : '명'
  const countTitle = isJesaRitual ? '위(位) 수' : '인원 수'

  /* 가격 직접 수정 */
  const onPriceEdit = (itemId: string, val: string) => {
    setPriceDrafts(prev => ({ ...prev, [itemId]: val }))
    const n = parseFloat(val)
    if (!isFinite(n) || n < 0) {
      // 빈칸·잘못된 값은 계산에서만 기본가로 대체하고, 입력칸은 사용자가 친 그대로 둠
      setPriceOverrides(prev => { const c = { ...prev }; delete c[itemId]; return c })
    } else {
      setPriceOverrides(prev => ({ ...prev, [itemId]: Math.min(n, 10000000) }))
    }
  }
  const onPriceBlur = (itemId: string) => {
    setPriceDrafts(prev => { const c = { ...prev }; delete c[itemId]; return c })
  }
  const resetPrices = () => { setPriceOverrides({}); setPriceDrafts({}) }

  /* 마크다운 복사 */
  const copyMarkdown = async () => {
    const cfg = HOLIDAYS[holidayId]
    const fmt = cfg.formats[formatId]
    const lines: string[] = [
      `# ${cfg.name} ${fmt.name} (${people}${unitWord})`,
      ``,
      `_예상 총 비용 **${grandTotal.toLocaleString()}원** · 1${unitWord}당 **${perPersonCost.toLocaleString()}원**_`,
      ``,
    ]
    for (const cat of CATEGORIES) {
      const items = grouped[cat]
      if (!items || items.length === 0) continue
      lines.push(`## ${cat} — ${(totalsByCategory[cat] ?? 0).toLocaleString()}원`)
      for (const r of items) {
        lines.push(`- [ ] ${r.item.name} **${r.displayAmount}${r.displayUnit}** — ${r.totalPriceWon.toLocaleString()}원`)
      }
      lines.push('')
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      alert('복사 실패')
    }
  }

  const cfg = HOLIDAYS[holidayId]
  const fmt = cfg.formats[formatId]
  // 현재 형식에 실제로 들어가는 시세 품목만 셈 (예: 간소 차림은 8종 중 3종)
  const liveTargetsHere = LIVE_TARGETS.filter(id => fmt.items.some(i => i.id === id))
  const liveCount = priceLoaded ? liveTargetsHere.filter(id => livePrices[id]?.source === 'kamis').length : 0

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/cooking/kimjang',  label: '김장 양 계산기' },
          { href: '/tools/cooking/serving',  label: '1인분 분량 계산기' },
          { href: '/tools/cooking/recipe',   label: '레시피 비율 계산기' },
        ]}
      >
        최근 시장 평균가 + KAMIS 실시간 시세. 지역·구매처·작황별 ±30% 차이 가능 — 장보기 직전 시세 확인 권장.
      </Disclaimer>

      {/* ── 입력 카드 한 장 — 명절 · 상 형식 · 인원(구분선 섹션) ── */}
      <div className={`${s.card} ${s.inCard}`}>
        <div className={s.cardLabel} id="holiday-label">명절</div>
        <div className={s.holidayRow} role="group" aria-labelledby="holiday-label">
          {(Object.keys(HOLIDAYS) as HolidayId[]).map(id => {
            const h = HOLIDAYS[id]
            const on = holidayId === id
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                className={`${s.holidayBtn} ${on ? s.holidayActive : ''}`}
                onClick={() => setHolidayId(id)}
              >
                <span className={s.holidayName}>{h.name}</span>
              </button>
            )
          })}
        </div>
        <p className={s.selLine}><b>{cfg.name}</b> {cfg.description}</p>

        <div className={s.sec}>
          <div className={s.subLabel} id="holiday-format-label">상 형식</div>
          <div className={s.formatRow} role="group" aria-labelledby="holiday-format-label">
            {(['formal', 'simple', 'meal'] as FormatId[]).map(fid => {
              const f = cfg.formats[fid]
              const on = formatId === fid
              return (
                <button
                  key={fid}
                  type="button"
                  aria-pressed={on}
                  className={`${s.formatBtn} ${on ? s.formatActive : ''}`}
                  onClick={() => setFormatId(fid)}
                >
                  <span className={s.formatName}>{f.name}</span>
                </button>
              )
            })}
          </div>
          <p className={s.selLine}>{fmt.desc}</p>
        </div>

        <div className={s.sec}>
          <div className={s.secHead}>
            <span className={s.subLabel}>{countTitle}</span>
            <span className={s.secValue}>{people}{unitWord}</span>
          </div>
          <div className={s.peopleRow}>
            <input
              type="range"
              min={1} max={20} step={1}
              aria-label={countTitle}
              aria-valuetext={`${people}${unitWord}`}
              value={people}
              onChange={e => setPeople(parseInt(e.target.value))}
              className={s.slider}
            />
            <div className={s.peopleQuick}>
              {[2, 4, 6, 8, 10, 15].map(n => (
                <button key={n}
                  type="button"
                  aria-pressed={people === n}
                  className={`${s.quickBtn} ${people === n ? s.quickActive : ''}`}
                  onClick={() => setPeople(n)}
                >{n}{unitWord}</button>
              ))}
            </div>
          </div>
          {isJesaRitual && (
            <p className={s.layoutNote} style={{ marginTop: 10 }}>
              제사 정석·간소 차림은 <strong>조상 1위(位)당</strong> 분량입니다. 참석 인원이 아니라 <strong>모시는 위(位) 수(보통 1~2위)</strong>를 입력하세요. (제사 후 음복 식사는 「음복 식사」 형식 + 참석 인원 기준)
            </p>
          )}
        </div>
      </div>

      {/* ── 메인 결과 히어로 ── */}
      <ResultBand>
        <div className={`${s.heroCard} ui-receipt`}>
          {/* 라이브 영역은 라벨+숫자만 — 새로고침 버튼·출처 문구(heroFootRow)는 제외 */}
          <div role="status">
          <div className={s.heroLabel}>
            {cfg.name} {fmt.name} · {people}{unitWord}
          </div>
          <div className={s.heroBigRow}>
            <div className={s.heroBigItem}>
              <div className={s.heroNum}>
                <RollingNumber value={grandTotal >= 100000 ? (grandTotal / 10000).toFixed(1) : (grandTotal / 1000).toFixed(0)} />
              </div>
              <div className={s.heroUnit}>{grandTotal >= 100000 ? '만원' : '천원'}</div>
              <div className={s.heroSub}>총 비용 ({grandTotal.toLocaleString()}원)</div>
            </div>
            <div className={s.heroDivider} />
            <div className={s.heroBigItem}>
              <div className={s.heroNum}><RollingNumber value={perPersonCost.toLocaleString()} /></div>
              <div className={s.heroUnit}>원</div>
              <div className={s.heroSub}>1{unitWord}당 비용</div>
            </div>
          </div>
          </div>
          <div className={s.heroFootRow}>
            <span className={s.priceSource}>
              {priceError
                ? '※ 시세 조회 실패 — 평균가 적용 (참고용)'
                : liveTargetsHere.length > 0 && liveCount === liveTargetsHere.length
                  ? `✓ KAMIS 실시간 시세 적용 (농산물 ${liveTargetsHere.length}종)`
                  : liveCount > 0
                    ? `✓ KAMIS 실시간 시세 ${liveCount}/${liveTargetsHere.length}종 적용 · 나머지는 평균가`
                    : '※ 최근 시장 평균가 (참고용)'}
            </span>
            <button
              type="button"
              className={s.refreshBtn}
              onClick={fetchLivePrices}
              disabled={priceLoading}
            >
              {priceLoading ? '조회 중…' : '↻ 최신 시세'}
            </button>
          </div>
        </div>
      </ResultBand>

      {/* ── 카테고리별 품목 ── */}
      <div className={s.card}>
        <div className={s.cardLabel}>
          <span>품목별 수량 + 비용</span>
          {Object.keys(priceOverrides).length > 0 && (
            <button className={s.resetBtn} onClick={resetPrices}>가격 초기화</button>
          )}
        </div>

        {CATEGORIES.map(cat => {
          const items = grouped[cat]
          if (!items || items.length === 0) return null
          const catTotal = totalsByCategory[cat] ?? 0
          return (
            <div key={cat} className={s.catBlock}>
              <div className={s.catHeader}>
                <span className={s.catName}>{cat}</span>
                <span className={s.catTotal}>{catTotal.toLocaleString()}원</span>
              </div>
              <ul className={s.itemList}>
                {items.map(r => {
                  const live = livePrices[r.item.id]
                  const override = priceOverrides[r.item.id]
                  const currentPrice = override ?? live?.price ?? r.item.pricePerUnit
                  return (
                    <li key={r.item.id} className={s.itemRow}>
                      <div className={s.itemMain}>
                        <span className={s.itemName}>
                          {r.item.name}
                          {r.item.note && <span className={s.itemNote}> · {r.item.note}</span>}
                        </span>
                        <span className={s.itemAmt}>{r.displayAmount}{r.displayUnit}</span>
                      </div>
                      <div className={s.itemPriceRow}>
                        <input
                          type="number" inputMode="decimal"
                          className={s.itemPriceInput}
                          value={priceDrafts[r.item.id] ?? currentPrice}
                          onChange={e => onPriceEdit(r.item.id, e.target.value)}
                          onBlur={() => onPriceBlur(r.item.id)}
                          min={0}
                          step={1}
                          aria-label={`${r.item.name} 단가`}
                        />
                        <span className={s.itemPriceUnit}>원/{r.item.unit}</span>
                        {live?.source === 'kamis' && (
                          <span className={s.itemLive} title={`KAMIS ${live.date}`}>실시간</span>
                        )}
                      </div>
                      <div className={s.itemTotal}>{r.totalPriceWon.toLocaleString()}원</div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}

        <div className={s.totalRow}>
          <span>총 예상 비용</span>
          <span className={s.totalNum}>{grandTotal.toLocaleString()}원</span>
        </div>

        <button type="button" className={`${s.copyBtn} ${copied ? s.copied : ''}`} onClick={copyMarkdown}>
          {copied ? '✓ 복사됨' : '장보기 리스트 복사 (마크다운)'}
        </button>
      </div>

      {/* ── 차례상 5열 배치 (formal일 때만) ── */}
      {formatId === 'formal' && (
        <div className={s.card}>
          <div className={s.cardLabel}>차례상 5열 배치 원칙</div>
          <div className={s.layoutWrap}>
            <CharyeLayoutSvg />
          </div>
          <div className={s.layoutTable}>
            {CHARYE_LAYOUT.map(row => (
              <div key={row.row} className={s.layoutRow}>
                <div className={s.layoutRowNum}>{row.row}열</div>
                <div className={s.layoutRowBody}>
                  <div className={s.layoutRowLabel}>{row.label}</div>
                  <div className={s.layoutRowItems}>{row.items}</div>
                  <div className={s.layoutRowPrinciple}>{row.principle}</div>
                </div>
              </div>
            ))}
          </div>
          <p className={s.layoutNote}>
            방향은 제주가 신위를 바라보는 기준으로, <strong>제주의 오른쪽이 동쪽</strong>입니다. <strong>어동육서</strong>는 생선을 오른쪽(동), 고기를 왼쪽(서)에 놓는다는 뜻이고, <strong>홍동백서</strong>는 붉은 과일을 오른쪽, 흰 과일을 왼쪽에 둡니다. <strong>조율이시</strong>는 왼쪽부터 대추·밤·배·감(곶감) 순서인데, 홍동백서와 겹치는 부분은 집안마다 따르는 방식이 다릅니다.
          </p>
        </div>
      )}

      {/* ── 절약 팁 ── */}
      <div className={s.tipCard}>
        <div className={s.cardLabel}>명절 비용 절약 팁</div>
        <ul className={s.tipList}>
          {SAVING_TIPS.map((t, i) => (
            <li key={i}><strong>{t.tip}</strong> — {t.detail}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/* ─── 차례상 5열 배치 SVG ───
   위(북)=신위, 아래(남)=제주. 제주가 바라볼 때 오른쪽=동·왼쪽=서.
   글자색은 배경(var(--bg3)) 위에서 읽히는 토큰만 사용 */
function CharyeLayoutSvg() {
  const font = 'var(--font-sans)'
  const T = (x: number, y: number, label: string, opts: { fill?: string; size?: number; bold?: boolean; anchor?: 'start' | 'middle' | 'end' } = {}) => (
    <text x={x} y={y} fill={opts.fill ?? 'var(--text)'} fontSize={opts.size ?? 11} fontFamily={font}
      fontWeight={opts.bold ? 700 : 400} textAnchor={opts.anchor ?? 'middle'}>{label}</text>
  )
  return (
    <svg viewBox="0 0 500 290" className={s.charyeSvg} preserveAspectRatio="xMidYMid meet" role="img"
      aria-label="차례상 5열 배치도 — 위쪽이 신위(북), 제주 기준 오른쪽이 동쪽. 1열 메·갱, 2열 적·전(어동육서), 3열 탕, 4열 포·나물·식혜, 5열 과일·한과">
      {/* 상 외곽 (격자) */}
      <rect x="20" y="20" width="460" height="240" rx="8"
        fill="var(--cat-cooking-soft)" stroke="var(--cat-cooking)" strokeWidth="2" />

      {/* 5개 가로 행 구분선 (북=위, 남=아래) */}
      {[1, 2, 3, 4].map(i => (
        <line key={i}
          x1="20" x2="480"
          y1={20 + i * 48}
          y2={20 + i * 48}
          stroke="var(--cat-cooking)" strokeWidth="1" opacity="0.4" strokeDasharray="3 3"
        />
      ))}

      {/* 방위 */}
      {T(250, 14, '↑ 신위 (북)', { fill: 'var(--cat-cooking-ink)', bold: true })}
      {T(24, 14, '서', { fill: 'var(--muted-strong)', bold: true, anchor: 'start' })}
      {T(476, 14, '동', { fill: 'var(--muted-strong)', bold: true, anchor: 'end' })}

      {/* 1열: 면·메 (서) · 잔·시접 · 갱·떡 (동) — 반서갱동 */}
      {T(70, 48, '면(국수)')}
      {T(150, 48, '메(밥)', { bold: true })}
      {T(250, 48, '잔 · 시접')}
      {T(350, 48, '갱(국)', { bold: true })}
      {T(430, 48, '떡')}

      {/* 2열: 적·전 — 어동육서 (고기 왼쪽=서, 생선 오른쪽=동) */}
      {T(48, 96, '육 (서)', { fill: 'var(--warning)', size: 10, bold: true })}
      {T(135, 96, '산적·갈비찜', { size: 10 })}
      {T(250, 96, '전 (동그랑땡·호박전)', { size: 10 })}
      {T(365, 96, '조기·동태전', { size: 10 })}
      {T(452, 96, '어 (동)', { fill: 'var(--cat-health)', size: 10, bold: true })}

      {/* 3열: 탕 — 육탕(서)·소탕·어탕(동) */}
      {T(140, 144, '육탕')}
      {T(250, 144, '소탕')}
      {T(360, 144, '어탕')}

      {/* 4열: 포·나물·식혜 — 좌포우혜 */}
      {T(80, 192, '포 (북어)')}
      {T(250, 192, '나물 (시금치·도라지·고사리)', { size: 10 })}
      {T(420, 192, '식혜')}

      {/* 5열: 과일·한과 — 조율이시 (왼쪽부터 대추·밤·배·감) */}
      {T(55, 240, '대추', { fill: 'var(--success)', size: 10 })}
      {T(105, 240, '밤', { fill: 'var(--success)', size: 10 })}
      {T(155, 240, '배', { fill: 'var(--success)', size: 10 })}
      {T(205, 240, '감', { fill: 'var(--success)', size: 10 })}
      {T(280, 240, '사과', { fill: 'var(--success)', size: 10 })}
      {T(390, 240, '한과·약과', { size: 10 })}

      {/* 제주 위치 */}
      {T(250, 280, '↓ 제주 (남) — 제주가 바라볼 때 오른쪽이 동쪽', { fill: 'var(--muted-strong)', size: 10 })}
    </svg>
  )
}
