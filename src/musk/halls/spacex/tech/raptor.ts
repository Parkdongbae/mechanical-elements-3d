// 랩터 엔진 단면(실물 크기): 시험대 위 탱크 둘 → 관 → 터보펌프 → 분사판 → 연소실 → 목 → 노즐 → 불꽃.
// 앞쪽 반을 잘라 낸 모형이라 안의 흐름 점이 처음부터 끝까지 이어져 보인다.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../types';
import { TEXT } from '../data';
import { type Ctx, plinth, light } from './common';
import { Flame, FlowDots, lightPool } from '../../../kit/fx';
import { darkMetal, emissive, glass, stainless } from '../../../kit/mats';
import { textPlane, css } from '../../../kit/text';

const LOX = 0x5fb8ff;
const CH4 = 0xffa64d;
const HOT = 0xffe6c8;

/** 엔진 바깥 단면(노즐 출구 y = 0 에서 위로) [반지름, 높이] */
function engineProfile(): [number, number][] {
  const pts: [number, number][] = [
    [0.67, 0],
    [0.65, 0.03]
  ];
  const exitR = 0.65;
  const throatR = 0.19;
  const bellLen = 1.5;
  for (let i = 1; i <= 14; i++) {
    const s = i / 14;
    pts.push([throatR + (exitR - throatR) * (1 - s * s), s * bellLen]);
  }
  pts.push([0.24, 1.6], [0.3, 1.72], [0.3, 2.25], [0.37, 2.3], [0.37, 2.46], [0.24, 2.6], [0.001, 2.66]);
  return pts;
}

/** 단면 띠(잘린 면) — 바깥 선과 두께 t 만큼 안쪽 선 사이. side = ±1(x 쪽) */
function cutFace(prof: [number, number][], t: number, side: 1 | -1): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  const outer = prof.filter((p) => p[0] > 0.01);
  s.moveTo(side * outer[0]![0], outer[0]![1]);
  for (const [r, y] of outer) s.lineTo(side * r, y);
  for (let i = outer.length - 1; i >= 0; i--) {
    const [r, y] = outer[i]!;
    s.lineTo(side * Math.max(0.005, r - t), y);
  }
  s.closePath();
  return new THREE.ShapeGeometry(s, 2);
}

/** 앞쪽 반을 잘라 낸 회전체(뒤쪽 반, z ≤ 0) */
function backHalf(prof: [number, number][], mat: THREE.Material, segs = 32): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.LatheGeometry(
      prof.map(([r, y]) => new THREE.Vector2(r, y)),
      segs,
      Math.PI / 2,
      Math.PI
    ),
    mat
  );
}

class RaptorExperience implements Experience {
  private x: ExperienceCtx | null = null;
  private note: HTMLElement | null = null;
  constructor(private ex: RaptorExhibit) {}
  enter(x: ExperienceCtx): void {
    this.x = x;
    const T = TEXT.raptor;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    x.panel.slider({
      label: T.throttle,
      min: 40,
      max: 100,
      step: 1,
      value: Math.round(this.ex.throttle * 100),
      format: (v) => `${v}%`,
      onInput: (v) => (this.ex.throttle = v / 100)
    });
    x.panel.text(T.flow, 'mk-exp-note');
    x.panel.choices(T.steps, (i) => this.step(i), 0);
    this.note = x.panel.text('', 'mk-exp-small');
    const leg = x.panel.text('', 'mk-exp-small');
    leg.innerHTML = `<span style="color:${css(LOX)}">●</span> ${T.legendLox} &nbsp; <span style="color:${css(CH4)}">●</span> ${T.legendCh4}`;
    x.setOrbitLimits(2.2, 9);
    this.step(0, true);
  }
  private step(i: number, first = false): void {
    const e = this.ex;
    const views: [number, number, number, number, number, number][] = [
      [2.8, 6.2, 4.6, 0, 5.6, 0],
      [1.6, 4.9, 2.6, 0, 4.4, 0],
      [1.2, 3.8, 2.2, 0, 3.4, 0],
      [2.2, 1.6, 3.6, 0, 1.1, 0]
    ];
    const v = views[i]!;
    const [px, pz] = e.pos;
    const y0 = e.base;
    this.x?.focus({ pos: [px + v[0], y0 + v[1], pz + v[2]], target: [px + v[3], y0 + v[4], pz + v[5]] }, first ? 1.1 : 0.8);
    if (this.note) this.note.textContent = TEXT.raptor.stepNotes[i] ?? '';
    e.highlight(i);
  }
  update(): void {}
  exit(): void {
    this.ex.highlight(-1);
    this.ex.throttle = 0.8;
    this.x = null;
  }
}

export class RaptorExhibit {
  throttle = 0.8;
  readonly pos: [number, number];
  /** 받침 윗면 높이 */
  readonly base = 0.3;
  private flame: Flame;
  private dots: FlowDots[] = [];
  private impellers: THREE.Object3D[] = [];
  private marker: THREE.Mesh;
  private markerPts: THREE.Vector3[] = [];
  private hotMat: THREE.MeshStandardMaterial;

  constructor(c: Ctx, pos: [number, number]) {
    this.pos = pos;
    const [px, pz] = pos;
    const kit = c.kit;
    plinth(c, px, pz, 1.5, this.base);
    const obj = new THREE.Group();
    obj.position.y = this.base;
    const Ye = 1.55; // 노즐 출구 높이(받침 위)

    // ── 시험대 틀 ──
    const frameStatic = new THREE.Group();
    const post = (x: number, z: number): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 5.8, 0.1), c.M.frame);
      m.position.set(x, 2.9, z);
      frameStatic.add(m);
    };
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(sx * 0.95, sz * 0.95);
    const beam = (len: number, x: number, y: number, z: number, alongX: boolean): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(alongX ? len : 0.08, 0.08, alongX ? 0.08 : len), c.M.frame);
      m.position.set(x, y, z);
      frameStatic.add(m);
    };
    for (const y of [5.76, Ye + 2.95]) {
      beam(1.98, 0, y, -0.95, true);
      beam(1.98, 0, y, 0.95, true);
      beam(1.98, -0.95, y, 0, false);
      beam(1.98, 0.95, y, 0, false);
    }
    // 엔진을 거는 짐벌 받침(앞뒤 가로대 → 엔진 머리)
    beam(1.9, 0, Ye + 2.95, 0, false);
    const gimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.3, 16), c.M.frame);
    gimbal.position.set(0, Ye + 2.78, 0);
    frameStatic.add(gimbal);
    // 탱크 받침판
    const plate = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 2.0), c.M.frame);
    plate.position.set(0, 5.83, 0);
    frameStatic.add(plate);

    // ── 엔진(뒤쪽 반 + 잘린 면 + 안쪽 불빛) ──
    const prof = engineProfile();
    const shellMat = c.P.get('sx:raptorShell', () => {
      const m = stainless({ rough: 0.42, color: 0xa79f95 });
      m.side = THREE.DoubleSide;
      return m;
    });
    const cutMat = c.P.get('sx:cut', () => new THREE.MeshStandardMaterial({ color: 0xc8643a, roughness: 0.45, metalness: 0.5, emissive: 0x3a1206, side: THREE.DoubleSide }));
    const shell = backHalf(prof, shellMat, 40);
    shell.position.y = Ye;
    frameStatic.add(shell);
    for (const side of [1, -1] as const) {
      const f = new THREE.Mesh(cutFace(prof, 0.035, side), cutMat);
      f.position.y = Ye;
      frameStatic.add(f);
    }
    // 연소실 안 달아오른 벽(뒤쪽 반)
    this.hotMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff7a2a, emissiveIntensity: 2.2, side: THREE.DoubleSide });
    const hot = backHalf(
      [
        [0.18, 1.2],
        [0.2, 1.5],
        [0.27, 1.72],
        [0.27, 2.22]
      ],
      this.hotMat,
      24
    );
    hot.position.y = Ye;
    obj.add(hot);

    // ── 터보펌프 두 개(잘린 통 + 도는 날개) ──
    const pumpProf: [number, number][] = [
      [0.001, -0.3],
      [0.12, -0.3],
      [0.17, -0.24],
      [0.17, 0.24],
      [0.12, 0.3],
      [0.001, 0.3]
    ];
    const pumpY = Ye + 2.9;
    const impMat = c.P.get('sx:impeller', () => darkMetal({ color: 0x8c8f96, rough: 0.3 }));
    for (const sx of [-1, 1]) {
      const p = backHalf(pumpProf, shellMat, 20);
      p.position.set(sx * 0.66, pumpY, 0);
      frameStatic.add(p);
      for (const side of [1, -1] as const) {
        const f = new THREE.Mesh(cutFace(pumpProf, 0.025, side), cutMat);
        f.position.set(sx * 0.66, pumpY, 0);
        frameStatic.add(f);
      }
      const parts: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 6; k++) parts.push(new THREE.BoxGeometry(0.26, 0.36, 0.02).rotateY((k / 6) * Math.PI).toNonIndexed());
      parts.push(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 10).toNonIndexed());
      const imp = new THREE.Mesh(mergeGeometries(parts)!, impMat);
      imp.position.set(sx * 0.66, pumpY, -0.02);
      obj.add(imp);
      this.impellers.push(imp);
    }

    // ── 탱크 두 개(유리 + 안의 액체) ──
    const tankY = 6.28;
    const glassParts: THREE.BufferGeometry[] = [];
    const glassMat = c.P.get('sx:glass', () => glass(0xbfd8ee, 0.22));
    for (const [sx, col] of [
      [1, LOX],
      [-1, CH4]
    ] as const) {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 20), glassMat);
      g.position.set(sx * 0.55, tankY, 0);
      glassParts.push(new THREE.SphereGeometry(0.42, 32, 20).translate(sx * 0.55, tankY, 0).toNonIndexed());
      const liq = new THREE.Mesh(new THREE.SphereGeometry(0.38, 28, 16, 0, Math.PI * 2, Math.PI * 0.25, Math.PI * 0.75), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, transparent: true, opacity: 0.75, roughness: 0.2 }));
      liq.position.copy(g.position);
      obj.add(liq);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.02, 8, 40), c.M.frame);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(sx * 0.55, tankY, 0);
      frameStatic.add(ring);
      const label = textPlane(sx === 1 ? TEXT.raptor.legendLox : TEXT.raptor.legendCh4, 0.16, { color: css(col), weight: 800, glow: css(col) });
      label.position.set(sx * 0.55, tankY + 0.62, 0.05);
      obj.add(label);
    }

    // ── 흐름 길(탱크 → 펌프 → 분사판 → 연소실) ──
    const path = (sx: number): THREE.CatmullRomCurve3 => {
      const z = 0.06;
      return new THREE.CatmullRomCurve3(
        [
          [sx * 0.55, tankY, z],
          [sx * 0.55, tankY - 0.45, z],
          [sx * 0.62, 5.25, z],
          [sx * 0.66, pumpY + 0.42, z],
          [sx * 0.66, pumpY, z],
          [sx * 0.66, pumpY - 0.38, z],
          [sx * 0.46, Ye + 2.66, z],
          [sx * 0.18, Ye + 2.5, z],
          [sx * 0.06, Ye + 2.2, z]
        ].map(([a, b, cc]) => new THREE.Vector3(a, b, cc)),
        false,
        'centripetal'
      );
    };
    const curves = [path(1), path(-1)];
    // 관(유리) — 탱크 아래부터 펌프 위, 펌프 아래부터 분사판까지
    for (const sx of [1, -1]) {
      const V = (a: number, b: number): THREE.Vector3 => new THREE.Vector3(sx * a, b, 0.06);
      const segA = new THREE.CatmullRomCurve3([V(0.55, tankY - 0.4), V(0.62, 5.25), V(0.66, pumpY + 0.3)]);
      const segB = new THREE.CatmullRomCurve3([V(0.66, pumpY - 0.3), V(0.46, Ye + 2.66), V(0.3, Ye + 2.58)]);
      for (const s of [segA, segB]) {
        glassParts.push(new THREE.TubeGeometry(s, 24, 0.055, 10, false).toNonIndexed());
      }
    }
    const glassAll = new THREE.Mesh(mergeGeometries(glassParts)!, glassMat);
    glassAll.renderOrder = 3;
    obj.add(glassAll);
    this.dots.push(new FlowDots(curves[0]!, { count: 46, color: LOX, size: 0.09, speed: 1.4 }));
    this.dots.push(new FlowDots(curves[1]!, { count: 46, color: CH4, size: 0.09, speed: 1.4 }));
    // 연소실 → 목 → 노즐 → 불꽃 속까지(뜨거운 가스)
    const gas = new THREE.CatmullRomCurve3(
      [
        [0, Ye + 2.22, 0.06],
        [0, Ye + 1.9, 0.06],
        [0, Ye + 1.5, 0.06],
        [0, Ye + 0.8, 0.06],
        [0, Ye, 0.06],
        [0, Ye - 1.0, 0.06]
      ].map(([a, b, cc]) => new THREE.Vector3(a, b, cc))
    );
    this.dots.push(new FlowDots(gas, { count: 30, color: HOT, size: 0.13, speed: 2.4 }));
    // 뜨거운 가스는 노즐에서 넓게 퍼진다: 양옆 두 줄
    for (const sx of [-1, 1]) {
      const fan = new THREE.CatmullRomCurve3(
        [
          [sx * 0.03, Ye + 1.5, 0.08],
          [sx * 0.25, Ye + 0.8, 0.08],
          [sx * 0.5, Ye + 0.05, 0.08],
          [sx * 0.42, Ye - 0.9, 0.08]
        ].map(([a, b, cc]) => new THREE.Vector3(a, b, cc))
      );
      this.dots.push(new FlowDots(fan, { count: 14, color: HOT, size: 0.11, speed: 2.4 }));
    }
    for (const d of this.dots) obj.add(d);

    // ── 불꽃 + 받침 위 불빛 ──
    this.flame = new Flame({ length: 1.45, radius: 0.6, core: 0xf6f0ff, outer: 0x8a7bff, diamonds: 5 });
    this.flame.position.y = Ye;
    obj.add(this.flame);
    const pool = lightPool(1.2, 0xffa070, 0.55);
    pool.position.y = 0.01;
    obj.add(pool);

    // 강조 고리(체험 중)
    this.marker = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 8, 48), emissive(0xffffff, 4));
    this.marker.visible = false;
    obj.add(this.marker);
    this.markerPts = [new THREE.Vector3(0.55, tankY, 0.5), new THREE.Vector3(0, pumpY, 0.1), new THREE.Vector3(0, Ye + 2.0, 0.1), new THREE.Vector3(0, Ye + 0.4, 0.1)];

    frameStatic.position.set(px, this.base, pz);
    c.statics.add(frameStatic);
    kit.station({
      id: 'raptor-engine',
      title: TEXT.raptor.title,
      pos: pos,
      object: obj,
      pedestal: 'none',
      collide: 0,
      spot: false,
      reach: 3.2,
      bubbleY: 3.0,
      experience: new RaptorExperience(this)
    });
    light(c, [px + 2.6, 11.5, pz + 3.4], [px, 3.4, pz], { intensity: 520, angle: 0.36 });
  }

  highlight(i: number): void {
    this.marker.visible = i >= 0;
    if (i < 0) return;
    const p = this.markerPts[i]!;
    this.marker.position.copy(p);
    const r = [0.5, 0.3, 0.42, 0.75][i]!;
    this.marker.scale.setScalar(r / 0.5);
  }

  update(dt: number, t: number): void {
    this.flame.throttle = this.throttle;
    this.flame.update(dt, t);
    const k = 0.4 + this.throttle * 0.9;
    for (const d of this.dots) {
      d.update(dt * k);
    }
    for (const imp of this.impellers) imp.rotation.y += dt * (8 + 22 * this.throttle);
    this.hotMat.emissiveIntensity = 1.2 + this.throttle * 2.2 + Math.sin(t * 40) * 0.15;
    if (this.marker.visible) this.marker.rotation.z = t;
  }
}
