'use client'
/* components/RollingNumber.tsx — 결과 숫자 굴리기 (2026-12 리디자인 2단계: 결과가 나오는 순간에만 움직인다)
   ─ 값이 바뀌면 자릿수마다 0~9 띠가 위아래로 굴러 새 숫자에 멈춘다(0.45초, transform만). 주주트립 odometer와 같은 방식.
     띠의 0~9는 CSS content(::before)로 그려 DOM 글자가 아니다 → 복사·검색 색인·textContent에 '0123456789'가 섞이지 않는다.
   ─ 자리는 오른쪽 끝부터 맞춘다(key = 오른쪽에서 몇 번째) → 9,999 → 10,000처럼 자릿수가 늘어도 남는 자리는 굴러간다.
   ─ 첫 그림(SSR·하이드레이션)은 평범한 글자 — 검색 결과·HTML에 '0123456789' 띠가 섞이지 않게. 마운트 뒤에 띠로 바꾸고
     그 뒤 값이 바뀔 때부터 굴린다(처음 보이는 값은 굴리지 않는다).
   ─ 화면 읽기: 띠는 aria-hidden, 값은 숨긴 글자로 한 번만 읽힌다(감싼 role="status"가 바뀐 값을 알린다).
   ─ data-rn=값: 데스크톱 레일 미니 결과(RailClient)가 띠의 0~9 대신 이 값을 읽는다.
   ─ '동작 줄이기' 설정이면 굴리지 않고 바로 바뀐다(CSS). */
import { useSyncExternalStore } from 'react'
import styles from './RollingNumber.module.css'

const noop = () => () => {}

/** 하이드레이션이 끝난 클라이언트에서만 true — 서버와 첫 하이드레이션은 false(같은 HTML) */
function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false)
}

export default function RollingNumber({ value, className }: { value: string; className?: string }) {
  const hydrated = useHydrated()
  if (!hydrated) return <span className={className} data-rn={value}>{value}</span>
  const chars = [...value]
  const n = chars.length
  return (
    <span className={className ? `${styles.rn} ${className}` : styles.rn} data-rn={value}>
      <span className="srOnly">{value}</span>
      <span className={styles.vis} aria-hidden="true">
        {chars.map((ch, i) => {
          const pos = n - 1 - i
          if (ch >= '0' && ch <= '9') {
            return (
              <span key={`d${pos}`} className={styles.cell}>
                <span className={styles.strip} style={{ transform: `translateY(${-Number(ch) * 10}%)` }} />
              </span>
            )
          }
          return <span key={`s${pos}${ch}`}>{ch}</span>
        })}
      </span>
    </span>
  )
}
