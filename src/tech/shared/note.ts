// 꼬리표(체험용 숫자·연습용·단순한 모형·크기·계산한 값 …)를 창과 3D 이름표에 한결같은 꼴로 붙이는 도우미(docs/tech-text/comm/_rulings.md 「체험용으로 정한 숫자」).
// 쓰는 법:
//   창(DOM):  panel.body.appendChild(noteEl('exp'))            → 작은 「체험용 숫자예요」 꼬리표
//             el.append(noteEl('calc'))  ·  noteEl('직접 쓴 글')   (낱말 대신 글을 주면 그 글로)
//             withNote('약 2분 반', 'calc')                        → '약 2분 반 · 계산한 값이에요'(한 줄 글에 붙일 때)
//   3D:       const tag = note3d('simple', kit.bright); tag.position.set(x, 0.05, z); group.add(tag)  → 바닥·받침에 눕히지 않고 세운 작은 판
//             (눕히려면 tag.rotation.x = -Math.PI / 2)
// 꼬리표 글은 NOTE 에만 둔다(관 data.ts 에 따로 쓰지 않는다).

import * as THREE from 'three';
import { textPlane } from '../../musk/kit/text';

export const NOTE = {
  /** 체험을 위해 정한 숫자 */
  exp: '체험용 숫자예요',
  /** 연습용 예시·문장 */
  practice: '연습용이에요',
  /** 체험용으로 줄여 만든 것 */
  shrunk: '체험용으로 줄여 만들었어요',
  /** 원리만 보이게 단순화한 모형 */
  simple: '단순하게 그린 모형이에요',
  /** 근거 없는 치수 */
  size: '크기는 실제와 달라요',
  /** 크게 키운 모형 */
  bigger: '실제보다 크게 그렸어요',
  /** 값 표가 「계산」으로 채택한 값 */
  calc: '계산한 값이에요',
  /** 빠르게 돌려 보이는 체험 */
  faster: '실제보다 빠르게 보여 줘요',
  /** 로그 눈금 막대 */
  scale: '눈금이 고르지 않아요'
} as const;

export type NoteKey = keyof typeof NOTE;

/** 꼬리표 글(낱말이면 NOTE 의 글, 아니면 받은 글 그대로) */
export function noteText(k: NoteKey | string): string {
  return (NOTE as Record<string, string>)[k] ?? k;
}

/** 창 안의 작은 꼬리표 <span class="tm-note"> */
export function noteEl(k: NoteKey | string): HTMLElement {
  const s = document.createElement('span');
  s.className = 'tm-note';
  s.textContent = noteText(k);
  return s;
}

/** 한 줄 글 뒤에 꼬리표를 붙인 글 */
export function withNote(text: string, k: NoteKey | string): string {
  return `${text} · ${noteText(k)}`;
}

/**
 * 3D 꼬리표 판(세워 둔 작은 판, 높이 h m). 밝은 전시장에서는 진한 글자 + 밝은 바탕, 어두운 전시장에서는 크림색 글자 + 짙은 바탕.
 * 이름표 옆이나 모형 발치에 둔다. 판은 양면이라 뒤에서도 읽힌다(글자는 거꾸로).
 */
export function note3d(k: NoteKey | string, bright: boolean, h = 0.09): THREE.Mesh {
  return textPlane(noteText(k), h, {
    size: 44,
    weight: 800,
    color: bright ? '#3a2c10' : '#f3e6c4',
    bg: bright ? 'rgba(243,230,196,0.95)' : 'rgba(26,22,14,0.85)',
    pad: 14,
    radius: 18
  });
}
