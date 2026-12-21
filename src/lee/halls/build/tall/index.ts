// 건설관 「다음 세대 동쪽 + 지금」 구역(tall/ 작업자) — 빈 껍데기. 주인(index.ts·room.ts·early/·west/)이 만들어 둔 약속이다.
// 이 폴더를 채우는 작업자는 이 머리 주석을 읽고 시작한다. 주인은 이 파일을 더 고치지 않는다.
//
// ■ 방: 폭(x) 48 m × 깊이(z) 30 m, 높이 14 m, 가운데 [0,0]. 북쪽 = −z, 남쪽 = +z(로비 문, x 0·z 15), 동쪽 = +x. 들어서는 자리 [0, 13.5].
//   구역: 창업 세대 x −24~−17 / 다음 세대 x −17~15 / 지금 x 15~24. 바닥 띠 「1987」 x = −17, 「2020 → 지금」 x = 15(주인이 바닥 그림 한 장에 그렸다).
// ■ 범위: x −2.4 ~ 24(동쪽). 주인 몫은 x −24 ~ −2.4.
//   다음 세대 동쪽: build-damper · build-crane · build-tower-game ★ · build-stayed / 지금: build-now-merdeka · build-now-fab. 전시대 id 는 이 여섯 개 그대로(kit.station({ id: 'build-…' })).
//   주인 몫(만들지 않는다): build-origin · build-heights · build-core · build-concrete · build-wind · build-quiz.
//   ★ 체험은 build-tower-game 하나(계획 「초고층 올리기 체험」). build-now-merdeka 의 세 건물 윤곽은 주인 build-heights 와 같은 80분의 1 비율·같은 높이(451.9 / 508 / 828 m → 5.649 / 6.35 / 10.35 m) —
//   `import { TOWER_H, SCALE } from '../west/towers'` 로 가져다 쓴다(주인 파일, 읽기만).
// ■ 약속된 자리(주인이 이미 차지했으니 피한다):
//   - 문 앞 길: x −3.5~3.5 · z ≥ 9.5 는 비워 둔다(들어서는 자리 [0, 13.5]).
//   - 주인 퀴즈 전시대 (−5.0, 11.8) 둘레 2.4 m. 관 안내도는 남쪽 벽에 붙인 벽 패널(가운데 x −12.6, 벽 z 15) — 주인. (검증 때 실제 자리로 바로잡음)
//   - 주인 바람 전시대 (−4.6, −5.2) 둘레 2.0 m, 그 선 패널 (−7.9, −5.2)·뒤 판 (−4.6, −6.1).
//   - 구역 입구 패널(선 패널, 폭 3 m·z 방향): 지금 (15.45, 11.8) 서쪽을 봄. 이 둘레 0.8 m 비움. 다음 세대 입구 (−16.8, 11.7) 는 주인 몫(서쪽).
//   - 바닥 띠: x = 15 (폭 1.1 m). 그 양쪽 0.8 m 밖에 전시대를 둔다. 띠 위에는 낮은 것만.
//   - 천장: 트러스(높이 12.9~13.7)·등·구역 표지(높이 11.4, 다음 세대 표지 (−6.0, −1.6) · 지금 표지 (19.0, −1.6))는 주인이 만든다. 전시 조명은 `light(c, …)` 로 직접 단다(from y 는 12.5 안팎).
//   - 북쪽 벽 z −15 · 동쪽 벽 x 24 · 남쪽 벽 z 15(문·주인 패널 제외)는 자유. 서쪽 벽 배경 그림(/lee/bg/skyline.jpg)은 주인이 서쪽 벽에 붙인다.
//   - 이 구역의 벽 패널 넷(⑤ 흔들림 줄이는 추 · ⑥ 크레인 순서 · ⑦ 사장교의 힘 · ⑧ 클린룸 공기 단면)은 **선 패널**(`standPanel`, ../common — 자기 전시대 곁)로 세운다. 글은 TALL.walls.
// ■ Zone 꼴: `export function buildTall(c: Ctx): Zone` — { stations: 세운 전시대 수(6), update(dt, t), dispose() }.
//   index.ts 가 구역을 try/catch 로 부른다(오류가 나도 관은 열린다). 이 구역의 정적 묶음은 `c.statics`(구역 전용 — index.ts 가 지은 뒤 mergeStatic + collapseStatics 한다).
//   움직이거나 색·투명도가 바뀌는 것은 `c.kit.root` 에 직접 단다(합치면 안 바뀐다).
// ■ 글: `import { TALL } from '../data'` — TALL 묶음만 고친다(필요한 짧은 글은 더한다). 글은 docs/lee-text/build.md 대로 숫자·문장을 바꾸지 않는다. 나머지 TEXT·MINE 은 읽기만. 퀴즈 글은 주인이 TEXT.quiz 에 넣었다.
//   금지: 타이베이 101 을 삼성이 지었다고 쓰지 않는다 · 압력 숫자 없음 · 체험의 숫자는 「모형 값」 표시.
// ■ 전시대 등록: `c.kit.station({ id, title, pos:[x,z], object, desc: [...] | experience, pedestal:'none', collide:0, spot:false, reach, bubbleY, verb })`.
//   체험은 `Experience`(enter/update/exit) — 본보기: ../west/ 의 core.ts·wind.ts 꼴, 화면·가전관 `../../screen/early/fridge.ts`. 조작 칸 도우미 `../ui.ts`(Demo, head, tail, focusFit).
// ■ 도우미(`../common`): Palette(c.P), c.M(공용 재질: concrete·concreteDark·glassBlue·steel·orange …), boxPlinth·roundPlinth, light, tag·tagSheet(이름표 한 장으로 합치기), canvasTex,
//   floorDecal, lectern, person, rod, roundedSlab, disposeTree, standPanel(선 패널 + 도해 draw), arrowG(캔버스 화살표), 색 ACCENT·WIND_COL·WARM·MID·COOL.
// ■ 그리기 호출: 관 전체 위 시점 300 이하 — 이 구역은 **130 안팎**으로 쓴다. 반복물은 InstancedMesh, 패널은 kit.panel(관이 mergeKitPanels 로 합친다).
// ■ 밝은/어두운 두 모드: `c.bright`. 어두운 모드 모습을 기준으로 두고 밝은 쪽만 분기. 높은 모형(천장 14 m)은 위에서 스포트라이트로 비춘다.
// ■ 단위: 1 = 1 m. 건물 모형 80분의 1(주인 ../west/towers.ts). 모형 크기 숫자를 화면 글에 쓰지 않는다(축척 문장만 TALL/ MINE 의 scaleNote).
//
// ── 만든 것(tall/ 작업자가 아래에 적는다) ──
// 다음 세대 동쪽(x −2.4 ~ 13.6):
//   damper.ts  build-damper — 타이베이 101 모형(주인 makeTaipei, 80분의 1) + 추가 있는 층을 크게 본 모형(매단 금빛 추·받침 장치) + 흔들림 그래프 판. 두 질량 계산(모형 값).
//   crane.ts   build-crane — 짓고 있는 건물 곁 타워 크레인. 다섯 단계 단추(순서가 틀리면 빠진 단계를 알려 줌), 세 번까지 키 키우기.
//   game.ts    build-tower-game ★ — 방 안 체험: 바람 부는 장치 + 네 구간 탑 + 계기 판(흔들림 반원 계기·위에서 본 꼴·소용돌이). 쉬움/보통, 시범 보기, 까닭 창(견주는 그림), 성공/아쉬움.
//   stayed.ts  build-stayed — 북쪽 벽을 따라 놓은 사장교 모형, 케이블 각도 슬라이더, 힘 화살표 셋(케이블 = 위 + 옆).
// 지금(x 16.4 ~ 24):
//   merdeka.ts build-now-merdeka — 메르데카 118 모형(80분의 1, 세모 면 몸통 + 첨탑) + 같은 비율로 겹친 윤곽 판(네 건물) + 높이 선.
//   fab.ts     build-now-fab — 클린룸 단면 모형(공기 흐름 옆으로/위에서 아래로, 바닥 보통/단단한), 먼지·공기 점, 정밀 장치의 빛 선.
// walls.ts: 선 패널 넷(⑤⑥⑦⑧). util.ts: Disp·Arrow3·colorBoxes·popup 등(이 폴더 안에서만).
// 움직이지 않는 이름표는 모두 한 장(tagSheet)으로 합친다.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { tagSheet, type TagItem } from '../common';
import type { Zone } from '../zone';
import { TALL } from '../data';
import type { Disp } from './util';
import { buildDamper, DAMPER_POS } from './damper';
import { buildCrane, CRANE_POS } from './crane';
import { buildGame, GAME_POS } from './game';
import { buildStayed, STAYED_POS } from './stayed';
import { buildMerdeka, MERDEKA_POS } from './merdeka';
import { buildFab, FAB_POS } from './fab';
import { buildWalls } from './walls';

export function buildTall(c: Ctx): Zone {
  const kit = c.kit;
  const before = new Set(kit.root.children);
  const disps: Disp[] = [];
  const tags: TagItem[] = [];
  let stations = 0;
  const V = TALL.common.verbs;
  const place = (id: string, title: string, desc: string[], verb: string, pos: [number, number], make: () => Disp, reach: number, bubbleY: number): void => {
    try {
      const d = make();
      kit.station({ id, title, pos, object: d.object, pedestal: 'none', collide: 0, spot: false, reach, bubbleY, verb, desc, experience: d.experience });
      disps.push(d);
      stations++;
    } catch (e) {
      console.error(`[build/tall] ${id} 전시를 짓지 못했어요`, e);
    }
  };
  place('build-damper', TALL.damper.title, TALL.damper.desc, V.play, DAMPER_POS, () => buildDamper(c, tags), 3.0, 3.4);
  place('build-crane', TALL.crane.title, TALL.crane.desc, V.play, CRANE_POS, () => buildCrane(c, tags), 3.0, 3.2);
  place('build-tower-game', TALL.game.title, TALL.game.desc, V.game, GAME_POS, () => buildGame(c, tags), 3.4, 3.0);
  place('build-stayed', TALL.stayed.title, TALL.stayed.desc, V.play, STAYED_POS, () => buildStayed(c, tags), 3.0, 2.6);
  place('build-now-merdeka', TALL.merdeka.title, TALL.merdeka.desc, V.look, MERDEKA_POS, () => buildMerdeka(c, tags), 2.6, 3.0);
  place('build-now-fab', TALL.fab.title, TALL.fab.desc, V.play, FAB_POS, () => buildFab(c, tags), 2.8, 3.2);
  try {
    buildWalls(c);
  } catch (e) {
    console.error('[build/tall] 선 패널을 짓지 못했어요', e);
  }
  if (tags.length) {
    // 이름표 한 장의 너비는 정해져 있어서(글자 약 17자) 긴 글은 문장마다 줄을 나눠 아래(바닥 글이면 앞)로 잇는다
    const lines: TagItem[] = [];
    for (const it of tags) {
      const parts: string[] = [];
      for (const w of it.text.split(' ')) {
        const last = parts[parts.length - 1];
        if (last !== undefined && last.length + 1 + w.length <= 16 && !/[.]$/.test(last)) parts[parts.length - 1] = `${last} ${w}`;
        else parts.push(w);
      }
      parts.forEach((text, i) => {
        const [px, py, pz] = it.pos;
        lines.push({ ...it, text, pos: it.pitch ? [px, py, pz + i * 0.13] : [px, py - i * 0.12, pz] });
      });
    }
    tags.length = 0;
    tags.push(...lines);
    const sheet = tagSheet(tags, 0.07);
    sheet.name = 'build:tallTags';
    kit.root.add(sheet);
  }
  // 검증용(개발 중): 이 구역이 kit.root 에 단 것 — 그리기 호출 세기에 쓴다
  if (import.meta.env.DEV) {
    const mine: THREE.Object3D[] = [c.statics, ...kit.root.children.filter((o) => !before.has(o) && o !== c.statics)];
    (window as unknown as { __tall?: unknown }).__tall = { objs: mine };
  }
  return {
    stations,
    update(dt, t) {
      for (const d of disps) d.update(dt, t);
    },
    dispose() {
      disps.forEach((d) => d.dispose());
      disps.length = 0;
      if (import.meta.env.DEV) delete (window as unknown as { __tall?: unknown }).__tall;
    }
  };
}
