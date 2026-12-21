// 생활 산업관 「지금」 구역(bio/) — 껍데기. 주인이 만들어 둔 빈 구역이고, bio/ 작업자(Opus)가 이 폴더 안을 채운다.
// 주인은 이 폴더를 더 건드리지 않는다. 작업자는 이 폴더와 data.ts 의 `BIO` 묶음만 고친다.
//
// ── 약속 ─────────────────────────────────────────────────────────────────────────────
// · 범위: x 7.5 ~ 21.5, z −12.5 ~ 12.5 (바닥 「2020 → 지금」 띠가 x = 6.5 에 있고, 입구 패널(room.ts standPanel)은 x 6.95(NOW_X + 0.45)·z 8.8 에
//   서쪽을 보고 서 있어(폭 3.2 m → z 7.2~10.4, 다리 둘·바닥 받침, 충돌 상자 x 6.65~7.25) x 6.5~7.5 는 비운다. 관 안내도는 창업 세대 쪽 [−9.6, 12.6]).
//   방 44 × 28 m, 높이 7 m, 가운데 [0,0]. 남쪽 벽(z = +14) 가운데가 로비 문. 동쪽 벽은 x = +22.
//   방 벽·바닥·천장·조명·「2020 → 지금」 띠·입구 패널·퀴즈 전시대·관 안내도는 주인(room.ts)이 이미 만든다.
//   이 구역의 천장 등은 밝고 차가운 색(COOL, common.ts)이다. 전시대 위 조명은 common.ts 의 `light(c, from, to, { lens: 'cool' })`.
// · 모양: `export function buildBio(c: Ctx): Zone` — Zone 은 zone.ts 의 { stations, update(dt, t), dispose() }.
//   `stations` 는 이 구역이 세운 전시대 수(3).
// · 글: data.ts 의 `BIO` 묶음(flow · scale · cdmo · wall · notes 축척 글 · common). 화면에 나오는 글자는 모두 data.ts 에 두고
//   단추 이름 같은 짧은 조작 글도 BIO 에 더한다. 숫자·문장은 docs/lee-text/life.md 의 것을 바꾸지 않는다.
//   「지금」 구역 숫자에는 기준 시점(BIO.common.asOf = 2026년 12월 기준)이 입구 패널 구석에 이미 있다.
// · 전시대 id (kit.station 의 id): `life-bio-flow`(세포가 약을 만들어요), `life-bio-scale`(배양기의 크기), `life-cdmo`(위탁 개발·생산).
//   이 셋이 이 구역 몫이다(퀴즈 전시대 `life-quiz` 는 주인).
// · 전시대 등록: `c.kit.station({ id, title, pos: [x, z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach, bubbleY, desc, experience })`
//   (본보기: ../early/ 의 전시대들, src/lee/halls/screen/panel/). 체험 조작 칸은 `../early/ui.ts` 의 `head`·`tail`·`Demo`·`demoButton`·`focusEarly` 를
//   그대로 가져다 써도 된다(꼴이 맞으면). 벽 패널 「세포에서 약까지」(BIO.wall)도 이 구역 몫이고 동쪽 벽(x = 22) 쯤이 좋다.
// · 움직이지 않는 것은 `c.statics` 에 넣는다(구역 정적 묶음이 따로 주어져 index.ts 가 구역을 다 지은 뒤 한 번 합친다). 색·투명도·위치가
//   바뀌는 것은 `c.kit.root` 아래에 둔다. 재질은 `c.P.get('bio:이름', () => …)` 로 이름 붙여 같은 것을 하나로.
// · 그리기 호출: 이 구역은 120 이하(주인 쪽 창업 세대 구역과 방이 합쳐 관 전체 300 이하). 반복 물체는 InstancedMesh.
// · 체험·전시는 밝은/어두운 두 모드(`c.bright`)와 폰 세로 화면(390×844)에서 읽혀야 한다.
// · 구역이 전시 하나를 짓다 멈춰도 관은 열려야 하므로 index.ts 가 구역 전체를 try/catch 로 부른다. 구역 안에서도 전시별로 감싸 주면 좋다.
// · 오개념 금지: 세포 배양 → 세포 걸러 내기 → 정제 5단계 → 완성의 순서를 지키고, 흐름은 끝까지 잇는다. 배양기 크기 그림은
//   「부피를 길이로 바꿔 그린 그림이에요」(BIO.notes.vessel), 세포·불순물 점은 BIO.notes.dots 를 붙인다. 로고·인물 없음.
//   회사 이름 삼성바이오로직스는 글자로만. 숫자는 data.ts 의 것(15 kL, 12개, 약 60만 리터, 845 kL)만, 「생산 능력」임을 밝힌다.
//
// ── 만든 것(bio/ 작업자) ──
//   life-bio-flow  [15.4, −5.6]  flow.ts·reactor.ts·flowExp.ts — 북쪽 벽을 따라 작은 병 → 작은·중간 배양 통 → 큰 배양 통(지름 2.6 m, 앞쪽을 잘라 낸 단면:
//                  젓는 날개·공기 방울·세포·겉통) → 세포 걸러 내기 → (동쪽 벽을 따라) 정제 1~5 → 완성(병에 담기). 투명 관과 빛 점으로 끝까지 잇고,
//                  「확대해 본 액」 유리 원이 단계를 따라가며 점이 줄어드는 것을 보인다. 체험: 옮겨 담기 → 온도·산소·양분 맞추기 → 걸러 내기·정제 차례 → 완성.
//   life-bio-scale [12.2, 4.2]   scale.ts — 사람 인형·1.5 리터 물병·실험용 병·1만 5천 리터 정육면체 + 다시 그리는 판(리터 막대, 크기 그림, 12개).
//   life-cdmo      [17.4, 7.4]   cdmo.ts  — 건물 모형 둘, 카드 네 장, 맡기기·돌아가기 움직임.
//   벽 패널 「세포에서 약까지」(동쪽 벽, walls.ts)와 바닥 구획(흐름 길 번호), 가운데 조형 「약 성분」 아주 크게 키운 모형(antibody.ts, [10.4, −3.4]). 검증 훅 `window.__bio`(scripts/lee-life-bio.mjs 가 쓴다).

import * as THREE from 'three';
import type { Ctx } from '../common';
import type { Zone } from '../zone';
import { BIO } from '../data';
import type { Disp } from './util';
import { buildFlow, FLOW_POS, type FlowDisp } from './flow';
import { buildScale, SCALE_POS } from './scale';
import { buildCdmo, CDMO_POS } from './cdmo';
import { buildFloor, buildWalls } from './walls';
import { buildAntibody } from './antibody';

export function buildBio(c: Ctx): Zone {
  const kit = c.kit;
  const disps: Disp[] = [];
  let stations = 0;
  let flow: FlowDisp | null = null;
  let cdmo: ReturnType<typeof buildCdmo> | null = null;
  const place = <D extends Disp>(id: string, T: { title: string; desc: string[] }, verb: string, pos: [number, number], make: () => D, reach: number, bubbleY: number): D | null => {
    try {
      const d = make();
      kit.station({ id, title: T.title, pos, object: d.object, pedestal: 'none', collide: 0, spot: false, reach, bubbleY, verb, desc: T.desc, experience: d.experience });
      disps.push(d);
      stations++;
      return d;
    } catch (e) {
      console.error(`[life/bio] ${id} 전시를 짓지 못했어요`, e);
      return null;
    }
  };
  const V = BIO.verbs;
  const before = new Set(kit.root.children);
  try {
    buildFloor(c);
  } catch (e) {
    console.error('[life/bio] 바닥 구획을 짓지 못했어요', e);
  }
  flow = place('life-bio-flow', BIO.flow, V.play, FLOW_POS, () => buildFlow(c), 3.0, 2.3);
  place('life-bio-scale', BIO.scale, V.play, SCALE_POS, () => buildScale(c), 3.6, 2.2);
  cdmo = place('life-cdmo', BIO.cdmo, V.play, CDMO_POS, () => buildCdmo(c), 3.0, 2.0);
  try {
    buildWalls(c);
  } catch (e) {
    console.error('[life/bio] 벽 패널을 짓지 못했어요', e);
  }
  let ab: { update(dt: number): void } | null = null;
  try {
    ab = buildAntibody(c);
  } catch (e) {
    console.error('[life/bio] 약 성분 모형을 짓지 못했어요', e);
  }
  if (import.meta.env.DEV) {
    const mine = [c.statics, ...kit.root.children.filter((o) => !before.has(o))];
    (window as unknown as { __bio?: unknown }).__bio = {
      flow: () => flow?.experience.state(),
      cdmo: () => cdmo?.exp.state(),
      /** 이 구역이 만든 그리기 대상 수(보이는 메시·점 묶음 하나 = 그리기 호출 하나, 재질 여러 개면 그만큼) */
      calls: () => {
        let n = 0;
        for (const r of mine)
          r.traverseVisible((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh || (o as THREE.Points).isPoints) n += Array.isArray(m.material) ? m.material.length : 1;
          });
        return n;
      }
    };
  }

  return {
    stations,
    update(dt, t) {
      for (const d of disps) d.update(dt, t);
      ab?.update(dt);
    },
    dispose() {
      disps.forEach((d) => d.dispose());
      disps.length = 0;
      if (import.meta.env.DEV) delete (window as unknown as { __bio?: unknown }).__bio;
    }
  };
}
