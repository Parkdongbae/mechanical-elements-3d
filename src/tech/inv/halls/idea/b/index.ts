// 둘째 구역 「일곱 질문으로 읽어요」(작업자 b/) — x −11 ~ 1. 북쪽 벽 「일곱 가지 질문」 패널(x −4.6)과 남쪽 벽 구멍 판·공구 작업대(x −7.8)는 주인 것(room.ts).
// 작업자는 전시대마다 파일(예: b/seven.ts)을 만들어
//   export function build(c: Ctx, slot: Slot, tags: TagBag): Part
// 꼴로 짓고, 아래 BUILT 표에 넣는다(README.md 「구역 껍데기 약속」). 글은 data.ts 의 SEVEN·SEVEN_Q·ADD·SWAP. 안 지은 전시대는 껍데기(받침 + 제목 + 설명 카드 + 사진 액자).
// 전시대: seven.ts(일곱 문 회전대) · add.ts(더하기와 빼기) · swap.ts(종이 빨대·바꾸기일까 고치기일까) · kit.ts(함께 쓰는 도우미).

import { type Ctx, type Part, type StationBuilder, TagBag, shellStation, zoneOf } from '../common';
import { slotsOf, type StationId, type Zone } from '../zone';
import { build as seven } from './seven';
import { build as add } from './add';
import { build as swap } from './swap';

/** 지은 전시대(없으면 껍데기) */
const BUILT: Partial<Record<StationId, StationBuilder>> = { 'idea-seven': seven, 'idea-add': add, 'idea-swap': swap };

export function buildZoneB(c: Ctx): Zone {
  const tags = new TagBag(0.09);
  const parts: Part[] = [];
  for (const s of slotsOf('B')) {
    const b = BUILT[s.id];
    try {
      if (b) parts.push(b(c, s, tags));
      else shellStation(c, s, tags);
    } catch (e) {
      console.error('[idea] build failed', s.id, e);
    }
  }
  tags.flush(c.kit.root, 'iv:b:tags');
  return zoneOf(parts, slotsOf('B').length);
}
