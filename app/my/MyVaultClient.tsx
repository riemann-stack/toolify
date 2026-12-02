'use client'
/* app/my/MyVaultClient.tsx — 보관함 화면 (마운트 뒤에만 저장소를 읽는다 — 서버·첫 하이드레이션은 '불러오는 중' 한 줄)
   ─ 내 카운트다운(전역일 고정 + D-day 계산기의 고정 D-day) → 저장한 결과(두 개 골라 나란히 비교) → 즐겨찾기 → 최근 본 계산기 → 홈 화면에 추가
   ─ 저장한 결과의 '다시 열기'는 일반 <a>(전체 새로 읽기) — 입력값 쿼리를 도구가 마운트할 때 읽게 */
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import UiIcon from '@/components/UiIcon'
import AddToHomeGuide from '@/components/AddToHomeGuide'
import { useCountdowns } from '@/components/useCountdowns'
import {
  loadVault, subscribeVault, removeVaultItem, clearVaultResults, resultDiff, ddayLabel, type SavedResult,
} from '@/lib/vault'
import { loadUserNav, USER_NAV_EVENT, USER_NAV_STORAGE_KEY, type UserNav } from '@/lib/userNav'
import s from './my.module.css'

const dateLabel = (ts: number) => { const d = new Date(ts); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}` }
const ymdDot = (ymd: string) => ymd.replace(/-/g, '.')

/** 두 결과 차이 문장 — 순위('번째')는 '칸 앞·뒤', 퍼센트는 %p, 그 밖은 '커요·작아요' */
function diffSentence(delta: number, unit: string) {
  if (delta === 0) return <>나중 결과가 먼저 결과와 <b>같아요</b>.</>
  const n = Math.abs(delta).toLocaleString('ko-KR')
  if (unit === '번째') return <>나중 결과가 <b>{n}칸 {delta > 0 ? '뒤' : '앞'}</b>예요.</>
  if (unit === '%') return <>나중 결과가 <b>{delta > 0 ? '+' : '−'}{n}%p</b> 차이 나요.</>
  return <>나중 결과가 <b>{n}{unit}</b> 더 {delta > 0 ? '커요' : '작아요'}.</>
}

export default function MyVaultClient({ names }: { names: Record<string, string> }) {
  const countdowns = useCountdowns()
  const [results, setResults] = useState<SavedResult[] | null>(null)
  const [nav, setNav] = useState<UserNav | null>(null)
  const [picked, setPicked] = useState<string[]>([])

  useEffect(() => {
    const readVault = () => setResults(loadVault().filter((x): x is SavedResult => x.kind === 'result'))
    const readNav = () => setNav(loadUserNav())
    readVault(); readNav()
    const off = subscribeVault(readVault)
    const onStorage = (e: StorageEvent) => { if (e.key === USER_NAV_STORAGE_KEY) readNav() }
    window.addEventListener(USER_NAV_EVENT, readNav)
    window.addEventListener('storage', onStorage)
    return () => { off(); window.removeEventListener(USER_NAV_EVENT, readNav); window.removeEventListener('storage', onStorage) }
  }, [])

  // 지운 결과는 비교 선택에서도 뺀다
  const pickedLive = useMemo(() => picked.filter((id) => results?.some((r) => r.id === id)), [picked, results])
  const pair = useMemo(() => {
    if (!results || pickedLive.length !== 2) return null
    const [a, b] = pickedLive.map((id) => results.find((r) => r.id === id)!).sort((x, y) => x.ts - y.ts)
    return { a, b, diff: resultDiff(a, b) }
  }, [results, pickedLive])

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p.filter((x) => results?.some((r) => r.id === x)), id].slice(-2)))
  const onClear = () => {
    if (window.confirm('저장한 결과를 모두 지울까요? 고정한 카운트다운은 그대로 남아요.')) { clearVaultResults(); setPicked([]) }
  }

  if (results === null || countdowns === null || nav === null) {
    return <p className={s.loading}>보관함을 불러오는 중…</p>
  }

  const name = (href: string) => names[href] ?? '계산기'

  return (
    <div className={s.wrap}>
      {/* 내 카운트다운 */}
      <section className={s.sec} aria-labelledby="my-cd">
        <h2 id="my-cd" className={s.h2}><UiIcon name="calendar" size={18} />내 카운트다운</h2>
        {countdowns.length > 0 ? (
          <ul className={s.cdList}>
            {countdowns.map((c) => (
              <li key={c.key} className={s.cd}>
                <a href={c.url} className={s.cdMain}>
                  <span className={s.cdT}>{c.title}{c.days >= 0 ? '까지' : '부터'}</span>
                  <b className={s.cdV}>{ddayLabel(c.days)}</b>
                  <span className={s.cdD}>{ymdDot(c.target)}</span>
                </a>
                {c.vaultId ? (
                  <button type="button" className={s.textBtn} onClick={() => removeVaultItem(c.vaultId!)}>고정 해제</button>
                ) : (
                  <Link href="/tools/date/dday" className={s.textBtn}>D-day에서 관리</Link>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.empty}>
            <Link href="/tools/date/military">전역일 계산기</Link>에서 [홈에 고정]을 누르거나 <Link href="/tools/date/dday">D-day 계산기</Link>에서 D-day를 고정하면,
            여기와 홈 맨 위에 남은 날이 매일 새로 계산돼 보여요.
          </p>
        )}
      </section>

      {/* 저장한 결과 */}
      <section className={s.sec} aria-labelledby="my-res">
        <div className={s.secHead}>
          <h2 id="my-res" className={s.h2}><UiIcon name="receipt" size={18} />저장한 결과 <span className={s.count}>{results.length}</span></h2>
          {results.length > 0 && <button type="button" className={s.textBtn} onClick={onClear}>모두 지우기</button>}
        </div>
        {results.length > 0 ? (
          <>
            <p className={s.hint}>두 개를 고르면 나란히 비교해요. 같은 계산기의 결과끼리는 차이도 계산합니다.</p>
            {pair && (
              <div className={s.compare} role="region" aria-label="두 결과 비교">
                {[pair.a, pair.b].map((r, i) => (
                  <div key={r.id} className={`${s.cmpCard} ui-receipt`}>
                    <span className={s.cmpTag}>{i === 0 ? '먼저' : '나중'} · {dateLabel(r.ts)}</span>
                    <span className={s.cmpTool}>{r.tool}</span>
                    {r.label && <span className={s.cmpLabel}>{r.label}</span>}
                    <b className={s.cmpV}>{r.value}</b>
                    {r.context && <span className={s.cmpCtx}>{r.context}</span>}
                  </div>
                ))}
                <p className={s.cmpDiff}>{pair.diff ? diffSentence(pair.diff.delta, pair.diff.unit) : '서로 다른 계산기이거나 숫자 하나로 견줄 수 없는 결과라 차이는 계산하지 않았어요.'}</p>
              </div>
            )}
            <ul className={s.resList}>
              {results.map((r) => {
                const on = pickedLive.includes(r.id)
                return (
                  <li key={r.id} className={`${s.res} ${on ? s.resOn : ''}`}>
                    <label className={s.pick}>
                      <input type="checkbox" checked={on} onChange={() => toggle(r.id)} aria-label={`${r.tool} ${r.value} 비교에 넣기`} />
                    </label>
                    <div className={s.resMain}>
                      <span className={s.resTool}>{r.tool}<span className={s.resDate}> · {dateLabel(r.ts)}</span></span>
                      {r.label && <span className={s.resLabel}>{r.label}</span>}
                      <b className={s.resV}>{r.value}</b>
                      {r.context && <span className={s.resCtx}>{r.context}</span>}
                    </div>
                    <div className={s.resActs}>
                      <a href={r.url} className={s.actBtn}>{r.url !== r.href ? '그 입력으로 열기' : '계산기 열기'}</a>
                      <button type="button" className={s.textBtn} onClick={() => removeVaultItem(r.id)} aria-label={`${r.tool} ${r.value} 지우기`}>지우기</button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <p className={s.empty}>계산기 결과 아래의 <b>[보관함에 저장]</b>을 누르면 여기에 쌓여요. 키·몸무게·전역일처럼 링크로 입력을 되살릴 수 있는 계산기는 같은 입력으로 다시 열립니다.</p>
        )}
      </section>

      {/* 즐겨찾기 · 최근 */}
      <div className={s.twoCol}>
        <section className={s.sec} aria-labelledby="my-fav">
          <h2 id="my-fav" className={s.h2}><UiIcon name="star" size={18} />즐겨찾기</h2>
          {nav.favorites.length > 0 ? (
            <ul className={s.linkList}>
              {nav.favorites.map((h) => <li key={h}><Link href={h}>{name(h)}<UiIcon name="chev-r" size={16} /></Link></li>)}
            </ul>
          ) : (
            <p className={s.empty}>계산기 맨 위 경로 줄의 별을 누르면 여기에 모여요.</p>
          )}
        </section>
        <section className={s.sec} aria-labelledby="my-recent">
          <h2 id="my-recent" className={s.h2}><UiIcon name="history" size={18} />최근 본 계산기</h2>
          {nav.recents.length > 0 ? (
            <ul className={s.linkList}>
              {nav.recents.map((r) => <li key={r.href}><Link href={r.href}>{name(r.href)}<UiIcon name="chev-r" size={16} /></Link></li>)}
            </ul>
          ) : (
            <p className={s.empty}>최근 7일 동안 연 계산기가 여기에 보여요.</p>
          )}
        </section>
      </div>

      <section className={s.sec} aria-label="홈 화면에 추가">
        <AddToHomeGuide
          title="youtil을 홈 화면에 추가하기"
          lead="홈 화면에 추가하면 앱처럼 한 번에 열 수 있어요. 열면 홈 맨 위에 내 카운트다운과 최근 저장한 결과가 보입니다."
        />
      </section>

      <p className={s.foot}>
        보관함은 이 기기의 브라우저 저장소(localStorage)에만 있어요. 다른 기기와 동기화되지 않고, 브라우저의 방문 기록·사이트 데이터를 지우면 함께 지워집니다.
      </p>
    </div>
  )
}
