/* components/ResultBand.tsx — 계산 결과 띠(2026-12, 3번 시안 A). 훅 없음 → 서버·클라이언트 어디서나.
   입력칸이 길어 스크롤해 내려오면 '여기부터가 결과'인지 헷갈린다는 문제 — 주 결과(영수증) 둘레에 옅은 코발트 바탕 + 머리 한 줄
   '● 계산 결과 · 입력을 바꾸면 바로 바뀝니다'를 깐다. 휴대폰(≤640)은 화면 폭 그대로(--bleed-x), 넓은 화면은 둥근 판.
   ─ 감싸는 것은 주 결과 1개(role="status"가 든 영수증). 영수증 폭은 그대로다(띠가 좌우 여백만큼 밖으로 나가고 같은 만큼 안쪽 여백).
   ─ live=false: 버튼을 눌러야 결과가 바뀌는 도구(측정·추첨 등) — '바로 바뀝니다' 문구를 빼거나 note로 바꾼다(사실과 다른 문구 금지).
   ─ 휴대폰 '결과 보기' 띠(ResultPeek)·레일 미니 결과는 [data-result-band]를 스크롤 대상으로 쓴다(components/useResultMirror).
   스타일은 전역 app/styles/ui.css .ui-result-band */
import type { ReactNode } from 'react'

export const RESULT_BAND_LIVE_NOTE = '입력을 바꾸면 바로 바뀝니다'

export interface ResultBandProps {
  /** 머리 글자 — 기본 '계산 결과'(측정 도구는 '측정 결과' 등) */
  title?: string
  /** 머리 오른쪽 작은 글자. 생략하면 live에 따라 기본 문구, null이면 없음 */
  note?: string | null
  /** 입력을 바꾸면 결과가 곧바로 바뀌는 도구인지(기본 true) */
  live?: boolean
  /** 띠에 더할 클래스(도구 모듈의 간격 조정 등) */
  className?: string
  children: ReactNode
}

export default function ResultBand({ title = '계산 결과', note, live = true, className, children }: ResultBandProps) {
  const n = note === undefined ? (live ? RESULT_BAND_LIVE_NOTE : null) : note
  return (
    <div className={className ? `ui-result-band ${className}` : 'ui-result-band'} data-result-band="">
      <p className="ui-result-band-h">{title}{n && <small>{n}</small>}</p>
      {children}
    </div>
  )
}
