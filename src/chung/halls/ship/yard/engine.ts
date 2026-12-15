// 전시대: 처음 만든 선박 엔진(1979) — 피스톤·연결봉·크랭크축의 일반 원리를 보여 주는 6기통 단면 모형.
// 실린더 앞쪽 반을 잘라 피스톤이 오르내리는 것이 보이고, 크랭크축 끝의 축이 프로펠러를 돌린다.
// 체험: 크랭크축 각도 슬라이더(또는 저절로 돌리기). 실제 엔진의 치수·힘을 옮긴 것이 아니다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, boxPlinth, tagSheet, rootLabel, RUST } from '../common';
import { TEXT } from '../data';
import { propeller } from '../hull';
import { emissive } from '../../../../musk/kit/mats';
import { mergeStatic } from '../../../../musk/kit/merge';
import { sfx } from '../../../../musk/kit/audio';

const TH = 0.5;
const N = 6;
const PITCH = 0.25; // 실린더 간격(x)
const R = 0.085; // 크랭크 반지름
const ROD = 0.36; // 연결봉 길이
const BORE = 0.075; // 실린더 반지름
const AXIS_Y = 0.2; // 크랭크축 높이(받침 위)
// 점화 순서 위상(6기통, 60° 간격을 섞은 순서)
const PHASE = [0, 240, 120, 300, 60, 180].map((d) => (d * Math.PI) / 180);

export interface EngineDisplay {
  update(dt: number, t: number): void;
}

export function buildEngine(c: Ctx, pos: [number, number]): EngineDisplay {
  const [px, pz] = pos;
  const kit = c.kit;
  const P = c.P;
  boxPlinth(c, px, pz, 1.25, 0.6, TH);
  const root = new THREE.Group();
  const x0 = -((N - 1) * PITCH) / 2 - 0.25; // 엔진 가운데를 왼쪽으로 조금(오른쪽에 축·프로펠러)
  root.position.set(px, TH, pz);
  kit.root.add(root);
  const green = P.get('sh:engine', () => new THREE.MeshStandardMaterial({ color: 0x4f7a6a, roughness: 0.45, metalness: 0.5 }));
  const steel = P.get('sh:plateSteel', () => new THREE.MeshStandardMaterial({ color: 0x8e979f, roughness: 0.42, metalness: 0.75 }));
  const bright = P.get('sh:polished', () => new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.18, metalness: 0.95 }));
  const linerM = P.get('sh:liner', () => new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.3, metalness: 0.8, side: THREE.DoubleSide }));
  const stat = new THREE.Group();
  root.add(stat);
  const len = (N - 1) * PITCH + 0.3;
  const cx = x0 + ((N - 1) * PITCH) / 2;
  // 바닥판(베드플레이트)과 뒤쪽 몸체(뒤 반만 — 앞은 잘라 냄)
  const bed = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.42), green);
  bed.position.set(cx, 0.04, 0);
  stat.add(bed);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.82, 0.05), green);
  backWall.position.set(cx, 0.08 + 0.41, -0.19);
  stat.add(backWall);
  // 실린더 머리 덮개(위, 뒤 반)
  const head = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.22), green);
  head.position.set(cx, AXIS_Y + R + ROD + 0.2, -0.08);
  stat.add(head);
  // 실린더 라이너(뒤 반 원통) + 위 배기 밸브 통
  const topY = AXIS_Y + R + ROD + 0.15; // 실린더 위 끝
  for (let i = 0; i < N; i++) {
    const x = x0 + i * PITCH;
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(BORE + 0.008, BORE + 0.008, 0.32, 20, 1, true, Math.PI / 2, Math.PI), linerM);
    liner.position.set(x, topY - 0.16, 0);
    stat.add(liner);
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.12, 10), steel);
    valve.position.set(x, topY + 0.16, -0.04);
    stat.add(valve);
    // 크랭크 칸막이(A자 틀)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, AXIS_Y + R + ROD - 0.05, 0.36), green);
    frame.position.set(x + PITCH / 2, 0.08 + (AXIS_Y + R + ROD - 0.05) / 2, -0.01);
    if (i < N - 1) stat.add(frame);
  }
  // 배기관(위 뒤를 따라)
  const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 14), steel);
  exh.rotation.z = Math.PI / 2;
  exh.position.set(cx, topY + 0.24, -0.12);
  stat.add(exh);
  // 축과 프로펠러(오른쪽)
  const shaftLen = 0.7;
  const shaftX0 = x0 + (N - 1) * PITCH + 0.15;
  const crank = new THREE.Group(); // x 축으로 돈다
  crank.position.set(0, AXIS_Y, 0);
  root.add(crank);
  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len + shaftLen, 14), bright);
  main.rotation.z = Math.PI / 2;
  main.position.x = cx + shaftLen / 2;
  crank.add(main);
  for (let i = 0; i < N; i++) {
    const x = x0 + i * PITCH;
    const a = PHASE[i]!;
    const throwG = new THREE.Group();
    throwG.rotation.x = a;
    for (const dx of [-0.045, 0.045]) {
      const web = new THREE.Mesh(new THREE.BoxGeometry(0.03, R + 0.08, 0.1), steel);
      web.position.set(x + dx, R / 2, 0);
      throwG.add(web);
      // 반대쪽 무게추
      const cw = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.14), steel);
      cw.position.set(x + dx, -0.055, 0);
      throwG.add(cw);
    }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 12), bright);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(x, R, 0);
    throwG.add(pin);
    crank.add(throwG);
  }
  const fly = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 32), steel);
  fly.rotation.z = Math.PI / 2;
  fly.position.x = shaftX0 + 0.05;
  crank.add(fly);
  const prop = propeller(0.2, P.get('sh:bronze', () => new THREE.MeshStandardMaterial({ color: 0xc9933f, roughness: 0.3, metalness: 0.85 })));
  prop.position.set(shaftX0 + shaftLen - 0.05, 0, 0);
  crank.add(prop);
  // 축 받침
  const brg = new THREE.Mesh(new THREE.BoxGeometry(0.08, AXIS_Y, 0.12), green);
  brg.position.set(shaftX0 + 0.3, AXIS_Y / 2, 0);
  stat.add(brg);
  // 피스톤·연결봉·불꽃: 같은 모양 여섯 개씩이라 InstancedMesh 하나씩(그리기 호출 3)
  const pistons = new THREE.InstancedMesh(new THREE.CylinderGeometry(BORE, BORE, 0.1, 20), bright, N);
  const rodGeo = new THREE.BoxGeometry(0.026, ROD, 0.04);
  rodGeo.translate(0, ROD / 2, 0);
  const rods = new THREE.InstancedMesh(rodGeo, steel, N);
  const flashes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 12, 8), emissive(0xffa040, 5), N);
  pistons.castShadow = rods.castShadow = true;
  root.add(pistons, rods, flashes);
  // 움직이지 않는 부분은 관 전체 statics 로 옮겨 다른 전시의 같은 재질과 함께 합친다(그리기 호출 줄이기)
  root.updateMatrixWorld(true);
  c.statics.attach(stat);
  mergeStatic(crank);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const ax = new THREE.Vector3(1, 0, 0);
  rootLabel(c, root,
    tagSheet(
      [
        { text: TEXT.engine.labels.piston, pos: [x0 - 0.25, topY - 0.05, 0.1] },
        { text: TEXT.engine.labels.rod, pos: [x0 - 0.25, AXIS_Y + 0.25, 0.1] },
        { text: TEXT.engine.labels.crank, pos: [x0 - 0.25, AXIS_Y - 0.06, 0.15] },
        { text: TEXT.engine.labels.shaft, pos: [shaftX0 + 0.35, AXIS_Y + 0.28, 0.05] },
        { text: TEXT.simple, pos: [cx, 0.02, 0.56], pitch: 1.15, color: RUST }
      ],
      0.045
    )
  );
  const st = { a: 0, auto: true };
  const apply = (): void => {
    crank.rotation.x = st.a;
    for (let i = 0; i < N; i++) {
      const x = x0 + i * PITCH;
      const th = st.a + PHASE[i]!;
      // 크랭크 핀(y, z): 축 기준 각 th, 위 = 윗사점
      const py = R * Math.cos(th);
      const pzz = R * Math.sin(th);
      const yp = py + Math.sqrt(ROD * ROD - pzz * pzz); // 피스톤 핀 높이(축 기준)
      m4.compose(v.set(x, AXIS_Y + yp + 0.05, 0), q.identity(), one);
      pistons.setMatrixAt(i, m4);
      m4.compose(v.set(x, AXIS_Y + py, pzz), q.setFromAxisAngle(ax, Math.atan2(-pzz, yp - py)), one);
      rods.setMatrixAt(i, m4);
      // 윗사점 근처에서 불꽃(연료가 타며 피스톤을 민다)
      const near = Math.cos(th);
      const fs = near > 0.93 ? Math.min(1, (near - 0.93) * 14) : 0.0001;
      m4.compose(v.set(x, AXIS_Y + R + ROD + 0.12, 0), q.identity(), v.clone().set(fs, fs * 0.6, fs));
      flashes.setMatrixAt(i, m4);
    }
    pistons.instanceMatrix.needsUpdate = rods.instanceMatrix.needsUpdate = flashes.instanceMatrix.needsUpdate = true;
  };
  apply();
  const exp = new EngineExperience(st, apply);
  kit.station({
    id: 'first-engine',
    title: TEXT.engine.title,
    pos: [px, pz + 0.95],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.4,
    bubbleY: TH + 1.25,
    verb: TEXT.engine.verb,
    experience: exp,
    view: { pos: [px + 0.5, TH + 1.0, pz + 2.6], target: [px, TH + 0.42, pz] }
  });
  return {
    update(dt: number): void {
      if (st.auto) {
        st.a = (st.a + dt * 1.6) % (Math.PI * 2);
        apply();
        exp.sync();
      }
    }
  };
}

class EngineExperience implements Experience {
  private slider: ReturnType<ExperienceCtx['panel']['slider']> | null = null;
  private autoBtn: HTMLButtonElement | null = null;
  constructor(
    private st: { a: number; auto: boolean },
    private apply: () => void
  ) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.engine;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.st.auto = false;
    this.slider = x.panel.slider({
      label: T.slider,
      min: 0,
      max: 360,
      value: Math.round((this.st.a * 180) / Math.PI),
      format: (v) => `${v}°`,
      onInput: (v) => {
        this.st.auto = false;
        this.st.a = (v * Math.PI) / 180;
        this.apply();
        if (this.autoBtn) this.autoBtn.textContent = T.auto;
      }
    });
    this.autoBtn = x.panel.button(T.auto, () => {
      this.st.auto = !this.st.auto;
      if (this.autoBtn) this.autoBtn.textContent = this.st.auto ? T.stop : T.auto;
      sfx('blip');
    }, true);
    x.panel.text([T.know, TEXT.simple], 'mk-exp-note');
  }
  sync(): void {
    if (this.slider) this.slider.set(Math.round((this.st.a * 180) / Math.PI) % 360);
  }
  update(): void {}
  exit(): void {
    this.st.auto = true;
    this.slider = null;
    this.autoBtn = null;
  }
}
