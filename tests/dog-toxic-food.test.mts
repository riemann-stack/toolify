/* 강아지 위험 음식 계산기(2026-12-09) — Merck Veterinary Manual 기준값·섭취량·위험 단계 검산
   ─ 기준값이 원문과 같은지(초콜릿 메틸잔틴 mg/g·20/40~50/60/100~200 mg/kg, 자일리톨 100/500 mg/kg, 포도 4.5 kg당 1알,
     생양파 15~30 g/kg·마늘 3~5배, 마카다미아 1~2/2.4 g/kg) — 출처 주소는 dogToxicFoodData.ts 머리 주석
   ─ 손계산 예시(몸무게·양 → mg/kg·g/kg → 단계·할 일), 경계값(보이는 소수와 단계가 어긋나지 않게)
   ─ 포도는 양과 상관없이 늘 '바로 동물병원', 가루·말린 양파와 파·부추는 계산하지 않고 '바로 동물병원'
   ─ 어떤 결과 글자에도 '안전'이 없다 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  calcToxic, stepFor, chocolateTable, weightTable, fmtAmount, fmtFixed, chocoOf,
  CHOCOLATE, METHYL, CACAO_BASE, XYLITOL, GRAPE_KG_PER_FRUIT, ONION, GARLIC_FACTOR, MACADAMIA, MILK_LETHAL_G_PER_KG, HALF_LIFE_H,
  STEPS, FOOD_INFO, FOODS, ACTION_TEXT, EMERGENCY_TEXT, ERROR_TEXT,
  type ToxInput, type ToxOk, type FoodId, type ChocoId, type AlliumId,
} from '../app/tools/health/dog-toxic-food/dogToxicFoodData'

const base: ToxInput = { food: 'chocolate', kg: 5, amount: null, choco: 'milk', cacaoPct: null, xyli: 'g', xyliPct: null, grape: 'grape', allium: 'onion' }
const run = (o: Partial<ToxInput>) => calcToxic({ ...base, ...o })
const ok = (o: Partial<ToxInput>): ToxOk => {
  const r = run(o)
  assert.ok(r.ok, `계산 실패 ${JSON.stringify(o)} → ${JSON.stringify(r)}`)
  return r as ToxOk
}

test('Merck 기준값 — 원문 숫자 그대로', () => {
  const mg = Object.fromEntries(CHOCOLATE.map(c => [c.id, [c.mgPerGLow ?? c.mgPerG, c.mgPerG]]))
  assert.deepEqual(mg, { milk: [2.3, 2.3], dark: [5.3, 5.6], baking: [15.5, 15.5], cocoa: [28.5, 28.5], white: [0.04, 0.04], hulls: [9, 9] })
  assert.deepEqual({ ...METHYL }, { mild: 20, cardio: 40, cardioHigh: 50, seizure: 60, ld50Low: 100, ld50High: 200 })
  assert.equal(CACAO_BASE, 15.5)
  assert.equal(fmtFixed(CACAO_BASE * 0.65, 1), '10.1') // Merck: 65% 바 ≈ 10.1 mg/g
  assert.equal(MILK_LETHAL_G_PER_KG, 62)
  assert.deepEqual({ ...HALF_LIFE_H }, { theobromine: 17.5, caffeine: 4.5 })
  assert.deepEqual({ ...XYLITOL }, { hypo: 100, liver: 500 })
  assert.equal(GRAPE_KG_PER_FRUIT, 4.5)
  assert.deepEqual({ ...ONION }, { signs: 15, signsHigh: 30 })
  assert.deepEqual({ ...GARLIC_FACTOR }, { low: 3, high: 5 })
  assert.deepEqual({ ...MACADAMIA }, { emesis: 1, emesisHigh: 2, signs: 2.4, experimental: 20 })
})

test('초콜릿 — 손계산', () => {
  // 5 kg, 밀크 50 g: 50 × 2.3 = 115 mg ÷ 5 = 23.0 mg/kg → 가벼운 증상(20 이상) → 바로 병원
  const a = ok({ amount: 50 })
  assert.equal(a.doseText, '23.0')
  assert.equal(a.intakeText, '메틸잔틴 115 mg')
  assert.equal(a.step?.key, 'mild')
  assert.equal(a.action, 'er')
  assert.deepEqual(a.thresholds.map(t => [t.key, t.amountText, t.reached]), [
    ['mild', '43.4', true], ['cardio', '86.9', false], ['seizure', '130', false], ['ld50', '217', false],
  ])
  // 20 g: 46 mg ÷ 5 = 9.2 → 기준 아래 → 관찰 + 상담
  const b = ok({ amount: 20 })
  assert.equal(b.doseText, '9.2')
  assert.equal(b.action, 'watch')
  // 다크 카카오 % 모름, 10 kg, 50 g: 50 × 5.3 ÷ 10 = 26.5 ~ 50 × 15.5 ÷ 10 = 77.5 → 단계는 큰 값(발작)
  const c = ok({ kg: 10, choco: 'dark', amount: 50 })
  assert.equal(c.doseText, '26.5~77.5')
  assert.equal(c.step?.key, 'seizure')
  assert.equal(c.thresholds[0].amountText, '12.9~37.7')
  // 카카오 72%: 15.5 × 0.72 = 11.16 mg/g × 50 g = 558 mg ÷ 10 = 55.8 → 심장 독성
  const d = ok({ kg: 10, choco: 'dark', cacaoPct: 72, amount: 50 })
  assert.equal(d.doseText, '55.8')
  assert.equal(d.step?.key, 'cardio')
  // 코코아 가루 10 g, 5 kg: 285 mg ÷ 5 = 57.0 → 심장 독성 · 화이트는 기준 아래
  assert.equal(ok({ choco: 'cocoa', amount: 10 }).doseText, '57.0')
  assert.equal(ok({ choco: 'white', amount: 100 }).action, 'watch')
  // 반수 치사량 범위·밀크 62 g/kg 안내
  const e = ok({ amount: MILK_LETHAL_G_PER_KG * 5 })
  assert.equal(e.step?.key, 'ld50')
  assert.ok(e.extra.some(x => x.includes(`${MILK_LETHAL_G_PER_KG} g/kg`)))
  // 양을 안 넣으면 첫 기준량을 보여 준다
  const f = ok({})
  assert.equal(f.doseText, null)
  assert.equal(f.first?.amountText, '43.4')
  assert.equal(f.action, null)
})

test('경계 — 보이는 소수와 단계가 어긋나지 않는다', () => {
  // 19.94 → '19.9' 기준 아래 · 19.96 → '20.0' 가벼운 증상
  assert.equal(ok({ food: 'caffeine', kg: 1, amount: 19.94 }).step?.key, 'below')
  assert.equal(ok({ food: 'caffeine', kg: 1, amount: 19.96 }).step?.key, 'mild')
  assert.equal(ok({ food: 'caffeine', kg: 1, amount: 20 }).step?.key, 'mild')
  assert.equal(ok({ food: 'caffeine', kg: 10, amount: 600 }).step?.key, 'seizure')
  assert.equal(ok({ food: 'macadamia', kg: 10, amount: 23.95 }).step?.key, 'signs') // 2.395 → '2.40'
  assert.equal(ok({ food: 'macadamia', kg: 10, amount: 23.94 }).step?.key, 'emesis')
  // 포도: 4.5 kg당 정확히 1알은 '넘게'가 아니다
  assert.equal(ok({ food: 'grape', kg: 4.5, amount: 1 }).step?.key, 'below')
  assert.equal(ok({ food: 'grape', kg: 4.4, amount: 1 }).step?.key, 'over')
  // 무작위 조합 — 단계 = 보이는 값(범위면 큰 값)의 단계, 기준표 표시도 같은 판단
  let seed = 7
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  const foods: FoodId[] = ['chocolate', 'xylitol', 'grape', 'allium', 'macadamia', 'caffeine']
  const chocos: ChocoId[] = ['milk', 'dark', 'baking', 'cocoa', 'white']
  for (let i = 0; i < 4000; i++) {
    const food = foods[Math.floor(rnd() * foods.length)]
    const r = ok({
      food, kg: Math.round((0.3 + rnd() * 50) * 10) / 10, amount: Math.round(rnd() * (food === 'caffeine' ? 3000 : food === 'grape' ? 20 : 300) * 100) / 100 || 1,
      choco: chocos[Math.floor(rnd() * chocos.length)], cacaoPct: rnd() < 0.3 ? Math.ceil(rnd() * 100) : null,
      allium: rnd() < 0.5 ? 'onion' : 'garlic',
    })
    const shown = parseFloat(r.doseText!.split('~').pop()!.replace(/,/g, ''))
    assert.equal(r.step, stepFor(food, shown), `${food} ${r.doseText}`)
    for (const t of r.thresholds) {
      const s = STEPS[food].find(x => x.key === t.key)!
      assert.equal(t.reached, s.strict ? shown > s.at : shown >= s.at)
    }
  }
})

test('자일리톨 — g · 제품 × %', () => {
  // 10 kg: 1 g = 100 mg/kg(저혈당) · 0.5 g = 50(관찰) · 5 g = 500(간 손상)
  assert.equal(ok({ food: 'xylitol', kg: 10, amount: 1 }).step?.key, 'hypo')
  assert.equal(ok({ food: 'xylitol', kg: 10, amount: 0.5 }).action, 'watch')
  assert.equal(ok({ food: 'xylitol', kg: 10, amount: 5 }).step?.key, 'liver')
  // 제품 10 g × 30% = 3 g → 300 mg/kg · 기준량은 제품 g(100 × 10 ÷ 1000 ÷ 0.3 = 3.33 → 3.3)
  const p = ok({ food: 'xylitol', kg: 10, xyli: 'pct', xyliPct: 30, amount: 10 })
  assert.equal(p.doseText, '300.0')
  assert.equal(p.intakeText, '자일리톨 3 g')
  assert.equal(p.thresholds[0].amountText, '3.3')
  const e = run({ food: 'xylitol', xyli: 'pct', xyliPct: null, amount: 10 })
  assert.ok(!e.ok && e.error === 'xylitol-pct')
  assert.ok(FOOD_INFO.xylitol.homeVomit?.includes('집에서'))
  for (const f of FOODS) if (f.id !== 'xylitol') assert.equal(FOOD_INFO[f.id].homeVomit, undefined, `${f.id}: 출처가 말하지 않는 집 구토 안내`)
})

test('포도 — 양과 상관없이 바로 동물병원', () => {
  const a = ok({ food: 'grape', kg: 10, amount: 2 })
  assert.equal(a.doseText, '0.90') // 2 ÷ (10 ÷ 4.5)
  assert.equal(a.step?.key, 'below')
  assert.equal(a.action, 'er')
  assert.equal(ok({ food: 'grape', kg: 10, amount: 3 }).step?.key, 'over')
  for (const kg of [0.5, 2, 4.5, 10, 40]) for (const n of [0.5, 1, 2, 10]) assert.equal(ok({ food: 'grape', kg, amount: n }).action, 'er')
  const small = ok({ food: 'grape', kg: 2 })
  assert.equal(small.first?.amountText, '0.44')
  assert.ok(small.extra.some(x => x.includes('1알만')))
  assert.equal(ok({ food: 'grape', kg: 10 }).extra.length, 0)
})

test('양파·마늘 — 생양파 15 g/kg, 마늘 × 3~5, 가루·파는 계산하지 않음', () => {
  assert.equal(ok({ food: 'allium', amount: 75 }).step?.key, 'signs') // 75 ÷ 5 = 15.00
  assert.equal(ok({ food: 'allium', amount: 50 }).action, 'watch')
  const g = ok({ food: 'allium', allium: 'garlic', amount: 15 })
  assert.equal(g.doseText, '9.00~15.00')
  assert.equal(g.step?.key, 'signs')
  assert.equal(g.thresholds[0].amountText, '15~25') // 15 × 5 ÷ 5 ~ 15 × 5 ÷ 3
  for (const allium of ['concentrated', 'other'] as AlliumId[]) {
    const r = ok({ food: 'allium', allium, amount: 3 })
    assert.equal(r.computable, false)
    assert.equal(r.dose, null)
    assert.equal(r.action, 'er')
    assert.equal(r.thresholds.length, 0)
  }
})

test('마카다미아·카페인', () => {
  assert.equal(ok({ food: 'macadamia', kg: 10, amount: 10 }).step?.key, 'emesis')
  assert.equal(ok({ food: 'macadamia', kg: 10, amount: 5 }).action, 'watch')
  assert.equal(ok({ food: 'macadamia', kg: 10, amount: 24 }).step?.key, 'signs')
  const c = ok({ food: 'caffeine', kg: 10, amount: 200 })
  assert.equal(c.doseText, '20.0')
  assert.equal(c.action, 'er')
  assert.equal(ok({ food: 'caffeine', kg: 10, amount: 100 }).action, 'watch')
  assert.deepEqual(ok({ food: 'caffeine', kg: 10 }).thresholds.map(t => t.amountText), ['200', '400', '600', '1,000'])
})

test('입력 오류', () => {
  const err = (o: Partial<ToxInput>) => { const r = run(o); return r.ok ? 'ok' : r.error }
  assert.equal(err({ kg: NaN }), 'weight')
  assert.equal(err({ kg: 0 }), 'weight')
  assert.equal(err({ kg: 0.05 }), 'weight-range')
  assert.equal(err({ kg: 101 }), 'weight-range')
  assert.equal(err({ amount: 10001 }), 'amount-range')
  assert.equal(err({ food: 'grape', amount: 1001 }), 'amount-range')
  assert.equal(err({ food: 'caffeine', amount: 100000 }), 'ok')
  assert.equal(err({ choco: 'dark', cacaoPct: 0, amount: 5 }), 'cacao-pct')
  assert.equal(err({ choco: 'milk', cacaoPct: 101, amount: 5 }), 'cacao-pct')
  assert.equal(err({ choco: 'cocoa', cacaoPct: 0, amount: 5 }), 'ok') // 카카오 %는 밀크·다크만
  assert.equal(err({ amount: 0 }), 'ok') // 0은 아직 안 넣은 것으로
})

test('해설 표 — 계산기와 같은 값', () => {
  const rows = chocolateTable(5)
  assert.deepEqual(rows.map(r => r.mgText), ['28.5', '15.5', '10.1', '9', '5.3~5.6', '2.3', '0.04'])
  const milk = rows.find(r => r.name === chocoOf('milk').name)!
  assert.deepEqual([milk.mild, milk.cardio, milk.seizure], ['43.4', '86.9', '130'])
  assert.equal(milk.mild, ok({}).thresholds[0].amountText)
  const w = weightTable()
  assert.deepEqual(w.find(r => r.kg === 2), { kg: 2, milk: '17.3', xylitol: '0.2', grape: '0.44', onion: '30', macadamia: '2' })
  assert.deepEqual(w.find(r => r.kg === 10), { kg: 10, milk: '86.9', xylitol: '1', grape: '2.2', onion: '150', macadamia: '10' })
  assert.equal(fmtAmount(2500), '2,500')
  assert.equal(fmtAmount(0.4444), '0.44')
  assert.equal(fmtAmount(217.39), '217')
})

test("할 일 문구 — 바로 병원·관찰 상담, 어디에도 '안전' 없음", () => {
  assert.match(ACTION_TEXT.er.head, /바로 동물병원/)
  assert.match(ACTION_TEXT.er.head, /24시/)
  assert.match(ACTION_TEXT.watch.head, /증상 관찰/)
  assert.match(ACTION_TEXT.watch.head, /수의사/)
  const texts: string[] = [EMERGENCY_TEXT, ...Object.values(ERROR_TEXT), ACTION_TEXT.er.head, ACTION_TEXT.er.body, ACTION_TEXT.watch.head, ACTION_TEXT.watch.body]
  for (const f of FOODS) {
    const i = FOOD_INFO[f.id]
    texts.push(i.symptoms, i.onset, i.first, i.late, ...i.notes, i.homeVomit ?? '')
    for (const s of STEPS[f.id]) texts.push(s.label, s.short, s.basis ?? '')
  }
  for (const o of [{}, { amount: 1 }, { choco: 'dark' as ChocoId, amount: 1 }, { choco: 'white' as ChocoId, amount: 1 }, { choco: 'cocoa' as ChocoId, amount: 1 },
    { food: 'grape' as FoodId, kg: 1 }, { food: 'allium' as FoodId, allium: 'garlic' as AlliumId, amount: 1 }, { food: 'allium' as FoodId, allium: 'other' as AlliumId },
    { food: 'xylitol' as FoodId, xyli: 'pct' as const, xyliPct: 50, amount: 1 }, { food: 'caffeine' as FoodId, amount: 1 }, { food: 'macadamia' as FoodId, amount: 1 }]) {
    const r = ok(o)
    texts.push(r.title, r.method ?? '', r.intakeText ?? '', ...r.extra, ...r.thresholds.flatMap(t => [t.short, t.basis]))
  }
  for (const t of texts) assert.ok(!t.includes('안전'), `'안전' 금지: ${t}`)
})
