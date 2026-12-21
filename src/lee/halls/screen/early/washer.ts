// screen-washer 「세탁기의 탈수」: 실물 크기 드럼 세탁기(형태만) 옆에, 탈수 통을 위에서 본 큰 모형(지름 1.5 m)을 둔다.
// 옷은 통 벽에 눌려 둥글게 돌고, 물방울은 벽 구멍을 지나 가던 방향(접선)으로 곧게 날아간다.
// 통 회전 슬라이더로 빠르기를 바꾸고, 「구멍 막기」로 물이 못 빠지는 것을 본다. 물기 숫자는 모형 값이다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, type TagItem, boxPlinth, canvasTex, clamp01, light } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, focusEarly, head, tail } from './ui';

const WX = -11.7;
const WZ = 8.6;
const DX = -8.2;
const DZ = 8.8;
const DY = 0.98; // 큰 모형 바닥 높이
export const WASHER_STATION: [number, number] = [-9.9, 6.0];
const R = 0.75;
const WH = 0.34;
const N = 72;

export function buildWasher(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.washer;

  // ── 실물 크기 세탁기(드럼형: 0.6 × 0.85 × 0.62) ──
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 0.62), c.M.appliance);
  body.position.set(WX, 0.05 + 0.425, WZ);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.64), c.M.cream);
  top.position.set(WX, 0.05 + 0.865, WZ);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.56), c.M.caseGrey);
  base.position.set(WX, 0.025, WZ);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 10, 32), c.M.caseSilver);
  ring.position.set(WX, 0.5, WZ + 0.315);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.19, 32), new THREE.MeshPhysicalMaterial({ color: 0x4a6a80, transparent: true, opacity: 0.55, roughness: 0.08 }));
  glass.position.set(WX, 0.5, WZ + 0.316);
  const cp = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.01), c.M.caseGrey);
  cp.position.set(WX, 0.84, WZ + 0.315);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 14), c.M.caseSilver);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(WX - 0.12, 0.84, WZ + 0.325);
  c.statics.add(body, top, base, ring, glass, cp, knob);
  c.kit.collider.addBox(WX, WZ, 0.34, 0.34);
  // 큰 모형 받침대
  boxPlinth(c, DX, DZ, 1.05, 1.05, 0.12, true);
  const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.0, DY - 0.12 - 0.04, 2.0), c.M.plinth);
  tbl.position.set(DX, 0.12 + (DY - 0.12 - 0.04) / 2, DZ);
  c.statics.add(tbl);
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.08, R + 0.08, 0.04, 40), c.M.caseGrey);
  deck.position.set(DX, DY - 0.02, DZ);
  c.statics.add(deck);
  c.kit.collider.addBox(DX, DZ, 1.0, 1.0);
  light(c, [DX + 0.6, 5.9, DZ - 3.0], [DX, 1.0, DZ], { intensity: 210, angle: 0.45, lens: 'warm', color: 0xffe9cf });

  // ── 움직이는 부분 ──
  const dyn = new THREE.Group();
  dyn.position.set(DX, DY, DZ);
  c.kit.root.add(dyn);
  const drum = new THREE.Group();
  dyn.add(drum);
  const holeTex = canvasTex(1024, 128, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 1024, 128);
    g.globalCompositeOperation = 'destination-out';
    for (let r = 0; r < 3; r++) for (let i = 0; i < 40; i++) {
      g.beginPath();
      g.arc(12.8 + i * 25.6 + (r % 2 ? 12.8 : 0), 24 + r * 40, 6.5, 0, Math.PI * 2);
      g.fill();
    }
  });
  holeTex.wrapS = THREE.RepeatWrapping;
  const wallMat = new THREE.MeshStandardMaterial({ map: holeTex, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xc4ccd6, metalness: 0.6, roughness: 0.4 });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WH, 72, 1, true), wallMat);
  wall.position.y = WH / 2;
  const rimM = new THREE.Mesh(new THREE.TorusGeometry(R, 0.015, 8, 72), c.M.caseSilver);
  rimM.rotation.x = Math.PI / 2;
  rimM.position.y = WH;
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshStandardMaterial({ color: 0x59636e, side: THREE.DoubleSide, roughness: 0.7 }));
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.01;
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.006, R + 0.006, WH, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8a23a, roughness: 0.6, side: THREE.DoubleSide }));
  cover.position.y = WH / 2;
  cover.visible = false;
  drum.add(wall, rimM, bottom, cover);
  // 옷: 탈수할 때처럼 통 벽에 눌려 붙은 젖은 천 여섯 장(주름진 휜 천, 통과 같이 돈다)
  const NC = 6;
  const clothG = clothSheet(R - 0.03, 0.72, WH * 0.78);
  const cloth = new THREE.InstancedMesh(clothG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide }), NC);
  const cm = new THREE.Matrix4();
  const palette = [0x4f74b8, 0xc75a5a, 0xd9b54a, 0x5aa37f, 0x8e62b0, 0xe8e2d4];
  for (let i = 0; i < NC; i++) {
    const a = (i / NC) * Math.PI * 2 + (i % 2 ? 0.12 : -0.05);
    const sy = 0.82 + 0.18 * ((i * 37) % 5) / 4;
    cm.compose(new THREE.Vector3(0, WH * 0.5 + (i % 3 - 1) * 0.015, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a), new THREE.Vector3(1, sy, 1));
    cloth.setMatrixAt(i, cm);
    cloth.setColorAt(i, new THREE.Color(palette[i]!));
  }
  cloth.frustumCulled = false;
  drum.add(cloth);
  // 물방울
  const dropMat = new THREE.MeshBasicMaterial({ color: 0x4ab4ff });
  const dropM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), dropMat, N);
  dropM.frustumCulled = false;
  dyn.add(dropM);
  const st = { a: new Float32Array(N), r: new Float32Array(N), y: new Float32Array(N), fly: new Uint8Array(N), px: new Float32Array(N), pz: new Float32Array(N), vx: new Float32Array(N), vz: new Float32Array(N), life: new Float32Array(N) };
  for (let i = 0; i < N; i++) {
    st.a[i] = Math.random() * Math.PI * 2;
    st.r[i] = R - 0.085 - Math.random() * 0.02;
    st.y[i] = 0.06 + Math.random() * (WH - 0.12);
  }
  // 화살표: 벽이 옷을 안쪽으로 미는 힘(통과 함께 돈다), 물방울의 곧은 길(제자리 기준선)
  const coneG = new THREE.ConeGeometry(0.035, 0.11, 10);
  coneG.rotateZ(Math.PI / 2); // 끝이 +x
  const inward = new THREE.InstancedMesh(coneG, new THREE.MeshBasicMaterial({ color: 0xff7a3a }), 4);
  inward.frustumCulled = false;
  drum.add(inward);
  const lineG = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
  lineG.rotateZ(Math.PI / 2); // 길이 방향 x
  const path = new THREE.Mesh(lineG, new THREE.MeshBasicMaterial({ color: 0xffe36a, transparent: true, opacity: 0.85 }));
  path.position.set(R + 0.5, WH * 0.5 + 0.02, 0);
  path.scale.set(0.001, 1, 1);
  dyn.add(path);
  // 곧은 길 기준: a = 0 쪽 벽에서 +z 쪽으로 곧게 가는 선(접선)
  path.rotation.y = Math.PI / 2;
  path.position.set(R, WH * 0.5, 0);
  const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 10), new THREE.MeshBasicMaterial({ color: 0xffe36a }));
  arrowTip.rotation.x = Math.PI / 2;
  dyn.add(arrowTip);

  tags.push(
    { text: T.tagWasher, pos: [WX, 0.06, WZ + 0.52], yaw: Math.PI, pitch: 0.55, color: 0x8a9aa0 },
    { text: T.tagDrum, pos: [DX, DY + 0.7, DZ - R - 0.3], yaw: Math.PI, color: 0xdfe8f2 },
    { text: T.tagCloth, pos: [DX - 0.3, DY + 0.55, DZ - 0.42], yaw: Math.PI, color: 0xf2c94c },
    { text: T.tagHole, pos: [DX - R - 0.75, DY + 0.34, DZ + 0.28], yaw: Math.PI, color: 0x8fd0ff },
    { text: T.tagWall, pos: [DX + R + 0.9, DY + 0.5, DZ - 0.55], yaw: Math.PI, color: 0xff9a4a },
    { text: T.tagStraight, pos: [DX + R + 0.9, DY + 0.15, DZ + 0.95], yaw: Math.PI, color: 0xffe36a },
    { text: T.tagScale, pos: [DX, 0.14, DZ + 1.15], yaw: Math.PI, pitch: 0.55, color: 0x8a9aa0 }
  );

  // ── 상태 ──
  let slider = 0.5;
  let blocked = false;
  let wet = 1;
  let omega = 0;
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let mWet: { set(k: number, text?: string): void } | null = null;
  let blockBtn: HTMLButtonElement | null = null;
  let sSpin: { set(v: number): void } | null = null;
  let inExp = false;
  const demo = new Demo();
  const setSpin = (k: number): void => {
    slider = k;
    sSpin?.set(Math.round(k * 100));
    refresh();
  };
  const refresh = (): void => {
    mWet?.set(wet, wet > 0.6 ? T.wetHigh : wet > 0.2 ? T.wetMid : T.wetLow);
    if (blockBtn) blockBtn.textContent = blocked ? T.unblock : T.block;
    if (blocked) card?.set('✕', T.cardBlock[0]!, T.cardBlock[1]);
    else if (slider < 0.12) card?.set('○', T.cardStill[0]!, T.cardStill[1]);
    else card?.set('➚', T.cardSpin[0]!, T.cardSpin[1]);
  };
  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      inExp = true;
      wet = 1;
      blocked = false;
      sSpin = x.panel.slider({ label: T.spin, min: 0, max: 100, step: 1, value: Math.round(slider * 100), ends: T.spinEnds, format: (v) => `${v}%`, onInput: (v) => (demo.stop(), (slider = v / 100), refresh()) });
      blockBtn = x.panel.button(blocked ? T.unblock : T.block, () => (demo.stop(), (blocked = !blocked), refresh()));
      x.panel.button(T.refill, () => (demo.stop(), (wet = 1), refresh()));
      // 시범 보기: 천천히(물이 거의 안 빠짐) → 빠르게(물방울이 구멍으로 곧게) → 구멍 막기(못 빠짐) → 구멍 열기
      demoButton(x, () =>
        demo.start([
          [0, () => ((wet = 1), (blocked = false), setSpin(0.05))],
          [2.4, () => setSpin(0.35)],
          [6.0, () => setSpin(1)],
          [10.5, () => ((wet = 1), (blocked = true), refresh())],
          [14.5, () => ((blocked = false), refresh())],
          [19.0, () => setSpin(0.5)]
        ])
      );
      mWet = x.panel.meter(T.meterWet);
      card = x.panel.card();
      tail(x, T);
      refresh();
      focusEarly(x, { pos: [DX + 1.9, DY + 2.2, DZ - 2.6], target: [DX - 0.1, DY + 0.1, DZ + 0.1] }, [DX - 0.3, DY + 0.1, DZ]);
      x.setOrbitLimits(1.6, 6);
    },
    update() {},
    exit() {
      demo.stop();
      inExp = false;
      blocked = false;
      card = mWet = sSpin = null;
      blockBtn = null;
    }
  };
  c.kit.station({ id: 'screen-washer', title: T.title, pos: WASHER_STATION, object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.0, desc: T.desc, experience: exp });

  const m4 = new THREE.Matrix4();
  const hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const p3 = new THREE.Vector3();
  let rot = 0;
  void sSpin;
  let fresh = 0;
  return {
    update(dt) {
      demo.update(dt);
      // 아무도 체험하지 않을 때는 물기가 다 빠지면 다시 묻혀 늘 물방울이 날아가는 모습을 보인다
      if (!inExp && wet < 0.05) wet = 1;
      const tw = slider < 0.04 ? 0 : slider;
      omega += (tw * 7.5 - omega) * Math.min(1, dt * 2.5);
      rot += omega * dt;
      drum.rotation.y = -rot; // 위에서 볼 때 반시계(+y 회전의 반대) — 물방울은 아래 식과 맞춘다
      cover.visible = blocked;
      refresh();
      const spd = omega * R; // 접선 속도
      // 물기: 구멍이 열려 있고 돌면 줄어든다
      if (!blocked && omega > 0.5) wet = Math.max(0, wet - dt * 0.0035 * omega * omega);
      const nvis = Math.round(N * wet);
      for (let i = 0; i < N; i++) {
        if (st.fly[i]) {
          st.px[i] = st.px[i]! + st.vx[i]! * dt;
          st.pz[i] = st.pz[i]! + st.vz[i]! * dt;
          st.life[i] = st.life[i]! - dt;
          if (st.life[i]! <= 0) {
            st.fly[i] = 0;
            st.a[i] = Math.random() * Math.PI * 2;
          }
          p3.set(st.px[i]!, st.y[i]!, st.pz[i]!);
          m4.compose(p3, q, one);
          dropM.setMatrixAt(i, m4);
        } else if (i >= nvis) {
          dropM.setMatrixAt(i, hide);
        } else {
          // 통과 함께 돈다(위에서 본 각도: drum.rotation.y = −rot → 각 a 는 +rot 만큼 돈다)
          st.a[i] = st.a[i]! + omega * dt;
          const a = st.a[i]!;
          const rr = st.r[i]!;
          const x = Math.cos(a) * rr;
          const z = Math.sin(a) * rr;
          // 열려 있고 충분히 빠르면 구멍으로 빠진다
          if (!blocked && omega > 0.9 && Math.random() < dt * 0.35 * omega) {
            st.fly[i] = 1;
            st.px[i] = x;
            st.pz[i] = z;
            // 접선 방향: 위치가 (cos a, −sin a)·r 이고 a 가 늘 때의 속도
            st.vx[i] = -Math.sin(a) * spd;
            st.vz[i] = Math.cos(a) * spd;
            st.life[i] = 1.15;
            fresh++;
          }
          p3.set(x, st.y[i]!, z);
          m4.compose(p3, q, one);
          dropM.setMatrixAt(i, m4);
        }
      }
      dropM.instanceMatrix.needsUpdate = true;
      // 안쪽으로 미는 화살표(통과 함께 돈다)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const k = 0.15 + 0.85 * clamp01(omega / 6);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI - a);
        m4.compose(p3.set(Math.cos(a) * (R - 0.2 - 0.05 * k), WH + 0.02, Math.sin(a) * (R - 0.2 - 0.05 * k)), q, new THREE.Vector3(k * 1.6, k * 1.6, k * 1.6));
        inward.setMatrixAt(i, m4);
      }
      inward.instanceMatrix.needsUpdate = true;
      q.identity();
      // 곧은 길 기준선: 벽 한 점에서 접선으로 뻗는 선(길이는 속도에 비례)
      const len = Math.min(1.0, 0.1 + 0.16 * omega);
      path.visible = omega > 0.5;
      path.scale.set(len, 1, 1);
      path.rotation.y = 0;
      path.rotation.set(0, 0, 0);
      path.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
      path.position.set(R + 0.01, WH * 0.5, len / 2);
      arrowTip.visible = path.visible;
      arrowTip.position.set(R + 0.01, WH * 0.5, len + 0.04);
      arrowTip.rotation.set(Math.PI / 2, 0, 0);
      void fresh;
    }
  };
}

/** 통 벽에 눌린 젖은 천 한 장: 반지름 r 의 원통 면 조각(각 폭 span, 높이 h)에 주름을 준다. 가운데 각은 0(+x 쪽) */
function clothSheet(r: number, span: number, h: number): THREE.BufferGeometry {
  const NU = 28;
  const NV = 10;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NV; j++) {
    const v = j / NV;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      // 가장자리는 조금 말리고(안쪽으로), 가운데는 세로 주름
      const th = (u - 0.5) * span * (1 - 0.06 * Math.sin(v * Math.PI * 3 + u * 5));
      const edge = Math.pow(Math.abs(u - 0.5) * 2, 3) * 0.03 + Math.pow(Math.abs(v - 0.5) * 2, 4) * 0.02;
      const fold = 0.012 * Math.sin(u * 19 + v * 2.5) + 0.007 * Math.sin(u * 43 - v * 6);
      const rr = r - 0.012 - edge - Math.max(0, fold);
      const y = (v - 0.5) * h + 0.012 * Math.sin(u * 9.0);
      pos.push(Math.cos(th) * rr, y, Math.sin(th) * rr);
    }
  }
  for (let j = 0; j < NV; j++) {
    for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i;
      const b = a + 1;
      const c2 = a + NU + 1;
      const d = c2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
