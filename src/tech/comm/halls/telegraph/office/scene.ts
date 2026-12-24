// ★ 전신국 체험 전용 장면: 1800년대 전신국 방(나무 벽·바닥, 창 밖 전신 기둥), 책상 위 전건·음향기·기록기(종이 띠)·전지 상자·기름 램프,
// 벽의 부호표 판. 장면은 방과 떨어진 곳(ORIGIN)에 지어 두고 체험 때만 isolate 로 보인다. 빛은 장면 안에 따로 둔다.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { canvasTex, tagSheet, wire, TG_COLOR, TG_CREAM, OIL } from '../common';
import { MORSE, OFFICE } from '../data';
import { KeyModel, RecorderModel, batteryJar } from '../b/models';
import { MORSE_ORDER } from '../b/sim';
import { emissive } from '../../../../../musk/kit/mats';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';

/** 장면 자리(방 바깥, 남쪽 멀리) */
export const ORIGIN = new THREE.Vector3(0, 0, 80);
/** 책상 윗면 높이 */
export const DESK_Y = 0.78;

/** 음향기: 두 코일 위 황동 막대가 전류가 흐르면 내려와 딸깍 */
export class SounderModel {
  readonly group = new THREE.Group();
  private bar = new THREE.Group();
  private a = 0;
  private on = false;
  constructor(c: Ctx, k = 1) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.16 * k, 0.02 * k, 0.11 * k), c.M.woodDark);
    base.position.y = 0.01 * k;
    this.group.add(base);
    for (const sx of [-1, 1]) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * k, 0.016 * k, 0.05 * k, 14), c.M.coil);
      coil.position.set(sx * 0.022 * k, 0.045 * k, 0);
      this.group.add(coil);
    }
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.014 * k, 0.08 * k, 0.02 * k), c.M.brass);
    post.position.set(-0.06 * k, 0.05 * k, 0);
    this.group.add(post);
    this.bar.position.set(-0.06 * k, 0.088 * k, 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.13 * k, 0.012 * k, 0.02 * k), c.M.brass);
    b.position.x = 0.065 * k;
    this.bar.add(b);
    this.group.add(this.bar);
    const stop = new THREE.Mesh(new THREE.BoxGeometry(0.012 * k, 0.11 * k, 0.012 * k), c.M.brassDark);
    stop.position.set(0.07 * k, 0.065 * k, -0.02 * k);
    this.group.add(stop);
  }
  set(on: boolean): void {
    this.on = on;
  }
  update(dt: number): void {
    this.a += ((this.on ? 1 : 0) - this.a) * Math.min(1, dt * 40);
    this.bar.rotation.z = -this.a * 0.12;
  }
}

export interface OfficeScene {
  group: THREE.Group;
  key: KeyModel;
  rec: RecorderModel;
  sounder: SounderModel;
  /** 받는 신호 불빛 */
  flash: THREE.MeshStandardMaterial;
  update(dt: number): void;
}

export function buildOfficeScene(c: Ctx): OfficeScene {
  const g = new THREE.Group();
  g.name = 'telegraph:office';
  g.position.copy(ORIGIN);
  g.visible = false;
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd9c7a3, roughness: 0.9 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x5a3c22, roughness: 0.8 });
  // 방(4 × 3.2 × 3)
  const RW = 4;
  const RD = 3.2;
  const RH = 3;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);
  for (let i = -RW / 2 + 0.2; i < RW / 2; i += 0.2) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.004, RD), c.M.woodDark);
    s.position.set(i, 0.002, 0);
    g.add(s);
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH), wallMat);
  back.position.set(0, RH / 2, -RD / 2);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(RD, RH), wallMat);
  left.rotation.y = Math.PI / 2;
  left.position.set(-RW / 2, RH / 2, 0);
  const right = left.clone();
  right.rotation.y = -Math.PI / 2;
  right.position.x = RW / 2;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), new THREE.MeshStandardMaterial({ color: 0x3a2818, roughness: 0.9 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = RH;
  g.add(back, left, right, ceil);
  // 벽 아래 나무 판자
  const wain = new THREE.Mesh(new THREE.BoxGeometry(RW, 0.9, 0.03), c.M.woodDark);
  wain.position.set(0, 0.45, -RD / 2 + 0.015);
  g.add(wain);
  // 창(왼쪽 뒤) + 창 밖 하늘·전신 기둥
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.9), new THREE.MeshBasicMaterial({ color: 0xbcd6e6 }));
  sky.position.set(-1.1, 1.85, -RD / 2 + 0.01);
  g.add(sky);
  const frameM = c.M.wood;
  for (const [w, h, x, y] of [
    [1.1, 0.06, -1.1, 2.32],
    [1.1, 0.06, -1.1, 1.38],
    [0.06, 1.0, -1.64, 1.85],
    [0.06, 1.0, -0.56, 1.85],
    [0.04, 0.9, -1.1, 1.85],
    [1.0, 0.04, -1.1, 1.85]
  ] as const) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), frameM);
    f.position.set(x, y, -RD / 2 + 0.03);
    g.add(f);
  }
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.001), new THREE.MeshBasicMaterial({ color: 0x4a3420 }));
  pole.position.set(-1.3, 1.85, -RD / 2 + 0.012);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.001), new THREE.MeshBasicMaterial({ color: 0x4a3420 }));
  arm.position.set(-1.3, 2.15, -RD / 2 + 0.012);
  g.add(pole, arm);
  const lineOut = wire([-1.15, 2.17, -RD / 2 + 0.013], [-0.6, 2.05, -RD / 2 + 0.013], 0.004, c.M.ink, 0.04, 8);
  g.add(lineOut);
  // 벽을 따라 방 안으로 들어오는 전선
  g.add(wire([-0.55, 2.05, -RD / 2 + 0.02], [0.2, DESK_Y + 0.05, -RD / 2 + 0.6], 0.005, c.M.ink, 0.3, 16));
  // 책상
  const desk = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.85), c.M.wood);
  top.position.y = DESK_Y - 0.025;
  desk.add(top);
  for (const sx of [-0.82, 0.82])
    for (const sz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, DESK_Y - 0.05, 0.06), c.M.woodDark);
      leg.position.set(sx, (DESK_Y - 0.05) / 2, sz);
      desk.add(leg);
    }
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.04), c.M.woodDark);
  drawer.position.set(0, DESK_Y - 0.12, 0.41);
  desk.add(drawer);
  desk.position.set(0, 0, -0.45);
  g.add(desk);
  const dy = DESK_Y;
  // 전건(앞 가운데 왼쪽), 음향기(오른쪽), 기록기(가운데 뒤), 전지 상자(왼쪽 뒤)
  const key = new KeyModel(c, 1.6);
  key.group.position.set(-0.25, dy, -0.2);
  g.add(key.group);
  const sounder = new SounderModel(c, 1.5);
  sounder.group.position.set(0.5, dy, -0.25);
  g.add(sounder.group);
  const rec = new RecorderModel(c, 1.7);
  rec.group.position.set(0.05, dy, -0.62);
  rec.speed = 70;
  g.add(rec.group);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.18), c.M.woodDark);
  box.position.set(-0.6, dy + 0.08, -0.65);
  g.add(box);
  for (const dx of [-0.08, 0.08]) {
    const j = batteryJar(c, 1.2);
    j.position.set(-0.6 + dx, dy + 0.16, -0.65);
    g.add(j);
  }
  // 받는 신호 불빛(음향기 곁 작은 등)
  const flash = emissive(0xffd27a, 0.05) as THREE.MeshStandardMaterial;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), flash);
  bulb.position.set(0.72, dy + 0.05, -0.35);
  g.add(bulb);
  // 기름 램프
  const lamp = new THREE.Group();
  const lf = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.03, 16), c.M.brass);
  const lb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), c.M.brass);
  lb.position.y = 0.07;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.18, 14), new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffb050, emissiveIntensity: 1.8, transparent: true, opacity: 0.85 }));
  glass.position.y = 0.2;
  lamp.add(lf, lb, glass);
  lamp.position.set(0.75, dy, -0.7);
  g.add(lamp);
  const pl = new THREE.PointLight(OIL, 2.2, 6, 1.6);
  pl.position.set(0.75, dy + 0.35, -0.6);
  g.add(pl);
  const amb = new THREE.HemisphereLight(0xfff1d8, 0x3a2818, c.bright ? 1.4 : 0.8);
  g.add(amb);
  const sun = new THREE.DirectionalLight(0xdfeaff, c.bright ? 1.2 : 0.5);
  sun.position.set(-2, 3, 1);
  sun.target.position.set(0, 0.8, -0.5);
  g.add(sun, sun.target);
  // 부호표 판(뒤 벽 오른쪽)
  const keys = MORSE_ORDER;
  const tex = canvasTex(800, 620, (x) => {
    x.fillStyle = '#2a1d10';
    roundRect(x, 0, 0, 800, 620, 20);
    x.fill();
    x.fillStyle = css(TG_CREAM);
    roundRect(x, 14, 14, 772, 592, 14);
    x.fill();
    x.fillStyle = '#3a2810';
    x.font = `900 34px ${FONT}`;
    x.textBaseline = 'top';
    x.fillText(OFFICE.labels.table, 34, 28);
    x.font = `800 30px ui-monospace, Consolas, monospace`;
    keys.forEach((k, i) => {
      const col = Math.floor(i / 12);
      const row = i % 12;
      const px = 34 + col * 252;
      const py = 84 + row * 43;
      x.fillStyle = css(TG_COLOR);
      x.fillText(k, px, py);
      x.fillStyle = '#1d1a16';
      x.fillText(
        [...MORSE[k]!].map((s) => (s === '.' ? '·' : '−')).join(' '),
        px + 40,
        py
      );
    });
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.78), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  board.position.set(0.95, 1.75, -RD / 2 + 0.02);
  g.add(board);
  // 시계(벽)
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 28), c.M.woodDark);
  clock.rotation.x = Math.PI / 2;
  clock.position.set(0.05, 2.35, -RD / 2 + 0.03);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.13, 28), c.M.paper);
  face.position.set(0.05, 2.35, -RD / 2 + 0.052);
  g.add(clock, face);
  // 의자
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.42), c.M.wood);
  seat.position.set(-0.05, 0.46, 0.45);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.04), c.M.wood);
  backrest.position.set(-0.05, 0.7, 0.66);
  g.add(seat, backrest);
  // 이름표
  const t = tagSheet(
    [
      { text: OFFICE.labels.key, pos: [-0.52, dy + 0.2, -0.22], color: TG_COLOR },
      { text: OFFICE.labels.sounder, pos: [0.5, dy + 0.3, -0.32], color: TG_COLOR },
      { text: OFFICE.labels.recorder, pos: [0.05, dy + 0.42, -0.62], color: TG_COLOR },
      { text: OFFICE.labels.battery, pos: [-0.6, dy + 0.36, -0.65], color: TG_COLOR },
      { text: OFFICE.labels.lamp, pos: [0.82, dy + 0.42, -0.72], color: TG_COLOR },
      { text: OFFICE.labels.pole, pos: [-1.1, 2.42, -RD / 2 + 0.06], color: TG_COLOR }
    ],
    0.045
  );
  g.add(t);
  return {
    group: g,
    key,
    rec,
    sounder,
    flash,
    update(dt: number): void {
      key.update(dt);
      sounder.update(dt);
      rec.update(dt);
    }
  };
}
