/* 홈 화면·설치 아이콘과 탭 아이콘 — 파일이 선언한 크기와 맞는지, 아이폰 아이콘이 불투명한지
   (아이콘은 scripts/build-app-icons.mts 가 사이트 토큰으로 그린다. 손으로 바꾼 파일이 어긋나면 여기서 걸린다) */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import manifestModule from '../app/manifest'

// tsx가 app/manifest.ts를 CommonJS로 읽으면 기본 내보내기가 { default } 안에 한 번 더 싸여 온다
const manifest: typeof manifestModule = typeof manifestModule === 'function'
  ? manifestModule
  : (manifestModule as unknown as { default: typeof manifestModule }).default
const file = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url))

/** PNG 머리(IHDR)의 가로·세로·색 형식(2 = RGB, 6 = RGBA) */
function pngInfo(buf: Buffer) {
  assert.equal(buf.subarray(1, 4).toString('latin1'), 'PNG', 'PNG 파일이 아니에요')
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), colorType: buf[25] }
}

test('매니페스트 아이콘 파일이 선언한 크기와 같다', () => {
  const icons = manifest().icons ?? []
  assert.ok(icons.some(i => i.purpose === 'maskable'), 'maskable 아이콘이 있어야 해요(안드로이드 적응형)')
  for (const icon of icons) {
    const [w, h] = String(icon.sizes).split('x').map(Number)
    const info = pngInfo(file(`public${icon.src}`))
    assert.deepEqual([info.w, info.h], [w, h], icon.src)
  }
})

test('아이폰 홈 화면 아이콘은 180×180 불투명(투명한 곳은 검게 칠해진다)', () => {
  const info = pngInfo(file('app/apple-icon.png'))
  assert.deepEqual([info.w, info.h], [180, 180])
  assert.equal(info.colorType, 2, '알파 채널 없는 RGB여야 해요')
})

test('favicon.ico 에 16·32·48 크기가 모두 있다', () => {
  const ico = file('app/favicon.ico')
  const n = ico.readUInt16LE(4)
  const sizes: number[] = []
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 16
    const px = ico[o] || 256
    const data = ico.subarray(ico.readUInt32LE(o + 12), ico.readUInt32LE(o + 12) + ico.readUInt32LE(o + 8))
    const info = pngInfo(data)
    assert.deepEqual([info.w, info.h], [px, px])
    sizes.push(px)
  }
  assert.deepEqual(sizes, [16, 32, 48])
})
