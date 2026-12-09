'use client'

import { useState, useMemo, useId } from 'react'
import Link from 'next/link'
import ShareResult from '@/components/ShareResult'
import RollingNumber from '@/components/RollingNumber'
import { useUrlParams, numParam, oneOf } from '@/components/useUrlParams'
import {
  BANDS, NHIS_2024, calcWeightRank, rankAcrossBands, bandQuantiles, weightPdf, weightQuantile, weightCdf, findBand,
  weightInputError, WEIGHT_MIN, WEIGHT_MAX, WEIGHT_DEFAULT_BAND, type Sex, type WeightBand,
} from './weightRankData'
import s from './weight-rank.module.css'
import ResultBand from '@/components/ResultBand'

const SEX_LABEL: Record<Sex, string> = { M: '남성', F: '여성' }
const kg1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** 가운데 값 ±0.5kg 사이에 드는 비율(%p) — '1kg이 순위를 몇 칸 옮기나' */
function oneKgStep(band: WeightBand): number {
  const m = weightQuantile(band, 0.5)
  return Math.round((weightCdf(band, m + 0.5) - weightCdf(band, m - 0.5)) * 1000) / 10
}

/** 받침 있으면 a, 없으면 b — '35~39세가' · '80세 이상은' */
function josa(word: string, a: string, b: string): string {
  const c = word.charCodeAt(word.length - 1)
  const has = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0
  return word + (has ? a : b)
}

/** 연령대 비교 설명 — 문장 속 숫자도 표(BANDS)에서 꺼낸다 */
function acrossNote(sex: Sex): string {
  const list = BANDS[sex]
  const heaviest = list.reduce((a, b) => (b.mean > a.mean ? b : a))
  const oldest = list[list.length - 1]
  const youngest = list[0]
  return `${SEX_LABEL[sex]} 평균은 ${josa(heaviest.label, '이', '가')} ${kg1(heaviest.mean)}kg으로 가장 무겁고, ${josa(youngest.label, '은', '는')} ${kg1(youngest.mean)}kg, ${josa(oldest.label, '은', '는')} ${kg1(oldest.mean)}kg이에요. 같은 몸무게라도 평균이 가벼운 연령대일수록 줄의 뒤쪽(무거운 쪽)에 섭니다.`
}

/** 로그정규 분포 곡선 — 내 몸무게보다 가벼운 쪽을 칠한다. 축 숫자는 SVG 밖(HTML)에 둔다(글자 크기 보장) */
function DistCurve({ band, kg }: { band: WeightBand; kg: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const W = 400, H = 120, PAD = 8
  const xMin = weightQuantile(band, 0.002), xMax = weightQuantile(band, 0.998)
  const xToPx = (x: number) => PAD + ((x - xMin) / (xMax - xMin)) * (W - PAD * 2)
  const steps = 90
  const xs = Array.from({ length: steps + 1 }, (_, i) => xMin + ((xMax - xMin) * i) / steps)
  const peak = Math.max(...xs.map((x) => weightPdf(band, x)))
  const yOf = (x: number) => H - PAD - (weightPdf(band, x) / peak) * (H - PAD * 2)
  const pts = xs.map((x) => `${xToPx(x).toFixed(1)},${yOf(x).toFixed(1)}`)
  const mx = Math.min(Math.max(kg, xMin), xMax)
  const area = xs.filter((x) => x <= mx).map((x) => `${xToPx(x).toFixed(1)},${yOf(x).toFixed(1)}`)
  area.push(`${xToPx(mx).toFixed(1)},${yOf(mx).toFixed(1)}`)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.curve} role="img"
      aria-label={`평균 ${band.mean}kg 몸무게 분포 곡선에서 ${kg}kg의 위치`}>
      <defs>
        <linearGradient id={`wr-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.32" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <polygon points={`${PAD},${H - PAD} ${area.join(' ')} ${xToPx(mx).toFixed(1)},${H - PAD}`} fill={`url(#wr-fill-${uid})`} />
      <polyline points={pts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" />
      <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="var(--border)" strokeWidth="1" />
      <line x1={xToPx(mx)} y1={yOf(mx)} x2={xToPx(mx)} y2={H - PAD} stroke="var(--danger)" strokeWidth="2" strokeDasharray="4 3" />
      <circle cx={xToPx(mx)} cy={yOf(mx)} r="4" fill="var(--danger)" />
    </svg>
  )
}

export default function WeightRankClient() {
  const [sex, setSex] = useState<Sex>('M')
  const [bandId, setBandId] = useState(WEIGHT_DEFAULT_BAND)
  const [weight, setWeight] = useState('')

  // 공유 링크(?g=F&a=25-29)·안내 링크(?w=)로 열면 같은 입력으로 — 마운트 뒤 1회, 허용 값만
  useUrlParams((p) => {
    const g = oneOf(p, 'g', ['M', 'F'] as const)
    const a = p.get('a')
    const w = numParam(p, 'w', WEIGHT_MIN, WEIGHT_MAX)
    if (g) setSex(g)
    if (a && findBand(g ?? 'M', a)) setBandId(a)
    if (w !== null) setWeight(String(w))
  })

  const band = findBand(sex, bandId) ?? BANDS[sex][0]
  const result = useMemo(() => calcWeightRank(sex, band.id, weight), [sex, band.id, weight])
  const across = useMemo(() => rankAcrossBands(sex, weight), [sex, weight])
  const inputError = weightInputError(weight)
  const q = bandQuantiles(band)
  const sexLabel = SEX_LABEL[sex]

  return (
    <div className={s.wrap}>
      {/* 입력 */}
      <div className={s.card}>
        <div className={s.sexRow} role="group" aria-label="성별 선택">
          {(['M', 'F'] as const).map((g) => (
            <button key={g} type="button" className={`${s.sexBtn} ${sex === g ? s.on : ''}`}
              aria-pressed={sex === g} onClick={() => setSex(g)}>{SEX_LABEL[g]}</button>
          ))}
        </div>

        <p className={s.bandLabel} id="wr-band-label">나이(만)</p>
        <div className={s.bandGrid} role="group" aria-labelledby="wr-band-label">
          {BANDS[sex].map((b) => (
            <button key={b.id} type="button"
              className={`${s.bandBtn} ${b.id === band.id ? s.on : ''}`}
              aria-pressed={b.id === band.id}
              onClick={() => setBandId(b.id)}>
              {b.label}
            </button>
          ))}
        </div>

        <div className={s.inputRow}>
          <label className={s.inputLabel} htmlFor="wr-weight">내 몸무게</label>
          <input id="wr-weight" className={s.input}
            type="text" inputMode="decimal" placeholder={band.mean.toFixed(0)} autoComplete="off"
            value={weight}
            onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, '').slice(0, 6))} />
          <span className={s.unit}>kg</span>
        </div>
        {inputError && <p className={s.warn} role="alert">{inputError}</p>}
        {result?.warning && <p className={s.warn}>{result.warning}</p>}
      </div>

      {/* 결과 */}
      <ResultBand>
        <div className={`${s.resultCard} ui-receipt`} role="status">
          <p className={s.resultLabel}>같은 {sexLabel} {band.label} 100명을 가벼운 순으로 세우면</p>
          {result ? (
            <>
              <p className={s.hero}>
                <RollingNumber value={String(result.rankFromLight)} /><span className={s.heroUnit}>번째</span>
              </p>
              <p className={s.resultSub}>
                평균 {kg1(band.mean)}kg보다{' '}
                <strong>{result.diff === 0 ? '차이 없음' : `${kg1(Math.abs(result.diff))}kg ${result.diff > 0 ? '무거워요' : '가벼워요'}`}</strong>
                {' '}· 무거운 쪽에서는 {result.rankFromHeavy}번째
              </p>
              <div className={s.curveBox}>
                <DistCurve band={band} kg={result.kg} />
                <div className={s.ticks} aria-hidden="true">
                  <span>가벼운 5% <b>{kg1(q[0])}</b></span>
                  <span>가운데 <b>{kg1(q[2])}</b></span>
                  <span>무거운 5% <b>{kg1(q[4])}</b></span>
                </div>
                <p className={s.curveNote}>
                  칠한 부분이 나보다 가벼운 사람(약 {result.lighterPct.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%)이에요.
                  {sexLabel} {band.label} 평균 {kg1(band.mean)}kg · 표준편차 {kg1(band.sd)}kg(2024 국민체력측정통계)로 그린 곡선입니다.
                </p>
              </div>
              {result.clamped && (
                <p className={s.tailNote}>
                  가장 {result.clamped === 'light' ? '가벼운' : '무거운'}{' '}0.1% 바깥이에요. 분포의 끝에서는 모델 오차가 커서 정확한 순위보다 &lsquo;끝자리&rsquo;로 보는 편이 맞습니다.
                </p>
              )}
              <p className={s.bmiHint}>
                몸무게 순위는 체형 판정이 아니에요. 키를 함께 넣어 비만도를 보려면 <Link href="/tools/health/bmi">BMI 계산기</Link>로 이어 가세요.
              </p>
            </>
          ) : (
            <p className={s.emptyNote}>몸무게(kg)를 넣으면 2024 국민체력측정통계로 100명 중 몇 번째인지 계산해요.</p>
          )}
        </div>
      </ResultBand>

      {/* 결과 공유 — 성별·연령대·순위만(몸무게는 담지 않는다) */}
      {result && (
        <ShareResult
          card={{
            tool: '몸무게 백분위 계산기',
            context: `${sexLabel} · ${band.label}`,
            label: `같은 ${sexLabel} ${band.label} 100명 중`,
            value: `가벼운 쪽에서 ${result.rankFromLight}번째`,
            lines: [
              { label: '무거운 쪽에서', value: `${result.rankFromHeavy}번째` },
              { label: '나보다 가벼운 사람', value: `약 ${result.lighterPct.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}%` },
            ],
            basis: '2024 국민체력측정통계로 추정 · 몸무게는 담지 않았어요',
          }}
          path="/tools/life/weight-rank"
          params={{ g: sex, a: band.id }}
          text={`같은 ${sexLabel} ${band.label} 100명 중 몸무게가 가벼운 쪽에서 ${result.rankFromLight}번째`}
          fileName="youtil-weight-rank"
          note="이미지와 링크에는 몸무게가 들어가지 않아요"
        />
      )}

      {/* 연령대별 비교 */}
      {result && across.length > 0 && (
        <div className={s.card}>
          <p className={s.groupLabel}>같은 몸무게, 다른 나이라면?</p>
          <div className={s.acrossGrid}>
            {across.map(({ band: b, rankFromLight }) => (
              <div key={b.id} className={`${s.acrossItem} ${b.id === band.id ? s.acrossOn : ''}`}>
                <span className={s.acrossBand}>{b.label}</span>
                <span className={s.acrossVal}>{rankFromLight}번째</span>
              </div>
            ))}
          </div>
          <p className={s.groupNote}>
            칸마다 그 나이대 100명을 가벼운 순으로 세웠을 때의 자리예요. {acrossNote(sex)}
          </p>
        </div>
      )}

      {/* 분위 표 */}
      <div className={s.card}>
        <p className={s.groupLabel}>{sexLabel} {band.label} 몸무게 분포 (추정, kg)</p>
        <div className={s.tableScroll}>
          <table className={s.refTable}>
            <thead>
              <tr>
                {['가벼운 5%', '25%', '가운데', '75%', '무거운 5%'].map((hd) => <th scope="col" key={hd}>{hd}</th>)}
              </tr>
            </thead>
            <tbody>
              <tr>{q.map((v, i) => <td key={i}>{kg1(v)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className={s.groupNote}>
          2024년 평균·표준편차로 만든 로그정규분포의 분위예요. 가운데 50%는 {kg1(q[1])}~{kg1(q[3])}kg 사이에 있고,
          무거운 쪽 꼬리가 더 길어서 가운데 값({kg1(q[2])}kg)이 평균({kg1(band.mean)}kg)보다 조금 가볍습니다.
        </p>
      </div>

      {/* 참고 통계 */}
      <div className={s.card}>
        <p className={s.groupLabel}>참고 통계</p>
        <ul className={s.factList}>
          <li>2024년 건강검진 수검자 평균 몸무게: 남성 <strong>{kg1(NHIS_2024.M.overall)}kg</strong> · 여성 <strong>{kg1(NHIS_2024.F.overall)}kg</strong> (국민건강보험공단)</li>
          <li>{sexLabel} {band.label}에서 1kg 차이는 가운데 근처에서 순위를 약 {oneKgStep(band)}칸 옮겨요. 몸무게는 하루 안에도 식사·수분에 따라 오르내리니 같은 조건(아침 공복 등)에서 잰 값을 넣으세요.</li>
        </ul>
      </div>
    </div>
  )
}
