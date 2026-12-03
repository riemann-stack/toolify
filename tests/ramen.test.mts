/* tests/ramen.test.mts — 라면 물양 계산기(calcRamen·buildTimeline·제품 자료) 검산
   ─ 2026-12-03 고친 것: 진라면 500ml·4분(2024-09 리뉴얼), 기본 익힘 = 봉지 시간, 물을 따라내는 라면의 토핑 물 보정 제외,
     냄비 넘침 경고(용량의 3분의 2 초과), 0:00 단계가 물 따라내는 라면에 '스프 넣기'를 말하지 않음, 비빔면 토핑은 헹군 뒤.
   ─ 페이지 FAQ·가이드가 보간하는 숫자(신라면 2개 940ml 등)를 고정한다. 법정 수치가 아니라 tests/golden이 아닌 일반 테스트. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  RAMEN_TYPES, TOPPINGS, NOODLE_TEXTURE, BROTH_STRENGTH, MULTI_RAMEN_ADJUSTMENT, POT_SIZE_RECOMMENDATIONS,
  BAG_MULTI_PACK, DEFAULT_TEXTURE_ID, KR_DAILY_VALUE, WHO_DAILY_SODIUM, MEAL_KCAL, POT_FILL_WARN,
  calcRamen, buildTimeline,
} from '../app/tools/cooking/ramen/ramenUtils'
import { KR_DAILY_VALUE as LIB_DV, WHO_SODIUM_LIMIT_MG } from '../lib/krNutritionDailyValues'

const run = (ramenId: string, count = 1, opts: { broth?: string; texture?: string; toppings?: string[] } = {}) =>
  calcRamen({ ramenId, count, brothStrengthId: opts.broth ?? 'normal', textureId: opts.texture ?? DEFAULT_TEXTURE_ID, toppings: opts.toppings ?? [] })!
const byId = (id: string) => RAMEN_TYPES.find(r => r.id === id)!

test('진라면 매운맛: 2024-09 리뉴얼 봉지 표기 — 물 500ml·4분, 2개 850ml(봉지 표기와 같음)', () => {
  const jin = byId('jin')
  assert.equal(jin.baseWater, 500)
  assert.equal(jin.cookTime, 240)
  const one = run('jin')
  assert.equal(one.recommendedWater, 500)
  assert.equal(one.cookTimeSeconds, 240)
  assert.equal(run('jin', 2).recommendedWater, 850)
  assert.equal(run('jin', 2).recommendedWater, BAG_MULTI_PACK.jin[2])
})

test('기본 익힘은 봉지 표기 시간 그대로(예전 기본 꼬들 −30초)', () => {
  assert.equal(DEFAULT_TEXTURE_ID, 'normal')
  assert.equal(NOODLE_TEXTURE.find(t => t.id === DEFAULT_TEXTURE_ID)!.timeDelta, 0)
  for (const r of RAMEN_TYPES) assert.equal(run(r.id).cookTimeSeconds, r.cookTime, r.id)
  assert.equal(run('shin').cookTimeSeconds, 270)
  assert.equal(run('shin', 1, { texture: 'firm' }).cookTimeSeconds, 240)
})

test('신라면: 1개 550ml, 2개 940ml(1.7배), 짜게 840 · 싱겁게 1,040 · 국물 넉넉 1,140 — FAQ 숫자', () => {
  assert.equal(run('shin').recommendedWater, 550)
  assert.equal(run('shin', 2).recommendedWater, 940)
  assert.equal(run('shin', 2, { broth: 'strong' }).recommendedWater, 840)
  assert.equal(run('shin', 2, { broth: 'mild' }).recommendedWater, 1040)
  assert.equal(run('shin', 2, { broth: 'extra-broth' }).recommendedWater, 1140)
  assert.deepEqual(MULTI_RAMEN_ADJUSTMENT.map(m => m.multiplier), [1, 1.7, 2.45, 3.2, 3.9])
})

test('국물라면 토핑 물 보정: 신라면 2개 + 만두 1,020ml, + 떡 1,100ml', () => {
  const a = run('shin', 2, { toppings: ['dumpling'] })
  assert.equal(a.recommendedWater, 1020)
  assert.equal(a.toppingWaterApplied, true)
  assert.equal(run('shin', 2, { toppings: ['dumpling', 'rice-cake'] }).recommendedWater, 1100)
})

test('물을 따라내는 라면·컵라면은 토핑 물 보정 없음(짜파게티 + 떡 = 600ml, 예전 680ml)', () => {
  const j = run('jjapaghetti', 1, { toppings: ['rice-cake'] })
  assert.equal(j.recommendedWater, 600)
  assert.equal(j.toppingWaterApplied, false)
  assert.equal(run('buldak', 1, { toppings: ['noodle-extra', 'dumpling'] }).recommendedWater, 600)
  assert.equal(run('bibim', 1, { toppings: ['rice-cake'] }).recommendedWater, 600)
  assert.equal(run('cup-large', 1, { toppings: ['noodle-extra'] }).recommendedWater, 460)
  // 국물 농도도 국물라면만
  assert.equal(run('jjapaghetti', 1, { broth: 'extra-broth' }).recommendedWater, 600)
})

test('짜파게티 2개: 1,150ml로 끓이고 240ml(16큰술) 남기기', () => {
  const r = run('jjapaghetti', 2)
  assert.equal(r.recommendedWater, 1150)
  assert.equal(r.keepWaterMl, 240)
  assert.match(r.drainAdvice!, /240ml\(16큰술\)/)
})

test('냄비 넘침 경고: 물이 권장 냄비 용량의 3분의 2를 넘으면', () => {
  assert.equal(POT_FILL_WARN, 2 / 3)
  const over = run('shin', 1, { broth: 'extra-broth', toppings: ['rice-cake', 'dumpling', 'noodle-extra'] })
  assert.equal(over.recommendedWater, 1010)
  assert.equal(over.potFillPct, 67)
  assert.ok(over.warnings.some(w => w.includes('18cm(1.5L) 냄비의 67%')), over.warnings.join(' / '))
  // 신라면 1~5개 기본은 37~61% — 경고 없음(냄비 표 문구 근거)
  const fills = POT_SIZE_RECOMMENDATIONS.map(p => run('shin', p.count).potFillPct)
  assert.deepEqual(fills, [37, 47, 54, 59, 61])
  for (const p of POT_SIZE_RECOMMENDATIONS) assert.ok(!run('shin', p.count).warnings.some(w => w.includes('넘치기')))
  // 컵라면은 냄비가 아니라 냄비 경고 없음(5개면 나트륨·열량 경고만)
  const cup = run('cup-large', 5)
  assert.equal(cup.potFillPct, 0)
  assert.ok(!cup.warnings.some(w => w.includes('냄비')), cup.warnings.join(' / '))
  assert.equal(cup.warnings.length, 2)
})

test('타임라인 0:00: 물을 따라내는 라면은 스프를 넣으라고 하지 않는다', () => {
  const label = (id: string) => buildTimeline(run(id)).find(s => s.kind === 'start')!
  assert.equal(label('shin').label, '면·스프 넣기')
  for (const id of ['jjapaghetti', 'chapagetti-black', 'buldak', 'bibim']) {
    const s = label(id)
    assert.ok(!s.label.includes('스프'), `${id}: ${s.label}`)
    assert.match(s.note, /따라낸 뒤|헹군 뒤/, id)
  }
  assert.equal(label('cup-large').label, '물 붓고 뚜껑 덮기')
  // 시각 표기는 m:ss로 통일(예전 '-120초')
  const steps = buildTimeline(run('shin', 1, { toppings: ['dumpling', 'egg'] }))
  assert.deepEqual(steps.map(s => s.at), ['준비', '-2:00', '0:00', '+3:30', '+4:30'])
})

test('비빔면 토핑은 모두 헹군 뒤, 짜장·볶음의 마무리 토핑은 비빈 뒤', () => {
  const bibim = run('bibim', 1, { toppings: ['egg', 'cheese', 'dumpling'] })
  assert.ok(bibim.toppingTimeline.every(t => t.stage === 'serve'))
  const steps = buildTimeline(bibim)
  const done = steps.findIndex(s => s.kind === 'done')
  assert.ok(steps.slice(done + 1).every(s => s.kind === 'serve'))
  assert.ok(!steps.some(s => /불 끈|마지막 1분/.test(s.note)), steps.map(s => s.note).join(' / '))

  const jja = run('buldak', 1, { toppings: ['cheese', 'egg'] })
  assert.equal(jja.toppingTimeline.find(t => t.topping.startsWith('치즈'))!.stage, 'serve')
  assert.equal(jja.toppingTimeline.find(t => t.topping === '계란')!.stage, 'pot')
  // 국물 이야기 메모(싱겁게 권장 등)는 국물라면에만
  assert.ok(jja.toppingTimeline.every(t => t.note === undefined))
})

test("'불 끈 직후·그릇' 토핑은 완성 뒤 마무리 단계(국물라면·컵라면도)", () => {
  const plain = buildTimeline(run('shin'))
  assert.equal(plain.at(-1)!.kind, 'done')
  assert.equal(plain.at(-1)!.note, '불을 끄고 그릇에 담기')

  const steps = buildTimeline(run('shin', 1, { toppings: ['cheese', 'kimchi', 'egg'] }))
  const done = steps.findIndex(s => s.kind === 'done')
  assert.equal(steps[done].note, '불을 끄고 아래 토핑으로 마무리')
  assert.deepEqual(steps.slice(done + 1).map(s => s.label), ['치즈 1장 얹기', '김치 얹기'])
  assert.ok(steps.slice(done + 1).every(s => s.at === '마무리'))
  assert.ok(steps.slice(0, done).some(s => s.label === '계란 넣기' && s.at === '+3:30'))

  const cup = run('cup-large', 1, { toppings: ['cheese'] })
  assert.equal(cup.toppingTimeline[0].stage, 'serve')
  assert.equal(cup.toppingTimeline[0].addAt, '뚜껑 연 뒤')
  assert.equal(buildTimeline(cup).find(s => s.kind === 'done')!.note, '뚜껑 열고 잘 젓기')
})

test('제품 자료: 컵누들은 오뚜기, 컵 대표값은 제품명을 달지 않는다, 이모지 없음', () => {
  assert.equal(byId('cup-noodle').brand, '오뚜기')
  for (const r of RAMEN_TYPES.filter(r => r.type === 'cup')) assert.ok(!/왕뚜껑|신컵|육개장|새우탕/.test(r.name), r.name)
  const PICTO = /\p{Extended_Pictographic}/u
  const strings = [
    ...RAMEN_TYPES.flatMap(r => [r.name, r.short ?? '', r.desc ?? '', r.category]),
    ...TOPPINGS.flatMap(t => [t.name, t.timeAt, t.note ?? '']),
    ...NOODLE_TEXTURE.flatMap(t => [t.name, t.desc]),
    ...BROTH_STRENGTH.flatMap(b => [b.name, b.desc]),
    ...MULTI_RAMEN_ADJUSTMENT.map(m => m.desc),
  ]
  for (const s of strings) assert.ok(!PICTO.test(s), s)
  assert.equal(new Set(RAMEN_TYPES.map(r => r.id)).size, RAMEN_TYPES.length)
  assert.equal(RAMEN_TYPES.length, 18)
})

test('화면 코드에 장식 이모지 없음(클라이언트·페이지)', () => {
  const PICTO = /\p{Extended_Pictographic}/u
  for (const f of ['RamenClient.tsx', 'page.tsx']) {
    const src = readFileSync(new URL(`../app/tools/cooking/ramen/${f}`, import.meta.url), 'utf8')
    const hit = src.split('\n').findIndex(l => PICTO.test(l))
    assert.equal(hit, -1, `${f}:${hit + 1}`)
  }
})

test('경고 문구에 이모지 없음, 한 끼 기준 약 670kcal·WHO 2,000mg', () => {
  const r = run('shin', 5, { toppings: TOPPINGS.map(t => t.id) })
  assert.ok(r.warnings.length >= 3)
  for (const w of r.warnings) assert.ok(!/\p{Extended_Pictographic}/u.test(w), w)
  assert.equal(MEAL_KCAL, 670)
  assert.equal(WHO_DAILY_SODIUM, 2000)
})

test('1일 영양성분 기준치는 lib 단일 소스', () => {
  assert.equal(KR_DAILY_VALUE, LIB_DV)
  assert.deepEqual({ ...LIB_DV }, { kcal: 2000, sodium: 2000, protein: 55, fat: 54, carb: 324 })
  assert.equal(WHO_DAILY_SODIUM, WHO_SODIUM_LIMIT_MG)
})
