'use client'

import { useState, useMemo } from 'react'
import ShareResult from '@/components/ShareResult'
import RollingNumber from '@/components/RollingNumber'
import { useUrlParams, numParam } from '@/components/useUrlParams'
import {
  REGIONS, MODES, BAND_LABELS, MINUTES_MAX, WORKDAYS_PER_YEAR,
  commuteRank, bandShares, shareOver60, yearlyHours, findGroup, isMode,
} from './commuteData'
import s from './commute-time.module.css'
import ResultBand from '@/components/ResultBand'

const pct1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const CHIPS = [15, 20, 30, 40, 60, 90]
const SIDO = REGIONS.slice(4) // 17개 시도(전국·동·읍·면 다음)

/** 출근 수단별 주어 — 조사(로/으로)까지 손으로 맞춘 문구 */
const MODE_WHO: Record<string, string> = {
  '걸어서만 이동': '걸어서 출근하는 사람',
  '자전거': '자전거로 출근하는 사람',
  '승용차,승합차(벤)': '승용차·승합차로 출근하는 사람',
  '화물차(트럭)': '화물차로 출근하는 사람',
  '광역,시내,마을버스': '버스로 출근하는 사람',
  '통근·통학차량': '통근버스로 출근하는 사람',
  '고속,시외버스': '고속·시외버스로 출근하는 사람',
  '전철,지하철': '전철·지하철로 출근하는 사람',
  '철도': '기차(철도)로 출근하는 사람',
  '택시': '택시로 출근하는 사람',
  '개인형 이동장치': '전동킥보드 등 개인형 이동장치로 출근하는 사람',
  '복합수단': '여러 수단을 갈아타며 출근하는 사람',
}

function minLabel(t: number): string {
  if (t < 60) return `${t}분`
  const h = Math.floor(t / 60), m = t % 60
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`
}

export default function CommuteTimeClient() {
  const [minutes, setMinutes] = useState('')
  const [groupId, setGroupId] = useState('전국')

  // 공유 링크(?t=45&g=서울특별시)로 열면 같은 입력으로 — 마운트 뒤 1회, 허용 값만
  useUrlParams((p) => {
    const t = numParam(p, 't', 0, MINUTES_MAX)
    const g = p.get('g')
    if (t !== null) setMinutes(String(Math.round(t)))
    if (g && findGroup(g)) setGroupId(g)
  })

  const group = findGroup(groupId) ?? REGIONS[0]
  const t = parseFloat(minutes)
  const result = useMemo(() => commuteRank(group, minutes === '' ? NaN : t), [group, minutes, t])
  const shares = useMemo(() => bandShares(group), [group])
  const over60 = shareOver60(group)
  const inputError = minutes !== '' && (!Number.isFinite(t) || t > MINUTES_MAX) ? `0~${MINUTES_MAX}분 사이로 넣어 주세요.` : null
  const across = useMemo(() => (result ? SIDO.map((g) => ({ g, r: commuteRank(g, result.minutes)! })) : []), [result])
  const who = isMode(group) ? (MODE_WHO[group.id] ?? `${group.short} 이용자`) : group.id === '전국' ? '전국 통근자' : `${group.short} 통근자`
  const hours = result ? yearlyHours(result.minutes) : 0

  return (
    <div className={s.wrap}>
      {/* 입력 */}
      <div className={s.card}>
        <div className={s.inputRow}>
          <label className={s.inputLabel} htmlFor="ct-min">출근 시간(편도)</label>
          <input id="ct-min" className={s.input}
            type="text" inputMode="numeric" placeholder="40" autoComplete="off"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))} />
          <span className={s.unit}>분</span>
        </div>
        <div className={s.chips} role="group" aria-label="자주 쓰는 시간">
          {CHIPS.map((c) => (
            <button key={c} type="button" className={`${s.chip} ${minutes === String(c) ? s.on : ''}`}
              aria-pressed={minutes === String(c)} onClick={() => setMinutes(String(c))}>{minLabel(c)}</button>
          ))}
        </div>
        <div className={s.groupRow}>
          <label className={s.groupLbl} htmlFor="ct-group">누구와 비교할까요</label>
          <select id="ct-group" className={s.select} value={group.id} onChange={(e) => setGroupId(e.target.value)}>
            <optgroup label="사는 곳">
              {REGIONS.map((g) => <option key={g.id} value={g.id}>{g.id === '전국' ? '전국 통근자' : g.short}</option>)}
            </optgroup>
            <optgroup label="출근 수단(전국)">
              {MODES.map((g) => <option key={g.id} value={g.id}>{g.short}</option>)}
            </optgroup>
          </select>
        </div>
        <p className={s.hint}>집을 나서서 일터에 닿을 때까지 한 번 가는 시간이에요. 왕복 시간이면 절반으로 넣으세요.</p>
        {inputError && <p className={s.warn} role="alert">{inputError}</p>}
      </div>

      {/* 결과 */}
      <ResultBand>
        <div className={`${s.resultCard} ui-receipt`} role="status">
          <p className={s.resultLabel}>{who} 100명을 출근 시간이 짧은 순으로 세우면</p>
          {result ? (
            <>
              <p className={s.hero}>
                <RollingNumber value={String(result.rank)} /><span className={s.heroUnit}>번째</span>
              </p>
              <p className={s.resultSub}>
                {BAND_LABELS[result.band]} 구간에 <strong>{pct1(result.inBand)}%</strong>가 함께 있어서
                {result.rankFrom === result.rankTo ? ` ${result.rankFrom}번째` : ` ${result.rankFrom}~${result.rankTo}번째`} 사이예요.
                통계가 구간으로만 나와서 그 안의 자리는 고르게 나눠 본 추정입니다.
              </p>
              <div className={s.split} aria-hidden="true">
                <span className={s.splitA} style={{ width: `${result.belowBand}%` }} />
                <span className={s.splitB} style={{ width: `${Math.max(result.inBand, 0.6)}%` }} />
                <span className={s.splitC} style={{ width: `${result.aboveBand}%` }} />
              </div>
              <div className={s.splitLegend}>
                <span>더 짧은 구간 <b>{pct1(result.belowBand)}%</b></span>
                <span>같은 구간 <b>{pct1(result.inBand)}%</b></span>
                <span>더 긴 구간 <b>{pct1(result.aboveBand)}%</b></span>
              </div>
            </>
          ) : (
            <p className={s.emptyNote}>출근 시간(분)을 넣으면 2025 인구주택총조사 통근 인구 분포로 100명 중 몇 번째인지 계산해요.</p>
          )}
        </div>
      </ResultBand>

      {/* 결과 공유 */}
      {result && (
        <ShareResult
          card={{
            tool: '출퇴근 시간 백분위 계산기',
            context: `${group.short} · 편도 ${minLabel(result.minutes)}`,
            label: `${who} 100명 중`,
            value: `짧은 쪽에서 ${result.rank}번째`,
            lines: [
              { label: '1시간 이상 걸리는 사람', value: `${pct1(over60)}%` },
              { label: `1년 출퇴근(${WORKDAYS_PER_YEAR}일)`, value: `${Math.round(hours).toLocaleString('ko-KR')}시간` },
            ],
            basis: '2025 인구주택총조사 표본 통근 인구로 추정',
          }}
          path="/tools/life/commute-time"
          params={{ t: result.minutes, g: group.id === '전국' ? undefined : group.id }}
          text={`편도 ${minLabel(result.minutes)} 출근은 ${who} 100명 중 짧은 쪽에서 ${result.rank}번째`}
          fileName="youtil-commute-time"
        />
      )}

      {/* 1년이면 */}
      {result && (
        <div className={s.card}>
          <p className={s.groupLabel}>출퇴근에 쓰는 시간</p>
          <div className={s.yearGrid}>
            <div className={s.stat}><span className={s.statK}>하루 왕복</span><span className={s.statV}>{minLabel(result.minutes * 2)}</span></div>
            <div className={s.stat}><span className={s.statK}>1년({WORKDAYS_PER_YEAR}일 출근)</span><span className={s.statV}>{Math.round(hours).toLocaleString('ko-KR')}시간</span></div>
            <div className={s.stat}><span className={s.statK}>하루 24시간으로 치면</span><span className={s.statV}>약 {Math.round(hours / 24).toLocaleString('ko-KR')}일</span></div>
          </div>
          <p className={s.groupNote}>주 5일씩 50주(휴가 2주를 뺀 어림) 출근한다고 보고 편도 × 2 × {WORKDAYS_PER_YEAR}일로 계산했어요.</p>
        </div>
      )}

      {/* 구간 분포 */}
      <div className={s.card}>
        <p className={s.groupLabel}>{who}의 출근 시간 분포</p>
        <div className={s.bandRows}>
          {BAND_LABELS.map((lab, i) => (
            <div key={lab} className={`${s.bandRow} ${result && result.band === i ? s.bandOn : ''}`}>
              <span className={s.bandName}>{lab}</span>
              <span className={s.bandTrack}><span className={s.bandFill} style={{ width: `${shares[i]}%` }} /></span>
              <span className={s.bandPct}>{pct1(shares[i])}%</span>
            </div>
          ))}
        </div>
        <p className={s.groupNote}>
          편도 1시간 이상 걸리는 사람은 {pct1(over60)}%예요. 45~60분 구간이 유난히 적은 것은 원자료 그대로이고, &lsquo;1시간&rsquo;처럼 어림해 답한 사람이
          60분 이상 구간에 들어가 생긴 모양으로 보여요(표에는 이유가 적혀 있지 않습니다).
        </p>
      </div>

      {/* 다른 지역이라면 */}
      {result && (
        <div className={s.card}>
          <p className={s.groupLabel}>같은 {minLabel(result.minutes)}, 다른 시도라면? (짧은 쪽에서 몇 번째)</p>
          <div className={s.acrossGrid}>
            {across.map(({ g, r }) => (
              <div key={g.id} className={`${s.acrossItem} ${g.id === group.id ? s.acrossOn : ''}`}>
                <span className={s.acrossName}>{g.short}</span>
                <span className={s.acrossVal}>{r.rank}번째</span>
              </div>
            ))}
          </div>
          <p className={s.groupNote}>그 시도에 사는 통근자끼리 견준 자리예요. 수도권은 출근이 긴 사람이 많아 같은 시간이라도 앞쪽에 섭니다.</p>
        </div>
      )}
    </div>
  )
}
