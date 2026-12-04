'use client'
/* components/ShareResult.tsx — 결과 공유 줄: [이미지로 저장·보내기] [공유하기] [링크 복사] (2026-12 리디자인 1단계)
   ─ 이미지: lib/shareCard의 영수증 카드(1080×1350 PNG). 결과가 바뀌면 0.4초 뒤 미리 그려 둔다.
     사파리는 '누른 직후'에만 공유 시트를 열어 주므로, 누르는 순간에는 만들어 둔 파일을 바로 넘긴다(주주트립 lib/share.ts와 같은 방식).
     공유 시트가 파일을 못 받으면(데스크톱 등) PNG로 내려받는다.
   ─ 링크: 도구 경로 + 입력값 쿼리(params). 받은 사람이 같은 결과를 보고 '나도 계산해 보기'로 이어진다.
     쿼리는 각 도구가 마운트 뒤 useUrlParams로 검증해 읽는다(서버 searchParams 금지 — SSG 유지).
     결과 미리보기가 있는 도구(lib/sharePreview)는 보내는 주소가 youtil.kr/s/<분야>/<도구>?입력값 — 카카오톡 미리보기에
     결과 그림·문장이 뜨고, 누르면 같은 도구 주소로 옮긴다. 보관함이 읽는 data-share-url은 도구 주소 그대로.
   ─ 개인 금액처럼 링크·이미지에 넣으면 안 되는 값은 도구가 card·params에서 빼고 note로 알린다(자산 순위).
   ─ 복사 토스트 1500ms. GA·외부 전송 없음. */
import { useEffect, useMemo, useRef, useState } from 'react'
import UiIcon from './UiIcon'
import styles from './ShareResult.module.css'
import { renderShareCard, type ShareCardData } from '@/lib/shareCard'
import { shareQuery } from '@/lib/shareSpec'
import { sharePreviewPath } from '@/lib/sharePreview'

type ShareNavigator = Navigator & { canShare?: (data: ShareData) => boolean }

export interface ShareResultProps {
  /** 이미지에 그릴 내용 (url은 컴포넌트가 채운다) */
  card: Omit<ShareCardData, 'url'>
  /** 도구 경로 '/tools/life/height-rank' */
  path: string
  /** 링크에 담을 입력값 — 값이 빈 문자열이거나 undefined면 뺀다 */
  params?: Record<string, string | number | undefined>
  /** 공유 시트 본문 한 줄 */
  text: string
  /** 파일 이름(확장자 없이) — 'youtil-height-rank' */
  fileName: string
  /** 버튼 아래 작은 안내(예: '금액은 담지 않아요') */
  note?: string
}

const ORIGIN = 'https://youtil.kr'

export default function ShareResult({ card, path, params, text, fileName, note }: ShareResultProps) {
  const [msg, setMsg] = useState('')
  const fileRef = useRef<File | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const query = useMemo(() => shareQuery(params ?? {}), [params])
  /** 도구 주소(보관함·화면에서 다시 열기) */
  const url = `${ORIGIN}${path}${query}`
  /** 보내는 주소 — 결과 미리보기가 있는 도구는 /s/ 주소(받는 쪽 미리보기에 결과가 보인다) */
  const sendUrl = `${ORIGIN}${sharePreviewPath(path) ?? path}${query}`
  const cardKey = JSON.stringify(card)

  // 결과가 바뀌면 이미지를 미리 그린다(누르는 순간에는 그리지 않는다 — 사파리 공유 시트 제한)
  useEffect(() => {
    fileRef.current = null
    let alive = true
    const t = window.setTimeout(() => {
      renderShareCard({ ...card, url: `youtil.kr${path}` }).then(blob => {
        if (alive && blob) fileRef.current = new File([blob], `${fileName}.png`, { type: 'image/png' })
      }).catch(() => { /* 그리기 실패 시 이미지 버튼은 링크 공유로 대신한다 */ })
    }, 400)
    return () => { alive = false; window.clearTimeout(t) }
    // card 객체는 렌더마다 새로 만들어지므로 내용(cardKey)으로 비교한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey, path, fileName])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const flash = (m: string) => {
    setMsg(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(''), 1500)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(sendUrl)
      flash('링크를 복사했어요')
    } catch {
      flash('복사하지 못했어요. 주소창의 링크를 길게 눌러 복사하세요')
    }
  }

  const shareLink = async () => {
    const nav = navigator as ShareNavigator
    if (typeof nav.share === 'function') {
      try { await nav.share({ title: card.tool, text, url: sendUrl }); return } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    await copyLink()
  }

  const shareImage = async () => {
    const file = fileRef.current
    if (!file) { await shareLink(); return }
    const nav = navigator as ShareNavigator
    if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
      try { await nav.share({ files: [file], text: `${text} ${sendUrl}` }); return } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    const href = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = href
    a.download = file.name
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(href), 30_000)
    flash('이미지를 내려받았어요')
  }

  // data-share-*: 결과 아래 '보관함에 저장'(SaveResultBar)이 이 카드 값과 입력값 링크를 그대로 가져간다
  return (
    <div className={styles.sr} data-share-url={url} data-share-label={card.label} data-share-value={card.value} data-share-context={card.context ?? ''}>
      <div className={styles.srRow}>
        <button type="button" className={`${styles.srBtn} ${styles.srPri}`} onClick={shareImage}>
          <UiIcon name="share" size={18} />결과 이미지 공유
        </button>
        <button type="button" className={styles.srBtn} onClick={shareLink}>
          <UiIcon name="share" size={18} />링크 공유
        </button>
        <button type="button" className={styles.srBtn} onClick={copyLink}>
          <UiIcon name="copy" size={18} />링크 복사
        </button>
      </div>
      <p className={styles.srNote} aria-live="polite">{msg || note || '받은 사람은 같은 결과를 보고 바로 계산해 볼 수 있어요'}</p>
    </div>
  )
}
