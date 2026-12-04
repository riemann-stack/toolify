'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import UiIcon from '@/components/UiIcon'
import { useState, useMemo, useEffect, useSyncExternalStore } from 'react'
import { todayStr } from '@/lib/date'
import styles from './vat.module.css'
import {
  SIMPLIFIED_VAT_RATES,
  PAYMENT_FEES,
  calcVAT,
  calcQuote,
  compareExclusiveInclusive,
  reverseCalcGrossAmount,
  buildScenarioTable,
  freelancerTaxAt,
  FREELANCER_TAX_CHANGE,
  taxPct,
  compareGeneralVsSimplified,
  formatKRW,
  formatEok,
  parseAmount,
  VAT_RATE,
  VAT_PCT,
  VAT_FRACTION,
  SIMPLIFIED_LIMIT_MAN,
  RENTAL_LIMIT_MAN,
  INVOICE_LIMIT_MAN,
  EXEMPT_LIMIT_MAN,
  DEFAULT_QUOTE_ITEMS,
  type VatMode,
  type RoundUnit,
  type QuoteItem,
} from './vatUtils'
import ResultBand from '@/components/ResultBand'
import { commaDisplay, stripComma } from '@/lib/numInput'

type TabId = 'main' | 'quote' | 'net' | 'invoice' | 'gs'

const NET_PRESETS = [50, 100, 200, 300, 500]   // 만원

/* 부가세율 입력칸의 기본값·빠른 선택 '10' — lib/krVat VAT_RATE */
const VAT_RATE_INPUT = String(+(VAT_RATE * 100).toFixed(4))
/* 일반 vs 간이 탭 매입 부가세 도움말의 예시 매입액(만원) */
const GS_HINT_PURCHASE_MAN = 4_000

/* 절사 단위 — 빠른 계산·세금계산서 탭이 같이 쓴다 */
const TRUNC_OPTIONS: { v: RoundUnit; label: string }[] = [
  { v: 'none', label: '절사 없음' },
  { v: '10',   label: '10원 단위' },
  { v: '100',  label: '100원 단위' },
  { v: '1000', label: '1,000원 단위' },
]

/* 지급일 — 프리랜서 원천세율(2026년 지급분 3.3%, 2027.1.1 지급분부터 2.2%)을 오늘 날짜로 정한다.
   SSG(빌드)와 hydration 첫 렌더는 page.tsx가 넘긴 빌드 날짜(buildDate)를 같이 쓰고(불일치 없음), 그 뒤 기기 날짜로 바뀐다 */
const noopSubscribe = () => () => {}
const usePayDate = (buildDate: string): string => useSyncExternalStore(noopSubscribe, todayStr, () => buildDate)

export default function VatClient({ buildDate }: { buildDate?: string }) {
  const [tab, setTab] = useState<TabId>('main')
  const payDate = usePayDate(buildDate ?? todayStr())
  const fTax = freelancerTaxAt(payDate)
  const fTaxChangesLater = payDate < FREELANCER_TAX_CHANGE.from

  /* ── 탭1 (기존 보존) ── */
  const [mode, setMode] = useState<VatMode>('add')
  const [amount, setAmount] = useState('')
  const [rate, setRate] = useState(VAT_RATE_INPUT)
  const [trunc, setTrunc] = useState<RoundUnit>('none')
  /* 휴대폰 입력 줄이기 — 세율·절사(빠른 계산), 플랫폼 수수료(실입금 역산), 세액 절사(세금계산서)는 접는 칸 */
  const [mainOptsOpen, setMainOptsOpen] = useState(false)
  const [netOptsOpen, setNetOptsOpen] = useState(false)
  const [invoiceOptsOpen, setInvoiceOptsOpen] = useState(false)

  /* ── 탭2 견적서 ── */
  const [quoteItems, setQuoteItems] = useState<QuoteItem[]>(() => DEFAULT_QUOTE_ITEMS.map(it => ({ ...it })))
  const [exclVsInclAmount, setExclVsInclAmount] = useState('1000000')

  /* ── 탭3 실입금 역산 ── */
  const [targetNetMan, setTargetNetMan] = useState('100')   // 만원
  const [bizType, setBizType] = useState<'biz-exc' | 'biz-inc' | 'freelancer'>('biz-exc')
  const [platformId, setPlatformId] = useState('direct')
  const [customPlatformFee, setCustomPlatformFee] = useState('5')

  /* ── 탭4 세금계산서 — SSR/Client 일치 위해 빈 값으로 시작 ── */
  const [invoiceDate,    setInvoiceDate]    = useState('')
  useEffect(() => {
    // 기기 로컬 기준 오늘 날짜 (lib/date todayStr — toISOString은 KST 00~09시에 어제가 됨)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInvoiceDate(todayStr())
  }, [])
  const [invoiceClient,  setInvoiceClient]  = useState('')
  const [invoiceProvider, setInvoiceProvider] = useState('')
  const [invoiceTrunc, setInvoiceTrunc] = useState<RoundUnit>('none')

  /* ── 탭5 일반 vs 간이 ── */
  const [annualRevenueMan, setAnnualRevenueMan] = useState('8000')   // 만원
  const [industryId, setIndustryId] = useState('retail')
  const [purchaseAmountMan, setPurchaseAmountMan] = useState('4000') // 만원
  const [vatPurchaseMan, setVatPurchaseMan] = useState('400')        // 만원

  /* ── 탭1 결과 ── */
  /* 세율 0~100% 클램프 — '-' 입력이 음수 부가세로 흘러들지 않게. 빈칸·형식 오류는 NaN(결과 숨김) */
  const rateRaw = parseFloat(rate)
  const rateN = Number.isNaN(rateRaw) ? Number.NaN : Math.min(100, Math.max(0, rateRaw))
  const mainResult = useMemo(() => {
    const a = parseAmount(amount)
    const r = rateN / 100
    if (!a || a <= 0 || isNaN(r)) return null
    return calcVAT({ amount: a, mode, rate: r, rounding: trunc })
  }, [amount, mode, rateN, trunc])

  /* ── 탭2 결과 ── */
  const quoteResult = useMemo(() => calcQuote(quoteItems, VAT_RATE), [quoteItems])
  const exclVsIncl = useMemo(() => {
    const a = parseAmount(exclVsInclAmount)
    if (a <= 0) return null
    return compareExclusiveInclusive(a, VAT_RATE)
  }, [exclVsInclAmount])

  /* ── 탭3 결과 ── */
  const platformFee = PAYMENT_FEES.find(f => f.id === platformId) ?? PAYMENT_FEES[0]
  const platformRate = platformId === 'custom' ? parseAmount(customPlatformFee) : platformFee.rate * 100

  const netResult = useMemo(() => {
    const targetNet = parseAmount(targetNetMan) * 10_000
    if (targetNet <= 0) return null
    return reverseCalcGrossAmount({
      targetNet,
      isVatExclusive: bizType === 'biz-exc',
      isFreelancer: bizType === 'freelancer',
      platformFeeRate: platformRate,
      payDate,
    })
  }, [targetNetMan, bizType, platformRate, payDate])

  const scenarioTable = useMemo(() => {
    const targetNet = parseAmount(targetNetMan) * 10_000
    if (targetNet <= 0) return []
    return buildScenarioTable(targetNet, payDate)
  }, [targetNetMan, payDate])

  /* ── 탭4 (탭2 견적 사용) ── */
  const invoiceQuote = useMemo(() => {
    // 탭4는 탭2의 quoteItems 재사용 + 절사 옵션 적용
    const r = calcQuote(quoteItems, VAT_RATE)
    if (invoiceTrunc === 'none') return r
    // 절사: 품목별 부가세를 모두 같은 단위로 절사 → 합계 = 품목별 합 (표·요약 일치)
    const unit = parseInt(invoiceTrunc, 10)
    const items = r.items.map(it => {
      const lineVat = it.isTaxable ? Math.floor(it.lineVat / unit) * unit : 0
      return { ...it, lineVat, lineTotal: it.lineSupply + lineVat }
    })
    const totalVat = items.reduce((s, it) => s + it.lineVat, 0)
    return { ...r, items, totalVat, grandTotal: r.totalSupply + totalVat }
  }, [quoteItems, invoiceTrunc])

  /* ── 탭5 ── */
  const gsResult = useMemo(() => {
    const rev = parseAmount(annualRevenueMan) * 10_000
    const purchase = parseAmount(purchaseAmountMan) * 10_000
    const vatP = parseAmount(vatPurchaseMan) * 10_000
    if (rev <= 0) return null
    return compareGeneralVsSimplified({
      annualRevenue: rev,
      industryId,
      purchaseAmount: purchase,
      vatPurchase: vatP,
    })
  }, [annualRevenueMan, industryId, purchaseAmountMan, vatPurchaseMan])

  /* ── 견적 행 조작 ── */
  const updateQuoteItem = (idx: number, patch: Partial<QuoteItem>) => {
    const next = [...quoteItems]
    next[idx] = { ...next[idx], ...patch }
    setQuoteItems(next)
  }
  const addQuoteItem = () => {
    setQuoteItems([...quoteItems, { name: '', quantity: 1, unitPrice: 0, isTaxable: true, discount: 0 }])
  }
  const removeQuoteItem = (idx: number) => {
    setQuoteItems(quoteItems.filter((_, i) => i !== idx))
  }

  /* ── 복사 ── */
  const [copied, setCopied] = useState<string | null>(null)
  const copy = async (text: string, key: string) => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(text)  // 권한 거부 시 토스트를 띄우지 않음
      setCopied(key)
      setTimeout(() => setCopied(null), 1500)
    } catch { /* 복사 실패 */ }
  }

  /* ──────────── RENDER ──────────── */
  return (
    <div className={styles.wrap}>

      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/salary', label: '연봉 실수령액' },
          { href: '/tools/finance/loan', label: '대출이자 계산기' },
          { href: '/tools/finance/compound', label: '복리 계산기' }
        ]}
        sources={[
          { label: '국세청 홈택스', href: 'https://hometax.go.kr' },
          { label: '국세청 부가가치세', href: 'https://www.nts.go.kr' },
        ]}
      >
        일반 정보 제공 도구입니다.
      </Disclaimer>

      {/* 탭 */}
      <div className={styles.tabs} role="tablist" aria-label="부가세 계산 모드">
        {[
          { id: 'main',    label: '빠른 계산',   cls: styles.tabActive },
          { id: 'quote',   label: '견적서',      cls: styles.tabActiveQuote },
          { id: 'net',     label: '실입금 역산', cls: styles.tabActiveNet },
          { id: 'invoice', label: '세금계산서',  cls: styles.tabActiveInvoice },
          { id: 'gs',      label: '일반 vs 간이', cls: styles.tabActiveCompare },
        ].map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={`${styles.tabBtn} ${tab === t.id ? t.cls : ''}`}
            onClick={() => setTab(t.id as TabId)}
          >{t.label}</button>
        ))}
      </div>

      {/* ──────────── TAB 1: 빠른 계산 (기존 유지) ──────────── */}
      {tab === 'main' && (
        <>
          {/* 입력 카드 한 장 — 계산 방식 · 금액, 세율·절사는 접는 칸 */}
          <div className={`${styles.card} ${styles.inputCard}`}>
            <div className={styles.sec}>
              <div className={styles.cardLabel}>계산 방식</div>
              <div className={styles.modeGrid}>
                {[
                  { v: 'add' as VatMode,    label: '부가세 추가',   desc: '공급가액 → 합계' },
                  { v: 'remove' as VatMode, label: '부가세 역산',   desc: '합계 → 공급가액' },
                ].map(m => (
                  <button key={m.v} type="button" aria-pressed={mode === m.v}
                    className={`${styles.modeBtn} ${mode === m.v ? styles.modeBtnActive : ''}`}
                    onClick={() => setMode(m.v)}>
                    <span className={styles.modeBtnLabel}>{m.label}</span>
                    <span className={styles.modeBtnDesc}>{m.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.sec}>
              <label className={styles.cardLabel} htmlFor="vat-amount">{mode === 'remove' ? '공급대가 (합계)' : '공급가액'}</label>
              <div className={styles.inputRow}>
                <input id="vat-amount" className={styles.numInput} type="text" inputMode="numeric"
                  placeholder="100000" value={commaDisplay(amount)}
                  onChange={e => setAmount(stripComma(e.target.value))} />
                <span className={styles.unit}>원</span>
              </div>

              <details className={`ui-opts ${styles.opts}`} open={mainOptsOpen} onToggle={e => setMainOptsOpen(e.currentTarget.open)}>
                <summary>
                  <span className="ui-optsL">세율 · 절사</span>
                  <span className="ui-optsV"><b>{Number.isNaN(rateN) ? '세율 —' : rateN === 0 ? '면세 0%' : `${rateN}%`}</b> · <b>{TRUNC_OPTIONS.find(o => o.v === trunc)?.label}</b></span>
                  <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
                </summary>
                <div className="ui-optsBody">
                  <label className={styles.cardLabel} htmlFor="vat-rate">부가세율</label>
                  <div className={styles.rateLine}>
                    <div className={styles.inputRow}>
                      <input id="vat-rate" className={styles.numInput} type="number" inputMode="decimal" step={0.1}
                        placeholder={VAT_RATE_INPUT} value={rate}
                        onChange={e => setRate(e.target.value)} />
                      <span className={styles.unit}>%</span>
                    </div>
                    <div className={styles.chips} role="group" aria-label="부가세율 빠른 선택">
                      {[VAT_RATE_INPUT, '0'].map(r => (
                        <button key={r} type="button" aria-pressed={rate === r}
                          className={`${styles.chip} ${rate === r ? styles.chipActive : ''}`}
                          onClick={() => setRate(r)}>
                          {r === '0' ? '면세' : `일반 ${r}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={`${styles.cardLabel} ${styles.optsNext}`}>부가세 절사 옵션</div>
                  <div className={styles.optionRow4} role="group" aria-label="부가세 절사 옵션">
                    {TRUNC_OPTIONS.map(opt => (
                      <button key={opt.v} type="button" aria-pressed={trunc === opt.v}
                        className={`${styles.optionBtn} ${trunc === opt.v ? styles.optionActive : ''}`}
                        onClick={() => setTrunc(opt.v)}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className={`${styles.cardLabelHint} ${styles.hintBelow}`}>
                    세금계산서 발행 시 부가세는 원 단위 이하를 절사(버림)하는 것이 일반적입니다.
                  </p>
                </div>
              </details>
            </div>
          </div>

          {mainResult ? (
            <>
              <ResultBand>
                <div className={`${styles.hero} ${styles.heroAccent} ui-receipt`} role="status">
                  <div className={styles.heroLabel}>합계 금액 (공급대가)</div>
                  <div className={`${styles.heroNum} ${styles.heroNumAccent}`}><RollingNumber value={formatKRW(mainResult.total)} wrap />원</div>
                  <div className={styles.resultBreakdown}>
                    <div className={styles.breakdownRow}>
                      <span>공급가액</span>
                      <span>{formatKRW(mainResult.supplyAmount)}원</span>
                    </div>
                    <div className={styles.breakdownRow}>
                      <span>부가세 ({rateN}%)</span>
                      <span className={styles.vatValue}>{formatKRW(mainResult.vat)}원</span>
                    </div>
                  </div>
                </div>
              </ResultBand>

              {mode === 'remove' && (
                <div className={styles.formulaBox}>
                  <p className={styles.formulaTitle}>역산 공식</p>
                  {trunc === 'none' ? (
                    <>
                      <p className={styles.formulaLine}>
                        공급가액 = {formatKRW(mainResult.total)} ÷ {(1 + rateN / 100).toFixed(2)} = <strong>{formatKRW(mainResult.supplyAmount)}원</strong>
                      </p>
                      <p className={styles.formulaLine}>
                        부가세 = {formatKRW(mainResult.total)} − {formatKRW(mainResult.supplyAmount)} = <strong>{formatKRW(mainResult.vat)}원</strong>
                      </p>
                    </>
                  ) : (
                    <>
                      <p className={styles.formulaLine}>
                        부가세 = {formatKRW(mainResult.total)} × {rateN}/{100 + rateN} → {formatKRW(parseInt(trunc, 10))}원 단위 절사 = <strong>{formatKRW(mainResult.vat)}원</strong>
                      </p>
                      <p className={styles.formulaLine}>
                        공급가액 = {formatKRW(mainResult.total)} − {formatKRW(mainResult.vat)} = <strong>{formatKRW(mainResult.supplyAmount)}원</strong>
                      </p>
                    </>
                  )}
                </div>
              )}

              <button className={`${styles.copyBtn} ${copied === 'main' ? styles.copied : ''}`}
                onClick={() => copy(
                  `공급가액: ${formatKRW(mainResult.supplyAmount)}원\n부가세 (${rateN}%): ${formatKRW(mainResult.vat)}원\n합계: ${formatKRW(mainResult.total)}원`,
                  'main',
                )}>
                {copied === 'main' ? '✓ 복사 완료' : '결과 복사'}
              </button>
            </>
          ) : (
            <div className={styles.empty}>금액을 입력하면 부가세가 계산됩니다</div>
          )}
        </>
      )}

      {/* ──────────── TAB 2: 견적서 ──────────── */}
      {tab === 'quote' && (
        <>
          <div className={styles.card}>
            <div className={styles.cardLabel}>품목 목록 ({quoteItems.length})</div>
            {quoteItems.map((item, idx) => (
              <div key={idx} className={styles.quoteItemRow}>
                <input className={styles.textInput} type="text" placeholder="품목명" aria-label={`${idx + 1}번 품목명`}
                  value={item.name} onChange={e => updateQuoteItem(idx, { name: e.target.value })} />
                <input className={styles.numInput} type="number" inputMode="numeric" aria-label={`${idx + 1}번 수량`}
                  placeholder="수량" value={item.quantity || ''}
                  onChange={e => updateQuoteItem(idx, { quantity: parseAmount(e.target.value) })} />
                <input className={styles.numInput} type="text" inputMode="numeric" aria-label={`${idx + 1}번 단가 (원)`}
                  placeholder="단가 (원)" value={commaDisplay(item.unitPrice || '')}
                  onChange={e => updateQuoteItem(idx, { unitPrice: parseAmount(stripComma(e.target.value)) })} />
                <button
                  className={`${styles.quoteItemTaxBtn} ${item.isTaxable ? styles.quoteItemTaxBtnTaxable : styles.quoteItemTaxBtnExempt}`}
                  onClick={() => updateQuoteItem(idx, { isTaxable: !item.isTaxable })}
                >{item.isTaxable ? '과세' : '면세'}</button>
                <input className={styles.numInput} type="text" inputMode="numeric" aria-label={`${idx + 1}번 할인 (원)`}
                  placeholder="할인" value={commaDisplay(item.discount || '')}
                  onChange={e => updateQuoteItem(idx, { discount: parseAmount(stripComma(e.target.value)) })} />
                <button className={styles.quoteItemRowDelete}
                  onClick={() => removeQuoteItem(idx)}
                  disabled={quoteItems.length === 1}
                  title="삭제" aria-label={`${idx + 1}번 품목 삭제`}>×</button>
              </div>
            ))}
            <button className={styles.quoteAddBtn} onClick={addQuoteItem}>+ 품목 추가</button>
          </div>

          {/* 견적서 표 */}
          <div className={styles.card}>
            <div className={styles.cardLabel}>견적서 합계</div>
            <div className={`tableScroll ${styles.quoteTableWrap}`}>
              <table className={styles.quoteTable}>
                <thead>
                  <tr>
                    <th scope="col">품목</th>
                    <th scope="col">수량</th>
                    <th scope="col">단가</th>
                    <th scope="col">공급가액</th>
                    <th scope="col">부가세</th>
                    <th scope="col">합계</th>
                  </tr>
                </thead>
                <tbody>
                  {quoteResult.items.map((it, i) => (
                    <tr key={i}>
                      <td>{it.name || '(품목명 없음)'}{!it.isTaxable && <span style={{ marginLeft: 6, fontSize: 13, color: 'var(--cyan-600)' }}>면세</span>}</td>
                      <td>{it.quantity}</td>
                      <td>{formatKRW(it.unitPrice)}</td>
                      <td>{formatKRW(it.lineSupply)}</td>
                      <td className={styles.vatCol}>{formatKRW(it.lineVat)}</td>
                      <td className={styles.totalCol}>{formatKRW(it.lineTotal)}</td>
                    </tr>
                  ))}
                  <tr className={styles.quoteTotalRow}>
                    <td colSpan={3}>합계</td>
                    <td>{formatKRW(quoteResult.totalSupply)}</td>
                    <td className={styles.vatCol}>{formatKRW(quoteResult.totalVat)}</td>
                    <td className={styles.totalCol}>{formatKRW(quoteResult.grandTotal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className={styles.cardLabelHint} style={{ marginTop: 10 }}>
              <span className={styles.nw}>과세 공급가액 {formatKRW(quoteResult.taxableSupply)}원 +</span>{' '}
              <span className={styles.nw}>면세 공급가액 {formatKRW(quoteResult.taxFreeSupply)}원 =</span>{' '}
              <span className={styles.nw}>총 {formatKRW(quoteResult.totalSupply)}원</span>
            </p>
          </div>

          <button className={`${styles.copyBtn} ${copied === 'quote' ? styles.copied : ''}`}
            onClick={() => {
              const lines = quoteResult.items.map(it =>
                `${it.name}\t${it.quantity}\t${formatKRW(it.unitPrice)}\t${formatKRW(it.lineSupply)}\t${formatKRW(it.lineVat)}\t${formatKRW(it.lineTotal)}`,
              )
              const text = `품목\t수량\t단가\t공급가액\t부가세\t합계\n${lines.join('\n')}\n합계\t\t\t${formatKRW(quoteResult.totalSupply)}\t${formatKRW(quoteResult.totalVat)}\t${formatKRW(quoteResult.grandTotal)}`
              copy(text, 'quote')
            }}>
            {copied === 'quote' ? '✓ 복사 완료' : '견적서 표 복사 (탭 구분)'}
          </button>

          {/* 부가세 별도 vs 포함 비교 */}
          <div className={`${styles.card} ${styles.inputCard}`}>
            <label className={styles.cardLabel} htmlFor="vat-excl-incl">부가세 별도 vs 포함 — 계약 시 차이</label>
            <div className={styles.inputRow}>
              <input id="vat-excl-incl" className={styles.numInput} type="text" inputMode="numeric"
                placeholder="비교할 금액 (원)" value={commaDisplay(exclVsInclAmount)}
                onChange={e => setExclVsInclAmount(stripComma(e.target.value))} />
              <span className={styles.unit}>원</span>
            </div>
            <div className={`${styles.chips} ${styles.chips4}`} role="group" aria-label="비교할 금액 빠른 선택">
              {[500_000, 1_000_000, 3_000_000, 5_000_000].map(v => (
                <button key={v} type="button" aria-pressed={parseAmount(exclVsInclAmount) === v}
                  className={`${styles.chip} ${parseAmount(exclVsInclAmount) === v ? styles.chipActive : ''}`}
                  onClick={() => setExclVsInclAmount(String(v))}
                >{formatEok(v)}</button>
              ))}
            </div>
          </div>

          {exclVsIncl && (
            <>
              <div className={styles.compareGrid}>
                <div className={`${styles.compareCard} ${styles.compareCardWinner}`}>
                  <div className={styles.winnerBadge}>★ 권장</div>
                  <p className={styles.compareCardTitle}>A. 부가세 별도</p>
                  <p className={styles.compareCardDesc}>&ldquo;{formatEok(exclVsIncl.amount)} 부가세 별도&rdquo;</p>
                  <p className={styles.compareCardMain} style={{ color: 'var(--accent)' }}>
                    {formatKRW(exclVsIncl.exclusive.received)}원
                  </p>
                  <p className={styles.compareCardLabel}>본인 실수입 (공급가액)</p>
                  <div className={styles.compareCardDivider} />
                  <div className={styles.compareCardRow}><span>총 청구액</span><span>{formatKRW(exclVsIncl.exclusive.totalCharge)}원</span></div>
                  <div className={styles.compareCardRow}><span>공급가액</span><span>{formatKRW(exclVsIncl.exclusive.supply)}원</span></div>
                  <div className={styles.compareCardRow}><span>{`부가세 (${VAT_PCT})`}</span><span>{formatKRW(exclVsIncl.exclusive.vat)}원</span></div>
                </div>
                <div className={`${styles.compareCard} ${styles.compareCardLoser}`}>
                  <p className={styles.compareCardTitle}>B. 부가세 포함</p>
                  <p className={styles.compareCardDesc}>&ldquo;{formatEok(exclVsIncl.amount)} 부가세 포함&rdquo;</p>
                  <p className={styles.compareCardMain} style={{ color: 'var(--red-600)' }}>
                    {formatKRW(exclVsIncl.inclusive.received)}원
                  </p>
                  <p className={styles.compareCardLabel}>본인 실수입 (공급가액)</p>
                  <div className={styles.compareCardDivider} />
                  <div className={styles.compareCardRow}><span>총 청구액</span><span>{formatKRW(exclVsIncl.inclusive.totalCharge)}원</span></div>
                  <div className={styles.compareCardRow}><span>공급가액</span><span>{formatKRW(exclVsIncl.inclusive.supply)}원</span></div>
                  <div className={styles.compareCardRow}><span>{`부가세 (${VAT_PCT})`}</span><span>{formatKRW(exclVsIncl.inclusive.vat)}원</span></div>
                </div>
              </div>

              <div className={styles.infoBox}>
                <strong>차이 {formatKRW(exclVsIncl.diff)}원.</strong> 같은 「{formatEok(exclVsIncl.amount)}」 계약이라도
                <strong>「부가세 별도」</strong>가 본인 실수입이 더 큽니다. 프리랜서·사업자는 협상 시 「부가세 별도」 명시를 권장합니다.
              </div>
            </>
          )}
        </>
      )}

      {/* ──────────── TAB 3: 실입금 역산 ──────────── */}
      {tab === 'net' && (
        <>
          {/* 입력 카드 한 장 — 실입금 · 사업자 유형, 플랫폼 수수료는 접는 칸 */}
          <div className={`${styles.card} ${styles.inputCard}`}>
            <div className={styles.sec}>
              <label className={styles.cardLabel} htmlFor="vat-target-net">받고 싶은 실입금</label>
              <div className={styles.inputRow}>
                <input id="vat-target-net" className={styles.numInput} type="text" inputMode="numeric"
                  value={commaDisplay(targetNetMan)} onChange={e => setTargetNetMan(stripComma(e.target.value))} />
                <span className={styles.unit}>만원</span>
              </div>
              <div className={`${styles.chips} ${styles.chips5}`} role="group" aria-label="실입금 빠른 선택">
                {NET_PRESETS.map(v => (
                  <button key={v} type="button" aria-pressed={targetNetMan === String(v)}
                    className={`${styles.chip} ${targetNetMan === String(v) ? styles.chipActive : ''}`}
                    onClick={() => setTargetNetMan(String(v))}
                  >{v >= 1000 ? `${v/1000}천만` : `${v}만`}</button>
                ))}
              </div>
            </div>

            <div className={styles.sec}>
              <div className={styles.cardLabel}>사업자 유형</div>
              {/* 이름 + 아래 작은 설명 줄 — 괄호 설명이 칸 안에서 두 줄로 넘치던 것 */}
              <div className={styles.optionRow3} role="group" aria-label="사업자 유형">
                <button type="button" aria-pressed={bizType === 'biz-exc'} className={`${styles.optionBtn} ${bizType === 'biz-exc' ? styles.optionActive : ''}`}
                  onClick={() => setBizType('biz-exc')}>사업자<small>부가세 별도</small></button>
                <button type="button" aria-pressed={bizType === 'biz-inc'} className={`${styles.optionBtn} ${bizType === 'biz-inc' ? styles.optionActive : ''}`}
                  onClick={() => setBizType('biz-inc')}>사업자<small>부가세 포함</small></button>
                <button type="button" aria-pressed={bizType === 'freelancer'} className={`${styles.optionBtn} ${bizType === 'freelancer' ? styles.optionActive : ''}`}
                  onClick={() => setBizType('freelancer')}>프리랜서<small>{taxPct(fTax.total)} 원천세</small></button>
              </div>

              <details className={`ui-opts ${styles.opts}`} open={netOptsOpen} onToggle={e => setNetOptsOpen(e.currentTarget.open)}>
                <summary>
                  <span className="ui-optsL">플랫폼 수수료</span>
                  <span className="ui-optsV"><b>{platformId === 'custom' ? `직접 입력 ${platformRate}%` : platformFee.rate > 0 ? `${platformFee.name} ${(platformFee.rate * 100).toFixed(1)}%` : platformFee.name}</b></span>
                  <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
                </summary>
                <div className="ui-optsBody">
                  <div className={styles.optionRow5} role="group" aria-label="플랫폼 수수료">
                    {PAYMENT_FEES.slice(0, 9).map(f => (
                      <button key={f.id} type="button" aria-pressed={platformId === f.id}
                        className={`${styles.optionBtn} ${platformId === f.id ? styles.optionActive : ''}`}
                        onClick={() => setPlatformId(f.id)}
                      >{f.name}<br /><span style={{ fontSize: 13, color: 'var(--muted)' }}>{(f.rate * 100).toFixed(1)}%</span></button>
                    ))}
                    <button type="button" aria-pressed={platformId === 'custom'} className={`${styles.optionBtn} ${platformId === 'custom' ? styles.optionActive : ''}`}
                      onClick={() => setPlatformId('custom')}>직접 입력</button>
                  </div>
                  {platformId === 'custom' && (
                    <div className={styles.inputRow} style={{ marginTop: 10 }}>
                      <input className={styles.numInput} type="number" inputMode="decimal" step={0.1} aria-label="플랫폼 수수료율 직접 입력 (%)"
                        value={customPlatformFee} onChange={e => setCustomPlatformFee(e.target.value)} />
                      <span className={styles.unit}>%</span>
                    </div>
                  )}
                </div>
              </details>
            </div>
          </div>

          {netResult && (
            <>
              <ResultBand>
                <div className={`${styles.hero} ${styles.heroCyan} ui-receipt`} role="status">
                  <div className={styles.heroLabel}>청구해야 할 총 금액</div>
                  <div className={`${styles.heroNum} ${styles.heroNumCyan}`}>
                    <RollingNumber value={formatKRW(netResult.totalCharge)} wrap />원
                  </div>
                  <div className={styles.heroSub}>
                    <span className={styles.nw}>실입금 {formatEok(parseAmount(targetNetMan) * 10_000)} ·</span>{' '}
                    <span className={styles.nw}>{bizType === 'biz-exc' ? '부가세 별도' : bizType === 'biz-inc' ? '부가세 포함' : `프리랜서 ${taxPct(fTax.total)}`} ·</span>{' '}
                    <span className={styles.nw}>{platformFee.name}{platformId === 'custom' ? ` (${platformRate}%)` : ''}</span>
                  </div>
                </div>
              </ResultBand>

              <div className={styles.card}>
                <div className={styles.cardLabel}>계산 단계</div>
                <div className={styles.stepTable}>
                  <div className={styles.stepRow}>
                    <span className={`${styles.stepSign} ${styles.stepSignEq}`}>=</span>
                    <span className={styles.stepLabel}>목표 실입금</span>
                    <span className={styles.stepValue}>{formatKRW(parseAmount(targetNetMan) * 10_000)}원</span>
                  </div>
                  {netResult.steps.map((s, i) => {
                    const isResult = s.label === '최종 입금'
                    return (
                      <div key={i} className={`${styles.stepRow} ${isResult ? styles.stepRowResult : ''}`}>
                        <span className={`${styles.stepSign} ${
                          s.sign === '+' ? styles.stepSignPlus :
                          s.sign === '-' ? styles.stepSignMinus :
                          styles.stepSignEq
                        }`}>{s.sign ?? ''}</span>
                        <span className={styles.stepLabel}>{s.label}</span>
                        <span className={`${styles.stepValue} ${isResult ? styles.stepValueResult : ''}`}>
                          {s.value < 0 ? `-${formatKRW(-s.value)}` : formatKRW(s.value)}원
                        </span>
                      </div>
                    )
                  })}
                </div>
                {bizType === 'biz-exc' && netResult.vat > 0 && (
                  <p className={styles.cardLabelHint} style={{ marginTop: 10 }}>
                    ※ 부가세 {formatKRW(netResult.vat)}원은 본인 돈이 아닙니다 — 신고·납부 의무 금액. 별도 계좌 보관 권장.
                  </p>
                )}
              </div>

              <div className={styles.card}>
                <div className={styles.cardLabel}>실입금 {formatEok(parseAmount(targetNetMan) * 10_000)} 받으려면 — 시나리오</div>
                <div className={styles.scenarioTable}>
                  <div className={`${styles.scenarioRow} ${styles.headerRow}`}>
                    <span>유형</span><span>청구액</span><span>비고</span>
                  </div>
                  {scenarioTable.map((row, i) => (
                    <div key={i} className={styles.scenarioRow}>
                      <span>{row.type}</span>
                      <span>{formatKRW(row.totalCharge)}원</span>
                      <span>{row.description}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.infoBox}>
                <strong>{taxPct(fTax.total)} 원천세 vs {VAT_PCT} 부가세 — 완전히 다른 세금:</strong><br />
                <strong style={{ color: 'color-mix(in srgb, var(--cyan-600) 75%, var(--text))' }}>{taxPct(fTax.total)} 원천세</strong>는 사업자 등록 X 프리랜서에게 발주처가 차감 후 입금 (종합소득세 신고 시 정산).
                {fTaxChangesLater && <> {FREELANCER_TAX_CHANGE.year}년 1월 1일 지급분부터는 {taxPct(FREELANCER_TAX_CHANGE.after.total)}(소득세 {taxPct(FREELANCER_TAX_CHANGE.after.income)} + 지방소득세 {taxPct(FREELANCER_TAX_CHANGE.after.local)})로 줄어듭니다(2026년 세법 개정) — 계산기는 오늘 날짜로 세율을 고릅니다.</>}
                <strong style={{ color: 'color-mix(in srgb, var(--orange-600) 75%, var(--text))' }}>{`${VAT_PCT} 부가세`}</strong>는 사업자 등록자에게 별도 청구되는 본인 돈이 아닌 신고·납부 의무 금액 (분기별·반기별 신고).
              </div>
            </>
          )}
        </>
      )}

      {/* ──────────── TAB 4: 세금계산서 ──────────── */}
      {tab === 'invoice' && (
        <>
          {/* 입력 카드 한 장 — 작성일자 · 공급자 · 공급받는자, 세액 절사는 접는 칸 */}
          <div className={`${styles.card} ${styles.inputCard}`}>
            <div className={styles.invoiceFields}>
              <div className={styles.invoiceDateField}>
                <label className={styles.cardLabel} htmlFor="vat-invoice-date">작성일자</label>
                <input id="vat-invoice-date" className={`${styles.textInput} ${styles.dateInput}`} type="date"
                  value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} />
              </div>
              <div>
                <label className={styles.cardLabel} htmlFor="vat-invoice-provider">공급자 (본인)</label>
                <input id="vat-invoice-provider" className={styles.textInput} type="text" placeholder="상호 / 대표자"
                  value={invoiceProvider} onChange={e => setInvoiceProvider(e.target.value)} />
              </div>
              <div>
                <label className={styles.cardLabel} htmlFor="vat-invoice-client">공급받는자 (거래처)</label>
                <input id="vat-invoice-client" className={styles.textInput} type="text" placeholder="거래처명"
                  value={invoiceClient} onChange={e => setInvoiceClient(e.target.value)} />
              </div>
            </div>

            <details className={`ui-opts ${styles.opts}`} open={invoiceOptsOpen} onToggle={e => setInvoiceOptsOpen(e.currentTarget.open)}>
              <summary>
                <span className="ui-optsL">세액 절사</span>
                <span className="ui-optsV"><b>{TRUNC_OPTIONS.find(o => o.v === invoiceTrunc)?.label}</b></span>
                <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
              </summary>
              <div className="ui-optsBody">
                <div className={styles.optionRow4} role="group" aria-label="세액 절사 옵션">
                  {TRUNC_OPTIONS.map(opt => (
                    <button key={opt.v} type="button" aria-pressed={invoiceTrunc === opt.v}
                      className={`${styles.optionBtn} ${invoiceTrunc === opt.v ? styles.optionActive : ''}`}
                      onClick={() => setInvoiceTrunc(opt.v)}>{opt.label}</button>
                  ))}
                </div>
              </div>
            </details>
            <p className={`${styles.cardLabelHint} ${styles.hintBelow}`}>
              ※ 품목은 「견적서」 탭의 입력값을 사용합니다. 「견적서」 탭에서 수정해주세요.
            </p>
          </div>

          {/* 세금계산서 카드 */}
          <div className={styles.invoiceCard}>
            <div className={styles.invoiceTitle}>세 금 계 산 서 (참고용)</div>
            <div className={styles.invoiceSubtitle}>※ 법적 효력은 홈택스 e세로 발행본만 인정됩니다</div>
            <div className={styles.invoiceHeader}>
              <div className={styles.invoiceField}>작성일자<strong>{invoiceDate}</strong></div>
              <div className={styles.invoiceField}>공급자<strong>{invoiceProvider || '— 입력 필요 —'}</strong></div>
              <div className={styles.invoiceField}>공급받는자<strong>{invoiceClient || '— 입력 필요 —'}</strong></div>
              <div className={styles.invoiceField}>품목 수<strong>{quoteItems.length}건</strong></div>
            </div>

            {/* 휴대폰: 다섯 칸이 계산서 카드보다 넓어 세액 칸이 화면 밖에서 잘리던 것 — 가로 스크롤 */}
            <div className="tableScroll">
              <table className={styles.invoiceItemTable}>
                <thead>
                  <tr>
                    <th scope="col">품목명</th>
                    <th scope="col">수량</th>
                    <th scope="col">단가</th>
                    <th scope="col">공급가액</th>
                    <th scope="col">세액</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceQuote.items.map((it, i) => (
                    <tr key={i}>
                      <td>{it.name || '(품목명 없음)'}{!it.isTaxable && !it.name.includes('면세') && ' (면세)'}</td>
                      <td>{it.quantity}</td>
                      <td>{formatKRW(it.unitPrice)}</td>
                      <td>{formatKRW(it.lineSupply)}</td>
                      <td>{formatKRW(it.lineVat)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.invoiceTotalGrid}>
              <div className={styles.invoiceTotalCard}>
                <div className={styles.invoiceTotalLabel}>공급가액</div>
                <div className={styles.invoiceTotalValue}>{formatKRW(invoiceQuote.totalSupply)}원</div>
              </div>
              <div className={styles.invoiceTotalCard}>
                <div className={styles.invoiceTotalLabel}>세액</div>
                <div className={`${styles.invoiceTotalValue} ${styles.invoiceTotalValueOrange}`}>{formatKRW(invoiceQuote.totalVat)}원</div>
              </div>
              <div className={styles.invoiceTotalCard}>
                <div className={styles.invoiceTotalLabel}>합계금액</div>
                <div className={`${styles.invoiceTotalValue} ${styles.invoiceTotalValueAccent}`}>{formatKRW(invoiceQuote.grandTotal)}원</div>
              </div>
            </div>
          </div>

          <button className={`${styles.copyBtn} ${copied === 'invoice' ? styles.copied : ''}`}
            onClick={() => {
              const lines = invoiceQuote.items.map(it =>
                `${it.name}\t${it.quantity}\t${formatKRW(it.unitPrice)}\t${formatKRW(it.lineSupply)}\t${formatKRW(it.lineVat)}`,
              )
              const text = `[세금계산서 입력 참고]\n작성일자: ${invoiceDate}\n공급자: ${invoiceProvider}\n공급받는자: ${invoiceClient}\n\n품목명\t수량\t단가\t공급가액\t세액\n${lines.join('\n')}\n\n공급가액 합계: ${formatKRW(invoiceQuote.totalSupply)}원\n세액 합계: ${formatKRW(invoiceQuote.totalVat)}원\n합계금액: ${formatKRW(invoiceQuote.grandTotal)}원`
              copy(text, 'invoice')
            }}>
            {copied === 'invoice' ? '✓ 복사 완료' : '텍스트 복사 (홈택스 입력 참고)'}
          </button>

          <div className={styles.warnBox}>
             본 출력은 입력 참고용이며 법적 효력이 없습니다. 실제 세금계산서는
            <strong> 홈택스(hometax.go.kr) 또는 e세로</strong> 등 공식 시스템에서 발행해야 합니다.
          </div>
        </>
      )}

      {/* ──────────── TAB 5: 일반 vs 간이 ──────────── */}
      {tab === 'gs' && (
        <>
          {/* 입력 카드 한 장 — 연 매출 · 업종 · 매입 두 칸 나란히 */}
          <div className={`${styles.card} ${styles.inputCard}`}>
            <div className={styles.sec}>
              <label className={styles.cardLabel} htmlFor="vat-gs-revenue">연 매출 (부가세 포함 공급대가)</label>
              <div className={styles.inputRow}>
                <input id="vat-gs-revenue" className={styles.numInput} type="text" inputMode="numeric"
                  value={commaDisplay(annualRevenueMan)} onChange={e => setAnnualRevenueMan(stripComma(e.target.value))} />
                <span className={styles.unit}>만원</span>
              </div>
              <div className={`${styles.chips} ${styles.chips5}`} role="group" aria-label="연 매출 빠른 선택">
                {[3000, 5000, 8000, 10000, 12000].map(v => (
                  <button key={v} type="button" aria-pressed={annualRevenueMan === String(v)}
                    className={`${styles.chip} ${annualRevenueMan === String(v) ? styles.chipActive : ''}`}
                    onClick={() => setAnnualRevenueMan(String(v))}
                  >{v >= 10000 ? `${(v/10000).toFixed(v % 10000 === 0 ? 0 : 1)}억` : `${v/1000}천`}</button>
                ))}
              </div>
            </div>

            <div className={styles.sec}>
              <div className={styles.cardLabel}>업종</div>
              <div className={`${styles.optionRow} ${styles.industryGrid}`} role="group" aria-label="업종 선택">
                {SIMPLIFIED_VAT_RATES.map(ind => (
                  <button key={ind.id} type="button" aria-pressed={industryId === ind.id}
                    className={`${styles.optionBtn} ${industryId === ind.id ? styles.optionActive : ''}`}
                    onClick={() => setIndustryId(ind.id)}
                  >{ind.name}<br /><span style={{ fontSize: 13, color: 'var(--muted)' }}>실효 {(ind.effective * 100).toFixed(1)}%</span></button>
                ))}
              </div>
            </div>

            <div className={styles.sec}>
              <div className={styles.pair}>
                <div>
                  <label className={styles.cardLabel} htmlFor="vat-gs-purchase">연 매입 비용</label>
                  <div className={styles.inputRow}>
                    <input id="vat-gs-purchase" className={styles.numInput} type="text" inputMode="numeric"
                      value={commaDisplay(purchaseAmountMan)} onChange={e => setPurchaseAmountMan(stripComma(e.target.value))} />
                    <span className={styles.unit}>만원</span>
                  </div>
                </div>
                <div>
                  <label className={`${styles.cardLabel} ${styles.labelSub}`} htmlFor="vat-gs-vat-purchase">매입 부가세<small>세금계산서 받은 분</small></label>
                  <div className={styles.inputRow}>
                    <input id="vat-gs-vat-purchase" className={styles.numInput} type="text" inputMode="numeric"
                      value={commaDisplay(vatPurchaseMan)} onChange={e => setVatPurchaseMan(stripComma(e.target.value))} />
                    <span className={styles.unit}>만원</span>
                  </div>
                </div>
              </div>
              <p className={`${styles.cardLabelHint} ${styles.hintBelow}`}>
                {`통상 매입의 ${VAT_PCT} (세금계산서 발급분만 공제). 매입 ${GS_HINT_PURCHASE_MAN.toLocaleString('ko-KR')}만 → 매입세액 약 ${Math.round(GS_HINT_PURCHASE_MAN * VAT_RATE).toLocaleString('ko-KR')}만.`}
              </p>
            </div>
          </div>

          {gsResult && (
            <>
              <ResultBand>
                <div className={`${styles.hero} ${styles.heroPurple} ui-receipt`} role="status">
                  <div className={styles.heroLabel}>결과</div>
                  <div className={`${styles.heroNum} ${styles.heroNumPurple}`} style={{ fontSize: 'clamp(20px, 4vw, 28px)', lineHeight: 1.3 }}>
                    {gsResult.recommendation}
                  </div>
                  {gsResult.tone === 'simplified' && (
                    <div className={styles.heroSub}><span className={styles.nw}>간이과세 납부세액 {formatKRW(gsResult.simplified.vatPayable)}원</span> vs <span className={styles.nw}>일반 {formatKRW(gsResult.general.vatPayable)}원</span></div>
                  )}
                  {gsResult.tone === 'general' && (
                    <div className={styles.heroSub}><span className={styles.nw}>일반과세 납부세액 {formatKRW(gsResult.general.vatPayable)}원</span> vs <span className={styles.nw}>간이 {formatKRW(gsResult.simplified.vatPayable)}원</span></div>
                  )}
                </div>
              </ResultBand>

              <div className={styles.gsCompareGrid}>
                <div className={`${styles.gsCard} ${gsResult.tone === 'general' || gsResult.tone === 'unavailable' ? styles.gsCardWinner : ''}`}>
                  {(gsResult.tone === 'general' || gsResult.tone === 'unavailable') && <div className={styles.winnerBadge}>★ 추천</div>}
                  <p className={styles.compareCardTitle}>일반과세</p>
                  <p className={styles.compareCardDesc}>매출세액 - 매입세액 (전액 공제)</p>
                  <p className={styles.compareCardMain} style={{ color: 'var(--accent)' }}>
                    {formatKRW(gsResult.general.vatPayable)}원
                  </p>
                  <p className={styles.compareCardLabel}>연간 납부세액</p>
                  <div className={styles.compareCardDivider} />
                  <div className={styles.compareCardRow}><span>{`매출세액 (공급대가 × ${VAT_FRACTION})`}</span><span>{formatKRW(gsResult.general.vatOutput)}원</span></div>
                  <div className={styles.compareCardRow}><span>매입세액 공제</span><span>−{formatKRW(gsResult.general.vatInput)}원</span></div>
                  <div className={styles.compareCardRow}><span>세금계산서</span><span>발급 의무</span></div>
                  <div className={styles.compareCardRow}><span>신고 횟수</span><span>연 2회</span></div>
                </div>

                <div className={`${styles.gsCard} ${gsResult.tone === 'simplified' ? styles.gsCardWinner : ''} ${gsResult.tone === 'unavailable' ? styles.gsCardDisabled : ''}`}>
                  {gsResult.tone === 'simplified' && <div className={styles.winnerBadge}>★ 추천</div>}
                  <p className={styles.compareCardTitle}>간이과세</p>
                  <p className={styles.compareCardDesc}>{gsResult.simplified.industry.name} (실효 {(gsResult.simplified.effectiveRate * 100).toFixed(1)}%)</p>
                  <p className={styles.compareCardMain} style={{ color: gsResult.tone === 'unavailable' ? 'var(--muted)' : 'var(--purple-600)' }}>
                    {gsResult.simplified.available ? `${formatKRW(gsResult.simplified.vatPayable)}원` : '자격 없음'}
                  </p>
                  <p className={styles.compareCardLabel}>
                    {!gsResult.simplified.available
                      ? `연 매출 ${formatEok(gsResult.simplified.threshold)} 이상`
                      : gsResult.simplified.exempt ? `연 매출 ${EXEMPT_LIMIT_MAN} 미만 — 납부 면제 (신고는 필요)` : '연간 납부세액'}
                  </p>
                  <div className={styles.compareCardDivider} />
                  <div className={styles.compareCardRow}><span>매출세액</span><span>{formatKRW(gsResult.simplified.industry.effective * parseAmount(annualRevenueMan) * 10_000)}원</span></div>
                  <div className={styles.compareCardRow}><span>매입세액 공제</span><span>부분 공제</span></div>
                  <div className={styles.compareCardRow}><span>세금계산서</span><span>{`${INVOICE_LIMIT_MAN}↑ 의무`}</span></div>
                  <div className={styles.compareCardRow}><span>신고 횟수</span><span>연 1회</span></div>
                </div>
              </div>

              <div className={styles.card}>
                <div className={styles.cardLabel}>자동 추천 가이드</div>
                <div className={styles.guideTable}>
                  {[
                    [`연 매출 ${SIMPLIFIED_LIMIT_MAN} 이상 (부동산임대업 ${RENTAL_LIMIT_MAN} 이상)`, '일반과세 (자격 X)'],
                    [`연 매출 ${EXEMPT_LIMIT_MAN} 미만`, '간이과세면 납부 면제 (신고는 필요)'],
                    ['매입 많음 (40%+) + B2B', '일반과세 (매입세액 공제 큼)'],
                    ['매입 적음 + B2C', '간이과세 (실효세율 낮음)'],
                    ['거래처 세금계산서 요구', '일반과세'],
                    ['신고 단순화 우선', '간이과세'],
                  ].map((row, i) => (
                    <div key={i} className={styles.guideRow}>
                      <span>{row[0]}</span><span>{row[1]}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.warnBox}>
                 본 비교는 단순화된 가정입니다. 실제 결정은 정확한 업종 분류(한국표준산업분류)·의제매입세액·신용카드 매출전표 발급 세액공제·면세 사업 비중 등을 추가 고려해야 합니다.
                정확한 결정은 <strong>세무사 상담</strong> 권장.
              </div>
            </>
          )}
        </>
      )}

    </div>
  )
}
