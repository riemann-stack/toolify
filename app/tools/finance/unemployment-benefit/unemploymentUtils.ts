/* 실업급여 계산기 — 페이지·계산기가 같이 쓰는 법정 숫자 문구 조각.
   법정 수치 자체는 여기 두지 않는다 — 전부 @/lib/krUnemployment에서 읽어 글자로만 만든다. */

import { UI_2019_REFORM_SINCE, UI_BENEFIT_RATE, UI_DAILY_FLOOR_RATE } from '@/lib/krUnemployment'

/** 구직급여율(%) — 고용보험법 §46①1호 기초일액의 60% */
export const UI_BENEFIT_PCT = Math.round(UI_BENEFIT_RATE * 100)
/** 하한 비율(%) — §46①2호 최저기초일액의 80% */
export const UI_FLOOR_PCT = Math.round(UI_DAILY_FLOOR_RATE * 100)
/** 소정급여일수 표·구직급여율 개정 시행 '2019.10.' — 법률 제16557호 부칙 §1 단서 */
export const UI_REFORM_LABEL = `${UI_2019_REFORM_SINCE.slice(0, 4)}.${Number(UI_2019_REFORM_SINCE.slice(5, 7))}.`
