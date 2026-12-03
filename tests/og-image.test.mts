/* 공유 미리보기 이미지(app/opengraph-image.png) — scripts/build-og-image.mts가 만든 그대로인지.
   그림만 손으로 바꾸고 lib/ogImage의 ?v= 해시를 그대로 두면 카카오톡 등이 예전 이미지를 계속 보여 준다 → 해시를 맞춰 본다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { OG_IMAGE } from '../lib/ogImage'

const root = new URL('../', import.meta.url)
const png = readFileSync(new URL('app/opengraph-image.png', root))

test('1200×630 PNG이고 lib/ogImage 크기와 같다', () => {
  assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG')
  assert.equal(png.readUInt32BE(16), OG_IMAGE.width)
  assert.equal(png.readUInt32BE(20), OG_IMAGE.height)
  assert.deepEqual([OG_IMAGE.width, OG_IMAGE.height], [1200, 630])
  assert.ok(png.length < 1_000_000, `너무 큼: ${png.length} bytes (카카오톡·X는 작은 이미지를 빨리 받는다)`)
})

test('주소의 ?v= 가 이미지 내용 해시와 같다(그림을 바꾸면 npx tsx scripts/build-og-image.mts)', () => {
  const v = createHash('sha256').update(png).digest('hex').slice(0, 10)
  assert.equal(OG_IMAGE.url, `/opengraph-image.png?v=${v}`)
})

test('대체 텍스트 파일(루트 파일 규약)과 lib/ogImage 설명이 같다', () => {
  assert.equal(readFileSync(new URL('app/opengraph-image.alt.txt', root), 'utf8').trim(), OG_IMAGE.alt)
})

test('og 이미지 주소를 손으로 쓰지 않는다 — lib/ogImage(OG_IMAGE.url)를 쓴다', () => {
  const hits: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(ts|tsx)$/.test(name) && !p.endsWith(join('lib', 'ogImage.ts'))) {
        if (/['"`]\/opengraph-image\.png|\}\/opengraph-image\.png/.test(readFileSync(p, 'utf8'))) hits.push(p)
      }
    }
  }
  for (const d of ['app', 'lib', 'components']) walk(new URL(d, root).pathname)
  assert.deepEqual(hits, [])
})
