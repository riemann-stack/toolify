/* 우리 집 가계도 — 이미지(PNG) 그리기. 브라우저 전용(canvas)
   ─ 화면과 같은 배치(layoutView)를 그대로 그린다 — 칸·선 크기는 familyTreeData의 값.
   ─ 색은 사이트 토큰을 그 자리에서 읽는다(lib/shareCard와 같은 방식), 글꼴은 페이지 글꼴(document.fonts.ready 뒤).
   ─ 아이폰 사파리 canvas는 1,670만 화소를 넘으면 그리지 못하므로 큰 가계도는 배율을 낮춘다(최대 2배). */
import {
  BOX_W, BOX_H, LABEL_W, COUPLE_LINE, genLabel, displayName, yearsText,
  type ChartLayout, type FamilyTree, type KinInfo,
} from './familyTreeData'

export interface TreeImageInput {
  tree: FamilyTree
  layout: ChartLayout
  kin: Map<string, KinInfo>
  title: string
  /** '친가·외가 · 18명 · 2026. 12. 9.' */
  subtitle: string
  hideLivingBirth: boolean
}

const MAX_PIXELS = 16_000_000
/** 고인 칸의 검은 띠 — 모서리에서 띠 가운데까지, 띠 두께 */
const RIBBON_IN = 10
const RIBBON_W = 5
/** 글자를 가로로 좁히는 하한 — 화면 칸(FamilyTreeClient squeeze)과 같은 값 */
const SQUEEZE_MIN = 0.66

function token(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** 칸 폭에 맞춰 글자 크기를 줄이고(최소 min), 그래도 넘치면 가로로 좁히고(화면의 squeeze와 같은 0.66까지), 그래도 넘치면 말줄임 */
function fitText(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, min: number, maxW: number): { text: string; px: number; sx: number } {
  for (let px = start; px >= min; px--) {
    ctx.font = font(px)
    if (ctx.measureText(text).width <= maxW) return { text, px, sx: 1 }
  }
  ctx.font = font(min)
  const w = ctx.measureText(text).width
  if (w * SQUEEZE_MIN <= maxW) return { text, px: min, sx: maxW / w }
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width * SQUEEZE_MIN > maxW) t = t.slice(0, -1)
  return { text: t + '…', px: min, sx: SQUEEZE_MIN }
}

/** fitText 결과를 x(가운데 정렬)에 그린다 — 좁힌 글자는 그 자리에서 가로로만 줄인다 */
function drawFit(ctx: CanvasRenderingContext2D, f: { text: string; sx: number }, x: number, y: number) {
  if (f.sx >= 1) { ctx.fillText(f.text, x, y); return }
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(f.sx, 1)
  ctx.fillText(f.text, 0, 0)
  ctx.restore()
}

export async function renderTreeImage(d: TreeImageInput): Promise<Blob | null> {
  if (typeof document === 'undefined') return null
  try { await document.fonts.ready } catch { /* 글꼴을 못 기다려도 기본 글꼴로 그린다 */ }
  const family = getComputedStyle(document.body).fontFamily || 'sans-serif'
  const numFamily = token('--font-num', family)
  const C = {
    page: token('--bg', '#F5F1E9'),
    card: token('--bg2', '#FFFDF8'),
    dim: token('--bg3', '#F1ECE3'),
    ink: token('--text', '#19202E'),
    body: token('--text-body', '#343A45'),
    muted: token('--muted', '#5D5A54'),
    strong: token('--muted-strong', '#48453F'),
    border: token('--border', '#E5DED2'),
    accent: token('--accent', '#2347C6'),
    accentInk: token('--accent-ink', '#1E3DAE'),
    soft: token('--accent-soft', '#E6EAF8'),
    white: token('--gray-0', '#FFFFFF'),
  }

  const M = 36
  const HEAD = 104
  const FOOT = 60
  const L = d.layout
  const W = Math.max(L.width + M * 2, 600)
  const H = HEAD + L.height + FOOT
  const scale = Math.min(2, Math.sqrt(MAX_PIXELS / (W * H)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(W * scale)
  canvas.height = Math.round(H * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.scale(scale, scale)

  // 종이 바탕 + 얇은 테두리
  ctx.fillStyle = C.page
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = C.border
  ctx.lineWidth = 2
  ctx.strokeRect(12, 12, W - 24, H - 24)

  // 제목
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  const t = fitText(ctx, d.title, (px) => `700 ${px}px ${family}`, 30, 20, W - M * 2)
  ctx.fillStyle = C.ink
  ctx.font = `700 ${t.px}px ${family}`
  drawFit(ctx, t, M, 60)
  ctx.fillStyle = C.muted
  ctx.font = `500 15px ${family}`
  ctx.fillText(d.subtitle, M, 86)

  const ox = (W - L.width) / 2
  const oy = HEAD
  ctx.save()
  ctx.translate(ox, oy)

  // 세대 이름(세로쓰기) + 옅은 줄 띠
  L.rows.forEach((r, i) => {
    if (i % 2 === 1) {
      ctx.fillStyle = C.dim
      ctx.fillRect(0, r.y - 10, L.width, BOX_H + 20)
    }
    const label = genLabel(r.gen)
    ctx.fillStyle = C.muted
    ctx.font = `600 13px ${family}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const chars = [...label]
    const step = 16
    const y0 = r.y + BOX_H / 2 - ((chars.length - 1) * step) / 2
    chars.forEach((ch, k) => ctx.fillText(ch, LABEL_W / 2, y0 + k * step))
  })

  // 선 — 부부 이중선, 부모에서 내려오는 선, 자녀 가로선
  ctx.strokeStyle = C.strong
  ctx.lineWidth = 1.5
  ctx.lineCap = 'square'
  for (const c of L.couples) {
    ctx.beginPath()
    ctx.moveTo(c.x1, c.y - COUPLE_LINE / 2); ctx.lineTo(c.x2, c.y - COUPLE_LINE / 2)
    ctx.moveTo(c.x1, c.y + COUPLE_LINE / 2); ctx.lineTo(c.x2, c.y + COUPLE_LINE / 2)
    ctx.stroke()
  }
  for (const f of L.families) {
    ctx.beginPath()
    if (f.drop) { ctx.moveTo(f.drop.x, f.drop.y); ctx.lineTo(f.drop.x, f.busY) }
    ctx.moveTo(f.x1, f.busY); ctx.lineTo(f.x2, f.busY)
    for (const k of f.kids) { ctx.moveTo(k.x, f.busY); ctx.lineTo(k.x, k.y) }
    ctx.stroke()
  }

  // 칸
  for (const b of L.boxes) {
    const p = d.tree.people[b.pid]
    const me = b.pid === d.tree.me
    const r = p.sex === 'f' ? 16 : 6
    roundRect(ctx, b.x, b.y, BOX_W, BOX_H, r)
    ctx.fillStyle = me ? C.soft : p.deceased ? C.dim : C.card
    ctx.fill()
    ctx.lineWidth = me ? 2.5 : 1.5
    ctx.strokeStyle = me ? C.accent : C.muted
    ctx.stroke()
    if (p.deceased) {
      // 검은 띠(근조 리본) — 오른쪽 위 모서리를 비스듬히 지나는 띠(화면 .boxDead::after와 같은 자리)
      ctx.save()
      roundRect(ctx, b.x, b.y, BOX_W, BOX_H, r)
      ctx.clip()
      ctx.translate(b.x + BOX_W - RIBBON_IN, b.y + RIBBON_IN)
      ctx.rotate(Math.PI / 4)
      ctx.fillStyle = C.ink
      ctx.fillRect(-40, -RIBBON_W / 2, 80, RIBBON_W)
      ctx.restore()
    }
    const cx = b.x + BOX_W / 2
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const label = d.kin.get(b.pid)?.label ?? ''
    // 고인 칸은 띠를 비켜 조금 왼쪽에
    const labW = p.deceased ? BOX_W - 28 : BOX_W - 10
    const labX = p.deceased ? cx - 5 : cx
    const lab = fitText(ctx, label, (px) => `${me ? 700 : 500} ${px}px ${family}`, 13, 13, labW)
    ctx.fillStyle = me ? C.accentInk : C.muted
    ctx.font = `${me ? 700 : 500} ${lab.px}px ${family}`
    drawFit(ctx, lab, labX, b.y + 17)
    const name = displayName(p)
    // 고인은 이름 앞에 故(고) — '故 김영수'
    const shown = p.deceased ? (name ? `故 ${name}` : '故') : name
    if (shown) {
      const nm = fitText(ctx, shown, (px) => `600 ${px}px ${family}`, 17, 13, BOX_W - 10)
      ctx.fillStyle = p.deceased ? C.strong : C.ink
      ctx.font = `600 ${nm.px}px ${family}`
      drawFit(ctx, nm, cx, b.y + 39)
    }
    const yrs = yearsText(p, d.hideLivingBirth)
    if (yrs) {
      const y = fitText(ctx, yrs, (px) => `500 ${px}px ${numFamily}`, 13, 13, BOX_W - 8)
      ctx.fillStyle = C.strong
      ctx.font = `500 ${y.px}px ${numFamily}`
      drawFit(ctx, y, cx, b.y + (shown ? 59 : 45))
    }
  }
  ctx.restore()

  // 바닥 — 만든 곳
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = C.muted
  ctx.font = `600 14px ${family}`
  ctx.fillText('youtil.kr · 우리 집 가계도 만들기', W - M, H - 26)
  ctx.textAlign = 'left'
  ctx.font = `500 13px ${family}`
  ctx.fillText('═ 부부   ┴ 자녀   故·검은 띠 돌아가신 분   호칭은 나 기준', M, H - 26)

  return await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'))
}
