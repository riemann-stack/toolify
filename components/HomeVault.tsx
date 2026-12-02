'use client'
/* components/HomeVault.tsx — 홈 검색창 아래 '내 보관함' 줄 (2026-12 리디자인 3단계: 다시 온 사람에게 최근 결과·카운트다운)
   ─ 저장한 것이 있을 때만 그린다(처음 온 사람에게는 아무것도 없다 — 서버 HTML·첫 하이드레이션도 비어 있음).
   ─ 카운트다운(전역일·고정 D-day)을 먼저, 그다음 최근 저장한 결과 3개. 옆으로 넘기는 한 줄. */
import { useEffect, useState } from 'react'
import Link from 'next/link'
import UiIcon from './UiIcon'
import { useCountdowns } from './useCountdowns'
import { loadVault, subscribeVault, ddayLabel, type SavedResult } from '@/lib/vault'
import styles from './HomeVault.module.css'

export default function HomeVault() {
  const countdowns = useCountdowns()
  const [results, setResults] = useState<SavedResult[]>([])
  useEffect(() => {
    const read = () => setResults(loadVault().filter((x): x is SavedResult => x.kind === 'result').slice(0, 3))
    read()
    return subscribeVault(read)
  }, [])

  if (!countdowns || (countdowns.length === 0 && results.length === 0)) return null

  return (
    <section className={styles.hv} aria-labelledby="hv-h">
      <div className={styles.hvHead}>
        <h2 id="hv-h" className={styles.hvH}><UiIcon name="receipt" size={16} />내 보관함</h2>
        <Link href="/my" className={styles.hvAll}>전체 보기<UiIcon name="chev-r" size={16} /></Link>
      </div>
      <ul className={styles.hvRow}>
        {countdowns.slice(0, 3).map((c) => (
          <li key={c.key}>
            <a href={c.url} className={`${styles.hvItem} ${styles.hvCd}`}>
              <span className={styles.hvK}>{c.title}{c.days >= 0 ? '까지' : '부터'}</span>
              <b className={styles.hvV}>{ddayLabel(c.days)}</b>
            </a>
          </li>
        ))}
        {results.map((r) => (
          <li key={r.id}>
            <a href={r.url} className={styles.hvItem}>
              <span className={styles.hvK}>{r.tool.replace(/\s*계산기$/, '')}</span>
              <b className={styles.hvV}>{r.value}</b>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
