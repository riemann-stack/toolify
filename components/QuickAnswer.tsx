/* components/QuickAnswer.tsx (server) — '한 줄 답'(2026-12): 해설 맨 위에 사람이 찾는 질문과 그 답을 먼저 보인다.
   ─ 페이지는 <GuideDivider /> 바로 뒤(최상위)에 <QuickAnswer {...<도구>QuickAnswer()} />를 둔다 →
     ToolPage가 가이드 시트 머리(바이라인 아래·목차 위, components/Article ArticleSheet answer)로 옮긴다.
   ─ 값은 lib/quickAnswer QuickAnswerSpec — 도구 *Utils.ts가 계산기와 같은 함수로 빌드 때 만든다(손으로 친 숫자 금지).
   ─ em(핵심 값)은 a 안의 첫 자리만 굵게. 상자는 본문 글자 크기 규칙(≥13px)·토큰 색만 쓴다. */
import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import styles from './QuickAnswer.module.css'

export default function QuickAnswer({ q, a, em, note }: QuickAnswerSpec) {
  const i = em ? a.indexOf(em) : -1
  return (
    <div className={styles.qa} data-quick-answer="">
      <p className={styles.qaK}>한 줄 답</p>
      <p className={styles.qaQ}>{q}</p>
      <p className={styles.qaA}>
        {i < 0 || !em ? a : <>{a.slice(0, i)}<b>{em}</b>{a.slice(i + em.length)}</>}
      </p>
      {note && <p className={styles.qaN}>{note}</p>}
    </div>
  )
}
