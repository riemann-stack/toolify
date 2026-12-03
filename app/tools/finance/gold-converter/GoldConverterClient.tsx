'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Disclaimer from '@/components/Disclaimer'
import UiIcon from '@/components/UiIcon'
import styles from './gold-converter.module.css'
import {
  type WeightUnit, type PriceInputs, type AssetItem, type GoldProduct,
  UNITS, KARATS, SCENARIOS, PRODUCT_DEFAULTS,
  toGram, fromGram, pureGoldGram, convertKarat,
  calculatePrice, koreaPremium, buildPriceTable,
  nextAssetId, sanitizeAssets, isWeightUnit, isKaratKey, isGoldProduct,
  fmtKRW, fmtKRWFull,
} from './goldUtils'

type TabKey = 'convert' | 'price' | 'guide'
const STORAGE_KEY = 'youtil:gold:v1'

interface StoredState {
  weight: number
  unit: WeightUnit
  karat: string
  price: PriceInputs
  assets: AssetItem[]
}

/* 기본 시세 — 2026년 9월 초 근사값(순금 1돈 살 때 약 77만원·VAT 포함 → 1g 약 18.7만원, 원/달러 약 1,340원, 국제 약 $4,300/oz).
   실시간이 아니므로 화면에 기준 시점을 함께 표시하고 오늘 시세 입력을 안내한다. */
const DEFAULT_PRICE_ASOF = '2026년 9월 초'
const DEFAULT_PRICE: PriceInputs = {
  productType: 'bar',
  pricePerGram24k: 187_000,
  vatIncluded: false,
  spreadPercent: 7,
  feePercent: 1,
  craftFee: 0,
  usdKrw: 1_340,
  internationalOzUsd: 4_300,
}

/** 저장된 시세 입력 복원 — 숫자 필드는 유한·0 이상만, enum·boolean은 타입 검증 */
function sanitizePrice(raw: unknown): PriceInputs {
  const out: PriceInputs = { ...DEFAULT_PRICE }
  if (!raw || typeof raw !== 'object') return out
  const o = raw as Record<string, unknown>
  const nums = ['pricePerGram24k', 'spreadPercent', 'feePercent', 'craftFee', 'usdKrw', 'internationalOzUsd'] as const
  for (const k of nums) {
    const v = o[k]
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v
  }
  out.spreadPercent = Math.min(MAX_SPREAD, out.spreadPercent)
  out.feePercent = Math.min(MAX_FEE, out.feePercent)
  if (isGoldProduct(o.productType)) out.productType = o.productType
  if (typeof o.vatIncluded === 'boolean') out.vatIncluded = o.vatIncluded
  return out
}

const MAX_WEIGHT = 100_000

const PRODUCT_ORDER: GoldProduct[] = ['bar', 'krx', 'bankbook']

const TABS = [
  { k: 'convert', l: '단위·순도' },
  { k: 'price',   l: '가격 계산' },
  { k: 'guide',   l: '가이드' },
] as const

const SPREAD_PRESETS = [3, 5, 7, 10]
/* type=number의 min/max는 '-' 타이핑을 막지 못하므로 입력칸 범위로 클램프 (음수 수수료 → '+-4만원' 표시 방지) */
const MAX_SPREAD = 20
const MAX_FEE = 10
const pctIn = (v: string, max: number): number => Math.min(max, Math.max(0, parseFloat(v) || 0))

export default function GoldConverterClient() {
  const [tab, setTab] = useState<TabKey>('convert')
  const [weight, setWeight] = useState(1)
  const [unit, setUnit] = useState<WeightUnit>('don')
  const [karat, setKarat] = useState('24k')
  const [price, setPrice] = useState<PriceInputs>(DEFAULT_PRICE)
  const [assets, setAssets] = useState<AssetItem[]>([])
  const [mounted, setMounted] = useState(false)

  /* localStorage 복원 */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        const s = (parsed && typeof parsed === 'object' ? parsed : {}) as Record<keyof StoredState, unknown>
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (typeof s.weight === 'number' && Number.isFinite(s.weight) && s.weight >= 0) setWeight(Math.min(MAX_WEIGHT, s.weight))
        if (isWeightUnit(s.unit)) setUnit(s.unit)
        if (isKaratKey(s.karat)) setKarat(s.karat)
        if (s.price) setPrice(sanitizePrice(s.price))
        setAssets(sanitizeAssets(s.assets))
      }
    } catch { /* ignore */ }
    setMounted(true)
  }, [])
  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ weight, unit, karat, price, assets }))
    } catch { /* ignore */ }
  }, [weight, unit, karat, price, assets, mounted])

  /* 입력 → g 환산 */
  const grams = useMemo(() => toGram(weight, unit), [weight, unit])

  return (
    <div className={styles.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/vat',      label: '부가세 계산기' },
          { href: '/tools/finance/compound', label: '복리 계산기' },
          { href: '/tools/unit/converter',   label: '단위 변환기' },
        ]}
        sources={[
          { label: '한국거래소 KRX 금시장', href: 'https://www.krx.co.kr' },
          { label: '한국금거래소', href: 'https://www.koreagoldx.co.kr' },
        ]}
      >
        금 시세는 사용자 직접 입력이며 외부 API 의존 X (실시세는 <a href="https://www.koreagoldx.co.kr" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>한국금거래소</a>·<a href="https://www.komsco.com" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>한국조폐공사</a>·은행 확인). 부가세·수수료·세공비·스프레드는 매장별 차이가 크니 실거래는 매장 확인. <strong>본 도구는 단위·가격 계산용 — 투자 권유 X.</strong>
      </Disclaimer>

      <div className={styles.tabs} role="tablist" aria-label="금 계산기 탭">
        {TABS.map((t) => (
          <button key={t.k}
            type="button"
            role="tab"
            aria-selected={tab === t.k}
            className={`${styles.tab} ${tab === t.k ? styles.tabActive : ''}`}
            onClick={() => setTab(t.k)}>
            {t.l}
          </button>
        ))}
      </div>

      {tab === 'convert' && (
        <ConvertTab
          weight={weight} unit={unit} karat={karat}
          setWeight={setWeight} setUnit={setUnit} setKarat={setKarat}
          grams={grams}
        />
      )}
      {tab === 'price' && (
        <PriceTab
          weight={weight} unit={unit} karat={karat} grams={grams}
          price={price} setPrice={setPrice}
          assets={assets} setAssets={setAssets}
        />
      )}
      {tab === 'guide' && <GuideTab />}

    </div>
  )
}

/* ═════════════════════ TAB 1: 단위 변환·순도 ═════════════════════ */
function ConvertTab({ weight, unit, karat, setWeight, setUnit, setKarat, grams }: {
  weight: number; unit: WeightUnit; karat: string
  setWeight: (n: number) => void; setUnit: (u: WeightUnit) => void; setKarat: (k: string) => void
  grams: number
}) {
  const koreanUnits = UNITS.filter((u) => u.region === '한국')
  const intlUnits = UNITS.filter((u) => u.region === '국제')

  const applyScenario = (id: string) => {
    const sc = SCENARIOS.find((x) => x.id === id)
    if (!sc) return
    setWeight(sc.weightG)
    setUnit('g')
    setKarat(sc.karat)
  }

  return (
    <div className={styles.panel}>
      {/* 빠른 선택 — PC: 카드 그리드 / 휴대폰: 무게 칸 머리 오른쪽의 드롭다운(따로 한 칸을 차지하지 않게) */}
      <section className={styles.scenarioSec}>
        <label className={styles.label}>빠른 선택</label>
        <div className={styles.scenarioGrid}>
          {SCENARIOS.map((s) => (
            <button key={s.id} className={styles.scenarioCard}
              onClick={() => applyScenario(s.id)}>
              <div>
                <p className={styles.scenarioLabel}>{s.label}</p>
                <p className={styles.scenarioDesc}>{s.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 무게 + 단위 */}
      <section>
        <div className={styles.weightHead}>
          <label className={styles.label} htmlFor="gold-weight">무게 입력</label>
          <select
            className={styles.scenarioSelect}
            defaultValue=""
            onChange={(e) => { if (e.target.value) applyScenario(e.target.value); e.target.value = '' }}
            aria-label="빠른 선택 (돌반지·골드바 등)"
          >
            <option value="">빠른 선택</option>
            {SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>{s.label} · {s.desc}</option>
            ))}
          </select>
        </div>
        <div className={styles.weightInputRow}>
          <DecimalField
            id="gold-weight"
            className={styles.weightInput}
            value={weight}
            onChange={setWeight}
            max={MAX_WEIGHT}
          />
          <select
            aria-label="무게 단위"
            className={styles.unitSelect}
            value={unit}
            onChange={(e) => setUnit(e.target.value as WeightUnit)}
          >
            <optgroup label="한국 단위">
              {koreanUnits.map((u) => (
                <option key={u.key} value={u.key}>{u.label} ({u.short})</option>
              ))}
            </optgroup>
            <optgroup label="국제 단위">
              {intlUnits.map((u) => (
                <option key={u.key} value={u.key}>{u.label} ({u.short})</option>
              ))}
            </optgroup>
          </select>
        </div>
      </section>

      {/* 순도 — 모바일도 1줄 6칸 */}
      <section>
        <label className={styles.label}>순도 (Karat)</label>
        <div className={styles.karatRow} role="group" aria-label="순도(Karat) 선택">
          {KARATS.map((k) => (
            <button key={k.key}
              type="button"
              aria-pressed={karat === k.key}
              className={`${styles.karatPill} ${karat === k.key ? styles.karatPillActive : ''}`}
              onClick={() => setKarat(k.key)}
              style={{ ['--karat-color' as string]: k.color }}>
              {k.label}
            </button>
          ))}
        </div>
        <p className={styles.note}>
          {KARATS.find((k) => k.key === karat)?.desc}
        </p>
      </section>

      {/* 단위 변환 결과 — 국제·한국 섹션 분리 */}
      <section>
        <label className={styles.label}>단위 변환 결과 <span className={styles.labelSub}>({grams.toLocaleString(undefined, { maximumFractionDigits: 4 })}g 기준)</span></label>

        <p className={styles.regionTitle}>한국 단위</p>
        <div className={styles.unitGrid} role="status" aria-label="한국 단위 변환 결과">
          {koreanUnits.map((u) => {
            const value = fromGram(grams, u.key)
            const isInput = u.key === unit
            return (
              <div key={u.key} className={`${styles.unitCard} ${isInput ? styles.unitCardActive : ''}`}>
                <p className={styles.unitCardLabel}>{u.label}</p>
                <p className={styles.unitCardValue}>
                  {value.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                  <span className={styles.unitCardShort}>{u.short}</span>
                </p>
              </div>
            )
          })}
        </div>

        <p className={styles.regionTitle} style={{ marginTop: 16 }}>국제 단위</p>
        <div className={styles.unitGrid}>
          {intlUnits.map((u) => {
            const value = fromGram(grams, u.key)
            const isInput = u.key === unit
            return (
              <div key={u.key} className={`${styles.unitCard} ${isInput ? styles.unitCardActive : ''}`}>
                <p className={styles.unitCardLabel}>{u.label}</p>
                <p className={styles.unitCardValue}>
                  {value.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                  <span className={styles.unitCardShort}>{u.short}</span>
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* 순도 환산 */}
      <section>
        <label className={styles.label}>순도 환산 <span className={styles.labelSub}>(같은 순금량 = 다른 K로 환산)</span></label>
        <div className={styles.purityMatrix}>
          {KARATS.map((k) => {
            const eqGram = convertKarat(grams, karat, k.key)
            const isCurrent = k.key === karat
            return (
              <div key={k.key} className={`${styles.purityCard} ${isCurrent ? styles.purityCardCurrent : ''}`}
                style={{ ['--karat-color' as string]: k.color }}>
                <p className={styles.purityCardK}>{k.label}</p>
                <p className={styles.purityCardWeight}>
                  {eqGram.toLocaleString(undefined, { maximumFractionDigits: 3 })}
                  <span>g</span>
                </p>
                <p className={styles.purityCardRatio}>{(k.ratio * 100).toFixed(1)}%</p>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

/* ═════════════════════ TAB 2: 가격 계산 ═════════════════════ */
function PriceTab({ weight, unit, karat, grams, price, setPrice, assets, setAssets }: {
  weight: number; unit: WeightUnit; karat: string; grams: number
  price: PriceInputs; setPrice: (p: PriceInputs) => void
  assets: AssetItem[]; setAssets: (a: AssetItem[] | ((prev: AssetItem[]) => AssetItem[])) => void
}) {
  const updatePrice = <K extends keyof PriceInputs>(k: K, v: PriceInputs[K]) =>
    setPrice({ ...price, [k]: v })

  // 상품 전환 시 스프레드·수수료·VAT 기본값 적용
  const setProduct = (pt: GoldProduct) => {
    const d = PRODUCT_DEFAULTS[pt]
    setPrice({ ...price, productType: pt, spreadPercent: d.spread, feePercent: d.fee, vatIncluded: false })
  }
  const isBar = price.productType === 'bar'
  // 거래 비용이 이 상품의 기본값(세공비 0원)과 다르면 접는 칸을 펼친 채로 연다 — 탭을 열 때 한 번 판단하고, 그 뒤는 사용자가 연 대로
  const d0 = PRODUCT_DEFAULTS[price.productType]
  const [costOpen, setCostOpen] = useState(() =>
    price.spreadPercent !== d0.spread || price.feePercent !== d0.fee || price.craftFee !== 0)

  const result = useMemo(() => calculatePrice(grams, karat, price), [grams, karat, price])
  const premium = useMemo(() => koreaPremium(price), [price])
  const priceTable = useMemo(() => buildPriceTable(price, karat), [price, karat])

  // 자산 합산
  const assetTotals = useMemo(() => {
    const totalPureG = assets.reduce((sum, a) => sum + pureGoldGram(a.weightG, a.karat), 0)
    const cleanPrice = (price.productType === 'bar' && price.vatIncluded) ? price.pricePerGram24k / 1.10 : price.pricePerGram24k
    // 시세는 24K 1g 기준 → 24K-환산 g으로 가치 산정
    const k24 = KARATS.find((x) => x.key === '24k')!.ratio
    const baseValue = (totalPureG / k24) * cleanPrice
    const sellBase = baseValue * (1 - price.spreadPercent / 100)
    const sellFee = sellBase * (price.feePercent / 100)
    const sellRevenue = sellBase - sellFee
    return { totalPureG, baseValue, sellRevenue }
  }, [assets, price])

  const addAsset = () => {
    setAssets((prev) => [...prev, {
      id: nextAssetId(),
      nickname: `금 ${prev.length + 1}`,
      weightG: 3.75,
      karat: '24k',
    }])
  }
  const removeAsset = (id: string) => setAssets((prev) => prev.filter((a) => a.id !== id))
  const updateAsset = (id: string, patch: Partial<AssetItem>) =>
    setAssets((prev) => prev.map((a) => a.id === id ? { ...a, ...patch } : a))

  return (
    <div className={styles.panel}>
      {/* 상품 유형 — 부가세·스프레드 전제가 다름 */}
      <section className={styles.optionCard}>
        <p className={styles.gapTitle}>상품 유형</p>
        <div className={styles.productRow} role="group" aria-label="금 상품 유형 선택">
          {PRODUCT_ORDER.map((pt) => (
            <button key={pt}
              type="button"
              aria-pressed={price.productType === pt}
              className={`${styles.productBtn} ${price.productType === pt ? styles.productBtnActive : ''}`}
              onClick={() => setProduct(pt)}>
              {PRODUCT_DEFAULTS[pt].label}
            </button>
          ))}
        </div>
        <p className={styles.note}>{PRODUCT_DEFAULTS[price.productType].note}</p>
      </section>

      {/* 시세 입력 */}
      <section className={styles.optionCard}>
        <p className={styles.gapTitle}>24K 1g 시세 (KRW)</p>
        <div className={`${styles.numberRow} ${styles.rowInline}`}>
          <label htmlFor="gold-price-g">1g 시세</label>
          <CompactInput id="gold-price-g" value={price.pricePerGram24k} onChange={(n) => updatePrice('pricePerGram24k', n)} />
        </div>
        <p className={styles.inputHint}>
          기본값은 {DEFAULT_PRICE_ASOF} 시세 근사값 — 오늘 시세는 <a href="https://www.koreagoldx.co.kr" target="_blank" rel="noreferrer">한국금거래소</a>·<a href="https://www.komsco.com" target="_blank" rel="noreferrer">한국조폐공사</a>·은행에서 확인해 넣으세요.
        </p>
        <div className={`${styles.numberRow} ${styles.rowInline}`}>
          <label>1돈 시세 (자동)</label>
          <span className={styles.autoValue}>{fmtKRW(price.pricePerGram24k * 3.75)}</span>
        </div>
        {isBar ? (
          <label className={styles.checkLabel}>
            <input type="checkbox" checked={price.vatIncluded}
              onChange={(e) => updatePrice('vatIncluded', e.target.checked)} />
            <span>입력 시세에 부가세 10% 포함</span>
          </label>
        ) : (
          <p className={styles.note}>※ {PRODUCT_DEFAULTS[price.productType].label}은 부가세 면제 상품 — 매수가에 VAT 미포함.</p>
        )}
      </section>

      {/* 거래 비용 — 상품 유형을 고르면 기본값이 들어가므로 접어 두고, 요약 줄에 지금 값을 보인다(기본값과 다르면 펼친 채로) */}
      <details className={`ui-opts ${styles.costOpts}`} open={costOpen} onToggle={(e) => setCostOpen(e.currentTarget.open)}>
        <summary>
          <span className="ui-optsL">거래 비용</span>
          <span className="ui-optsV">스프레드 <b>{price.spreadPercent}%</b> · 수수료 <b>{price.feePercent}%</b> · 세공비 <b>{fmtKRW(price.craftFee)}</b></span>
          <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
        </summary>
        <div className="ui-optsBody">
          <div className={styles.costBody}>
            <div className={styles.numberRow}>
              <label htmlFor="gold-spread">매수-매도 스프레드</label>
              <div className={`${styles.presetRow} ${styles.spreadRow}`} role="group" aria-label="매수-매도 스프레드 프리셋">
                {SPREAD_PRESETS.map((s) => (
                  <button key={s}
                    type="button"
                    aria-pressed={price.spreadPercent === s}
                    className={`${styles.preset} ${price.spreadPercent === s ? styles.presetActive : ''}`}
                    onClick={() => updatePrice('spreadPercent', s)}>
                    {s}%
                  </button>
                ))}
                <input id="gold-spread"
                  type="number" inputMode="decimal" step={0.1} min={0} max={MAX_SPREAD}
                  aria-label="매수-매도 스프레드 직접 입력 (%)"
                  className={styles.smallNumber}
                  value={price.spreadPercent}
                  onChange={(e) => updatePrice('spreadPercent', pctIn(e.target.value, MAX_SPREAD))}
                />
                <span>%</span>
              </div>
            </div>
            <div className={`${styles.numberRow} ${styles.rowInline}`}>
              <label htmlFor="gold-converter-f1">거래 수수료</label>
              <div className={styles.presetRow}>
                <input id="gold-converter-f1"
                  type="number" inputMode="decimal" step={0.1} min={0} max={MAX_FEE}
                  className={styles.smallNumber}
                  value={price.feePercent}
                  onChange={(e) => updatePrice('feePercent', pctIn(e.target.value, MAX_FEE))}
                />
                <span>%</span>
              </div>
            </div>
            <div className={`${styles.numberRow} ${styles.rowInline}`}>
              <label htmlFor="gold-craft">세공비 (보석류)</label>
              <CompactInput id="gold-craft" value={price.craftFee} onChange={(n) => updatePrice('craftFee', n)} placeholder="0" />
            </div>
          </div>
        </div>
      </details>

      {/* 매수/매도 결과 */}
      <section>
        <label className={styles.label}>현재 입력 ({weight} {UNITS.find((u) => u.key === unit)?.short} {karat.toUpperCase()}) 매수·매도 가격</label>
        <div className={styles.priceCardGrid} role="status" aria-label="매수·매도 가격">
          <div className={`${styles.priceCard} ${styles.priceCardBuy}`}>
            <p className={styles.priceLabel}>매수 실비용</p>
            <p className={styles.priceBig}>{fmtKRW(result.buyCost)}</p>
            <p className={styles.priceFull}>{fmtKRWFull(result.buyCost)}</p>
            <div className={styles.priceBreak}>
              <div><span>시세</span><span>{fmtKRW(result.baseValue)}</span></div>
              {isBar
                ? <div><span>부가세 10%</span><span>+{fmtKRW(result.vatAmount)}</span></div>
                : <div><span>부가세</span><span>면제</span></div>}
              <div><span>수수료</span><span>+{fmtKRW(result.baseValue * (price.feePercent / 100))}</span></div>
              {price.craftFee > 0 && <div><span>세공비</span><span>+{fmtKRW(price.craftFee)}</span></div>}
            </div>
          </div>

          <div className={`${styles.priceCard} ${styles.priceCardSell}`}>
            <p className={styles.priceLabel}>매도 실수령</p>
            <p className={styles.priceBig}>{fmtKRW(result.sellRevenue)}</p>
            <p className={styles.priceFull}>{fmtKRWFull(result.sellRevenue)}</p>
            <div className={styles.priceBreak}>
              <div><span>시세</span><span>{fmtKRW(result.baseValue)}</span></div>
              <div><span>스프레드 {price.spreadPercent}%</span><span>-{fmtKRW(result.baseValue * (price.spreadPercent / 100))}</span></div>
              <div><span>수수료</span><span>-{fmtKRW(result.baseValue * (1 - price.spreadPercent / 100) * (price.feePercent / 100))}</span></div>
              {isBar
                ? <div className={styles.warnRow}><span>※ 부가세 환급 X</span><span>—</span></div>
                : price.productType === 'bankbook'
                  ? <div className={styles.warnRow}><span>※ 차익 배당소득세 15.4% 별도</span><span>—</span></div>
                  : <div className={styles.warnRow}><span>※ 매매차익 비과세</span><span>✓</span></div>}
            </div>
          </div>
        </div>

        <div className={styles.spreadInfo}>
          <p><strong>매수→매도 손실:</strong> {fmtKRW(result.spreadLoss)} ({(result.spreadLoss / Math.max(1, result.buyCost) * 100).toFixed(1)}%)</p>
          <p className={styles.note}>
            {isBar
              ? `골드바를 사서 바로 팔면 부가세 10% + 스프레드 + 수수료로 약 ${Math.round(((result.spreadLoss) / Math.max(1, result.buyCost)) * 100)}% 손실. 단기 거래는 KRX 금현물 권장.`
              : price.productType === 'krx'
                ? `KRX 금현물은 부가세 면제·스프레드 0.3~0.5%로 즉시 매도 손실이 작습니다. 매매차익도 비과세.`
                : `금통장은 부가세 면제이나 스프레드 1~2% + 매매차익 배당소득세 15.4%. 실물 인출 시 부가세 10% 추가.`}
          </p>
        </div>
      </section>

      {/* 무게별 가격표 */}
      <section>
        <label className={styles.label}>무게별 가격표 <span className={styles.labelSub}>({KARATS.find((k) => k.key === karat)?.label} 기준)</span></label>
        <div className={styles.priceTable}>
          <div className={styles.priceTableHead}>
            <span>무게</span>
            <span>매수 실비용</span>
            <span>매도 실수령</span>
            <span>차이</span>
          </div>
          {priceTable.map((row) => (
            <div key={row.label} className={styles.priceTableRow}>
              <span>{row.label}</span>
              <span className={styles.tableBuy}>{fmtKRW(row.buyCost)}</span>
              <span className={styles.tableSell}>{fmtKRW(row.sellRevenue)}</span>
              <span className={styles.tableDiff}>-{fmtKRW(row.buyCost - row.sellRevenue)}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 코리아 프리미엄 */}
      <section className={styles.optionCard}>
        <p className={styles.gapTitle}>코리아 프리미엄 (한국 vs 국제 시세)</p>
        <div className={styles.numberRow}>
          <label htmlFor="gold-usdkrw">USD/KRW 환율</label>
          <CompactInput id="gold-usdkrw" value={price.usdKrw} onChange={(n) => updatePrice('usdKrw', n)} decimal max={100_000} />
        </div>
        <div className={styles.numberRow}>
          <label htmlFor="gold-intl-oz">국제 1 oz 시세 (USD)</label>
          <CompactInput id="gold-intl-oz" value={price.internationalOzUsd} onChange={(n) => updatePrice('internationalOzUsd', n)} suffix="USD" decimal max={1_000_000} />
        </div>
        <div className={styles.premiumResult}>
          <div>
            <p className={styles.premiumLabel}>한국 1 oz</p>
            <p className={styles.premiumValue}>{fmtKRW(premium.koreaPerOz)}</p>
          </div>
          <div className={styles.premiumArrow}>vs</div>
          <div>
            <p className={styles.premiumLabel}>국제 1 oz</p>
            <p className={styles.premiumValue}>{fmtKRW(premium.intlPerOzKrw)}</p>
          </div>
          <div className={styles.premiumBig}>
            <p className={styles.premiumLabel}>프리미엄</p>
            <p className={`${styles.premiumValueBig} ${premium.premiumPercent >= 0 ? styles.premiumPos : styles.premiumNeg}`}>
              {premium.premiumPercent >= 0 ? '+' : ''}{premium.premiumPercent.toFixed(2)}%
            </p>
          </div>
        </div>
        <p className={styles.note}>
          {premium.premiumPercent > 5 && '코리아 프리미엄 5% 초과 — 국내 매수 시 비싸게 사는 셈. 환율·국제 시세 모니터링 필요.'}
          {premium.premiumPercent <= 5 && premium.premiumPercent >= -5 && '국제 시세와 큰 차이 없음 (정상 범위).'}
          {premium.premiumPercent < -5 && '국내가 국제 대비 저렴 — 매수 유리 시점 가능성.'}
        </p>
      </section>

      {/* 자산 합산 */}
      <section className={styles.optionCard}>
        <p className={styles.gapTitle}>자산 가치 합산기</p>
        <p className={styles.note}>보유한 금을 모두 추가해 합계 시세 가치와 매도 시 실수령액을 확인하세요.</p>
        {assets.length === 0 && (
          <p className={styles.emptyMsg}>아직 추가된 자산이 없습니다. 아래 버튼으로 시작하세요.</p>
        )}
        {assets.map((a) => (
          <div key={a.id} className={styles.assetRow}>
            <input
              type="text"
              aria-label="자산 별명"
              className={styles.assetNickname}
              value={a.nickname}
              onChange={(e) => updateAsset(a.id, { nickname: e.target.value })}
              placeholder="별명 (예: 결혼반지)"
            />
            <DecimalField
              ariaLabel={`${a.nickname || '자산'} 무게 (g)`}
              className={styles.assetWeight}
              value={a.weightG}
              onChange={(n) => updateAsset(a.id, { weightG: n })}
              max={MAX_WEIGHT}
            />
            <span className={styles.assetUnit}>g</span>
            <select
              aria-label={`${a.nickname || '자산'} 순도`}
              className={styles.assetKarat}
              value={a.karat}
              onChange={(e) => updateAsset(a.id, { karat: e.target.value })}
            >
              {KARATS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
            </select>
            <button type="button" aria-label={`${a.nickname || '자산'} 삭제`} className={styles.assetRemove} onClick={() => removeAsset(a.id)}>✕</button>
          </div>
        ))}
        <button type="button" className={styles.addBtn} onClick={addAsset}>+ 자산 추가</button>
        {assets.length > 0 && (
          <div className={styles.assetTotal}>
            <div>
              <span>총 순금 환산</span>
              <strong>{assetTotals.totalPureG.toLocaleString(undefined, { maximumFractionDigits: 3 })}g</strong>
              <span className={styles.assetTotalSub}>({fromGram(assetTotals.totalPureG, 'don').toFixed(2)}돈)</span>
            </div>
            <div>
              <span>시세 가치</span>
              <strong>{fmtKRW(assetTotals.baseValue)}</strong>
            </div>
            <div className={styles.assetTotalAccent}>
              <span>매도 시 실수령</span>
              <strong>{fmtKRW(assetTotals.sellRevenue)}</strong>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

/* ═════════════════════ TAB 3: 가이드 ═════════════════════ */
function GuideTab() {
  return (
    <div className={styles.panel}>
      {/* 비교표 */}
      <section>
        <label className={styles.label}>KRX 금현물 vs 골드바 vs 금통장</label>
        <div className={styles.comparisonGrid}>
          {[
            {
              title: 'KRX 금현물',
              color: 'var(--emerald-600)',
              recommend: '단기·중기 투자',
              vat: '면제 ✓',
              capitalGain: '비과세 ✓',
              spread: '0.3~0.5% (낮음)',
              storage: '디지털',
              redemption: '즉시 (장중)',
              note: '한국거래소 금시장. 증권사 계좌 필요. 1g 단위 매매. 99.99% 실물 전환 가능.',
            },
            {
              title: '골드바',
              color: 'var(--yellow-700)',
              recommend: '선물·증여·실물 보유',
              vat: '10% 부담 ✗',
              capitalGain: '비과세 ✓',
              spread: '7~10% (높음)',
              storage: '실물',
              redemption: '매장 방문',
              note: '한국조폐공사·한국금거래소·은행. 부가세 환급 X. 단기 매매 시 큰 손실.',
            },
            {
              title: '금통장 (KB·신한 등)',
              color: 'var(--cyan-600)',
              recommend: '소액 적립·환금성',
              vat: '면제 ✓',
              capitalGain: '배당소득세 15.4% ✗',
              spread: '1~2% (중간)',
              storage: '디지털',
              redemption: '영업일 매도',
              note: '0.01g 단위 적립. 매매차익 배당소득세 15.4%. 실물 인출 시 부가세 10% 추가.',
            },
          ].map((item) => (
            <div key={item.title} className={styles.compareCard} style={{ ['--c-color' as string]: item.color }}>
              <div className={styles.compareHead}>
                <span className={styles.compareTitle}>{item.title}</span>
              </div>
              <div className={styles.compareRows}>
                <div><span>추천</span><strong>{item.recommend}</strong></div>
                <div><span>부가세</span><strong>{item.vat}</strong></div>
                <div><span>차익 과세</span><strong>{item.capitalGain}</strong></div>
                <div><span>스프레드</span><strong>{item.spread}</strong></div>
                <div><span>보관</span><strong>{item.storage}</strong></div>
                <div><span>환매</span><strong>{item.redemption}</strong></div>
              </div>
              <p className={styles.compareNote}>{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 한국 인기 골드바 */}
      <section className={styles.optionCard}>
        <p className={styles.gapTitle}>한국 인기 골드바 종류</p>
        <ul className={styles.guideList}>
          <li><strong>한국조폐공사 (KOMSCO)</strong> — 정부 기관 발행. 신뢰도 최고. 1g/3.75g/10g/한냥/100g/1kg</li>
          <li><strong>한국금거래소</strong> — 다양한 무게·디자인. 카드 매수 가능.</li>
          <li><strong>은행 골드바</strong> — KB·신한·우리·하나. 매장 픽업.</li>
          <li><strong>대형 귀금속 매장</strong> — 종로·남대문 도매. 가격 협상 가능 but 주의.</li>
          <li><strong>해외 브랜드</strong> — PAMP·Heraeus 등 (해외 직구 시 통관·부가세 별도).</li>
        </ul>
      </section>

      {/* 거래 비용 구조 */}
      <section className={styles.optionCard}>
        <p className={styles.gapTitle}>골드바 거래 비용 구조</p>
        <div className={styles.costFlow}>
          <div className={styles.costStep}>
            <span className={styles.costStepNum}>1</span>
            <div>
              <p className={styles.costStepTitle}>매수</p>
              <p className={styles.costStepDesc}>시세 + 부가세 10% + 매장 수수료 1~3% (+ 세공비 시 1~5만)</p>
            </div>
          </div>
          <div className={styles.costStep}>
            <span className={styles.costStepNum}>2</span>
            <div>
              <p className={styles.costStepTitle}>보유</p>
              <p className={styles.costStepDesc}>보유 자체에는 세금 X (단, 금통장은 매도 차익에 배당소득세 15.4%)</p>
            </div>
          </div>
          <div className={styles.costStep}>
            <span className={styles.costStepNum}>3</span>
            <div>
              <p className={styles.costStepTitle}>매도</p>
              <p className={styles.costStepDesc}>매장 매수가 (시세 - 스프레드 5~10%) - 수수료 · <strong>부가세 환급 없음</strong></p>
            </div>
          </div>
        </div>
        <p className={styles.note}>
          골드바 단기 매매 (몇 개월 내) 시 부가세 + 스프레드로 약 15~20% 손실 가능. 장기 보유 또는 KRX 금현물 권장.
        </p>
      </section>

      {/* 관련 도구 */}
      <section className={styles.optionCard}>
        <p className={styles.gapTitle}>관련 도구</p>
        <ul className={styles.relatedList}>
          <li><Link href="/tools/finance/vat">부가세 계산기</Link> — 부가세 역산·견적서</li>
          <li><Link href="/tools/finance/compound">복리 계산기</Link> — 금 vs 예금·주식 장기 수익 비교</li>
          <li><Link href="/tools/finance/stock">주식 물타기 계산기</Link> — 단가 평균화 시뮬</li>
          <li><Link href="/tools/unit/converter">단위 변환기</Link> — 길이·부피 등 일반 단위</li>
        </ul>
      </section>
    </div>
  )
}

/* ─── 공통 입력 컴포넌트 ─── */
/** 소수 입력칸 — 편집 중 문자열 버퍼로 '1.'·'0.' 같은 중간 입력을 유지 (제어 컴포넌트가 숫자로 되돌려 소수점을 삼키는 버그 방지) */
function DecimalField({ id, value, onChange, className, ariaLabel, max = MAX_WEIGHT }: {
  id?: string; value: number; onChange: (n: number) => void; className?: string; ariaLabel?: string; max?: number
}) {
  const [buf, setBuf] = useState<string | null>(null)
  const display = buf !== null ? buf : String(value)
  return (
    <input
      id={id}
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      className={className}
      value={display}
      onChange={(e) => {
        // 숫자·소수점 하나만 허용
        const cleaned = e.target.value.replace(/[^0-9.]/g, '')
        const dot = cleaned.indexOf('.')
        const raw = dot === -1 ? cleaned : cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '')
        setBuf(raw)
        onChange(Math.min(max, parseFloat(raw) || 0))
      }}
      onBlur={() => setBuf(null)}
    />
  )
}

function CompactInput({ id, value, onChange, placeholder, suffix = '원', decimal = false, max = 100_000_000_000 }: {
  id?: string; value: number; onChange: (n: number) => void; placeholder?: string; suffix?: string; decimal?: boolean; max?: number
}) {
  // 편집 중 임시 문자열 버퍼 — 소수점 입력("3300.") 유지, blur 시 재포맷
  const [buf, setBuf] = useState<string | null>(null)
  const display = buf !== null ? buf : (decimal ? (value ? String(value) : '') : value.toLocaleString())
  return (
    <div className={styles.compactInputWrap}>
      <input
        id={id}
        type="text"
        inputMode={decimal ? 'decimal' : 'numeric'}
        className={styles.compactInput}
        value={display}
        placeholder={placeholder}
        onChange={(e) => {
          if (decimal) {
            const raw = e.target.value.replace(/[^0-9.]/g, '')
            setBuf(raw)
            onChange(Math.min(max, parseFloat(raw) || 0))
          } else {
            const n = parseInt(e.target.value.replace(/[^0-9]/g, '')) || 0
            onChange(Math.min(max, n))
          }
        }}
        onBlur={() => setBuf(null)}
      />
      <span>{suffix}</span>
    </div>
  )
}
