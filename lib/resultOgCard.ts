/* 결과 미리보기 그림(2026-12) — 카카오톡·페이스북·X에서 결과 공유 주소(/s/…)를 펼치면 보이는 og:image. 서버 전용.
   app/og/r/[cat]/[slug]/route.ts가 링크 쿼리로 결과(lib/shareRegistry → 도구의 <도구>Share)를 다시 계산해 그린다.
   도구별 그림(lib/toolOgCard.ts)과 같은 영수증 모양: 분야 옅은 색 바탕 위로 종이가 내려오고
     머리(도구 아이콘·도구 이름 | Youtil) / 입력 요약 / 큰 숫자 위 설명 / 큰 숫자(DM Mono) / 항목 두 줄 / 기준 · youtil.kr / 톱니.
   ─ 휴대폰 말풍선에서는 그림이 1/4쯤으로 줄어든다 — 읽혀야 하는 것은 큰 숫자와 그 위 설명뿐이라 그 둘을 크게,
     나머지는 넓은 화면(페이스북·X·데스크톱 카카오톡)용으로 작게 둔다.
   ─ 줄은 글꼴의 글자 폭으로 직접 재어 한 줄에 맞춘다(넘치면 '…', 큰 숫자는 글자 크기를 줄인다).
   ─ 배치·글자 크기·고정 문구를 바꾸면 lib/shareRegistry.ts RESULT_OG_REV를 올린다(그림 주소가 바뀜).
   ─ 글꼴은 도구별 그림과 같은 assets/og-fonts(빌드·실행에 네트워크 불필요, next.config.ts outputFileTracingIncludes로 함수에 싣는다). */
import { createElement as h, type ReactElement } from 'react'
import { ImageResponse } from 'next/og'
import type { ShareSpec } from './shareSpec'
import { TOOL_OG_FIXED, TOOL_OG_SIZE, type ToolOgSpec } from './toolOgImage'
import { CARD_W, breakLines, measurer, ogFonts, ogIcon, ogLogo } from './toolOgCard'

const PAD_X = 56
/** 영수증 안쪽 폭 — 재는 값과 실제 그림의 차이·커닝을 2.5% 여유로 흡수(도구별 그림과 같은 여유) */
const INNER = (CARD_W - PAD_X * 2) * 0.975
/** 큰 숫자 글자 크기 — 한 줄에 들어가는 가장 큰 크기(최대·최소) */
export const RESULT_VALUE_SIZE = { max: 112, min: 52 } as const
const HEAD_ICON = 56
/** 종이(톱니 위) 높이 — 위 여백 36 + 이 높이 + 톱니 18이 그림 아래 끝에서 20px 위 */
const RECEIPT_H = 556
const LOGO_W = 32 + 10 + 92

/** 숫자가 든 값만 숫자 글꼴(DM Mono — 사이트 영수증 숫자와 같다). '좋음'·'콘트랄토'처럼 글만 있는 값은 Plex(고정폭 빈칸이 벌어 보여서) */
export const usesMono = (text: string) => /\d/.test(text)
/** 상형문자 값(이집트 상형문자 이름 변환기 — 큰 값이 상형문자 글자)은 상형문자 글꼴로, 기호가 위아래로 길어 줄 높이를 넉넉히.
 *  폭은 measurer가 그 글꼴의 글자 폭으로 잰다(Plex·보충 글꼴에 없는 글자) */
export const usesHieroglyphs = (text: string) => /[\u{13000}-\u{1345F}]/u.test(text)

/** 한 줄로 줄이기(넘치면 '…') */
function oneLine(text: string, weight: 500 | 700, size: number, maxWidth: number, mono = false): string {
  return breakLines(text, measurer(weight, size, 0, mono), maxWidth, 1).lines[0] ?? ''
}

/** 큰 숫자 — 한 줄에 들어가는 가장 큰 글자 크기. 최소 크기에서도 넘치면 그 크기로 줄인다('…') */
export function resultValueLayout(value: string, max: number = RESULT_VALUE_SIZE.max): { size: number; text: string; mono: boolean } {
  const mono = usesMono(value)
  const at1 = measurer(500, 1, 0, mono)(value)
  // 상형문자는 잉크가 글자 크기의 1.3배쯤(기준선 위 1em·아래 0.3em) — 96px까지만 키워 줄 높이 1.4로 종이 높이 안에 둔다
  const top = usesHieroglyphs(value) ? Math.min(max, 96) : max
  const size = Math.max(RESULT_VALUE_SIZE.min, Math.min(top, Math.floor(INNER / Math.max(at1, 0.01))))
  return { size, text: oneLine(value, 500, size, INNER, mono), mono }
}

/** 큰 숫자 위 설명 — 38px 한 줄, 넘치면 32px 두 줄(그때는 큰 숫자를 96px까지로 줄여 종이 높이 안에 둔다) */
export function resultLabelLayout(label: string): { size: number; lines: string[]; clamped: boolean } {
  const one = breakLines(label, measurer(700, 38, 0), INNER, 1)
  if (!one.clamped) return { size: 38, ...one }
  return { size: 32, ...breakLines(label, measurer(700, 32, 0), INNER, 2) }
}

export interface ResultOgLayout {
  tool: string
  context: string
  label: { size: number; lines: string[]; clamped: boolean }
  value: { size: number; text: string; mono: boolean }
  lines: { label: string; value: string; mono: boolean }[]
  basis: string
}

/** 그릴 글 — 줄마다 폭을 재어 줄인 값(테스트가 넘침 없음을 확인한다) */
export function resultOgLayout(spec: ShareSpec): ResultOgLayout {
  const c = spec.card
  const lineW = INNER
  const label = resultLabelLayout(c.label)
  return {
    tool: oneLine(c.tool, 700, 30, INNER - HEAD_ICON - 16 - LOGO_W - 24),
    context: c.context ? oneLine(c.context, 500, 26, INNER) : '',
    label,
    value: resultValueLayout(c.value, label.lines.length > 1 ? 96 : RESULT_VALUE_SIZE.max),
    // 항목은 두 줄까지 — 이름 왼쪽(폭의 절반까지), 값 오른쪽(남은 폭)
    lines: (c.lines ?? []).slice(0, 2).map((l) => {
      const label = oneLine(l.label, 500, 26, lineW * 0.5)
      const used = measurer(500, 26, 0)(label) + 24
      const mono = usesMono(l.value)
      return { label, value: oneLine(l.value, 500, 26, lineW - used, mono), mono }
    }),
    basis: c.basis ? oneLine(c.basis, 500, 21, INNER - 170) : '',
  }
}

export function resultOgElement(spec: ShareSpec, tool: ToolOgSpec): ReactElement {
  const c = tool.colors
  const L = resultOgLayout(spec)
  const teeth = 30
  const tw = CARD_W / teeth
  let zig = `M0 0 H${CARD_W} V8`
  for (let i = 0; i < teeth; i++) zig += ` L${(CARD_W - i * tw - tw / 2).toFixed(1)} 26 L${(CARD_W - (i + 1) * tw).toFixed(1)} 8`
  zig += ' Z'
  const dashed = `3px dashed ${c.border}`
  const row = { display: 'flex', whiteSpace: 'nowrap' } as const

  return h('div', { style: { width: TOOL_OG_SIZE.width, height: TOOL_OG_SIZE.height, display: 'flex', justifyContent: 'center', paddingTop: 36, background: c.soft, fontFamily: 'Plex', color: c.text } },
    h('div', { style: { display: 'flex', flexDirection: 'column', width: CARD_W } },
      // 종이 높이는 늘 같게(톱니가 같은 자리) — 항목이 없거나 짧으면 남는 자리는 큰 숫자 둘레로
      h('div', { style: { display: 'flex', flexDirection: 'column', height: RECEIPT_H, background: c.bg2, borderRadius: '20px 20px 0 0', padding: `32px ${PAD_X}px 28px`, boxShadow: `0 24px 40px ${c.shadow}` } },
        // 머리 — 도구 아이콘 · 도구 이름 | 로고 · Youtil
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 16, paddingBottom: 20, borderBottom: dashed } },
          h('div', { style: { display: 'flex', width: HEAD_ICON, height: HEAD_ICON, borderRadius: 16, background: c.soft, alignItems: 'center', justifyContent: 'center' } }, ogIcon(tool.icon, 34, c.ink)),
          h('span', { style: { ...row, fontSize: 30, fontWeight: 700 } }, L.tool),
          h('div', { style: { display: 'flex', marginLeft: 'auto', alignItems: 'center', gap: 10 } },
            ogLogo(32, c),
            h('span', { style: { fontSize: 26, fontWeight: 700 } }, TOOL_OG_FIXED.brand))),
        // 입력 요약 · 큰 숫자 위 설명 · 큰 숫자
        h('div', { style: { display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center', paddingTop: 8 } },
          L.context ? h('div', { style: { ...row, fontSize: 26, fontWeight: 500, color: c.mutedStrong } }, L.context) : null,
          h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: L.context ? 4 : 0, fontSize: L.label.size, fontWeight: 700, lineHeight: 1.3 } },
            ...L.label.lines.map((t, i) => h('div', { key: i, style: row }, t))),
          h('div', { style: { ...row, marginTop: 2, fontFamily: L.value.mono ? 'Mono' : usesHieroglyphs(L.value.text) ? 'Egyptian' : 'Plex', fontSize: L.value.size, fontWeight: 500, lineHeight: usesHieroglyphs(L.value.text) ? 1.4 : 1.12, letterSpacing: -1, color: c.accentInk } }, L.value.text)),
        // 항목(영수증 품목) — 두 줄까지
        L.lines.length
          ? h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: 14, paddingTop: 12, borderTop: dashed } },
            ...L.lines.map((l, i) => h('div', { key: i, style: { display: 'flex', alignItems: 'baseline', height: 40, fontSize: 26, fontWeight: 500 } },
              h('span', { style: { ...row, color: c.mutedStrong } }, l.label),
              h('span', { style: { ...row, marginLeft: 'auto', fontFamily: l.mono ? 'Mono' : 'Plex', color: c.text } }, l.value))))
          : null,
        // 기준 · 주소
        h('div', { style: { display: 'flex', alignItems: 'center', marginTop: 16, paddingTop: 16, borderTop: dashed } },
          h('span', { style: { ...row, fontSize: 21, fontWeight: 500, color: c.mutedStrong } }, L.basis),
          h('span', { style: { marginLeft: 'auto', fontFamily: 'Mono', fontSize: 24, color: c.accentInk } }, TOOL_OG_FIXED.domain))),
      h('svg', { width: CARD_W, height: 26, viewBox: `0 0 ${CARD_W} 26`, style: { marginTop: -8 } }, h('path', { d: zig, fill: c.bg2 }))))
}

/** 결과 그림(PNG) — 다 그린 뒤 돌려준다(그리다 실패하면 던진다 → 부르는 쪽이 도구별 그림으로 보낸다) */
export async function renderResultOg(spec: ShareSpec, tool: ToolOgSpec): Promise<ArrayBuffer> {
  const res = new ImageResponse(resultOgElement(spec, tool), { ...TOOL_OG_SIZE, fonts: ogFonts() })
  return res.arrayBuffer()
}
