/* components/ToolIconUse.tsx — 클라이언트 컴포넌트용 도구 아이콘(2026-12): 스프라이트 한 장(public/icons/tools.svg)을 <use>로 참조한다.
   ─ 경로 표(lib/toolIconPaths)를 자바스크립트 번들에 넣지 않으려는 것 — 서버 컴포넌트는 components/ToolIcon(HTML에 바로 그림).
   ─ 스프라이트는 표에서 만든다: npx tsx scripts/build-tool-icons.mts (tests/tool-icons.test.mts가 표와 같은지 확인).
   ─ 이름은 lib/tools.ts 의 tool.lineIcon. 색은 currentColor(감싸는 .ui-toolIc가 분야 잉크색). */
export const TOOL_ICON_SPRITE = '/icons/tools.svg'

export default function ToolIconUse({ name, size = 16 }: { name?: string; size?: number }) {
  if (!name) return null
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <use href={`${TOOL_ICON_SPRITE}#${name}`} />
    </svg>
  )
}
