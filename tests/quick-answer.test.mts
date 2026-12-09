/* 한 줄 답·그림·긴 표 접기(2026-12)
   ─ 한 줄 답(lib/quickAnswer): 홈 '요즘 많이 찾는 계산기'(app/popular-tools.json)의 도구와 연봉 계산기가 모두 목록
     (lib/quickAnswerRegistry)에 있는지, em이 답 안에 글자 그대로 있는지, 홈 카드 한 줄이 두 줄 안에 드는지,
     답의 숫자가 계산기와 같은 함수 값인지, 도구 페이지가 <GuideDivider /> 바로 뒤에서 같은 함수로 상자를 그리는지
     (그 자리여야 ToolPage가 가이드 시트 머리로 옮긴다)
   ─ '올해'가 들어가는 답(음력 설날·연호·전역일)은 기준일을 넣으면 그해 값 — 설날 당일까지는 그해 설날
   ─ 긴 표 접기(components/foldRows): map으로 만든 행도 세는지, 10줄 미만은 접지 않는지, keep 모드, CSS의 보이는 줄 수
   ─ 그림 색 토큰(--data-5·--data-6)이 정의돼 있는지 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h, type ReactNode } from 'react'
import { QUICK_ANSWERS, quickAnswerFor } from '../lib/quickAnswerRegistry'
import { FOLD_MIN, FOLD_SHOW, foldHidden, tbodyRows } from '../components/foldRows'
import { calcSalary } from '../app/tools/finance/salary/salaryUtils'
import { calcRamen, DEFAULT_TEXTURE_ID } from '../app/tools/cooking/ramen/ramenUtils'
import { calcHeightRank, topLabel, HEIGHT_DEFAULT_BAND } from '../app/tools/life/height-rank/heightRankData'
import { convert, fmtMoney, YEAR_MAX } from '../app/tools/finance/historical-money/historicalMoneyData'
import { lunarToSolar } from '../lib/krLunar'
import { lunarQuickAnswer } from '../app/tools/date/lunar/lunarUtils'
import { historyEraQuickAnswer } from '../app/tools/date/history-era/historyEraData'
import { militaryQuickAnswer } from '../app/tools/date/military/militaryUtils'
import { calcWeightRank, findBand, WEIGHT_DEFAULT_BAND } from '../app/tools/life/weight-rank/weightRankData'
import { resolvePath, pick } from '../app/tools/life/kinship/kinshipData'

const root = new URL('../', import.meta.url)
const read = (p: string) => readFileSync(new URL(p, root), 'utf8')
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`
const ml = (n: number) => `${n.toLocaleString('ko-KR')}ml`
/** 홈 카드 한 줄은 두 줄까지(line-clamp 2) — 좁은 휴대폰에서 한 줄 약 17자 */
const SHORT_MAX = 34

test('한 줄 답 목록 — 인기 계산기(GA 순위)와 연봉 계산기가 모두 있다', () => {
  const popular: string[] = JSON.parse(read('app/popular-tools.json')).hrefs
  assert.ok(popular.length > 0)
  for (const href of [...popular, '/tools/finance/salary']) {
    assert.ok(QUICK_ANSWERS[href], `${href}: 한 줄 답이 없다 — 도구 *Utils.ts에 <도구>QuickAnswer()를 만들고 lib/quickAnswerRegistry에 더한다`)
  }
  assert.equal(quickAnswerFor('/tools/none/none'), null)
})

test('한 줄 답 모양 — em은 답 안에, 홈 한 줄은 짧게, 빈 값·NaN 없음', () => {
  for (const [href, fn] of Object.entries(QUICK_ANSWERS)) {
    const s = fn()
    for (const k of ['q', 'a', 'short'] as const) {
      assert.ok(s[k].trim().length > 0, `${href}: ${k} 비어 있음`)
      assert.doesNotMatch(s[k], /NaN|undefined|Infinity|\$\{/, `${href}: ${k} = ${s[k]}`)
    }
    if (s.em) assert.ok(s.a.includes(s.em), `${href}: em '${s.em}'이 답에 없다`)
    assert.ok([...s.short].length <= SHORT_MAX, `${href}: 홈 한 줄이 ${[...s.short].length}자 — ${SHORT_MAX}자 안으로`)
  }
})

test('한 줄 답 자리 — 페이지가 <GuideDivider /> 바로 뒤에서 목록과 같은 함수를 부른다', () => {
  const reg = read('lib/quickAnswerRegistry.ts')
  for (const href of Object.keys(QUICK_ANSWERS)) {
    const src = read(`app${href}/page.tsx`)
    const m = /<GuideDivider \/>\s*<QuickAnswer \{\.\.\.(\w+QuickAnswer)\(\)\} \/>/.exec(src)
    assert.ok(m, `${href}: <GuideDivider /> 바로 뒤(최상위)에 <QuickAnswer {...<도구>QuickAnswer()} /> — 다른 칸 안이면 시트 머리로 옮겨지지 않는다`)
    assert.equal(src.match(/<QuickAnswer /g)?.length, 1, `${href}: 한 줄 답은 페이지에 하나`)
    const esc = href.replace(/[/-]/g, c => `\\${c}`)
    assert.match(reg, new RegExp(`'${esc}':\\s*(?:\\(\\) => )?${m![1]}\\b`), `${href}: 목록과 페이지가 다른 함수(${m![1]})`)
  }
})

test('한 줄 답 숫자 = 계산기 결과 — 연봉·라면·키·화폐가치·몸무게·가족 호칭', () => {
  // 연봉 5,000만원, 부양가족 1명(본인)·비과세 0원 — 그림 1(몫 나누기 띠)도 같은 조건
  const sal = calcSalary({ grossYearly: 50_000_000, dependents: 1, childrenCount: 0, nonTaxableMonthly: 0, isInsured: true })
  const sa = QUICK_ANSWERS['/tools/finance/salary']().a
  for (const v of [sal.netMonthly, sal.grossMonthly, sal.totalInsurance, sal.totalTax]) assert.ok(sa.includes(won(v)), `연봉 답에 ${won(v)} 없음`)
  // 띠의 세 몫(실수령·4대보험·세금)을 더하면 월급 — 빠진 몫이 없다
  assert.equal(sal.netMonthly + sal.totalInsurance + sal.totalTax, sal.grossMonthly)

  // 라면 — 신라면 1·2개(보통 국물·기본 식감·토핑 없음), 2개는 2배보다 적다
  const base = { ramenId: 'shin', brothStrengthId: 'normal', textureId: DEFAULT_TEXTURE_ID, toppings: [] as string[] }
  const one = calcRamen({ ...base, count: 1 })!
  const two = calcRamen({ ...base, count: 2 })!
  const ra = QUICK_ANSWERS['/tools/cooking/ramen']().a
  assert.ok(ra.includes(ml(one.recommendedWater)) && ra.includes(ml(two.recommendedWater)), ra)
  assert.ok(two.recommendedWater < one.recommendedWater * 2, '라면 답은 "2배 아님"을 말한다')

  // 키 — 계산기 첫 연령대, 남성 180cm 상위 %
  const m = calcHeightRank('M', HEIGHT_DEFAULT_BAND, '180')!
  const ha = QUICK_ANSWERS['/tools/life/height-rank']().a
  assert.ok(ha.includes(topLabel(m.topPct, m.clamped)) && ha.includes(`${m.band.mean.toFixed(1)}cm`), ha)
  assert.match(read('app/tools/life/height-rank/HeightRankClient.tsx'), /useState\(HEIGHT_DEFAULT_BAND\)/, '계산기 첫 연령대와 한 줄 답·그림의 연령대가 같은 값')

  // 화폐가치 — 1970년 1만원의 최신 연도 가치
  const hm = QUICK_ANSWERS['/tools/finance/historical-money']().a
  assert.ok(hm.includes(`${fmtMoney(convert(10_000, 1970, YEAR_MAX).outputAmount)}원`), hm)

  // 몸무게 — 계산기 첫 연령대의 평균 몸무게가 100명 중 몇 번째인지(분포가 오른쪽으로 길어 50번째보다 뒤)
  const wb = findBand('M', WEIGHT_DEFAULT_BAND)!
  const wm = calcWeightRank('M', WEIGHT_DEFAULT_BAND, String(wb.mean))!
  const wa = QUICK_ANSWERS['/tools/life/weight-rank']().a
  assert.ok(wa.includes(`남성 ${wb.mean.toFixed(1)}kg`) && wa.includes(`남성 ${wm.rankFromLight}번째`) && wm.rankFromLight > 50, wa)
  assert.match(read('app/tools/life/weight-rank/WeightRankClient.tsx'), /useState\(WEIGHT_DEFAULT_BAND\)/, '계산기 첫 연령대와 한 줄 답의 연령대가 같은 값')

  // 가족 호칭 — 아버지의 사촌(아버지 → 아버지 → 형 → 아들) = 계산기 결과의 호칭·촌수
  const dang = resolvePath(['F', 'F', 'OB', 'S'], 'male').node!
  const ka = QUICK_ANSWERS['/tools/life/kinship']().a
  assert.ok(ka.includes(`${dang.chon}촌`) && ka.includes(dang.ref!) && ka.includes(pick(dang.call, 'male').split(' ')[0]), ka)
})

test('날짜가 들어가는 답 — 기준일의 해로 만든다', () => {
  // 설날: 2026-12-04엔 다음 설날(2027년), 2027년 설날 당일까지는 2027년, 다음 날부터는 2028년
  const s27 = lunarToSolar(2027, 1, 1)!
  const s28 = lunarToSolar(2028, 1, 1)!
  const iso = (s: { y: number; m: number; d: number }) => `${s.y}-${String(s.m).padStart(2, '0')}-${String(s.d).padStart(2, '0')}`
  assert.ok(lunarQuickAnswer('2026-12-04').short.includes(`${s27.y}년 ${s27.m}월 ${s27.d}일`))
  assert.ok(lunarQuickAnswer(iso(s27)).short.startsWith(`설날 ${s27.y}년`))
  const after = new Date(s27.y, s27.m - 1, s27.d + 1)
  assert.ok(lunarQuickAnswer(iso({ y: after.getFullYear(), m: after.getMonth() + 1, d: after.getDate() })).short.startsWith(`설날 ${s28.y}년`))

  // 연호(손계산): 단기 = 서기 + 2333(서기전 2333년 원년), 불기 = 서기 + 544(한국 불교 기준), 레이와 원년 = 2019년, 2026년 = 병오년
  const era = historyEraQuickAnswer('2026-12-04').a
  for (const t of ['단기 4359년', '불기 2570년', '병오', '레이와 8년']) assert.ok(era.includes(t), `연호 답에 ${t} 없음 — ${era}`)

  // 전역일(손계산): 2026-01-15 육군 입대 + 18개월 = 2027-07-15의 하루 전(「민법」 제160조) = 2027-07-14(수)
  assert.ok(militaryQuickAnswer('2026-12-04').a.includes('2027년 7월 14일 (수)'))
})

/* ── 긴 표 접기 ─────────────────────────────── */
const rowEls = (n: number, keep: number[] = []) =>
  Array.from({ length: n }, (_, i) => h('tr', { key: i, className: keep.includes(i) ? 'keep' : undefined }, h('td', null, String(i))))
const table = (body: ReactNode): ReactNode =>
  h('div', { className: 'tableScroll' }, h('table', null, h('thead', null, h('tr', null, h('th', null, '머리'))), h('tbody', null, body)))

test('긴 표 접기 — 줄 세기·접는 기준·keep 모드', () => {
  assert.equal(tbodyRows(table(rowEls(12)))?.length, 12, 'map으로 만든 행(배열 자식)')
  assert.equal(tbodyRows(table([h('tr', { key: 'a' }), ...rowEls(3)]))?.length, 4, '손으로 쓴 행 + map 행')
  assert.equal(tbodyRows(h('p', null, '표 없음')), null)
  assert.equal(foldHidden(table(rowEls(FOLD_MIN - 1))), 0, `${FOLD_MIN}줄 미만은 접지 않는다`)
  assert.equal(foldHidden(table(rowEls(FOLD_MIN))), FOLD_MIN - FOLD_SHOW)
  assert.equal(foldHidden(table(rowEls(27))), 27 - FOLD_SHOW)
  assert.equal(foldHidden(table(rowEls(12, [0, 4, 8])), 'keep'), 9, 'keep 줄만 남긴다')
  assert.equal(foldHidden(table(rowEls(12)), 'keep'), 0, 'keep 줄이 없으면 접지 않는다(빈 표가 되지 않게)')
  // CSS가 숨기기 시작하는 줄 = FOLD_SHOW + 1
  assert.match(read('components/FoldTable.module.css'), new RegExp(`tr:nth-child\\(n \\+ ${FOLD_SHOW + 1}\\)`))
})

test('그림 색 토큰 — --data-5·--data-6이 정의돼 있다', () => {
  const css = read('app/globals.css')
  assert.match(css, /--data-5:\s*var\(--cat-cooking\)/)
  assert.match(css, /--data-6:\s*var\(--cat-date\)/)
})
