/* lib/numInput.ts — 금액 입력칸의 실시간 콤마(2026-12-03).
   type="number" 금액 칸은 '12900000'처럼 자릿수를 세기 어렵고, 아이폰에서 콤마를 넣을 수도 없다 → type="text" + 숫자 자판으로 바꾸고
   화면에만 콤마를 찍는다. 상태(state)에는 지금처럼 콤마 없는 숫자 글자를 그대로 둔다 — 계산·기본값·저장 키·링크 값이 바뀌지 않는다.
     <input type="text" inputMode="numeric" value={commaDisplay(amount)} onChange={e => setAmount(stripComma(e.target.value))} />
   소수를 받는 칸(inputMode="decimal")은 stripComma(v, true) — 소수점 하나와 그 아래 자리는 그대로 둔다(입력 중 '1650.'도 유지). */

/** 입력 글자 → 콤마 없는 숫자 글자. decimal이면 첫 소수점 하나만 남긴다 */
export function stripComma(v: string, decimal = false): string {
  let s = v.replace(decimal ? /[^\d.]/g : /\D/g, '')
  if (decimal) {
    const i = s.indexOf('.')
    if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '')
  }
  return s
}

/** 상태 값(콤마 없는 숫자 글자 또는 숫자) → 화면 글자(세 자리 콤마). 빈 값은 빈 글자, 숫자로 못 읽는 글자는 그대로 */
export function commaDisplay(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return ''
  const s = String(raw)
  if (s === '') return ''
  const neg = s.startsWith('-')
  const body = neg ? s.slice(1) : s
  const dot = body.indexOf('.')
  const intRaw = dot >= 0 ? body.slice(0, dot) : body
  const frac = dot >= 0 ? body.slice(dot) : ''
  if (!/^\d*$/.test(intRaw) || !/^(\.\d*)?$/.test(frac)) return s
  const int = intRaw.replace(/^0+(?=\d)/, '')
  return (neg ? '-' : '') + int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + frac
}
