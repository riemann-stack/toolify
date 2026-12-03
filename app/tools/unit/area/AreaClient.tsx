'use client'

import Disclaimer from '@/components/Disclaimer'
import RollingNumber from '@/components/RollingNumber'
import { useState, useMemo } from 'react'
import styles from './area.module.css'
import ResultBand from '@/components/ResultBand'

const PYEONG_TO_SQM = 3.305785  // 1평 = 400/121 ㎡
const QUICK_SQM = [39, 49, 59, 74, 84, 102, 114, 135]

const APT_SIZES = [
  { sqm: 39,  pyeong: 11.80, name: '15평형',  desc: '원룸·청년주택 (전용 39 ≈ 분양 15)', usage: '1인 가구·신혼' },
  { sqm: 49,  pyeong: 14.82, name: '20평형',  desc: '신혼·1인 가구 (전용 49 ≈ 분양 20)', usage: '1~2인 가구' },
  { sqm: 59,  pyeong: 17.85, name: '24평형',  desc: '소형 (전용 59 = 분양 24)', usage: '소형 가족' },
  { sqm: 74,  pyeong: 22.39, name: '29평형',  desc: '소형~중소형',   usage: '3인 가구' },
  { sqm: 84,  pyeong: 25.41, name: '34평형 ⭐', desc: '국민평형 (전용 84 = 분양 34)', usage: '4인 가구 (가장 흔함)' },
  { sqm: 102, pyeong: 30.86, name: '40평형',  desc: '중대형',        usage: '4~5인 가구' },
  { sqm: 114, pyeong: 34.49, name: '45평형',  desc: '대형',          usage: '대가족' },
  { sqm: 135, pyeong: 40.84, name: '50평형',  desc: '대형',          usage: '대가족·부유층' },
  { sqm: 158, pyeong: 47.80, name: '60평형',  desc: '초대형',        usage: '초대형 주택' },
  { sqm: 198, pyeong: 59.90, name: '70평형',  desc: '펜트하우스급',   usage: '럭셔리 펜트하우스' },
]

type Tab = 'convert' | 'apt-table' | 'area-types' | 'room-guide'

const TABS: { id: Tab; name: string }[] = [
  { id: 'convert',    name: '면적 변환' },
  { id: 'apt-table',  name: '아파트 평형표' },
  { id: 'area-types', name: '전용·공급·계약' },
  { id: 'room-guide', name: '평형별 방 가이드' },
]

const fmt = (n: number) => {
  const fixed = Math.round(n * 100) / 100
  return fixed.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function AreaClient() {
  const [tab, setTab] = useState<Tab>('convert')

  // 양방향 — sqm 또는 pyeong 중 하나가 source
  const [sqm, setSqm] = useState('84')
  const [pyeong, setPyeong] = useState('25.41') // 초기 84㎡의 환산값 — 양쪽 입력 동기화
  const [activeInput, setActiveInput] = useState<'sqm' | 'pyeong'>('sqm')

  const result = useMemo(() => {
    if (activeInput === 'sqm') {
      const s = parseFloat(sqm)
      if (!Number.isFinite(s) || s <= 0) return null
      const p = s / PYEONG_TO_SQM
      return { sqm: s, pyeong: Math.round(p * 100) / 100 }
    } else {
      const p = parseFloat(pyeong)
      if (!Number.isFinite(p) || p <= 0) return null
      const s = p * PYEONG_TO_SQM
      return { sqm: Math.round(s * 100) / 100, pyeong: p }
    }
  }, [sqm, pyeong, activeInput])

  const matchedApt = useMemo(() => {
    if (!result) return null
    return APT_SIZES.reduce<typeof APT_SIZES[0] | null>((best, apt) => {
      const dist = Math.abs(apt.sqm - result.sqm)
      if (best === null) return apt
      const bestDist = Math.abs(best.sqm - result.sqm)
      return dist < bestDist ? apt : best
    }, null)
  }, [result])

  // 평 입력값은 흔히 말하는 분양 평형(공급면적 기준 '34평형' 등)일 수 있음 → 평형 이름과 ±1평 이내면 전용면적을 함께 안내
  // (단지별 공용면적 차이로 전용 84㎡가 33~34평형, 59㎡가 24~25평형으로 표기되는 점 반영)
  const supplyMatch = useMemo(() => {
    if (!result || activeInput !== 'pyeong') return null
    return APT_SIZES.find(a => Math.abs(parseInt(a.name, 10) - result.pyeong) <= 1) ?? null
  }, [result, activeInput])

  const handleSqmChange = (v: string) => {
    setSqm(v); setActiveInput('sqm')
    const n = parseFloat(v)
    if (Number.isFinite(n) && n > 0) {
      setPyeong(String(Math.round((n / PYEONG_TO_SQM) * 100) / 100))
    }
  }
  const handlePyeongChange = (v: string) => {
    setPyeong(v); setActiveInput('pyeong')
    const n = parseFloat(v)
    if (Number.isFinite(n) && n > 0) {
      setSqm(String(Math.round((n * PYEONG_TO_SQM) * 100) / 100))
    }
  }

  const [copied, setCopied] = useState(false)
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* */ }
  }

  return (
    <div className={styles.wrap}>
      <Disclaimer
        variant="default"
        related={[
          { href: '/tools/unit/converter', label: '단위 변환기' },
          { href: '/tools/unit/size', label: '사이즈 변환기' },
          { href: '/tools/unit/fuel-economy', label: '연비 변환' }
        ]}
      >
        1평 = 400/121 ㎡ ≈ 3.306㎡
      </Disclaimer>

      <div className={styles.tabs}>
        {TABS.map(t => (
          <button key={t.id} type="button"
            className={`${styles.tabBtn} ${tab === t.id ? styles.tabActive : ''}`}
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}>
            {t.name}
          </button>
        ))}
      </div>

      {/* ──────── 탭 1: 면적 변환 ──────── */}
      {tab === 'convert' && (
        <>
          {/* 입력 — 카드 하나: ㎡·평 나란히 → 빠른 변환 */}
          <div className={styles.card}>
            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label className={styles.cardLabel} htmlFor="area-f1">제곱미터 (㎡)</label>
                <div className={styles.inputRow}>
                  <input id="area-f1" className={styles.numInput} type="number" inputMode="decimal"
                    placeholder="84" value={sqm} onChange={e => handleSqmChange(e.target.value)} />
                  <span className={styles.unit}>㎡</span>
                </div>
              </div>
              <div className={styles.field}>
                <label className={styles.cardLabel} htmlFor="area-f2">평</label>
                <div className={styles.inputRow}>
                  <input id="area-f2" className={styles.numInput} type="number" inputMode="decimal"
                    placeholder="25.41" value={pyeong} onChange={e => handlePyeongChange(e.target.value)} />
                  <span className={styles.unit}>평</span>
                </div>
              </div>
            </div>

            <div className={styles.sec}>
              <span className={styles.cardLabel} id="area-quick-label">빠른 변환 (전용면적 기준)</span>
              <div className={styles.quickRow} role="group" aria-labelledby="area-quick-label">
                {QUICK_SQM.map(v => (
                  <button key={v} type="button"
                    className={`${styles.quickChip} ${parseFloat(sqm) === v ? styles.quickChipActive : ''}`}
                    aria-pressed={parseFloat(sqm) === v}
                    onClick={() => handleSqmChange(String(v))}>
                    {v}㎡
                  </button>
                ))}
              </div>
            </div>
          </div>

          {result && (
            <>
              <ResultBand>
                <div className={`${styles.hero} ui-receipt`} role="status">
                  <div className={styles.heroLabel}>면적 변환 결과</div>
                  <div className={styles.heroNum}>
                    <RollingNumber value={fmt(result.sqm)} /><span className={styles.heroUnit}>㎡</span>
                    <span style={{ fontSize: '0.5em', color: 'var(--muted)', margin: '0 8px' }}>=</span>
                    <RollingNumber value={fmt(result.pyeong)} /><span className={styles.heroUnit}>평</span>
                  </div>
                  {supplyMatch && (
                    <div className={styles.heroSub}>
                      분양 평형으로 입력한 거라면 <strong>{supplyMatch.name.replace(/\s*⭐/, '')}</strong>에 해당해 전용면적은 약 <strong>{supplyMatch.sqm}㎡</strong>입니다
                    </div>
                  )}
                  {matchedApt && Math.abs(matchedApt.sqm - result.sqm) <= 5 && (
                    <div className={styles.heroSub}>
                      전용 {fmt(result.sqm)}㎡로 보면 가장 가까운 평형: <strong>{matchedApt.name}</strong> · {matchedApt.usage}
                    </div>
                  )}
                </div>
              </ResultBand>

              <button type="button" className={`${styles.copyBtn} ${copied ? styles.copied : ''}`}
                onClick={() => copy(`${fmt(result.sqm)}㎡ = ${fmt(result.pyeong)}평`)}>
                {copied ? '✓ 복사됨' : '복사'}
              </button>
            </>
          )}

          <div className={styles.infoBox}>
            <strong>변환 공식</strong> — 평 → ㎡: 평수 × 3.3058 / ㎡ → 평: 면적 ÷ 3.3058. 정확히는 1평 = 400/121 ㎡로 계산됩니다.
          </div>
        </>
      )}

      {/* ──────── 탭 2: 아파트 평형표 ──────── */}
      {tab === 'apt-table' && (
        <>
          <div className={styles.disclaimer}>
            <strong>분양 공고의 주택형(84A 등)은 전용면적, 흔히 부르는 &lsquo;OO평형&rsquo;은 공급면적 기준</strong>입니다. &lsquo;34평형&rsquo;은 보통 전용 84㎡ + 주거공용 약 26㎡ 합계로 공급면적이 약 110㎡(33~34평) 수준입니다.
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">전용면적</th>
                  <th scope="col">전용 평수</th>
                  <th scope="col">통상 분양 평형</th>
                  <th scope="col">가구 유형</th>
                </tr>
              </thead>
              <tbody>
                {APT_SIZES.map((apt, i) => {
                  // 히어로가 안내하는 '가장 가까운 평형'과 동일 행만 강조 (임계값 5㎡ 일치)
                  const isCurrent = !!matchedApt && !!result && apt.sqm === matchedApt.sqm && Math.abs(matchedApt.sqm - result.sqm) <= 5
                  return (
                    <tr key={i} className={isCurrent ? styles.tableRowActive : ''}>
                      <td><strong>{apt.sqm}㎡</strong></td>
                      <td>{fmt(apt.pyeong)}평</td>
                      <td className={styles.tableHighlight}>{apt.name}</td>
                      <td className={styles.tableMuted}>{apt.usage}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.infoBox}>
            ⭐ <strong>국민평형 34평형 (전용 84㎡)</strong> — 한국 아파트에서 가장 흔한 평형. 보통 4인 가구 기준이며 방 3개·욕실 2개·거실·주방 구성이 표준입니다.
          </div>
        </>
      )}

      {/* ──────── 탭 3: 전용·공급·계약 ──────── */}
      {tab === 'area-types' && (
        <>
          <div className={styles.disclaimer}>
            <strong>면적 표기 3가지</strong> — 전용 / 공급 / 계약. 같은 아파트도 어떤 기준이냐에 따라 평수가 크게 달라집니다.
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">면적 종류</th>
                  <th scope="col">포함 항목</th>
                  <th scope="col">예 (84㎡ 기준)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong style={{ color: 'var(--emerald-600)' }}>전용면적</strong></td>
                  <td>거실·방·주방·화장실 <small style={{ color: 'var(--muted)' }}>(발코니 제외)</small></td>
                  <td>약 84.96㎡ <small style={{ color: 'var(--muted)' }}>(약 25.7평)</small></td>
                </tr>
                <tr>
                  <td><strong style={{ color: 'var(--yellow-700)' }}>주거공용</strong></td>
                  <td>계단·복도·엘리베이터</td>
                  <td>약 25㎡</td>
                </tr>
                <tr>
                  <td><strong style={{ color: 'var(--accent)' }}>공급면적</strong></td>
                  <td>전용 + 주거공용 (분양 평수)</td>
                  <td>약 110㎡ <small style={{ color: 'var(--muted)' }}>(약 33평)</small></td>
                </tr>
                <tr>
                  <td><strong style={{ color: 'var(--orange-600)' }}>기타공용</strong></td>
                  <td>지하주차장·관리실·놀이터</td>
                  <td>약 50㎡</td>
                </tr>
                <tr>
                  <td><strong style={{ color: 'var(--red-600)' }}>계약면적</strong></td>
                  <td>공급 + 기타공용 (오피스텔 분양 면적 표기)</td>
                  <td>약 160㎡ <small style={{ color: 'var(--muted)' }}>(약 48평)</small></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className={styles.cardGrid}>
            {[
              { name: '실거주 면적이 궁금할 때', use: '전용면적', color: 'var(--emerald-600)' },
              { name: '분양·매매 광고 평수, 아파트 3.3㎡당 분양가', use: '공급면적 (오피스텔은 계약면적)', color: 'var(--accent)' },
              { name: '청약·세제의 국민주택규모(85㎡) 판단', use: '전용면적', color: 'var(--success)' },
            ].map((c, i) => (
              <div key={i} className={styles.guideCard} style={{ borderColor: `color-mix(in srgb, ${c.color} 25%, transparent)` }}>
                <p style={{ fontSize: 15, fontWeight: 700, color: c.color, marginBottom: 4 }}>{c.name}</p>
                <p style={{ fontSize: 14, color: 'var(--muted)' }}>→ {c.use} 기준</p>
              </div>
            ))}
          </div>

          <div className={styles.infoBox}>
            <strong>주의</strong> — 같은 &lsquo;34평형 아파트&rsquo;도 전용면적 기준이면 약 25평, 공급면적 기준이면 33~34평, 계약면적 기준이면 48평 안팎입니다. <strong>광고에서 보는 평수는 보통 공급면적</strong>이며, 등기부등본은 전용면적입니다.
          </div>
        </>
      )}

      {/* ──────── 탭 4: 평형별 방 가이드 ──────── */}
      {tab === 'room-guide' && (
        <>
          <div className={styles.disclaimer}>
            <strong>평형별 방 크기·가구 가이드</strong> — 어떤 평수에 어떤 가구가 들어가는지 한눈에 비교. <strong>실제 거주 공간인 전용면적(전용 평수) 기준</strong>이라, 분양 평형(예: 84㎡ = 분양 34평형)과는 표기가 다릅니다.
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">평형</th>
                  <th scope="col">방 개수</th>
                  <th scope="col">거실 크기</th>
                  <th scope="col">추천 가구</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['11평 (39㎡)', '1', '작음', '1인 침대·소형 식탁'],
                  ['17평 (59㎡)', '2~3', '작음', '2인용 식탁·1.5인 침대'],
                  ['25평 (84㎡)', '3', '중간', '4인 식탁·퀸 침대·소파'],
                  ['30평+ (102㎡)', '3~4', '큼', '6인 식탁·드레스룸 가능'],
                  ['40평+ (135㎡)', '4+', '매우 큼', '별도 서재·홈오피스 가능'],
                ].map((row, i) => (
                  <tr key={i}>
                    <td><strong>{row[0]}</strong></td>
                    <td>{row[1]}</td>
                    <td className={styles.tableMuted}>{row[2]}</td>
                    <td className={styles.tableMuted}>{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.infoBox}>
            <strong>인테리어·가구 배치 팁</strong> — 25평(전용 84㎡) 미만은 다용도 가구(소파베드·확장식 식탁) 활용 권장. 30평 이상은 가구 비례를 신중히 고려하지 않으면 공간이 빈 듯 보일 수 있습니다.
          </div>
        </>
      )}
    </div>
  )
}
