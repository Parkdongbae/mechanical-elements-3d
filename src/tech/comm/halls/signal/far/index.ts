// 신호와 글의 관 구역 C 「눈으로 보는 먼 신호」 + 구역 D 「견줌과 퀴즈」(구역 C·D 작업자 몫).
// ───────── 약속(주인이 정함) ─────────
// 내보낼 함수: export function buildFar(c: Ctx): Zone — 전시대 5개(완목 신호탑 3 · 견줌 · 퀴즈). 자리·글은 zone.ts SLOTS·data.ts TEXT.sem*·compare·quiz.
// 이 구역이 지은 것: model.ts(탑 모형·분해 보기) · play.ts(팔 모양 만들어 보내기) · limit.ts(탑 15개 줄) · compare.ts(소식 카드 맞추기·나란히 보기 표) · quiz.ts ·
//   tower.ts(탑 몸통과 막대·팔 InstancedMesh) · util.ts(받침·합치기·단추 줄·사진 칸) · text.ts(data.ts 에 없는 단추 이름·체험용 부호책·표).
// 전시대마다 try/catch 로 감싸 하나가 멈춰도 관이 뜬다. 움직이는 탑 막대·팔은 InstancedMesh 3개로 그린다.
// ──────────────────────────────────────────────────────────────
import { type Ctx, TagBag } from '../common';
import type { Zone } from '../zone';
import type { Part } from './util';
import { buildModel } from './model';
import { buildPlay } from './play';
import { buildLimit } from './limit';
import { buildCompare } from './compare';
import { buildQuiz } from './quiz';

export function buildFar(c: Ctx): Zone {
  const tags = new TagBag(0.08, 'signal:far:tags');
  const parts: Part[] = [];
  const safe = (f: (c: Ctx, t: TagBag) => Part, name: string): void => {
    try {
      parts.push(f(c, tags));
    } catch (e) {
      console.error('[신호와 글의 관] 눈으로 보는 먼 신호·견줌 구역의 전시를 짓지 못했어요', name, e);
    }
  };
  safe(buildModel, 'model');
  safe(buildPlay, 'play');
  safe(buildLimit, 'limit');
  safe(buildCompare, 'compare');
  safe(buildQuiz, 'quiz');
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
