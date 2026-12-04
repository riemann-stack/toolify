'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useMemo, useState } from 'react'
import s from './inheritance.module.css'
import {
  RELATIONS,
  TAX_BRACKETS,
  calcGiftTax,
  calcInheritanceTax,
  calcInheritanceDistribution,
  simulateSpouseDeduction,
  estimatePropertyGift,
  estimateBurdenedGift,
  calcSplitScenarios,
  getSpouseLegalShare,
  getDeduction,
  formatKRW,
  formatShortKRW,
  parseAmount,
  commaInput,
  rateText,
  manText,
  legalShareText,
  FORCED_SHARE_TEXT,
  GIFT_ACQ_TEXT,
  type Relation,
} from './inheritanceUtils'
import {
  GIFT_DEDUCTION, GIFT_DEDUCTION_PERIOD_YEARS, GIFT_AGGREGATION_YEARS, PRIOR_GIFT_ADDBACK_YEARS,
  FILING_CREDIT_RATE, GENERATION_SKIP_SURCHARGE_RATE, MARRIAGE_BIRTH_GIFT_DEDUCTION as MB,
  FINANCIAL_ASSET_DEDUCTION as FIN, COHABIT_HOME_MIN_YEARS, COHABIT_HOME_DEDUCTION_MAX,
  FUNERAL_DEDUCTION_MIN, FUNERAL_DEDUCTION_MAX, INHERITANCE_LUMP_SUM_DEDUCTION, INHERITANCE_BASIC_DEDUCTION,
  SPOUSE_INHERITANCE_DEDUCTION_MIN, SPOUSE_INHERITANCE_DEDUCTION_MAX, SIBLING_FORCED_SHARE_VOID_FROM,
} from '@/lib/krInheritanceTax'
import ResultBand from '@/components/ResultBand'
import UiIcon from '@/components/UiIcon'

/* 빠른 입력 칩 — 입력칸 옆에 '원'이 있어 칩에서는 뺀다(휴대폰 한 줄) */
const chipKRW = (v: number): string => formatShortKRW(v).replace(/원$/, '')

/* 문구 속 법정 숫자 — lib/krInheritanceTax 값에서(손으로 치지 않기) */
const P10 = GIFT_DEDUCTION_PERIOD_YEARS                       // 증여재산공제 10년 (§53)
const AGG = GIFT_AGGREGATION_YEARS                            // 동일인 증여 합산 10년 (§47②)
const ADDBACK = PRIOR_GIFT_ADDBACK_YEARS                      // 사전증여 상속 합산 10·5년 (§13①)
const FILING_PCT = rateText(FILING_CREDIT_RATE)               // 신고세액공제 (§69)
const SKIP_PCT = rateText(GENERATION_SKIP_SURCHARGE_RATE)     // 세대생략 할증 (§27·§57)
const TOP_BRACKET = TAX_BRACKETS[TAX_BRACKETS.length - 1]     // 최고세율 구간 (§26)
const VOID_DOT = SIBLING_FORCED_SHARE_VOID_FROM.split('-').map(Number).join('.')   // 형제자매 유류분 실효일
const S1 = legalShareText(1), S2 = legalShareText(2), S3 = legalShareText(3)      // 법정상속분 (민법 §1009②)
const TL_START = 2026                                         // 10년 주기 타임라인 예시 시작 연도

type TabKey = 'gift' | 'inherit' | 'heirs' | 'split' | 'compare'

const TABS: { key: TabKey; label: string; cls: string }[] = [
  { key: 'gift',    label: '증여세 계산',    cls: s.tabActive },
  { key: 'inherit', label: '상속세 계산',    cls: s.tabActiveInherit },
  { key: 'heirs',   label: '상속인별 분배',  cls: s.tabActiveHeirs },
  { key: 'split',   label: '분산 증여',      cls: s.tabActiveSplit },
  { key: 'compare', label: '비교 분석',      cls: s.tabActiveCompare },
]

export default function InheritanceClient() {
  const [tab, setTab] = useState<TabKey>('gift')

  // ── 증여 ──
  const [giftAmountStr, setGiftAmountStr] = useState('100000000')
  const [giftRelation, setGiftRelation] = useState<Relation>('성인자녀')
  const [prevGiftStr, setPrevGiftStr] = useState('0')
  const [showGiftDetail, setShowGiftDetail] = useState(false)

  // 부동산 / 부담부증여 (NEW)
  const [propertyMode, setPropertyMode] = useState<'none' | 'simple' | 'burdened'>('none')
  const [propertyValueStr, setPropertyValueStr] = useState('500000000')
  const [propertyShareStr, setPropertyShareStr] = useState('100')
  const [isAdjustedZone, setIsAdjustedZone] = useState(false)
  const [donorMultiHome, setDonorMultiHome] = useState(false)   // 증여자 1세대 2주택 이상
  const [stdOver3eok, setStdOver3eok] = useState(true)          // 시가표준액 3억 이상
  const [debtAssumedStr, setDebtAssumedStr] = useState('200000000')

  // ── 상속 ──
  const [totalAssetStr, setTotalAssetStr] = useState('5000000000')
  const [hasSpouse, setHasSpouse] = useState(true)
  const [childCount, setChildCount] = useState(2)
  const [priorGiftStr, setPriorGiftStr] = useState('0')
  const [funeralStr, setFuneralStr] = useState('5000000')
  const [debtStr, setDebtStr] = useState('0')
  const [showInheritDetail, setShowInheritDetail] = useState(false)
  // 강화 — 배우자 실제 상속분 + 금융재산 + 동거주택
  const [spouseActualStr, setSpouseActualStr] = useState('')
  const [financialAssetStr, setFinancialAssetStr] = useState('')
  const [cohabitHomeStr, setCohabitHomeStr] = useState('')

  // ── 상속인별 분배 ──
  const [parentsAlive, setParentsAlive] = useState(0)
  const [siblingsCount, setSiblingsCount] = useState(0)
  const [customRatios, setCustomRatios] = useState<{ [id: string]: number }>({})

  // ── 분산 증여 ──
  const [splitTotalStr, setSplitTotalStr] = useState('200000000')
  const [splitChildren, setSplitChildren] = useState(2)
  const [splitRounds, setSplitRounds] = useState<1 | 2 | 3>(1)

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/salary', label: '연봉 실수령액' },
          { href: '/tools/finance/loan', label: '대출이자 계산기' },
          { href: '/tools/finance/compound', label: '복리 계산기' }
        ]}
        sources={[
          { label: '국세청 홈택스', href: 'https://hometax.go.kr' },
          { label: '국세청 상속세', href: 'https://www.nts.go.kr' },
        ]}
      >
        본 계산기는 일반 정보 제공용 단순 참고 도구이며 세무 신고·자문 도구가 아닙니다. 상속·증여는 가장 복잡한 세무 영역으로 재산 평가·공제 적용·신고 시점·가족관계에 따라 실제 세액이 크게 달라지고, 부동산·부담부증여는 매우 단순한 추정만 제공합니다(자금출처 소명 미반영). 특히 평가가 어려운 재산·부담부증여·다수 상속인 협의분할·사전증여·해외자산·상속세 5억 이상이 예상되면 반드시 세무사·변호사와 상담하세요. 세무 도움: 국세청 126 · 한국세무사회 무료상담 070-5008-1234 · 홈택스 hometax.go.kr.
      </Disclaimer>

      <div className={s.tabs} role="tablist" aria-label="상속·증여세 계산 탭">
        {TABS.map(t => (
          <button key={t.key}
            role="tab" aria-selected={tab === t.key}
            className={`${s.tabBtn} ${tab === t.key ? t.cls : ''}`}
            onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'gift' && <GiftTab
        amountStr={giftAmountStr} setAmountStr={setGiftAmountStr}
        relation={giftRelation} setRelation={setGiftRelation}
        prevStr={prevGiftStr} setPrevStr={setPrevGiftStr}
        showDetail={showGiftDetail} setShowDetail={setShowGiftDetail}
        propertyMode={propertyMode} setPropertyMode={setPropertyMode}
        propertyValueStr={propertyValueStr} setPropertyValueStr={setPropertyValueStr}
        propertyShareStr={propertyShareStr} setPropertyShareStr={setPropertyShareStr}
        isAdjustedZone={isAdjustedZone} setIsAdjustedZone={setIsAdjustedZone}
        donorMultiHome={donorMultiHome} setDonorMultiHome={setDonorMultiHome}
        stdOver3eok={stdOver3eok} setStdOver3eok={setStdOver3eok}
        debtAssumedStr={debtAssumedStr} setDebtAssumedStr={setDebtAssumedStr}
      />}

      {tab === 'inherit' && <InheritTab
        totalAssetStr={totalAssetStr} setTotalAssetStr={setTotalAssetStr}
        hasSpouse={hasSpouse} setHasSpouse={setHasSpouse}
        childCount={childCount} setChildCount={setChildCount}
        priorGiftStr={priorGiftStr} setPriorGiftStr={setPriorGiftStr}
        funeralStr={funeralStr} setFuneralStr={setFuneralStr}
        debtStr={debtStr} setDebtStr={setDebtStr}
        showDetail={showInheritDetail} setShowDetail={setShowInheritDetail}
        spouseActualStr={spouseActualStr} setSpouseActualStr={setSpouseActualStr}
        financialAssetStr={financialAssetStr} setFinancialAssetStr={setFinancialAssetStr}
        cohabitHomeStr={cohabitHomeStr} setCohabitHomeStr={setCohabitHomeStr}
        parentsAlive={parentsAlive} setParentsAlive={setParentsAlive}
      />}

      {tab === 'heirs' && <HeirsTab
        totalAssetStr={totalAssetStr} setTotalAssetStr={setTotalAssetStr}
        hasSpouse={hasSpouse} setHasSpouse={setHasSpouse}
        childCount={childCount} setChildCount={setChildCount}
        parentsAlive={parentsAlive} setParentsAlive={setParentsAlive}
        siblingsCount={siblingsCount} setSiblingsCount={setSiblingsCount}
        customRatios={customRatios} setCustomRatios={setCustomRatios}
        priorGiftStr={priorGiftStr} debtStr={debtStr} funeralStr={funeralStr}
      />}

      {tab === 'split' && <SplitTab
        totalStr={splitTotalStr} setTotalStr={setSplitTotalStr}
        childCount={splitChildren} setChildCount={setSplitChildren}
        rounds={splitRounds} setRounds={setSplitRounds}
      />}

      {tab === 'compare' && <CompareTab
        giftAmount={parseAmount(giftAmountStr)}
        giftRelation={giftRelation}
        prevGift={parseAmount(prevGiftStr)}
        hasSpouse={hasSpouse}
        childCount={childCount}
        parentsAlive={parentsAlive}
      />}
    </div>
  )
}

// ─────────── GiftTab ───────────
interface GiftTabProps {
  amountStr: string
  setAmountStr: (v: string) => void
  relation: Relation
  setRelation: (r: Relation) => void
  prevStr: string
  setPrevStr: (v: string) => void
  showDetail: boolean
  setShowDetail: (b: boolean) => void
  propertyMode: 'none' | 'simple' | 'burdened'
  setPropertyMode: (m: 'none' | 'simple' | 'burdened') => void
  propertyValueStr: string
  setPropertyValueStr: (v: string) => void
  propertyShareStr: string
  setPropertyShareStr: (v: string) => void
  isAdjustedZone: boolean
  setIsAdjustedZone: (b: boolean) => void
  donorMultiHome: boolean
  setDonorMultiHome: (b: boolean) => void
  stdOver3eok: boolean
  setStdOver3eok: (b: boolean) => void
  debtAssumedStr: string
  setDebtAssumedStr: (v: string) => void
}

function GiftTab(p: GiftTabProps) {
  const amount = parseAmount(p.amountStr)
  const prev = parseAmount(p.prevStr)
  const isSkipGen = p.relation === '손자녀'
  const result = useMemo(() => calcGiftTax(amount, p.relation, prev, isSkipGen),
    [amount, p.relation, prev, isSkipGen])

  // 부동산 단순 추정
  const propertyEst = useMemo(() => {
    if (p.propertyMode !== 'simple') return null
    return estimatePropertyGift(
      parseAmount(p.propertyValueStr),
      parseFloat(p.propertyShareStr) || 100,
      p.isAdjustedZone,
      p.donorMultiHome,
      p.stdOver3eok,
      p.relation,
      prev,
    )
  }, [p.propertyMode, p.propertyValueStr, p.propertyShareStr, p.isAdjustedZone, p.donorMultiHome, p.stdOver3eok, p.relation, prev])

  // 부담부증여 단순 분리
  const burdenedEst = useMemo(() => {
    if (p.propertyMode !== 'burdened') return null
    return estimateBurdenedGift(
      parseAmount(p.propertyValueStr),
      parseAmount(p.debtAssumedStr),
      p.relation,
      prev,
    )
  }, [p.propertyMode, p.propertyValueStr, p.debtAssumedStr, p.relation, prev])

  return (
    <>
      {/* 입력 카드 한 장: 증여 금액 · 관계 · 기존 증여액 (휴대폰 입력 줄이기 2026-12) */}
      <div className={`${s.card} ${s.inputCard}`}>
        <div className={s.sec}>
          <label className={s.cardLabel} htmlFor="inh-gift-amount">증여 금액</label>
          <div className={s.inputRow}>
            <input id="inh-gift-amount" className={s.numInput} type="text" inputMode="numeric"
              value={commaInput(amount)}
              onChange={e => p.setAmountStr(parseAmount(e.target.value).toString())}
              placeholder="100,000,000" />
            <span className={s.unit}>원</span>
          </div>
          <div className={s.pills} role="group" aria-label="증여 금액 빠른 선택">
            {[10_000_000, 50_000_000, 100_000_000, 500_000_000, 1_000_000_000].map(v => (
              <button key={v}
                aria-pressed={amount === v}
                className={`${s.pill} ${amount === v ? s.pillActive : ''}`}
                onClick={() => p.setAmountStr(v.toString())}>
                {chipKRW(v)}
              </button>
            ))}
          </div>
          {amount > 0 && <div className={s.helperText}>= {formatShortKRW(amount)}</div>}
        </div>

        {/* 관계 (확장: 9종) — 휴대폰에서도 세 칸 */}
        <div className={s.sec}>
          <span className={s.cardLabel} id="inh-gift-rel-l">받는 사람 (수증자) 관계</span>
          <div className={s.relGrid} role="group" aria-labelledby="inh-gift-rel-l">
            {RELATIONS.map(r => (
              <button key={r.key}
                aria-pressed={p.relation === r.key}
                className={`${s.relBtn} ${s[r.cls]} ${p.relation === r.key ? s.relActive : ''}`}
                onClick={() => p.setRelation(r.key)}>
                {r.label}
              </button>
            ))}
          </div>
          <div className={s.helperText}>
            공제 한도: <strong style={{ color: 'var(--text)' }}>{formatShortKRW(getDeduction(p.relation))}</strong> ({P10}년간 합산)
            {RELATIONS.find(r => r.key === p.relation)?.note && (
              <span style={{ color: 'var(--orange-600)', marginLeft: 8 }}>· {RELATIONS.find(r => r.key === p.relation)?.note}</span>
            )}
          </div>
        </div>

        {/* 10년 내 기존 증여액 — 이름표와 입력칸 한 줄 */}
        <div className={`${s.sec} ${s.inlineField}`}>
          <label className={s.inlineLabel} htmlFor="inh-gift-prev">기존 증여액<small>{AGG}년 내 동일인</small></label>
          <div className={`${s.inputRow} ${s.inlineInput}`}>
            <input id="inh-gift-prev" className={s.numInput} type="text" inputMode="numeric"
              value={commaInput(prev)}
              onChange={e => p.setPrevStr(parseAmount(e.target.value).toString())}
              placeholder="없으면 0" />
            <span className={s.unit}>원</span>
          </div>
        </div>
      </div>

      {/* 결과 */}
      <ResultBand>
        <div className={`${s.hero} ui-receipt`} role="status">
          <div className={s.heroLead}>예상 증여세 (신고 세액공제 {FILING_PCT} 반영)</div>
          <div className={`${s.heroNum} ${s.heroNumAmount}`}><RollingNumber value={formatShortKRW(result.finalTax)} wrap /></div>
          <div className={s.heroSub}>= {formatKRW(result.finalTax)}</div>
          {result.isSkipGeneration && result.surchargeAmount && result.surchargeAmount > 0 && (
            <div className={s.heroSubAccent} style={{ color: 'var(--orange-600)' }}>
              세대생략 가산 {SKIP_PCT} (+{formatShortKRW(result.surchargeAmount)})
            </div>
          )}
          {result.finalTax === 0 && (
            <div className={s.heroSubAccent} style={{ color: 'var(--emerald-600)' }}>✓ 공제 한도 내 — 증여세 부담 없음</div>
          )}
        </div>
      </ResultBand>

      <button className={s.detailToggle} aria-expanded={p.showDetail} onClick={() => p.setShowDetail(!p.showDetail)}>
        {p.showDetail ? '▲' : '▼'} 계산 과정 보기
      </button>
      {p.showDetail && (
        <div className={s.detailBox}>
          <div className={s.detailRow}><span>증여 금액</span><span>{formatKRW(amount)}</span></div>
          <div className={s.detailRow}><span>{AGG}년 내 기존 증여</span><span>+ {formatKRW(prev)}</span></div>
          <div className={s.detailRow}><span>합산 증여액</span><span>{formatKRW(amount + prev)}</span></div>
          <div className={s.detailRow}><span>공제 한도 ({p.relation})</span><span>− {formatKRW(getDeduction(p.relation))}</span></div>
          <hr className={s.detailDivider} />
          <div className={s.detailRow}><span>과세표준</span><span>{formatKRW(result.taxableBase)}</span></div>
          <div className={s.detailRow}><span>적용 세율</span><span>{(result.appliedRate * 100).toFixed(0)}%</span></div>
          <div className={s.detailRow}><span>누진공제</span><span>− {formatKRW(result.bracketDeduction)}</span></div>
          {result.isSkipGeneration && result.surchargeAmount && result.surchargeAmount > 0 && (
            <div className={s.detailRow}><span>세대생략 가산 ({SKIP_PCT})</span><span>+ {formatKRW(result.surchargeAmount)}</span></div>
          )}
          <div className={s.detailRow}><span>산출세액</span><span>{formatKRW(result.calculatedTax)}</span></div>
          <div className={s.detailRow}><span>신고세액공제 ({FILING_PCT})</span><span>− {formatKRW(result.filingDiscount)}</span></div>
          <hr className={s.detailDivider} />
          <div className={`${s.detailRow} ${s.detailFinal}`}><span>예상 납부세액</span><span>{formatKRW(result.finalTax)}</span></div>
        </div>
      )}

      {/* ─── 부동산 단순 추정 (NEW) ─── */}
      <div className={s.card}>
        <span className={s.cardLabel}>부동산 증여 (단순 추정)</span>
        <div className={s.optionRow3} role="group" aria-label="부동산 증여 모드">
          <button aria-pressed={p.propertyMode === 'none'} className={`${s.optionBtn} ${p.propertyMode === 'none' ? s.optionActive : ''}`}
            onClick={() => p.setPropertyMode('none')}>사용 안 함</button>
          <button aria-pressed={p.propertyMode === 'simple'} className={`${s.optionBtn} ${p.propertyMode === 'simple' ? s.optionActive : ''}`}
            onClick={() => p.setPropertyMode('simple')}>일반 증여</button>
          <button aria-pressed={p.propertyMode === 'burdened'} className={`${s.optionBtn} ${p.propertyMode === 'burdened' ? s.optionActive : ''}`}
            onClick={() => p.setPropertyMode('burdened')}>부담부증여<small>전세·대출</small></button>
        </div>

        {p.propertyMode === 'simple' && (
          <div style={{ marginTop: 12 }}>
            <div className={s.twoCol}>
              <div>
                <label className={s.cardLabel} htmlFor="inh-prop-value">부동산 평가액</label>
                <div className={s.inputRow}>
                  <input id="inh-prop-value" className={s.numInput} type="text" inputMode="numeric"
                    value={commaInput(parseAmount(p.propertyValueStr))}
                    onChange={e => p.setPropertyValueStr(parseAmount(e.target.value).toString())} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
              <div>
                <label className={s.cardLabel} htmlFor="inh-prop-share">증여 지분 (%)</label>
                <div className={s.inputRow}>
                  <input id="inh-prop-share" className={s.numInput} type="number" inputMode="numeric"
                    value={p.propertyShareStr}
                    onChange={e => p.setPropertyShareStr(e.target.value)} />
                  <span className={s.unit}>%</span>
                </div>
              </div>
            </div>
            <label className={s.checkRow}>
              <input type="checkbox" checked={p.isAdjustedZone}
                onChange={e => p.setIsAdjustedZone(e.target.checked)} />
              조정대상지역 주택
            </label>
            <label className={s.checkRow}>
              <input type="checkbox" checked={p.stdOver3eok}
                onChange={e => p.setStdOver3eok(e.target.checked)} />
              시가표준액(공시가격) {GIFT_ACQ_TEXT.heavyMinStd}원 이상
            </label>
            <label className={s.checkRow}>
              <input type="checkbox" checked={p.donorMultiHome}
                onChange={e => p.setDonorMultiHome(e.target.checked)} />
              증여자(부모 등)가 1세대 2주택 이상
            </label>

            {propertyEst && (
              <div style={{ marginTop: 14 }}>
                <div className={s.metrics}>
                  <div className={s.metric}>
                    <div className={s.metricLabel}>증여 평가액</div>
                    <div className={s.metricValue}>{formatShortKRW(propertyEst.giftValue)}</div>
                  </div>
                  <div className={s.metric}>
                    <div className={s.metricLabel}>증여세 (단순)</div>
                    <div className={`${s.metricValue} ${s.metricValueAccent}`}>{formatShortKRW(propertyEst.giftTax)}</div>
                  </div>
                  <div className={s.metric}>
                    <div className={s.metricLabel}>취득세 ({(propertyEst.acquisitionTaxRate * 100).toFixed(1)}%)</div>
                    <div className={`${s.metricValue} ${s.metricValueRed}`}>{formatShortKRW(propertyEst.acquisitionTax)}</div>
                  </div>
                  <div className={s.metric}>
                    <div className={s.metricLabel}>총 추가 부담</div>
                    <div className={s.metricValue}>{formatShortKRW(propertyEst.giftTax + propertyEst.acquisitionTax)}</div>
                  </div>
                </div>

                <div className={s.cautionBox} style={{ marginTop: 12 }}>
                  <strong>본 도구는 증여세·취득세만 단순 추정:</strong>
                  <ul>
                    {propertyEst.warnings.map((w, i) => <li key={i}>{w}</li>)}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}

        {p.propertyMode === 'burdened' && (
          <div style={{ marginTop: 12 }}>
            <div className={s.twoCol}>
              <div>
                <label className={s.cardLabel} htmlFor="inh-burden-value">부동산 평가액</label>
                <div className={s.inputRow}>
                  <input id="inh-burden-value" className={s.numInput} type="text" inputMode="numeric"
                    value={commaInput(parseAmount(p.propertyValueStr))}
                    onChange={e => p.setPropertyValueStr(parseAmount(e.target.value).toString())} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
              <div>
                <label className={s.cardLabel} htmlFor="inh-burden-debt">인수 채무 (전세 + 대출)</label>
                <div className={s.inputRow}>
                  <input id="inh-burden-debt" className={s.numInput} type="text" inputMode="numeric"
                    value={commaInput(parseAmount(p.debtAssumedStr))}
                    onChange={e => p.setDebtAssumedStr(parseAmount(e.target.value).toString())} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
            </div>

            {burdenedEst && (
              <div style={{ marginTop: 14 }}>
                <div className={s.metrics}>
                  <div className={s.metric}>
                    <div className={s.metricLabel}>증여 부분 (수증자)</div>
                    <div className={`${s.metricValue} ${s.metricValueAccent}`}>{formatShortKRW(burdenedEst.giftPortion)}</div>
                  </div>
                  <div className={s.metric}>
                    <div className={s.metricLabel}>양도 부분 (증여자)</div>
                    <div className={`${s.metricValue} ${s.metricValueRed}`}>{formatShortKRW(burdenedEst.transferPortion)}</div>
                  </div>
                  <div className={s.metric}>
                    <div className={s.metricLabel}>증여세 (단순)</div>
                    <div className={s.metricValue}>{formatShortKRW(burdenedEst.giftTaxOnly)}</div>
                  </div>
                  <div className={s.metric}>
                    <div className={s.metricLabel}>양도세 (별도)</div>
                    <div className={s.metricValue} style={{ color: 'var(--red-600)', fontSize: 15 }}>본 도구 미반영</div>
                  </div>
                </div>

                <div className={s.warnBox} style={{ marginTop: 12 }}>
                  <strong>부담부증여는 가장 복잡한 세무 영역 중 하나입니다:</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 14, color: 'var(--muted)' }}>
                    {burdenedEst.warnings.map((w, i) => <li key={i}>{w}</li>)}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 주의 항목 */}
      <WarnList items={[
        prev > 0 && `${AGG}년 내 기존 증여액이 있어 합산되어 계산되었습니다.`,
        p.relation === '성인자녀' && `혼인·출산 시 별도 증여공제 ${formatShortKRW(MB.max)} 추가 적용 가능 (혼인신고 전후 ${MB.windowYears}년 / 출산 ${MB.windowYears}년 내). 본 도구 미반영.`,
        p.relation === '손자녀' && `세대생략 증여는 ${SKIP_PCT} 가산세 — 부모 살아 계신 경우 세무사 상담 권장.`,
      ].filter(Boolean) as string[]} />
    </>
  )
}

// ─────────── InheritTab ───────────
interface InheritTabProps {
  totalAssetStr: string
  setTotalAssetStr: (v: string) => void
  hasSpouse: boolean
  setHasSpouse: (b: boolean) => void
  childCount: number
  setChildCount: (n: number) => void
  priorGiftStr: string
  setPriorGiftStr: (v: string) => void
  funeralStr: string
  setFuneralStr: (v: string) => void
  debtStr: string
  setDebtStr: (v: string) => void
  showDetail: boolean
  setShowDetail: (b: boolean) => void
  spouseActualStr: string
  setSpouseActualStr: (v: string) => void
  financialAssetStr: string
  setFinancialAssetStr: (v: string) => void
  cohabitHomeStr: string
  setCohabitHomeStr: (v: string) => void
  parentsAlive: number
  setParentsAlive: (n: number) => void
}

function InheritTab(p: InheritTabProps) {
  const totalAsset = parseAmount(p.totalAssetStr)
  const priorGift = parseAmount(p.priorGiftStr)
  const funeral = parseAmount(p.funeralStr)
  const debt = parseAmount(p.debtStr)
  const spouseActual = parseAmount(p.spouseActualStr)
  const financialAsset = parseAmount(p.financialAssetStr)
  const cohabitHome = parseAmount(p.cohabitHomeStr)

  const parents = p.childCount === 0 ? p.parentsAlive : 0
  const result = useMemo(() => calcInheritanceTax({
    totalAsset, priorGift, funeral, debt,
    hasSpouse: p.hasSpouse, childCount: p.childCount, parentsAlive: parents,
    spouseActualShare: spouseActual > 0 ? spouseActual : undefined,
    financialAsset: financialAsset > 0 ? financialAsset : undefined,
    cohabitHomeValue: cohabitHome > 0 ? cohabitHome : undefined,
  }), [totalAsset, priorGift, funeral, debt, p.hasSpouse, p.childCount, parents, spouseActual, financialAsset, cohabitHome])

  // 배우자 시뮬 표
  const spouseSim = useMemo(() => {
    if (!p.hasSpouse || totalAsset <= 0) return []
    return simulateSpouseDeduction(totalAsset, p.childCount, debt, funeral, financialAsset, parents)
  }, [p.hasSpouse, totalAsset, p.childCount, debt, funeral, financialAsset, parents])

  /* 접는 칸 — 값을 넣어 둔 채 탭을 오가면 펼친 채로 돌아온다 */
  const [extraOpen, setExtraOpen] = useState(() => spouseActual > 0 || financialAsset > 0 || cohabitHome > 0)
  const [costOpen, setCostOpen] = useState(() => priorGift > 0 || debt > 0 || p.funeralStr !== '5000000')

  return (
    <>
      {/* 입력 카드 한 장: 총재산 · 상속인 구성 · 추가 공제(접기) · 사전 증여·채무(접기) (휴대폰 입력 줄이기 2026-12) */}
      <div className={`${s.card} ${s.inputCard}`}>
        <div className={s.sec}>
          <label className={s.cardLabel} htmlFor="inh-total">상속 예상 총재산</label>
          <div className={s.inputRow}>
            <input id="inh-total" className={s.numInput} type="text" inputMode="numeric"
              value={commaInput(totalAsset)}
              onChange={e => p.setTotalAssetStr(parseAmount(e.target.value).toString())}
              placeholder="5,000,000,000" />
            <span className={s.unit}>원</span>
          </div>
          <div className={s.pills} role="group" aria-label="상속 총재산 빠른 선택">
            {[500_000_000, 1_000_000_000, 3_000_000_000, 5_000_000_000, 10_000_000_000].map(v => (
              <button key={v}
                aria-pressed={totalAsset === v}
                className={`${s.pill} ${totalAsset === v ? s.pillActive : ''}`}
                onClick={() => p.setTotalAssetStr(v.toString())}>
                {chipKRW(v)}
              </button>
            ))}
          </div>
          {totalAsset > 0 && <div className={s.helperText}>= {formatShortKRW(totalAsset)}</div>}
        </div>

        {/* 상속인 구성 — 배우자 · 자녀 수 나란히 */}
        <div className={s.sec}>
          <span className={s.cardLabel}>상속인 구성</span>
          <div className={s.pairRow}>
            <div>
              <div className={s.subLabel} id="inh-spouse-l">배우자</div>
              <div className={s.toggleRow} role="group" aria-labelledby="inh-spouse-l">
                <button aria-pressed={p.hasSpouse} className={`${s.toggleBtn} ${p.hasSpouse ? s.toggleActive : ''}`} onClick={() => p.setHasSpouse(true)}>있음</button>
                <button aria-pressed={!p.hasSpouse} className={`${s.toggleBtn} ${!p.hasSpouse ? s.toggleActive : ''}`} onClick={() => p.setHasSpouse(false)}>없음</button>
              </div>
            </div>
            <div>
              <label className={s.subLabel} htmlFor="inh-children">자녀 수</label>
              <select id="inh-children" className={s.selectInput} value={p.childCount}
                onChange={e => p.setChildCount(parseInt(e.target.value, 10))}>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>{n}명</option>)}
              </select>
            </div>
          </div>
          {p.hasSpouse && p.childCount === 0 && (
            <div style={{ marginTop: 12 }}>
              <label htmlFor="inh-parents" style={{ display: 'block', fontSize: 14, color: 'var(--muted)', marginBottom: 6 }}>부모(직계존속) 생존 수 — 자녀가 없을 때 공동상속인</label>
              <select id="inh-parents" className={s.selectInput} value={p.parentsAlive}
                onChange={e => p.setParentsAlive(parseInt(e.target.value, 10))}>
                {[0, 1, 2].map(n => <option key={n} value={n}>{n}명</option>)}
              </select>
            </div>
          )}
        </div>

        {/* 추가 공제 항목 — 접기 */}
        <details className={`ui-opts ${s.opts}`} open={extraOpen} onToggle={e => setExtraOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">추가 공제 (선택)</span>
            <span className="ui-optsV">
              {p.hasSpouse && <><span className={s.nw}>배우자 상속분 <b>{spouseActual > 0 ? formatShortKRW(spouseActual) : '법정한도'}</b></span> · </>}
              <span className={s.nw}>금융재산 <b>{formatShortKRW(financialAsset)}</b></span> · <span className={s.nw}>동거주택 <b>{formatShortKRW(cohabitHome)}</b></span>
            </span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            {p.hasSpouse && (
              <div className={s.optField}>
                <label className={s.subLabel} htmlFor="inh-spouse-actual">배우자 실제 상속분 (선택)</label>
                <div className={s.inputRow}>
                  <input id="inh-spouse-actual" className={s.numInput} type="text" inputMode="numeric" style={{ fontSize: 16 }}
                    value={commaInput(spouseActual)}
                    onChange={e => p.setSpouseActualStr(parseAmount(e.target.value).toString())}
                    placeholder="비우면 법정한도 자동" />
                  <span className={s.unit}>원</span>
                </div>
              </div>
            )}
            <div className={s.optField}>
              <label className={s.subLabel} htmlFor="inh-financial">금융재산<small>{manText(FIN.fullUpTo)}↓ 전액·{manText(FIN.flatUpTo)}↓ {manText(FIN.flat)}·초과 {rateText(FIN.rate)}, 최대 {manText(FIN.max)}</small></label>
              <div className={s.inputRow}>
                <input id="inh-financial" className={s.numInput} type="text" inputMode="numeric" style={{ fontSize: 16 }}
                  value={commaInput(financialAsset)}
                  onChange={e => p.setFinancialAssetStr(parseAmount(e.target.value).toString())}
                  placeholder="0" />
                <span className={s.unit}>원</span>
              </div>
            </div>
            <div className={s.optField}>
              <label className={s.subLabel} htmlFor="inh-cohabit">동거주택 가액<small>{COHABIT_HOME_MIN_YEARS}년 동거 + 1주택 등 조건 충족 시</small></label>
              <div className={s.inputRow}>
                <input id="inh-cohabit" className={s.numInput} type="text" inputMode="numeric" style={{ fontSize: 16 }}
                  value={commaInput(cohabitHome)}
                  onChange={e => p.setCohabitHomeStr(parseAmount(e.target.value).toString())}
                  placeholder="0 (조건 미충족 시)" />
                <span className={s.unit}>원</span>
              </div>
            </div>
          </div>
        </details>

        {/* 사전 증여 · 채무 · 장례비 — 접기 */}
        <details className={`ui-opts ${s.opts}`} open={costOpen} onToggle={e => setCostOpen(e.currentTarget.open)}>
          <summary>
            <span className="ui-optsL">사전 증여·채무</span>
            <span className="ui-optsV">
              <span className={s.nw}>사전 증여 <b>{formatShortKRW(priorGift)}</b></span> · <span className={s.nw}>장례비 <b>{formatShortKRW(funeral)}</b></span> · <span className={s.nw}>채무 <b>{formatShortKRW(debt)}</b></span>
            </span>
            <span className="ui-optsBtn">바꾸기<UiIcon name="chev-d" size={16} /></span>
          </summary>
          <div className="ui-optsBody">
            <div className={s.optField}>
              <label className={s.subLabel} htmlFor="inh-prior-gift">{ADDBACK.heir}년 내 사전 증여 합산 (상속인 대상)</label>
              <div className={s.inputRow}>
                <input id="inh-prior-gift" className={s.numInput} type="text" inputMode="numeric"
                  value={commaInput(priorGift)}
                  onChange={e => p.setPriorGiftStr(parseAmount(e.target.value).toString())}
                  placeholder="없으면 0" />
                <span className={s.unit}>원</span>
              </div>
              <div className={s.helperText}>
                사망 전 {ADDBACK.heir}년 이내 상속인에게 증여한 금액은 상속재산에 합산. 비상속인은 {ADDBACK.nonHeir}년 이내.
                <br />※ 합산분에 대해 이미 납부한 증여세액공제는 미반영 — 합산 입력 시 세액이 다소 높게(보수적) 추정됩니다.
              </div>
            </div>
            <div className={s.twoCol}>
              <div>
                <label className={s.subLabel} htmlFor="inh-funeral">장례비용<small>증빙 없어도 {formatShortKRW(FUNERAL_DEDUCTION_MIN)} 공제</small></label>
                <div className={s.inputRow}>
                  <input id="inh-funeral" className={s.numInput} type="text" inputMode="numeric" style={{ fontSize: 16 }}
                    value={commaInput(funeral)}
                    onChange={e => p.setFuneralStr(parseAmount(e.target.value).toString())} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
              <div>
                <label className={s.subLabel} htmlFor="inh-debt">채무액</label>
                <div className={s.inputRow}>
                  <input id="inh-debt" className={s.numInput} type="text" inputMode="numeric" style={{ fontSize: 16 }}
                    value={commaInput(debt)}
                    onChange={e => p.setDebtStr(parseAmount(e.target.value).toString())} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
            </div>
          </div>
        </details>
      </div>

      <ResultBand>
        <div className={`${s.hero} ui-receipt`} role="status">
          <div className={s.heroLead}>예상 상속세 총액 (신고 세액공제 {FILING_PCT} 반영)</div>
          <div className={`${s.heroNum} ${s.heroNumAmount}`}><RollingNumber value={formatShortKRW(result.finalTax)} wrap /></div>
          <div className={s.heroSub}>= {formatKRW(result.finalTax)}</div>
          {result.finalTax === 0 && (
            <div className={s.heroSubAccent} style={{ color: 'var(--emerald-600)' }}>✓ 공제 한도 내 — 상속세 부담 없음</div>
          )}
          {result.spouseSole && (
            <div className={s.heroSub}>배우자 단독상속 — 일괄공제 {chipKRW(INHERITANCE_LUMP_SUM_DEDUCTION)} 대신 기초공제 {chipKRW(INHERITANCE_BASIC_DEDUCTION)} 적용 (상증법 §21②)</div>
          )}
        </div>
      </ResultBand>

      {/* ★ 배우자 상속공제 정량 시뮬 (NEW) ★ */}
      {p.hasSpouse && spouseSim.length > 0 && (
        <div className={s.card}>
          <span className={s.cardLabel}>배우자 상속공제 정량 시뮬<small className={s.cardLabelSub}>실제 상속분에 따른 차이</small></span>
          <div className={s.spouseSimTable}>
            <div className={`${s.spouseSimRow} ${s.headerRow}`}>
              <span>배우자 실제 상속분</span>
              <span>적용 공제</span>
              <span>과세표준</span>
              <span>상속세</span>
            </div>
            {spouseSim.map((row, i) => {
              const isOptimal = i > 0 && row.inheritanceTax === Math.min(...spouseSim.map(r => r.inheritanceTax))
              return (
                <div key={i} className={`${s.spouseSimRow} ${isOptimal ? s.spouseSimRowOptimal : ''}`}>
                  <span>{row.actualShare === 0 ? '0원 (포기)' : formatShortKRW(row.actualShare)}{isOptimal && ' ★'}</span>
                  {/* data-label — 휴대폰에서 머리줄을 숨기는 대신 값 앞에 이름을 붙인다 */}
                  <span data-label="적용 공제">{formatShortKRW(row.appliedDeduction)}</span>
                  <span data-label="과세표준">{formatShortKRW(row.taxableBase)}</span>
                  <span data-label="상속세" style={{ color: row.inheritanceTax === 0 ? 'var(--emerald-600)' : 'var(--text)' }}>
                    {formatShortKRW(row.inheritanceTax)}
                  </span>
                </div>
              )
            })}
          </div>
          <div className={s.helperText} style={{ marginTop: 10 }}>
            ※ 법정한도(배우자 비율 × 총재산) = <strong style={{ color: 'var(--text)' }}>{formatShortKRW(result.spouseLegalLimit)}</strong>.
            법정한도까지 공제 효과 최대, 그 이상 받아도 추가 공제 X.
          </div>
          <div className={s.cautionBox} style={{ marginTop: 10 }}>
            <strong>주의:</strong>{' '}
            <ul>
              <li>배우자 사망 시 2차 상속세 발생 (이중과세)</li>
              <li>자녀에게 분배가 장기적으로 유리할 수 있음</li>
              <li>가족 상황·자녀 나이·건강 종합 고려</li>
              <li>본 시뮬은 단순화된 가정 — 세무사·변호사 상담 필수</li>
            </ul>
          </div>
        </div>
      )}

      <button className={s.detailToggle} aria-expanded={p.showDetail} onClick={() => p.setShowDetail(!p.showDetail)}>
        {p.showDetail ? '▲' : '▼'} 계산 과정 보기
      </button>
      {p.showDetail && (
        <div className={s.detailBox}>
          <div className={s.detailRow}><span>상속 총재산</span><span>{formatKRW(totalAsset)}</span></div>
          <div className={s.detailRow}><span>사전 증여 합산</span><span>+ {formatKRW(priorGift)}</span></div>
          <div className={s.detailRow}><span>채무</span><span>− {formatKRW(debt)}</span></div>
          <div className={s.detailRow}><span>장례비 (최소 {chipKRW(FUNERAL_DEDUCTION_MIN)} · 한도 {chipKRW(FUNERAL_DEDUCTION_MAX)})</span><span>− {formatKRW(result.funeralDeduction)}</span></div>
          <hr className={s.detailDivider} />
          <div className={s.detailRow}><span>과세가액</span><span>{formatKRW(result.taxableValue)}</span></div>
          {p.hasSpouse && <div className={s.detailRow}><span>배우자 공제</span><span>− {formatKRW(result.spouseDeduction)}</span></div>}
          <div className={s.detailRow}><span>{result.spouseSole ? '기초공제 (배우자 단독상속)' : '일괄/인적공제'}</span><span>− {formatKRW(result.appliedDeduction)}</span></div>
          {result.financialDeduction > 0 && (
            <div className={s.detailRow}><span>금융재산공제 (순금융재산, 최대 {chipKRW(FIN.max)})</span><span>− {formatKRW(result.financialDeduction)}</span></div>
          )}
          {result.homeDeduction > 0 && (
            <div className={s.detailRow}><span>동거주택공제 (최대 {chipKRW(COHABIT_HOME_DEDUCTION_MAX)})</span><span>− {formatKRW(result.homeDeduction)}</span></div>
          )}
          <hr className={s.detailDivider} />
          <div className={s.detailRow}><span>과세표준</span><span>{formatKRW(result.taxableBase)}</span></div>
          <div className={s.detailRow}><span>적용 세율</span><span>{(result.appliedRate * 100).toFixed(0)}%</span></div>
          <div className={s.detailRow}><span>누진공제</span><span>− {formatKRW(result.bracketDeduction)}</span></div>
          <div className={s.detailRow}><span>산출세액</span><span>{formatKRW(result.calculatedTax)}</span></div>
          <div className={s.detailRow}><span>신고세액공제 ({FILING_PCT})</span><span>− {formatKRW(result.filingDiscount)}</span></div>
          <hr className={s.detailDivider} />
          <div className={`${s.detailRow} ${s.detailFinal}`}><span>예상 납부세액</span><span>{formatKRW(result.finalTax)}</span></div>
        </div>
      )}

      <WarnList items={[
        priorGift > 0 && `사전 증여액 ${ADDBACK.heir}년 합산 적용.`,
        totalAsset >= 10_000_000_000 && `${chipKRW(TOP_BRACKET.min)} 초과분은 ${rateText(TOP_BRACKET.rate)} 최고세율 구간.`,
        totalAsset <= INHERITANCE_LUMP_SUM_DEDUCTION && !p.hasSpouse && `일괄공제(${chipKRW(INHERITANCE_LUMP_SUM_DEDUCTION)}) 범위 내로 상속세 0 가능성.`,
        p.hasSpouse && p.childCount === 0 && p.parentsAlive > 0 && `자녀가 없어 부모 ${p.parentsAlive}명이 배우자와 공동상속인 — 배우자 법정상속분이 ${(p.parentsAlive === 2 ? S2 : S1).spouse}로 줄어 배우자공제 한도도 줄어듭니다.`,
        '본 도구는 단순 참고용 — 실제는 부동산 평가·기타 공제·신고 시점에 따라 차이.',
      ].filter(Boolean) as string[]} />
    </>
  )
}

// ─────────── HeirsTab (NEW) ───────────
interface HeirsTabProps {
  totalAssetStr: string
  setTotalAssetStr: (v: string) => void
  hasSpouse: boolean
  setHasSpouse: (b: boolean) => void
  childCount: number
  setChildCount: (n: number) => void
  parentsAlive: number
  setParentsAlive: (n: number) => void
  siblingsCount: number
  setSiblingsCount: (n: number) => void
  customRatios: { [id: string]: number }
  setCustomRatios: (r: { [id: string]: number }) => void
  priorGiftStr: string
  debtStr: string
  funeralStr: string
}

function HeirsTab(p: HeirsTabProps) {
  const totalAsset = parseAmount(p.totalAssetStr)
  const priorGift = parseAmount(p.priorGiftStr)
  const debt = parseAmount(p.debtStr)
  const funeral = parseAmount(p.funeralStr)

  // 상속세 (탭2와 같은 입력 + 이 탭의 부모 수·협의분할 배우자 몫 반영)
  const spouseRatio = p.customRatios.spouse
  const taxResult = useMemo(() => calcInheritanceTax({
    totalAsset, priorGift, funeral, debt,
    hasSpouse: p.hasSpouse, childCount: p.childCount,
    parentsAlive: p.childCount === 0 ? p.parentsAlive : 0,
    spouseActualShare: p.hasSpouse && spouseRatio !== undefined ? spouseRatio * totalAsset : undefined,
  }), [totalAsset, priorGift, funeral, debt, p.hasSpouse, p.childCount, p.parentsAlive, spouseRatio])

  // 협의 분할 비율 입력 — 타이핑 중 문자열을 따로 보관 (toFixed 강제 포맷으로 두 자리 입력·지우기가 막히던 문제)
  const [ratioDraft, setRatioDraft] = useState<Record<string, string>>({})

  const distribution = useMemo(() => calcInheritanceDistribution({
    totalEstate: totalAsset,
    totalInheritanceTax: taxResult.finalTax,
    hasSpouse: p.hasSpouse,
    childrenCount: p.childCount,
    parentsAlive: p.parentsAlive,
    siblingsCount: p.siblingsCount,
    customRatios: p.customRatios,
  }), [totalAsset, taxResult.finalTax, p.hasSpouse, p.childCount, p.parentsAlive, p.siblingsCount, p.customRatios])

  const totalActualRatio = distribution.heirs.reduce((s, h) => s + h.actualRatio, 0)

  /* 총 상속재산 · 예상 상속세 — 결과 바로 뒤(상속인이 없으면 경고 뒤)에 보인다 */
  const metricsEl = totalAsset > 0 && (
    <div className={s.metrics}>
      <div className={s.metric}>
        <div className={s.metricLabel}>총 상속재산</div>
        <div className={s.metricValue}>{formatShortKRW(totalAsset)}</div>
      </div>
      <div className={s.metric}>
        <div className={s.metricLabel}>예상 상속세 (총액)</div>
        <div className={`${s.metricValue} ${s.metricValueRed}`}>{formatShortKRW(taxResult.finalTax)}</div>
      </div>
    </div>
  )

  return (
    <>
      {/* 입력 카드 한 장: 총재산 · 가족 구성 (휴대폰 입력 줄이기 2026-12) */}
      <div className={`${s.card} ${s.inputCard}`}>
        <div className={s.sec}>
          <label className={s.cardLabel} htmlFor="inh-heirs-total">상속 총재산</label>
          <div className={s.inputRow}>
            <input id="inh-heirs-total" className={s.numInput} type="text" inputMode="numeric"
              value={commaInput(totalAsset)}
              onChange={e => p.setTotalAssetStr(parseAmount(e.target.value).toString())} />
            <span className={s.unit}>원</span>
          </div>
          {totalAsset > 0 && <div className={s.helperText}>= {formatShortKRW(totalAsset)}</div>}
        </div>

        {/* 가족 구성 — 배우자 · 자녀 수 / 부모 · 형제자매 두 칸씩 */}
        <div className={s.sec}>
          <span className={s.cardLabel}>가족 구성</span>
          <div className={s.pairRow}>
            <div>
              <div className={s.subLabel} id="inh-heirs-spouse-l">배우자</div>
              <div className={s.toggleRow} role="group" aria-labelledby="inh-heirs-spouse-l">
                <button aria-pressed={p.hasSpouse} className={`${s.toggleBtn} ${p.hasSpouse ? s.toggleActive : ''}`} onClick={() => p.setHasSpouse(true)}>있음</button>
                <button aria-pressed={!p.hasSpouse} className={`${s.toggleBtn} ${!p.hasSpouse ? s.toggleActive : ''}`} onClick={() => p.setHasSpouse(false)}>없음</button>
              </div>
            </div>
            <div>
              <label className={s.subLabel} htmlFor="inh-heirs-children">자녀 수</label>
              <select id="inh-heirs-children" className={s.selectInput} value={p.childCount}
                onChange={e => p.setChildCount(parseInt(e.target.value, 10))}>
                {[0, 1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}명</option>)}
              </select>
            </div>
          </div>
          <div className={`${s.pairRow} ${s.pairRowNext}`}>
            <div>
              <label className={s.subLabel} htmlFor="inh-heirs-parents">부모 생존<small>자녀가 없을 때</small></label>
              <select id="inh-heirs-parents" className={s.selectInput} value={p.parentsAlive}
                onChange={e => p.setParentsAlive(parseInt(e.target.value, 10))}
                disabled={p.childCount > 0}>
                {[0, 1, 2].map(n => <option key={n} value={n}>{n}명</option>)}
              </select>
            </div>
            <div>
              <label className={s.subLabel} htmlFor="inh-heirs-siblings">형제자매<small>배우자·자녀·부모 없을 때</small></label>
              <select id="inh-heirs-siblings" className={s.selectInput} value={p.siblingsCount}
                onChange={e => p.setSiblingsCount(parseInt(e.target.value, 10))}
                disabled={p.hasSpouse || p.childCount > 0 || p.parentsAlive > 0}>
                {[0, 1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}명</option>)}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* 결과 표 — 총액 칸·설명은 결과 뒤로 (휴대폰에서 결과까지 덜 내리게) */}
      {distribution.noHeir ? (
        <>
          <div className={s.warnBox}>
            상속인이 없습니다. 배우자/자녀/부모/형제자매 중 하나는 입력해주세요.
          </div>
          {metricsEl}
        </>
      ) : distribution.heirs.length > 0 && totalAsset > 0 && (
        <>
          <ResultBand>
            <div className={`${s.hero} ${s.heroGold} ui-receipt`} role="status">
              <div className={s.heroLead}>법정상속분 자동 분배 (협의 분할 가능)</div>
              <div className={`${s.heroNum} ${s.heroNumGold}`} style={{ fontSize: 'clamp(20px, 4vw, 30px)' }}>
                상속인 {distribution.heirs.length}명
              </div>
              <div className={s.heroSub}>
                {p.hasSpouse && '배우자 + '}{p.childCount > 0 && `자녀 ${p.childCount}명 `}
                {!p.hasSpouse && p.childCount === 0 && p.parentsAlive > 0 && `부모 ${p.parentsAlive}명 `}
                {!p.hasSpouse && p.childCount === 0 && p.parentsAlive === 0 && p.siblingsCount > 0 && `형제자매 ${p.siblingsCount}명`}
              </div>
            </div>
          </ResultBand>

          {metricsEl}

          <div className={s.infoBox}>
            <strong>법정상속분 자동 계산</strong> + 협의 분할(실제 비율) 입력 가능. 각 상속인이 받는 금액·세금 부담·세후 취득을 한 번에 확인.
          </div>

          <div className={s.card}>
            <span className={s.cardLabel}>법정상속분 + 협의 분할 시뮬</span>
            <div className={`tableScroll ${s.heirsTableWrap}`}>
              <table className={s.heirsTable}>
                <thead>
                  <tr>
                    <th scope="col">상속인</th>
                    <th scope="col">법정 비율</th>
                    <th scope="col">법정 금액</th>
                    <th scope="col">실제 비율 (협의)</th>
                    <th scope="col">실제 금액</th>
                    <th scope="col">세금 부담</th>
                    <th scope="col">세후 취득</th>
                  </tr>
                </thead>
                <tbody>
                  {distribution.heirs.map(h => (
                    <tr key={h.id}>
                      <td>{h.name}</td>
                      <td>{(h.legalShare * 100).toFixed(1)}%</td>
                      <td>{formatShortKRW(h.legalShareAmount)}</td>
                      <td>
                        <input className={s.heirRatioInput} type="text" inputMode="decimal"
                          aria-label={`${h.name} 실제 비율 (%)`}
                          value={ratioDraft[h.id] ?? (h.actualRatio * 100).toFixed(1)}
                          onChange={e => {
                            const raw = e.target.value.replace(/[^\d.]/g, '')
                            setRatioDraft(d => ({ ...d, [h.id]: raw }))
                            const v = Math.max(0, Math.min(100, parseFloat(raw) || 0))
                            p.setCustomRatios({ ...p.customRatios, [h.id]: v / 100 })
                          }}
                          onBlur={() => setRatioDraft(d => {
                            const next = { ...d }
                            delete next[h.id]
                            return next
                          })} />%
                      </td>
                      <td style={{ color: 'var(--accent)' }}>{formatShortKRW(h.actualAmount)}</td>
                      <td style={{ color: 'var(--red-600)' }}>−{formatShortKRW(h.taxBurden)}</td>
                      <td style={{ color: 'var(--emerald-600)' }}>{formatShortKRW(h.afterTax)}</td>
                    </tr>
                  ))}
                  <tr className={s.totalRow}>
                    <td>합계</td>
                    <td>100%</td>
                    <td>{formatShortKRW(totalAsset)}</td>
                    <td>{(totalActualRatio * 100).toFixed(1)}%</td>
                    <td>{formatShortKRW(distribution.heirs.reduce((s, h) => s + h.actualAmount, 0))}</td>
                    <td>{formatShortKRW(taxResult.finalTax)}</td>
                    <td>{formatShortKRW(distribution.heirs.reduce((s, h) => s + h.afterTax, 0))}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {Math.abs(totalActualRatio - 1.0) > 0.01 && (
              <div className={s.warnBox} style={{ marginTop: 12 }}>
                <strong>실제 비율 합계가 100%가 아닙니다 ({(totalActualRatio * 100).toFixed(1)}%).</strong>{' '}
                협의 분할은 합계 100%여야 합니다.
              </div>
            )}
          </div>

          {/* 유류분 안내 */}
          <div className={s.card}>
            <span className={s.cardLabel}>유류분 (법정상속분의 {FORCED_SHARE_TEXT.descendant} 또는 {FORCED_SHARE_TEXT.ascendant})</span>
            <div className={`tableScroll ${s.heirsTableWrap}`}>
              <table className={s.heirsTable} style={{ minWidth: 480 }}>
                <thead>
                  <tr>
                    <th scope="col">상속인</th>
                    <th scope="col">유류분 비율</th>
                    <th scope="col">유류분 금액</th>
                    <th scope="col">유류분 침해 여부</th>
                  </tr>
                </thead>
                <tbody>
                  {distribution.heirs.map(h => {
                    const violated = h.actualAmount < h.legalReserveAmount
                    return (
                      <tr key={h.id}>
                        <td>{h.name}</td>
                        <td>{(h.legalReserveRatio * 100).toFixed(1)}%</td>
                        <td>{formatShortKRW(h.legalReserveAmount)}</td>
                        <td style={{ color: violated ? 'var(--red-600)' : 'var(--emerald-600)' }}>
                          {violated ? '침해 가능' : '✓ 안전'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className={s.cautionBox} style={{ marginTop: 12 }}>
              <strong>유류분이란?</strong>{' '}
              유언으로도 침해할 수 없는 상속인의 최소 권리 (법정상속분의 {FORCED_SHARE_TEXT.descendant} 또는 {FORCED_SHARE_TEXT.ascendant}).
              <ul>
                <li>배우자·직계비속(자녀): 법정상속분 × {FORCED_SHARE_TEXT.descendant}</li>
                <li>직계존속(부모): 법정상속분 × {FORCED_SHARE_TEXT.ascendant}</li>
                <li>형제자매: 유류분 없음 ({VOID_DOT} 헌재 위헌 결정으로 폐지)</li>
                <li>유류분 침해 시 청구권 행사 가능 — 분쟁 가능</li>
              </ul>
            </div>
          </div>
        </>
      )}

      {/* 법정상속분 가이드 표 */}
      <div className={s.card}>
        <span className={s.cardLabel}>법정상속분 가이드</span>
        <div className={`tableScroll ${s.heirsTableWrap}`}>
          <table className={s.heirsTable} style={{ minWidth: 520 }}>
            <thead>
              <tr>
                <th scope="col">가족 구성</th>
                <th scope="col">배우자</th>
                <th scope="col">자녀</th>
                <th scope="col">부모</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['배우자 + 자녀 1명',     `${S1.spouse} (${S1.spousePct})`,  `${S1.each} (${S1.eachPct})`,  '—'],
                ['배우자 + 자녀 2명',     `${S2.spouse} (${S2.spousePct})`,  `각 ${S2.each} (${S2.eachPct})`,'—'],
                ['배우자 + 자녀 3명',     `${S3.spouse} (${S3.spousePct})`,  `각 ${S3.each} (${S3.eachPct})`,'—'],
                ['배우자만 (자녀·부모 X)', '100%',        '—',          '—'],
                ['자녀만 (배우자 X)',     '—',           '각 1/n',     '—'],
                ['배우자 + 부모 (자녀 X)',`${S2.spouse} (${S2.spousePct})`,  '—',          `각 ${S2.each}`],
                ['부모만',                '—',          '—',          '각 1/n'],
              ].map((row, i) => (
                <tr key={i}>
                  <td>{row[0]}</td><td>{row[1]}</td><td>{row[2]}</td><td>{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

// ─────────── SplitTab ───────────
interface SplitTabProps {
  totalStr: string
  setTotalStr: (v: string) => void
  childCount: number
  setChildCount: (n: number) => void
  rounds: 1 | 2 | 3
  setRounds: (n: 1 | 2 | 3) => void
}

function SplitTab(p: SplitTabProps) {
  const total = parseAmount(p.totalStr)
  const scenarios = useMemo(() => calcSplitScenarios(total, p.childCount, p.rounds), [total, p.childCount, p.rounds])
  const bestIdx = scenarios.reduce((best, cur, i) => cur.totalTax < scenarios[best].totalTax ? i : best, 0)

  return (
    <>
      {/* 입력 카드 한 장: 총 이전 금액 · 대상 자녀 수 · 증여 회차 (휴대폰 입력 줄이기 2026-12) */}
      <div className={`${s.card} ${s.inputCard}`}>
        <div className={s.sec}>
          <label className={s.cardLabel} htmlFor="inh-split-total">총 이전 금액</label>
          <div className={s.inputRow}>
            <input id="inh-split-total" className={s.numInput} type="text" inputMode="numeric"
              value={commaInput(total)}
              onChange={e => p.setTotalStr(parseAmount(e.target.value).toString())}
              placeholder="200,000,000" />
            <span className={s.unit}>원</span>
          </div>
          <div className={s.pills} role="group" aria-label="총 이전 금액 빠른 선택">
            {[100_000_000, 200_000_000, 500_000_000, 1_000_000_000].map(v => (
              <button key={v}
                aria-pressed={total === v}
                className={`${s.pill} ${total === v ? s.pillActive : ''}`}
                onClick={() => p.setTotalStr(v.toString())}>
                {formatShortKRW(v)}
              </button>
            ))}
          </div>
        </div>

        <div className={s.sec}>
          <div className={s.pairRow}>
            <div>
              <label className={s.subLabel} htmlFor="inh-split-children">대상 자녀 수</label>
              <select id="inh-split-children" className={s.selectInput} value={p.childCount}
                onChange={e => p.setChildCount(parseInt(e.target.value, 10))}>
                {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}명</option>)}
              </select>
            </div>
            <div>
              <div className={s.subLabel} id="inh-split-rounds-l">증여 회차<small>{P10}년마다 새 공제 한도</small></div>
              <div className={s.optionRow3} role="group" aria-labelledby="inh-split-rounds-l">
                {[1, 2, 3].map(n => (
                  <button key={n}
                    aria-pressed={p.rounds === n}
                    className={`${s.optionBtn} ${p.rounds === n ? s.optionActive : ''}`}
                    onClick={() => p.setRounds(n as 1 | 2 | 3)}>
                    {n === 1 ? '1회' : n === 2 ? '2회' : '3회'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 비교 표 */}
      <div className={s.card}>
        <span className={s.cardLabel}>분산 증여 시나리오 비교</span>
        <div className={`tableScroll ${s.heirsTableWrap}`}>
          <table className={s.heirsTable} style={{ minWidth: 560 }}>
            <thead>
              <tr>
                <th scope="col">방식</th>
                <th scope="col">총 증여세</th>
                <th scope="col">1인당 세금</th>
                <th scope="col">세후 수령</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map((sc, i) => {
                const isBest = i === bestIdx
                return (
                  <tr key={i} className={isBest ? s.totalRow : ''}>
                    <td>{sc.label}{isBest && ' ★ 최적'}<div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>{sc.description}</div></td>
                    <td style={{ color: sc.totalTax === 0 ? 'var(--emerald-600)' : 'var(--text)' }}>{formatShortKRW(sc.totalTax)}</td>
                    <td>{formatShortKRW(sc.perPerson)}</td>
                    <td style={{ color: 'var(--emerald-600)' }}>{formatShortKRW(total - sc.totalTax)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className={s.helperText} style={{ marginTop: 10 }}>
          {P10}년마다 성인 자녀 1인당 {manText(GIFT_DEDUCTION.adultDescendant)}원까지 비과세 증여 가능. 부와 모가 각자 증여해도 합산해 과세하므로 공제는 두 사람을 합쳐 {manText(GIFT_DEDUCTION.adultDescendant)}원입니다.
        </div>
      </div>

      <div className={s.infoBox}>
        <strong>분산 증여로 절세 효과를 시뮬레이션</strong>합니다. 같은 금액이라도 「누구에게」 「몇 명에게」 「몇 년에 걸쳐」에 따라 세금이 크게 달라집니다.
      </div>

      {/* 10년 주기 타임라인 */}
      <div className={s.card}>
        <span className={s.cardLabel}>{P10}년 주기 활용 — 30년 절세 계획</span>
        <div className={s.timelineWrap}>
          <div className={s.timelineLine} />
          <div className={s.timelineNodes}>
            {[
              { year: String(TL_START), label: '미성년 증여', amount: chipKRW(GIFT_DEDUCTION.minorDescendant) },
              { year: String(TL_START + P10), label: `+${P10}년 (미성년)`, amount: `+${chipKRW(GIFT_DEDUCTION.minorDescendant)}` },
              { year: String(TL_START + 2 * P10), label: '성인 후', amount: `+${chipKRW(GIFT_DEDUCTION.adultDescendant)}` },
              { year: String(TL_START + 3 * P10), label: `+${P10}년`, amount: `+${chipKRW(GIFT_DEDUCTION.adultDescendant)}` },
              { year: String(TL_START + 4 * P10), label: `+${P10}년`, amount: `+${chipKRW(GIFT_DEDUCTION.adultDescendant)}` },
            ].map((node, i) => (
              <div key={i} className={s.timelineNode}>
                <div className={s.timelineYear}>{node.year}</div>
                <div className={s.timelineDot} />
                <div className={s.timelineLabel}>{node.label}</div>
                <div className={s.timelineAmount}>{node.amount}</div>
              </div>
            ))}
          </div>
        </div>
        <div className={s.helperText}>
          ※ 자녀 1명·출생 직후 시작 기준. {P10}년 간격으로 5회({4 * P10}년) 활용하면 총 <strong style={{ color: 'var(--text)' }}>{chipKRW(2 * GIFT_DEDUCTION.minorDescendant + 3 * GIFT_DEDUCTION.adultDescendant)}</strong> 비과세 증여 가능 ({AGG}년 안에 다시 주면 앞선 증여와 합산).
          재산 변동·법령 개정·사망 시점 등 변수 다양하므로 장기 계획은 세무사 상담 권장.
        </div>
      </div>

      <div className={s.cautionBox}>
        <strong>주의 — 분산 증여 핵심 규칙:</strong>
        <ul>
          <li>같은 직계존속(부·모·조부모)은 합산 {chipKRW(GIFT_DEDUCTION.adultDescendant)} 한도 ({P10}년 단위)</li>
          <li>부와 모가 각자 증여해도 합산 과세 — 공제 합계 {chipKRW(GIFT_DEDUCTION.adultDescendant)} (상증법 §47②)</li>
          <li>조부모 → 손자녀 직접 증여는 {SKIP_PCT} 가산세 (세대생략)</li>
          <li>사망 {ADDBACK.heir}년 이내 상속인 증여는 상속세에 자동 합산</li>
          <li>{P10}년 주기는 「수증자 기준」 (받는 사람 기준)</li>
        </ul>
      </div>
    </>
  )
}

// ─────────── CompareTab ───────────
interface CompareTabProps {
  giftAmount: number
  giftRelation: Relation
  prevGift: number
  hasSpouse: boolean
  childCount: number
  parentsAlive: number
}

function CompareTab(p: CompareTabProps) {
  const giftResult = useMemo(
    () => calcGiftTax(p.giftAmount, p.giftRelation, p.prevGift),
    [p.giftAmount, p.giftRelation, p.prevGift],
  )
  const inheritResult = useMemo(
    () => calcInheritanceTax({
      totalAsset: p.giftAmount, priorGift: 0, funeral: 0, debt: 0,
      hasSpouse: p.hasSpouse, childCount: p.childCount, parentsAlive: p.parentsAlive,
    }),
    [p.giftAmount, p.hasSpouse, p.childCount, p.parentsAlive],
  )

  const giftAfter = p.giftAmount - giftResult.finalTax
  const inheritAfter = p.giftAmount - inheritResult.finalTax
  const giftBetter = giftResult.finalTax < inheritResult.finalTax
  const diff = Math.abs(giftResult.finalTax - inheritResult.finalTax)

  return (
    <>
      <ResultBand>
        <div className={`${s.hero} ${s.heroPurple} ui-receipt`} role="status">
          <div className={s.heroLead}>현재 입력값 기준</div>
          <div className={`${s.heroNum} ${s.heroNumPurple}`} style={{ fontSize: 'clamp(22px, 4vw, 38px)' }}>
            {giftBetter ? '증여' : inheritResult.finalTax === giftResult.finalTax ? '동일' : '상속'}
            {giftResult.finalTax !== inheritResult.finalTax && (giftBetter ? '가 유리' : '이 유리')}
          </div>
          <div className={s.heroSubAccent}>
            {diff === 0 ? '세금 부담이 동일합니다.' : `세금 차이 약 ${formatShortKRW(diff)}`}
          </div>
        </div>
      </ResultBand>

      <div className={s.compareGrid}>
        <div className={`${s.compareCard} ${s.compareGift}`}>
          <div className={s.compareLabel}>지금 증여</div>
          <div className={s.compareValue}>{formatShortKRW(giftResult.finalTax)}</div>
          <div className={s.compareSub}>세후 이전 금액 {formatShortKRW(giftAfter)}</div>
          {giftBetter && <span className={s.winnerBadge}>✓ 유리</span>}
        </div>
        <div className={`${s.compareCard} ${s.compareInherit}`}>
          <div className={s.compareLabel}>나중 상속</div>
          <div className={s.compareValue}>{formatShortKRW(inheritResult.finalTax)}</div>
          <div className={s.compareSub}>세후 이전 금액 {formatShortKRW(inheritAfter)}</div>
          {!giftBetter && inheritResult.finalTax !== giftResult.finalTax && <span className={s.winnerBadge}>✓ 유리</span>}
        </div>
      </div>

      <div className={s.explainCard}>
        <strong>같은 금액을 지금 증여 vs 나중에 상속할 때의 단순 비교</strong>.{' '}
        증여 금액 <strong style={{ color: 'var(--accent)' }}>{formatShortKRW(p.giftAmount)}</strong>를{' '}
        지금 <strong style={{ color: 'color-mix(in srgb, var(--cyan-600) 75%, var(--text))' }}>증여</strong>할 때 vs 같은 금액을 나중에 <strong style={{ color: 'color-mix(in srgb, var(--orange-600) 75%, var(--text))' }}>상속</strong>할 때.
        <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 6, lineHeight: 1.6 }}>
          ※ 「증여세 계산」 탭의 금액·관계·기존 증여액, 「상속세 계산」 탭의 배우자·자녀 구성만 반영합니다.
          상속 탭의 채무·장례비·금융재산·동거주택·배우자 실제 상속분 등 세부 공제는 이 비교에 반영되지 않습니다.
        </div>
      </div>

      <div className={s.explainCard}>
        <strong>왜 차이가 발생하나요?</strong>
        <ul>
          {p.hasSpouse && <li>배우자가 있어 상속 시 최소 {formatShortKRW(SPOUSE_INHERITANCE_DEDUCTION_MIN)}의 배우자 공제 적용 (최대 {chipKRW(SPOUSE_INHERITANCE_DEDUCTION_MAX)}).</li>}
          {p.giftAmount <= INHERITANCE_LUMP_SUM_DEDUCTION && <li>금액이 {chipKRW(INHERITANCE_LUMP_SUM_DEDUCTION)} 이하라 상속 일괄공제 범위 내 — 상속세 0원 가능.</li>}
          {p.childCount >= 2 && <li>자녀가 {p.childCount}명이라 분산 증여 시 각자 공제 한도({manText(GIFT_DEDUCTION.adultDescendant)})를 활용해 절세 효과.</li>}
          {p.prevGift > 0 && <li>{AGG}년 내 기존 증여액 {formatShortKRW(p.prevGift)}이 합산되어 증여세 부담 ↑.</li>}
          {p.giftAmount >= TOP_BRACKET.min && <li>{chipKRW(TOP_BRACKET.min)} 초과 구간은 양쪽 모두 {rateText(TOP_BRACKET.rate)} 최고세율 적용.</li>}
        </ul>
      </div>

      {/* 세율표 (참고) */}
      <div className={s.card}>
        <span className={s.cardLabel}>증여세·상속세 세율 (동일 누진 구조)</span>
        <div className={`tableScroll ${s.heirsTableWrap}`}>
          <table className={s.heirsTable} style={{ minWidth: 420 }}>
            <thead>
              <tr><th scope="col">과세표준</th><th scope="col">세율</th><th scope="col">누진공제</th></tr>
            </thead>
            <tbody>
              {TAX_BRACKETS.map((b, i) => (
                <tr key={i}>
                  <td>{i === 0 ? `${chipKRW(b.max)} 이하` : i === TAX_BRACKETS.length - 1 ? `${chipKRW(b.min)} 초과` : `${formatShortKRW(b.min)} 초과 ~ ${formatShortKRW(b.max)} 이하`}</td>
                  <td style={{ color: b.rate >= 0.4 ? 'var(--red-600)' : b.rate >= 0.3 ? 'var(--orange-600)' : 'var(--text)' }}>
                    {(b.rate * 100).toFixed(0)}%
                  </td>
                  <td>{formatShortKRW(b.deduction)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <WarnList items={[
        p.prevGift > 0 && `${AGG}년 내 증여 이력이 있어 합산.`,
        p.hasSpouse && `배우자 상속공제 적용 시 결과 크게 달라짐 (최대 ${chipKRW(SPOUSE_INHERITANCE_DEDUCTION_MAX)}).`,
        '본 비교는 단순 참고 — 실제 세무 의사결정은 세무사 상담 필수.',
      ].filter(Boolean) as string[]} />
    </>
  )
}

// ─────────── WarnList ───────────
function WarnList({ items }: { items: string[] }) {
  if (items.length === 0) return null
  return (
    <div className={s.warnList}>
      <ul>
        {items.map((it, i) => <li key={i}>{it}</li>)}
      </ul>
    </div>
  )
}

// ESLint warning 회피용 (사용 가능성 표시)
void getSpouseLegalShare
