'use client'

import Link from 'next/link'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import {
  minHourlyWageFor, previousPensionBase, pensionBasePeriodLabel,
  WORKERS_COMP_COMMUTE_PERMILLE, WAGE_CLAIM_LEVY_PERMILLE, workersCompFor,
  INSURANCE_RATES, insuranceRatesFor, PENSION_RATE_LAW, PENSION_BASE_START_MONTH, UNEMP_EXTRA_HEADCOUNT, UNEMP_RATE_PROPOSAL,
  DURUNURI_WORKERS_BELOW, durunuriFor, type InsuranceRateYear,
} from '@/lib/krInsuranceRates'
import { HUMAN_SERVICE_WITHHOLDING_CHANGE, LOCAL_INCOME_TAX_RATIO, NONTAX_MEAL_MONTHLY, humanServiceWithholdingRateAt } from '@/lib/krIncomeTax'
import {
  INSURANCE_MIN_MONTHLY_HOURS, UNEMP_LONG_TERM_MONTHS, WEEKLY_HOLIDAY_MIN_HOURS, DAILY_WORKER_COVERAGE, EI_INCOME_BASIS, weeklyHolidayHours,
} from '@/lib/krHourlyPay'
import { todayStr, yearOf } from '@/lib/date'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { calc4Insurance, pensionBaseForYear, yearViewLabel, PART_TIME_WEEKS_PER_MONTH, UI_BENEFIT_DAYS_RANGE } from './fourInsuranceUtils'
import s from './four-insurance.module.css'
import ResultBand from '@/components/ResultBand'

// ─────────────────────────────────────────────
// 유틸
// ─────────────────────────────────────────────
const parseComma = (v: string): number => {
  const x = parseFloat(v.replace(/,/g, ''))
  return Number.isFinite(x) ? x : 0
}
const fmt = (v: number, dp = 0): string =>
  v.toLocaleString('ko-KR', { minimumFractionDigits: dp, maximumFractionDigits: dp })
const fmtKRW = (v: number): string => `${Math.round(v).toLocaleString('ko-KR')}원`
/* 프리랜서(인적용역 사업소득) 원천징수 — 고른 연도 지급분 세율(lib/krIncomeTax 지급일 기준, 소득세법 §129①3호).
   2026년까지 3% + 지방소득세 0.3%, 2027.1.1 지급분부터 2% + 0.2% (2026년 세법 개정) */
const tidy6 = (r: number) => Math.round(r * 1e6) / 1e6
const withholdingFor = (year: number) => {
  const tax = humanServiceWithholdingRateAt(year)
  const local = tidy6(tax * LOCAL_INCOME_TAX_RATIO)
  return { tax, local, total: tidy6(tax + local) }
}
const pctOf = (r: number, d = 1) => `${+(r * 100).toFixed(d)}%`
const W_CHANGE_YEAR = Number(HUMAN_SERVICE_WITHHOLDING_CHANGE.from.slice(0, 4))
const W_NEXT = withholdingFor(W_CHANGE_YEAR)
const fmtComma = (v: string): string => {
  const num = v.replace(/[^\d]/g, '')
  if (!num) return ''
  return parseInt(num, 10).toLocaleString('ko-KR')
}

/** 금액 글자 — 만원 단위(270만), 1억 이상은 억(6억 — 두루누리 재산 기준) */
const man = (v: number): string => v >= 100_000_000
  ? `${Math.floor(v / 100_000_000)}억${v % 100_000_000 ? ` ${(v % 100_000_000 / 10_000).toLocaleString('ko-KR')}만` : ''}`
  : `${(v / 10_000).toLocaleString('ko-KR')}만`
const r4 = (n: number) => Math.round(n * 1e4) / 1e4

/* 적용 연도 — 요율표(lib/krInsuranceRates)에 있는 해. 기본값은 기준일이 속한 해(1월 1일에 저절로 넘어간다),
   버튼은 기본 연도의 앞 해부터(다음 해 요율이 이미 표에 있으면 그 해까지) */
const RATE_YEARS = (Object.keys(INSURANCE_RATES).map(Number) as InsuranceRateYear[]).sort((a, b) => a - b)
const isRateYear = (y: number): y is InsuranceRateYear => (RATE_YEARS as number[]).includes(y)
/* 고용안정·직업능력개발 요율 구간의 상시근로자 수 (150인 · 1,000인) — lib 시행령 §12①1호 */
const HC = UNEMP_EXTRA_HEADCOUNT

// ─────────────────────────────────────────────
// 기준일 — 국민연금 기준소득월액 상·하한(매년 7월 개정) 구간 선택용
// SSG(빌드)와 hydration 첫 렌더는 page.tsx가 빌드 때 넘긴 날짜(buildDate)를 같이 쓰고(불일치 없음),
// hydration 직후 기기 날짜(todayStr)로 다시 렌더한다 → 7월 1일 전 빌드·후 방문이어도 값이 맞다.
// ─────────────────────────────────────────────
const noopSubscribe = () => () => {}
function useAsOfDate(buildDate: string): string {
  return useSyncExternalStore(noopSubscribe, todayStr, () => buildDate)
}

// 산재보험 업종 — 요율 단일 소스 lib/krInsuranceRates (고시 천분율 ‰ → 화면 % = ÷10). 그 해 고시 전이면 앞 해 고시 요율
type IndustryOption = { key: string; name: string; rate: number } // rate: %
const industryOptions = (year: number): IndustryOption[] => [
  ...workersCompFor(year).industries.map(i => ({ key: i.key, name: i.name, rate: i.permille / 10 })),
  { key: 'custom', name: '직접 입력', rate: 0.5 },
]
// 전 업종 공통 가산: 출퇴근재해 0.06% + 임금채권부담금 0.06%
const WORKERS_EXTRA_RATE = (WORKERS_COMP_COMMUTE_PERMILLE + WAGE_CLAIM_LEVY_PERMILLE) / 10

/* 요율 변경 안내 한 줄 — 앞 해와 같으면 '동결' */
const rateChange = (from: number, to: number, unit: '%p' | '%') => {
  if (from === to) return '동결'
  const d = unit === '%p' ? r4(to - from) : +((to / from - 1) * 100).toFixed(1)
  return `${Math.abs(d)}${unit} ${d > 0 ? '↑' : '↓'}`
}
/* 요율 '앞 해 → 올해' — 같으면 한 번만('7.19%' — '7.19% → 7.19%'로 쓰지 않는다) */
const rateSpan = (from: number, to: number) => (from === to ? `${to}%` : `${from}% → ${to}%`)

// 핵심 계산: ./fourInsuranceUtils.ts (calc4Insurance — 골든 테스트 대상)

// ─────────────────────────────────────────────
// 컴포넌트
// ─────────────────────────────────────────────
export default function FourInsuranceClient({ buildDate }: { buildDate?: string }) {
  const [tab, setTab] = useState<'employee' | 'employer' | 'partTime' | 'freelance'>('employee')
  const asOf = useAsOfDate(buildDate ?? todayStr())
  // 고른 연도 — 고르기 전에는 기준일이 속한 해(표에 없으면 가장 가까운 해)
  const defaultYear = insuranceRatesFor(yearOf(asOf)).year
  const [yearSel, setYear] = useState<InsuranceRateYear | null>(null)
  const year: InsuranceRateYear = yearSel ?? defaultYear
  const yearOptions = RATE_YEARS.filter(y => y >= defaultYear - 1 || y === year)
  const prevRates = isRateYear(year - 1) ? INSURANCE_RATES[year - 1 as InsuranceRateYear] : null
  const curRates = INSURANCE_RATES[year]
  const wc = workersCompFor(year)
  const duru = durunuriFor(asOf)
  const minWage = minHourlyWageFor(year)
  /* 2027년부터 고용보험 적용 제외가 근로시간이 아니라 소득 기준(고용보험법 §10①2호 개정, 금액은 시행령 개정 전) */
  const eiIncomeBasis = year >= EI_INCOME_BASIS.sinceYear
  const unempProposal = year === UNEMP_RATE_PROPOSAL.year && curRates.unemp.employee !== UNEMP_RATE_PROPOSAL.employee
  const { pensionPeriod, pensionPrev, pensionLabel, viewLabel } = useMemo(() => {
    const p = pensionBaseForYear(year, asOf)
    return {
      pensionPeriod: p,
      pensionPrev: previousPensionBase(p),
      pensionLabel: pensionBasePeriodLabel(p),   // 상·하한 고시 적용기간 (7월~익년 6월)
      viewLabel: yearViewLabel(year, p),         // 선택 연도 요율과 함께 쓰이는 기간 (예: 2025년 7~12월)
    }
  }, [year, asOf])

  // ── TAB 1 ─
  const [salary, setSalary] = useState<string>('3,000,000')
  const [taxFree, setTaxFree] = useState<string>('200,000')

  // ── TAB 2 ─
  const [empSalary, setEmpSalary] = useState<string>('3,000,000')
  const [empTaxFree, setEmpTaxFree] = useState<string>('200,000')
  const [headCount, setHeadCount] = useState<string>('1')
  const [companySize, setCompanySize] = useState<'under150' | 'under1000' | 'over1000'>('under150')
  const [industry, setIndustry] = useState<string>('finance')
  const [customWorkersRate, setCustomWorkersRate] = useState<string>('0.5')
  const [bonus, setBonus] = useState<string>('0')

  // ── TAB 3 ─ — 시급을 고치기 전에는 고른 연도의 최저시급
  const [hourlyWageSel, setHourlyWage] = useState<string | null>(null)
  const hourlyWage = hourlyWageSel ?? minWage.toString()
  const [weekHours, setWeekHours] = useState<number>(20)

  // ── TAB 4 ─
  const [flAmount, setFlAmount] = useState<string>('3,000,000')
  const [flTaxFree, setFlTaxFree] = useState<string>('200,000')

  // ── COPY ─
  const [copied, setCopied] = useState<boolean>(false)

  // ─────────────────────────────────────────────
  // TAB 1 계산
  // ─────────────────────────────────────────────
  const empCalc = useMemo(() => calc4Insurance({
    monthlySalary: parseComma(salary),
    taxFreeAmount: parseComma(taxFree),
    workersCompRate: 0,
    companySize: 'under150',
    year,
    pensionPeriod,
  }), [salary, taxFree, year, pensionPeriod])

  // ─────────────────────────────────────────────
  // TAB 2 계산
  // ─────────────────────────────────────────────
  const industries = industryOptions(year)
  const selectedIndustry = industries.find(i => i.key === industry) ?? industries[0]
  const effectiveWorkersRate = industry === 'custom'
    ? Math.min(50, Math.max(0, parseFloat(customWorkersRate) || 0))
    : selectedIndustry.rate
  // 추가 부담금: 출퇴근재해 0.06% + 임금채권부담금 0.06%
  const totalWorkersRate = effectiveWorkersRate + WORKERS_EXTRA_RATE

  const employerCalc = useMemo(() => calc4Insurance({
    monthlySalary: parseComma(empSalary),
    taxFreeAmount: parseComma(empTaxFree),
    workersCompRate: totalWorkersRate,
    companySize,
    year,
    pensionPeriod,
  }), [empSalary, empTaxFree, totalWorkersRate, companySize, year, pensionPeriod])

  const headN = Math.max(1, parseInt(headCount, 10) || 1)
  const annualPerEmployee = employerCalc.companyTotalCost * 12 + parseComma(bonus)
  const annualTotal = annualPerEmployee * headN

  // 두루누리 자격 — 보수 기준은 고시(lib DURUNURI, 2027-12-31까지)
  const isDuruEligible = useMemo(() => {
    const monthly = parseComma(empSalary)
    return monthly < duru.rule.payBelow && headN < DURUNURI_WORKERS_BELOW
  }, [empSalary, headN, duru])

  // ─────────────────────────────────────────────
  // TAB 3 계산
  // ─────────────────────────────────────────────
  const partTimeCalc = useMemo(() => {
    const hourly = parseComma(hourlyWage)
    const monthlyHours = weekHours * PART_TIME_WEEKS_PER_MONTH
    const weeklyExtra = hourly * weeklyHolidayHours(weekHours) // 주휴수당 단순화 (개근 가정 — 주 15시간 미만이면 0)
    const monthlyExtra = weeklyExtra * PART_TIME_WEEKS_PER_MONTH
    const monthlyBase = hourly * monthlyHours
    const monthlySalary = monthlyBase + monthlyExtra

    // 의무 가입 여부 — 국민·건강·고용보험은 월 60시간 이상이면 적용(주 15시간은 주휴수당 기준)
    const isOver60h = monthlyHours >= INSURANCE_MIN_MONTHLY_HOURS
    const isOver15h = weekHours >= WEEKLY_HOLIDAY_MIN_HOURS

    const calc = calc4Insurance({
      monthlySalary,
      taxFreeAmount: 0,
      workersCompRate: 0,
      companySize: 'under150',
      year,
      pensionPeriod,
    })
    // 월 60시간 미만이면 국민·건강(·2026년까지 고용) 가입 의무가 없다 (산재는 사업주 부담).
    // 2027년부터 고용보험은 소득 기준 — 금액이 정해지지 않아 알바 급여 계산기(lib insuranceCoverage)처럼 적용으로 가정
    const employeeDeduction = isOver60h ? calc.employeeTotal : (eiIncomeBasis ? calc.unempEmp : 0)

    return {
      monthlySalary, monthlyHours, weeklyExtra: monthlyExtra,
      isOver60h, isOver15h,
      withCoverage: {
        gross: monthlySalary,
        deduction: employeeDeduction,
        net: monthlySalary - employeeDeduction,
      },
      withoutCoverage: {
        gross: monthlySalary,
        deduction: 0,
        net: monthlySalary,
      },
    }
  }, [hourlyWage, weekHours, year, pensionPeriod, eiIncomeBasis])

  // ─────────────────────────────────────────────
  // TAB 4 계산
  // ─────────────────────────────────────────────
  const freelanceCalc = useMemo(() => {
    const amt = parseComma(flAmount)
    const w = withholdingFor(year)
    const incomeTax = amt * w.tax
    const localTax = amt * w.local
    const flNet = amt - incomeTax - localTax

    const empResult = calc4Insurance({
      monthlySalary: amt,
      taxFreeAmount: parseComma(flTaxFree),
      workersCompRate: 0,
      companySize: 'under150',
      year,
      pensionPeriod,
    })
    const empNet = empResult.netSalary

    return {
      amt,
      freelance: { gross: amt, incomeTax, localTax, net: flNet, w },
      employee:  { gross: amt, deduction: empResult.employeeTotal, net: empNet },
      companyCostFree: amt,
      companyCostEmp: empResult.companyTotalCost,
      diffNet: flNet - empNet,
      diffCompanyCost: empResult.companyTotalCost - amt,
    }
  }, [flAmount, flTaxFree, year, pensionPeriod])

  /* 적용 연도 버튼 — 직장인·사업주·프리랜서 탭이 같이 쓴다(고른 값은 탭 사이에 이어진다) */
  const yearToggle = (
    <div className={s.yearToggle} role="group" aria-label="적용 연도">
      {yearOptions.map(y => (
        <button key={y} type="button" aria-pressed={year === y} className={`${s.yearBtn} ${year === y ? s.yearActive : ''}`} onClick={() => setYear(y)}>{y}년</button>
      ))}
    </div>
  )
  /* 국민연금 요율 변경 한 줄의 덧붙임 — 첫 인상인 해는 '28년 만', 그 뒤는 단계 인상 일정 */
  const pensionRaiseNote = prevRates && curRates.pension.total > prevRates.pension.total
    ? (prevRates.pension.total === INSURANCE_RATES[RATE_YEARS[0]].pension.total
      ? `, ${PENSION_RATE_LAW.flatSinceYear}년 이후 ${year - PENSION_RATE_LAW.flatSinceYear}년 만의 인상`
      : `, 해마다 ${PENSION_RATE_LAW.stepTotal}%p씩 ${PENSION_RATE_LAW.finalYear}년 ${PENSION_RATE_LAW.finalTotal}%까지`)
    : ''

  // ─────────────────────────────────────────────
  // 복사
  // ─────────────────────────────────────────────
  async function copyResult() {
    let text = ''
    if (tab === 'employee') {
      text = [
        `[4대보험 — 직장인 (${year}년)]`,
        `월 보수: ${fmtKRW(parseComma(salary))} (비과세 ${fmtKRW(parseComma(taxFree))})`,
        ``,
        `국민연금: ${fmtKRW(empCalc.pensionEmp)}`,
        `건강보험: ${fmtKRW(empCalc.healthEmp)}`,
        `장기요양: ${fmtKRW(empCalc.ltcEmp)}`,
        `고용보험: ${fmtKRW(empCalc.unempEmp)}`,
        `합계: ${fmtKRW(empCalc.employeeTotal)}`,
        ``,
        `※ 소득세·지방세 별도`,
        `https://youtil.kr/tools/finance/4-insurance`,
      ].join('\n')
    } else if (tab === 'employer') {
      text = [
        `[4대보험 — 사업주 부담 (${year}년)]`,
        `직원 월급: ${fmtKRW(parseComma(empSalary))} × ${headN}명`,
        `사업장 규모: ${companySize === 'under150' ? `${HC.mid}인 미만` : companySize === 'under1000' ? `${HC.mid}~${HC.large - 1}인` : `${HC.large}인+`}`,
        ``,
        `근로자 부담: ${fmtKRW(employerCalc.employeeTotal)}`,
        `사업주 부담: ${fmtKRW(employerCalc.employerTotal)}`,
        `회사 월 총 부담: ${fmtKRW(employerCalc.companyTotalCost)} × ${headN}명 = ${fmtKRW(employerCalc.companyTotalCost * headN)}`,
        `회사 연 총 부담: ${fmtKRW(annualTotal)}`,
        ``,
        `https://youtil.kr/tools/finance/4-insurance`,
      ].join('\n')
    } else if (tab === 'partTime') {
      text = [
        `[알바 4대보험 비교]`,
        `시급 ${fmt(parseComma(hourlyWage))}원 × 주 ${weekHours}시간`,
        `월 예상 ${fmtKRW(partTimeCalc.monthlySalary)}`,
        ``,
        `4대보험 가입: 실수령 ${fmtKRW(partTimeCalc.withCoverage.net)} (공제 ${fmtKRW(partTimeCalc.withCoverage.deduction)})`,
        `4대보험 미가입: 실수령 ${fmtKRW(partTimeCalc.withoutCoverage.net)}`,
        ``,
        `https://youtil.kr/tools/finance/4-insurance`,
      ].join('\n')
    } else {
      text = [
        `[프리랜서 ${pctOf(freelanceCalc.freelance.w.total)} vs 4대보험]`,
        `월 지급액: ${fmtKRW(freelanceCalc.amt)}`,
        ``,
        `프리랜서 ${pctOf(freelanceCalc.freelance.w.total)}: 실수령 ${fmtKRW(freelanceCalc.freelance.net)}`,
        `근로자 4대보험: 실수령 ${fmtKRW(freelanceCalc.employee.net)} (소득세 별도)`,
        `차액: ${fmtKRW(Math.abs(freelanceCalc.diffNet))} ${freelanceCalc.diffNet > 0 ? '프리랜서 ↑' : '근로자 ↑'}`,
        ``,
        `https://youtil.kr/tools/finance/4-insurance`,
      ].join('\n')
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  // ─────────────────────────────────────────────
  // 렌더
  // ─────────────────────────────────────────────
  return (
    <div className={s.wrap}>
      {/* 면책 */}
      <Disclaimer
        variant="finance"
        related={[
          { href: '/tools/finance/salary', label: '연봉 실수령액' },
          { href: '/tools/finance/loan', label: '대출이자 계산기' },
          { href: '/tools/finance/compound', label: '복리 계산기' }
        ]}
        sources={[
          { label: '국민연금공단', href: 'https://www.nps.or.kr' },
          { label: '국민건강보험공단', href: 'https://www.nhis.or.kr' },
          { label: '근로복지공단', href: 'https://www.comwel.or.kr' },
        ]}
      >
        참고용 추정값입니다.
      </Disclaimer>

      {/* 탭 */}
      <div className={s.tabs} role="tablist" aria-label="4대보험 계산 대상">
        <button type="button" role="tab" aria-selected={tab === 'employee'} className={`${s.tabBtn} ${s.tabEmployee}  ${tab === 'employee'  ? s.tabActive : ''}`} onClick={() => setTab('employee')}>직장인</button>
        <button type="button" role="tab" aria-selected={tab === 'employer'} className={`${s.tabBtn} ${s.tabEmployer}  ${tab === 'employer'  ? s.tabActive : ''}`} onClick={() => setTab('employer')}>사업주</button>
        <button type="button" role="tab" aria-selected={tab === 'partTime'} className={`${s.tabBtn} ${s.tabPartTime}  ${tab === 'partTime'  ? s.tabActive : ''}`} onClick={() => setTab('partTime')}>알바</button>
        <button type="button" role="tab" aria-selected={tab === 'freelance'} className={`${s.tabBtn} ${s.tabFreelance} ${tab === 'freelance' ? s.tabActive : ''}`} onClick={() => setTab('freelance')}>프리랜서 {pctOf(withholdingFor(year).total)}</button>
      </div>

      {/* ──────────── TAB 1: 직장인 ──────────── */}
      {tab === 'employee' && (
        <>
          <div className={s.card}>
            <div className={s.cardLabel}>
              <span>월 보수액·비과세</span>
              <span className={s.cardLabelHint}>식대 월 {man(NONTAX_MEAL_MONTHLY)}원까지 비과세</span>
            </div>
            <div className={s.gridTwo}>
              <div>
                <label htmlFor="fi-salary" className={s.subLabel}>월 보수액 (원)</label>
                <div className={s.inputRow}>
                  <input id="fi-salary" className={s.bigInput} type="text" inputMode="numeric" value={salary} onChange={e => setSalary(fmtComma(e.target.value))} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
              <div>
                <label htmlFor="fi-taxfree" className={s.subLabel}>비과세 (식대 등)</label>
                <div className={s.inputRow}>
                  <input id="fi-taxfree" className={s.smallInput} type="text" inputMode="numeric" value={taxFree} onChange={e => setTaxFree(fmtComma(e.target.value))} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
            </div>
            {yearToggle}
          </div>

          {/* HERO */}
          {parseComma(salary) > 0 && (
            <ResultBand>
              <div role="status" className={`${s.hero} ${s.heroEmployee} ui-receipt`}>
                <p className={s.heroLead}>월급에서 빠지는 4대보험</p>
                <div>
                  <span className={s.heroNum}><RollingNumber value={fmt(Math.round(empCalc.employeeTotal))} /></span>
                  <span className={s.heroUnit}>원</span>
                </div>
                <p className={s.heroSub}>
                  요율 합계 <span className={s.heroSubAccent}>{(empCalc.rates.pension.employee + empCalc.rates.health.employee + empCalc.rates.ltc.employee + empCalc.rates.unemp.employee).toFixed(3)}%</span>
                  {' · '}<span className={s.heroSubAccent}>{viewLabel} 기준</span>
                </p>
                <div className={s.heroSecondary}>
                  실수령 (4대보험만 차감): <strong>{fmtKRW(empCalc.netSalary)}</strong>
                  <p style={{ fontSize: 13, marginTop: 4, color: 'var(--muted)' }}>※ 소득세·지방세 별도</p>
                </div>
              </div>
            </ResultBand>
          )}

          {/* 항목별 표 */}
          {parseComma(salary) > 0 && (
            <div className={s.card}>
              <div className={s.cardLabel}>
                <span>항목별 공제</span>
                <span className={s.cardLabelHint}>근로자 부담분</span>
              </div>
              <table className={s.itemTable}>
                <thead>
                  <tr><th scope="col">항목</th><th scope="col">요율</th><th scope="col">공제액</th></tr>
                </thead>
                <tbody>
                  <tr className={s.rowPension}><td>국민연금</td><td>{empCalc.rates.pension.employee}%</td><td>{fmtKRW(empCalc.pensionEmp)}</td></tr>
                  <tr className={s.rowHealth}><td>건강보험</td><td>{empCalc.rates.health.employee}%</td><td>{fmtKRW(empCalc.healthEmp)}</td></tr>
                  <tr className={s.rowLtc}><td>장기요양보험</td><td>{empCalc.rates.ltc.employee}%</td><td>{fmtKRW(empCalc.ltcEmp)}</td></tr>
                  <tr className={s.rowUnemp}><td>고용보험</td><td>{empCalc.rates.unemp.employee}%</td><td>{fmtKRW(empCalc.unempEmp)}</td></tr>
                  <tr className={s.totalRow}>
                    <td>합계</td>
                    <td>{(empCalc.rates.pension.employee + empCalc.rates.health.employee + empCalc.rates.ltc.employee + empCalc.rates.unemp.employee).toFixed(3)}%</td>
                    <td>{fmtKRW(empCalc.employeeTotal)}</td>
                  </tr>
                </tbody>
              </table>

              {/* 국민연금 상하한 안내 */}
              {(empCalc.isPensionMinApplied || empCalc.isPensionMaxApplied) && (
                <div className={s.pensionCapNote}>
                  국민연금 기준소득월액 <strong>{empCalc.isPensionMinApplied ? '하한' : '상한'}</strong> 적용 — 실제 보수
                  {empCalc.isPensionMinApplied
                    ? ` ${fmtKRW(parseComma(salary) - parseComma(taxFree))} → 하한 ${fmtKRW(empCalc.pensionPeriod.min)} 기준 부과`
                    : ` ${fmtKRW(parseComma(salary) - parseComma(taxFree))} → 상한 ${fmtKRW(empCalc.pensionPeriod.max)} 기준 부과`}
                  {` (${viewLabel} 기준)`}
                </div>
              )}
            </div>
          )}

          {/* 연도 변경 안내 — 고른 해와 앞 해 요율 비교 */}
          {prevRates && (
            <div className={s.noticeCard}>
              <span className={s.noticeBadge}>{year}년 적용 요율</span>
              <div>{year - 1}년 대비 주요 변경사항:</div>
              <ul>
                <li>국민연금 <strong>{rateSpan(prevRates.pension.total, curRates.pension.total)}</strong> ({rateChange(prevRates.pension.total, curRates.pension.total, '%p')}{pensionRaiseNote})</li>
                <li>건강보험 <strong>{rateSpan(prevRates.health.total, curRates.health.total)}</strong> ({rateChange(prevRates.health.total, curRates.health.total, '%p')})</li>
                <li>장기요양 <strong>{rateSpan(prevRates.ltc.rateOfSalary, curRates.ltc.rateOfSalary)}</strong> ({rateChange(prevRates.ltc.rateOfSalary, curRates.ltc.rateOfSalary, '%')})</li>
                {curRates.unemp.employee !== prevRates.unemp.employee
                  ? <li>고용보험(근로자) <strong>{rateSpan(prevRates.unemp.employee, curRates.unemp.employee)}</strong> ({rateChange(prevRates.unemp.employee, curRates.unemp.employee, '%p')})</li>
                  : unempProposal && <li>고용보험(근로자) <strong>{curRates.unemp.employee}%</strong> — 정부가 근로자·사업주 각 {UNEMP_RATE_PROPOSAL.employee}%로 올리는 시행령 개정을 추진 중이지만 아직 개정 전이라 현행 요율로 계산합니다</li>}
                {year === EI_INCOME_BASIS.sinceYear && <li>고용보험 적용 기준 — 근로시간(월 {INSURANCE_MIN_MONTHLY_HOURS}시간·주 {WEEKLY_HOLIDAY_MIN_HOURS}시간)이 아니라 <strong>보수(소득) 기준</strong>으로 바뀝니다(고용보험법 개정, 금액은 시행령 개정 전)</li>}
                <li>국민연금 기준소득월액 상한 <strong>{pensionPrev ? `${man(pensionPrev.max)} → ` : ''}{man(pensionPeriod.max)}원</strong> ({pensionLabel} · 매년 {PENSION_BASE_START_MONTH}월 조정)</li>
                <li>국민연금 기준소득월액 하한 <strong>{pensionPrev ? `${man(pensionPrev.min)} → ` : ''}{man(pensionPeriod.min)}원</strong></li>
              </ul>
            </div>
          )}

          {/* 안내 — 정확한 실수령 계산 */}
          <div className={s.interpretCard}>
            본 계산기는 <strong>4대보험만</strong> 계산합니다.
            정확한 실수령액은 <Link href="/tools/finance/salary">연봉 실수령액 계산기</Link>에서 소득세·지방세까지 함께 확인하세요.
          </div>

          {parseComma(salary) > 0 && (
            <button className={`${s.copyBtn} ${copied ? s.copied : ''}`} onClick={copyResult}>
              {copied ? '✓ 복사됨' : '결과 복사하기'}
            </button>
          )}
        </>
      )}

      {/* ──────────── TAB 2: 사업주 ──────────── */}
      {tab === 'employer' && (
        <>
          <div className={s.card}>
            <div className={s.cardLabel}>
              <span>채용 직원 정보</span>
              <span className={s.cardLabelHint}>사업주 부담 분석</span>
            </div>
            <div className={s.gridTwo}>
              <div>
                <label htmlFor="fi-emp-salary" className={s.subLabel}>직원 월 보수액 (원)</label>
                <div className={s.inputRow}>
                  <input id="fi-emp-salary" className={s.bigInput} type="text" inputMode="numeric" value={empSalary} onChange={e => setEmpSalary(fmtComma(e.target.value))} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
              <div>
                <label htmlFor="fi-emp-taxfree" className={s.subLabel}>비과세</label>
                <div className={s.inputRow}>
                  <input id="fi-emp-taxfree" className={s.smallInput} type="text" inputMode="numeric" value={empTaxFree} onChange={e => setEmpTaxFree(fmtComma(e.target.value))} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
              <div>
                <label htmlFor="fi-headcount" className={s.subLabel}>직원 수</label>
                <div className={s.inputRow}>
                  <input id="fi-headcount" className={s.smallInput} type="number" inputMode="numeric" min="1" max="1000" step="1" value={headCount} onChange={e => setHeadCount(e.target.value)} />
                  <span className={s.unit}>명</span>
                </div>
              </div>
              <div>
                <label htmlFor="fi-bonus" className={s.subLabel}>연 상여 (선택)</label>
                <div className={s.inputRow}>
                  <input id="fi-bonus" className={s.smallInput} type="text" inputMode="numeric" value={bonus} onChange={e => setBonus(fmtComma(e.target.value))} />
                  <span className={s.unit}>원/연</span>
                </div>
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <span className={s.subLabel}>사업장 규모 (고용보험 사업주 추가 부담률)</span>
              <div className={s.choiceRow} role="group" aria-label="사업장 규모">
                <button type="button" aria-pressed={companySize === 'under150'} className={`${s.choiceBtn} ${companySize === 'under150'  ? s.choiceActive : ''}`} onClick={() => setCompanySize('under150')}>{HC.mid}인 미만<br /><small style={{ fontSize: 13 }}>+{INSURANCE_RATES[year].unemp.extra.under150}%</small></button>
                <button type="button" aria-pressed={companySize === 'under1000'} className={`${s.choiceBtn} ${companySize === 'under1000' ? s.choiceActive : ''}`} onClick={() => setCompanySize('under1000')}>{HC.mid}~{HC.large - 1}인<br /><small style={{ fontSize: 13 }}>+{INSURANCE_RATES[year].unemp.extra.under1000}%</small></button>
                <button type="button" aria-pressed={companySize === 'over1000'} className={`${s.choiceBtn} ${companySize === 'over1000'  ? s.choiceActive : ''}`} onClick={() => setCompanySize('over1000')}>{HC.large.toLocaleString('ko-KR')}인+<br /><small style={{ fontSize: 13 }}>+{INSURANCE_RATES[year].unemp.extra.over1000}%</small></button>
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <label htmlFor="fi-industry" className={s.subLabel}>산재보험 업종 ({selectedIndustry.name} {effectiveWorkersRate}% + 출퇴근재해·임금채권 {WORKERS_EXTRA_RATE.toFixed(2)}%)</label>
              <select id="fi-industry" className={s.selectInput} value={industry} onChange={e => setIndustry(e.target.value)}>
                {industries.map(i => (
                  <option key={i.key} value={i.key}>{i.name} {i.key !== 'custom' ? `(${i.rate}%)` : ''}</option>
                ))}
              </select>
              {industry === 'custom' && (
                <div className={s.inputRow} style={{ marginTop: 8 }}>
                  <input className={s.smallInput} type="number" inputMode="decimal" min="0" max="50" step="0.01" value={customWorkersRate} onChange={e => setCustomWorkersRate(e.target.value)} aria-label="산재보험 업종 요율 직접 입력 (%)" />
                  <span className={s.unit}>%</span>
                </div>
              )}
              <p className={s.oneHint}>사업장의 사업종류 기준 · 근로복지공단 고지서로 확인</p>
            </div>

            {yearToggle}
          </div>

          {/* HERO */}
          {parseComma(empSalary) > 0 && (
            <ResultBand>
              <div role="status" className={`${s.hero} ${s.heroEmployer} ui-receipt`}>
                <p className={s.heroLead}>직원 1명당 월 총 인건비</p>
                <div>
                  <span className={s.heroNum}><RollingNumber value={fmt(Math.round(employerCalc.companyTotalCost))} /></span>
                  <span className={s.heroUnit}>원</span>
                </div>
                <p className={s.heroSub}>
                  월 부담 (4대보험): <span className={s.heroSubAccent}>{fmtKRW(employerCalc.employerTotal)}</span>
                </p>
                <div className={s.heroSecondary}>
                  연간 총 부담 ({headN}명): <strong>{fmtKRW(annualTotal)}</strong>
                  <p style={{ fontSize: 13, marginTop: 4, color: 'var(--muted)' }}>※ 퇴직금·연차수당·상여 추가 별도</p>
                </div>
              </div>
            </ResultBand>
          )}

          {/* 부담 분리 표 */}
          {parseComma(empSalary) > 0 && (
            <div className={s.card}>
              <div className={s.cardLabel}>
                <span>근로자 vs 사업주 부담</span>
                <span className={s.cardLabelHint}>{year}년 요율{wc.fallback ? ` · 산재 ${wc.year}년 고시` : ''}</span>
              </div>
              <div className="tableScroll">
                <table className={s.dualTable}>
                  <thead>
                    <tr>
                      <th scope="col">항목</th>
                      <th scope="col" style={{ textAlign: 'right' }}>근로자</th>
                      <th scope="col" style={{ textAlign: 'right' }}>사업주</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className={s.rowPension}>
                      <td>국민연금<span className={s.cellSub}>{employerCalc.rates.pension.employee}%</span></td>
                      <td className={s.colEmployee}>{fmtKRW(employerCalc.pensionEmp)}</td>
                      <td className={s.colEmployer}>{fmtKRW(employerCalc.pensionEmpr)}</td>
                    </tr>
                    <tr className={s.rowHealth}>
                      <td>건강보험<span className={s.cellSub}>{employerCalc.rates.health.employee}%</span></td>
                      <td className={s.colEmployee}>{fmtKRW(employerCalc.healthEmp)}</td>
                      <td className={s.colEmployer}>{fmtKRW(employerCalc.healthEmpr)}</td>
                    </tr>
                    <tr className={s.rowLtc}>
                      <td>장기요양<span className={s.cellSub}>{employerCalc.rates.ltc.employee}%</span></td>
                      <td className={s.colEmployee}>{fmtKRW(employerCalc.ltcEmp)}</td>
                      <td className={s.colEmployer}>{fmtKRW(employerCalc.ltcEmpr)}</td>
                    </tr>
                    <tr className={s.rowUnemp}>
                      <td>고용보험</td>
                      <td className={s.colEmployee}>{fmtKRW(employerCalc.unempEmp)}</td>
                      <td className={s.colEmployer}>{fmtKRW(employerCalc.unempEmpr)}</td>
                    </tr>
                    <tr className={s.rowWorkers}>
                      <td>산재보험<span className={s.cellSub}>{totalWorkersRate.toFixed(2)}%</span></td>
                      <td className={`${s.colEmployee} ${s.zero}`}>0</td>
                      <td className={s.colEmployer}>{fmtKRW(employerCalc.workersEmpr)}</td>
                    </tr>
                    <tr className={s.totalRow}>
                      <td>합계</td>
                      <td className={s.colEmployee}>{fmtKRW(employerCalc.employeeTotal)}</td>
                      <td className={s.colEmployer}>{fmtKRW(employerCalc.employerTotal)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 회사 총 인건비 카드 */}
          {parseComma(empSalary) > 0 && (
            <div className={s.companyCostCard}>
              <div className={s.companyCostRow}>
                <span>직원 월급</span>
                <strong>{fmtKRW(parseComma(empSalary))}</strong>
              </div>
              <div className={s.companyCostRow}>
                <span>회사 4대보험 부담</span>
                <strong>+{fmtKRW(employerCalc.employerTotal)}</strong>
              </div>
              <div className={`${s.companyCostRow} ${s.totalRow}`}>
                <span>1명당 월 총 부담</span>
                <strong>{fmtKRW(employerCalc.companyTotalCost)}</strong>
              </div>
              <div className={`${s.companyCostRow} ${s.totalRow}`}>
                <span>{headN}명 월 총 부담</span>
                <strong>{fmtKRW(employerCalc.companyTotalCost * headN)}</strong>
              </div>
              <div className={`${s.companyCostRow} ${s.totalRow}`}>
                <span>{headN}명 연간 총 부담 (12개월{parseComma(bonus) > 0 ? ' + 상여' : ''})</span>
                <strong>{fmtKRW(annualTotal)}</strong>
              </div>
            </div>
          )}

          {/* 두루누리 안내 */}
          {isDuruEligible && (
            <div className={s.duruCard}>
              <span className={s.duruBadge}>두루누리 지원 대상</span>
              <p>
                월급여 {man(duru.rule.payBelow)}원 미만 ✓ · 사업장 {DURUNURI_WORKERS_BELOW}인 미만 ✓ — 두루누리 사회보험료 지원 대상에 해당될 수 있습니다.
              </p>
              <p style={{ marginTop: 8 }}>
                <strong>국민연금·고용보험을 최대 {Math.round(duru.rule.supportRatio * 100)}%까지 {duru.rule.maxMonths}개월간 지원</strong>받을 수 있습니다{duru.inForce ? '' : '(기준은 새 고시로 확인)'}.
              </p>
              <ul>
                <li>신규 가입자 — 국민연금은 처음 가입했거나 지원 신청일 직전 {duru.rule.pensionNewLookbackMonths / 12}년간 사업장 가입 이력 없음</li>
                <li>재산 {man(duru.rule.propertyBelow)} 미만 · 종합소득 {man(duru.rule.incomeBelow)} 미만</li>
                <li>4대보험 취득신고 시 함께 신청</li>
                <li>국민연금공단 1355 상담</li>
              </ul>
            </div>
          )}

          {parseComma(empSalary) > 0 && (
            <button className={`${s.copyBtn} ${copied ? s.copied : ''}`} onClick={copyResult}>
              {copied ? '✓ 복사됨' : '결과 복사하기'}
            </button>
          )}
        </>
      )}

      {/* ──────────── TAB 3: 알바 ──────────── */}
      {tab === 'partTime' && (
        <>
          <div className={s.card}>
            <div className={s.cardLabel}>
              <span>알바 근무 정보</span>
              <span className={s.cardLabelHint}>{year} 최저시급 {fmt(minWage)}원</span>
            </div>
            <div className={`${s.gridTwo} ${s.gridStack}`}>
              <div>
                <label htmlFor="fi-hourly" className={s.subLabel}>시급 (원)</label>
                <div className={s.inputRow}>
                  <input id="fi-hourly" className={s.bigInput} type="text" inputMode="numeric" value={hourlyWage} onChange={e => setHourlyWage(fmtComma(e.target.value))} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
              <div>
                <span className={s.subLabel}>주 근무시간: {weekHours}시간</span>
                <div className={s.sliderRow}>
                  <input type="range" min={1} max={40} step={1} value={weekHours} onChange={e => setWeekHours(Number(e.target.value))}
                    aria-label="주 근무시간" aria-valuetext={`주 ${weekHours}시간`} />
                  <span className={s.sliderValue}>{weekHours}h/주</span>
                </div>
              </div>
            </div>
            <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 10, lineHeight: 1.7 }}>
              월 근무시간 ≈ <strong style={{ color: 'var(--text)' }}>{partTimeCalc.monthlyHours.toFixed(1)}시간</strong>
              {weekHours >= WEEKLY_HOLIDAY_MIN_HOURS && <> · 주휴수당 적용 ✓</>}
            </p>
          </div>

          {/* HERO */}
          {parseComma(hourlyWage) > 0 && (
            <ResultBand>
              <div role="status" className={`${s.hero} ${s.heroPartTime} ui-receipt`}>
                <p className={s.heroLead}>월 예상 임금</p>
                <div>
                  <span className={s.heroNum}><RollingNumber value={fmt(Math.round(partTimeCalc.monthlySalary))} /></span>
                  <span className={s.heroUnit}>원</span>
                </div>
                <p className={s.heroSub}>
                  기본 {fmt(Math.round(partTimeCalc.monthlySalary - partTimeCalc.weeklyExtra))}원
                  {weekHours >= WEEKLY_HOLIDAY_MIN_HOURS && <> + 주휴수당 약 {fmt(Math.round(partTimeCalc.weeklyExtra))}원</>}
                </p>
              </div>
            </ResultBand>
          )}

          {/* 의무 가입 상태 — 결과(월 예상 임금) 뒤로 */}
          <div className={s.card}>
            <div className={s.cardLabel}>
              <span>4대보험 의무 가입 여부</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 15, color: 'var(--muted)' }}>
                ① {DAILY_WORKER_COVERAGE.minMonths}개월 이상 + 월 {INSURANCE_MIN_MONTHLY_HOURS}시간 이상 → {eiIncomeBasis ? '국민·건강' : '국민·건강·고용'} 의무
                <span className={`${s.statusBadge} ${partTimeCalc.isOver60h ? s.statusYes : s.statusNo}`} style={{ marginLeft: 10 }}>
                  {partTimeCalc.isOver60h ? '✓ 의무' : '✕ 면제'}
                </span>
              </div>
              <div style={{ fontSize: 15, color: 'var(--muted)' }}>
                ② 주 {WEEKLY_HOLIDAY_MIN_HOURS}시간 이상 → 주휴수당 발생
                <span className={`${s.statusBadge} ${partTimeCalc.isOver15h ? s.statusYes : s.statusNo}`} style={{ marginLeft: 10 }}>
                  {partTimeCalc.isOver15h ? '✓ 발생' : '✕ 없음'}
                </span>
              </div>
              {eiIncomeBasis && (
                <div style={{ fontSize: 15, color: 'var(--muted)' }}>
                  고용보험 → {EI_INCOME_BASIS.sinceYear}년부터 근로시간이 아니라 보수(소득) 기준 — 금액이 정해지기 전이라 적용으로 계산
                  <span className={`${s.statusBadge} ${s.statusYes}`} style={{ marginLeft: 10 }}>✓ 적용 가정</span>
                </div>
              )}
              <div style={{ fontSize: 15, color: 'var(--muted)' }}>
                ③ 산재보험 → 모든 근로자 (시간 무관)
                <span className={`${s.statusBadge} ${s.statusOnly}`} style={{ marginLeft: 10 }}>✓ 항상 적용</span>
              </div>
            </div>
          </div>

          {/* 시나리오 비교 */}
          {parseComma(hourlyWage) > 0 && (
            <div className={s.scenarioGrid}>
              <div className={`${s.scenarioCard} ${s.scenarioCardA}`}>
                <p className={s.scenarioTitle}>시나리오 A</p>
                <p className={s.scenarioName}>4대보험 미가입 (단시간)</p>
                <div className={s.scenarioRow}><span>세전 월급</span><strong>{fmtKRW(partTimeCalc.withoutCoverage.gross)}</strong></div>
                <div className={s.scenarioRow}><span>4대보험 공제</span><strong>0원</strong></div>
                <div className={s.scenarioBig}><span>실수령</span><strong>{fmtKRW(partTimeCalc.withoutCoverage.net)}</strong></div>
              </div>
              <div className={`${s.scenarioCard} ${s.scenarioCardB}`}>
                <p className={s.scenarioTitle}>시나리오 B</p>
                <p className={s.scenarioName}>{partTimeCalc.isOver60h ? `4대보험 가입 (월 ${INSURANCE_MIN_MONTHLY_HOURS}시간↑ 의무)` : eiIncomeBasis ? `국민·건강 미적용 · 고용보험만 (월 ${INSURANCE_MIN_MONTHLY_HOURS}시간 미만)` : `국민·건강·고용 미적용 (월 ${INSURANCE_MIN_MONTHLY_HOURS}시간 미만)`}</p>
                <div className={s.scenarioRow}><span>세전 월급</span><strong>{fmtKRW(partTimeCalc.withCoverage.gross)}</strong></div>
                <div className={s.scenarioRow}><span>4대보험 공제</span><strong>{partTimeCalc.withCoverage.deduction > 0 ? `−${fmtKRW(partTimeCalc.withCoverage.deduction)}` : '0원'}</strong></div>
                <div className={s.scenarioBig}><span>실수령</span><strong>{fmtKRW(partTimeCalc.withCoverage.net)}</strong></div>
              </div>
            </div>
          )}

          {/* 차액 + 혜택 */}
          {parseComma(hourlyWage) > 0 && partTimeCalc.isOver60h && (
            <div className={s.diffCard}>
              <div className={s.diffRow}>
                <span>가입 시 월 공제액</span>
                <strong className={s.diffWarn}>−{fmtKRW(partTimeCalc.withCoverage.deduction)}</strong>
              </div>
              <div className={s.diffRow}>
                <span>실수령 차이 (월)</span>
                <strong className={s.diffWarn}>−{fmtKRW(partTimeCalc.withoutCoverage.net - partTimeCalc.withCoverage.net)}</strong>
              </div>
            </div>
          )}
          {parseComma(hourlyWage) > 0 && !partTimeCalc.isOver60h && (
            <div className={s.interpretCard}>
              {eiIncomeBasis
                ? <>월 근무시간이 {INSURANCE_MIN_MONTHLY_HOURS}시간 미만이라 <strong>국민·건강보험 가입 의무가 없습니다</strong>. 고용보험은 {EI_INCOME_BASIS.sinceYear}년부터 근로시간이 아니라 보수가 시행령 소득기준 이상인지로 정하는데, 그 금액이 아직 정해지지 않아 적용으로 계산했습니다({UNEMP_LONG_TERM_MONTHS}개월 이상 계속 일하면 금액과 관계없이 적용). 산재보험은 사업주가 부담합니다.</>
                : <>월 근무시간이 {INSURANCE_MIN_MONTHLY_HOURS}시간 미만이라 <strong>국민·건강·고용보험 가입 의무가 없습니다</strong>(근로자 공제 0원). 산재보험만 사업주가 부담합니다. 단, 월 {INSURANCE_MIN_MONTHLY_HOURS}시간 이상이거나 {UNEMP_LONG_TERM_MONTHS}개월 이상 계속 근로 시 가입 대상이 될 수 있습니다.</>}
            </div>
          )}

          <div className={s.benefitCard}>
            <p className={s.benefitTitle}>4대보험 가입 시 혜택</p>
            <ul>
              <li>실업급여 (고용보험 가입 시) — 비자발적 퇴사 {UI_BENEFIT_DAYS_RANGE}</li>
              <li>산재 보장 — 업무상 재해·질병 의료·휴업·장해</li>
              <li>국민연금 적립 — 노령연금·유족연금·장애연금</li>
              <li>건강보험 본인 자격 (피부양자 X)</li>
            </ul>
          </div>

          <div className={s.interpretCard}>
            단순 실수령액만 보면 미가입이 유리하지만, <strong>장기적 사회보장</strong> 측면에서는 가입이 권장됩니다.
            특히 {DAILY_WORKER_COVERAGE.minMonths}개월 이상 + 월 {INSURANCE_MIN_MONTHLY_HOURS}시간 이상 근무는 사용자 동의 없이도 의무 가입 대상입니다.
          </div>

          {parseComma(hourlyWage) > 0 && (
            <button className={`${s.copyBtn} ${copied ? s.copied : ''}`} onClick={copyResult}>
              {copied ? '✓ 복사됨' : '결과 복사하기'}
            </button>
          )}
        </>
      )}

      {/* ──────────── TAB 4: 프리랜서 ──────────── */}
      {tab === 'freelance' && (
        <>
          <div className={s.card}>
            <div className={s.cardLabel}>
              <span>월 지급액</span>
              <span className={s.cardLabelHint}>회사가 지급하는 총액</span>
            </div>
            <div className={s.gridTwo}>
              <div>
                <label htmlFor="fi-fl-amount" className={s.subLabel}>월 지급액 (원)</label>
                <div className={s.inputRow}>
                  <input id="fi-fl-amount" className={s.bigInput} type="text" inputMode="numeric" value={flAmount} onChange={e => setFlAmount(fmtComma(e.target.value))} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
              <div>
                <label htmlFor="fi-fl-taxfree" className={s.subLabel}>비과세 (4대보험 시만)</label>
                <div className={s.inputRow}>
                  <input id="fi-fl-taxfree" className={s.smallInput} type="text" inputMode="numeric" value={flTaxFree} onChange={e => setFlTaxFree(fmtComma(e.target.value))} />
                  <span className={s.unit}>원</span>
                </div>
              </div>
            </div>
            {yearToggle}
          </div>

          {/* HERO */}
          {parseComma(flAmount) > 0 && (
            <ResultBand>
              <div role="status" className={`${s.hero} ${s.heroFreelance} ui-receipt`}>
                <p className={s.heroLead}>공제 후 차이 <small style={{ fontSize: 13, fontWeight: 400, opacity: 0.85 }}>(근로자 소득세 차감 전)</small></p>
                <div>
                  <span className={s.heroNum}>+<RollingNumber value={fmt(Math.round(Math.abs(freelanceCalc.diffNet)))} /></span>
                  <span className={s.heroUnit}>원/월</span>
                </div>
                <p className={s.heroSub}>
                  {freelanceCalc.diffNet > 0 ? `프리랜서(${pctOf(freelanceCalc.freelance.w.total)} 후)가 더 받음` : '근로자(4대보험 후)가 더 받음'}
                  {' · '}<span className={s.heroSubAccent}>근로자 소득세 반영 시 격차 더 큼</span>
                </p>
              </div>
            </ResultBand>
          )}

          {/* 3 시나리오 */}
          {parseComma(flAmount) > 0 && (
            <div className={s.scenarioGrid3}>
              <div className={`${s.scenarioCard} ${s.scenarioCardP}`}>
                <p className={s.scenarioTitle}>시나리오 A</p>
                <p className={s.scenarioName}>프리랜서 {pctOf(freelanceCalc.freelance.w.total)} 원천징수</p>
                <div className={s.scenarioRow}><span>월 지급액</span><strong>{fmtKRW(freelanceCalc.freelance.gross)}</strong></div>
                <div className={s.scenarioRow}><span>사업소득세 {(freelanceCalc.freelance.w.tax * 100).toFixed(1)}%</span><strong>−{fmtKRW(freelanceCalc.freelance.incomeTax)}</strong></div>
                <div className={s.scenarioRow}><span>지방소득세 {pctOf(freelanceCalc.freelance.w.local)}</span><strong>−{fmtKRW(freelanceCalc.freelance.localTax)}</strong></div>
                <div className={s.scenarioBig}><span>실수령</span><strong>{fmtKRW(freelanceCalc.freelance.net)}</strong></div>
              </div>
              <div className={`${s.scenarioCard} ${s.scenarioCardA}`}>
                <p className={s.scenarioTitle}>시나리오 B</p>
                <p className={s.scenarioName}>근로자 4대보험 가입</p>
                <div className={s.scenarioRow}><span>월 보수액</span><strong>{fmtKRW(freelanceCalc.employee.gross)}</strong></div>
                <div className={s.scenarioRow}><span>4대보험 공제</span><strong>−{fmtKRW(freelanceCalc.employee.deduction)}</strong></div>
                <div className={s.scenarioRow}><span>소득세·지방세</span><strong>(추가 차감)</strong></div>
                <div className={s.scenarioBig}><span>4대보험 후*</span><strong>{fmtKRW(freelanceCalc.employee.net)}</strong></div>
              </div>
              <div className={`${s.scenarioCard} ${s.scenarioCardC}`}>
                <p className={s.scenarioTitle}>시나리오 C</p>
                <p className={s.scenarioName}>회사 부담 (사업주 관점)</p>
                <div className={s.scenarioRow}><span>프리랜서 지급</span><strong>{fmtKRW(freelanceCalc.companyCostFree)}</strong></div>
                <div className={s.scenarioRow}><span>4대보험 (4대보험 + 회사부담)</span><strong>{fmtKRW(freelanceCalc.companyCostEmp)}</strong></div>
                <div className={s.scenarioBig}><span>회사 부담 차이</span><strong>+{fmtKRW(freelanceCalc.diffCompanyCost)}</strong></div>
              </div>
            </div>
          )}

          {parseComma(flAmount) > 0 && (
            <div className={s.diffCard}>
              <div className={s.diffRow}>
                <span>공제 후 차이 <small style={{ fontSize: 13, color: 'var(--muted)' }}>(근로자 소득세 전)</small></span>
                <strong className={freelanceCalc.diffNet > 0 ? s.diffPositive : s.diffWarn}>
                  {freelanceCalc.diffNet > 0 ? '프리랜서 ' : '근로자 '}
                  +{fmtKRW(Math.abs(freelanceCalc.diffNet))}
                </strong>
              </div>
              <div className={s.diffRow}>
                <span>회사 부담 차이 (사업주 관점)</span>
                <strong className={s.diffPositive}>프리랜서 −{fmtKRW(freelanceCalc.diffCompanyCost)} 절감</strong>
              </div>
            </div>
          )}

          {parseComma(flAmount) > 0 && (
            <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6, margin: '2px 2px 0' }}>
              * 근로자 시나리오는 <strong style={{ color: 'var(--text)' }}>4대보험만 차감</strong>한 금액으로, 소득세·지방세(간이세액·연말정산)가 추가로 빠집니다. 두 방식 모두 연 1회 정산(프리랜서 5월 종소세 / 근로자 연말정산)이 있어 <strong style={{ color: 'var(--text)' }}>실제 세후 격차는 위 값보다 큽니다</strong>. 정확한 근로자 세후는 <Link href="/tools/finance/salary">연봉 실수령액 계산기</Link>에서 확인하세요.
              {year < W_CHANGE_YEAR && <>{' '}{W_CHANGE_YEAR}년 1월 1일 지급분부터는 프리랜서 원천징수가 {pctOf(W_NEXT.total)}(사업소득세 {pctOf(W_NEXT.tax)} + 지방소득세 {pctOf(W_NEXT.local)})로 줄어듭니다(2026년 세법 개정).</>}
            </p>
          )}

          <div className={s.disguisedCard}>
            <strong>프리랜서 vs 근로계약 — 단순 비용 비교를 넘어 다음을 고려해야 합니다:</strong>
            <ul>
              <li><strong style={{ color: 'var(--text)' }}>사회보장</strong>: 4대보험 가입자는 실업급여·국민연금·건강보험 보장</li>
              <li><strong style={{ color: 'var(--text)' }}>세금</strong>: 프리랜서는 5월 종합소득세 신고 의무, 경비 처리 가능</li>
              <li><strong style={{ color: 'var(--text)' }}>근로자 보호</strong>: 근로계약은 해고 제한·연차·퇴직금 적용</li>
              <li><strong style={{ color: 'var(--text)' }}>위장도급</strong>: 실질이 근로자인데 프리랜서로 계약하면 법 위반 가능</li>
            </ul>
            <p style={{ marginTop: 8, color: 'var(--muted)' }}>
              위장도급 의심 시 고용노동부 1350 또는 노무사 상담을 권장합니다.
            </p>
          </div>

          {parseComma(flAmount) > 0 && (
            <button className={`${s.copyBtn} ${copied ? s.copied : ''}`} onClick={copyResult}>
              {copied ? '✓ 복사됨' : '결과 복사하기'}
            </button>
          )}
        </>
      )}
    </div>
  )
}
