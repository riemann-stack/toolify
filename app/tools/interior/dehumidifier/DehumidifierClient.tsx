'use client'

import { useState, useMemo } from 'react'
import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import {
  HOME_TYPES, ENV_FACTORS, PRODUCT_TIERS, KEPCO_RESIDENTIAL_TIER_KRW, MAX_HOURS_PER_DAY, DEFAULT_WON_PER_KWH,
  calcDehumidifier, pyeongToSqm, sqmToPyeong,
} from './dehumidifierData'
import s from './dehumidifier.module.css'
import ResultBand from '@/components/ResultBand'

type AreaUnit = 'pyeong' | 'sqm'

export default function DehumidifierClient() {
  const [area, setArea] = useState('20')
  const [unit, setUnit] = useState<AreaUnit>('pyeong')
  const [home, setHome] = useState('apt')
  const [env, setEnv] = useState('normal')
  const [hours, setHours] = useState('6')
  const [won, setWon] = useState(String(DEFAULT_WON_PER_KWH))

  const areaNum = parseFloat(area) || 0
  const areaSqm = unit === 'pyeong' ? pyeongToSqm(areaNum) : areaNum
  const valid = areaNum > 0

  const homeType = HOME_TYPES.find((h) => h.id === home) ?? HOME_TYPES[0]
  const envFactor = ENV_FACTORS.find((e) => e.id === env) ?? ENV_FACTORS[0]

  const result = useMemo(() => {
    if (!valid) return null
    return calcDehumidifier(
      areaSqm,
      homeType.coeff,
      envFactor.mult,
      parseFloat(hours) || 0,
      parseFloat(won) || 0,
    )
  }, [valid, areaSqm, homeType.coeff, envFactor.mult, hours, won])

  const fmt = (n: number, d = 1) => n.toLocaleString('ko-KR', { maximumFractionDigits: d })

  /* 단위 전환 시 입력값도 환산 — 20평을 ㎡로 바꾸면 '20'이 20㎡(약 6평)로 조용히 바뀌던 문제 방지 */
  const switchUnit = (u: AreaUnit) => {
    if (u === unit) return
    const v = parseFloat(area)
    if (Number.isFinite(v) && v > 0) {
      const converted = u === 'sqm' ? pyeongToSqm(v) : sqmToPyeong(v)
      setArea(String(Math.round(converted * 10) / 10))
    }
    setUnit(u)
  }

  return (
    <div className={s.wrap}>
      {/* 입력 — 카드 하나: 면적(단위는 칸 옆) → 주거 유형 → 습도 환경 */}
      <div className={s.card}>
        <div className={s.fieldHead}>
          <label className={s.fieldLabel} htmlFor="dehum-area">공간 면적</label>
          {valid && (
            <span className={s.subHint}>
              ≈ {unit === 'pyeong' ? `${fmt(areaSqm)} ㎡` : `${fmt(areaSqm / 3.305785)} 평`}
            </span>
          )}
        </div>
        <div className={s.inputRow}>
          <input
            id="dehum-area"
            type="number"
            inputMode="decimal"
            min={0}
            step={unit === 'pyeong' ? 1 : 3}
            className={s.input}
            value={area}
            onChange={(e) => setArea(e.target.value)}
            aria-label={`공간 면적 (${unit === 'pyeong' ? '평' : '제곱미터'})`}
          />
          <div className={s.unitToggle} role="group" aria-label="면적 단위">
            {(['pyeong', 'sqm'] as AreaUnit[]).map((u) => (
              <button key={u} type="button"
                aria-pressed={unit === u}
                className={`${s.unitBtn} ${unit === u ? s.unitBtnActive : ''}`}
                onClick={() => switchUnit(u)}>
                {u === 'pyeong' ? '평' : '㎡'}
              </button>
            ))}
          </div>
        </div>

        <div className={s.sec}>
          <p className={s.groupLabel} id="dehum-home-label">주거 유형</p>
          <div className={s.chipRow} role="group" aria-labelledby="dehum-home-label">
            {HOME_TYPES.map((h) => (
              <button key={h.id} type="button"
                aria-pressed={home === h.id}
                className={`${s.chip} ${home === h.id ? s.chipActive : ''}`}
                onClick={() => setHome(h.id)}>
                {h.name}
              </button>
            ))}
          </div>
          <p className={s.secNote}>{homeType.note}</p>
        </div>

        <div className={s.sec}>
          <div className={s.groupHead}>
            <p className={s.groupLabel} id="dehum-env-label">습도 환경</p>
            <span className={s.groupSub}>중복 상황은 더 습한 쪽 선택</span>
          </div>
          <div className={s.chipGrid2} role="group" aria-labelledby="dehum-env-label">
            {ENV_FACTORS.map((e) => (
              <button key={e.id} type="button"
                aria-pressed={env === e.id}
                className={`${s.chip} ${env === e.id ? s.chipActive : ''}`}
                onClick={() => setEnv(e.id)}>
                {e.name}
              </button>
            ))}
          </div>
          <p className={s.secNote}>{envFactor.note}</p>
        </div>
      </div>

      {/* 결과 */}
      {result ? (
        <ResultBand>
          <div className={`${s.resultCard} ui-receipt`} role="status">
            <p className={s.resultLabel}>하루 제거 수분량 (실사용 추정)</p>
            <p className={s.hero}>
              <RollingNumber value={fmt(result.dailyLiters)} /><span className={s.heroUnit}>L / 일</span>
            </p>
            <p className={s.resultSub}>
              {homeType.name} · {envFactor.name} 기준 · {fmt(areaSqm)}㎡
            </p>
  
            <div className={s.tierBox}>
              <div className={s.tierMain}>
                <span className={s.tierLabel}>권장 제품 용량</span>
                <strong className={s.tierValue}>{result.exceedsMax ? `${result.tier.label} × ${result.units}대` : result.tier.label}</strong>
                <span className={s.tierSpace}>{result.exceedsMax ? '가정용 최대 등급을 넘는 필요량' : result.tier.space}</span>
              </div>
              {result.exceedsMax ? (
                <p className={s.tierNote}>
                  하루 필요량({fmt(result.dailyLiters)}L)이 가정용 최대 등급 정격({result.tier.ratedL}L/일)을 넘습니다. 공간을 나눠 {result.tier.label} {result.units}대를 함께 돌리거나 업소용 대용량 제품을 검토하세요. 아래 전기요금은 {result.units}대 기준입니다.
                </p>
              ) : (
                <p className={s.tierNote}>
                  제품 정격({result.tier.ratedL}L/일)은 국내 KS C 9317 기준 27℃·60%RH에서 24시간 연속 운전한 시험값입니다. 실제 제거량은 방 온습도·습도 설정에 따라 달라지니 계산값과 같거나 조금 큰 등급을 고르세요.
                </p>
              )}
            </div>
  
            <div className={s.powerBox}>
              <div className={s.powerRow}>
                <span className={s.powerKey}>정격 소비전력</span>
                <span className={s.powerVal}>{result.tier.watt} W{result.units > 1 ? ` × ${result.units}대` : ''}</span>
              </div>
              <div className={s.powerRow}>
                <span className={s.powerKey}>월 소비전력량</span>
                <span className={s.powerVal}>{fmt(result.monthlyKwh)} kWh</span>
              </div>
              <div className={`${s.powerRow} ${s.powerRowMain}`}>
                <span className={s.powerKey}>월 추가 전기요금</span>
                <span className={s.powerValMain}>약 {fmt(result.monthlyCost, 0)} 원</span>
              </div>
            </div>
  
            {/* 가동시간·단가 */}
            <div className={s.assumeRow}>
              <div className={s.assumeField}>
                <label className={s.assumeLabel} htmlFor="dehum-hours">하루 가동</label>
                <div className={s.assumeInputWrap}>
                  <input id="dehum-hours" type="number" inputMode="decimal" min={0} max={MAX_HOURS_PER_DAY}
                    className={s.assumeInput} value={hours}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value)
                      setHours(Number.isFinite(v) && v > MAX_HOURS_PER_DAY ? String(MAX_HOURS_PER_DAY) : e.target.value)
                    }} aria-label="하루 가동시간(시간)" />
                  <span className={s.assumeUnit}>시간</span>
                </div>
              </div>
              <div className={s.assumeField}>
                <label className={s.assumeLabel} htmlFor="dehum-won">전기요금 단가</label>
                <div className={s.assumeInputWrap}>
                  <input id="dehum-won" type="number" inputMode="numeric" min={0}
                    className={s.assumeInput} value={won}
                    onChange={(e) => setWon(e.target.value)} aria-label="전기요금 단가(원/kWh)" />
                  <span className={s.assumeUnit}>원/kWh</span>
                </div>
              </div>
            </div>
            <p className={s.assumeNote}>
              주택용 전력량요금은 누진 구간에 따라 {KEPCO_RESIDENTIAL_TIER_KRW.tier1}원·{KEPCO_RESIDENTIAL_TIER_KRW.tier2}원·{KEPCO_RESIDENTIAL_TIER_KRW.tier3}원/kWh로 오릅니다. 여름(7~8월) 3단계(450kWh 초과)는 kWh당 {KEPCO_RESIDENTIAL_TIER_KRW.tier3}원이며 기후환경·연료비조정요금과 부가세는 별도입니다. 정확한 요금은 <a href="https://cyber.kepco.co.kr" target="_blank" rel="noopener noreferrer">한전 사이버지점</a>에서 확인하세요.
            </p>
          </div>
        </ResultBand>
      ) : (
        <div className={s.card} role="status">
          <p className={s.emptyNote}>
            0보다 큰 면적을 입력하면 하루 제거 수분량과 권장 제품 용량, 월 전기요금을 계산합니다.
          </p>
        </div>
      )}

      {/* 제품 등급 표 */}
      <div className={s.card}>
        <p className={s.groupLabel}>시판 제품 용량 등급</p>
        <div className={s.tierList}>
          {PRODUCT_TIERS.map((t) => (
            <div key={t.ratedL}
              className={`${s.tierRow} ${result?.tier.ratedL === t.ratedL ? s.tierRowActive : ''}`}>
              <strong className={s.tierRowL}>{t.label}</strong>
              <span className={s.tierRowSpace}>{t.space}</span>
              <span className={s.tierRowWatt}>{t.watt}W</span>
              {result?.tier.ratedL === t.ratedL && <span className={s.tierRowBadge}>추천</span>}
            </div>
          ))}
        </div>
      </div>

      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/interior/ac-capacity', label: '에어컨 평형 계산기' },
          { href: '/tools/interior/ventilation', label: '환기량 계산기' },
          { href: '/tools/life/laundry-dry', label: '빨래 건조 시간 계산기' },
        ]}
        sources={[
          { label: '한국환경산업기술원 실내공기질', href: 'https://www.keiti.re.kr' },
        ]}
      >
        제습량은 업계 통용 가이드(아파트 평당 약 0.76L·주택 1.02L)에 습도 환경 보정을 곱한 추정치입니다. 실제 필요량은 외기 습도·환기·침수 이력에 따라 달라지며, 제품 정격은 제조사 스펙(시험 조건 — KS C 9317은 27℃·60%RH, 해외 제품은 30℃·80% 등 다를 수 있음)을 확인하세요.
      </Disclaimer>
    </div>
  )
}
