// 화면·가전관 「다음 세대 + 지금」 구역(panel/ 작업자) — 빈 껍데기. 주인(index.ts·room.ts·early/)이 만들어 둔 약속이다.
// 이 폴더를 채우는 작업자는 이 머리 주석을 읽고 시작한다. 주인은 이 파일을 더 고치지 않는다.
//
// ■ 범위: x −3 ~ 23(방은 x −23~23, z −14~14, 높이 7 m, 가운데 [0,0]).
//   다음 세대 x −3~11: screen-lcd · screen-thin · screen-amoled-start / 지금 x 11~23: screen-oled-now · screen-pixel-mix ★ · screen-small-emit · screen-share.
//   전시대 id 는 위 일곱 개 그대로(kit.station({ id: 'screen-…' })). 퀴즈 전시대(screen-quiz)는 주인 몫(서남쪽).
// ■ 약속된 자리(주인이 이미 차지했으니 피한다):
//   - 문 앞 길: 로비 문은 남쪽 벽 가운데(x 0, z 14), 들어서는 자리 [0, 12.5]. x −3.5~3.5 · z ≥ 9.5 는 비워 둔다.
//   - 구역 입구 패널(선 패널, 폭 3 m·z 방향): 다음 세대 (−2.8, 11.7) 동쪽을 봄 / 지금 (11.45, 11.8) 서쪽을 봄. 이 둘레 0.8 m 비움.
//   - 바닥 띠: 「1987」 x = −3, 「2020 → 지금」 x = 11 (폭 1.1 m, 주인이 바닥 그림 한 장에 그렸다). 그 위에 낮은 것만(전시대는 띠 양쪽 0.8 m 밖).
//   - 천장: 트러스(높이 6.05~6.7)·등·구역 표지(높이 4.9, z −1.2)는 주인이 만든다. 전시 조명은 `light(c, …)` 로 직접 단다.
//   - 북쪽 벽 z −14 · 동쪽 벽 x 23 · 남쪽 벽 z 14 (문·주인 패널 제외)는 자유. 벽 패널은 `c.kit.panel({ pos:[x, ±13.94] … })`.
// ■ Zone 꼴: `export function buildPanel(c: Ctx): Zone` — { stations: 세운 전시대 수(7), update(dt, t), dispose() }.
//   index.ts 가 구역을 try/catch 로 부른다(오류가 나도 관은 열린다). 이 구역의 정적 묶음은 `c.statics`(구역 전용 — index.ts 가 지은 뒤 mergeStatic + collapseStatics 한다).
//   움직이거나 색·투명도가 바뀌는 것은 `c.kit.root` 에 직접 단다(합치면 안 바뀐다).
// ■ 글: `import { PANEL } from '../data'` — PANEL 묶음만 고친다(필요한 짧은 글은 더한다). 글은 docs/lee-text/screen.md 대로 숫자·문장을 바꾸지 않는다.
//   나머지 TEXT·EARLY 는 읽기만. 퀴즈 글은 주인이 이미 TEXT.quiz 에 넣었다.
// ■ 전시대 등록: `c.kit.station({ id, title, pos:[x,z], object, desc: [...] | experience, pedestal:'none', collide:0, spot:false, reach, bubbleY })`.
//   체험은 `Experience`(enter/update/exit) — 본보기: ../early/color.ts 꼴, ../../phone/early/color.ts. 조작 칸 도우미 `../early/ui.ts`(Demo, head, tail).
// ■ 도우미(`../common`): Palette(c.P), c.M(공용 재질), boxPlinth·roundPlinth, light, tag·tagSheet(이름표 한 장으로 합치기), canvasTex, floorDecal, lectern, person, rod, roundedSlab, disposeTree.
//   삼원색 상수 RGB_R·RGB_G·RGB_B, 구역 빛 MID·COOL.
// ■ 그리기 호출: 관 전체 위 시점 300 이하 — 이 구역은 **130 안팎**으로 쓴다. 반복물은 InstancedMesh, 패널은 kit.panel(관이 mergeKitPanels 로 합친다).
// ■ 밝은/어두운 두 모드: `c.bright`. 어두운 모드 모습을 기준으로 두고 밝은 쪽만 분기.
//
// ── 만든 것(panel/ 작업자) ──
// 다음 세대: lcd.ts(층 분해 모형·빛 줄기·전압), thin.ts(브라운관·평면 옆모습), amoled.ts(연표 판과 막대).
// 지금: oled.ts(같은 줄의 분해 모형 + 밤하늘 화면 둘), pixel.ts ★(동쪽 벽 화소 벽 + 색 만들기 과제), emit.ts(양자점 기둥 + 옮겨 심기), share.ts(점유율 판).
// 벽 패널 넷(walls.ts). 도우미 util.ts(Disp·Board·Demo·head·tail·focusFit·colorBoxes). 조작 칸 도우미는 ../early/ui.ts 대신 util.ts 것을 쓴다(주인 파일을 기다리지 않게).

import type { Ctx } from '../common';
import type { Zone } from '../zone';
import { PANEL } from '../data';
import type { Disp } from './util';
import { buildLcd, LCD_POS } from './lcd';
import { buildThin, THIN_POS } from './thin';
import { buildAmoled, AMOLED_POS } from './amoled';
import { buildOled, OLED_POS } from './oled';
import { buildPixel, PIXEL_POS } from './pixel';
import { buildEmit, EMIT_POS } from './emit';
import { buildShare, SHARE_POS } from './share';
import { buildWalls } from './walls';

export function buildPanel(c: Ctx): Zone {
  const kit = c.kit;
  const disps: Disp[] = [];
  let stations = 0;
  const place = (id: string, T: { title: string; desc: string[] }, verb: string, pos: [number, number], make: () => Disp, reach: number, bubbleY: number): void => {
    try {
      const d = make();
      kit.station({ id, title: T.title, pos, object: d.object, pedestal: 'none', collide: 0, spot: false, reach, bubbleY, verb, desc: T.desc, experience: d.experience });
      disps.push(d);
      stations++;
    } catch (e) {
      console.error(`[screen/panel] ${id} 전시를 짓지 못했어요`, e);
    }
  };
  const V = PANEL.common.verbs;
  place('screen-lcd', PANEL.lcd, V.look, LCD_POS, () => buildLcd(c), 5.2, 3.0);
  place('screen-thin', PANEL.thin, V.compare, THIN_POS, () => buildThin(c), 4.2, 2.4);
  place('screen-amoled-start', PANEL.amoledStart, V.look, AMOLED_POS, () => buildAmoled(c), 3.2, 2.7);
  place('screen-oled-now', PANEL.oledNow, V.look, OLED_POS, () => buildOled(c), 5.0, 3.0);
  place('screen-pixel-mix', PANEL.pixelMix, V.play, PIXEL_POS, () => buildPixel(c), 3.2, 1.9);
  place('screen-small-emit', PANEL.smallEmit, V.look, EMIT_POS, () => buildEmit(c), 4.0, 2.5);
  place('screen-share', PANEL.share, V.look, SHARE_POS, () => buildShare(c), 3.4, 3.0);
  try {
    buildWalls(c);
  } catch (e) {
    console.error('[screen/panel] 벽 패널을 짓지 못했어요', e);
  }

  return {
    stations,
    update(dt, t) {
      for (const d of disps) d.update(dt, t);
    },
    dispose() {
      disps.forEach((d) => d.dispose());
      disps.length = 0;
    }
  };
}
