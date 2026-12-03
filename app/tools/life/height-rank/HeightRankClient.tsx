'use client'

import { useState, useMemo, useId } from 'react'
import Disclaimer from '@/components/Disclaimer'
import ShareResult from '@/components/ShareResult'
import { useUrlParams, numParam, oneOf } from '@/components/useUrlParams'
import {
  BANDS, OVERALL_MEAN, MMA_2024_MEAN, BAND_SAMPLE_TOTAL, MODEL_FIT, calcHeightRank, rankAcrossBands, medianOneCmPp,
  topLabel, sanitizeHeightInput, rangeWarningReady, tallestBand, oldestBand, TAIL_CLAMP_PCT,
  type Gender,
} from './heightRankData'
import s from './height-rank.module.css'
import RollingNumber from '@/components/RollingNumber'
import ResultBand from '@/components/ResultBand'

/** 정규분포 곡선 SVG (실측 평균·SD 축) + 눈금 글자(HTML, 13px — SVG 글자는 휴대폰에서 7px 아래로 작아진다) */
function BellCurve({ mean, sd, height }: { mean: number; sd: number; height: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const W = 400, H = 130, PAD = 10
  const xMin = mean - 4 * sd, xMax = mean + 4 * sd
  const xToPx = (x: number) => PAD + ((x - xMin) / (xMax - xMin)) * (W - PAD * 2)
  const pdf = (x: number) => Math.exp(-((x - mean) ** 2) / (2 * sd * sd))
  const steps = 80
  const pts: string[] = []
  for (let i = 0; i <= steps; i++) {
    const x = xMin + ((xMax - xMin) * i) / steps
    const y = H - PAD - pdf(x) * (H - PAD * 2)
    pts.push(`${xToPx(x).toFixed(1)},${y.toFixed(1)}`)
  }
  const curve = pts.join(' ')
  const hx = Math.min(Math.max(height, xMin), xMax)
  const hPx = xToPx(hx)
  const hY = H - PAD - pdf(hx) * (H - PAD * 2)
  const areaPts = pts.filter((_, i) => xMin + ((xMax - xMin) * i) / steps <= hx)
  const ticks = [mean - 2 * sd, mean, mean + 2 * sd]

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.curve} role="img"
        aria-label={`평균 ${mean}cm 정규분포 곡선에서 내 키 ${height}cm 위치`}>
        <defs>
          <linearGradient id={`hr-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        {areaPts.length > 1 && (
          <polygon
            points={`${PAD},${H - PAD} ${areaPts.join(' ')} ${areaPts[areaPts.length - 1].split(',')[0]},${H - PAD}`}
            fill={`url(#hr-fill-${uid})`}
          />
        )}
        <polyline points={curve} fill="none" stroke="var(--accent)" strokeWidth="2" />
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="var(--border)" strokeWidth="1" />
        {ticks.map((t, i) => (
          <line key={i} x1={xToPx(t)} y1={H - PAD} x2={xToPx(t)} y2={H - PAD + 5} stroke="var(--border-hover)" strokeWidth="1" />
        ))}
        <line x1={hPx} y1={hY} x2={hPx} y2={H - PAD} stroke="var(--danger)" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx={hPx} cy={hY} r="4" fill="var(--danger)" />
      </svg>
      <div className={s.ticks} aria-hidden="true">
        {ticks.map((t, i) => (
          <span key={i} style={{ left: `${((xToPx(t) / W) * 100).toFixed(2)}%` }}>
            {i === 1 ? `평균 ${t.toFixed(0)}cm` : `${t.toFixed(0)}cm`}
          </span>
        ))}
      </div>
    </>
  )
}

export default function HeightRankClient() {
  const [gender, setGender] = useState<Gender>('M')
  const [bandId, setBandId] = useState('25-29')
  const [height, setHeight] = useState('')
  /** 키 칸을 떠났는가 — 범위 경고는 칸을 떠났거나 세 자리를 다 넣은 뒤에만(입력 중 깜빡임 방지) */
  const [blurred, setBlurred] = useState(false)

  // 공유 링크(?g=M&a=25-29&h=181)로 열면 같은 입력으로 — 마운트 뒤 1회, 허용 값만
  useUrlParams((p) => {
    const g = oneOf(p, 'g', ['M', 'F'] as const)
    const a = p.get('a')
    const hv = numParam(p, 'h', 100, 230)
    if (g) setGender(g)
    if (a && BANDS[g ?? 'M'].some((b) => b.id === a)) setBandId(a)
    if (hv !== null) setHeight(String(hv))
  })

  const result = useMemo(() => calcHeightRank(gender, bandId, height), [gender, bandId, height])
  const across = useMemo(() => rankAcrossBands(gender, height), [gender, height])
  const band = BANDS[gender].find((b) => b.id === bandId)!
  const h = parseFloat(height)
  const show = !!result && !result.warning
  const showWarn = !!result?.warning && rangeWarningReady(height, blurred)
  const gLabel = gender === 'M' ? '남성' : '여성'
  const tallest = tallestBand(gender)
  const oldest = oldestBand(gender)

  return (
    <div className={s.wrap}>
      {/* 입력 */}
      <div className={s.card}>
        <div className={s.genderRow} role="group" aria-label="성별 선택">
          <button type="button" className={`${s.genderBtn} ${gender === 'M' ? s.on : ''}`}
            aria-pressed={gender === 'M'} onClick={() => setGender('M')}>남성</button>
          <button type="button" className={`${s.genderBtn} ${gender === 'F' ? s.on : ''}`}
            aria-pressed={gender === 'F'} onClick={() => setGender('F')}>여성</button>
        </div>

        <div className={s.bandGrid} role="group" aria-label="연령대 선택">
          {BANDS[gender].map((b) => (
            <button key={b.id} type="button"
              className={`${s.bandBtn} ${b.id === bandId ? s.on : ''}`}
              aria-pressed={b.id === bandId}
              onClick={() => setBandId(b.id)}>
              {b.label}
            </button>
          ))}
        </div>

        <div className={s.heightRow}>
          <label className={s.heightLabel} htmlFor="hr-height">내 키</label>
          <input id="hr-height" className={s.heightInput}
            type="text" inputMode="decimal" placeholder={`예: ${band.mean.toFixed(0)}`} autoComplete="off"
            value={height}
            aria-invalid={showWarn || undefined}
            aria-describedby={showWarn ? 'hr-height-warn' : undefined}
            onFocus={() => setBlurred(false)}
            onBlur={() => setBlurred(true)}
            onChange={(e) => setHeight(sanitizeHeightInput(e.target.value))} />
          <span className={s.unit}>cm</span>
        </div>
        {showWarn && <p className={s.warn} id="hr-height-warn" role="alert">{result!.warning}</p>}
      </div>

      {/* 결과 — 바뀌면 읽어 주는 칸(role=status)은 처음부터 두고, 결과 한 줄과 설명 한 문장만 담는다 */}
      <ResultBand>
        <div className={`${s.resultCard} ui-receipt`}>
          <p className={s.resultLabel}>
            같은 {gLabel} {band.label} 중에서
          </p>
          <div role="status">
            {show && result && (
              <>
                <p className={s.hero}>
                  {result.clamped ? topLabel(result.topPct, result.clamped) : (
                    <>상위 <RollingNumber value={result.topPct.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} /><span className={s.heroUnit}>%</span></>
                  )}
                </p>
                <p className={s.resultSub}>
                  100명이 키순으로 서면 <strong>앞에서 약 {result.rankIn100}번째</strong> ·
                  평균 {band.mean.toFixed(1)}cm보다 {result.diff >= 0 ? `${result.diff.toFixed(1)}cm 큼` : `${Math.abs(result.diff).toFixed(1)}cm 작음`}
                </p>
              </>
            )}
          </div>
          {show && result ? (
            <>
              {isFinite(h) && h > 0 && (
                <div className={s.curveBox}>
                  <BellCurve mean={band.mean} sd={band.sd} height={h} />
                  <p className={s.curveNote}>
                    {gLabel} {band.label} 분포 (평균 {band.mean.toFixed(1)} · 표준편차 {band.sd.toFixed(1)}cm, 표본 {band.n.toLocaleString('ko-KR')}명)
                  </p>
                </div>
              )}
              {result.clamped && (
                <p className={s.tailNote}>극단 구간(상·하위 {TAIL_CLAMP_PCT}% 밖)은 정규분포 근사 오차가 커져 &lsquo;이내&rsquo;로만 표시해요.</p>
              )}
            </>
          ) : (
            <p className={s.emptyNote}>키(cm)를 입력하면 사이즈코리아 8차 실측 통계 기준 백분위를 계산해요.</p>
          )}
        </div>
      </ResultBand>

      {/* 결과 공유 — 이미지·링크(키·성별·연령대만 담는다) */}
      {show && result && isFinite(h) && h > 0 && (
        <ShareResult
          card={{
            tool: '키 백분위 계산기',
            context: `${gLabel} · ${band.label} · 키 ${h}cm`,
            label: `같은 ${gLabel} ${band.label} 100명 중`,
            value: topLabel(result.topPct, result.clamped),
            lines: [
              { label: '100명이 키순으로 서면', value: `앞에서 약 ${result.rankIn100}번째` },
              { label: `평균 ${band.mean.toFixed(1)}cm보다`, value: `${result.diff >= 0 ? '+' : '−'}${Math.abs(result.diff).toFixed(1)}cm` },
            ],
            basis: '사이즈코리아 8차 인체치수조사 실측 통계로 추정',
          }}
          path="/tools/life/height-rank"
          params={{ g: gender, a: bandId, h }}
          text={`키 ${h}cm는 ${gLabel} ${band.label} 중 ${topLabel(result.topPct, result.clamped)}`}
          fileName="youtil-height-rank"
        />
      )}

      {/* 연령대별 비교 */}
      {show && across.length > 0 && (
        <div className={s.card}>
          <p className={s.groupLabel}>같은 키, 다른 연령대라면?</p>
          <div className={s.acrossGrid}>
            {across.map(({ band: b, topPct, clamped }) => (
              <div key={b.id} className={`${s.acrossItem} ${b.id === bandId ? s.acrossOn : ''}`}>
                <span className={s.acrossBand}>{b.label}</span>
                <span className={s.acrossPct}>{topLabel(topPct, clamped)}</span>
              </div>
            ))}
          </div>
          <p className={s.groupNote}>
            나이 든 세대일수록 평균 키가 작아서, 같은 키라도 젊은 연령대에서는 &lsquo;상위 %&rsquo; 숫자가 커져요
            ({gLabel} 평균: {tallest.label} {tallest.mean.toFixed(1)}cm · {oldest.label} {oldest.mean.toFixed(1)}cm).
          </p>
        </div>
      )}

      {/* 실측 백분위 참고표 */}
      <div className={s.card}>
        <p className={s.groupLabel}>실측 백분위 — {gLabel} {band.label}</p>
        <div className={s.tableScroll}>
          <table className={s.refTable}>
            <thead>
              <tr>
                {['하위 5%', '하위 25%', '중앙값', '상위 25%', '상위 5%'].map((hd) => (
                  <th scope="col" key={hd}>{hd}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                {band.pct.map((v, i) => <td key={i}>{v.toFixed(1)}cm</td>)}
              </tr>
            </tbody>
          </table>
        </div>
        <p className={s.groupNote}>
          사이즈코리아 8차 조사에서 실제 측정된 백분위 지점이에요. 이 계산기의 정규분포 모델은 이 실측값과
          16개 구간의 하위 5%~상위 5% 지점에서 최대 약 {MODEL_FIT.maxErrCm.toFixed(1)}cm, 중앙값은 {MODEL_FIT.maxMedianErrCm.toFixed(1)}cm 안쪽으로 차이 납니다.
        </p>
      </div>

      {/* 참고 통계 */}
      <div className={s.card}>
        <p className={s.groupLabel}>참고 통계</p>
        <ul className={s.factList}>
          <li>한국 성인(20~69세) 전체 평균: 남성 <strong>{OVERALL_MEAN.M}cm</strong> · 여성 <strong>{OVERALL_MEAN.F}cm</strong> (8차 인체치수조사)</li>
          <li>2024년 병역판정검사(2005년생 남성 약 21.1만 명) 평균: <strong>{MMA_2024_MEAN}cm</strong> (병무청)</li>
          <li>중앙값 근처에서는 1cm 차이가 백분위 약 {(Math.round(medianOneCmPp(band) * 10) / 10).toLocaleString('ko-KR')}%p를 좌우해요 — 아침저녁 키 변화(1~2cm)만으로도 순위가 꽤 움직입니다.</li>
        </ul>
      </div>

      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/health/child-height', label: '자녀 키 예측 계산기' },
          { href: '/tools/finance/wealth-rank', label: '자산 순위 계산기' },
          { href: '/tools/health/bmi', label: 'BMI 계산기' },
        ]}
        sources={[
          { label: '사이즈코리아 — 8차 한국인 인체치수조사', href: 'https://sizekorea.kr' },
          { label: '국가기술표준원 보도자료 (2022.3.)', href: 'https://www.kats.go.kr' },
        ]}
      >
        백분위는 사이즈코리아 8차 인체치수조사의 성별·연령대별 통계(20~69세 16개 구간, 구간 표본 합계 {BAND_SAMPLE_TOTAL.toLocaleString('ko-KR')}명)에 정규분포 모델을 적용한 추정치입니다. 표본조사 특성상 실제 인구 분포와 다를 수 있고, 자가 측정 키(신발·자세·측정 시각)에 따라서도 결과가 달라집니다.
      </Disclaimer>
    </div>
  )
}
