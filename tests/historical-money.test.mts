/* 한국 화폐가치 환산기(app/tools/finance/historical-money) 회귀 테스트 (node:test) — 실행: npx tsx --test tests/historical-money.test.mts
   손계산 근거
   - 화폐개혁: 1953-02-15 100圓 = 1환, 1962-06-10 10환 = 1원 → 1원(현재) = 10환 = 1,000圓
   - 1965년 이후는 통계청 연간 지수(2020=100). 1970 = 4.64, 2025 = 116.61 → 1970년 1만원의 2025년 가치 = 10,000 × 116.61 / 4.64 = 251,314.66원
   - 사립대 등록금 카드: 한국대학교육협의회 자료가 '2011 → 2024 명목 7,684천 → 7,627천원, 물가 반영 실질 21.9% 감소'라고 적는다.
     이 도구의 CPI(2011 89.83 → 2024 114.18)로 계산해도 -21.9%가 나와야 한다(카드와 원자료가 같은 물가를 쓴다는 확인). */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  ERAS, CPI_LATEST, PRICE_ITEMS, YEAR_MIN, YEAR_MAX,
  cpi, convert, eraFromYear, priceCard, valueSeries, fmtMoney, fmtCardWon, fmtRealPct,
} from '../app/tools/finance/historical-money/historicalMoneyData'

const era = (id: string) => {
  const e = ERAS.find(x => x.id === id)
  assert.ok(e, id)
  return e
}

describe('화폐 단위', () => {
  test('100圓 = 1환, 10환 = 1원', () => {
    assert.equal((100 * era('won_old').toCurrentWon) / era('hwan').toCurrentWon, 1)
    assert.equal((10 * era('hwan').toCurrentWon) / era('won').toCurrentWon, 1)
  })
  test('연도별 단위 — 개혁 연도는 새 단위', () => {
    assert.equal(eraFromYear(1945).symbol, '圓')
    assert.equal(eraFromYear(1952).symbol, '圓')
    assert.equal(eraFromYear(1953).symbol, '환')
    assert.equal(eraFromYear(1961).symbol, '환')
    assert.equal(eraFromYear(1962).symbol, '원')
    assert.equal(eraFromYear(YEAR_MAX).symbol, '원')
  })
  test('범위 밖 연도는 묶어서 단위와 지수가 같은 해를 본다', () => {
    assert.deepEqual(convert(100, 1940, 2030), convert(100, YEAR_MIN, YEAR_MAX))
  })
})

describe('소비자물가지수', () => {
  test('1965년 이후 공표치와 최신 연도 잠정치', () => {
    assert.equal(cpi(1970), 4.64)
    assert.equal(cpi(2020), 100)
    assert.equal(cpi(2025), 116.61)
    assert.equal(CPI_LATEST.year, YEAR_MAX)
    assert.equal(cpi(YEAR_MAX), CPI_LATEST.value)
    assert.ok(CPI_LATEST.note.startsWith(`${CPI_LATEST.year}년`), CPI_LATEST.note)
  })
  test('2026년 잠정치 = 1~10월 지수 평균(소수 둘째 자리)', (t) => {
    // 연간 지수(2026-12-31 발표)로 바꾸면 note가 바뀌므로 이 검사는 건너뛴다 — 그때는 연간 값만 확인하면 된다
    if (!CPI_LATEST.note.includes('1~10월')) { t.skip('연간 지수로 바뀜'); return }
    const months = [118.03, 118.40, 118.80, 119.37, 119.92, 119.99, 119.77, 120.05, 120.43, 120.73]
    const avg = months.reduce((a, b) => a + b, 0) / months.length
    assert.equal(Math.round(avg * 100) / 100, CPI_LATEST.value)
  })
  test('해마다 오른다(단조 증가) — 1945~최신 연도', () => {
    for (let y = YEAR_MIN + 1; y <= YEAR_MAX; y++) assert.ok(cpi(y) > cpi(y - 1), `${y}: ${cpi(y - 1)} → ${cpi(y)}`)
  })
  test('1965년 이전 앵커 사이는 로그 보간 — 앵커 값 그대로, 사이 연도는 같은 비율로 오른다', () => {
    assert.equal(cpi(1945), 0.00087)
    assert.equal(cpi(1955), 0.326)
    assert.equal(cpi(1962), 1.628)
    const r = (y: number) => cpi(y) / cpi(y - 1)
    assert.ok(Math.abs(r(1946) - r(1948)) < 1e-9)          // 1945~1948 앵커 사이
    assert.ok(Math.abs(r(1956) - r(1958)) < 1e-9)          // 1955~1958
    assert.ok(Math.abs(r(1963) - r(1965)) < 1e-9)          // 1962~1965
  })
})

describe('환산', () => {
  test('같은 연도면 금액 그대로', () => {
    for (const y of [1950, 1960, 1970, 2000, YEAR_MAX]) assert.ok(Math.abs(convert(12_345, y, y).outputAmount - 12_345) < 1e-6, String(y))
  })
  test('1970년 1만원 → 2025년 251,315원 (10,000 × 116.61 / 4.64)', () => {
    assert.equal(Math.round(convert(10_000, 1970, 2025).outputAmount), 251_315)
  })
  test('현재 → 과거는 과거 → 현재의 역', () => {
    const fwd = convert(10_000, 1958, YEAR_MAX).outputAmount       // 1만환 → 원
    const back = convert(fwd, YEAR_MAX, 1958).outputAmount         // 원 → 환
    assert.ok(Math.abs(back - 10_000) < 1e-6)
  })
  test('1961년 1만환과 1962년 1만원은 단위가 10배 차이 — 결과도 10배 가까이 차이', () => {
    const a = convert(10_000, 1961, YEAR_MAX).outputAmount
    const b = convert(10_000, 1962, YEAR_MAX).outputAmount
    const ratio = b / a
    assert.ok(ratio > 8 && ratio < 10, String(ratio))              // 10배 ÷ 한 해 물가(1.628/1.411 ≈ 1.15)
  })
})

describe('5년 단위 막대', () => {
  test('현재 원으로 맞춘 값은 연도 따라 단조 증가 — 圓·환·원이 섞여도 지그재그가 없다', () => {
    for (const [from, to] of [[1950, YEAR_MAX], [YEAR_MAX, 1950], [1972, YEAR_MAX], [YEAR_MAX, 1958]] as const) {
      const pts = valueSeries(10_000, from, to)
      for (let i = 1; i < pts.length; i++) assert.ok(pts[i].won > pts[i - 1].won, `${from}→${to} ${pts[i - 1].year}→${pts[i].year}`)
    }
  })
  test('시작·끝 연도가 들어가고 사이는 5의 배수', () => {
    const years = valueSeries(10_000, 1972, YEAR_MAX).map(p => p.year)
    assert.equal(years[0], 1972)
    assert.equal(years[1], 1975)
    assert.equal(years[years.length - 1], YEAR_MAX)
  })
  test('표시값은 그해 단위 그대로', () => {
    const pts = valueSeries(10_000, 1950, YEAR_MAX)
    assert.equal(pts[0].era, '圓')
    assert.equal(pts.find(p => p.year === 1955)?.era, '환')
    assert.equal(pts.find(p => p.year === 1965)?.era, '원')
  })
})

describe('시대별 가격 카드', () => {
  test('카드마다 두 해 값과 자료 줄이 있다', () => {
    for (const it of PRICE_ITEMS) {
      assert.equal(Object.keys(it.prices).length, 2, it.name)
      assert.ok(it.source.trim().length > 0, it.name)
    }
    assert.equal(new Set(PRICE_ITEMS.map(p => p.id)).size, PRICE_ITEMS.length)
  })
  test('사립대 등록금: 도구 CPI로 계산한 실질 변동 = 원자료의 -21.9%', () => {
    const it = PRICE_ITEMS.find(p => p.id === 'tuition')
    assert.ok(it)
    const c = priceCard(it)
    assert.ok(Math.abs((c.realChange - 1) * 100 - -21.9) < 0.05, String((c.realChange - 1) * 100))
    assert.equal(fmtRealPct(c.realChange), '-22%')
  })
  test('짜장면: 1970년 100원 → 2023년 6,361원(한국물가정보), 물가로만 올랐다면 약 2,405원', () => {
    const it = PRICE_ITEMS.find(p => p.id === 'jjajang')
    assert.ok(it)
    const c = priceCard(it)
    assert.equal(c.firstYear, 1970)
    assert.equal(c.firstPrice, 100)
    assert.equal(Math.round(c.firstAtLastYear), 2_405)               // 100 × 111.59 / 4.64
    assert.equal(fmtRealPct(c.realChange), '+164%')
  })
})

describe('표기', () => {
  test('fmtMoney — 1억 미만 전체 숫자, 억·조는 0을 붙이지 않는 한 자리', () => {
    assert.equal(fmtMoney(267_045), '267,045')
    assert.equal(fmtMoney(110_000_000), '1.1억')
    assert.equal(fmtMoney(1_000_000_000), '10억')
    assert.equal(fmtMoney(12_345_000_000), '123억')
    assert.equal(fmtMoney(999_950_000_000), '1조')
    assert.equal(fmtMoney(1_250_000_000_000), '1.3조')
  })
  test('fmtCardWon — 100만 이상은 만 단위', () => {
    assert.equal(fmtCardWon(2_577), '2,577')
    assert.equal(fmtCardWon(10_226_431), '1,023만')
  })
})

describe('저장 형식', () => {
  test('localStorage 키는 그대로(개명하면 저장한 입력이 사라진다)', () => {
    const src = readFileSync(new URL('../app/tools/finance/historical-money/HistoricalMoneyClient.tsx', import.meta.url), 'utf8')
    assert.match(src, /const STORAGE_KEY = 'youtil_hist_money_v1'/)
  })
})
