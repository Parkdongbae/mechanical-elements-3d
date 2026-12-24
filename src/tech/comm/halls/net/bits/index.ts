// 첫째 구역 「0과 1」(구역 작업자 몫) — 이진수로 글자 만들기 · 소리 표본 뜨기 · 짝수 맞춤 비트로 틀린 곳 찾기.
//
// ── 약속(주인이 정함) ──
// 내보낼 함수: `export function buildBits(c: Ctx): Zone`(이름·꼴을 바꾸지 않는다). index.ts 가 makeCtx(kit, 'net:bits') 로 만든
//   자기 정적 묶음을 넘기고, 다 지은 뒤 그 묶음을 mergeStatic + collapseStatics 한다(작업자는 합치지 않아도 된다).
// 전시대 셋(id · 자리는 zone.ts SLOTS 그대로, 자리 반지름 r 안에만 짓는다):
//   'net-binary'   [−19.6, −6.2] r 1.9, 북쪽 줄(남쪽을 봄)  — 이진수로 글자 만들기(전구 일곱 개, 쉬움 A·H·I / 보통 「lo」)
//   'net-sampling' [−16.2,  6.2] r 1.9, 남쪽 줄(북쪽을 봄)  — 소리 표본 뜨기(표본 수·비트 수 손잡이, 어긋남 막대)
//   'net-parity'   [−12.8, −6.2] r 1.9, 북쪽 줄(남쪽을 봄)  — 짝수 맞춤 비트(잡음 넣기, 틀린 줄 찾기)
//   돌려주는 Zone.stations = 3.
// 글 묶음: TEXT.bits.binary · TEXT.bits.sampling · TEXT.bits.parity(data.ts). 모자란 낱말은 ./text.ts(이 폴더).
// 파일: binary.ts · sampling.ts · parity.ts · logic.ts(순수 계산) · util.ts(도우미) · text.ts(낱말)

import { type Ctx, TagBag } from '../common';
import type { Zone } from '../zone';
import { type Part } from './util';
import { buildBinary } from './binary';
import { buildSampling } from './sampling';
import { buildParity } from './parity';

export function buildBits(c: Ctx): Zone {
  const tags = new TagBag(0.1, 'net:btags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[컴퓨터·인터넷관] 첫째 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildBinary, 'binary');
  safe(buildSampling, 'sampling');
  safe(buildParity, 'parity');
  tags.flush(c.kit.root);
  return {
    stations: parts.reduce((n, p) => n + p.stations, 0),
    update(dt, t) {
      for (const p of parts) p.update(dt, t);
    },
    dispose() {
      for (const p of parts) p.dispose?.();
      parts.length = 0;
    }
  };
}
