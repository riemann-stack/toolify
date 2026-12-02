'use client'
/* components/SaveResultBar.tsx — 결과 아래 '보관함에 저장' 줄 (2026-12 리디자인 3단계 · 모든 계산기)
   ─ ToolPage가 도구 영역 바로 뒤에 붙인다(결과 요소가 있는 도구만 — toolMeta.hasResult).
   ─ 누르는 순간의 결과를 읽어 이 기기에만 저장한다(lib/vault, 서버 전송 없음).
       ① 결과 공유(ShareResult)가 있는 도구: 그 카드 값(라벨·값·입력 요약)과 입력값이 담긴 링크 → 보관함에서 같은 입력으로 다시 연다.
       ② 그 밖의 도구: 레일 미니 결과와 같은 방식(components/resultProbe)으로 주 결과의 라벨·값을 읽는다 → 다시 열기는 그 도구로.
   ─ 이 도구의 가장 최근 저장 결과를 한 줄로 보여 준다('지난번 · 상위 13.4% · 12월 2일 · 다시 보기').
     다시 보기는 일반 <a>(전체 새로 읽기) — 같은 경로에서 쿼리만 바뀌면 화면이 다시 마운트되지 않아 입력값이 적용되지 않기 때문.
   ─ 렌더 중에는 저장소·시각을 읽지 않는다(하이드레이션 일치) — 마운트 뒤에만. */
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import UiIcon from './UiIcon'
import { snapshotResult } from './resultProbe'
import { loadVault, saveResult, subscribeVault, isSafeToolUrl, type SavedResult } from '@/lib/vault'
import styles from './SaveResultBar.module.css'

const ORIGIN = 'https://youtil.kr'
const md = (ts: number) => { const d = new Date(ts); return `${d.getMonth() + 1}월 ${d.getDate()}일` }

/** 결과 공유 줄(ShareResult)이 실어 둔 카드 값 — 보이는 것만 */
function fromShare(region: Element, href: string, tool: string): Omit<SavedResult, 'id' | 'kind' | 'ts'> | null {
  const el = Array.from(region.querySelectorAll<HTMLElement>('[data-share-value]')).find((e) => e.getClientRects().length > 0)
  if (!el) return null
  const value = el.dataset.shareValue?.trim()
  if (!value) return null
  const rawUrl = (el.dataset.shareUrl ?? '').replace(ORIGIN, '')
  return {
    href,
    tool,
    url: isSafeToolUrl(rawUrl, href) ? rawUrl : href,
    label: (el.dataset.shareLabel ?? '').trim(),
    value,
    ...(el.dataset.shareContext ? { context: el.dataset.shareContext.trim() } : {}),
  }
}

export default function SaveResultBar({ href, toolName }: { href: string; toolName: string }) {
  const [last, setLast] = useState<SavedResult | null>(null)
  const [msg, setMsg] = useState('')
  const [justSaved, setJustSaved] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const read = () => setLast(loadVault().find((x): x is SavedResult => x.kind === 'result' && x.href === href) ?? null)
    read()
    const off = subscribeVault(read)
    return () => { off(); window.clearTimeout(timer.current) }
  }, [href])

  const flash = (m: string, saved = false) => {
    setMsg(m)
    setJustSaved(saved)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { setMsg(''); setJustSaved(false) }, 2400)
  }

  const onSave = () => {
    const region = document.querySelector('[data-tool-region]')
    if (!region) return
    let item = fromShare(region, href, toolName)
    if (!item) {
      const snap = snapshotResult(region)
      if (snap) {
        const here = window.location.pathname.replace(/\/$/, '') + window.location.search
        item = { href, tool: toolName, url: isSafeToolUrl(here, href) ? here : href, label: snap.label ?? toolName, value: snap.value }
      }
    }
    if (!item) { flash('먼저 값을 넣어 결과를 만든 뒤 저장해 주세요'); return }
    const saved = saveResult({ ...item, label: item.label || toolName })
    flash(saved ? '보관함에 저장했어요' : '이 브라우저에서는 저장할 수 없어요(개인정보 보호 모드 등)', !!saved)
  }

  return (
    <div className={styles.sb} data-save-bar="">
      <div className={styles.sbMain}>
        <p className={styles.sbText} aria-live="polite">
          {msg ? (
            <>{msg}{justSaved && <> · <Link href="/my" className={styles.sbLink}>보관함 보기</Link></>}</>
          ) : last ? (
            <>지난번 <b>{last.value}</b> <span className={styles.sbDate}>· {md(last.ts)}</span>
              {last.url !== href && <> · <a href={last.url} className={styles.sbLink}>그 입력으로 다시 보기</a></>}</>
          ) : (
            <>결과를 저장해 두면 다음에 와서 <Link href="/my" className={styles.sbLink}>보관함</Link>에서 바로 볼 수 있어요</>
          )}
        </p>
      </div>
      <button type="button" className={`${styles.sbBtn} ${justSaved ? styles.sbDone : ''}`} onClick={onSave}>
        <UiIcon name={justSaved ? 'check' : 'receipt'} size={18} />{justSaved ? '저장됨' : '보관함에 저장'}
      </button>
    </div>
  )
}
