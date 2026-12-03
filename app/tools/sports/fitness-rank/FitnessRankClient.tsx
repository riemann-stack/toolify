'use client'

import { useState, useId } from 'react'
import ShareResult from '@/components/ShareResult'
import RollingNumber from '@/components/RollingNumber'
import { useUrlParams, numParam, oneOf } from '@/components/useUrlParams'
import {
  ITEMS, MS2024, BAND_LABEL, calcFitness, rankAcrossBands, bandMarks, bandsOf, findItem, quantile, pdf,
  type ItemId, type Sex, type ItemDef, type MeanSd,
} from './fitnessRankData'
import s from './fitness-rank.module.css'
import ResultBand from '@/components/ResultBand'

const SEX_LABEL: Record<Sex, string> = { M: '남성', F: '여성' }
const ITEM_IDS = ITEMS.map((it) => it.id)
const f1 = (n: number) => n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** 항목 단위에 맞춘 기록 표기 — 회는 정수, kg·cm는 소수 1자리 */
const fmt = (item: ItemDef, n: number) => (item.decimal ? f1(n) : Math.round(n).toLocaleString('ko-KR')) + item.unit
/** 평균·차이는 표처럼 소수 1자리 */
const fmt1 = (item: ItemDef, n: number) => f1(n) + item.unit

/** 분포 곡선 — 내 기록보다 낮은 쪽을 칠한다(오른쪽이 기록 좋은 쪽) */
function DistCurve({ item, ms, value }: { item: ItemDef; ms: MeanSd; value: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const W = 400, H = 120, PAD = 8
  const xMin = quantile(item.model, ms, 0.002), xMax = quantile(item.model, ms, 0.998)
  const xToPx = (x: number) => PAD + ((x - xMin) / (xMax - xMin)) * (W - PAD * 2)
  const steps = 90
  const xs = Array.from({ length: steps + 1 }, (_, i) => xMin + ((xMax - xMin) * i) / steps)
  const peak = Math.max(...xs.map((x) => pdf(item.model, ms, x)))
  const yOf = (x: number) => H - PAD - (pdf(item.model, ms, x) / peak) * (H - PAD * 2)
  const pts = xs.map((x) => `${xToPx(x).toFixed(1)},${yOf(x).toFixed(1)}`)
  const mx = Math.min(Math.max(value, xMin), xMax)
  const area = xs.filter((x) => x <= mx).map((x) => `${xToPx(x).toFixed(1)},${yOf(x).toFixed(1)}`)
  area.push(`${xToPx(mx).toFixed(1)},${yOf(mx).toFixed(1)}`)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.curve} role="img" aria-label={`${item.name} 분포 곡선에서 내 기록의 위치`}>
      <defs>
        <linearGradient id={`fr-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.32" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <polygon points={`${PAD},${H - PAD} ${area.join(' ')} ${xToPx(mx).toFixed(1)},${H - PAD}`} fill={`url(#fr-fill-${uid})`} />
      <polyline points={pts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" />
      <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="var(--border)" strokeWidth="1" />
      <line x1={xToPx(mx)} y1={yOf(mx)} x2={xToPx(mx)} y2={H - PAD} stroke="var(--danger)" strokeWidth="2" strokeDasharray="4 3" />
      <circle cx={xToPx(mx)} cy={yOf(mx)} r="4" fill="var(--danger)" />
    </svg>
  )
}

export default function FitnessRankClient() {
  const [itemId, setItemId] = useState<ItemId>('grip')
  const [sex, setSex] = useState<Sex>('M')
  const [bandId, setBandId] = useState('30-34')
  const [value, setValue] = useState('')

  // 공유 링크(?i=grip&g=M&a=30-34&v=50)로 열면 같은 입력으로 — 마운트 뒤 1회, 허용 값만
  useUrlParams((p) => {
    const i = oneOf(p, 'i', ITEM_IDS)
    const g = oneOf(p, 'g', ['M', 'F'] as const)
    const it = findItem(i ?? 'grip')!
    const a = p.get('a')
    const v = numParam(p, 'v', it.min, it.max)
    if (i) setItemId(i)
    if (g) setSex(g)
    if (a && MS2024[it.id][g ?? 'M'][a]) setBandId(a)
    if (v !== null) setValue(String(v))
  })

  const item = findItem(itemId)!
  const bands = bandsOf(itemId, sex)
  // 65세 이상은 악력만 통계가 있다 — 다른 항목으로 바꾸면 그 항목의 마지막 연령대로
  const band = bands.includes(bandId) ? bandId : bands[bands.length - 1]
  // 계산이 가벼워 메모하지 않는다(React Compiler가 알아서 다룬다)
  const result = calcFitness(itemId, sex, band, value)
  const across = rankAcrossBands(itemId, sex, value)
  const marks = bandMarks(itemId, sex, band)
  const ms = MS2024[itemId][sex][band]
  const sexLabel = SEX_LABEL[sex]
  const bandLabel = BAND_LABEL[band]
  const num = parseFloat(value)
  const inputError = value !== '' && value !== '-' && (!Number.isFinite(num) || num < item.min || num > item.max)
    ? `${item.min}~${item.max}${item.unit} 사이로 넣어 주세요.` : null

  const pickItem = (id: ItemId) => {
    setItemId(id)
    setValue('')
  }
  const onInput = (raw: string) => {
    let v = raw.replace(item.decimal ? /[^0-9.\-]/g : /[^0-9\-]/g, '')
    if (!item.negative) v = v.replace(/-/g, '')
    else v = (v.startsWith('-') ? '-' : '') + v.replace(/-/g, '')
    setValue(v.slice(0, 6))
  }
  const flipSign = () => setValue((v) => (v.startsWith('-') ? v.slice(1) : v === '' ? '-' : `-${v}`))

  const topText = (r: NonNullable<typeof result>) =>
    r.clamped === 'top' ? '상위 0.1% 이내' : r.clamped === 'bottom' ? '하위 0.1% 이내' : `상위 ${f1(r.topPct)}%`

  return (
    <div className={s.wrap}>
      {/* 입력 */}
      <div className={s.card}>
        <div className={s.itemRow} role="group" aria-label="측정 항목">
          {ITEMS.map((it) => (
            <button key={it.id} type="button" className={`${s.itemBtn} ${itemId === it.id ? s.on : ''}`}
              aria-pressed={itemId === it.id} onClick={() => pickItem(it.id)}>
              {it.tab}<span className={s.itemKind}>{it.kind}</span>
            </button>
          ))}
        </div>
        {/* 성별 + 나이 한 줄 — 연령대 13칸(4줄 격자)은 고르기 목록으로 */}
        <div className={s.sexAgeRow}>
          <div className={s.sexRow} role="group" aria-label="성별 선택">
            {(['M', 'F'] as const).map((g) => (
              <button key={g} type="button" className={`${s.sexBtn} ${sex === g ? s.on : ''}`}
                aria-pressed={sex === g} onClick={() => setSex(g)}>{SEX_LABEL[g]}</button>
            ))}
          </div>
          <div className={s.ageField}>
            <label className={s.ageLabel} htmlFor="fr-band">나이(만)</label>
            <select id="fr-band" className={s.ageSelect} value={band} onChange={(e) => setBandId(e.target.value)}
              aria-describedby={itemId !== 'grip' ? 'fr-band-note' : undefined}>
              {bands.map((b) => <option key={b} value={b}>{BAND_LABEL[b]}</option>)}
            </select>
          </div>
        </div>
        {itemId !== 'grip' && <p className={s.bandNote} id="fr-band-note">이 항목은 64세까지 통계가 있어요.</p>}

        <div className={s.inputRow}>
          <label className={s.inputLabel} htmlFor="fr-value">{item.name}</label>
          {item.negative && (
            <button type="button" className={s.signBtn} onClick={flipSign} aria-label="부호 바꾸기(발끝에 못 미치면 −)">±</button>
          )}
          <input id="fr-value" className={s.input}
            type="text" inputMode={item.decimal ? 'decimal' : 'numeric'} autoComplete="off"
            placeholder={item.decimal ? f1(ms[0]) : String(Math.round(ms[0]))}
            value={value} onChange={(e) => onInput(e.target.value)} />
          <span className={s.unit}>{item.unit}</span>
        </div>
        {item.negative && <p className={s.tailNote}>발끝보다 덜 내려가면 음수(−)예요. ± 버튼으로 부호를 바꾸세요.</p>}
        {inputError && <p className={s.warn} role="alert">{inputError}</p>}
      </div>

      {/* 결과 */}
      <ResultBand>
        <div className={`${s.resultCard} ui-receipt`} role="status">
          <p className={s.resultLabel}>같은 {sexLabel} {bandLabel} 100명 중 {item.name} 기록이</p>
          {result ? (
            <>
              <p className={s.hero}>
                {result.clamped ? topText(result) : (
                  <>상위 <RollingNumber value={f1(result.topPct)} /><span className={s.heroUnit}>%</span></>
                )}
              </p>
              <p className={s.resultSub}>
                기록 좋은 쪽부터 세면 <strong>{result.rank}번째</strong> · 평균 {fmt1(item, ms[0])}보다{' '}
                {result.diff === 0 ? '차이 없음' : `${fmt1(item, Math.abs(result.diff))} ${result.diff > 0 ? '높음' : '낮음'}`}
              </p>
              <div className={s.curveBox}>
                <DistCurve item={item} ms={ms} value={result.value} />
                <div className={s.ticks} aria-hidden="true">
                  <span>하위 10% <b>{fmt(item, marks[4].value)}</b></span>
                  <span>가운데 <b>{fmt(item, marks[2].value)}</b></span>
                  <span>상위 10% <b>{fmt(item, marks[0].value)}</b></span>
                </div>
                <p className={s.curveNote}>
                  칠한 부분이 나보다 기록이 낮은 사람이에요. {sexLabel} {bandLabel} 평균 {fmt1(item, ms[0])} · 표준편차 {f1(ms[1])}{item.unit}(2024 국민체력측정통계),
                  {item.model === 'lognormal' ? ' 오른쪽 꼬리가 긴 로그정규분포' : ' 정규분포'}로 그렸습니다.
                </p>
              </div>
              {result.nfaCut && (
                <div className={s.nfa}>
                  <p className={s.nfaTitle}>국민체력100 인증기준({sexLabel} {bandLabel})</p>
                  <div className={s.nfaGrid}>
                    {result.nfaCut.map((c, i) => (
                      <div key={i} className={`${s.nfaCell} ${result.nfaGrade !== null && result.nfaGrade > 0 && result.nfaGrade <= i + 1 ? s.nfaPass : ''}`}>
                        <b>{i + 1}등급</b><span>{item.decimal ? f1(c) : c}{item.unit} 이상</span>
                      </div>
                    ))}
                  </div>
                  <p className={s.nfaNote}>
                    {result.nfaGrade && result.nfaGrade > 0
                      ? `이 항목만 보면 ${result.nfaGrade}등급 기준을 넘어요.`
                      : '이 항목은 3등급 기준에 아직 못 미쳐요.'}
                    {' '}실제 인증 등급은 여러 항목을 함께 봐서 정해집니다.
                  </p>
                </div>
              )}
            </>
          ) : (
            <p className={s.emptyNote}>{item.name} 기록({item.unit})을 넣으면 2024 국민체력측정통계로 같은 또래 중 상위 몇 %인지 계산해요.</p>
          )}
        </div>
      </ResultBand>

      {/* 결과 공유 */}
      {result && (
        <ShareResult
          card={{
            tool: '체력 백분위 계산기',
            context: `${sexLabel} · ${bandLabel} · ${item.name} ${fmt(item, result.value)}`,
            label: `같은 ${sexLabel} ${bandLabel} 100명 중`,
            value: topText(result),
            lines: [
              { label: '기록 좋은 쪽부터', value: `${result.rank}번째` },
              { label: `평균 ${fmt1(item, ms[0])}보다`, value: `${result.diff >= 0 ? '+' : '−'}${fmt1(item, Math.abs(result.diff))}` },
            ],
            basis: '2024 국민체력측정통계로 추정',
          }}
          path="/tools/sports/fitness-rank"
          params={{ i: itemId, g: sex, a: band, v: result.value }}
          text={`${item.name} ${fmt(item, result.value)}는 ${sexLabel} ${bandLabel} 중 ${topText(result)}`}
          fileName="youtil-fitness-rank"
        />
      )}

      {/* 연령대별 비교 */}
      {result && across.length > 0 && (
        <div className={s.card}>
          <p className={s.groupLabel}>같은 기록, 다른 나이라면?</p>
          <div className={s.acrossGrid}>
            {across.map(({ bandId: b, topPct }) => (
              <div key={b} className={`${s.acrossItem} ${b === band ? s.acrossOn : ''}`}>
                <span className={s.acrossBand}>{BAND_LABEL[b]}</span>
                <span className={s.acrossVal}>상위 {f1(topPct)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 기준 기록 표 */}
      <div className={s.card}>
        <p className={s.groupLabel}>{sexLabel} {bandLabel} {item.name} — 상위 몇 %면 몇 {item.unit}? (추정, {item.unit})</p>
        <div className={s.tableScroll}>
          <table className={s.refTable}>
            <thead>
              <tr>{marks.map((m) => <th scope="col" key={m.top}>{m.top === 50 ? '가운데' : `상위 ${m.top}%`}</th>)}</tr>
            </thead>
            <tbody>
              <tr>{marks.map((m) => <td key={m.top}>{item.decimal ? f1(m.value) : Math.round(m.value)}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className={s.groupNote}>
          2024년 평균·표준편차로 만든 분포에서 읽은 값이에요. 상위 10%에 들려면 {fmt(item, marks[0].value)}, 가운데(상위 50%)는 {fmt(item, marks[2].value)}쯤입니다.
        </p>
      </div>
    </div>
  )
}
