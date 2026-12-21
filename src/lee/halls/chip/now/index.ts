// 반도체관 지금 구역(now/) — 지금 구역 작업자(Sonnet) 몫. 지금은 빈 껍데기(주인이 만듦).
//
// 지킬 약속(docs/lee-halls-plan.md 「구역 약속」·반도체관 표, docs/lee-text/chip.md E 절, docs/lee-text/_fixes.md 「반도체관」·「공통」):
// - 범위: x 18 ~ 28, z −16 ~ 16 (방 56×32×8, 가운데 [0,0], 북쪽 = −z, 동쪽 벽 x = 28). 이 밖에 물체·충돌을 두지 않는다.
//   비워 둘 자리(주인이 쓴다): x 18 ~ 19 · z 9.5 ~ 13 (지금 구역 입구 패널), 바닥 띠 x 17.4 ~ 18.6 (「2020 → 지금」 띠),
//   천장 y 7.2 위(주인의 천장 등·구역 표지). 방 벽·바닥·천장 조명은 주인이 짓는다.
// - 꼴: `export function buildNow(c: Ctx): Zone` (Zone 은 ../zone.ts). stations = 이 구역이 단 본 전시대 수(4).
//   전시대 id: `chip-euv`, `chip-hbm`, `chip-wafer-dies`, `chip-share`. 등록은 c.kit.station({...}) 로 직접.
// - 글: 화면 글은 모두 ../data.ts 의 `TEXT.now` 묶음에만 쓴다(다른 묶음은 고치지 않는다).
//   「지금」 일을 두 사람이 한 일처럼 쓰지 않는다. 계획은 「계획」 표시. chip-share 는 삼성 값만 + 「순위는 분기마다 바뀔 수 있어요」.
//   약어 표기: 「쌓는 메모리(HBM)」「관통 구멍 전극(TSV)」「극자외선(EUV)」(처음 한 번만 괄호). V낸드 「지금 수백 단」 문장은 이 구역 패널에.
// - 재질·도우미: ../common.ts(Ctx·Palette·light·roundPlinth·boxPlinth·tagSheet·TagBag·Board·fitView). common.ts 는 고치지 말고 모자라면 이 폴더에 만든다.
//   움직이지 않는 메시는 c.statics 에 넣는다 — 주인이 buildNow 뒤에 합친다(mergeStatic + collapseStatics). 움직이는 것은 c.kit.root 에 따로.
//   kit.panel 패널·전시대 받침·바닥 빛도 주인이 마지막에 합친다(mergeKitPanels·mergePedestals·mergeStationPools).
// - 그리기 호출: 이 구역 + fab 구역을 합쳐 관 전체 위 시점에서 100 쯤. 그림자 조명은 쓰지 않는다.
// - 밝은/어두운 두 모드는 c.bright 로 고른다. 체험 exit() 에서 바꾼 것을 모두 되돌린다.
// - 다른 폴더(주인 파일·fab/)는 고치지 않는다. 이 껍데기 머리 주석의 약속은 지우지 말고 아래에 덧붙인다.

import type { Ctx } from '../common';
import type { Zone } from '../zone';
import { TEXT } from '../data';
import { buildEuv, EUV_POS } from './euv';
import { buildHbm, HBM_POS } from './hbm';
import { buildDies, DIES_POS } from './dies';
import { buildShare, SHARE_POS } from './share';
import { buildPanels } from './panels';
import { buildFloor } from './floor';

// ── 만든 것(지금 구역 작업자) ──
// 전시대 넷: chip-euv(장치 모형 + 그림판), chip-hbm(단면 탑 + 칩 4장 견주기), chip-wafer-dies(실제 크기 웨이퍼 + 10배 모형), chip-share(막대 둘).
// 벽 패널 다섯(합침은 주인), 바닥 구획 한 장. 움직이지 않는 것은 c.statics, 움직이는 것은 전시대 object 안.

export function buildNow(c: Ctx): Zone {
  const kit = c.kit;
  const updaters: ((dt: number, t: number) => void)[] = [];
  const disposers: (() => void)[] = [];
  let stations = 0;
  kit.root.add(buildFloor(kit));
  const T = TEXT.now;
  const place = (
    d: { object: import('three').Group; experience: import('../../../../musk/types').Experience; update(dt: number, t: number): void; dispose(): void },
    id: string,
    title: string,
    verb: string,
    pos: [number, number],
    reach: number,
    bubbleY: number
  ): void => {
    kit.station({ id, title, pos, object: d.object, pedestal: 'none', collide: 0, reach, spot: false, verb, bubbleY, experience: d.experience });
    updaters.push((dt, t) => d.update(dt, t));
    disposers.push(() => d.dispose());
    stations++;
  };
  const safe = (name: string, f: () => void): void => {
    try {
      f();
    } catch (e) {
      console.error(`[chip/now] ${name} 전시를 짓지 못했어요`, e);
    }
  };
  safe('euv', () => place(buildEuv(c), T.euv.id, T.euv.title, T.euv.verb, EUV_POS, 7.5, 3.6));
  safe('hbm', () => place(buildHbm(c), T.hbm.id, T.hbm.title, T.hbm.verb, HBM_POS, 6.5, 2.9));
  safe('dies', () => place(buildDies(c), T.dies.id, T.dies.title, T.dies.verb, DIES_POS, 6.5, 2.3));
  safe('share', () => place(buildShare(c), T.share.id, T.share.title, T.share.verb, SHARE_POS, 6.5, 3.2));
  safe('panels', () => void buildPanels(kit));
  return {
    stations,
    update(dt, t) {
      for (const u of updaters) u(dt, t);
    },
    dispose() {
      disposers.forEach((f) => f());
      updaters.length = 0;
      disposers.length = 0;
    }
  };
}
