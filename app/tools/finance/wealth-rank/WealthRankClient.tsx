'use client'

import { useMemo, useState } from 'react'
import s from './wealth-rank.module.css'
import RollingNumber from '@/components/RollingNumber'
import ShareResult from '@/components/ShareResult'
import { useUrlParams, oneOf } from '@/components/useUrlParams'
import {
  computeRank,
  parseManwon,
  topLabel as topLabelOf,
  AGE_GROUPS,
  REGIONS,
  SIDO_COUNT,
  SURVEY,
  SURVEY_NAME,
  QUINTILE_TOTAL,
  NH_TOP_CUTS,
  UBS,
  USD_KRW,
  USD_KRW_ASOF,
  type Mode,
} from './wealthData'
import ResultBand from '@/components/ResultBand'

const MODES: { id: Mode; label: string }[] = [
  { id: 'nation', label: '전국' },
  { id: 'region', label: '시도' },
  { id: 'age', label: '연령대' },
  { id: 'world', label: '세계' },
]

const PRESETS = [
  { label: '1억', v: 10000 },
  { label: '3억', v: 30000 },
  { label: '5억', v: 50000 },
  { label: '10억', v: 100000 },
]

/** 세계 기준 1인당 환산의 가구 성인 수 — 고르기로만 받아 0·소수·빈 값이 끼지 않게 */
const ADULTS = [1, 2, 3, 4, 5, 6] as const

// 만원 → "X억 Y,YYY만원"
function fmtMan(m: number): string {
  const neg = m < 0
  const abs = Math.round(Math.abs(m))
  const eok = Math.floor(abs / 10000)
  const man = abs % 10000
  let out = ''
  if (eok) out += `${eok.toLocaleString('ko-KR')}억`
  if (man) out += `${eok ? ' ' : ''}${man.toLocaleString('ko-KR')}만`
  if (!eok && !man) out = '0'
  return `${neg && (eok || man) ? '-' : ''}${out}원`
}
// 짧은 표기 (억 기준, 소수 1자리)
function fmtEok(m: number): string {
  const v = m / 10000
  const neg = v < 0
  const a = Math.abs(v)
  const str = a >= 100 ? a.toFixed(0) : a.toFixed(1)
  return `${neg ? '-' : ''}${str.replace(/\.0$/, '')}억`
}

/** 숫자(와 콤마)만 쳤으면 콤마를 넣어 보여 주고, '5억 3천'처럼 글자가 섞이면 친 그대로 둔다(읽기는 parseManwon) */
function withCommas(input: string): string {
  const m = input.match(/^\s*(-?)([\d,]+)$/)
  if (!m) return input
  const digits = m[2].replace(/,/g, '').replace(/^0+(?=\d)/, '').slice(0, 13)
  if (!digits) return input
  return m[1] + Number(digits).toLocaleString('ko-KR')
}

export default function WealthRankClient() {
  const [mode, setMode] = useState<Mode>('nation')
  const [raw, setRaw] = useState('') // 순자산 (만원, 친 그대로 — 숫자만이면 콤마)
  const [regionId, setRegionId] = useState(REGIONS[0].id)
  const [ageId, setAgeId] = useState(AGE_GROUPS[2].id) // 50대 기본
  const [helper, setHelper] = useState(false)
  const [assetRaw, setAssetRaw] = useState('')
  const [debtRaw, setDebtRaw] = useState('')
  const [adults, setAdults] = useState(1) // 세계 모드: 가구 성인 수 (1인당 환산)

  // 공유 링크(?m=age&g=40s)로 열면 같은 기준으로 — 금액은 링크에 담지 않는다(받은 사람이 자기 값을 넣는다)
  useUrlParams((p) => {
    const m = oneOf(p, 'm', ['nation', 'region', 'age', 'world'] as const)
    const g = p.get('g')
    if (m) setMode(m)
    if (m === 'region' && g && REGIONS.some((r) => r.id === g)) setRegionId(g)
    if (m === 'age' && g && AGE_GROUPS.some((a) => a.id === g)) setAgeId(g)
  })

  // '5억'·'3억 5천'·'47,144' 모두 만원으로 읽는다. 못 읽는 값은 0으로 바꿔 계산하지 않고 안내만 한다
  const net = parseManwon(raw)
  const asset = parseManwon(assetRaw)
  const debt = parseManwon(debtRaw)
  const unreadable = helper
    ? (assetRaw.trim() !== '' && asset === null) || (debtRaw.trim() !== '' && debt === null)
    : raw.trim() !== '' && net === null
  const value = helper ? (asset ?? 0) - (debt ?? 0) : (net ?? 0)
  const hasInput = !unreadable && (helper ? asset !== null || debt !== null : net !== null)

  const groupId = mode === 'region' ? regionId : mode === 'age' ? ageId : undefined
  // 세계 모드는 UBS 성인 1인당 분포 → 가구 순자산을 성인 수로 나눠 1인당 환산 비교
  const effValue = mode === 'world' ? value / adults : value
  const result = useMemo(
    () => computeRank(mode, effValue, groupId),
    [mode, effValue, groupId],
  )

  const markerLeft = Math.max(1.5, Math.min(98.5, result.percentile))
  // 0.1% 컷 위는 근거 있는 컷이 없어 '상위 0.1% 이내'로만 말한다(wealthData TOP_FLOOR)
  const topLabel = topLabelOf(result)
  const top10Done = result.toTop10 <= 0
  const top1Done = result.toTop1 <= 0
  // 마커 라벨이 막대 밖으로 넘치지 않도록 가장자리에서 정렬 보정
  const labelShift = markerLeft > 80 ? '-100%' : markerLeft < 20 ? '0%' : '-50%'

  // 분포 막대 기준선 (백분위)
  const TICKS = [50, 80, 90, 99]

  return (
    <div className={s.wrap}>
      {/* 기준 고르기 (세그먼트 컨트롤 — 눌린 버튼 하나) */}
      <div className={`${s.tabs} ${s.tabs4}`} role="group" aria-label="순위 기준">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            className={`${s.tab} ${mode === m.id ? s.tabActive : ''}`}
            onClick={() => setMode(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* 그룹 선택 (시도 / 연령대) */}
      {mode === 'region' && (
        <div className={s.card}>
          <label className={s.fieldLabel} htmlFor="wr-region">지역 (시·도)</label>
          <select
            id="wr-region"
            className={s.select}
            value={regionId}
            onChange={(e) => setRegionId(e.target.value)}
            style={{ marginTop: 6 }}
          >
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label} · 평균 {fmtEok(r.mean)}{r.real ? '' : ' (추정)'}
              </option>
            ))}
          </select>
          <p className={s.selectHint}>
            {SURVEY.year}년 조사 평균을 확인한 {REGIONS.length}개 시·도만 고를 수 있습니다. 나머지 {SIDO_COUNT - REGIONS.length}개 시·도는 &lsquo;전국&rsquo; 기준 결과를 참고하세요.
          </p>
        </div>
      )}
      {mode === 'age' && (
        <div className={s.card}>
          <label className={s.fieldLabel} htmlFor="wr-age">가구주 연령대</label>
          <select
            id="wr-age"
            className={s.select}
            value={ageId}
            onChange={(e) => setAgeId(e.target.value)}
            style={{ marginTop: 6 }}
          >
            {AGE_GROUPS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label} · 평균 {fmtEok(a.mean)}{a.real ? '' : ' (추정)'}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 순자산 입력 */}
      <div className={s.card}>
        <div className={s.inputHead}>
          {helper ? (
            <span className={s.cardLabel}>내 순자산</span>
          ) : (
            <label className={s.cardLabel} htmlFor="wr-net">내 순자산</label>
          )}
          <button
            type="button"
            className={s.helperToggle}
            aria-pressed={helper}
            onClick={() => setHelper((v) => !v)}
          >
            {helper ? '직접 입력' : '총자산 − 부채로 계산'}
          </button>
        </div>

        {!helper ? (
          <>
            <div className={s.inputUnitRow}>
              <input
                id="wr-net"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className={s.input}
                placeholder={`예: ${SURVEY.mean.toLocaleString('ko-KR')}`}
                value={raw}
                aria-describedby="wr-net-hint"
                aria-invalid={unreadable || undefined}
                onChange={(e) => setRaw(withCommas(e.target.value))}
              />
              <span className={s.unit}>만원</span>
            </div>
            <div className={s.presetRow}>
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={s.preset}
                  aria-pressed={net === p.v}
                  onClick={() => setRaw(withCommas(String(p.v)))}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {hasInput && (
              <p className={s.echo}>= {fmtMan(value)}</p>
            )}
            <p id="wr-net-hint" className={s.inputHint}>
              만원 단위예요(1억 = 10,000). 빚이 자산보다 많으면 &lsquo;총자산 − 부채로 계산&rsquo;으로 넣으세요.
            </p>
          </>
        ) : (
          <div className={s.helperGrid}>
            <div className={s.field}>
              <div className={s.fieldHead}>
                <label className={s.fieldLabel} htmlFor="wr-asset">총자산</label>
                <span id="wr-asset-hint" className={s.fieldHint}>집·예금·주식 + 내가 맡긴 전·월세보증금</span>
              </div>
              <div className={s.inputUnitRow}>
                <input
                  id="wr-asset"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className={s.input}
                  placeholder={`예: ${QUINTILE_TOTAL.asset.toLocaleString('ko-KR')}`}
                  value={assetRaw}
                  aria-describedby="wr-asset-hint"
                  aria-invalid={(assetRaw.trim() !== '' && asset === null) || undefined}
                  onChange={(e) => setAssetRaw(withCommas(e.target.value))}
                />
                <span className={s.unit}>만원</span>
              </div>
            </div>
            <div className={s.field}>
              <div className={s.fieldHead}>
                <label className={s.fieldLabel} htmlFor="wr-debt">부채</label>
                <span id="wr-debt-hint" className={s.fieldHint}>대출 + 내가 세입자에게 받은 보증금</span>
              </div>
              <div className={s.inputUnitRow}>
                <input
                  id="wr-debt"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className={s.input}
                  placeholder={`예: ${SURVEY.debt.toLocaleString('ko-KR')}`}
                  value={debtRaw}
                  aria-describedby="wr-debt-hint"
                  aria-invalid={(debtRaw.trim() !== '' && debt === null) || undefined}
                  onChange={(e) => setDebtRaw(withCommas(e.target.value))}
                />
                <span className={s.unit}>만원</span>
              </div>
            </div>
            {hasInput && (
              <p className={s.echo}>순자산 = {fmtMan(value)}</p>
            )}
          </div>
        )}

        {mode === 'world' && (
          <div className={s.field} style={{ marginTop: 12 }}>
            <label className={s.fieldLabel} htmlFor="wr-adults">가구 성인 수 (1인당 환산)</label>
            <select
              id="wr-adults"
              className={s.select}
              value={adults}
              onChange={(e) => {
                const n = Number(e.target.value)
                setAdults(ADULTS.includes(n as (typeof ADULTS)[number]) ? n : 1)
              }}
            >
              {ADULTS.map((n) => (
                <option key={n} value={n}>{n}명</option>
              ))}
            </select>
            {hasInput && (
              <p className={s.echo}>
                {adults > 1 ? `1인당 ${fmtMan(effValue)} 기준으로 세계 분포와 비교` : '성인 1명 기준 (가족이면 성인 수를 늘리세요)'}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 결과 — status 영역은 처음부터 두고(첫 결과도 화면 읽기가 알린다) 안의 결과·안내만 바꾼다.
          안내 문구에는 숫자를 넣지 않는다(숫자가 있으면 레일 미니 결과·저장 바가 결과로 읽는다) */}
      <div role="status">
        {hasInput ? (
          <ResultBand>
            <div className={`${s.hero} ui-receipt`}>
              <p className={s.heroLabel}>{result.basisLabel} 중 내 순자산은</p>
              <p className={s.heroValue}>
                <span className={s.heroPre}>상위 </span>
                <RollingNumber value={String(result.topPercent)} />
                <span className={s.heroUnit}>{result.beyond ? '% 이내' : '%'}</span>
              </p>
              <p className={s.heroSub}>
                백분위 <strong>{result.percentile}</strong> · 10분위 중 <strong>{result.decile}분위</strong>
                {result.isEstimate && <span className={s.estTag}>추정</span>}
              </p>
            </div>
          </ResultBand>
        ) : unreadable ? (
          <p className={s.inputWarn}>읽을 수 없는 값이에요. 만원 단위 숫자로 넣어 주세요.</p>
        ) : null}
      </div>

      {hasInput && (
        <>
          {/* 결과 공유 — 상위 %만 담고 금액은 담지 않는다 */}
          <ShareResult
            card={{
              tool: '자산 순위 계산기',
              label: `${result.basisLabel} 중 내 순자산은`,
              value: `상위 ${topLabel}`,
              lines: [
                { label: '백분위', value: `${result.percentile}` },
                { label: '10분위 중', value: `${result.decile}분위` },
              ],
              basis: mode === 'world'
                ? `UBS 세계 부 보고서 ${UBS.edition}년판 분포로 추정 · 금액은 담지 않았어요`
                : `${SURVEY_NAME} 분포로 추정 · 금액은 담지 않았어요`,
            }}
            path="/tools/finance/wealth-rank"
            params={{ m: mode, g: mode === 'region' ? regionId : mode === 'age' ? ageId : undefined }}
            text={`내 순자산은 ${result.basisLabel} 중 상위 ${topLabel}`}
            fileName="youtil-wealth-rank"
            note="이미지와 링크에는 금액이 들어가지 않아요"
          />

          {/* 분포 막대 */}
          <div className={s.card}>
            <span className={s.cardLabel}>{result.basisLabel} 순자산 분포에서 내 위치</span>
            <div className={s.barOuter}>
              <div className={s.barTrack} />
              {TICKS.map((t) => (
                <div key={t} className={s.barTick} style={{ left: `${t}%` }} />
              ))}
              <div className={s.barMarker} style={{ left: `${markerLeft}%` }}>
                <span className={s.barMarkerDot} />
                <span
                  className={s.barMarkerLabel}
                  style={{ transform: `translateX(${labelShift})` }}
                >
                  나 · 상위 {topLabel}
                </span>
              </div>
            </div>
            <div className={s.barAxis}>
              <span>하위</span>
              <span>중앙값</span>
              <span>상위</span>
            </div>
          </div>

          {/* 기준 지표 */}
          <div className={s.card}>
            <span className={s.cardLabel}>{result.basisLabel} 기준선</span>
            <table className={s.refTable}>
              <tbody>
                <tr>
                  <td>중앙값 (딱 절반)</td>
                  <td>{fmtMan(result.median)}</td>
                </tr>
                <tr>
                  <td>상위 10% 진입선</td>
                  <td>{fmtMan(result.top10)}</td>
                </tr>
                <tr>
                  <td>상위 1% 진입선{mode === 'age' && <small className={s.refNote}>NH 분석</small>}</td>
                  <td>{fmtMan(result.top1)}</td>
                </tr>
              </tbody>
            </table>

            <div className={s.goalRow}>
              {top10Done ? (
                <div className={`${s.goal} ${s.goalDone}`}>
                  <span className={s.goalMark} aria-hidden="true">✓</span>
                  <span>이미 <strong>상위 10%</strong> 안에 들어요</span>
                </div>
              ) : (
                <div className={s.goal}>
                  <span className={s.goalMark} aria-hidden="true">→</span>
                  <span>상위 10%까지 <strong>{fmtMan(result.toTop10)}</strong> 더</span>
                </div>
              )}
              {top1Done ? (
                <div className={`${s.goal} ${s.goalDone}`}>
                  <span className={s.goalMark} aria-hidden="true">✓</span>
                  <span>이미 <strong>상위 1%</strong> 안에 들어요</span>
                </div>
              ) : (
                <div className={s.goal}>
                  <span className={s.goalMark} aria-hidden="true">→</span>
                  <span>상위 1%까지 <strong>{fmtMan(result.toTop1)}</strong> 더</span>
                </div>
              )}
            </div>
          </div>

          {/* 기준별 보충 설명 */}
          {mode === 'nation' && (
            <div className={s.noteCard}>
              전국 분포는 조사 실측값(중앙값 {fmtMan(SURVEY.median)} · 3억 미만 {SURVEY.shareUnder3eok}% · 10억 이상 {SURVEY.share10eok}%)과 {NH_TOP_CUTS.org}의 상위 1%·0.5%·0.1% 컷을 이은 <strong>추정 곡선</strong>입니다.
              그 사이, 특히 하위~중간 구간의 순위는 원자료가 아닌 <strong>모델 추정값</strong>이라 실제와 다소 차이가 있을 수 있고, 상위 0.1%보다 위는 &lsquo;상위 0.1% 이내&rsquo;로만 보여 줍니다.
            </div>
          )}
          {mode === 'world' && (
            <div className={s.noteCard}>
              세계 기준은 <strong>UBS Global Wealth Report {UBS.edition}년판</strong>({UBS.asOf} 기준)의 <strong>성인 1인당</strong> 순자산 분포입니다 (환율 1달러 = {USD_KRW.toLocaleString('ko-KR')}원, {USD_KRW_ASOF} 근사 고정값).
              한국 통계는 가구 단위라, 위 <strong>가구 성인 수</strong>로 1인당 환산해 비교하세요. 1명 그대로 두면 부부·가족은 순위가 실제보다 높게 나올 수 있습니다.
            </div>
          )}
          {mode === 'region' && (
            <div className={s.noteCard}>
              시·도 비교는 전국 분포를 그룹 <strong>평균 순자산 비율로 스케일</strong>한 추정치입니다.
              분포 모양(예: 서울의 부동산 편중)은 반영하지 못해, <strong>특히 상위 10%·1% 진입선은 오차가 큰 추정</strong>입니다.
              시·도 평균은 {SURVEY_NAME}의 시도별 평균 순자산이며, 그룹 안 대략적 위치를 보는 참고용으로 보세요.
            </div>
          )}
          {mode === 'age' && (
            <div className={s.noteCard}>
              연령대 비교는 전국 분포를 그룹 <strong>평균 순자산 비율로 스케일</strong>한 추정치입니다. 평균은 {SURVEY_NAME}의 가구주 연령계층별 평균 순자산이고,
              <strong> 상위 1% 진입선만 {NH_TOP_CUTS.org}의 연령대별 분석값</strong>({NH_TOP_CUTS.survey}년 조사)을 씁니다. 상위 10% 진입선 등 나머지는 분포 모양을 전국과 같다고 본 추정이라 그룹 안 대략적 위치를 보는 참고용으로 보세요.
            </div>
          )}
        </>
      )}
    </div>
  )
}
