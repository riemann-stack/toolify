/* lib/quickAnswer.ts — '한 줄 답'(2026-12) 한 건: 해설 맨 위 상자(components/QuickAnswer)와
   홈 '요즘 많이 찾는 계산기'의 예시 한 줄이 같은 값을 쓴다.
   ─ 도구 *Utils.ts(·*Data.ts)에 <도구>QuickAnswer(): QuickAnswerSpec을 두고, 계산기와 같은 함수·lib 값으로 만든다 —
     답의 숫자를 손으로 치지 않는다(tests/quick-answer.test.mts가 계산 결과와 대조한다).
   ─ 페이지는 <GuideDivider /> 바로 뒤(최상위)에 <QuickAnswer {...<도구>QuickAnswer()} />를 두면 ToolPage가 가이드 시트 머리로 옮긴다.
   ─ '올해'가 들어가는 답(음력 설날·연호)은 빌드 날짜(todayStr)로 만든다 — 페이지·홈 모두 빌드 때 그리므로 화면과 어긋나지 않는다.
   브라우저·서버 공용(순수 값). */

export interface QuickAnswerSpec {
  /** 사람이 검색하는 질문 그대로 — '옛날 1만원은 지금 얼마일까?' */
  q: string
  /** 답 한두 문장 — 핵심 숫자를 앞에 */
  a: string
  /** a 안에서 굵게 보일 핵심 값 — a에 글자 그대로 들어 있어야 한다(첫 번째 자리만 굵게) */
  em?: string
  /** 홈 인기 카드 한 줄 — '1970년 1만원 → 지금 약 257,651원'처럼 짧게(30자 안팎) */
  short: string
  /** 기준·조건(작은 글씨) — '통계청 소비자물가지수(CPI) 기준' */
  note?: string
}

/** 만원 단위 금액을 '11억원'·'2억 3,860만원'처럼 — 자산·연봉 답에서 같이 쓴다 */
export function manwonKo(manwon: number): string {
  const m = Math.round(manwon)
  const eok = Math.floor(m / 10_000)
  const rest = m % 10_000
  if (eok === 0) return `${rest.toLocaleString('ko-KR')}만원`
  return rest === 0 ? `${eok.toLocaleString('ko-KR')}억원` : `${eok.toLocaleString('ko-KR')}억 ${rest.toLocaleString('ko-KR')}만원`
}
