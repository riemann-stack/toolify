/* 글꼴 파일(TTF·OTF·WOFF)의 문자 표(cmap)·글자 폭(hmtx)을 읽는다 — 서버·스크립트·테스트 전용.
   도구별 공유 이미지(lib/toolOgCard.ts)가 줄을 직접 나누는 데(이미지 생성기의 keep-all은 문장 끝 마침표를 다음 줄로 혼자 보낸다)와
   글꼴이 도구 이름·설명의 모든 글자를 갖고 있는지 확인하는 데 쓴다(scripts/build-og-fonts.mts, tests/og-tool-images.test.mts).
   cmap 형식 4(BMP)·12(전체)만 읽는다 — 이미지 생성기(Satori)가 쓰는 글꼴은 이 둘이면 충분하다. 글자 사이 커닝은 보지 않는다. */
import { inflateSync } from 'node:zlib'

function sfntTables(buf: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>()
  const sig = buf.toString('latin1', 0, 4)
  if (sig === 'wOF2') throw new Error('WOFF2는 읽지 않는다 — 이미지 생성기(Satori)도 TTF·OTF·WOFF만 쓴다')
  if (sig === 'wOFF') {
    const n = buf.readUInt16BE(12)
    for (let i = 0; i < n; i++) {
      const o = 44 + i * 20
      const off = buf.readUInt32BE(o + 4)
      const comp = buf.readUInt32BE(o + 8)
      const orig = buf.readUInt32BE(o + 12)
      const raw = buf.subarray(off, off + comp)
      out.set(buf.toString('latin1', o, o + 4), comp < orig ? inflateSync(raw) : raw)
    }
    return out
  }
  const n = buf.readUInt16BE(4)
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16
    const off = buf.readUInt32BE(o + 8)
    out.set(buf.toString('latin1', o, o + 4), buf.subarray(off, off + buf.readUInt32BE(o + 12)))
  }
  return out
}

/** 코드 포인트 → 글리프 번호(0이 아닌 것만) */
function glyphMap(cm: Buffer): Map<number, number> {
  const map = new Map<number, number>()
  const count = cm.readUInt16BE(2)
  for (let i = 0; i < count; i++) {
    const off = cm.readUInt32BE(4 + i * 8 + 4)
    const fmt = cm.readUInt16BE(off)
    if (fmt === 4) {
      const segX2 = cm.readUInt16BE(off + 6)
      const ends = off + 14
      const starts = ends + segX2 + 2
      const deltas = starts + segX2
      const ranges = deltas + segX2
      for (let s = 0; s < segX2 / 2; s++) {
        const end = cm.readUInt16BE(ends + s * 2)
        const start = cm.readUInt16BE(starts + s * 2)
        const delta = cm.readInt16BE(deltas + s * 2)
        const ro = cm.readUInt16BE(ranges + s * 2)
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g: number
          if (ro === 0) g = (c + delta) & 0xffff
          else {
            g = cm.readUInt16BE(ranges + s * 2 + ro + (c - start) * 2)
            if (g) g = (g + delta) & 0xffff
          }
          if (g && !map.has(c)) map.set(c, g)
        }
      }
    } else if (fmt === 12) {
      const groups = cm.readUInt32BE(off + 12)
      for (let gi = 0; gi < groups; gi++) {
        const b = off + 16 + gi * 12
        const s = cm.readUInt32BE(b)
        const e = cm.readUInt32BE(b + 4)
        const sg = cm.readUInt32BE(b + 8)
        for (let c = s; c <= e; c++) if (sg + (c - s) && !map.has(c)) map.set(c, sg + (c - s))
      }
    }
  }
  return map
}

export interface FontInfo {
  /** 그릴 수 있는 코드 포인트 */
  codePoints: Set<number>
  /** 글자 하나의 기본 폭(em 비율, 1 = 글자 크기) — 없는 글자면 undefined */
  advance(cp: number): number | undefined
}

/** 글꼴 하나의 문자 표·글자 폭 */
export function readFont(buf: Buffer): FontInfo {
  const t = sfntTables(buf)
  const cm = t.get('cmap')
  const head = t.get('head')
  const hhea = t.get('hhea')
  const hmtx = t.get('hmtx')
  if (!cm || !head || !hhea || !hmtx) throw new Error('cmap·head·hhea·hmtx 표가 없는 글꼴')
  const map = glyphMap(cm)
  const upm = head.readUInt16BE(18)
  const nMetrics = hhea.readUInt16BE(34)
  const lastAdvance = hmtx.readUInt16BE((nMetrics - 1) * 4)
  return {
    codePoints: new Set(map.keys()),
    advance(cp) {
      const g = map.get(cp)
      if (g === undefined) return undefined
      return (g < nMetrics ? hmtx.readUInt16BE(g * 4) : lastAdvance) / upm
    },
  }
}

/** 글꼴이 그릴 수 있는(글리프 0이 아닌) 코드 포인트 집합 */
export function fontCodePoints(buf: Buffer): Set<number> {
  const cm = sfntTables(buf).get('cmap')
  if (!cm) throw new Error('cmap 표가 없는 글꼴')
  return new Set(glyphMap(cm).keys())
}
