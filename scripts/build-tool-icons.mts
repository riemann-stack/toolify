/* scripts/build-tool-icons.mts — 도구 아이콘 스프라이트(public/icons/tools.svg)를 lib/toolIconPaths.ts 표에서 만든다.
   실행: npx tsx scripts/build-tool-icons.mts   (표를 고친 뒤. tests/tool-icons.test.mts가 둘이 같은지 확인한다)
   클라이언트 목록(전체 도구·검색 결과·드로어)이 <use href="/icons/tools.svg#이름">으로 참조한다(components/ToolIconUse). */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { TOOL_ICON_PATHS } from '../lib/toolIconPaths'

const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'

export function buildSprite(): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
  const symbols = Object.entries(TOOL_ICON_PATHS)
    // 선 속성은 <symbol>마다 — 다른 문서에서 <use>로 가져가면 이 파일 루트 <svg>의 속성은 따라가지 않는다
    .map(([name, paths]) => `<symbol id="${name}" viewBox="0 0 24 24" ${STROKE}>${paths.map(d => `<path d="${esc(d)}"/>`).join('')}</symbol>`)
    .join('\n')
  return [
    '<svg xmlns="http://www.w3.org/2000/svg">',
    '<!-- youtil 도구 아이콘 — Tabler Icons v3.35.0 outline (https://tabler.io/icons), MIT License, Copyright (c) 2020-2025 Paweł Kuna. 전문은 lib/toolIconPaths.ts 머리 주석. -->',
    '<!-- 이 파일은 scripts/build-tool-icons.mts 가 만든다. 손으로 고치지 않는다. -->',
    symbols,
    '</svg>',
    '',
  ].join('\n')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = new URL('../public/icons/tools.svg', import.meta.url)
  writeFileSync(out, buildSprite())
  console.log('wrote', fileURLToPath(out), Object.keys(TOOL_ICON_PATHS).length, 'icons')
}
