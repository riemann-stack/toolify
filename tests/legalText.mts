/* 손 글자 검사 공용 — 페이지·계산기 문구에 lib의 법정·공식 수치를 손으로 다시 치지 않았는지 보는 도우미(2026-12-04)
   tests/*-legal-text.test.mts가 쓴다(이 파일은 테스트가 아니라 .test.mts로 끝나지 않는다).
   - 금지 문구는 lib 값으로 만든다 — 법이 바뀌어 lib 값을 고치면 바뀐 값이 금지된다(옛 값은 사실 확인 뒤 지운다).
   - 경로는 저장소 루트 기준('app/tools/finance/salary/page.tsx'). npm test는 루트에서 돈다. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

/** 주석을 뺀 소스 — 주석의 설명용 숫자는 검사하지 않는다(URL의 '//'는 앞이 공백이 아니라 남는다) */
export const code = (path: string) => readFileSync(path, 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|\s)\/\/.*$/gm, '$1')

/** 다른 숫자에 붙지 않은 그 글자 — '45%'가 '145%'·'4.45%'에, '20만'이 '120만'에 걸리지 않게 */
export const has = (src: string, bad: string) =>
  new RegExp(`(?<![0-9.,])${bad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![0-9])`).test(src)

/** 원 → '만' 단위 글자(콤마) */
export const man = (v: number) => (v / 10_000).toLocaleString('ko-KR')

/** 원 금액을 문구에 쓰는 흔한 꼴 — '20만원'·'20만 원'·'20만'·'200,000원', 1억 이상이면 '5억'·'5억원'·'1억 400만원'도 */
export function wonForms(v: number): string[] {
  const out = [`${man(v)}만원`, `${man(v)}만 원`, `${man(v)}만`, `${v.toLocaleString('ko-KR')}원`]
  if (v >= 1e8 && v % 10_000 === 0) {
    const eok = Math.floor(v / 1e8), rest = (v % 1e8) / 10_000
    if (rest === 0) out.push(`${eok}억원`, `${eok}억 원`, `${eok}억`)
    else out.push(`${eok}억 ${rest.toLocaleString('ko-KR')}만원`, `${eok}억 ${rest.toLocaleString('ko-KR')}만`, `${eok}억${rest.toLocaleString('ko-KR')}만`)
  }
  return out
}

/** 비율 → '4.5%'(소수 둘째 자리까지, 끝 0 없음) */
export const pctText = (r: number) => `${+(r * 100).toFixed(2)}%`
/** 비율 → '4.50%'가 아니라 '4.5%'·'9.0%'처럼 소수 한 자리 고정 */
export const rateText = (r: number) => `${(r * 100).toFixed(1)}%`
/** 비율을 문구에 쓰는 흔한 꼴 — '15%'·'15.0%' */
export const rateForms = (r: number) => [...new Set([pctText(r), rateText(r)])]

/** 파일마다 테스트 하나 — 금지 문구가 주석 밖에 있으면 실패 */
export function noHandTyped(files: string[], bad: string[]) {
  const list = [...new Set(bad)]
  assert.ok(list.length > 0, '금지 문구가 비었다')
  for (const f of files) {
    test(f.split('/').slice(-2).join('/'), () => {
      const src = code(f)
      for (const b of list) assert.ok(!has(src, b), `${f}에 '${b}' — lib 값을 보간하세요`)
    })
  }
}
