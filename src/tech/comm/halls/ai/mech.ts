// 꼴 도우미 — 색칠한 기하(paint·join), 상자·원기둥·막대는 반도체와 자동화의 관의 순수 함수를 그대로 쓴다(그 파일은 three.js 만 부른다).

export { TAU, archG, ball, box, coneY, cylX, cylY, cylZ, join, paint, rodG, wireG, type V2, type V3 } from '../../../manu/halls/chip/mech';

/** 모형 색 */
export const COL = {
  steel: 0xb4bcc4,
  dark: 0x4c535b,
  black: 0x2c2f33,
  white: 0xeef1f4,
  cream: 0xf0e4c8,
  paper: 0xfbf7ea,
  red: 0xd8583c,
  orange: 0xe8843c,
  gold: 0xf2c230,
  brass: 0xd8aa52,
  green: 0x4fa860,
  teal: 0x2a9a94,
  blue: 0x3c7fd6,
  navy: 0x343a6e,
  violet: 0x5b54c8,
  rose: 0xc65a72,
  wood: 0xb98650,
  woodDark: 0x7a5230,
  /** 컵 쪽 · 접시 쪽 */
  cup: 0x2f8fc4,
  plate: 0xe08a4a,
  snow: 0xf4f8ff,
  grass: 0x6fae58
};
