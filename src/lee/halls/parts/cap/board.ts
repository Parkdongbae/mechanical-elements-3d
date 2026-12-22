// parts-board 「칩과 기기를 잇는 길」(지금): 크게 키운 기판 단면 개념 모형 — 칩의 촘촘한 접점(범프)이 층층이 길을 넓혀 메인 보드의 성긴 접점으로 이어진다.
// 체험: 「층 수」 슬라이더(0~5): 층마다 길 하나씩 켜지고 아래 간격이 넓어진다. 「길 따라가기」: 빛 알갱이가 한 길을 따라 칩 → 기판 → 메인 보드로 간다.
// 실제 층수·크기 숫자는 쓰지 않는다(개념 그림).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, boxPlinth, clamp01, light } from '../common';
import { CAP } from '../data';
import { focusFit } from '../cell/util';
import { head, tail } from './ui';

const CX = 9.8;
const CZ = 3.4;
const PLAT_H = 0.4;
export const BOARD_STATION: [number, number] = [CX, 5.7];
const N = 5;
const W = 2.2;

export function buildBoard(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = CAP.board;
  boxPlinth(c, CX, CZ, 3.2, 2.0, PLAT_H, true);

  const G = new THREE.Group();
  G.position.set(CX, PLAT_H + 0.15, CZ);
  c.kit.root.add(G);

  // 높이: 메인 보드(0~0.1) · 볼 줄(0.1~0.3) · 기판 층 5겹(0.3~1.05) · 범프 줄 · 칩
  const mainB = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.1, 0.9), new THREE.MeshStandardMaterial({ color: 0x1f7a4a, roughness: 0.6 }));
  mainB.position.y = 0.05;
  c.statics.add((() => {
    const m = mainB.clone();
    m.position.set(CX, PLAT_H + 0.15 + 0.05, CZ);
    return m;
  })());
  const LAY_Y0 = 0.4;
  const LAY_H = 0.13;
  const layerMat = new THREE.MeshStandardMaterial({ color: 0x2d9a64, roughness: 0.55, transparent: true, opacity: 0.55 });
  // 아직 없는 층(슬라이더로 줄인 층)은 옅은 빈 칸으로만 보인다
  const ghostMat = new THREE.MeshStandardMaterial({ color: 0x9fb8ac, roughness: 0.6, transparent: true, opacity: 0.12, depthWrite: false });
  const layerMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < N; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(W, LAY_H - 0.015, 0.8), layerMat);
    // 층 i 는 위에서 i 번째(길 i 가 옆으로 가로지르는 층)
    l.position.set(0, LAY_Y0 + (N - 1 - i) * LAY_H + LAY_H / 2, 0);
    G.add(l);
    layerMeshes.push(l);
  }
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.7), new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.3, metalness: 0.6 }));
  const topY = LAY_Y0 + N * LAY_H;
  chip.position.set(0, topY + 0.14 + 0.07, 0);
  G.add(chip);

  // 접점: 칩 아래 5개(촘촘) → 아래 5개(성김). 길 i 는 위에서 xTop[i], 아래에서 xBot[i]
  const xTop = [-0.2, -0.1, 0, 0.1, 0.2];
  const xBot = [-0.9, -0.45, 0, 0.45, 0.9];
  const bumpGeo = new THREE.SphereGeometry(0.035, 10, 8);
  // 아래 볼: 기판 아랫면(0.4)과 메인 보드 윗면(0.1)에 함께 닿는다
  const ballGeo = new THREE.SphereGeometry(0.15, 14, 10);
  const bumps = new THREE.InstancedMesh(bumpGeo, c.M.nickel, N);
  const balls = new THREE.InstancedMesh(ballGeo, c.M.nickel, N);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < N; i++) {
    bumps.setMatrixAt(i, m4.makeTranslation(xTop[i]!, topY + 0.07, 0));
    balls.setMatrixAt(i, m4.makeTranslation(xBot[i]!, 0.1 + 0.07 + 0.1, 0));
  }
  const BALL_Y = 0.25;
  for (let i = 0; i < N; i++) balls.setMatrixAt(i, m4.makeTranslation(xBot[i]!, BALL_Y, 0));
  G.add(bumps, balls);

  // 길(꺾은 선): 층 수 n 이면 길 0..n-1 이 켜진다. 길 i 는 (n 층 중) 윗쪽에서 아래로 갈수록 xTop → xBot 으로 벌어진다.
  const pathMat = new THREE.MeshBasicMaterial({ color: 0xffb040 });
  const dimMat = new THREE.MeshBasicMaterial({ color: 0x55606a });
  const pathPts: THREE.Vector3[][] = [];
  const segGeo = new THREE.BoxGeometry(1, 0.025, 0.025);
  const segs: THREE.Mesh[][] = [];
  for (let i = 0; i < N; i++) {
    const pts: THREE.Vector3[] = [];
    // 길 i 는 층 (N-1-i)... 위에서 i 번째 층에서 옆으로 이동. 다섯 층: 층 k 에서 길 i 가 xTop→xBot 중간값을 지난다.
    pts.push(new THREE.Vector3(xTop[i]!, topY + 0.07, 0));
    const yy = (k: number): number => topY - (k + 0.5) * LAY_H;
    const kLayer = i; // 이 길이 옆으로 가로지르는 층
    pts.push(new THREE.Vector3(xTop[i]!, yy(kLayer), 0));
    pts.push(new THREE.Vector3(xBot[i]!, yy(kLayer), 0));
    pts.push(new THREE.Vector3(xBot[i]!, 0.25, 0));
    pathPts.push(pts);
    const row: THREE.Mesh[] = [];
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s]!;
      const b = pts[s + 1]!;
      const seg = new THREE.Mesh(segGeo, dimMat);
      const d = b.clone().sub(a);
      seg.position.copy(a).addScaledVector(d, 0.5);
      seg.scale.set(d.length(), 1, 1);
      seg.rotation.z = Math.atan2(d.y, d.x);
      G.add(seg);
      row.push(seg);
    }
    segs.push(row);
  }

  // 빛 알갱이(길 따라가기)
  const runner = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), emissive(0xfff0a0, 2.2));
  runner.visible = false;
  G.add(runner);

  tags.push(
    { text: T.tagChip, pos: [CX - 1.55, PLAT_H + 0.15 + topY + 0.45, CZ + 0.3], color: 0x8a9aa0, to: [CX - 0.42, PLAT_H + 0.15 + topY + 0.22, CZ + 0.2] },
    { text: T.tagBump, pos: [CX + 0.9, PLAT_H + 0.15 + topY + 0.75, CZ + 0.4], color: 0xffb060, to: [CX + 0.2, PLAT_H + 0.15 + topY + 0.07, CZ + 0.05] },
    { text: T.tagBoard, pos: [CX + 1.75, PLAT_H + 0.15 + LAY_Y0 + 0.55, CZ + 0.4], color: 0x4fc08a, to: [CX + 1.1, PLAT_H + 0.15 + LAY_Y0 + 0.3, CZ + 0.4] },
    { text: T.tagBall, pos: [CX + 1.85, PLAT_H + 0.5, CZ + 0.55], color: 0xffb060, to: [CX + 1.0, PLAT_H + 0.15 + 0.25, CZ + 0.12] },
    { text: T.tagMain, pos: [CX - 1.75, PLAT_H + 0.45, CZ + 0.6], color: 0x4fc08a, to: [CX - 1.25, PLAT_H + 0.2, CZ + 0.4] },
    { text: T.tagScale, pos: [CX, PLAT_H + 0.02, CZ + 1.55], pitch: 0.6, color: 0x8a9aa0 }
  );
  light(c, [CX + 1.5, 5.9, CZ + 3.5], [CX, 1.2, CZ], { intensity: 200, angle: 0.5, lens: 'warm', color: 0xffe9cf });

  let nLay = 0;
  let follow = -1; // 따라가는 길 번호
  let ft = 0;
  let active = false;
  let card: { el: HTMLElement; set(big: string, title: string, note?: string): void } | null = null;
  let meter: { set(k: number, text?: string): void } | null = null;

  const apply = (): void => {
    for (let i = 0; i < N; i++) for (const s of segs[i]!) s.material = i < nLay ? pathMat : dimMat;
    for (let i = 0; i < N; i++) layerMeshes[i]!.material = i < nLay ? layerMat : ghostMat;
    // 층 수가 늘면 아래 간격도 넓어지는 모양: 켜진 길의 아래 볼만 보이게 하고, 꺼진 길 볼은 작게
    for (let i = 0; i < N; i++) {
      const k = i < nLay ? 1 : 0.45;
      // 작아진 볼도 공중에 뜨지 않게 메인 보드 윗면(0.1)에 앉힌다(켜진 볼은 0.1~0.4 로 위아래에 함께 닿는다)
      balls.setMatrixAt(i, m4.makeScale(k, k, k).setPosition(xBot[i]!, 0.1 + 0.15 * k, 0));
    }
    balls.instanceMatrix.needsUpdate = true;
    meter?.set(nLay / N, `${nLay}/${N}`);
    if (card) {
      if (nLay === 0) card.set('!', T.cardNone[0]!, T.cardNone[1]);
      else if (nLay === N) card.set('✓', T.cardAll[0]!, T.cardAll[1]);
      else card.set('→', T.cardSome(nLay)[0]!, T.cardSome(nLay)[1]);
    }
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      active = true;
      head(x, T, CAP.common.kickerNow);
      x.panel.slider({ label: T.layers, min: 0, max: N, step: 1, value: nLay, ends: T.layersEnds, format: () => '', onInput: (v) => ((nLay = Math.round(v)), apply()) });
      x.panel.button(T.follow, () => {
        if (nLay === 0) {
          nLay = N;
          apply();
        }
        follow = Math.floor(Math.random() * nLay);
        ft = 0;
      }, true);
      meter = x.panel.meter(T.meter);
      card = x.panel.card();
      tail(x, T);
      apply();
      focusFit(x, { pos: [CX + 0.2, 2.3, CZ + 5.0], target: [CX, 1.35, CZ] });
      x.setOrbitLimits(3, 9);
    },
    update() {},
    exit() {
      active = false;
      card = null;
      meter = null;
      follow = -1;
      runner.visible = false;
    }
  };
  c.kit.station({ id: 'parts-board', title: T.title, pos: BOARD_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.6, bubbleY: 2.5, desc: T.desc, experience: exp });
  nLay = N;
  apply();

  return {
    update(dt) {
      if (follow >= 0 && active) {
        ft += dt * 0.45;
        const pts = pathPts[follow]!;
        const total = pts.length - 1;
        const k = Math.min(total - 1e-4, ft * total);
        const i = Math.floor(k);
        const f = k - i;
        runner.visible = true;
        runner.position.copy(pts[i]!).lerp(pts[i + 1]!, f);
        if (ft >= 1) {
          follow = -1;
          runner.visible = false;
        }
      }
      void clamp01;
    }
  };
}
