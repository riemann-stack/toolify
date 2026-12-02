'use client'
/* components/AddToHomeGuide.tsx — '홈 화면에 추가' 안내 (2026-12 리디자인 3단계: 전역일·D-day·보관함)
   ─ 기기에 맞는 방법만 보여 준다(마운트 뒤 판별 — 서버 HTML은 접힌 제목 한 줄로 같다).
       아이폰·아이패드: 사파리 공유 버튼 → '홈 화면에 추가' → '추가'
       안드로이드 크롬: ⋮ 메뉴 → '홈 화면에 추가'(또는 '앱 설치'). 브라우저가 설치 창(beforeinstallprompt)을 주면 [앱으로 설치] 버튼
       이미 홈 화면 앱으로 열었으면(display-mode: standalone) 그 사실만 알린다.
   ─ 아이폰 홈 화면 앱은 사파리와 저장 공간이 따로다(WebKit 버그 181849) — 보관함·D-day 목록은 앱 안에서 새로 시작된다는 것을 숨기지 않는다.
   ─ prepare: 안내를 펼치기 전에 지금 주소에 입력값을 담는 함수(전역일·D-day) — 홈 화면 아이콘이 지금 주소를 쓰는 경우 바로 내 날짜로 열린다. */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import UiIcon from './UiIcon'
import styles from './AddToHomeGuide.module.css'

type Platform = 'ios' | 'android' | 'other'
interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/** 기기 판별 — 문자열 하나로(useSyncExternalStore 스냅샷이 매번 같은 값이 되게) 'ios|1' = 아이폰·홈 화면 앱 */
function detectKey(): string {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const android = /Android/.test(ua)
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  return `${ios ? 'ios' : android ? 'android' : 'other'}|${standalone ? 1 : 0}`
}
const noop = () => () => {}

export default function AddToHomeGuide({ title = '홈 화면에 추가하기', lead, prepare, prepareLabel }: {
  title?: string
  /** 펼쳤을 때 맨 위 한두 문장 */
  lead?: ReactNode
  /** 지금 주소에 입력값 담기(있으면 첫 단계 버튼) */
  prepare?: () => boolean
  prepareLabel?: string
}) {
  // 서버·첫 하이드레이션은 '' → 하이드레이션 뒤 실제 기기 값(서버 HTML과 어긋나지 않게)
  const key = useSyncExternalStore(noop, detectKey, () => '')
  const env = key ? { platform: key.split('|')[0] as Platform, standalone: key.endsWith('|1') } : null
  const [prepared, setPrepared] = useState(false)
  const [installable, setInstallable] = useState(false)
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null)

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); promptRef.current = e as BeforeInstallPromptEvent; setInstallable(true) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  const install = async () => {
    const p = promptRef.current
    if (!p) return
    await p.prompt()
    promptRef.current = null
    setInstallable(false)
  }

  const platform = env?.platform ?? 'other'

  return (
    <details className={styles.ah}>
      <summary className={styles.ahSum}>
        <UiIcon name="plus" size={18} />
        <span className={styles.ahTitle}>{title}</span>
        <UiIcon name="chev-d" size={18} />
      </summary>
      <div className={styles.ahBody}>
        {env?.standalone ? (
          <p className={styles.ahP}>지금 홈 화면 앱으로 열어 쓰고 있어요. 이 화면은 앱 안에서 그대로 쓰면 됩니다.</p>
        ) : (
          <>
            {lead && <p className={styles.ahP}>{lead}</p>}
            <ol className={styles.ahSteps}>
              {prepare && (
                <li>
                  <button type="button" className={styles.ahBtn} onClick={() => setPrepared(prepare())}>
                    <UiIcon name={prepared ? 'check' : 'pencil'} size={16} />{prepared ? '주소에 담았어요' : (prepareLabel ?? '지금 화면을 주소에 담기')}
                  </button>
                  <span className={styles.ahHint}>홈 화면 아이콘을 눌렀을 때 이 날짜로 바로 열리게, 주소창에 입력값을 넣어 둡니다.</span>
                </li>
              )}
              {platform === 'ios' && (
                <>
                  <li>사파리 화면 아래(또는 위)의 <b>공유 버튼</b><span className={styles.ahIcon} aria-hidden="true"><UiIcon name="share" size={14} /></span>을 누르세요.</li>
                  <li>목록을 내려 <b>&lsquo;홈 화면에 추가&rsquo;</b>를 고르고, 오른쪽 위 <b>&lsquo;추가&rsquo;</b>를 누르면 끝이에요.</li>
                </>
              )}
              {platform === 'android' && (
                <>
                  <li>크롬 오른쪽 위 <b>⋮ 메뉴</b>를 누르세요.</li>
                  <li><b>&lsquo;홈 화면에 추가&rsquo;</b>(또는 &lsquo;앱 설치&rsquo;)를 고르면 끝이에요.</li>
                </>
              )}
              {platform === 'other' && (
                <>
                  <li>휴대폰에서 이 페이지를 열어 주세요. 아이폰은 사파리 <b>공유 → 홈 화면에 추가</b>, 안드로이드는 크롬 <b>⋮ → 홈 화면에 추가</b>예요.</li>
                  <li>컴퓨터의 크롬·엣지는 주소창 오른쪽의 <b>설치</b> 아이콘으로 앱처럼 열 수 있어요.</li>
                </>
              )}
            </ol>
            {installable && (
              <button type="button" className={`${styles.ahBtn} ${styles.ahPri}`} onClick={install}>
                <UiIcon name="plus" size={16} />앱으로 설치
              </button>
            )}
            <p className={styles.ahNote}>
              {platform === 'ios'
                ? '아이폰은 홈 화면 앱과 사파리가 저장 공간을 따로 써요. 보관함과 D-day 목록은 홈 화면 앱 안에서 새로 시작되니, 앱으로 연 뒤 한 번 더 저장해 주세요.'
                : '보관함과 D-day 목록은 이 기기의 브라우저에만 저장되고 서버로 보내지 않아요.'}
            </p>
          </>
        )}
      </div>
    </details>
  )
}
