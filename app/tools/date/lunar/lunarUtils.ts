/* 양력 ↔ 음력 변환기 — 결과 공유(2026-12, lib/shareSpec). 변환·간지는 lib/krLunar(한국천문연구원 기준 단일 소스).
   ─ 링크 ?c=s&d=2026-12-04 (양력 → 음력) · ?c=l&d=2027-03-15&leap=1 (음력 윤달 → 양력).
     d는 계산에 쓴 날짜 그대로(음력 30일이 없는 달은 화면이 29일로 바꿔 계산하므로 링크에도 29일) — 없는 날짜면 null.
   ─ 카드에는 한글 간지만(한자는 미리보기 그림 글꼴에 없다). 오늘 기준의 '앞으로 10년' 목록은 담지 않는다(여는 날에 따라 바뀜). */
import type { QuickAnswerSpec } from '@/lib/quickAnswer'
import {
  LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR, WEEKDAYS_KO, leapMonth, lunarToSolar, solarToLunar,
  dayGanji, monthGanji, weekdayOf, yearGanji, yearZodiac, type LunarDate, type SolarDate,
} from '@/lib/krLunar'
import { pickParam, type ShareSpec } from '@/lib/shareSpec'
import { todayStr } from '@/lib/date'

export type LunarDir = 's2l' | 'l2s'
export interface LunarShareInput { dir: LunarDir; y: number; m: number; d: number; leap: boolean }

const pad = (n: number) => String(n).padStart(2, '0')

export function lunarShareInput(p: URLSearchParams): LunarShareInput | null {
  const c = pickParam(p, 'c', ['s', 'l'] as const)
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.get('d') ?? '')
  if (!c || !m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (y < LUNAR_FIRST_YEAR || y > LUNAR_LAST_YEAR) return null
  if (c === 's') return solarToLunar(y, mo, d) ? { dir: 's2l', y, m: mo, d, leap: false } : null
  const leap = p.get('leap') === '1' && leapMonth(y) === mo
  return lunarToSolar(y, mo, d, leap) ? { dir: 'l2s', y, m: mo, d, leap } : null
}

/** 변환 결과(양력·음력 쌍) — 없는 날짜·범위 밖이면 null */
export function lunarPair(i: LunarShareInput): { solar: SolarDate; lunar: LunarDate } | null {
  if (i.dir === 's2l') {
    const lunar = solarToLunar(i.y, i.m, i.d)
    return lunar ? { solar: { y: i.y, m: i.m, d: i.d }, lunar } : null
  }
  const solar = lunarToSolar(i.y, i.m, i.d, i.leap)
  return solar ? { solar, lunar: { y: i.y, m: i.m, d: i.d, isLeap: i.leap } } : null
}

const solarText = (s: SolarDate) => `${s.y}년 ${s.m}월 ${s.d}일`
const lunarText = (l: LunarDate) => `${l.y}년 ${l.isLeap ? '윤' : ''}${l.m}월 ${l.d}일`

export function lunarShare(i: LunarShareInput): ShareSpec | null {
  const pair = lunarPair(i)
  if (!pair) return null
  const { solar, lunar } = pair
  const wd = `${WEEKDAYS_KO[weekdayOf(solar.y, solar.m, solar.d)]}요일`
  const ganji = `${yearGanji(lunar.y).hangul}년 · ${monthGanji(lunar.y, lunar.m).hangul}월 · ${dayGanji(solar.y, solar.m, solar.d).hangul}일`
  const s2l = i.dir === 's2l'
  const from = s2l ? `양력 ${solarText(solar)}` : `음력 ${lunarText(lunar)}`
  const to = s2l ? `음력 ${lunarText(lunar)}` : `양력 ${solarText(solar)}`
  return {
    card: {
      tool: '양력 음력 변환기',
      context: s2l ? `${from} (${wd})` : from,
      label: s2l ? '음력으로는' : '양력으로는',
      value: s2l ? lunarText(lunar) : solarText(solar),
      lines: [
        { label: '요일', value: wd },
        { label: '띠', value: `${yearZodiac(lunar.y)}띠` },
        { label: '세차·월건·일진', value: ganji },
      ],
      basis: '한국천문연구원 음양력 자료 기준',
    },
    params: { c: s2l ? 's' : 'l', d: `${i.y}-${pad(i.m)}-${pad(i.d)}`, leap: !s2l && i.leap ? 1 : undefined },
    text: `${from}은 ${to} (${wd})`,
  }
}

/* ─── 한 줄 답(2026-12, lib/quickAnswer) — 해설 맨 위 상자와 홈 '요즘 많이 찾는 계산기' 한 줄이 같이 쓴다. 숫자는 계산기와 같은 함수로 ─── */
/** today(YYYY-MM-DD, 빌드 날짜)에서 아직 오지 않은 설날부터 두 해 — 연도를 밝혀 적어 페이지를 다시 그리기 전에도 틀리지 않는다 */
export function lunarQuickAnswer(today: string = todayStr()): QuickAnswerSpec {
  const [ty, tm, td] = today.split('-').map(Number)
  let y = Math.min(ty, LUNAR_LAST_YEAR - 1)
  const first = lunarToSolar(y, 1, 1, false)
  if (first && y === ty && (first.m < tm || (first.m === tm && first.d < td))) y = Math.min(y + 1, LUNAR_LAST_YEAR - 1)
  const a = lunarToSolar(y, 1, 1, false)
  const b = lunarToSolar(y + 1, 1, 1, false)
  if (!a || !b) throw new Error('lunarQuickAnswer: 범위 밖')
  const md = (s: SolarDate) => `${s.m}월 ${s.d}일(${WEEKDAYS_KO[weekdayOf(s.y, s.m, s.d)]})`
  const first2 = `${a.y}년은 양력 ${md(a)}`
  return {
    q: '음력 날짜는 양력으로 며칠일까?',
    a: `해마다 달라져요. 같은 음력 1월 1일(설날)도 ${first2}, ${b.y}년은 ${md(b)}이에요. 음력 생일·제사도 해마다 이렇게 다시 찾아야 합니다.`,
    em: first2,
    short: `설날 ${a.y}년 ${a.m}월 ${a.d}일 · ${b.y}년 ${b.m}월 ${b.d}일`,
    note: '한국천문연구원 음양력 자료 기준',
  }
}
