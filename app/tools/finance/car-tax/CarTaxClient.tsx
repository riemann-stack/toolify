'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import s from './car-tax.module.css'
import {
  calcCarTax, REGIONS, CAR_TYPE_LABEL, FUEL_LABEL, EXEMPTION_LABEL,
  TAX_TABLE_NON_BUSINESS, TRANSFER_NOTE, savingTips, rulesBasisText, vehicleTaxYearAt,
  EXEMPTION_KEYS, CAR_TYPES, FUEL_TYPES, LIGHT_TAX_CAP,
  bondRateFor, carAgeFromYears, annualTaxAgeDiscount, dieselEnvFeeApplies, ACQUISITION_TAX_RATES,
  EV_TAX_CAP, EV_ANNUAL_TAX, EDU_TAX_RATE, BOND_DISCOUNT_RATE,
  pctText, PREPAY_PCT, PREPAY_INTEREST_PCT, EDU_TAX_PCT, AGE_DISCOUNT_STEPS, ENV_FEE_FREE_FROM_YEAR,
  type CarType, type FuelType, type RegionId, type Exemption,
} from './carTaxData'
import { carTaxPerCc, LIGHT_CAR_CC_UNDER } from '@/lib/krVehicleTax'
import ResultBand from '@/components/ResultBand'
import { todayStr } from '@/lib/date'

const STORAGE_KEY = 'youtil_car_tax_v1' // 규칙 외 키지만 개명 금지(저장값 유실)

/* 연비 입력 범위 (km/L) — 범위 밖·빈칸이면 유류세를 계산하지 않고 안내 */
const EFF_MIN = 3
const EFF_MAX = 40
const EFF_RE = /^\d+(\.\d+)?$/

/* 감면 자격 버튼의 짧은 이름 — 정식 이름(EXEMPTION_LABEL.name)과 내용은 버튼 아래 한 줄에 */
const EXEMPTION_CHIP: Record<Exemption, string> = {
  none: '해당 없음',
  two_child: '다자녀 2명',
  multi_child: '다자녀 3명+',
  disabled: '장애인',
  merit: '상이유공자',
}

const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === 'string' && (list as readonly string[]).includes(v)
const REGION_IDS = REGIONS.map(r => r.id)
const finiteIn = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

const noopSubscribe = () => () => {}

/** buildDate = 페이지 빌드 날짜(KST) — 서버 그림과 하이드레이션은 이 날짜, 마운트 뒤에는 기기 날짜로 과세연도를 정한다 */
export default function CarTaxClient({ buildDate }: { buildDate?: string }) {
  const asOf = useSyncExternalStore(noopSubscribe, todayStr, () => buildDate ?? todayStr())
  const taxYear = vehicleTaxYearAt(asOf)
  /* 차량 정보 */
  const [carPrice, setCarPrice] = useState(30_000_000)
  const [carType, setCarType] = useState<CarType>('normal')
  const [fuelType, setFuelType] = useState<FuelType>('gasoline')
  const [cc, setCc] = useState(1999)
  const [yearsSinceReg, setYearsSinceReg] = useState(0)
  const [regionId, setRegionId] = useState<RegionId>('seoul')

  /* 운행 */
  const [monthlyKm, setMonthlyKm] = useState(1500)
  const [effStr, setEffStr] = useState('12')  // 연비 — 자유 입력(빈칸 허용)
  const effNum = parseFloat(effStr)
  const effValid = Number.isFinite(effNum) && effNum >= EFF_MIN
  // 빈칸·범위 미만이면 0 → calcCarTax가 유류세를 0으로 두고 화면에 입력 안내 (1km/L로 폭증하던 문제 방지)
  const efficiencyKmL = effValid ? Math.min(EFF_MAX, effNum) : 0

  /* 옵션 */
  const [prepay, setPrepay] = useState(true)
  const [exemption, setExemption] = useState<Exemption>('none')
  const [yearsToHold, setYearsToHold] = useState(5)

  /* 차종 변경 시 연료타입 자동 조정 — carType이 다른 state(fuelType/cc)의 규칙적 제약을
   *  강제하는 패턴이라 effect로 동기화. 사용자 명시 선택을 덮어쓰지 않게 carType만 의존성으로. */
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (carType === 'ev' && fuelType !== 'electric') {
      setFuelType('electric')
      setCc(0)
    }
    if (carType === 'hybrid' && fuelType !== 'hybrid') {
      setFuelType('hybrid')
    }
    if (carType === 'light' && cc > LIGHT_CAR_CC_UNDER) setCc(998)
    // 전기·수소에서 다른 차종으로 돌아오면(또는 저장값이 모순이면) 연료·배기량 복원 — 0cc·전기로 남아 자동차세 0원이 되던 문제
    if (carType !== 'ev' && fuelType === 'electric') {
      setFuelType(carType === 'hybrid' ? 'hybrid' : 'gasoline')
      if (cc === 0) setCc(carType === 'light' ? 998 : 1999)
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [carType, fuelType, cc])

  /* localStorage — 마운트 후 1회 복원, 하이드레이션 안전 패턴(의도됨) */
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const j: unknown = JSON.parse(raw)
      if (!j || typeof j !== 'object' || Array.isArray(j)) return
      const o = j as Record<string, unknown>
      if (finiteIn(o.carPrice, 0, 10_000_000_000)) setCarPrice(Math.round(o.carPrice))
      if (isOneOf(CAR_TYPES, o.carType)) setCarType(o.carType)
      if (isOneOf(FUEL_TYPES, o.fuelType)) setFuelType(o.fuelType)
      if (finiteIn(o.cc, 0, 10_000)) setCc(Math.round(o.cc))
      if (finiteIn(o.yearsSinceReg, 0, 20)) setYearsSinceReg(Math.round(o.yearsSinceReg))
      if (isOneOf(REGION_IDS, o.regionId)) setRegionId(o.regionId)
      if (finiteIn(o.monthlyKm, 0, 10_000)) setMonthlyKm(Math.round(o.monthlyKm))
      // 연비: 원문 문자열(effStr) 우선, 구버전 숫자(efficiencyKmL) 호환 — 1(구버전 빈칸 폴백값)은 버린다
      if (typeof o.effStr === 'string' && (o.effStr === '' || EFF_RE.test(o.effStr))) setEffStr(o.effStr)
      else if (finiteIn(o.efficiencyKmL, EFF_MIN, EFF_MAX)) setEffStr(String(o.efficiencyKmL))
      if (typeof o.prepay === 'boolean') setPrepay(o.prepay)
      if (isOneOf(EXEMPTION_KEYS, o.exemption)) setExemption(o.exemption)
      if (isOneOf(['1', '3', '5', '7', '10'] as const, String(o.yearsToHold))) setYearsToHold(Number(o.yearsToHold))
    } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        carPrice, carType, fuelType, cc, yearsSinceReg, regionId,
        monthlyKm, effStr, prepay, exemption, yearsToHold,
      }))
    } catch {}
  }, [carPrice, carType, fuelType, cc, yearsSinceReg, regionId,
      monthlyKm, effStr, prepay, exemption, yearsToHold])

  /* 계산 */
  const result = useMemo(() => calcCarTax({
    carPrice, carType, fuelType, cc, yearsSinceReg, regionId,
    monthlyKm, efficiencyKmL, prepay, exemption, yearsToHold,
  }, taxYear), [carPrice, carType, fuelType, cc, yearsSinceReg, regionId,
      monthlyKm, efficiencyKmL, prepay, exemption, yearsToHold, taxYear])

  const fmt = (n: number) => n.toLocaleString('ko-KR')
  const fmtMan = (n: number) => `${Math.round(n / 10000).toLocaleString('ko-KR')}만 원`

  const carAgeNow = carAgeFromYears(yearsSinceReg)               // 올해 차령 (등록한 해 = 1)
  // 차령 경감은 비영업용 승용(배기량 과세)만 — 전기차·영업용은 없다(지방세법 §127①2호, calcCarTax와 같은 조건)
  const ageDiscountPct = carType === 'ev' || carType === 'business' ? 0 : Math.round(annualTaxAgeDiscount(carAgeNow) * 100)
  const regYear = taxYear - yearsSinceReg
  const bondRate = bondRateFor(regionId, cc, carType)
  const showEffHint = fuelType !== 'electric' && !effValid

  return (
    <div className={s.wrap}>
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/finance/car-cost',  label: '자동차 유지비 계산기' },
          { href: '/tools/finance/loan',      label: '대출이자 계산기' },
          { href: '/tools/finance/4-insurance', label: '4대보험 계산기' },
        ]}
        sources={[
          { label: '위택스(지방세)', href: 'https://www.wetax.go.kr' },
          { label: '국세청 홈택스', href: 'https://hometax.go.kr' },
        ]}
      >
        {rulesBasisText(taxYear)} 자동차 세제 + 시장 평균 유류세. 친환경차 감면·다자녀 등 제도는 매년 일부 변경 — 등록 직전 정부24·홈택스 확인.
      </Disclaimer>

      {/* ── 입력 — 차량·운행·옵션을 카드 하나에, 구분선으로 나눔 (휴대폰 입력 줄이기 2026-12) ── */}
      <div className={s.card}>
        <div className={s.cardLabel}>1. 차량 정보</div>

        <div className={s.field}>
          <label htmlFor="car-tax-price">차량 가격 (출고가)</label>
          <div className={s.priceRow}>
            <input id="car-tax-price" type="text" inputMode="numeric"
              className={s.numInput}
              placeholder="30,000,000"
              value={carPrice ? carPrice.toLocaleString('ko-KR') : ''}
              onChange={e => {
                const digits = e.target.value.replace(/[^\d]/g, '')
                setCarPrice(digits ? parseInt(digits, 10) : 0)
              }} />
            <span className={s.unit}>원</span>
            {carPrice > 0 && <span className={s.priceLabel}>{fmtMan(carPrice)}</span>}
          </div>
        </div>

        <div className={s.subLabel} id="car-tax-type-label" style={{ marginTop: 12 }}>차종</div>
        <div className={s.typeGrid} role="group" aria-labelledby="car-tax-type-label">
          {(Object.keys(CAR_TYPE_LABEL) as CarType[]).map(t => (
            <button key={t} type="button"
              aria-pressed={carType === t}
              className={`${s.typeBtn} ${carType === t ? s.typeActive : ''}`}
              onClick={() => setCarType(t)}>
              {CAR_TYPE_LABEL[t]}
            </button>
          ))}
        </div>

        <div className={s.grid2} style={{ marginTop: 12 }}>
          <div className={s.field}>
            <label htmlFor="car-tax-f2">연료</label>
            <select id="car-tax-f2" className={s.select}
              value={fuelType}
              onChange={e => { if (isOneOf(FUEL_TYPES, e.target.value)) setFuelType(e.target.value) }}
              disabled={carType === 'ev'}
            >
              {FUEL_TYPES.map(f => (
                <option key={f} value={f} disabled={f === 'electric' && carType !== 'ev'}>{FUEL_LABEL[f]}</option>
              ))}
            </select>
          </div>
          <div className={s.field}>
            <label htmlFor="car-tax-cc">{carType === 'ev' ? '배기량 — 전기차 무관' : '배기량 (cc)'}</label>
            <input id="car-tax-cc" type="number" inputMode="numeric"
              className={s.numInput}
              value={cc}
              disabled={carType === 'ev'}
              min={0} max={5000} step={1}
              onChange={e => setCc(parseInt(e.target.value) || 0)} />
          </div>
        </div>

        <div className={s.grid2} style={{ marginTop: 12 }}>
          <div className={s.field}>
            <label htmlFor="car-tax-f4">최초 등록 후 경과 년수</label>
            <input id="car-tax-f4" type="number" inputMode="numeric"
              className={s.numInput}
              value={yearsSinceReg} min={0} max={20} step={1}
              aria-describedby="car-tax-age-hint"
              onChange={e => setYearsSinceReg(Math.min(20, Math.max(0, parseInt(e.target.value) || 0)))} />
          </div>
          <div className={s.field}>
            <label htmlFor="car-tax-f5">거주 지역</label>
            <select id="car-tax-f5" className={s.select}
              value={regionId}
              onChange={e => { if (isOneOf(REGION_IDS, e.target.value)) setRegionId(e.target.value) }}>
              {REGIONS.map(r => (
                <option key={r.id} value={r.id}>
                  {r.name} (공채 {(bondRateFor(r.id, cc, carType) * 100).toFixed(0)}%)
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className={s.fieldHint} id="car-tax-age-hint">
          {regYear}년 등록 · 올해 차령 {carAgeNow}년 → {ageDiscountPct === 0 ? '자동차세 경감 없음' : `자동차세 ${ageDiscountPct}% 경감`}
        </p>

        {/* 2. 운행 정보 (유류세용) */}
        <div className={s.sec}>
          <div className={s.cardLabel}>2. 운행 정보 — 유류세 추정용</div>
          <div className={s.grid2}>
            <div className={s.field}>
              <label htmlFor="car-tax-distance">월 주행거리</label>
              <div className={s.priceRow}>
                <input id="car-tax-distance" type="number" inputMode="numeric"
                  className={s.numInput}
                  value={monthlyKm} min={0} max={5000} step={100}
                  onChange={e => setMonthlyKm(parseInt(e.target.value) || 0)} />
                <span className={s.unit}>km</span>
              </div>
            </div>
            <div className={s.field}>
              <label htmlFor="car-tax-f7">연비 ({fuelType === 'electric' ? 'km/kWh' : 'km/L'})</label>
              <input id="car-tax-f7" type="text" inputMode="decimal"
                className={s.numInput}
                placeholder="12"
                value={fuelType === 'electric' ? '' : effStr}
                disabled={fuelType === 'electric'}
                onChange={e => setEffStr(e.target.value.replace(/[^\d.]/g, ''))} />
              {showEffHint && (
                <div className={s.fieldHint}>연비를 {EFF_MIN}~{EFF_MAX}km/L로 입력하면 유류세가 추정됩니다.</div>
              )}
            </div>
          </div>
          <p className={s.fieldHint}>
            {fuelType === 'electric' ? '전기차는 유류세 면제' : '평균 휘발유 12 · 디젤 14 · 하이브리드 18km/L'}
          </p>
        </div>

        {/* 3. 옵션 */}
        <div className={s.sec}>
          <div className={s.cardLabel}>3. 옵션</div>

          <div className={s.subLabel} id="car-tax-ex-label">감면 자격</div>
          <div className={s.exemptionGrid} role="group" aria-labelledby="car-tax-ex-label">
            {EXEMPTION_KEYS.map(k => (
              <button key={k} type="button"
                aria-pressed={exemption === k}
                className={`${s.exemptionBtn} ${exemption === k ? s.exemptionActive : ''}`}
                onClick={() => setExemption(k)}>
                {EXEMPTION_CHIP[k]}
              </button>
            ))}
          </div>
          {/* 고른 감면의 정식 이름·내용 한 줄 (예전: 버튼마다 이름+설명 두세 줄) */}
          <p className={s.optDesc}>
            <strong>{EXEMPTION_LABEL[exemption].name}</strong> · {EXEMPTION_LABEL[exemption].desc}
          </p>

          <div className={s.toggleRow}>
            <label className={s.toggleLabel}>
              <input type="checkbox" checked={prepay} onChange={e => setPrepay(e.target.checked)} />
              <span>자동차세 1월 연납 할인 적용 (약 {PREPAY_PCT} ↓)</span>
            </label>
          </div>

          <div className={s.field} style={{ marginTop: 8 }}>
            <span className={s.subLabel} id="car-tax-hold-label">보유 시뮬레이션 기간</span>
            <div className={s.holdRow} role="group" aria-labelledby="car-tax-hold-label">
              {[1, 3, 5, 7, 10].map(y => (
                <button key={y} type="button"
                  aria-pressed={yearsToHold === y}
                  className={`${s.holdBtn} ${yearsToHold === y ? s.holdActive : ''}`}
                  onClick={() => setYearsToHold(y)}>
                  {y}년
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* ── 메인 히어로 ── */}
      <ResultBand>
        <div className={`${s.heroCard} ui-receipt`} role="status">
          <div className={s.heroLabel}>
            {yearsToHold}년 보유 시 총 세금
            {exemption !== 'none' && result.exemptionSaved > 0 &&
              ` · 감면 ${fmtMan(result.exemptionSaved)} 절감`}
          </div>
          <div className={s.heroRow}>
            <span className={s.heroNum}>
              <RollingNumber value={fmtMan(result.totalForPeriod)} />
            </span>
          </div>
          <div className={s.heroSub}>
            취득 {fmtMan(result.initialTotal)} + 매년 약 {fmtMan(result.annualTotal)}
          </div>
        </div>
      </ResultBand>

      {/* ── 취득 시 세금 ── */}
      <div className={s.card}>
        <div className={s.cardLabel}>취득 시점 세금</div>
        <ul className={s.taxList}>
          <li className={s.taxItem}>
            <div>
              <strong>취득세</strong>
              <span className={s.taxSub}>
                {(ACQUISITION_TAX_RATES[carType] * 100).toFixed(0)}%
                {carType === 'ev' && ` (${EV_TAX_CAP / 10_000}만원 한도 면제)`}
                {carType === 'light' && ` (${LIGHT_TAX_CAP / 10_000}만원 한도 면제)`}
                {exemption !== 'none' && ' (감면 자격 · 중복 시 큰 감면 하나만)'}
              </span>
            </div>
            <span className={s.taxVal}>{fmt(result.acquisitionTax)}원</span>
          </li>
          <li className={s.taxItem}>
            <div>
              <strong>공채 매입 실비</strong>
              <span className={s.taxSub}>
                {bondRate === 0
                  ? (carType === 'light' ? '경차 — 공채 매입 면제' : `${LIGHT_CAR_CC_UNDER.toLocaleString('ko-KR')}cc 미만 — 공채 매입 면제`)
                  : `${REGIONS.find(r => r.id === regionId)?.name} ${(bondRate * 100).toFixed(0)}% 매입 후 즉시 매도 (할인율 ${pctText(BOND_DISCOUNT_RATE)})${carType === 'ev' || carType === 'hybrid' ? ' · 친환경차 채권 감면 미반영' : ''}`}
              </span>
            </div>
            <span className={s.taxVal}>{fmt(result.bondCost)}원</span>
          </li>
          <li className={s.taxItem}>
            <div>
              <strong>번호판·등록 수수료</strong>
              <span className={s.taxSub}>일반 발급 기준</span>
            </div>
            <span className={s.taxVal}>{fmt(result.registrationFee)}원</span>
          </li>
          <li className={`${s.taxItem} ${s.taxTotal}`}>
            <div><strong>합계</strong></div>
            <span className={s.taxVal}>{fmt(result.initialTotal)}원</span>
          </li>
        </ul>
      </div>

      {/* ── 연간 세금 ── */}
      <div className={s.card}>
        <div className={s.cardLabel}>연간 세금 (현재 시점)</div>
        <ul className={s.taxList}>
          <li className={s.taxItem}>
            <div>
              <strong>자동차세 본세</strong>
              <span className={s.taxSub}>
                {exemption === 'disabled' || exemption === 'merit'
                  ? '장애인·상이 국가유공자 — 자동차세 면제'
                  : carType === 'ev' ? `전기차 정액 ${EV_ANNUAL_TAX / 10_000}만원 (본세)`
                  : carType === 'business' ? `${cc}cc × ${carTaxPerCc(cc, true)}원/cc (영업용)`
                  : `${cc}cc × ${carTaxPerCc(cc, false)}원/cc`}
                {exemption !== 'disabled' && exemption !== 'merit' && carType !== 'ev' && ageDiscountPct > 0 && ` · 차령 ${carAgeNow}년 ${ageDiscountPct}% 경감`}
                {exemption !== 'disabled' && exemption !== 'merit' && prepay && ` · 연납 약 ${PREPAY_PCT} 추가 할인`}
              </span>
            </div>
            <span className={s.taxVal}>{fmt(result.annualCarTax)}원</span>
          </li>
          <li className={s.taxItem}>
            <div>
              <strong>지방교육세</strong>
              <span className={s.taxSub}>{carType === 'business' ? '영업용 — 지방교육세 없음 (비영업용 승용만 과세)' : `자동차세 × ${EDU_TAX_PCT}`}</span>
            </div>
            <span className={s.taxVal}>{fmt(result.annualEduTax)}원</span>
          </li>
          {result.annualEnvFee > 0 && (
            <li className={s.taxItem}>
              <div>
                <strong>환경개선부담금</strong>
                <span className={s.taxSub}>유로4 이하 경유차({regYear}년 등록) · 배기량별 추정액 (연 2회 부과 합산)</span>
              </div>
              <span className={s.taxVal}>{fmt(result.annualEnvFee)}원</span>
            </li>
          )}
          {fuelType === 'diesel' && !dieselEnvFeeApplies(fuelType, regYear) && (
            <li className={s.taxItem}>
              <div>
                <strong>환경개선부담금</strong>
                <span className={s.taxSub}>{ENV_FEE_FREE_FROM_YEAR}년 이후 등록 경유차(유로5·6 추정)는 부과 대상이 아닙니다</span>
              </div>
              <span className={s.taxVal}>0원</span>
            </li>
          )}
          {result.annualFuelTax > 0 && (
            <li className={s.taxItem}>
              <div>
                <strong>유류세 (추정)</strong>
                <span className={s.taxSub}>
                  연 {fmt(monthlyKm * 12)}km · 연비 {efficiencyKmL}km/L · {FUEL_LABEL[fuelType]}
                </span>
              </div>
              <span className={s.taxVal}>{fmt(result.annualFuelTax)}원</span>
            </li>
          )}
          <li className={`${s.taxItem} ${s.taxTotal}`}>
            <div><strong>연 합계</strong></div>
            <span className={s.taxVal}>{fmt(result.annualTotal)}원</span>
          </li>
        </ul>
      </div>

      {/* ── 연도별 누적 ── */}
      <div className={s.card}>
        <div className={s.cardLabel}>{yearsToHold}년간 연도별 누적</div>
        <div className={`${s.tableWrap} tableScroll`}>
          <table className={s.yearlyTable}>
            <thead>
              <tr>
                <th scope="col">경과</th>
                <th scope="col">자동차세</th>
                <th scope="col">지방교육세</th>
                {result.annualEnvFee > 0 && <th scope="col">환경부담금</th>}
                {result.annualFuelTax > 0 && <th scope="col">유류세</th>}
                <th scope="col">연 합계</th>
                <th scope="col">누적</th>
              </tr>
            </thead>
            <tbody>
              <tr className={s.initialRow}>
                <td>취득</td>
                <td colSpan={2 + (result.annualEnvFee > 0 ? 1 : 0) + (result.annualFuelTax > 0 ? 1 : 0)}>
                  취득세 + 공채 + 등록비
                </td>
                <td>{fmt(result.initialTotal)}</td>
                <td><strong>{fmt(result.initialTotal)}</strong></td>
              </tr>
              {result.yearlyBreakdown.map(y => (
                <tr key={y.year}>
                  <td>{y.year}년차</td>
                  <td>{fmt(y.carTax)}</td>
                  <td>{fmt(y.eduTax)}</td>
                  {result.annualEnvFee > 0 && <td>{fmt(y.envFee)}</td>}
                  {result.annualFuelTax > 0 && <td>{fmt(y.fuelTax)}</td>}
                  <td>{fmt(y.total)}</td>
                  <td><strong>{fmt(y.cumulative)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── 자동차세 단가표 (가이드) ── */}
      <div className={s.card}>
        <div className={s.cardLabel}>자동차세 단가 (비영업용 cc당)</div>
        <ul className={s.tipList}>
          {TAX_TABLE_NON_BUSINESS.map((t, i) => (
            <li key={i}>
              <strong>{t.range}</strong> — {t.perCC}원/cc · {t.example}
            </li>
          ))}
          <li><strong>전기·수소차</strong> — 본세 {EV_ANNUAL_TAX.toLocaleString('ko-KR')}원 + 교육세 = {EV_ANNUAL_TAX * (1 + EDU_TAX_RATE) / 10_000}만원/년 (배기량 무관·차령 경감 없음)</li>
          <li><strong>차령 경감</strong> — 차령(등록한 해 = 1년) {AGE_DISCOUNT_STEPS} 최대 (내연기관만)</li>
          <li><strong>연납 할인</strong> — 1월 일괄 납부 시 약 {PREPAY_PCT} 추가 할인 (남은 일수만큼 연 {PREPAY_INTEREST_PCT} 이자 공제)</li>
        </ul>
      </div>

      {/* ── 양도·폐차 안내 ── */}
      <div className={s.card}>
        <div className={s.cardLabel}>{TRANSFER_NOTE.title}</div>
        <ul className={s.tipList}>
          {TRANSFER_NOTE.points.map((p, i) => <li key={i}>{p}</li>)}
        </ul>
      </div>

      {/* ── 절세 팁 ── */}
      <div className={s.tipCard}>
        <div className={s.cardLabel}>자동차 세금 절세 팁</div>
        <ul className={s.tipList}>
          {savingTips(asOf).map((t, i) => (
            <li key={i}><strong>{t.title}</strong> — {t.detail}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
