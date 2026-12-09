/* lib/shareCard.ts — 결과 공유 이미지(영수증 카드) 그리기 (2026-12 리디자인 1단계: 결과를 '물건'으로)
   ─ 브라우저 전용(canvas). components/ShareResult.tsx가 결과가 바뀔 때 미리 그려 두고, 누르는 순간 공유 시트에 넘긴다.
   ─ 1080×1350(4:5) — 카카오톡 이미지·인스타그램 피드에서 잘리지 않는 비율.
   ─ 색은 사이트 토큰(app/globals.css)을 그 자리에서 읽는다 → 토큰을 바꾸면 공유 이미지도 함께 바뀐다(hex를 따로 두지 않음).
   ─ 글자는 페이지 글꼴(본문 IBM Plex Sans KR, 숫자 DM Mono) — document.fonts.ready 뒤에 그린다.
     큰 값이 상형문자면(이집트 상형문자 이름 변환기) 그 페이지가 받은 Noto Sans Egyptian Hieroglyphs를 불러 둔 뒤 그린다.
   ─ 공유 이미지에는 계산에 넣은 값 중 도구가 고른 것만 들어간다(자산 순위는 금액을 넣지 않는다 — 각 도구의 card 데이터가 결정). */

export interface ShareLine { label: string; value: string }

export interface ShareCardData {
  /** 도구 이름 — '키 백분위 계산기' */
  tool: string
  /** 입력 요약 한 줄 — '남성 · 25~29세 · 키 181cm' */
  context?: string
  /** 큰 숫자 위의 설명 — '같은 남성 25~29세 100명 중' */
  label: string
  /** 큰 숫자 — '상위 13.4%' */
  value: string
  /** 항목 줄(영수증 품목) — 최대 3줄 */
  lines?: ShareLine[]
  /** 기준 한 줄 — '사이즈코리아 8차 실측 통계 기준 추정' */
  basis?: string
  /** 바닥에 찍을 주소(프로토콜 없이) — 'youtil.kr/tools/life/height-rank' */
  url: string
}

const W = 1080
const H = 1350
/** 상형문자 큰 값(이집트 상형문자 이름 변환기) — 그 페이지가 받은 웹 글꼴(Google Fonts, OFL)로 그린다 */
const HIEROGLYPH = /[\u{13000}-\u{1345F}]/u
const HIERO_FAMILY = '"Noto Sans Egyptian Hieroglyphs"'

function token(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

/** 한국어는 어절(공백) 단위로 줄바꿈하고, 한 어절이 너무 길면 글자 단위로 자른다 */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let cur = ''
  const push = (s: string) => { if (lines.length < maxLines) lines.push(s) }
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (ctx.measureText(next).width <= maxW) { cur = next; continue }
    if (cur) push(cur)
    if (ctx.measureText(w).width <= maxW) { cur = w; continue }
    let piece = ''
    for (const ch of w) {
      if (ctx.measureText(piece + ch).width > maxW) { push(piece); piece = ch } else piece += ch
    }
    cur = piece
  }
  if (cur) push(cur)
  if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1]
    const all = words.join(' ')
    if (!all.endsWith(last)) {
      let t = last
      while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1)
      lines[maxLines - 1] = t + '…'
    }
  }
  return lines
}

/** 너비에 맞을 때까지 글자 크기를 줄인다(최소 min) */
function fitSize(ctx: CanvasRenderingContext2D, text: string, family: string, weight: number, start: number, min: number, maxW: number): number {
  let size = start
  for (; size > min; size -= 4) {
    ctx.font = `${weight} ${size}px ${family}`
    if (ctx.measureText(text).width <= maxW) break
  }
  return size
}

function dashed(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color: string) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 3
  ctx.setLineDash([14, 10])
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke()
  ctx.restore()
}

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

/** 영수증 카드 PNG. 그릴 수 없는 환경(canvas 미지원)이면 null */
export async function renderShareCard(d: ShareCardData): Promise<Blob | null> {
  if (typeof document === 'undefined') return null
  const hiero = HIEROGLYPH.test(d.value)
  try {
    await document.fonts?.ready
    await document.fonts?.load('500 64px "DM Mono"') // 숫자 글꼴을 아직 안 쓴 페이지에서도 캔버스에 쓸 수 있게
    if (hiero) await document.fonts?.load(`400 64px ${HIERO_FAMILY}`, d.value) // 그 기호를 담은 부분 글꼴이 내려올 때까지
  } catch { /* 글꼴 대기 실패는 시스템 글꼴로 그린다 */ }

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const family = getComputedStyle(document.body).fontFamily || 'sans-serif'
  const numFamily = token('--font-num', family) // 큰 숫자·항목 값 — DM Mono(한글은 다음 글꼴로 넘어간다)
  const C = {
    page: token('--bg', '#F5F1E9'),
    card: token('--bg2', '#FFFDF8'),
    ink: token('--text', '#19202E'),
    muted: token('--muted', '#5D5A54'),
    line: token('--border-hover', '#D5CDBF'),
    accent: token('--accent', '#2347C6'),
    soft: token('--accent-soft', '#E6EAF8'),
  }

  // 바탕
  ctx.fillStyle = C.page
  ctx.fillRect(0, 0, W, H)

  // 머리: 로고 + youtil
  const X = 88
  ctx.fillStyle = C.accent
  ctx.beginPath()
  ctx.roundRect?.(X, 84, 56, 56, 16)
  if (!ctx.roundRect) ctx.rect(X, 84, 56, 56)
  ctx.fill()
  ctx.fillStyle = C.card
  ctx.fillRect(X + 14, 102, 22, 7)
  ctx.fillRect(X + 14, 116, 28, 7)
  ctx.fillStyle = C.ink
  ctx.font = `800 44px ${family}`
  ctx.textBaseline = 'middle'
  ctx.fillText('Youtil', X + 76, 113)

  // 영수증 종이(아래쪽 톱니)
  const cx = 72, cy = 196, cw = W - 144, ch = 1010
  const tooth = 24
  ctx.save()
  ctx.shadowColor = 'rgba(25, 31, 40, 0.10)'
  ctx.shadowBlur = 36
  ctx.shadowOffsetY = 12
  ctx.fillStyle = C.card
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(cx + cw, cy)
  ctx.lineTo(cx + cw, cy + ch)
  for (let x = cx + cw; x > cx; x -= tooth) {
    ctx.lineTo(x - tooth / 2, cy + ch - tooth / 2)
    ctx.lineTo(x - tooth, cy + ch)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  const L = cx + 64, R = cx + cw - 64, innerW = R - L
  const STAMP_R = 74
  const textW = innerW - STAMP_R * 2 - 24 // 오른쪽 위 도장 자리를 비운 너비(입력 요약·설명)
  let y = cy + 84
  ctx.textBaseline = 'alphabetic'

  // 도구 이름 · 날짜
  ctx.fillStyle = C.muted
  ctx.font = `600 30px ${family}`
  ctx.textAlign = 'left'
  ctx.fillText(d.tool, L, y)
  ctx.textAlign = 'right'
  ctx.fillText(today(), R, y)
  ctx.textAlign = 'left'
  y += 36
  dashed(ctx, L, R, y, C.line)
  const topRule = y

  // ── 가운데 블록: 먼저 재고(줄 수·글자 크기), 위 점선과 바닥 점선 사이에 놓는다 ──
  ctx.font = `500 34px ${family}`
  const ctxLines = d.context ? wrap(ctx, d.context, textW, 2) : []
  ctx.font = `700 40px ${family}`
  const labelLines = wrap(ctx, d.label, textW, 2)
  // 큰 값 — 숫자는 기준선 위 0.72em·아래 0.1em, 상형문자는 위 1em·아래 0.3em까지 잉크가 있어 자리를 그만큼
  const valueFamily = hiero ? `${HIERO_FAMILY}, ${numFamily}` : numFamily
  const valueWeight = hiero ? 400 : 500
  const [valueAsc, valueDesc] = hiero ? [1, 0.3] : [0.72, 0.1]
  const valueSize = hiero ? fitSize(ctx, d.value, valueFamily, valueWeight, 120, 40, innerW) : fitSize(ctx, d.value, numFamily, 500, 150, 64, innerW)
  const items = (d.lines ?? []).slice(0, 3)
  const blockH = (ctxLines.length ? ctxLines.length * 48 + 8 : 0) + labelLines.length * 54 + 56 + valueSize * (valueAsc + valueDesc) + (items.length ? 60 + items.length * 64 : 0)
  const footTop = cy + ch - 236
  const free = footTop - 60 - (topRule + 60) - blockH
  y = topRule + 60 + Math.max(0, Math.round(free * 0.35)) + 34 // 남는 높이는 위 35% · 아래 65%로 나눠 가운데보다 조금 위에

  // 오른쪽 위 도장(계산 완료) — 입력 요약·설명 줄 오른쪽 빈자리
  ctx.save()
  ctx.translate(R - STAMP_R, topRule + 60 + STAMP_R)
  ctx.rotate(-0.16)
  ctx.strokeStyle = C.accent
  ctx.globalAlpha = 0.85
  ctx.lineWidth = 5
  ctx.beginPath(); ctx.arc(0, 0, STAMP_R, 0, Math.PI * 2); ctx.stroke()
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.arc(0, 0, STAMP_R - 11, 0, Math.PI * 2); ctx.stroke()
  ctx.fillStyle = C.accent
  ctx.textAlign = 'center'
  ctx.font = `800 30px ${family}`
  ctx.fillText('계산', 0, -4)
  ctx.fillText('완료', 0, 32)
  ctx.restore()
  ctx.textAlign = 'left'

  // 입력 요약
  if (ctxLines.length) {
    ctx.fillStyle = C.muted
    ctx.font = `500 34px ${family}`
    for (const ln of ctxLines) { ctx.fillText(ln, L, y); y += 48 }
    y += 8
  }

  // 큰 숫자 위 설명
  ctx.fillStyle = C.ink
  ctx.font = `700 40px ${family}`
  for (const ln of labelLines) { ctx.fillText(ln, L, y); y += 54 }
  y += 56 + valueSize * valueAsc

  // 큰 숫자
  ctx.font = `${valueWeight} ${valueSize}px ${valueFamily}`
  ctx.fillStyle = C.accent
  if (hiero) ctx.fillText(d.value, L, y, innerW) // 글꼴을 못 받아 다른 글꼴로 그려져도 종이 밖으로 넘지 않게
  else ctx.fillText(d.value, L, y)
  y += valueSize * valueDesc

  // 항목 줄(점선 리더)
  if (items.length) {
    y += 84
    for (const it of items) {
      ctx.font = `500 34px ${family}`
      ctx.fillStyle = C.muted
      const lw = Math.min(ctx.measureText(it.label).width, innerW * 0.55)
      ctx.fillText(wrap(ctx, it.label, innerW * 0.55, 1)[0] ?? '', L, y)
      ctx.font = `500 36px ${numFamily}`
      ctx.fillStyle = C.ink
      const vw = Math.min(ctx.measureText(it.value).width, innerW * 0.6)
      ctx.textAlign = 'right'
      ctx.fillText(wrap(ctx, it.value, innerW * 0.6, 1)[0] ?? '', R, y)
      ctx.textAlign = 'left'
      // 리더 점
      ctx.save()
      ctx.fillStyle = C.line
      for (let x = L + lw + 18; x < R - vw - 18; x += 16) ctx.fillRect(x, y - 8, 4, 4)
      ctx.restore()
      y += 64
    }
  }

  // 바닥: 기준 · 주소 · 바코드
  dashed(ctx, L, R, footTop, C.line)
  let fy = footTop + 58
  if (d.basis) {
    ctx.fillStyle = C.muted
    ctx.font = `500 28px ${family}`
    for (const ln of wrap(ctx, d.basis, innerW, 2)) { ctx.fillText(ln, L, fy); fy += 40 }
  }
  ctx.fillStyle = C.ink
  const urlSize = fitSize(ctx, d.url, family, 700, 30, 18, innerW - 280) // 바코드(오른쪽 250px)와 겹치지 않게
  ctx.font = `700 ${urlSize}px ${family}`
  ctx.fillText(d.url, L, cy + ch - 72)
  // 바코드(장식)
  ctx.fillStyle = C.ink
  const pattern = [2, 2, 1, 3, 3, 1, 1, 4, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 4, 1, 2, 1, 3, 1]
  let bx = R - 250
  for (let i = 0; i < pattern.length && bx < R; i++) {
    const w = pattern[i] * 3
    if (i % 2 === 0) ctx.fillRect(bx, cy + ch - 112, w, 52)
    bx += w + 4
  }

  // 페이지 바닥 안내
  ctx.fillStyle = C.muted
  ctx.font = `600 32px ${family}`
  ctx.textAlign = 'center'
  ctx.fillText('나도 계산해 보기 → youtil.kr', W / 2, H - 70)
  ctx.textAlign = 'left'

  return await new Promise<Blob | null>(resolve => canvas.toBlob(b => resolve(b), 'image/png'))
}
