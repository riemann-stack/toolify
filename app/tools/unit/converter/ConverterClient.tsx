'use client'

import Disclaimer from '@/components/Disclaimer'
import { useMemo, useState } from 'react'
import styles from './converter.module.css'
import {
  CategoryId, CATEGORIES,
  convert, formatNumber,
} from './converterUtils'

export default function ConverterClient() {
  const [categoryId, setCategoryId] = useState<CategoryId>('length')
  const [inputValue, setInputValue] = useState('100')
  const [fromUnitId, setFromUnitId] = useState('cm')
  const [showKorean, setShowKorean] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const category = useMemo(
    () => CATEGORIES.find(c => c.id === categoryId)!,
    [categoryId],
  )

  const fromUnit = useMemo(
    () => category.units.find(u => u.id === fromUnitId) ?? category.units[0],
    [category, fromUnitId],
  )

  const value = useMemo(() => {
    const n = parseFloat(inputValue)
    return Number.isFinite(n) ? n : 0
  }, [inputValue])

  const results = useMemo(() => {
    return category.units.map(u => ({
      unit: u,
      value: convert(value, fromUnit, u, categoryId),
      isSource: u.id === fromUnit.id,
    }))
  }, [category, fromUnit, value, categoryId])

  const visibleResults = useMemo(() => {
    if (showKorean) return results
    // 한국 단위를 숨겨도 입력(기준) 단위 행은 유지
    return results.filter(r => !r.unit.isKorean || r.isSource)
  }, [results, showKorean])

  // 절대영도(0K = -273.15℃) 미만 입력 경고
  const belowAbsZero = useMemo(() => {
    if (categoryId !== 'temperature') return false
    const k = category.units.find(u => u.id === 'K')
    return !!k && convert(value, fromUnit, k, categoryId) < -1e-9
  }, [categoryId, category, fromUnit, value])

  const handleCategoryChange = (id: CategoryId) => {
    const newCat = CATEGORIES.find(c => c.id === id)!
    setCategoryId(id)
    // 카테고리 변경 시 첫 단위로 초기화
    setFromUnitId(newCat.units[0].id)
  }

  const copyResult = async (id: string, value: number, unit: string) => {
    try {
      await navigator.clipboard.writeText(`${formatNumber(value)} ${unit}`)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1500)
    } catch { /* */ }
  }

  return (
    <div className={styles.wrap}>
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/unit/area', label: '평수 변환기' },
          { href: '/tools/unit/size', label: '사이즈 변환기' },
          { href: '/tools/unit/fuel-economy', label: '연비 변환' }
        ]}
      >
        한국 전통 단위(근·평·자 등)는 시대·지역·용도에 따라 기준이 달라 일반 관행값을 적용한 추정치입니다.
      </Disclaimer>

      {/* 카테고리 탭 */}
      <div className={styles.tabs}>
        {CATEGORIES.map(c => (
          <button key={c.id} type="button"
            className={`${styles.tabBtn} ${categoryId === c.id ? styles.tabActive : ''}`}
            aria-pressed={categoryId === c.id}
            onClick={() => handleCategoryChange(c.id)}>
            {c.name}
          </button>
        ))}
      </div>

      {/* 입력 */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          {category.name} 변환
          {category.units.some(u => u.isKorean) && (
            <label className={styles.toggleLabel}>
              <input type="checkbox" checked={showKorean}
                onChange={e => setShowKorean(e.target.checked)} />
              한국 단위 함께 표시
            </label>
          )}
        </div>
        <div className={styles.inputRow}>
          <input className={styles.numInput} type="number" inputMode="decimal"
            value={inputValue} onChange={e => setInputValue(e.target.value)}
            placeholder="값 입력" aria-label="변환할 값" />
          <select className={styles.unitSelect}
            value={fromUnitId}
            aria-label="변환 기준 단위"
            onChange={e => setFromUnitId(e.target.value)}>
            {category.units.map(u => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.shortName})
              </option>
            ))}
          </select>
        </div>
        {categoryId === 'angle' && (fromUnitId === 'ratio_n1' || fromUnitId === 'one_over_n' || fromUnitId === 'mulae') && (
          <p className={styles.inputHint}>
            {fromUnitId === 'mulae'
              ? '물매는 치 수만 입력하세요 (예: 4치 물매 → 4 입력).'
              : fromUnitId === 'one_over_n'
                ? '1/n 구배는 분모 n을 입력하세요 (예: 1/100 → 100 입력, 0.01 아님).'
                : 'N:1 비율은 N을 입력하세요 (예: 20:1 → 20 입력).'}
          </p>
        )}
        {belowAbsZero && (
          <p className={styles.inputHint}>
            절대영도(0K = -273.15℃ = -459.67℉)보다 낮은 온도는 물리적으로 존재하지 않습니다. 입력값을 확인하세요.
          </p>
        )}
      </div>

      {/* 결과 */}
      <div className={styles.card}>
        <div className={styles.cardLabel}>
          변환 결과
          <span className={styles.cardLabelHint}>{value} {fromUnit.shortName} 입력 기준</span>
        </div>
        <div className={styles.resultGrid} role="status">
          {visibleResults.map(r => {
            // 괄호 설명('PSI (타이어·미국)')은 이름 아래 작은 줄로 — 좁은 칸에서 이름이 두 줄로 꺾이지 않게 (설명 줄이 이미 있는 단위는 그대로)
            const split = r.unit.note ? null : /^(.+?) \((.+)\)$/.exec(r.unit.name)
            return (
            <button key={r.unit.id} type="button"
              className={`${styles.resultRow} ${r.isSource ? styles.resultRowSource : r.unit.isKorean ? styles.resultRowKorean : ''}`}
              aria-label={copiedId === r.unit.id ? `${r.unit.name} 복사됨` : `${r.unit.name} ${formatNumber(r.value)} ${r.unit.shortName} 복사`}
              onClick={() => copyResult(r.unit.id, r.value, r.unit.shortName)}>
              <span className={styles.resultUnit}>
                {split ? split[1] : r.unit.name}
                {r.unit.note ? <small>{r.unit.note}</small> : split && <small>{split[2]}</small>}
              </span>
              <span className={styles.resultValue}>
                {formatNumber(r.value)} <span className={styles.resultValueUnit}>{r.unit.shortName}</span>
              </span>
              <span className={styles.resultCopy} aria-hidden>
                {copiedId === r.unit.id ? '복사됨' : '복사'}
              </span>
            </button>
            )
          })}
        </div>

        {category.units.some(u => u.isKorean) && showKorean && (
          <div className={styles.koreanNote}>
            <strong>한국 전통·생활 단위 안내</strong> — 보라색으로 표시된 단위는 한국 전통(자·척·근·돈·홉·되·평) 또는 생활(종이컵·소주잔·밥숟가락) 단위입니다.
            {categoryId === 'weight' && ' 1근은 품목에 따라 달라 고기는 600g, 채소·과일은 375g(시장에선 400g으로 어림)이고, 중국 1근은 500g입니다.'}
            {categoryId === 'length' && ' 한국 1리(393m)는 일본 1리(3,927m)와 다르므로 옛 문헌 해석 시 주의가 필요합니다.'}
          </div>
        )}
      </div>

      {/* 카테고리별 정보 */}
      {categoryId === 'temperature' && (
        <div className={styles.infoBox}>
          <strong>온도 변환 공식</strong> — ℉ = ℃ × 9/5 + 32 / K = ℃ + 273.15. 일상에서 자주 쓰는 환산: <strong>0℃ = 32℉</strong>(어는점) · <strong>100℃ = 212℉</strong>(끓는점) · <strong>37℃ = 98.6℉</strong>(체온).
        </div>
      )}
      {categoryId === 'data' && (
        <div className={styles.infoBox}>
          <strong>1024 vs 1000 차이</strong> — KB·MB·GB는 SI(1,000)로 정의되지만 OS·메모리는 1,024 단위를 쓰는 경우가 많습니다. 정확한 표기는 <strong>KiB·MiB·GiB</strong>(1024)이지만 마케팅·하드디스크는 KB(1000)를 사용해 차이가 발생합니다.
        </div>
      )}
      {categoryId === 'energy' && (
        <div className={styles.infoBox}>
          <strong>에너지(kWh) vs 전력(kW) 주의</strong> — 이 변환기는 <strong>에너지량</strong>(J·Wh·BTU)을 환산합니다. 에어컨·냉동톤의 &quot;12,000 BTU&quot;는 사실 시간당 값(BTU/h)인 <strong>냉방능력(전력)</strong>이라 kW 단위예요. <strong>12,000 BTU = 3.52 kWh</strong>(에너지)와 <strong>12,000 BTU/h = 3.52 kW</strong>(전력)는 숫자만 같고 물리량이 다릅니다(둘 다 3,600으로 나눠 값이 일치).
        </div>
      )}
      {categoryId === 'speed' && (
        <div className={styles.infoBox}>
          <strong>일상 속도 어림값</strong> — 걷기 4km/h · 빠른 걷기 6km/h · 조깅 8km/h · 러닝 10km/h · 자전거 15~25km/h · 자동차 60~100km/h.
        </div>
      )}
      {categoryId === 'pressure' && (
        <div className={styles.infoBox}>
          <strong>일상 압력 참고</strong> — 자동차 타이어 약 30~36 psi (2.07~2.48 bar) · 혈압 정상 약 120/80 mmHg · 1기압(atm) = 1.013 bar = 760 mmHg.
        </div>
      )}
      {categoryId === 'time' && (
        <div className={styles.infoBox}>
          <strong>근무시간 변환</strong> — 근무주는 법정 주 40시간, 근무월은 주휴를 포함한 월 209시간, 근무년은 2,508시간(209시간 × 12)으로 환산합니다. 예를 들어 근무시간 209를 입력하면 근무월 1이 나옵니다. 시급 환산은 <a href="/tools/finance/salary" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>연봉 실수령액 계산기</a>의 &#39;체감 시급 보기&#39; 옵션 활용을 권장합니다.
        </div>
      )}
      {categoryId === 'brix' && (
        <div className={styles.infoBox}>
          <strong>당도·염도 활용 가이드</strong> — <strong>잼/청 실온 보관용 65°Bx 이상</strong>(시판 잼은 60~68°Bx) · 그보다 낮은 수제는 냉장 보관. <strong>김치 절임 7~10염%</strong>(배추 무게 대비 소금) · <strong>장아찌 15~20염%</strong> · <strong>오이지 10~12염%</strong> · <strong>음료수 8~12°Bx</strong> · <strong>해수 약 3.5염%(35‰)</strong>. 모든 값은 수용액 가정(밀도 1 g/mL)이며, 고농도 시럽·꿀은 밀도 보정이 필요할 수 있습니다.
        </div>
      )}
      {categoryId === 'concentration' && (
        <>
          <div className={styles.infoBox}>
            <strong>농도 단위 한눈에</strong> — <strong>1% = 10,000 ppm = 10,000,000 ppb = 10 g/L = 10,000 mg/L</strong> (수용액 가정). <strong>해수 35‰</strong> · <strong>수돗물 잔류염소 0.1~0.5 ppm</strong> · <strong>비료 EC 1.5~3.0 mS/cm(약 1,000~2,000 ppm)</strong>. <strong>mol/L</strong>은 분자량이 필요해 본 도구에는 없으며, 아래 FAQ에 g/L→mol/L 환산 공식을 정리했습니다.
          </div>
          <div style={{ background: 'rgba(255,138,62,0.06)', border: '1px solid rgba(255,138,62,0.40)', borderRadius: 10, padding: '11px 14px', fontSize: 15, color: 'var(--text)', lineHeight: 1.75, fontFamily: 'var(--font-sans)' }}>
            <strong style={{ color: 'var(--warning)' }}>약품·소독액 안전 안내</strong> — 락스(차아염소산나트륨)·과산화수소·산성 세제 등은 농도가 낮아도 피부·호흡기 자극을 일으킬 수 있습니다. 환기·장갑·고글 착용 필수, 산성 + 염소계 혼합 절대 금지(유독가스 발생). 정확한 사용 농도·반응 시간은 제조사 표기 또는 식약처·질병청 가이드를 따르세요.
          </div>
        </>
      )}
      {categoryId === 'angle' && (
        <div className={styles.infoBox}>
          <strong>각도·기울기 활용</strong> — <strong>도로 표지판 5%</strong>(완만) · <strong>10%</strong>(가파름) · <strong>15% 이상</strong>(매우 가파름). <strong>철도 구배 ≤ 25‰</strong>(고속선) · <strong>하수관 1/100~1/50</strong>(자연 흐름) · <strong>한옥 지붕 물매 4~6치</strong>(낮음) · <strong>7~9치</strong>(보통) · <strong>10치 이상</strong>(가파름·45°+). 5% 경사 ≈ 2.86°, 10% ≈ 5.71°, 1/100 ≈ 0.57°.
        </div>
      )}
    </div>
  )
}
