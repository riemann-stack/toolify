// ─────────────────────────────────────────────
// 가족 호칭 계산기 — 데이터·계산 (순수 함수, 노드 검산 가능)
//  기준: 국립국어원 『표준 언어 예절』(2011) 호칭어·지칭어,
//        국립국어원 『우리, 뭐라고 부를까요?』(2020) 안내 — 시조부모(할아버님·할머님, 오늘날 할아버지·할머니도),
//          며느리 「(새)아가」·사위 「○ 서방」, 조카며느리(아가·새아가 또는 ○○ 씨)·조카사위(○ 서방),
//        국립국어원 새 국어 소식 「표준 화법 — 사돈 사이」(2005-11 같은 항렬, 2006-01 아래 항렬):
//          형제자매 배우자의 부모 = 「사장어른」(한 항렬 위), 아래 항렬·형제자매 배우자의 형제자매 =
//          「사돈」(미혼이면 사돈도령·사돈총각 / 사돈아가씨·사돈처녀),
//        국립국어원 온라인가나다 — 「형수」 풀이(사촌 형수·이종 형수처럼 촌수를 붙여 이른다),
//          처외삼촌(호칭은 규범으로 정한 것이 없어 가족 안에서 정해 씀),
//        국립국어원 『새국어생활』 2018 「가족 간의 언어 예절」 — 조카며느리가 남편의 큰·작은아버지·고모를
//          큰아버님·작은아버님·고모님이라 부르는 예,
//        민법 §770~§777 촌수·친족 범위.
//  원칙: 호칭어(부를 때)와 지칭어(남에게 말할 때)를 구분해 담는다. 근거가 없는 경로는 전이 표에 두지 않아
//        버튼이 꺼진다(지어내지 않는다). 따로 정한 호칭이 없는 관계는 note에 그 사실과 흔한 말을 밝힌다.
//  2026-12-09: 시가·처가 윗대와 조카, 조카며느리·손자며느리, 사촌의 배우자, 사장어른·사돈총각,
//              이모할머니를 더하고 호칭으로 찾기(searchKin)·화면 폭에 맞는 가계도 배치(treeLayout)를 붙였다.
// ─────────────────────────────────────────────
import type { QuickAnswerSpec } from '@/lib/quickAnswer'

export type Gender = 'male' | 'female'
export type StepId = 'F' | 'M' | 'OB' | 'OS' | 'YB' | 'YS' | 'S' | 'D' | 'H' | 'W'

export const STEPS: { id: StepId; label: string; short: string }[] = [
  { id: 'F',  label: '아버지',   short: '부' },
  { id: 'M',  label: '어머니',   short: '모' },
  { id: 'OB', label: '형·오빠',  short: '형·오빠' },
  { id: 'OS', label: '누나·언니', short: '누나·언니' },
  { id: 'YB', label: '남동생',   short: '남동생' },
  { id: 'YS', label: '여동생',   short: '여동생' },
  { id: 'S',  label: '아들',     short: '아들' },
  { id: 'D',  label: '딸',       short: '딸' },
  { id: 'H',  label: '남편',     short: '남편' },
  { id: 'W',  label: '아내',     short: '아내' },
]

/** 친족 종류 — 민법 §777 판정용 */
export type KinKind = 'blood' | 'affinal' | 'spouse' | 'none'

/** 화자 성별에 따라 갈리는 말 */
export type ByGender = string | { male: string; female: string }

export interface KinNode {
  id: string
  /** 관계명 — 괄호 앞부분이 가계도 칸 이름이 된다(short가 없을 때) */
  label: string
  /** 가계도 칸에 쓸 짧은 지칭 — 화자 성별에 따라 다르거나 label이 길 때 */
  short?: ByGender
  /** 호칭어 — 부를 때. 화자 성별에 따라 다르면 객체 */
  call: ByGender
  /** 지칭어 — 남에게 말할 때 (호칭어와 같으면 생략) */
  ref?: string
  hanja?: string
  /** 촌수 — 혈족은 혈연 촌수, 인척은 배우자·혈족 기준 촌수(민법 §771), 배우자·사돈은 null */
  chon: number | null
  kind: KinKind
  /** 세대 차 (+1 부모 세대) — 어느 경로로 와도 같다(tests/kinship.test.mts가 가계도 배치와 맞춰 본다) */
  generation: number
  group: '직계' | '친가' | '외가' | '형제·자매' | '자녀·손' | '시가' | '처가' | '사돈'
  /** 그 사람이 나를 부르는 말 */
  reverse: ByGender
  /** 나이에 따라 호칭이 갈리는 경우 — basis가 있으면 '사촌이 나보다 위면 …' 꼴 */
  ageVariant?: { older: ByGender; younger: ByGender; basis?: string }
  /** 호칭으로 찾기 결과에 보일 관계 설명 — 없으면 가장 짧은 경로로 만든다 */
  desc?: string
  note?: string
}

const N = (n: KinNode) => n

/* 국립국어원 안내 문구 — 여러 관계가 같이 쓴다 */
const AGREE = '호칭·지칭은 규범으로 정한 것이 아니어서 가족 안에서 정해 써도 된다는 것이 국립국어원 안내입니다.'

export const NODES: Record<string, KinNode> = {
  me: N({ id: 'me', label: '나', call: '—', chon: 0, kind: 'blood', generation: 0, group: '직계', reverse: '—' }),

  /* ── 직계 존속 ── */
  father: N({ id: 'father', label: '아버지', call: '아버지', ref: '아버지(부친)', hanja: '父', chon: 1, kind: 'blood', generation: 1, group: '직계', reverse: { male: '아들 (이름)', female: '딸 (이름)' } }),
  mother: N({ id: 'mother', label: '어머니', call: '어머니', ref: '어머니(모친)', hanja: '母', chon: 1, kind: 'blood', generation: 1, group: '직계', reverse: { male: '아들 (이름)', female: '딸 (이름)' } }),
  gfP: N({ id: 'gfP', label: '할아버지', call: '할아버지', ref: '할아버지(조부)', hanja: '祖父', chon: 2, kind: 'blood', generation: 2, group: '친가', reverse: '손주 (이름)' }),
  gmP: N({ id: 'gmP', label: '할머니', call: '할머니', ref: '할머니(조모)', hanja: '祖母', chon: 2, kind: 'blood', generation: 2, group: '친가', reverse: '손주 (이름)' }),
  gfM: N({ id: 'gfM', label: '외할아버지', call: '외할아버지', ref: '외할아버지(외조부)', hanja: '外祖父', chon: 2, kind: 'blood', generation: 2, group: '외가', reverse: '손주 (이름)', note: '「외-」를 빼고 그냥 할아버지로 불러도 표준입니다(표준 언어 예절 2011부터 허용).' }),
  gmM: N({ id: 'gmM', label: '외할머니', call: '외할머니', ref: '외할머니(외조모)', hanja: '外祖母', chon: 2, kind: 'blood', generation: 2, group: '외가', reverse: '손주 (이름)', note: '「외-」를 빼고 그냥 할머니로 불러도 표준입니다(표준 언어 예절 2011부터 허용).' }),
  ggfP: N({ id: 'ggfP', label: '증조할아버지', desc: '할아버지의 아버지', call: '증조할아버지', ref: '증조부', hanja: '曾祖父', chon: 3, kind: 'blood', generation: 3, group: '친가', reverse: '증손주 (이름)' }),
  ggmP: N({ id: 'ggmP', label: '증조할머니', desc: '할아버지의 어머니', call: '증조할머니', ref: '증조모', hanja: '曾祖母', chon: 3, kind: 'blood', generation: 3, group: '친가', reverse: '증손주 (이름)' }),
  ggfM: N({ id: 'ggfM', label: '외증조할아버지', desc: '외할아버지의 아버지', call: '외증조할아버지', ref: '외증조부', chon: 3, kind: 'blood', generation: 3, group: '외가', reverse: '증손주 (이름)' }),
  ggmM: N({ id: 'ggmM', label: '외증조할머니', desc: '외할아버지의 어머니', call: '외증조할머니', ref: '외증조모', chon: 3, kind: 'blood', generation: 3, group: '외가', reverse: '증손주 (이름)' }),
  gggfP: N({ id: 'gggfP', label: '고조할아버지', desc: '증조할아버지의 아버지', call: '고조할아버지', ref: '고조부', hanja: '高祖父', chon: 4, kind: 'blood', generation: 4, group: '친가', reverse: '현손 (이름)' }),
  imoHalmP: N({ id: 'imoHalmP', label: '이모할머니', desc: '할머니의 언니·여동생', call: '이모할머니', ref: '이모할머니 — 아버지의 이모', chon: 4, kind: 'blood', generation: 2, group: '친가', reverse: '이름 (언니·동생의 손주)', note: '할머니의 언니·여동생. 아버지에게 이모라서 흔히 「이모할머니」라 부릅니다.' }),
  imoHalmM: N({ id: 'imoHalmM', label: '이모할머니', desc: '외할머니의 언니·여동생', call: '이모할머니', ref: '이모할머니 — 어머니의 이모', chon: 4, kind: 'blood', generation: 2, group: '외가', reverse: '이름 (언니·동생의 손주)', note: '외할머니의 언니·여동생. 어머니에게 이모라서 흔히 「이모할머니」라 부릅니다.' }),

  /* ── 형제·자매 ── */
  obro: N({ id: 'obro', label: '형·오빠', short: { male: '형', female: '오빠' }, call: { male: '형', female: '오빠' }, ref: '형/오빠', chon: 2, kind: 'blood', generation: 0, group: '형제·자매', reverse: '동생 (이름)' }),
  osis: N({ id: 'osis', label: '누나·언니', short: { male: '누나', female: '언니' }, call: { male: '누나', female: '언니' }, ref: '누나/언니', chon: 2, kind: 'blood', generation: 0, group: '형제·자매', reverse: '동생 (이름)' }),
  ybro: N({ id: 'ybro', label: '남동생', call: '이름 (동생)', ref: '(남)동생', chon: 2, kind: 'blood', generation: 0, group: '형제·자매', reverse: { male: '형', female: '누나' } }),
  ysis: N({ id: 'ysis', label: '여동생', call: '이름 (동생)', ref: '(여)동생', chon: 2, kind: 'blood', generation: 0, group: '형제·자매', reverse: { male: '오빠', female: '언니' } }),
  obroW: N({ id: 'obroW', label: '형·오빠의 아내', short: { male: '형수', female: '올케' }, call: { male: '형수님', female: '(새)언니' }, ref: '형수/올케', hanja: '兄嫂', chon: 2, kind: 'affinal', generation: 0, group: '형제·자매', reverse: { male: '도련님→이름', female: '아가씨→이름' }, note: '여성 화자의 지칭은 「올케(언니)」.' }),
  ybroW: N({ id: 'ybroW', label: '남동생의 아내', short: { male: '제수', female: '올케' }, call: { male: '제수씨', female: '올케' }, ref: '제수/계수/올케', chon: 2, kind: 'affinal', generation: 0, group: '형제·자매', reverse: { male: '아주버님', female: '형님' } }),
  osisH: N({ id: 'osisH', label: '누나·언니의 남편', short: { male: '매형', female: '형부' }, call: { male: '매형', female: '형부' }, ref: '매형(자형·매부)/형부', chon: 2, kind: 'affinal', generation: 0, group: '형제·자매', reverse: '처남/처제 (이름)' }),
  ysisH: N({ id: 'ysisH', label: '여동생의 남편', short: { male: '매제', female: '제부' }, call: { male: '매제', female: '제부' }, ref: '매제(매부)/제부', chon: 2, kind: 'affinal', generation: 0, group: '형제·자매', reverse: { male: '형님(연상)·처남', female: '처형' } }),

  /* ── 친가 3~6촌 ── */
  uncleO: N({ id: 'uncleO', label: '큰아버지', call: '큰아버지', ref: '큰아버지 — 맏형이면 백부(伯父)', chon: 3, kind: 'blood', generation: 1, group: '친가', reverse: '조카 (이름)', note: '「백부」는 아버지의 맏형만 이르는 지칭어로, 호칭으로는 쓰지 않습니다. 형이 여럿이면 첫째·둘째 큰아버지로 구분합니다.' }),
  uncleOW: N({ id: 'uncleOW', label: '큰어머니', call: '큰어머니', ref: '큰어머니 — 맏형의 아내면 백모(伯母)', chon: 3, kind: 'affinal', generation: 1, group: '친가', reverse: '조카 (이름)', note: '「백모」는 아버지 맏형의 아내만 이르는 지칭어로, 호칭으로는 쓰지 않습니다.' }),
  uncleY: N({ id: 'uncleY', label: '작은아버지', call: '작은아버지', ref: '숙부', hanja: '叔父', chon: 3, kind: 'blood', generation: 1, group: '친가', reverse: '조카 (이름)', note: '「삼촌」·「아저씨」도 기혼·미혼과 관계없이 표준 호칭입니다(표준 언어 예절 2011). 관용적으로는 미혼이면 삼촌이 우세합니다.' }),
  uncleYW: N({ id: 'uncleYW', label: '작은어머니', call: '작은어머니', ref: '숙모', hanja: '叔母', chon: 3, kind: 'affinal', generation: 1, group: '친가', reverse: '조카 (이름)' }),
  auntP: N({ id: 'auntP', label: '고모', call: '고모', ref: '고모', hanja: '姑母', chon: 3, kind: 'blood', generation: 1, group: '친가', reverse: '조카 (이름)' }),
  auntPH: N({ id: 'auntPH', label: '고모부', call: '고모부', ref: '고모부', hanja: '姑母夫', chon: 3, kind: 'affinal', generation: 1, group: '친가', reverse: '처조카 (이름)' }),
  cousinP: N({ id: 'cousinP', label: '사촌 (친가·남)', call: '사촌', ref: '사촌 형제(종형제)', hanja: '從兄弟', chon: 4, kind: 'blood', generation: 0, group: '친가', reverse: '사촌 (나이에 따라)', ageVariant: { older: '사촌 형/오빠', younger: '이름 (사촌 동생)' } }),
  cousinPf: N({ id: 'cousinPf', label: '사촌 (친가·여)', call: '사촌', ref: '사촌 자매(종자매)', chon: 4, kind: 'blood', generation: 0, group: '친가', reverse: '사촌 (나이에 따라)', ageVariant: { older: '사촌 누나/언니', younger: '이름 (사촌 동생)' } }),
  cousinPk: N({ id: 'cousinPk', label: '고종사촌 (남)', call: '고종사촌', ref: '고종사촌(내종형제)', chon: 4, kind: 'blood', generation: 0, group: '친가', reverse: '외사촌 (나이에 따라)', ageVariant: { older: '(고종사촌) 형/오빠', younger: '이름' }, note: '고모의 자녀. 상대에게 나는 외사촌입니다.' }),
  cousinPkf: N({ id: 'cousinPkf', label: '고종사촌 (여)', call: '고종사촌', ref: '고종사촌(내종자매)', chon: 4, kind: 'blood', generation: 0, group: '친가', reverse: '외사촌 (나이에 따라)', ageVariant: { older: '(고종사촌) 누나/언니', younger: '이름' } }),
  cousinPW: N({ id: 'cousinPW', label: '사촌 형제의 아내', short: { male: '사촌 형수', female: '사촌 올케' }, call: { male: '형수님·제수씨', female: '(새)언니·올케' }, ref: '사촌 형수·제수 / 사촌 올케 (고종이면 고종 형수)', chon: 4, kind: 'affinal', generation: 0, group: '친가', reverse: { male: '아주버님·도련님 (남편의 사촌)', female: '형님·아가씨 (남편의 사촌)' }, ageVariant: { basis: '사촌이', older: { male: '형수님', female: '(새)언니' }, younger: { male: '제수씨', female: '올케' } }, desc: '사촌·고종사촌 형제의 아내', note: '친형제의 아내와 같은 말로 부르고, 남에게 말할 때는 「사촌 형수」·「고종 형수」처럼 촌수를 붙입니다(국립국어원 온라인가나다 「형수」 풀이).' }),
  cousinPH: N({ id: 'cousinPH', label: '사촌 자매의 남편', short: { male: '사촌 매형', female: '사촌 형부' }, call: { male: '매형·매제', female: '형부·제부' }, ref: '사촌 매형·매제 / 사촌 형부·제부', chon: 4, kind: 'affinal', generation: 0, group: '친가', reverse: { male: '처남 (아내의 사촌)', female: '처형·처제 (아내의 사촌)' }, ageVariant: { basis: '사촌이', older: { male: '매형', female: '형부' }, younger: { male: '매제', female: '제부' } }, desc: '사촌·고종사촌 자매의 남편', note: '친자매의 남편과 같은 말로 부르고, 남에게 말할 때는 「사촌 매형」처럼 촌수를 붙입니다.' }),
  jongjoO: N({ id: 'jongjoO', label: '큰할아버지', desc: '할아버지의 형', call: '큰할아버지', ref: '종조부', hanja: '從祖父', chon: 4, kind: 'blood', generation: 2, group: '친가', reverse: '종손 (이름)', note: '할아버지의 형.' }),
  jongjoY: N({ id: 'jongjoY', label: '작은할아버지', desc: '할아버지의 남동생', call: '작은할아버지', ref: '종조부', hanja: '從祖父', chon: 4, kind: 'blood', generation: 2, group: '친가', reverse: '종손 (이름)', note: '할아버지의 남동생.' }),
  jongjoW: N({ id: 'jongjoW', label: '종조모', desc: '할아버지 형제의 아내', call: '큰할머니·작은할머니', ref: '종조모', chon: 4, kind: 'affinal', generation: 2, group: '친가', reverse: '종손 (이름)' }),
  daegomo: N({ id: 'daegomo', label: '대고모', desc: '할아버지의 누나·여동생', call: '대고모', ref: '대고모(왕고모)', hanja: '大姑母', chon: 4, kind: 'blood', generation: 2, group: '친가', reverse: '종손 (이름)', note: '할아버지의 누나·여동생(아버지의 고모). 관행적으로 「고모할머니」라고도 부릅니다.' }),
  dangsuk: N({ id: 'dangsuk', label: '당숙', desc: '아버지의 사촌 형제', call: '당숙 (아저씨)', ref: '당숙(종숙)', hanja: '堂叔', chon: 5, kind: 'blood', generation: 1, group: '친가', reverse: '당질 (이름)', note: '아버지의 사촌 형제.' }),
  dangsukW: N({ id: 'dangsukW', label: '당숙모', desc: '아버지 사촌 형제의 아내', call: '당숙모', ref: '당숙모(종숙모)', chon: 5, kind: 'affinal', generation: 1, group: '친가', reverse: '당질 (이름)' }),
  danggomo: N({ id: 'danggomo', label: '당고모', desc: '아버지의 사촌 자매', call: '당고모 (아주머니)', ref: '당고모(종고모)', chon: 5, kind: 'blood', generation: 1, group: '친가', reverse: '당질 (이름)', note: '아버지의 사촌 자매.' }),
  jaejong: N({ id: 'jaejong', label: '재종형제 (육촌·남)', desc: '아버지 사촌 형제의 아들 (육촌)', call: '육촌 (재종)', ref: '재종형제', hanja: '再從兄弟', chon: 6, kind: 'blood', generation: 0, group: '친가', reverse: '재종형제 (나이에 따라)', ageVariant: { older: '(육촌) 형/오빠', younger: '이름' } }),
  jaejongF: N({ id: 'jaejongF', label: '재종자매 (육촌·여)', desc: '아버지 사촌 형제의 딸 (육촌)', call: '육촌 (재종)', ref: '재종자매', chon: 6, kind: 'blood', generation: 0, group: '친가', reverse: '재종형제 (나이에 따라)', ageVariant: { older: '(육촌) 누나/언니', younger: '이름' } }),
  dangjil: N({ id: 'dangjil', label: '당질 (남)', desc: '사촌 형제의 아들', call: '이름 (당질)', ref: '당질(종질)', hanja: '堂姪', chon: 5, kind: 'blood', generation: -1, group: '친가', reverse: '당숙/당고모', note: '사촌 형제(남자 사촌)의 아들.' }),
  dangjilD: N({ id: 'dangjilD', label: '당질녀', desc: '사촌 형제의 딸', call: '이름 (당질녀)', ref: '당질녀', chon: 5, kind: 'blood', generation: -1, group: '친가', reverse: '당숙/당고모', note: '사촌 형제(남자 사촌)의 딸.' }),

  /* ── 외가 3~4촌 ── */
  uncleM: N({ id: 'uncleM', label: '외삼촌', call: '외삼촌', ref: '외숙(외삼촌)', hanja: '外叔', chon: 3, kind: 'blood', generation: 1, group: '외가', reverse: '조카 (이름)' }),
  uncleMW: N({ id: 'uncleMW', label: '외숙모', call: '외숙모', ref: '외숙모', chon: 3, kind: 'affinal', generation: 1, group: '외가', reverse: '조카 (이름)' }),
  auntM: N({ id: 'auntM', label: '이모', call: '이모', ref: '이모', hanja: '姨母', chon: 3, kind: 'blood', generation: 1, group: '외가', reverse: '조카 (이름)' }),
  auntMH: N({ id: 'auntMH', label: '이모부', call: '이모부', ref: '이모부', hanja: '姨母夫', chon: 3, kind: 'affinal', generation: 1, group: '외가', reverse: '처조카 (이름)' }),
  cousinM: N({ id: 'cousinM', label: '외사촌 (남)', call: '외사촌', ref: '외사촌(외종형제)', chon: 4, kind: 'blood', generation: 0, group: '외가', reverse: '고종사촌 (나이에 따라)', ageVariant: { older: '(외사촌) 형/오빠', younger: '이름' }, note: '외삼촌의 자녀. 상대에게 나는 고종사촌입니다.' }),
  cousinMf: N({ id: 'cousinMf', label: '외사촌 (여)', call: '외사촌', ref: '외사촌(외종자매)', chon: 4, kind: 'blood', generation: 0, group: '외가', reverse: '고종사촌 (나이에 따라)', ageVariant: { older: '(외사촌) 누나/언니', younger: '이름' } }),
  cousinMk: N({ id: 'cousinMk', label: '이종사촌 (남)', call: '이종사촌', ref: '이종사촌(이종형제)', chon: 4, kind: 'blood', generation: 0, group: '외가', reverse: '이종사촌 (나이에 따라)', ageVariant: { older: '(이종사촌) 형/오빠', younger: '이름' }, note: '이모의 자녀.' }),
  cousinMkf: N({ id: 'cousinMkf', label: '이종사촌 (여)', call: '이종사촌', ref: '이종사촌(이종자매)', chon: 4, kind: 'blood', generation: 0, group: '외가', reverse: '이종사촌 (나이에 따라)', ageVariant: { older: '(이종사촌) 누나/언니', younger: '이름' } }),
  cousinMW: N({ id: 'cousinMW', label: '외사촌·이종 형제의 아내', short: { male: '외사촌 형수', female: '외사촌 올케' }, call: { male: '형수님·제수씨', female: '(새)언니·올케' }, ref: '외사촌 형수·이종 형수 / 외사촌 올케', chon: 4, kind: 'affinal', generation: 0, group: '외가', reverse: { male: '아주버님·도련님 (남편의 사촌)', female: '형님·아가씨 (남편의 사촌)' }, ageVariant: { basis: '사촌이', older: { male: '형수님', female: '(새)언니' }, younger: { male: '제수씨', female: '올케' } }, desc: '외사촌·이종사촌 형제의 아내', note: '친형제의 아내와 같은 말로 부르고, 남에게 말할 때는 「외사촌 형수」·「이종 형수」처럼 촌수를 붙입니다(국립국어원 온라인가나다 「형수」 풀이).' }),
  cousinMH: N({ id: 'cousinMH', label: '외사촌·이종 자매의 남편', short: { male: '외사촌 매형', female: '외사촌 형부' }, call: { male: '매형·매제', female: '형부·제부' }, ref: '외사촌·이종 매형·매제 / 형부·제부', chon: 4, kind: 'affinal', generation: 0, group: '외가', reverse: { male: '처남 (아내의 사촌)', female: '처형·처제 (아내의 사촌)' }, ageVariant: { basis: '사촌이', older: { male: '매형', female: '형부' }, younger: { male: '매제', female: '제부' } }, desc: '외사촌·이종사촌 자매의 남편', note: '친자매의 남편과 같은 말로 부르고, 남에게 말할 때는 「이종 매형」처럼 촌수를 붙입니다.' }),

  /* ── 조카·자녀·손 ── */
  nephewB: N({ id: 'nephewB', label: '조카 (형제의 아들)', call: '이름 (조카)', ref: '조카(질)', hanja: '姪', chon: 3, kind: 'blood', generation: -1, group: '자녀·손', reverse: { male: '큰아버지/작은아버지/삼촌', female: '고모' } }),
  nieceB: N({ id: 'nieceB', label: '조카딸 (형제의 딸)', call: '이름 (조카)', ref: '조카딸(질녀)', chon: 3, kind: 'blood', generation: -1, group: '자녀·손', reverse: { male: '큰아버지/작은아버지/삼촌', female: '고모' } }),
  nephewS: N({ id: 'nephewS', label: '조카 (자매의 아들)', call: '이름 (조카)', ref: '조카 — 전통 지칭 생질(甥姪)', chon: 3, kind: 'blood', generation: -1, group: '자녀·손', reverse: { male: '외삼촌', female: '이모' } }),
  nieceS: N({ id: 'nieceS', label: '조카딸 (자매의 딸)', call: '이름 (조카)', ref: '조카딸 — 전통 지칭 생질녀', chon: 3, kind: 'blood', generation: -1, group: '자녀·손', reverse: { male: '외삼촌', female: '이모' } }),
  nephewBW: N({ id: 'nephewBW', label: '조카며느리', call: '아가·새아가 (○○ 씨)', ref: '조카며느리(질부)', hanja: '姪婦', chon: 3, kind: 'affinal', generation: -1, group: '자녀·손', reverse: { male: '큰아버님·작은아버님', female: '고모님' }, note: '집안 어른들은 흔히 「아가」·「새아가」라 부르지만, 그렇게 불리는 것을 불편해하면 「○○ 씨」로 불러도 됩니다(국립국어원 2020 안내).' }),
  nephewSW: N({ id: 'nephewSW', label: '조카며느리', call: '아가·새아가 (○○ 씨)', ref: '조카며느리 — 전통 지칭 생질부', chon: 3, kind: 'affinal', generation: -1, group: '자녀·손', reverse: { male: '외숙부님 (외삼촌)', female: '이모님' }, note: '집안 어른들은 흔히 「아가」·「새아가」라 부르지만, 그렇게 불리는 것을 불편해하면 「○○ 씨」로 불러도 됩니다(국립국어원 2020 안내).' }),
  nieceBH: N({ id: 'nieceBH', label: '조카사위', call: '○ 서방 (이름)', ref: '조카사위(질서)', hanja: '姪壻', chon: 3, kind: 'affinal', generation: -1, group: '자녀·손', reverse: { male: '큰아버님·작은아버님', female: '고모님' }, note: '사위처럼 성을 넣어 「김 서방」 꼴로 부르고, 아이가 있으면 「○○ 아비(아범)」라고도 합니다(국립국어원 2020 안내).' }),
  nieceSH: N({ id: 'nieceSH', label: '조카사위', call: '○ 서방 (이름)', ref: '조카사위 — 전통 지칭 생질서', chon: 3, kind: 'affinal', generation: -1, group: '자녀·손', reverse: { male: '외숙부님 (외삼촌)', female: '이모님' }, note: '사위처럼 성을 넣어 「김 서방」 꼴로 부르고, 아이가 있으면 「○○ 아비(아범)」라고도 합니다(국립국어원 2020 안내).' }),
  jongson: N({ id: 'jongson', label: '종손 (조카의 아들)', desc: '형제의 손자 (조카의 아들)', call: '이름 (종손)', ref: '종손(從孫)', chon: 4, kind: 'blood', generation: -2, group: '자녀·손', reverse: '큰할아버지·작은할아버지/대고모', note: '형제 쪽 조카의 아들. 종가 맏손자를 뜻하는 종손(宗孫)과는 다른 말입니다.' }),
  jongsonD: N({ id: 'jongsonD', label: '종손녀 (조카의 딸)', desc: '형제의 손녀 (조카의 딸)', call: '이름 (종손녀)', ref: '종손녀(從孫女)', chon: 4, kind: 'blood', generation: -2, group: '자녀·손', reverse: '큰할아버지·작은할아버지/대고모', note: '형제 쪽 조카의 딸.' }),
  son: N({ id: 'son', label: '아들', call: '이름 (아들)', ref: '아들', hanja: '子', chon: 1, kind: 'blood', generation: -1, group: '자녀·손', reverse: { male: '아버지', female: '어머니' } }),
  daughter: N({ id: 'daughter', label: '딸', call: '이름 (딸)', ref: '딸', hanja: '女', chon: 1, kind: 'blood', generation: -1, group: '자녀·손', reverse: { male: '아버지', female: '어머니' } }),
  sonW: N({ id: 'sonW', label: '며느리', call: '아가·새아가 (이름)', ref: '며느리(자부)', hanja: '子婦', chon: 1, kind: 'affinal', generation: -1, group: '자녀·손', reverse: { male: '아버님', female: '어머님' } }),
  daughterH: N({ id: 'daughterH', label: '사위', call: '○ 서방 (이름)', ref: '사위', hanja: '壻', chon: 1, kind: 'affinal', generation: -1, group: '자녀·손', reverse: { male: '장인어른·아버님', female: '장모님·어머님' } }),
  grandson: N({ id: 'grandson', label: '손자', call: '이름 (손자)', ref: '손자(친손자)', hanja: '孫子', chon: 2, kind: 'blood', generation: -2, group: '자녀·손', reverse: { male: '할아버지', female: '할머니' } }),
  granddaughter: N({ id: 'granddaughter', label: '손녀', call: '이름 (손녀)', ref: '손녀(친손녀)', chon: 2, kind: 'blood', generation: -2, group: '자녀·손', reverse: { male: '할아버지', female: '할머니' } }),
  grandsonW: N({ id: 'grandsonW', label: '손자며느리', desc: '손자의 아내', call: '아가·새아가 (○○ 씨)', ref: '손자며느리(손부)', hanja: '孫婦', chon: 2, kind: 'affinal', generation: -2, group: '자녀·손', reverse: { male: '할아버님 (할아버지)', female: '할머님 (할머니)' }, note: `국립국어원 2020 안내는 며느리를 「(새)아가」로 부르는 것을 기본으로 듭니다. 손자며느리도 흔히 같은 말로 부르고, 불편해하면 「○○ 씨」로 부를 수 있습니다. ${AGREE}` }),
  granddaughterH: N({ id: 'granddaughterH', label: '손녀사위', desc: '손녀의 남편', call: '○ 서방 (이름)', ref: '손녀사위(손서)', hanja: '孫壻', chon: 2, kind: 'affinal', generation: -2, group: '자녀·손', reverse: { male: '할아버님 (할아버지)', female: '할머님 (할머니)' }, note: '사위처럼 성을 넣어 「○ 서방」이라 부르는 것이 기본입니다(국립국어원 2020 안내의 사위 호칭).' }),
  exGrandson: N({ id: 'exGrandson', label: '외손자', call: '이름 (외손자)', ref: '외손자', chon: 2, kind: 'blood', generation: -2, group: '자녀·손', reverse: { male: '외할아버지', female: '외할머니' } }),
  exGranddaughter: N({ id: 'exGranddaughter', label: '외손녀', call: '이름 (외손녀)', ref: '외손녀', chon: 2, kind: 'blood', generation: -2, group: '자녀·손', reverse: { male: '외할아버지', female: '외할머니' } }),
  greatGrandson: N({ id: 'greatGrandson', label: '증손자', desc: '손자의 아들', call: '이름 (증손자)', ref: '증손자', chon: 3, kind: 'blood', generation: -3, group: '자녀·손', reverse: '증조할아버지·증조할머니' }),
  greatGranddaughter: N({ id: 'greatGranddaughter', label: '증손녀', desc: '손자의 딸', call: '이름 (증손녀)', ref: '증손녀', chon: 3, kind: 'blood', generation: -3, group: '자녀·손', reverse: '증조할아버지·증조할머니' }),

  /* ── 배우자 ── */
  husband: N({ id: 'husband', label: '남편', call: '여보 (○○ 씨)', ref: '남편 — 시부모께는 「아비/아범」', chon: null, kind: 'spouse', generation: 0, group: '시가', reverse: '여보 (○○ 씨)', note: '부부는 촌수를 따지지 않습니다(흔히 「무촌」이라 합니다).' }),
  wife: N({ id: 'wife', label: '아내', call: '여보 (○○ 씨)', ref: '아내 — 처부모께는 「어미/어멈」', chon: null, kind: 'spouse', generation: 0, group: '처가', reverse: '여보 (○○ 씨)', note: '부부는 촌수를 따지지 않습니다(흔히 「무촌」이라 합니다).' }),

  /* ── 시가 (여성 화자) ── */
  sF: N({ id: 'sF', label: '시아버지', call: '아버님', ref: '시아버지', hanja: '媤父', chon: 1, kind: 'affinal', generation: 1, group: '시가', reverse: '어멈·새아가 (이름)' }),
  sM: N({ id: 'sM', label: '시어머니', call: '어머님 (어머니)', ref: '시어머니', hanja: '媤母', chon: 1, kind: 'affinal', generation: 1, group: '시가', reverse: '어멈·새아가 (이름)' }),
  sgF: N({ id: 'sgF', label: '시할아버지', desc: '남편의 할아버지', call: '할아버님 (할아버지)', ref: '시할아버지(시조부)', hanja: '媤祖父', chon: 2, kind: 'affinal', generation: 2, group: '시가', reverse: '아가 (손자며느리)', note: '전통적으로는 「할아버님」이라 불렀고, 오늘날에는 「할아버지」라 불러도 예의에 어긋나지 않는다고 봅니다(국립국어원 2020 안내).' }),
  sgM: N({ id: 'sgM', label: '시할머니', desc: '남편의 할머니', call: '할머님 (할머니)', ref: '시할머니(시조모)', hanja: '媤祖母', chon: 2, kind: 'affinal', generation: 2, group: '시가', reverse: '아가 (손자며느리)', note: '전통적으로는 「할머님」이라 불렀고, 오늘날에는 「할머니」라 불러도 예의에 어긋나지 않는다고 봅니다(국립국어원 2020 안내).' }),
  sUncleP: N({ id: 'sUncleP', label: '시삼촌', call: '큰아버님·작은아버님', ref: '시삼촌(남편의 큰·작은아버지)', chon: 3, kind: 'affinal', generation: 1, group: '시가', reverse: '아가·새아가 (조카며느리)', note: '남편이 부르는 말에 「-님」을 붙여 부릅니다 — 남편의 큰아버지는 큰아버님, 작은아버지는 작은아버님(국립국어원 『새국어생활』 2018의 예).' }),
  sAuntP: N({ id: 'sAuntP', label: '시고모', call: '고모님', ref: '시고모', hanja: '媤姑母', chon: 3, kind: 'affinal', generation: 1, group: '시가', reverse: '아가·새아가 (조카며느리)', note: '남편이 부르는 말에 「-님」을 붙여 「고모님」이라 부릅니다(국립국어원 『새국어생활』 2018의 예).' }),
  sUncleM: N({ id: 'sUncleM', label: '시외삼촌', call: '외숙부님 (외삼촌)', ref: '시외삼촌', chon: 3, kind: 'affinal', generation: 1, group: '시가', reverse: '아가·새아가 (조카며느리)', note: `남편이 부르는 말을 높여 「외숙부님」(또는 외삼촌)이라 부르는 경우가 많습니다. ${AGREE}` }),
  sAuntM: N({ id: 'sAuntM', label: '시이모', call: '이모님', ref: '시이모', hanja: '媤姨母', chon: 3, kind: 'affinal', generation: 1, group: '시가', reverse: '아가·새아가 (조카며느리)', note: '남편이 부르는 말에 「-님」을 붙여 「이모님」이라 부릅니다.' }),
  sOB: N({ id: 'sOB', label: '남편의 형', short: '시아주버니', call: '아주버님', ref: '시아주버니', chon: 2, kind: 'affinal', generation: 0, group: '시가', reverse: '제수씨' }),
  sYB: N({ id: 'sYB', label: '남편의 남동생', short: '시동생', call: '도련님(미혼)·서방님(기혼)', ref: '시동생', chon: 2, kind: 'affinal', generation: 0, group: '시가', reverse: '형수님', note: '국립국어원 2020 안내: 「이름+씨」 등으로 불러도 된다는 응답이 다수.' }),
  sOS: N({ id: 'sOS', label: '남편의 누나', short: '시누이', call: '형님', ref: '시누이', chon: 2, kind: 'affinal', generation: 0, group: '시가', reverse: '올케' }),
  sYS: N({ id: 'sYS', label: '남편의 여동생', short: '시누이', call: '아가씨', ref: '시누이', chon: 2, kind: 'affinal', generation: 0, group: '시가', reverse: '올케·언니', note: '국립국어원 2020 안내: 「이름+씨」 등으로 불러도 된다는 응답이 다수.' }),
  sOBW: N({ id: 'sOBW', label: '남편 형의 아내', short: '손위 동서', call: '형님', ref: '손위 동서', chon: 2, kind: 'affinal', generation: 0, group: '시가', reverse: '동서' }),
  sYBW: N({ id: 'sYBW', label: '남편 동생의 아내', short: '손아래 동서', call: '동서', ref: '손아래 동서', chon: 2, kind: 'affinal', generation: 0, group: '시가', reverse: '형님' }),
  sOSH: N({ id: 'sOSH', label: '남편 누나의 남편', short: '시누이 남편', call: '아주버님', ref: '시누이 남편', chon: 2, kind: 'affinal', generation: 0, group: '시가', reverse: '처남댁' }),
  sYSH: N({ id: 'sYSH', label: '남편 여동생의 남편', short: '시누이 남편', call: '서방님', ref: '시누이 남편', chon: 2, kind: 'affinal', generation: 0, group: '시가', reverse: '처남댁·아주머니' }),
  sNephewO: N({ id: 'sNephewO', label: '시조카', call: '이름 (조카)', ref: '조카(시조카) — 남편 형의 자녀', chon: 3, kind: 'affinal', generation: -1, group: '시가', reverse: '작은어머니', note: '남편이 작은아버지가 되므로 나는 「작은어머니」입니다.' }),
  sNephewY: N({ id: 'sNephewY', label: '시조카', call: '이름 (조카)', ref: '조카(시조카) — 남편 남동생의 자녀', chon: 3, kind: 'affinal', generation: -1, group: '시가', reverse: '큰어머니', note: '남편이 큰아버지가 되므로 나는 「큰어머니」입니다.' }),
  sNephewS: N({ id: 'sNephewS', label: '시조카', call: '이름 (조카)', ref: '조카(시조카) — 시누이의 자녀', chon: 3, kind: 'affinal', generation: -1, group: '시가', reverse: '외숙모', desc: '남편 누나·여동생의 자녀', note: '남편이 외삼촌이 되므로 나는 「외숙모」입니다.' }),

  /* ── 처가 (남성 화자) ── */
  wF: N({ id: 'wF', label: '장인', call: '장인어른 (아버님)', ref: '장인', hanja: '丈人', chon: 1, kind: 'affinal', generation: 1, group: '처가', reverse: '○ 서방' }),
  wM: N({ id: 'wM', label: '장모', call: '장모님 (어머님)', ref: '장모', hanja: '丈母', chon: 1, kind: 'affinal', generation: 1, group: '처가', reverse: '○ 서방' }),
  wgF: N({ id: 'wgF', label: '처조부', desc: '아내의 할아버지', call: '할아버님 (할아버지)', ref: '처조부(아내의 할아버지)', hanja: '妻祖父', chon: 2, kind: 'affinal', generation: 2, group: '처가', reverse: '○ 서방 (손녀사위)', note: `아내가 부르는 말에 「-님」을 붙여 「할아버님」이라 부르면 무난합니다(시조부모와 같은 꼴). ${AGREE}` }),
  wgM: N({ id: 'wgM', label: '처조모', desc: '아내의 할머니', call: '할머님 (할머니)', ref: '처조모(아내의 할머니)', hanja: '妻祖母', chon: 2, kind: 'affinal', generation: 2, group: '처가', reverse: '○ 서방 (손녀사위)', note: `아내가 부르는 말에 「-님」을 붙여 「할머님」이라 부르면 무난합니다(시조부모와 같은 꼴). ${AGREE}` }),
  wUncleP: N({ id: 'wUncleP', label: '처삼촌', call: '큰아버님·작은아버님', ref: '처삼촌(아내의 큰·작은아버지)', chon: 3, kind: 'affinal', generation: 1, group: '처가', reverse: '○ 서방 (조카사위)', note: `아내가 부르는 말에 「-님」을 붙여 부르면 무난합니다. ${AGREE}` }),
  wAuntP: N({ id: 'wAuntP', label: '처고모', call: '고모님', ref: '처고모', chon: 3, kind: 'affinal', generation: 1, group: '처가', reverse: '○ 서방 (조카사위)', note: `아내가 부르는 말에 「-님」을 붙여 부르면 무난합니다. ${AGREE}` }),
  wUncleM: N({ id: 'wUncleM', label: '처외삼촌', call: '외숙부님 (외삼촌)', ref: '처외삼촌', chon: 3, kind: 'affinal', generation: 1, group: '처가', reverse: '○ 서방 (조카사위)', note: `「처외삼촌」은 표준국어대사전에 오른 지칭어이고, 부르는 말은 따로 정해져 있지 않습니다(국립국어원 온라인가나다). ${AGREE}` }),
  wAuntM: N({ id: 'wAuntM', label: '처이모', call: '이모님', ref: '처이모', chon: 3, kind: 'affinal', generation: 1, group: '처가', reverse: '○ 서방 (조카사위)', note: `아내가 부르는 말에 「-님」을 붙여 부르면 무난합니다. ${AGREE}` }),
  wOB: N({ id: 'wOB', label: '아내의 오빠', short: '손위 처남', call: '형님(연상)·처남(연하)', ref: '손위 처남', chon: 2, kind: 'affinal', generation: 0, group: '처가', reverse: '매제(매부)·○ 서방' }),
  wYB: N({ id: 'wYB', label: '아내의 남동생', short: '처남', call: '처남', ref: '처남', hanja: '妻男', chon: 2, kind: 'affinal', generation: 0, group: '처가', reverse: '매형·자형' }),
  wOS: N({ id: 'wOS', label: '아내의 언니', short: '처형', call: '처형', ref: '처형', hanja: '妻兄', chon: 2, kind: 'affinal', generation: 0, group: '처가', reverse: '제부·○ 서방' }),
  wYS: N({ id: 'wYS', label: '아내의 여동생', short: '처제', call: '처제', ref: '처제', hanja: '妻弟', chon: 2, kind: 'affinal', generation: 0, group: '처가', reverse: '형부' }),
  wOBW: N({ id: 'wOBW', label: '처남(손위)의 아내', short: '처남댁', call: '아주머니', ref: '처남댁', chon: 2, kind: 'affinal', generation: 0, group: '처가', reverse: '서방님' }),
  wYBW: N({ id: 'wYBW', label: '처남(손아래)의 아내', short: '처남댁', call: '처남댁', ref: '처남댁', chon: 2, kind: 'affinal', generation: 0, group: '처가', reverse: '아주버님' }),
  wOSH: N({ id: 'wOSH', label: '처형의 남편', short: '동서', call: '형님(연상)·동서', ref: '손위 동서', chon: 2, kind: 'affinal', generation: 0, group: '처가', reverse: '동서' }),
  wYSH: N({ id: 'wYSH', label: '처제의 남편', short: '동서', call: '동서 (○ 서방)', ref: '손아래 동서', chon: 2, kind: 'affinal', generation: 0, group: '처가', reverse: '형님(연상)·동서' }),
  wNephewB: N({ id: 'wNephewB', label: '처조카', call: '이름 (처조카)', ref: '처조카 — 처남의 자녀', chon: 3, kind: 'affinal', generation: -1, group: '처가', reverse: '고모부', desc: '아내 오빠·남동생의 자녀', note: '아내가 고모가 되므로 나는 「고모부」입니다.' }),
  wNephewS: N({ id: 'wNephewS', label: '처조카', call: '이름 (처조카)', ref: '처조카 — 처형·처제의 자녀', chon: 3, kind: 'affinal', generation: -1, group: '처가', reverse: '이모부', desc: '아내 언니·여동생의 자녀', note: '아내가 이모가 되므로 나는 「이모부」입니다.' }),

  /* ── 사돈 ── */
  sadonM: N({ id: 'sadonM', label: '바깥사돈', call: '사돈어른', ref: '바깥사돈', hanja: '査頓', chon: null, kind: 'none', generation: 0, group: '사돈', reverse: '사돈어른/사부인', desc: '아들·딸 배우자의 아버지', note: '자녀 배우자의 아버지. 민법상 친족이 아닙니다.' }),
  sadonF: N({ id: 'sadonF', label: '안사돈', call: '사부인', ref: '안사돈', chon: null, kind: 'none', generation: 0, group: '사돈', reverse: '사돈어른/사부인', desc: '아들·딸 배우자의 어머니', note: '자녀 배우자의 어머니. 민법상 친족이 아닙니다.' }),
  sajang: N({ id: 'sajang', label: '사장어른', call: '사장어른', ref: '사장(査丈)어른 — 형제자매 배우자의 부모', hanja: '査丈', chon: null, kind: 'none', generation: 1, group: '사돈', reverse: { male: '사돈 (미혼이면 사돈도령·사돈총각)', female: '사돈 (미혼이면 사돈아가씨·사돈처녀)' }, desc: '형제자매 배우자의 부모', note: '형수·매형·올케 같은 형제자매 배우자의 부모는 나보다 한 항렬 위라, 남녀 구분 없이 「사장어른」이라 부릅니다. 「사돈」은 같은 항렬 이하에 씁니다(국립국어원 표준 화법 해설).' }),
  sadonSibM: N({ id: 'sadonSibM', label: '사돈 (남)', call: '사돈 (미혼이면 사돈도령·사돈총각)', ref: '사돈', chon: null, kind: 'none', generation: 0, group: '사돈', reverse: { male: '사돈 (미혼이면 사돈도령·사돈총각)', female: '사돈 (미혼이면 사돈아가씨·사돈처녀)' }, desc: '형제자매 배우자의 남자 형제', note: '형제자매 배우자의 형제자매는 같은 항렬 사돈입니다. 남녀 모두 「사돈」이라 부르고, 결혼하지 않았으면 「사돈도령」·「사돈총각」으로도 부릅니다(국립국어원 표준 화법 해설).' }),
  sadonSibF: N({ id: 'sadonSibF', label: '사돈 (여)', call: '사돈 (미혼이면 사돈아가씨·사돈처녀)', ref: '사돈', chon: null, kind: 'none', generation: 0, group: '사돈', reverse: { male: '사돈 (미혼이면 사돈도령·사돈총각)', female: '사돈 (미혼이면 사돈아가씨·사돈처녀)' }, desc: '형제자매 배우자의 여자 형제', note: '형제자매 배우자의 형제자매는 같은 항렬 사돈입니다. 남녀 모두 「사돈」이라 부르고, 결혼하지 않았으면 「사돈아가씨」·「사돈처녀」로도 부릅니다(국립국어원 표준 화법 해설).' }),
  sadonKidM: N({ id: 'sadonKidM', label: '사돈 (아래 항렬·남)', short: '사돈', call: '사돈 (미혼이면 사돈도령·사돈총각)', ref: '사돈', chon: null, kind: 'none', generation: -1, group: '사돈', reverse: '사장어른', desc: '아들·딸 배우자의 남자 형제', note: '자녀 배우자의 형제자매는 한 항렬 아래 사돈이라 남녀 모두 「사돈」, 미혼이면 「사돈도령」·「사돈총각」으로도 부릅니다. 그쪽에서 나는 「사장어른」입니다(국립국어원 표준 화법 해설).' }),
  sadonKidF: N({ id: 'sadonKidF', label: '사돈 (아래 항렬·여)', short: '사돈', call: '사돈 (미혼이면 사돈아가씨·사돈처녀)', ref: '사돈', chon: null, kind: 'none', generation: -1, group: '사돈', reverse: '사장어른', desc: '아들·딸 배우자의 여자 형제', note: '자녀 배우자의 형제자매는 한 항렬 아래 사돈이라 남녀 모두 「사돈」, 미혼이면 「사돈아가씨」·「사돈처녀」로도 부릅니다. 그쪽에서 나는 「사장어른」입니다(국립국어원 표준 화법 해설).' }),
}

/* ─────────────────────────────────────────────
   전이 표 — 표준 호칭이 특정되는 경로만 정의.
   미정의 = 해당 단계 버튼 비활성(정직하게 "지원 밖" 안내).
   ───────────────────────────────────────────── */
const SIB_SPOUSE_NEXT: Partial<Record<StepId, string>> = { F: 'sajang', M: 'sajang', OB: 'sadonSibM', YB: 'sadonSibM', OS: 'sadonSibF', YS: 'sadonSibF' }
const KID_SPOUSE_NEXT: Partial<Record<StepId, string>> = { F: 'sadonM', M: 'sadonF', OB: 'sadonKidM', YB: 'sadonKidM', OS: 'sadonKidF', YS: 'sadonKidF' }

export const TRANSITIONS: Record<string, Partial<Record<StepId, string>>> = {
  me:      { F: 'father', M: 'mother', OB: 'obro', OS: 'osis', YB: 'ybro', YS: 'ysis', S: 'son', D: 'daughter', H: 'husband', W: 'wife' },
  father:  { F: 'gfP', M: 'gmP', OB: 'uncleO', YB: 'uncleY', OS: 'auntP', YS: 'auntP', W: 'mother' },
  mother:  { F: 'gfM', M: 'gmM', OB: 'uncleM', YB: 'uncleM', OS: 'auntM', YS: 'auntM', H: 'father' },
  gfP:     { F: 'ggfP', M: 'ggmP', OB: 'jongjoO', YB: 'jongjoY', OS: 'daegomo', YS: 'daegomo', W: 'gmP' },
  gmP:     { H: 'gfP', OS: 'imoHalmP', YS: 'imoHalmP' },
  gfM:     { F: 'ggfM', M: 'ggmM', W: 'gmM' },
  gmM:     { H: 'gfM', OS: 'imoHalmM', YS: 'imoHalmM' },
  ggfP:    { F: 'gggfP', W: 'ggmP' },
  jongjoO: { S: 'dangsuk', D: 'danggomo', W: 'jongjoW' },
  jongjoY: { S: 'dangsuk', D: 'danggomo', W: 'jongjoW' },
  uncleO:  { W: 'uncleOW', S: 'cousinP', D: 'cousinPf' },
  uncleY:  { W: 'uncleYW', S: 'cousinP', D: 'cousinPf' },
  auntP:   { H: 'auntPH', S: 'cousinPk', D: 'cousinPkf' },
  uncleM:  { W: 'uncleMW', S: 'cousinM', D: 'cousinMf' },
  auntM:   { H: 'auntMH', S: 'cousinMk', D: 'cousinMkf' },
  cousinP: { S: 'dangjil', D: 'dangjilD', W: 'cousinPW' },
  cousinPf:  { H: 'cousinPH' },
  cousinPk:  { W: 'cousinPW' },
  cousinPkf: { H: 'cousinPH' },
  cousinM:   { W: 'cousinMW' },
  cousinMf:  { H: 'cousinMH' },
  cousinMk:  { W: 'cousinMW' },
  cousinMkf: { H: 'cousinMH' },
  dangsuk: { S: 'jaejong', D: 'jaejongF', W: 'dangsukW' },
  obro:    { W: 'obroW', S: 'nephewB', D: 'nieceB' },
  ybro:    { W: 'ybroW', S: 'nephewB', D: 'nieceB' },
  osis:    { H: 'osisH', S: 'nephewS', D: 'nieceS' },
  ysis:    { H: 'ysisH', S: 'nephewS', D: 'nieceS' },
  obroW:   SIB_SPOUSE_NEXT,
  ybroW:   SIB_SPOUSE_NEXT,
  osisH:   SIB_SPOUSE_NEXT,
  ysisH:   SIB_SPOUSE_NEXT,
  nephewB: { S: 'jongson', D: 'jongsonD', W: 'nephewBW' },
  nieceB:  { H: 'nieceBH' },
  nephewS: { W: 'nephewSW' },
  nieceS:  { H: 'nieceSH' },
  son:     { W: 'sonW', S: 'grandson', D: 'granddaughter' },
  daughter:{ H: 'daughterH', S: 'exGrandson', D: 'exGranddaughter' },
  grandson:{ S: 'greatGrandson', D: 'greatGranddaughter', W: 'grandsonW' },
  granddaughter: { H: 'granddaughterH' },
  sonW:      KID_SPOUSE_NEXT,
  daughterH: KID_SPOUSE_NEXT,
  husband: { F: 'sF', M: 'sM', OB: 'sOB', YB: 'sYB', OS: 'sOS', YS: 'sYS', S: 'son', D: 'daughter' },
  wife:    { F: 'wF', M: 'wM', OB: 'wOB', YB: 'wYB', OS: 'wOS', YS: 'wYS', S: 'son', D: 'daughter' },
  sF:      { F: 'sgF', M: 'sgM', OB: 'sUncleP', YB: 'sUncleP', OS: 'sAuntP', YS: 'sAuntP', W: 'sM' },
  sM:      { OB: 'sUncleM', YB: 'sUncleM', OS: 'sAuntM', YS: 'sAuntM', H: 'sF' },
  sgF:     { W: 'sgM' },
  sgM:     { H: 'sgF' },
  sOB:     { W: 'sOBW', S: 'sNephewO', D: 'sNephewO' },
  sYB:     { W: 'sYBW', S: 'sNephewY', D: 'sNephewY' },
  sOS:     { H: 'sOSH', S: 'sNephewS', D: 'sNephewS' },
  sYS:     { H: 'sYSH', S: 'sNephewS', D: 'sNephewS' },
  wF:      { F: 'wgF', M: 'wgM', OB: 'wUncleP', YB: 'wUncleP', OS: 'wAuntP', YS: 'wAuntP', W: 'wM' },
  wM:      { OB: 'wUncleM', YB: 'wUncleM', OS: 'wAuntM', YS: 'wAuntM', H: 'wF' },
  wgF:     { W: 'wgM' },
  wgM:     { H: 'wgF' },
  wOB:     { W: 'wOBW', S: 'wNephewB', D: 'wNephewB' },
  wYB:     { W: 'wYBW', S: 'wNephewB', D: 'wNephewB' },
  wOS:     { H: 'wOSH', S: 'wNephewS', D: 'wNephewS' },
  wYS:     { H: 'wYSH', S: 'wNephewS', D: 'wNephewS' },
}

export const MAX_DEPTH = 5

/* 각 노드 인물의 성별 — 경로 문구 맥락화(아버지의 「형·오빠」→「형」)용. 아들·딸을 함께 담은 노드(시조카·처조카)와 사장어른은 null */
export const SEX: Record<string, 'm' | 'f' | null> = {
  me: null,
  father: 'm', mother: 'f', gfP: 'm', gmP: 'f', gfM: 'm', gmM: 'f',
  ggfP: 'm', ggmP: 'f', ggfM: 'm', ggmM: 'f', gggfP: 'm', imoHalmP: 'f', imoHalmM: 'f',
  obro: 'm', osis: 'f', ybro: 'm', ysis: 'f',
  obroW: 'f', ybroW: 'f', osisH: 'm', ysisH: 'm',
  uncleO: 'm', uncleOW: 'f', uncleY: 'm', uncleYW: 'f', auntP: 'f', auntPH: 'm',
  cousinP: 'm', cousinPf: 'f', cousinPk: 'm', cousinPkf: 'f', cousinPW: 'f', cousinPH: 'm',
  jongjoO: 'm', jongjoY: 'm', jongjoW: 'f', daegomo: 'f',
  dangsuk: 'm', dangsukW: 'f', danggomo: 'f', jaejong: 'm', jaejongF: 'f',
  dangjil: 'm', dangjilD: 'f',
  uncleM: 'm', uncleMW: 'f', auntM: 'f', auntMH: 'm',
  cousinM: 'm', cousinMf: 'f', cousinMk: 'm', cousinMkf: 'f', cousinMW: 'f', cousinMH: 'm',
  nephewB: 'm', nieceB: 'f', nephewS: 'm', nieceS: 'f', jongson: 'm', jongsonD: 'f',
  nephewBW: 'f', nephewSW: 'f', nieceBH: 'm', nieceSH: 'm',
  son: 'm', daughter: 'f', sonW: 'f', daughterH: 'm',
  grandson: 'm', granddaughter: 'f', grandsonW: 'f', granddaughterH: 'm', exGrandson: 'm', exGranddaughter: 'f',
  greatGrandson: 'm', greatGranddaughter: 'f',
  husband: 'm', wife: 'f',
  sF: 'm', sM: 'f', sgF: 'm', sgM: 'f', sUncleP: 'm', sAuntP: 'f', sUncleM: 'm', sAuntM: 'f',
  sOB: 'm', sYB: 'm', sOS: 'f', sYS: 'f',
  sOBW: 'f', sYBW: 'f', sOSH: 'm', sYSH: 'm', sNephewO: null, sNephewY: null, sNephewS: null,
  wF: 'm', wM: 'f', wgF: 'm', wgM: 'f', wUncleP: 'm', wAuntP: 'f', wUncleM: 'm', wAuntM: 'f',
  wOB: 'm', wYB: 'm', wOS: 'f', wYS: 'f',
  wOBW: 'f', wYBW: 'f', wOSH: 'm', wYSH: 'm', wNephewB: null, wNephewS: null,
  sadonM: 'm', sadonF: 'f', sajang: null, sadonSibM: 'm', sadonSibF: 'f', sadonKidM: 'm', sadonKidF: 'f',
}

/** 경로 단계 라벨 — 직전 인물의 성별에 맞춰 형/오빠·누나/언니를 맥락화 */
export function stepLabelAt(prevNodeId: string, step: StepId, myGender: Gender): string {
  const ctx: 'm' | 'f' | null = prevNodeId === 'me' ? (myGender === 'male' ? 'm' : 'f') : SEX[prevNodeId] ?? null
  if (step === 'OB') return ctx === 'm' ? '형' : ctx === 'f' ? '오빠' : '형·오빠'
  if (step === 'OS') return ctx === 'm' ? '누나' : ctx === 'f' ? '언니' : '누나·언니'
  return STEPS.find((st) => st.id === step)!.label
}

/** 경로 각 단계의 라벨 — ['아버지', '형'] */
export function pathLabels(steps: StepId[], myGender: Gender): string[] {
  const labels: string[] = []
  let cur = 'me'
  for (const step of steps) {
    labels.push(stepLabelAt(cur, step, myGender))
    cur = TRANSITIONS[cur]?.[step] ?? cur
  }
  return labels
}

/** 경로 전체를 「아버지의 형」 꼴 문장으로 */
export function pathText(steps: StepId[], myGender: Gender): string {
  return pathLabels(steps, myGender).join('의 ')
}

export interface ResolveResult {
  node: KinNode | null
  /** 경로 각 단계의 노드 id (가계도용, me 포함) */
  trail: string[]
  /** 진행 불가 지점 (전이 미정의) */
  blockedAt: number | null
}

/** 경로 → 최종 관계. 성별 게이트: H는 여성 화자, W는 남성 화자 시작에서만.
    바로 앞 사람으로 되돌아가는 단계(아버지의 아내의 남편 = 아버지)는 막는다 — 같은 사람이 가계도에 두 번 그려진다 */
export function resolvePath(steps: StepId[], myGender: Gender): ResolveResult {
  let cur = 'me'
  const trail = ['me']
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]
    if (cur === 'me') {
      if (step === 'H' && myGender !== 'female') return { node: null, trail, blockedAt: i }
      if (step === 'W' && myGender !== 'male') return { node: null, trail, blockedAt: i }
    }
    const next = TRANSITIONS[cur]?.[step]
    if (!next || next === trail[trail.length - 2]) return { node: null, trail, blockedAt: i }
    cur = next
    trail.push(cur)
  }
  return { node: NODES[cur], trail, blockedAt: null }
}

/** 지금 자리에서 그 단계가 바로 앞 사람으로 되돌아가는지 — 버튼 안내 문구용 */
export function isBackStep(trail: string[], step: StepId): boolean {
  const cur = trail[trail.length - 1]
  return trail.length >= 2 && TRANSITIONS[cur]?.[step] === trail[trail.length - 2]
}

/** 현재 위치에서 가능한 다음 단계 */
export function allowedSteps(steps: StepId[], myGender: Gender): StepId[] {
  if (steps.length >= MAX_DEPTH) return []
  const { node, trail, blockedAt } = resolvePath(steps, myGender)
  if (blockedAt !== null || !node) return []
  const t = TRANSITIONS[node.id] ?? {}
  return (Object.keys(t) as StepId[]).filter((s) => {
    if (node.id === 'me') {
      if (s === 'H') return myGender === 'female'
      if (s === 'W') return myGender === 'male'
    }
    return !isBackStep(trail, s)
  })
}

/** 호칭어·역방향의 성별 분기 해소 */
export function pick(v: ByGender, g: Gender): string {
  return typeof v === 'string' ? v : v[g]
}

/** 가계도 칸 이름 — 짧은 지칭(short) 또는 label의 괄호 앞 */
export function treeName(node: KinNode, g: Gender): string {
  if (node.id === 'me') return '나'
  if (node.short) return pick(node.short, g)
  return node.label.replace(/\s*\(.*\)\s*$/, '')
}

/** 가계도 칸에서 줄을 바꿀 자리 — 다섯 글자 넘는 한 낱말은 앞말과 '할아버지·어머니·아주버니' 같은 뒷말 사이에서만
    (좁은 칸에서 '시아주버/니'처럼 낱말 가운데가 끊기지 않게 — 너비 없는 띄어쓰기 U+200B) */
export function treeNameBreak(name: string): string {
  if (name.length < 5 || name.includes(' ')) return name
  return name.replace(/(.)(할아버지|할머니|아버지|어머니|아주버니)$/, '$1\u200B$2')
}

/** 민법 §777 친족 여부 */
export function isLegalRelative(node: KinNode): { relative: boolean; basis: string } {
  if (node.kind === 'spouse') return { relative: true, basis: '배우자 (민법 §777 3호)' }
  if (node.kind === 'blood') {
    const ok = node.chon !== null && node.chon <= 8
    return { relative: ok, basis: ok ? `8촌 이내 혈족 (민법 §777 1호)` : '8촌 초과 혈족 — 민법상 친족 아님' }
  }
  if (node.kind === 'affinal') {
    const ok = node.chon !== null && node.chon <= 4
    return { relative: ok, basis: ok ? `4촌 이내 인척 (민법 §777 2호)` : '4촌 초과 인척 — 민법상 친족 아님' }
  }
  return { relative: false, basis: '민법상 친족 아님 (사돈은 인척 범위 밖)' }
}

/* 자주 찾는 관계 프리셋 */
export const PRESETS: { label: string; steps: StepId[]; gender?: Gender }[] = [
  { label: '아버지의 형', steps: ['F', 'OB'] },
  { label: '아버지의 사촌', steps: ['F', 'F', 'OB', 'S'] },
  { label: '사촌의 아들', steps: ['F', 'OB', 'S', 'S'] },
  { label: '어머니의 남동생의 아내', steps: ['M', 'YB', 'W'] },
  { label: '누나·언니의 남편', steps: ['OS', 'H'] },
  { label: '형·오빠의 아내의 아버지', steps: ['OB', 'W', 'F'] },
  { label: '남편의 여동생', steps: ['H', 'YS'], gender: 'female' },
  { label: '아내의 오빠', steps: ['W', 'OB'], gender: 'male' },
  { label: '아들의 아내의 아버지', steps: ['S', 'W', 'F'] },
]

/* ─────────────────────────────────────────────
   가계도 배치 — 세대 = 줄(위가 윗세대), 형제·배우자 = 오른쪽 칸.
   부모·자녀 단계는 같은 칸에서 위·아래로만 움직여 선이 늘 곧다(가로선 = 형제·부부, 세로선 = 부모·자녀).
   칸 수는 가로로 옮긴 횟수 + 1이라 5단계 경로도 4칸을 넘지 않는다 — 화면 폭에 맞춰 칸 폭을 나눠 가로 스크롤이 없다.
   ───────────────────────────────────────────── */
export interface TreeCell { id: string; col: number; gen: number }
export interface TreeLink { a: number; b: number; kind: 'parent' | 'sibling' | 'spouse' }
export interface TreeLayout { cells: TreeCell[]; links: TreeLink[]; cols: number; rows: number; genTop: number }

export function treeLayout(trail: string[], steps: StepId[]): TreeLayout {
  const cells: TreeCell[] = [{ id: trail[0] ?? 'me', col: 0, gen: 0 }]
  const links: TreeLink[] = []
  const used = new Set(['0,0'])
  for (let i = 0; i + 1 < trail.length; i++) {
    const prev = cells[i]
    const st = steps[i]
    let { col, gen } = prev
    const kind: TreeLink['kind'] = st === 'H' || st === 'W' ? 'spouse' : st === 'F' || st === 'M' || st === 'S' || st === 'D' ? 'parent' : 'sibling'
    if (st === 'F' || st === 'M') gen += 1
    else if (st === 'S' || st === 'D') gen -= 1
    else col += 1
    while (used.has(`${col},${gen}`)) col += 1 // 겹치면 오른쪽으로 — 전이 표 구조상 일어나지 않는다(테스트가 확인)
    used.add(`${col},${gen}`)
    cells.push({ id: trail[i + 1], col, gen })
    links.push({ a: i, b: i + 1, kind })
  }
  const genTop = Math.max(...cells.map((c) => c.gen))
  const genBottom = Math.min(...cells.map((c) => c.gen))
  return { cells, links, cols: Math.max(...cells.map((c) => c.col)) + 1, rows: genTop - genBottom + 1, genTop }
}

/* ─────────────────────────────────────────────
   호칭으로 찾기 — 「매형」「외삼촌」「사돈총각」을 넣으면 그 관계와 경로.
   검색어 = 호칭어(call)에서 뽑은 말 + 아래 표(지칭어·한자어·흔히 쓰는 말). m·f는 그 화자 성별에서만 쓰는 말.
   경로는 화자 성별마다 나에서 가는 가장 짧은 경로(너비 우선 탐색, 버튼 순서) — 같은 길이의 다른 경로는 설명에 합친다.
   ───────────────────────────────────────────── */
type Terms = { b?: string[]; m?: string[]; f?: string[] }
export const SEARCH_TERMS: Record<string, Terms> = {
  father: { b: ['아버지', '아빠', '부친'] },
  mother: { b: ['어머니', '엄마', '모친'] },
  gfP: { b: ['할아버지', '친할아버지', '조부'] },
  gmP: { b: ['할머니', '친할머니', '조모'] },
  gfM: { b: ['외할아버지', '외조부'] },
  gmM: { b: ['외할머니', '외조모'] },
  ggfP: { b: ['증조할아버지', '증조부'] },
  ggmP: { b: ['증조할머니', '증조모'] },
  ggfM: { b: ['외증조할아버지', '외증조부'] },
  ggmM: { b: ['외증조할머니', '외증조모'] },
  gggfP: { b: ['고조할아버지', '고조부'] },
  imoHalmP: { b: ['이모할머니'] },
  imoHalmM: { b: ['이모할머니'] },
  obro: { m: ['형', '친형'], f: ['오빠', '친오빠'] },
  osis: { m: ['누나', '친누나'], f: ['언니', '친언니'] },
  ybro: { b: ['남동생', '동생'] },
  ysis: { b: ['여동생', '동생'] },
  obroW: { m: ['형수', '형수님'], f: ['새언니', '언니', '올케', '올케언니'] },
  ybroW: { m: ['제수', '제수씨', '계수', '계수씨'], f: ['올케'] },
  osisH: { m: ['매형', '자형', '매부'], f: ['형부'] },
  ysisH: { m: ['매제', '매부'], f: ['제부'] },
  uncleO: { b: ['큰아버지', '백부', '큰아빠'] },
  uncleOW: { b: ['큰어머니', '백모', '큰엄마'] },
  uncleY: { b: ['작은아버지', '숙부', '삼촌', '작은아빠'] },
  uncleYW: { b: ['작은어머니', '숙모', '작은엄마'] },
  auntP: { b: ['고모'] },
  auntPH: { b: ['고모부'] },
  cousinP: { b: ['사촌', '친사촌', '종형제', '사촌동생'], m: ['사촌형'], f: ['사촌오빠'] },
  cousinPf: { b: ['사촌', '종자매', '사촌동생'], m: ['사촌누나'], f: ['사촌언니'] },
  cousinPk: { b: ['고종사촌', '고종', '내종'] },
  cousinPkf: { b: ['고종사촌', '고종'] },
  cousinPW: { m: ['사촌형수', '사촌제수', '고종형수'], f: ['사촌올케', '사촌새언니'] },
  cousinPH: { m: ['사촌매형', '사촌매제', '사촌매부', '고종매형'], f: ['사촌형부', '사촌제부'] },
  jongjoO: { b: ['큰할아버지', '종조부'] },
  jongjoY: { b: ['작은할아버지', '종조부'] },
  jongjoW: { b: ['종조모'] },
  daegomo: { b: ['대고모', '고모할머니', '왕고모'] },
  dangsuk: { b: ['당숙', '종숙', '오촌', '오촌아저씨', '5촌'] },
  dangsukW: { b: ['당숙모', '종숙모'] },
  danggomo: { b: ['당고모', '종고모'] },
  jaejong: { b: ['재종형제', '재종', '육촌', '6촌'] },
  jaejongF: { b: ['재종자매', '재종', '육촌', '6촌'] },
  dangjil: { b: ['당질', '종질', '오촌조카'] },
  dangjilD: { b: ['당질녀', '종질녀'] },
  uncleM: { b: ['외삼촌', '외숙', '외숙부'] },
  uncleMW: { b: ['외숙모'] },
  auntM: { b: ['이모'] },
  auntMH: { b: ['이모부'] },
  cousinM: { b: ['외사촌', '외종'] },
  cousinMf: { b: ['외사촌', '외종'] },
  cousinMk: { b: ['이종사촌', '이종'] },
  cousinMkf: { b: ['이종사촌', '이종'] },
  cousinMW: { m: ['외사촌형수', '이종형수', '외사촌제수', '이종제수'], f: ['외사촌올케', '이종올케'] },
  cousinMH: { m: ['외사촌매형', '이종매형', '외사촌매제', '이종매제'], f: ['외사촌형부', '이종형부', '외사촌제부', '이종제부'] },
  nephewB: { b: ['조카', '친조카', '질'] },
  nieceB: { b: ['조카딸', '질녀', '조카'] },
  nephewS: { b: ['조카', '생질'] },
  nieceS: { b: ['조카딸', '생질녀', '조카'] },
  nephewBW: { b: ['조카며느리', '질부'] },
  nephewSW: { b: ['조카며느리', '생질부'] },
  nieceBH: { b: ['조카사위', '질서'] },
  nieceSH: { b: ['조카사위', '생질서'] },
  jongson: { b: ['종손'] },
  jongsonD: { b: ['종손녀'] },
  son: { b: ['아들'] },
  daughter: { b: ['딸'] },
  sonW: { b: ['며느리', '자부'] },
  daughterH: { b: ['사위'] },
  grandson: { b: ['손자', '친손자', '손주'] },
  granddaughter: { b: ['손녀', '친손녀', '손주'] },
  grandsonW: { b: ['손자며느리', '손주며느리', '손부'] },
  granddaughterH: { b: ['손녀사위', '손주사위', '손서'] },
  exGrandson: { b: ['외손자', '외손주'] },
  exGranddaughter: { b: ['외손녀', '외손주'] },
  greatGrandson: { b: ['증손자', '증손주'] },
  greatGranddaughter: { b: ['증손녀', '증손주'] },
  husband: { b: ['남편', '신랑'] },
  wife: { b: ['아내', '부인', '집사람', '와이프'] },
  sF: { b: ['시아버지', '시아버님', '시부'] },
  sM: { b: ['시어머니', '시어머님', '시모'] },
  sgF: { b: ['시할아버지', '시조부'] },
  sgM: { b: ['시할머니', '시조모'] },
  sUncleP: { b: ['시삼촌', '시숙부', '시백부'] },
  sAuntP: { b: ['시고모'] },
  sUncleM: { b: ['시외삼촌', '시외숙'] },
  sAuntM: { b: ['시이모'] },
  sOB: { b: ['시아주버니', '시숙', '시형'] },
  sYB: { b: ['시동생', '시숙'] },
  sOS: { b: ['시누이', '시누', '손위시누이'] },
  sYS: { b: ['시누이', '시누', '손아래시누이'] },
  sOBW: { b: ['동서', '손위동서'] },
  sYBW: { b: ['동서', '손아래동서'] },
  sOSH: { b: ['시누이남편', '시누남편'] },
  sYSH: { b: ['시누이남편', '시누남편'] },
  sNephewO: { b: ['시조카', '조카'] },
  sNephewY: { b: ['시조카', '조카'] },
  sNephewS: { b: ['시조카', '조카'] },
  wF: { b: ['장인', '장인어른', '아버님'] },
  wM: { b: ['장모', '장모님', '어머님'] },
  wgF: { b: ['처조부', '처할아버지'] },
  wgM: { b: ['처조모', '처할머니'] },
  wUncleP: { b: ['처삼촌', '처숙부', '처백부'] },
  wAuntP: { b: ['처고모'] },
  wUncleM: { b: ['처외삼촌', '처외숙'] },
  wAuntM: { b: ['처이모'] },
  wOB: { b: ['손위처남'] },
  wYB: { b: ['처남'] },
  wOS: { b: ['처형'] },
  wYS: { b: ['처제'] },
  wOBW: { b: ['처남댁'] },
  wYBW: { b: ['처남댁'] },
  wOSH: { b: ['손위동서'] },
  wYSH: { b: ['손아래동서'] },
  wNephewB: { b: ['처조카', '조카'] },
  wNephewS: { b: ['처조카', '조카'] },
  sadonM: { b: ['사돈', '바깥사돈', '사돈어른'] },
  sadonF: { b: ['사돈', '안사돈'] },
  sajang: { b: ['사장', '안사장어른'] },
  sadonSibM: { b: ['사돈도령', '사돈총각'] },
  sadonSibF: { b: ['사돈아가씨', '사돈처녀'] },
  sadonKidM: { b: ['사돈도령', '사돈총각'] },
  sadonKidF: { b: ['사돈아가씨', '사돈처녀'] },
}

/** 검색 비교용 — 띄어쓰기·가운뎃점 없이 */
export const normTerm = (s: string) => s.replace(/[\s·・‧]/g, '')

const CALL_STOP = new Set(['이름', '—', '○', '○○', '씨'])
/** 호칭어에서 검색어 뽑기 — '(새)언니' → 새언니, '도련님(미혼)·서방님(기혼)' → 도련님·서방님, '장인어른 (아버님)' → 장인어른 */
export function callTerms(call: string): string[] {
  const s = call
    .replace(/(^|[\s·/])\(([^()\s]+)\)(?=[가-힣])/g, '$1$2') // 낱말 앞에 붙은 괄호: (새)언니 → 새언니
    .replace(/\s*\([^()]*\)/g, '') // 나머지 괄호 설명은 뺀다
  return s.split(/[\s·/,]+/).map(normTerm).filter((t) => t && !CALL_STOP.has(t))
}

const GENDERS: Gender[] = ['male', 'female']
const STEP_ORDER = STEPS.map((s) => s.id)

/** 화자 성별마다 노드 → 가장 짧은 경로들(같은 길이 모두). 레벨 단위 너비 우선 — 앞 레벨이 끝난 뒤 다음 레벨을 펼친다 */
function buildShortest(g: Gender): Map<string, StepId[][]> {
  const paths = new Map<string, StepId[][]>([['me', [[]]]])
  let frontier = ['me']
  for (let depth = 0; depth < MAX_DEPTH && frontier.length; depth++) {
    const next: string[] = []
    for (const id of frontier) {
      for (const step of STEP_ORDER) {
        if (id === 'me' && ((step === 'H' && g !== 'female') || (step === 'W' && g !== 'male'))) continue
        const to = TRANSITIONS[id]?.[step]
        if (!to) continue
        const have = paths.get(to)
        const ext = paths.get(id)!.map((p) => [...p, step])
        if (!have) { paths.set(to, ext); next.push(to) }
        else if (have[0].length === depth + 1) have.push(...ext)
      }
    }
    frontier = next
  }
  paths.delete('me')
  return paths
}

let SHORTEST: Record<Gender, Map<string, StepId[][]>> | null = null
export function shortestPaths(g: Gender): Map<string, StepId[][]> {
  if (!SHORTEST) SHORTEST = { male: buildShortest('male'), female: buildShortest('female') }
  return SHORTEST[g]
}

/** 관계 설명 — desc가 없으면 가장 짧은 경로. 같은 길이의 경로가 한 자리만 다르면 합친다('어머니의 오빠·남동생') */
export function describeNode(id: string, g: Gender): string {
  const n = NODES[id]
  if (n.desc) return n.desc
  const ps = shortestPaths(g).get(id)
  if (!ps?.length) return n.label
  const labs = ps.map((p) => pathLabels(p, g))
  const first = labs[0]
  const diff = first.map((_, i) => i).filter((i) => new Set(labs.map((l) => l[i])).size > 1)
  if (diff.length !== 1) return first.join('의 ')
  const out = [...first]
  out[diff[0]] = [...new Set(labs.map((l) => l[diff[0]]))].join('·')
  return out.join('의 ')
}

interface IndexEntry { id: string; g: Gender; term: string; key: string }
let INDEX: IndexEntry[] | null = null
function searchIndex(): IndexEntry[] {
  if (INDEX) return INDEX
  const out: IndexEntry[] = []
  for (const g of GENDERS) {
    const reach = shortestPaths(g)
    for (const id of Object.keys(NODES)) {
      if (!reach.has(id)) continue
      const t = SEARCH_TERMS[id] ?? {}
      const words = [...callTerms(pick(NODES[id].call, g)), ...(t.b ?? []), ...((g === 'male' ? t.m : t.f) ?? [])]
      for (const term of new Set(words)) out.push({ id, g, term, key: normTerm(term) })
    }
  }
  return (INDEX = out)
}

/** 맞는 정도 — 0 같음 · 1 '-님'만 다름 · 2 앞부분 · 3 가운데(2글자 이상) · -1 안 맞음 */
function matchRank(key: string, q: string): number {
  if (key === q) return 0
  if (key === `${q}님` || `${key}님` === q) return 1
  if (key.startsWith(q)) return 2
  if (q.length >= 2 && key.includes(q)) return 3
  return -1
}

export interface KinHit {
  id: string
  /** 맞은 말(화면에 보일 호칭) */
  term: string
  /** 이 말을 쓰는 화자 성별 */
  genders: Gender[]
  /** 성별마다 나에서 가는 가장 짧은 경로 */
  steps: Partial<Record<Gender, StepId[]>>
  rank: number
}

/** 검색어 손질 — '매형 호칭?' → 매형 */
export function cleanQuery(q: string): string {
  return normTerm(q).replace(/[?？!.,~]+/g, '').replace(/(호칭|지칭|촌수|뜻|관계)$/, '')
}

/** 호칭으로 찾기 — 맞는 정도 → 지금 성별에서 쓰는 말 → 짧은 경로 → 표 순서 */
export function searchKin(query: string, prefer: Gender = 'male', limit = 8): KinHit[] {
  const q = cleanQuery(query)
  if (!q) return []
  const best = new Map<string, KinHit>()
  for (const e of searchIndex()) {
    const r = matchRank(e.key, q)
    if (r < 0) continue
    const path = shortestPaths(e.g).get(e.id)![0]
    const cur = best.get(e.id)
    if (!cur || r < cur.rank) best.set(e.id, { id: e.id, term: e.term, genders: [e.g], steps: { [e.g]: path }, rank: r })
    else if (r === cur.rank && !cur.genders.includes(e.g)) { cur.genders.push(e.g); cur.steps[e.g] = path }
  }
  const order = Object.keys(NODES)
  const len = (h: KinHit) => Math.min(...h.genders.map((g) => h.steps[g]!.length))
  return [...best.values()]
    .sort((a, b) =>
      a.rank - b.rank
      || Number(!a.genders.includes(prefer)) - Number(!b.genders.includes(prefer))
      || len(a) - len(b)
      || order.indexOf(a.id) - order.indexOf(b.id))
    .slice(0, limit)
}

/* ─────────────────────────────────────────────
   한 줄 답(lib/quickAnswer) — 계산기와 같은 데이터·함수로
   ───────────────────────────────────────────── */
/** 마지막 한글 글자의 받침 번호 — 0 없음 · 8 ㄹ (조사 고르기: 으로/로, 이나/나, 은/는) */
export function jong(word: string): number {
  const m = word.match(/[가-힣](?=[^가-힣]*$)/)
  return m ? (m[0].charCodeAt(0) - 0xac00) % 28 : 0
}

export function kinshipQuickAnswer(): QuickAnswerSpec {
  const dang = resolvePath(['F', 'F', 'OB', 'S'], 'male').node
  const jae = resolvePath(['F', 'F', 'OB', 'S', 'S'], 'male').node
  const jaeF = resolvePath(['F', 'F', 'OB', 'S', 'D'], 'male').node
  if (!dang?.ref || !jae?.ref || !jaeF?.ref || dang.chon === null || jae.chon === null) throw new Error('kinshipQuickAnswer: 경로 없음')
  const name = treeName(dang, 'male')
  /* '당숙 (아저씨)' → 「당숙」이나 「아저씨」 */
  const call = pick(dang.call, 'male')
  const alt = call.match(/^(.+?)\s*\((.+)\)$/)
  const callText = alt ? `「${alt[1]}」${jong(alt[1]) ? '이나' : '나'} 「${alt[2]}」` : `「${call}」`
  const ro = jong(dang.ref) && jong(dang.ref) !== 8 ? '으로' : '로'
  return {
    q: '아버지의 사촌은 뭐라고 부르고, 몇 촌일까?',
    a: `아버지의 사촌 형제는 ${dang.ref}${ro} ${dang.chon}촌이에요. 부를 때는 ${callText}, 그 자녀는 ${jae.chon}촌(${jae.ref}·${jaeF.ref})입니다.`,
    em: name,
    short: `아버지의 사촌 → ${name}, ${dang.chon}촌`,
    note: '국립국어원 『표준 언어 예절』(2011) · 민법 제770조 촌수 계산',
  }
}
