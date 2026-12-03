/* ──────────────────────────────────────────────────────
   music/vocal-range/vocalData.ts
   음역대 분류 + 한국 인기 곡 음역 데이터
   ※ 본 데이터는 일반 참고용 (개체차·곡 버전·라이브 키 등 변동)
   ────────────────────────────────────────────────────── */

import { noteNameToMidi } from './noteUtils'

export interface VocalRange {
  id: string
  name: string
  shortName: string
  low: string
  high: string
  midiLow: number
  midiHigh: number
  desc: string
  color: string
  gender: 'male' | 'female' | 'any'
}

const mk = (id: string, name: string, shortName: string, low: string, high: string,
            desc: string, color: string, gender: VocalRange['gender']): VocalRange => ({
  id, name, shortName, low, high,
  midiLow: noteNameToMidi(low), midiHigh: noteNameToMidi(high),
  desc, color, gender,
})

/* 클래식 성악 교재의 관행 범위. 대중가수에게는 공인된 성부 분류가 없어 가수 예시는 두지 않는다(2026-12).
   알토(G3~G5, 합창 파트 이름)는 독창 성부 콘트랄토(F3~F5)와 2반음 차이로 겹쳐 뺐다 — 예전 측정 기록의 'alto'는 LEGACY_CLASS_NAMES로 이름만 보여 준다.
   여성 행(소프라노 C4~C6 등)은 두성까지 포함한 범위라, 화면은 가성 최고음을 쟀으면 여성 기준 분류에 그 값을 쓴다 */
export const VOCAL_RANGES: VocalRange[] = [
  mk('bass',         '베이스',     'Bass',   'E2', 'E4', '남성 가장 낮은 음역',   'var(--cyan-600)', 'male'),
  mk('baritone',     '바리톤',     'Baritone', 'G2', 'G4', '남성 중간 음역',         'var(--emerald-600)', 'male'),
  mk('tenor',        '테너',       'Tenor',   'C3', 'C5', '남성 높은 음역',          'var(--yellow-700)', 'male'),
  mk('countertenor', '카운터테너', 'Countertenor', 'E3', 'E5', '남성 매우 높은 음역', 'var(--orange-600)', 'male'),
  mk('contralto',    '콘트랄토',   'Contralto', 'F3', 'F5', '여성 가장 낮은 음역',   'var(--purple-600)', 'female'),
  mk('mezzo',        '메조소프라노', 'Mezzo',   'A3', 'A5', '여성 중상 음역',         'var(--red-600)', 'female'),
  mk('soprano',      '소프라노',   'Soprano', 'C4', 'C6', '여성 높은 음역',          'var(--pink-600)', 'female'),
]

/** 지금 기준표에서 뺀 분류 — 예전에 저장한 측정 기록(classId)의 이름 표시용 */
export const LEGACY_CLASS_NAMES: Record<string, string> = { alto: '알토' }

/* ─── 한국 인기 곡 음역 (참고 데이터) ───
   곡 음역(최저·최고음)은 손으로 정리한 참고값이고 곡마다 출처가 없다 — 화면·가이드에 '참고값'으로 밝힌다.
   2026-12 곡·가수 확인(벅스·멜론·지니 곡 정보):
   - 「그땐 그랬지」: 이문세 → 카니발(벅스 track 91275 · 멜론 songId 91275, 두 곳 일치)
   - 뺀 곡: 「Lay Back」–이수(벅스·지니는 케이윌 곡), 「잘 가요 내 사랑」–거미(멜론·벅스는 에이트 곡), 「예아」–윤하(곡을 찾지 못함),
     「Lost」–박효신(곡·가수는 벅스·지니로 확인. 다만 저장된 최고음 A4가, 이 곡을 3옥타브 도#(C#5) 곡으로 올린 나무위키 고음 노래 목록
     — 검색 요약으로만 봤고 원문은 열지 못함 — 과 맞지 않는데 바로잡을 출처가 하나뿐이라 뺐다) */
export interface SongData {
  title: string
  artist: string
  lowest: string   // 노래 최저음
  highest: string  // 노래 최고음
  rangeText: string
  difficulty: '하' | '중' | '중상' | '상' | '최상'
  genre: string
}

export const KOREAN_SONGS: SongData[] = [
  // 발라드
  { title: '벚꽃엔딩',           artist: '버스커버스커',  lowest: 'D3',  highest: 'A4',  rangeText: '19반음', difficulty: '하',   genre: '발라드' },
  { title: '너의 의미',          artist: '아이유',        lowest: 'A3',  highest: 'D5',  rangeText: '17반음', difficulty: '하',   genre: '발라드' },
  { title: '봄봄봄',             artist: '로이킴',        lowest: 'B2',  highest: 'F#4', rangeText: '19반음', difficulty: '하',   genre: '발라드' },
  { title: '소주 한 잔',          artist: '임창정',        lowest: 'F#2', highest: 'B4',  rangeText: '29반음', difficulty: '중상', genre: '발라드' },
  { title: '눈의 꽃',            artist: '박효신',        lowest: 'B2',  highest: 'A4',  rangeText: '22반음', difficulty: '중',   genre: '발라드' },
  { title: '밤편지',             artist: '아이유',        lowest: 'A#3', highest: 'C5',  rangeText: '14반음', difficulty: '중',   genre: '발라드' },
  { title: '좋은 날',            artist: '아이유',        lowest: 'A3',  highest: 'F#5', rangeText: '21반음', difficulty: '상',   genre: '발라드' },
  { title: 'Lilac',              artist: '아이유',        lowest: 'F#3', highest: 'D5',  rangeText: '20반음', difficulty: '중상', genre: '발라드' },
  { title: '야생화',             artist: '박효신',        lowest: 'B2',  highest: 'B4',  rangeText: '24반음', difficulty: '중상', genre: '발라드' },
  { title: '겨울잠',             artist: '아이유',        lowest: 'A3',  highest: 'C#5', rangeText: '16반음', difficulty: '중',   genre: '발라드' },
  { title: '서른 즈음에',        artist: '김광석',        lowest: 'A2',  highest: 'F#4', rangeText: '21반음', difficulty: '중',   genre: '발라드' },
  { title: '그땐 그랬지',         artist: '카니발',        lowest: 'B2',  highest: 'F#4', rangeText: '19반음', difficulty: '중',   genre: '발라드' },
  // 댄스/팝
  { title: '거짓말',             artist: '빅뱅',          lowest: 'A2',  highest: 'A4',  rangeText: '24반음', difficulty: '중',   genre: '댄스' },
  { title: 'Dynamite',           artist: '방탄소년단',    lowest: 'C3',  highest: 'C5',  rangeText: '24반음', difficulty: '중상', genre: '팝' },
  { title: 'Butter',             artist: '방탄소년단',    lowest: 'A2',  highest: 'A4',  rangeText: '24반음', difficulty: '중',   genre: '팝' },
  { title: 'Spring Day',         artist: '방탄소년단',    lowest: 'F#3', highest: 'A4',  rangeText: '15반음', difficulty: '중',   genre: '발라드' },
  { title: 'NEXT LEVEL',         artist: '에스파',        lowest: 'A3',  highest: 'E5',  rangeText: '19반음', difficulty: '중상', genre: '댄스' },
  { title: 'Blueming',           artist: '아이유',        lowest: 'F#3', highest: 'F#5', rangeText: '24반음', difficulty: '중상', genre: '팝' },
  // 락/올드팝
  { title: '말하는 대로',         artist: '유재석·이적',   lowest: 'A2',  highest: 'F#4', rangeText: '21반음', difficulty: '중',   genre: '발라드' },
  { title: '걱정말아요 그대',     artist: '이적',          lowest: 'A2',  highest: 'F4',  rangeText: '20반음', difficulty: '중',   genre: '발라드' },
  { title: '서울의 달',          artist: '김건모',        lowest: 'A2',  highest: 'E4',  rangeText: '19반음', difficulty: '중',   genre: '발라드' },
  // 고난도
  { title: 'Tears',              artist: '소찬휘',        lowest: 'B3',  highest: 'G5',  rangeText: '20반음', difficulty: '최상', genre: '록발라드' },
  { title: '다시 사랑한다 말할까', artist: '김동률',        lowest: 'A2',  highest: 'F#4', rangeText: '21반음', difficulty: '중',   genre: '발라드' },
  // 트로트·그 외
  { title: '아무노래',           artist: '지코',          lowest: 'C3',  highest: 'A4',  rangeText: '21반음', difficulty: '중',   genre: '힙합' },
  { title: '강남스타일',          artist: '싸이',          lowest: 'B2',  highest: 'B4',  rangeText: '24반음', difficulty: '중',   genre: '댄스' },
  { title: '안녕',               artist: '폴킴',          lowest: 'B2',  highest: 'G#4', rangeText: '21반음', difficulty: '중',   genre: '발라드' },
  { title: '모든 날, 모든 순간',   artist: '폴킴',          lowest: 'C3',  highest: 'A4',  rangeText: '21반음', difficulty: '중',   genre: '발라드' },
  { title: '취중진담',            artist: '김동률',        lowest: 'A2',  highest: 'G4',  rangeText: '22반음', difficulty: '중상', genre: '발라드' },
  { title: '나는 나비',           artist: 'YB',            lowest: 'C3',  highest: 'A4',  rangeText: '21반음', difficulty: '중',   genre: '록' },
  { title: '잔소리',              artist: '아이유·임슬옹', lowest: 'A3',  highest: 'C5',  rangeText: '15반음', difficulty: '하',   genre: '발라드' },
  { title: '너에게',              artist: '서태지와아이들', lowest: 'B2', highest: 'F#4', rangeText: '19반음', difficulty: '중',   genre: '댄스' },
  { title: '사건의 지평선',        artist: '윤하',          lowest: 'F#3', highest: 'D5',  rangeText: '20반음', difficulty: '중상', genre: '록' },
]

/* ─── 노래 매칭 ─── */
export interface SongMatch extends SongData {
  songLowMidi: number
  songHighMidi: number
  fitsExact: boolean
  bestKeyShift: number  // -6 ~ +6 (곡 전체를 옮길 반음 수, 들어맞는 가장 작은 값)
  /** 키를 맞춘 뒤 곡 최고음이 내 최고음보다 몇 반음 낮은지 — 0이면 최고음까지 꽉 찬다 */
  headroom: number
}

/** 여유(headroom) 묶음 — 1~3반음(고음을 쓰면서 여유) → 4반음 이상(편하지만 낮게 머묾) → 0(내 최고음까지 꽉 참) */
export function headroomTier(headroom: number): 0 | 1 | 2 {
  if (headroom >= 1 && headroom <= 3) return 0
  return headroom >= 4 ? 1 : 2
}

/** 음역 안에 들어오는 곡 — 키 ±6 안에서 맞춰 본다.
 *  순서: 여유 묶음(headroomTier) → (4반음 이상 묶음 안에서는 여유가 작은 곡 먼저) → 키 변경이 작은 곡 → 제목 */
export function matchSongs(userLowMidi: number, userHighMidi: number, limit: number = 12): SongMatch[] {
  const out: SongMatch[] = []
  for (const song of KOREAN_SONGS) {
    const songLow = noteNameToMidi(song.lowest)
    const songHigh = noteNameToMidi(song.highest)
    // 키 이동 0, −1, +1, −2, +2 … ±6 순서로 시도 — 들어맞는 가장 작은 이동(같으면 내리는 쪽)
    let shift: number | null = null
    for (let k = 0; k <= 6 && shift === null; k++) {
      for (const s of k === 0 ? [0] : [-k, k]) {
        if (userLowMidi <= songLow + s && userHighMidi >= songHigh + s) { shift = s; break }
      }
    }
    if (shift === null) continue
    out.push({
      ...song,
      songLowMidi: songLow,
      songHighMidi: songHigh,
      fitsExact: shift === 0,
      bestKeyShift: shift,
      headroom: userHighMidi - (songHigh + shift),
    })
  }
  return out
    .sort((a, b) => {
      const ta = headroomTier(a.headroom), tb = headroomTier(b.headroom)
      if (ta !== tb) return ta - tb
      if (ta === 1 && a.headroom !== b.headroom) return a.headroom - b.headroom
      const sa = Math.abs(a.bestKeyShift), sb = Math.abs(b.bestKeyShift)
      if (sa !== sb) return sa - sb
      return a.title.localeCompare(b.title, 'ko')
    })
    .slice(0, limit)
}

/* ─── 음역대 자동 분류 ─── */
/* 성별을 지정하면 해당 성별 분류만 후보로 비교 — 미지정 시 남녀 분류가 섞여
   흔한 여성 진성 음역(A3~C5 등)이 남성 분류(카운터테너)로 잡히는 문제가 있어 UI는 성별별 결과를 함께 보여줌 */
export type VocalGender = 'male' | 'female'

export function classifyVocalRange(lowMidi: number, highMidi: number, gender?: VocalGender): VocalRange | null {
  const midPoint = (lowMidi + highMidi) / 2
  let best: VocalRange | null = null
  let bestDist = Infinity
  for (const range of VOCAL_RANGES) {
    if (gender && range.gender !== gender && range.gender !== 'any') continue
    const rangeMid = (range.midiLow + range.midiHigh) / 2
    const dist = Math.abs(rangeMid - midPoint)
    if (dist < bestDist) {
      best = range
      bestDist = dist
    }
  }
  return best
}
