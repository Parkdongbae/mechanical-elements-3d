// build-concrete 「콘크리트를 위로 밀어 올리기」: 철골 기둥틀을 따라 선 가는 관 아래 펌프에서 콘크리트가 올라간다. 높이 슬라이더 = 관 속 콘크리트 기둥의 높이.
// 관 벽을 밖으로 미는 압력 화살표는 위쪽 콘크리트 기둥이 높을수록 아래에서 길다(깊을수록 수압이 커지는 것과 같은 원리, 일반 원리 — 압력 숫자 없음).
// 맨 위 표지: 「600 m가 넘는 높이까지 밀어 올린 것으로 알려져 있어요」(B204)는 슬라이더 최대에서 켜진다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, Arrow3D, canvasTex, light, roundPlinth, WIND_COL, ACCENT } from '../common';
import { MINE } from '../data';
import { type Disp, Board, Demo, demoButton, ease, focusFit, head, tail, txt } from '../ui';

export const CONCRETE_POS: [number, number] = [-7.6, 2.6];
const PL_H = 0.3;
const HT = 8.4; // 관 높이(모형)
const PR = 0.085; // 관 반지름
const LEVELS = [0.7, 2.2, 3.7, 5.2, 6.7];

export function buildConcrete(c: Ctx, tags: TagItem[]): Disp {
  const T = MINE.concrete;
  const [OX, OZ] = CONCRETE_POS;
  roundPlinth(c, OX, OZ, 1.2, PL_H, true);
  light(c, [OX + 0.6, 12.8, OZ + 3.6], [OX, 3.6, OZ], { intensity: 1900, angle: 0.2, lens: 'mid', color: 0xf2f6ff });

  const st = new THREE.Group();
  st.position.set(OX, PL_H, OZ);
  // 철골 기둥틀(정적): 네 기둥 + 가로 테 + X 버팀
  const post = (x: number, z: number): void => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, HT + 0.4, 0.05), c.M.steel);
    p.position.set(x, (HT + 0.4) / 2, z);
    st.add(p);
  };
  const H2 = 0.32;
  for (const [x, z] of [
    [-H2, -H2],
    [H2, -H2],
    [-H2, H2],
    [H2, H2]
  ] as const) post(x, z);
  for (let k = 0; k <= 8; k++) {
    const y = k * 1.05;
    for (const dz of [-H2, H2]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(H2 * 2, 0.03, 0.03), c.M.steel);
      b.position.set(0, y, dz);
      st.add(b);
    }
    for (const dx of [-H2, H2]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, H2 * 2), c.M.steel);
      b.position.set(dx, y, 0);
      st.add(b);
    }
    if (k < 8) {
      for (const dz of [-H2, H2]) {
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.2, 0.02), c.M.steel);
        d.position.set(0, y + 0.52, dz);
        d.rotation.z = k % 2 ? 0.52 : -0.52;
        st.add(d);
      }
    }
  }
  // 관(반투명 유리 느낌) — 안쪽에 콘크리트 기둥이 보인다
  const pipeMat = c.P.get('bd:pipeGlass', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0xdbe8f2 : 0xaecbe0, transparent: true, opacity: 0.28, roughness: 0.15, metalness: 0.1, depthWrite: false }));
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, HT, 18, 1, true), pipeMat);
  pipe.position.set(0, HT / 2, 0);
  pipe.renderOrder = 3;
  st.add(pipe);
  // 관 이음 테(마디)
  for (let k = 1; k < 8; k++) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(PR + 0.012, PR + 0.012, 0.03, 18), c.M.steel);
    ring.position.set(0, k * 1.05, 0);
    st.add(ring);
  }
  // 펌프: 본체 + 깔때기 + 아래 가로관(관 아래로 이어짐)
  const pump = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.46, 0.55), c.M.orange);
  pump.position.set(0, 0.23, 0.78);
  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.12, 0.3, 14), c.M.orange);
  hopper.position.set(-0.22, 0.61, 0.78);
  const cylA = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 12), c.M.steel);
  cylA.rotation.z = Math.PI / 2;
  cylA.position.set(0.3, 0.55, 0.78);
  const hpipe = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, 0.8, 14), c.M.steel);
  hpipe.rotation.x = Math.PI / 2;
  hpipe.position.set(0, 0.2, 0.4);
  const elbow = new THREE.Mesh(new THREE.SphereGeometry(PR * 1.05, 12, 10), c.M.steel);
  elbow.position.set(0, 0.2, 0.0);
  st.add(pump, hopper, cylA, hpipe, elbow);
  c.statics.add(st);

  const root = new THREE.Group();
  root.name = 'build-concrete';
  // 콘크리트 기둥(위로 차오름)
  const fillMat = c.P.get('bd:wetConcrete', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x7d838a : 0x8c939a, roughness: 0.85, metalness: 0.02 }));
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(PR * 0.86, PR * 0.86, 1, 16), fillMat);
  root.add(fill);
  const S = { h: 0, target: 0 };
  // 압력 화살표(관 벽에서 밖으로): 높이마다 좌우 한 쌍
  const arrowMat = emissive(WIND_COL, 2.6);
  const arrows: { a: Arrow3D; y: number }[] = [];
  for (const y of LEVELS) {
    for (const s of [1, -1]) {
      const a = new Arrow3D(arrowMat, 0.03);
      a.group.position.set(s * (PR + 0.015), PL_H + y, 0);
      a.group.rotation.y = s > 0 ? 0 : Math.PI;
      root.add(a.group);
      arrows.push({ a, y });
    }
  }
  // 압력 계기(펌프 앞 둥근 판 + 바늘)
  const dial = canvasTex(256, 256, (g) => {
    g.fillStyle = '#10161d';
    g.beginPath();
    g.arc(128, 128, 126, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#c9d3e2';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(128, 128, 116, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * (0.75 + 1.5 * (k / 10));
      g.strokeStyle = k > 7 ? '#ff8a4a' : '#c9d3e2';
      g.lineWidth = k % 5 === 0 ? 7 : 4;
      g.beginPath();
      g.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
      g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
      g.stroke();
    }
    g.fillStyle = '#c9d3e2';
    g.font = `800 30px sans-serif`;
    g.textAlign = 'center';
    g.fillText(T.pumpLabel, 128, 200);
  });
  const dialGroup = new THREE.Group();
  dialGroup.position.set(0.0, PL_H + 0.95, 1.12);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ map: dial, toneMapped: false }));
  const needlePivot = new THREE.Group();
  needlePivot.position.z = 0.004;
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.004), emissive(ACCENT, 3));
  needle.position.y = 0.12;
  needlePivot.add(needle);
  dialGroup.add(disc, needlePivot);
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), c.M.frame);
  stand.position.set(OX, PL_H + 0.5, OZ + 1.12);
  c.statics.add(stand);
  root.add(dialGroup);
  // 맨 위 표지
  const flagBoard = new Board(1400, 300, 3.4, 0.73, (g, W, H) => {
    const on = S.target >= 0.98;
    g.fillStyle = on ? '#f0892a' : 'rgba(18,24,31,0.92)';
    g.fillRect(0, 0, W, H);
    g.fillStyle = on ? '#16100a' : '#6f7b8a';
    g.fillRect(0, H - 14, W, 14);
    txt(g, on ? T.flag : T.flagOff, W / 2, 160, on ? 58 : 66, on ? '#1a1208' : '#8f9cad', 'center', 900);
  });
  flagBoard.mesh.position.set(0, PL_H + HT + 0.6, 0.45);
  root.add(flagBoard.mesh);
  const flagPole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), c.M.steel);
  flagPole.position.set(OX, PL_H + HT + 0.2, OZ + 0.45);
  c.statics.add(flagPole);

  // 이름표: 펌프 · 관 · 압력 설명
  tags.push({ text: T.pumpLabel, pos: [OX + 0.0, PL_H + 0.95 + 0.36, OZ + 1.14], color: ACCENT });
  tags.push({ text: T.pipeLabel, pos: [OX + 0.62, PL_H + 7.6, OZ + 0.1], yaw: 0, color: 0x9aa8b6 });
  tags.push({ text: T.pressLabel, pos: [OX + 1.75, PL_H + 2.9, OZ + 0.5], color: WIND_COL });

  let meterP: { set(k: number, t?: string): void } | null = null;
  let meterPress: { set(k: number, t?: string): void } | null = null;
  const lvl = (k: number): string => (k < 0.2 ? '작아요' : k < 0.6 ? '커져요' : '아주 커요');
  const exp = new ConcreteExp(S, (a, b) => {
    meterP = a;
    meterPress = b;
  });
  let lastDraw = S.target >= 0.98;
  const apply = (): void => {
    const h = Math.max(0.02, S.h * HT);
    fill.scale.set(1, h, 1);
    fill.position.set(0, PL_H + h / 2, 0);
    for (const { a, y } of arrows) {
      const depth = Math.max(0, S.h * HT - y); // 위쪽 콘크리트 기둥 높이
      a.set(depth <= 0 ? 0 : 0.06 + (depth / HT) * 0.55);
    }
    needlePivot.rotation.z = 0.75 * Math.PI - 1.5 * Math.PI * S.h; // 왼쪽 아래에서 시계 방향
    meterP?.set(S.h, lvl(S.h));
    meterPress?.set(S.h, lvl(S.h));
  };
  apply();
  return {
    object: root,
    experience: exp,
    update(dt) {
      exp.tick(dt);
      const prev = S.h;
      S.h = ease(S.h, S.target, dt, 3.2);
      if (Math.abs(S.h - S.target) < 0.0015) S.h = S.target;
      if (S.h !== prev) apply();
      const on = S.target >= 0.98;
      if (on !== lastDraw) {
        lastDraw = on;
        flagBoard.redraw();
      }
    },
    dispose() {
      flagBoard.dispose();
      arrowMat.dispose();
      dial.dispose();
    }
  };
}

class ConcreteExp implements Experience {
  private demo = new Demo();
  private slider: { set(v: number): void } | null = null;
  constructor(
    private S: { h: number; target: number },
    private meters: (a: { set(k: number, t?: string): void }, b: { set(k: number, t?: string): void }) => void
  ) {}
  enter(x: ExperienceCtx): void {
    const T = MINE.concrete;
    head(x, T, MINE.common.kickerNext);
    this.slider = x.panel.slider({
      label: T.slider,
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(this.S.target * 100),
      format: (v) => `${v}%`,
      ends: [T.sliderEnds[0]!, T.sliderEnds[1]!],
      onInput: (v) => {
        this.demo.stop();
        this.S.target = v / 100;
      }
    });
    const a = x.panel.meter(T.meterPump);
    const b = x.panel.meter(T.meterPressure);
    this.meters(a, b);
    demoButton(x, () =>
      this.demo.start([
        [0, () => this.to(0.15)],
        [1.8, () => this.to(0.5)],
        [4.2, () => this.to(1)],
        [8.5, () => this.to(0.3)]
      ])
    );
    x.panel.text([T.scaleNote, T.note], 'mk-exp-note');
    tail(x, T);
    const [OX, OZ] = CONCRETE_POS;
    focusFit(x, { pos: [OX + 3.0, 5.2, OZ + 11.4], target: [OX, 4.6, OZ] }, [OX, 4.6, OZ]);
    x.setOrbitLimits(3, 18);
  }
  private to(v: number): void {
    this.S.target = v;
    this.slider?.set(Math.round(v * 100));
    sfx('blip', 0.3);
  }
  tick(dt: number): void {
    this.demo.update(dt);
  }
  update(): void {}
  exit(): void {
    this.demo.stop();
    this.S.target = 0;
    this.slider = null;
  }
}
