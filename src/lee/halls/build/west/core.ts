// build-core 「가운데 기둥벽이 먼저 올라가요」: 같은 키의 뼈대 둘을 나란히 세우고 옆에서 바람이 민다.
// 왼쪽 = 바닥판과 기둥만, 오른쪽 = 가운데 코어(속이 빈 통)가 있는 뼈대. 바람 세기를 올리면 위로 갈수록 크게 휘는 모양으로 기울고(모형 값, 보기 쉽게 키움),
// 코어가 있는 쪽이 덜 기운다. 뒤의 눈금 판으로 기울기를 견준다. 일반 원리(값 id 없음).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { emissive } from '../../../../musk/kit/mats';
import { FONT } from '../../../../musk/kit/text';
import { type Ctx, type TagItem, Arrow3D, boxPlinth, canvasTex, light, WIND_COL } from '../common';
import { MINE } from '../data';
import { type Disp, Demo, backBoard, demoButton, ease, focusFit, head, tail } from '../ui';

export const CORE_POS: [number, number] = [-12.4, 2.6];
const PL_H = 0.3;
const HB = 3.2; // 뼈대 높이(모형)
const NF = 8; // 층 수(모형)
const BW = 0.8; // 한 변
const BXS = [-0.95, 0.95];
const D_MAX = [0.46, 0.13]; // 맨 위 옆 이동(m) — 모형 값(보기 쉽게 키움)

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();

export function buildCore(c: Ctx, tags: TagItem[]): Disp {
  const T = MINE.core;
  const [OX, OZ] = CORE_POS;
  boxPlinth(c, OX, OZ, 2.1, 1.05, PL_H, true);
  light(c, [OX - 1.6, 12.6, OZ + 3.4], [OX - 0.8, 2.0, OZ], { intensity: 1100, angle: 0.3, lens: 'mid', color: 0xf2f6ff });
  light(c, [OX + 1.6, 12.6, OZ + 3.4], [OX + 0.8, 2.0, OZ], { intensity: 1100, angle: 0.3, lens: 'mid', color: 0xf2f6ff });

  // 뒤 눈금 판(움직이지 않음): 기준선과 옆 눈금
  const sw = 4.4;
  const sh = 3.7;
  const tex = canvasTex(1100, 925, (g) => {
    g.fillStyle = c.bright ? '#e6eaee' : '#161b22';
    g.fillRect(0, 0, 1100, 925);
    const px = (x: number): number => 550 + (x / sw) * 1100;
    const py = (y: number): number => 925 - ((y - 0) / sh) * 925;
    g.strokeStyle = c.bright ? 'rgba(60,80,100,0.22)' : 'rgba(170,190,215,0.18)';
    g.lineWidth = 2;
    for (let k = -2.2; k <= 2.2 + 1e-6; k += 0.2) {
      g.beginPath();
      g.moveTo(px(k), 0);
      g.lineTo(px(k), 925);
      g.stroke();
    }
    for (let k = 0; k <= sh; k += 0.4) {
      g.beginPath();
      g.moveTo(0, py(k));
      g.lineTo(1100, py(k));
      g.stroke();
    }
    // 기준선(안 기울었을 때 꼭대기 자리)
    g.setLineDash([14, 10]);
    g.strokeStyle = c.bright ? '#506070' : '#c9d3e2';
    g.lineWidth = 4;
    for (const bx of BXS) {
      g.beginPath();
      g.moveTo(px(bx), py(0));
      g.lineTo(px(bx), py(HB));
      g.stroke();
    }
    g.setLineDash([]);
    g.font = `900 52px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = c.bright ? '#1a2530' : '#ffffff';
    g.fillText(T.labelNo, px(BXS[0]!), 70);
    g.fillText(T.labelYes, px(BXS[1]!), 70);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(0, PL_H + sh / 2, -0.95);
  const sf = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.1, sh + 0.1, 0.05), c.M.frame);
  sf.position.set(0, PL_H + sh / 2, -0.99);
  const root = new THREE.Group();
  root.name = 'build-core';
  const wall = new THREE.Group();
  wall.position.set(OX, 0, OZ);
  // 뒷면(북쪽)에서 보면 검은 틀만 보이지 않게 글판을 붙인다
  const back = backBoard(sw, sh, T.title, MINE.common.backHint, c.bright);
  back.mesh.position.set(0, PL_H + sh / 2, -1.02);
  wall.add(screen, sf, back.mesh);
  c.statics.add(wall);

  // 뼈대: 층판·기둥·코어를 InstancedMesh 로(구부러짐을 층마다 계산)
  const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), c.M.concrete, 2 * (NF + 1));
  const cols = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), c.M.steel, 2 * NF * 4);
  const cores = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), c.M.concreteDark, NF);
  slabs.frustumCulled = cols.frustumCulled = cores.frustumCulled = false;
  root.add(slabs, cols, cores);
  const place = (im: THREE.InstancedMesh, i: number, px: number, py: number, pz: number, sx: number, sy: number, sz: number, rz = 0): void => {
    _e.set(0, 0, rz);
    _q.setFromEuler(_e);
    _p.set(px, py, pz);
    _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s);
    im.setMatrixAt(i, _m);
  };
  const S = { wind: 0, cur: 0 };
  const dispAt = (b: number, y: number): number => D_MAX[b]! * S.cur * Math.pow(y / HB, 2);
  const layout = (): void => {
    for (let b = 0; b < 2; b++) {
      const bx = BXS[b]!;
      for (let i = 0; i <= NF; i++) {
        const y = (i / NF) * HB;
        place(slabs, b * (NF + 1) + i, bx + dispAt(b, y), PL_H + y, 0, BW * 1.1, 0.045, BW * 1.1);
      }
      for (let i = 0; i < NF; i++) {
        const y0 = (i / NF) * HB;
        const y1 = ((i + 1) / NF) * HB;
        const x0 = dispAt(b, y0);
        const x1 = dispAt(b, y1);
        const len = Math.hypot(x1 - x0, y1 - y0);
        const rz = -Math.atan2(x1 - x0, y1 - y0);
        const mx = (x0 + x1) / 2;
        const my = (y0 + y1) / 2;
        let k = 0;
        for (const dx of [-1, 1]) {
          for (const dz of [-1, 1]) {
            place(cols, (b * NF + i) * 4 + k++, bx + mx + dx * (BW / 2), PL_H + my, dz * (BW / 2), 0.045, len, 0.045, rz);
          }
        }
        if (b === 1) place(cores, i, bx + mx, PL_H + my, 0, 0.36, len, 0.36, rz);
      }
    }
    // 코어 없는 쪽 인스턴스는 쓰지 않는다 — cores 는 8개(오른쪽 뼈대)
    slabs.instanceMatrix.needsUpdate = true;
    cols.instanceMatrix.needsUpdate = true;
    cores.instanceMatrix.needsUpdate = true;
  };
  layout();

  // 바람 화살표(왼쪽 뼈대 서쪽) 셋 + 둘 사이 셋
  const arrowMat = emissive(WIND_COL, 2.6);
  const arrows: Arrow3D[] = [];
  for (const [ax, ys] of [
    [-2.0, [0.9, 1.9, 2.9]],
    [-0.2, [0.9, 1.9, 2.9]]
  ] as const) {
    for (const y of ys) {
      const a = new Arrow3D(arrowMat, 0.035);
      a.group.position.set(ax, PL_H + y, 0);
      root.add(a.group);
      arrows.push(a);
    }
  }
  const setArrows = (w: number): void => {
    for (const a of arrows) a.set(0.05 + 0.5 * w);
  };
  setArrows(0);

  tags.push({ text: T.labelWind, pos: [OX - 2.0, PL_H + 3.32, OZ + 0.02], color: WIND_COL });

  let meterNo: { set(k: number, t?: string): void } | null = null;
  let meterYes: { set(k: number, t?: string): void } | null = null;
  const txtOf = (k: number): string => (k < 0.08 ? '거의 안 기울어요' : k < 0.45 ? '기울어요' : '크게 기울어요');
  const report = (): void => {
    meterNo?.set((D_MAX[0]! * S.cur) / D_MAX[0]!, txtOf(S.cur * 1.0));
    meterYes?.set((D_MAX[1]! * S.cur) / D_MAX[0]!, txtOf(S.cur * (D_MAX[1]! / D_MAX[0]!)));
  };
  const exp = new CoreExp(S, (w) => {
    S.wind = w;
  }, (mn, my) => {
    meterNo = mn;
    meterYes = my;
    report();
  });
  let wob = 0;
  return {
    object: root,
    experience: exp,
    update(dt, t) {
      exp.tick(dt);
      const prev = S.cur;
      S.cur = ease(S.cur, S.wind, dt, 4);
      wob = S.cur > 0.02 ? Math.sin(t * 5.2) * 0.012 * S.cur : 0;
      if (Math.abs(S.cur - prev) > 1e-4 || wob !== 0) {
        const keep = S.cur;
        S.cur = keep * (1 + wob * 6);
        layout();
        S.cur = keep;
        setArrows(S.cur);
        report();
      }
    },
    dispose() {
      slabs.dispose();
      cols.dispose();
      cores.dispose();
      arrowMat.dispose();
      tex.dispose();
    }
  };
}

class CoreExp implements Experience {
  private demo = new Demo();
  private slider: { set(v: number): void } | null = null;
  constructor(
    private S: { wind: number; cur: number },
    private setWind: (w: number) => void,
    private meters: (a: { set(k: number, t?: string): void }, b: { set(k: number, t?: string): void }) => void
  ) {}
  enter(x: ExperienceCtx): void {
    const T = MINE.core;
    head(x, T, MINE.common.kickerNext);
    this.slider = x.panel.slider({
      label: T.slider,
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(this.S.wind * 100),
      format: (v) => `${v}%`,
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      onInput: (v) => {
        this.demo.stop();
        this.setWind(v / 100);
      }
    });
    const a = x.panel.meter(T.meterNo);
    const b = x.panel.meter(T.meterYes);
    this.meters(a, b);
    demoButton(x, () =>
      this.demo.start([
        [0, () => this.to(0)],
        [0.6, () => this.to(0.35)],
        [2.6, () => this.to(1)],
        [6.0, () => this.to(0.15)]
      ])
    );
    x.panel.text([T.scaleNote, T.note], 'mk-exp-note');
    tail(x, T);
    const [OX, OZ] = CORE_POS;
    focusFit(x, { pos: [OX + 0.8, 2.6, OZ + 7.4], target: [OX - 0.2, 1.9, OZ] }, [OX, 2.0, OZ]);
    x.setOrbitLimits(3, 12);
  }
  private to(v: number): void {
    this.setWind(v);
    this.slider?.set(Math.round(v * 100));
    sfx('blip', 0.3);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.setWind(0);
    this.slider = null;
  }
}
