'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import ShareResult from '@/components/ShareResult'
import RollingNumber from '@/components/RollingNumber'
import { useUrlParams, numParam, oneOf } from '@/components/useUrlParams'
import {
  COUPLES, LATEST, REGIONS, BAND_LABELS, AGE_MIN, AGE_MAX,
  ageRank, peakAge, singleAgeBars, regionBandShares, findRegion, segLabel, type Sex,
} from './marriageAgeData'
import s from './marriage-age.module.css'
import ResultBand from '@/components/ResultBand'

const SEX_LABEL: Record<Sex, string> = { M: '남성', F: '여성' }
const pct1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const NATION = REGIONS[0]

/** 받침 있으면 a, 없으면 b — '45~49세를' · '75세 이상을' */
function josa(word: string, a: string, b: string): string {
  const c = word.charCodeAt(word.length - 1)
  const has = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0
  return word + (has ? a : b)
}

/** 나이 → 5세 구간 번호(BAND_LABELS 순서) */
function bandIndex(age: number): number {
  if (age < 20) return 0
  if (age >= 50) return 7
  return Math.floor((age - 20) / 5) + 1
}

export default function MarriageAgeClient() {
  const [sex, setSex] = useState<Sex>('M')
  const [age, setAge] = useState('')
  const [regionId, setRegionId] = useState('서울특별시')

  // 공유 링크(?g=F&a=31&r=서울특별시)로 열면 같은 입력으로 — 마운트 뒤 1회, 허용 값만
  useUrlParams((p) => {
    const g = oneOf(p, 'g', ['M', 'F'] as const)
    const a = numParam(p, 'a', AGE_MIN, AGE_MAX)
    const r = p.get('r')
    if (g) setSex(g)
    if (a !== null && Number.isInteger(a)) setAge(String(a))
    if (r && findRegion(r)) setRegionId(r)
  })

  const ageNum = parseInt(age, 10)
  const result = useMemo(() => ageRank(sex, ageNum), [sex, ageNum])
  const bars = useMemo(() => singleAgeBars(sex), [sex])
  const peak = peakAge(sex)
  const nationMean = sex === 'M' ? NATION.m25 : NATION.f25
  const region = findRegion(regionId) ?? REGIONS[1]
  const regionShares = useMemo(() => regionBandShares(region, sex), [region, sex])
  const sexLabel = SEX_LABEL[sex]
  const inputError = age !== '' && (!Number.isInteger(ageNum) || ageNum < AGE_MIN || ageNum > AGE_MAX)
    ? `만 ${AGE_MIN}~${AGE_MAX}세 사이로 넣어 주세요.` : null
  const maxBar = Math.max(...bars.map((b) => b.share))

  const step = (d: number) => {
    const base = Number.isInteger(ageNum) ? ageNum : Math.round(nationMean)
    setAge(String(Math.min(AGE_MAX, Math.max(AGE_MIN, base + d))))
  }

  const rMean = sex === 'M' ? region.m25 : region.f25
  const rPrev = sex === 'M' ? region.m24 : region.f24
  const rDiff = Math.round((rMean - nationMean) * 100) / 100
  const rYoY = Math.round((rMean - rPrev) * 100) / 100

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
        <div className={s.inputRow}>
          <label className={s.inputLabel} htmlFor="ma-age">첫 결혼 나이</label>
          <button type="button" className={s.stepBtn} onClick={() => step(-1)} aria-label="한 살 적게">−</button>
          <input id="ma-age" className={s.input}
            type="text" inputMode="numeric" placeholder={String(Math.round(nationMean))} autoComplete="off"
            value={age}
            onChange={(e) => setAge(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))} />
          <button type="button" className={s.stepBtn} onClick={() => step(1)} aria-label="한 살 많게">+</button>
          <span className={s.unit}>세</span>
        </div>
        <p className={s.hint}>
          결혼할 때의 만 나이로 넣으세요. 결혼 예정이라면 예정일의 만 나이로 보면 됩니다. 헷갈리면 <Link href="/tools/date/age">만 나이 계산기</Link>로 확인하세요.
        </p>
        {inputError && <p className={s.warn} role="alert">{inputError}</p>}
      </div>

      {/* 결과 */}
      <ResultBand>
        <div className={`${s.resultCard} ui-receipt`} role="status">
          <p className={s.resultLabel}>{LATEST}년에 처음 결혼한 {sexLabel} 100명을 나이 어린 순으로 세우면</p>
          {result ? (
            <>
              <p className={s.hero}>
                <RollingNumber value={String(result.rank)} /><span className={s.heroUnit}>번째</span>
              </p>
              <p className={s.resultSub}>
                {result.grouped
                  ? <>통계가 {josa(segLabel(result.seg), '을', '를')} 한데 묶어 내서 그 안을 고르게 나눠 본 자리예요.</>
                  : <>만 {result.age}세에 결혼한 사람이 <strong>{pct1(result.same)}%</strong>라 {result.rankFrom === result.rankTo ? `${result.rankFrom}번째` : `${result.rankFrom}~${result.rankTo}번째`} 자리를 함께 써요.</>}
              </p>
              <div className={s.split} aria-hidden="true">
                <span className={s.splitA} style={{ width: `${result.younger}%` }} />
                <span className={s.splitB} style={{ width: `${Math.max(result.same, 0.6)}%` }} />
                <span className={s.splitC} style={{ width: `${result.older}%` }} />
              </div>
              <div className={s.splitLegend}>
                <span>나보다 일찍 <b>{pct1(result.younger)}%</b></span>
                <span>같은 나이 <b>{pct1(result.same)}%</b></span>
                <span>나보다 늦게 <b>{pct1(result.older)}%</b></span>
              </div>
              <p className={s.resultSub}>
                {LATEST}년 평균 초혼 나이는 {sexLabel} <strong>{nationMean.toFixed(2)}세</strong>, 가장 많이 결혼한 나이는 만 {peak.age}세({pct1(peak.share)}%)예요.
              </p>
            </>
          ) : (
            <p className={s.emptyNote}>첫 결혼 나이(만)를 넣으면 {LATEST}년 초혼 부부 {COUPLES[LATEST].total.toLocaleString('ko-KR')}쌍 가운데 몇 번째인지 계산해요.</p>
          )}
  
          {/* 나이별 막대 — 1세 단위 구간 */}
          <div className={s.bars} aria-hidden="true">
            {bars.map((b) => (
              <span key={b.age} className={`${s.bar} ${result && !result.grouped && result.age === b.age ? s.barOn : ''}`}
                style={{ height: `${Math.max(2, (b.share / maxBar) * 100)}%` }} />
            ))}
          </div>
          <div className={s.barAxis} aria-hidden="true">
            <span>{bars[0].age}세</span>
            <span>{bars[Math.floor(bars.length / 2)].age}세</span>
            <span>{bars[bars.length - 1].age}세</span>
          </div>
          <p className={s.barNote}>
            막대 하나가 만 나이 한 살이에요({LATEST}년 초혼 {sexLabel === '남성' ? '남편' : '아내'}, 1세 단위로 나온 {bars[0].age}~{bars[bars.length - 1].age}세).
          </p>
        </div>
      </ResultBand>

      {/* 결과 공유 */}
      {result && (
        <ShareResult
          card={{
            tool: '결혼 나이 백분위 계산기',
            context: `${sexLabel} · 만 ${result.age}세 첫 결혼`,
            label: `${LATEST}년 첫 결혼한 ${sexLabel} 100명 중`,
            value: `${result.rank}번째`,
            lines: [
              { label: '나보다 일찍 결혼', value: `${pct1(result.younger)}%` },
              { label: '나보다 늦게 결혼', value: `${pct1(result.older)}%` },
            ],
            basis: `${LATEST} 인구동향조사 혼인통계(초혼 부부 ${COUPLES[LATEST].total.toLocaleString('ko-KR')}쌍)`,
          }}
          path="/tools/life/marriage-age"
          params={{ g: sex, a: result.age }}
          text={`만 ${result.age}세 첫 결혼은 ${LATEST}년 첫 결혼한 ${sexLabel} 100명 중 ${result.rank}번째`}
          fileName="youtil-marriage-age"
        />
      )}

      {/* 지역별 */}
      <div className={s.card}>
        <label className={s.groupLabel} htmlFor="ma-region">지역별로 보면</label>
        <select id="ma-region" className={s.select} value={region.id} onChange={(e) => setRegionId(e.target.value)}>
          {REGIONS.slice(1).map((r) => <option key={r.id} value={r.id}>{r.id}</option>)}
        </select>
        <div className={s.regionStats}>
          <div className={s.stat}>
            <span className={s.statK}>{region.short} {sexLabel} 평균 초혼 나이</span>
            <span className={s.statV}>{rMean.toFixed(2)}세</span>
            <span className={s.statD}>전국보다 {rDiff === 0 ? '같음' : `${Math.abs(rDiff).toFixed(2)}세 ${rDiff > 0 ? '많음' : '적음'}`}</span>
          </div>
          <div className={s.stat}>
            <span className={s.statK}>{Number(LATEST) - 1}년 {region.short}</span>
            <span className={s.statV}>{rPrev.toFixed(2)}세</span>
            <span className={s.statD}>한 해 사이 {rYoY === 0 ? '변화 없음' : `${Math.abs(rYoY).toFixed(2)}세 ${rYoY > 0 ? '늦어짐' : '빨라짐'}`}</span>
          </div>
        </div>
        <div className={s.bandRows}>
          {BAND_LABELS.map((lab, i) => (
            <div key={lab} className={`${s.bandRow} ${result && bandIndex(result.age) === i ? s.bandOn : ''}`}>
              <span className={s.bandName}>{lab}</span>
              <span className={s.bandTrack}><span className={s.bandFill} style={{ width: `${regionShares[i]}%` }} /></span>
              <span className={s.bandPct}>{pct1(regionShares[i])}%</span>
            </div>
          ))}
        </div>
        <p className={s.groupNote}>
          {region.short}에 주소를 둔 초혼 {sexLabel === '남성' ? '남편' : '아내'}({LATEST}년)의 나이 구간별 비율이에요. 상대가 재혼인 혼인도 들어 있어 위 순위(초혼 부부)와 대상이 조금 다릅니다.
        </p>
      </div>
    </div>
  )
}
