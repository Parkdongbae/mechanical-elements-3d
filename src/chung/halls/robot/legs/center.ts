// 방 가운데 볼거리(주인 구역, 전시대 아님 — 일반 원리):
//  ① 네 발 로봇 다리 한 짝을 3배로 키운 관절 모형 — 관절 셋(옆 벌림·앞뒤·무릎)이 함께 돌아 발끝이 디딤·듦을 되풀이한다.
//  ② 두 카메라로 거리 재기 — 공이 가까워지고 멀어지면 두 카메라 그림 속 공 자리의 차이(시차)가 달라진다.

import * as THREE from 'three';
import type { Ctx } from '../common';
import { roundPlinth, boxPlinth, light, canvasTex, wordWrap, ROBOT_INK } from '../common';
import { FONT, css, roundRect } from '../../../../musk/kit/text';
import { emissive } from '../../../../musk/kit/mats';
import { TEXT } from '../data';
import { RigBuilder, rbox, cylX, cylZ, caps, limbShell } from './rig';
import { LAB_STYLE, quadMats } from './quad';

const C = TEXT.center;
const COL = { abd: 0xffb020, hip: 0x5fb4ff, knee: 0x3cdc8a };

/** 크게 만든 다리 */
export const BIG_LEG: [number, number] = [-6.0, 0.6];
/** 두 카메라 탁자(가운데) */
export const EYES: [number, number] = [-0.9, -1.3];

const S = 3;
const L1 = 0.33 * S;
const L2 = 0.34 * S;
const PL_H = 0.25;
const HIP = 1.5;

/** 비스듬히 세운 설명판(캔버스 한 장, 받침 기둥) */
function lectern(c: Ctx, x: number, z: number, yaw: number, w: number, ratio: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void): void {
  const W = 1024;
  const Hh = Math.round(W * ratio);
  const tex = canvasTex(W, Hh, (g) => {
    g.fillStyle = '#0d131b';
    roundRect(g, 0, 0, W, Hh, 26);
    g.fill();
    g.strokeStyle = css(ROBOT_INK);
    g.lineWidth = 6;
    roundRect(g, 3, 3, W - 6, Hh - 6, 24);
    g.stroke();
    draw(g, W, Hh);
  });
  const h = w * ratio;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.8, roughness: 0.35 }));
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const yc = 1.0 + h / 2 * Math.cos(0.35);
  plate.position.set(0, yc, 0.02);
  plate.rotation.x = -0.35;
  g.add(plate);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.03), c.M.frame);
  back.position.set(0, yc, 0);
  back.rotation.x = -0.35;
  g.add(back);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, yc, 0.1), c.M.frame);
  post.position.set(0, yc / 2, -0.05);
  g.add(post);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.4), c.M.frame);
  foot.position.set(0, 0.02, -0.05);
  g.add(foot);
  // 설명판 글은 움직이지 않으므로 정적 묶음으로(합치기)
  g.updateMatrixWorld(true);
  for (const m of [...g.children]) {
    m.applyMatrix4(g.matrix);
    c.statics.add(m);
  }
  c.kit.collider.addCircle(x, z, 0.35);
}

function text(g: CanvasRenderingContext2D, lines: string[], x: number, y: number, lh: number): number {
  lines.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}

// ───────── ① 크게 만든 다리 ─────────

function bigLeg(c: Ctx): { update(dt: number): void; dispose(): void } {
  const [x, z] = BIG_LEG;
  roundPlinth(c, x, z, 1.05, PL_H, true);
  const st = LAB_STYLE;
  const b = new RigBuilder();
  b.bone('base', null, [0, 0, 0]);
  b.bone('hipx', 'base', [0, HIP, 0]);
  b.bone('hipy', 'hipx', [0, 0, 0.075 * S]);
  b.bone('knee', 'hipy', [0, -L1, 0]);
  // 몸통 한 귀퉁이(다리 뒤쪽 = −z) + 받쳐 주는 기둥
  b.add('base', rbox(0.9, 0.5, 0.5, 0.12, 2), st.shell, 'shell', { p: [0, HIP + 0.05, -0.42] });
  b.add('base', rbox(0.7, 0.06, 0.4, 0.02, 1), st.dark, 'mech', { p: [0, HIP + 0.32, -0.42] });
  b.add('base', cylX(0.05, 0.9, 12), st.dark, 'mech', { p: [0, HIP - 0.2, -0.7] });
  b.add('base', caps(0.07, HIP - 0.1, 12), st.dark, 'mech', { p: [0, (HIP - 0.1) / 2, -0.72] });
  // ① 옆 벌림 관절 표시 고리(축 = x, 몸통에 고정)
  b.add('base', new THREE.TorusGeometry(0.25, 0.018, 8, 48).rotateY(Math.PI / 2), COL.abd, 'glow', { p: [0.24, HIP, 0] });
  // 옆 벌림 모터
  b.add('hipx', cylX(0.18, 0.39, 24), st.dark, 'mech');
  b.add('hipx', cylX(0.135, 0.405, 24), 0x8e98a4, 'mech');
  // ② 앞뒤 모터 + 고리(축 = z)
  b.add('hipy', cylZ(0.216, 0.225, 28), st.dark, 'mech');
  b.add('hipy', cylZ(0.15, 0.24, 24), 0x9aa4b0, 'mech', { p: [0, 0, 0.006] });
  b.add('hipy', new THREE.TorusGeometry(0.27, 0.02, 8, 56), COL.hip, 'glow', { p: [0, 0, 0.13] });
  // 넓적다리 외장
  b.add('hipy', limbShell(L1 * 0.92, 0.186, 0.12, 0.62, 24), st.shell, 'shell', { p: [0, -0.06, 0] });
  // ③ 무릎 모터 + 고리
  b.add('knee', cylZ(0.126, 0.21, 24), st.dark, 'mech');
  b.add('knee', cylZ(0.084, 0.222, 20), 0x9aa4b0, 'mech');
  b.add('knee', new THREE.TorusGeometry(0.17, 0.018, 8, 48), COL.knee, 'glow', { p: [0, 0, 0.12] });
  // 정강이 + 발바닥
  b.add('knee', caps(0.063, L2 - 0.06, 14), 0x1a1c20, 'mech', { p: [0, -(L2 - 0.06) / 2 - 0.03, 0] });
  b.add('knee', new THREE.SphereGeometry(0.108, 18, 12), 0x0c0d0f, 'mech', { p: [0, -L2, 0], s: [1, 0.85, 1] });
  const qm = quadMats();
  const rig = b.build({ shell: qm.shell, mech: qm.mech, glow: qm.glow }, 'big-leg');
  rig.group.position.set(x, PL_H, z);
  c.kit.root.add(rig.group);
  const hipx = rig.byName.hipx!;
  const hipy = rig.byName.hipy!;
  const knee = rig.byName.knee!;
  const footR = 0.108 * 0.85;
  let t = 0;
  const pose = (fx: number, fy: number, gamma: number): void => {
    hipx.rotation.set(gamma, 0, 0);
    const px = fx;
    const py = fy;
    let d = Math.hypot(px, py);
    d = Math.min(d, L1 + L2 - 1e-3);
    const phi = Math.atan2(px, -py);
    const beta = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const a1 = phi - beta;
    const kx = L1 * Math.sin(a1);
    const ky = -L1 * Math.cos(a1);
    const ffx = Math.sin(phi) * d;
    const ffy = -Math.cos(phi) * d;
    const a2 = Math.atan2(ffx - kx, -(ffy - ky));
    hipy.rotation.set(0, 0, a1);
    knee.rotation.set(0, 0, a2 - a1);
  };
  // 발끝 길: 디딤(60%) 동안 바닥을 따라 앞 → 뒤, 듦(40%) 동안 들려서 뒤 → 앞
  const step = (k: number): { fx: number; fy: number; g: number } => {
    const reach = 0.42;
    const ground = -HIP + footR;
    if (k < 0.6) {
      const s = k / 0.6;
      return { fx: reach - 2 * reach * s, fy: ground, g: 0 };
    }
    const s = (k - 0.6) / 0.4;
    const e = s * s * (3 - 2 * s);
    return { fx: -reach + 2 * reach * e, fy: ground + Math.sin(Math.PI * s) * 0.36, g: Math.sin(Math.PI * s) * 0.12 };
  };
  const p0 = step(0);
  pose(p0.fx, p0.fy, p0.g);
  // 설명판(다리 남서쪽, 남동쪽을 봄 — 길에서 다리를 가리지 않게)
  lectern(c, x - 1.75, z + 1.25, 0.55, 1.6, 0.74, (g, W, H) => {
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = '#9fd0ff';
    g.font = `700 36px ${FONT}`;
    g.fillText(C.leg.kicker, 50, 36);
    g.fillStyle = '#ffffff';
    g.font = `900 62px ${FONT}`;
    let y = text(g, wordWrap(g, C.leg.title, W - 100), 50, 84, 70) + 10;
    g.fillStyle = '#c9d3e2';
    g.font = `500 36px ${FONT}`;
    y = text(g, wordWrap(g, C.leg.body, W - 100), 50, y, 48) + 14;
    const cols = [COL.abd, COL.hip, COL.knee];
    g.font = `700 36px ${FONT}`;
    C.leg.legend.forEach((l, i) => {
      g.fillStyle = css(cols[i]!);
      g.beginPath();
      g.arc(66, y + 21 + i * 52, 15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#eaf1ff';
      g.fillText(l, 96, y + 2 + i * 52);
    });
    g.fillStyle = '#8fa2b8';
    g.font = `500 28px ${FONT}`;
    text(g, wordWrap(g, C.leg.scale, W - 100), 50, H - 64, 34);
  });
  light(c, [x + 1.2, c.kit.ceiling - 0.25, z + 2.6], [x, 1.0, z], { intensity: 420, angle: 0.38, shadow: c.kit.quality === 'high', far: 12 });
  return {
    update(dt: number) {
      t += dt;
      const k = (t % 4.2) / 4.2;
      const p = step(k);
      pose(p.fx, p.fy, p.g);
    },
    dispose() {
      rig.dispose();
    }
  };
}

// ───────── ② 두 카메라로 거리 재기 ─────────

function eyes(c: Ctx): { update(dt: number): void; dispose(): void } {
  const [x, z] = EYES;
  const top = 0.8;
  const hd = 1.5;
  boxPlinth(c, x, z, 0.42, hd, top, true);
  const camY = top + 0.34;
  const camZ = z + hd - 0.2;
  const base = 0.4;
  const dark = c.P.get('ey:dark', () => new THREE.MeshStandardMaterial({ color: 0x2a313b, metalness: 0.5, roughness: 0.4 }));
  const lensM = c.P.get('ey:lens', () => new THREE.MeshStandardMaterial({ color: 0x0b0d10, metalness: 0.3, roughness: 0.15 }));
  const ringM = c.P.get('ey:ring', () => new THREE.MeshStandardMaterial({ color: 0x3a6ea8, metalness: 0.6, roughness: 0.3 }));
  // 카메라 막대와 기둥
  const bar = new THREE.Mesh(new THREE.BoxGeometry(base + 0.3, 0.12, 0.14), dark);
  bar.position.set(x, camY, camZ);
  c.statics.add(bar);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, camY - top - 0.06, 0.06), dark);
  post.position.set(x, (top + camY - 0.06) / 2, camZ);
  c.statics.add(post);
  const cams: THREE.Vector3[] = [];
  for (const s of [-1, 1]) {
    const cx = x + (s * base) / 2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), dark);
    body.position.set(cx, camY, camZ);
    c.statics.add(body);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 20).rotateX(Math.PI / 2), ringM);
    ring.position.set(cx, camY, camZ - 0.095);
    c.statics.add(ring);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.032, 20).rotateX(Math.PI / 2), lensM);
    lens.position.set(cx, camY, camZ - 0.1);
    c.statics.add(lens);
    cams.push(new THREE.Vector3(cx, camY, camZ - 0.115));
  }
  // 공이 오가는 길(탁자 위 홈)
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 2.3), dark);
  rail.position.set(x, top + 0.006, z - 0.1);
  c.statics.add(rail);
  const ball = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, camY - top, 8), dark);
  stick.position.y = -(camY - top) / 2;
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), emissive(0xff8a1c, 1.2));
  ball.add(stick, sphere);
  c.kit.root.add(ball);
  // 시선(카메라 → 공)
  const lineGeo = new THREE.BufferGeometry();
  const lp = new Float32Array(12);
  lineGeo.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.85 }));
  lines.frustumCulled = false;
  c.kit.root.add(lines);
  // 화면(탁자 북쪽 끝, 남쪽을 봄): 위 = 제목·설명, 아래 = 두 카메라 그림과 자리 차이
  const SW = 1024;
  const SH = 640;
  const cv = document.createElement('canvas');
  cv.width = SW;
  cv.height = SH;
  const g = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sw = 1.9;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, (sw * SH) / SW), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.35 }));
  const scrY = 1.75;
  const scrZ = z - hd - 0.05;
  screen.position.set(x, scrY, scrZ);
  c.kit.root.add(screen);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.06, (sw * SH) / SW + 0.06, 0.05), c.M.frame);
  frame.position.set(x, scrY, scrZ - 0.03);
  c.statics.add(frame);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, scrY, 0.06), c.M.frame);
    leg.position.set(x + s * (sw / 2 - 0.1), scrY / 2, scrZ - 0.06);
    c.statics.add(leg);
  }
  const E = C.eyes;
  const f = 1.8;
  const draw = (Z: number): void => {
    g.clearRect(0, 0, SW, SH);
    g.fillStyle = '#0d131b';
    roundRect(g, 0, 0, SW, SH, 24);
    g.fill();
    g.strokeStyle = css(ROBOT_INK);
    g.lineWidth = 6;
    roundRect(g, 3, 3, SW - 6, SH - 6, 22);
    g.stroke();
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.fillStyle = '#9fd0ff';
    g.font = `700 28px ${FONT}`;
    g.fillText(E.kicker, 40, 30);
    g.fillStyle = '#ffffff';
    g.font = `900 48px ${FONT}`;
    g.fillText(E.title, 40, 66);
    g.fillStyle = '#c9d3e2';
    g.font = `500 26px ${FONT}`;
    const yb = text(g, wordWrap(g, E.body, SW - 80), 40, 130, 34);
    // 두 그림
    const iw = 430;
    const ih = 200;
    const iy = yb + 30;
    const us: number[] = [];
    [E.left, E.right].forEach((label, i) => {
      const ix = 40 + i * (iw + 84);
      g.fillStyle = '#1b2633';
      roundRect(g, ix, iy, iw, ih, 12);
      g.fill();
      g.strokeStyle = '#4a5a70';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(ix + iw / 2, iy + 8);
      g.lineTo(ix + iw / 2, iy + ih - 8);
      g.stroke();
      // 공 자리: u = f·(공 x − 카메라 x)/Z (왼쪽 카메라에서는 공이 가운데보다 오른쪽)
      const camX = i === 0 ? -base / 2 : base / 2;
      const u = (f * (0 - camX)) / Z;
      us.push(u);
      const r = Math.min(70, (f * 0.09 * (iw / 2)) / Z);
      g.fillStyle = '#ff8a1c';
      g.beginPath();
      g.arc(ix + iw / 2 + u * (iw / 2), iy + ih / 2, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c9d3e2';
      g.font = `700 24px ${FONT}`;
      g.fillText(label, ix, iy + ih + 10);
    });
    // 자리 차이 막대
    const dy = iy + ih + 52;
    const d = us[0]! - us[1]!;
    const k = Math.min(1, d / 1.6);
    g.fillStyle = '#c9d3e2';
    g.font = `700 24px ${FONT}`;
    g.fillText(E.diff, 40, dy);
    g.fillStyle = '#26303c';
    roundRect(g, 300, dy + 2, 420, 24, 12);
    g.fill();
    g.fillStyle = '#ffb020';
    roundRect(g, 300, dy + 2, Math.max(24, 420 * k), 24, 12);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `800 26px ${FONT}`;
    g.fillText(E.dist(Z), 750, dy);
    tex.needsUpdate = true;
  };
  // 아래 작은 글(그대로)
  lectern(c, x + 0.95, z + hd - 0.15, -0.5, 0.9, 0.36, (gg, W) => {
    gg.textBaseline = 'top';
    gg.textAlign = 'left';
    gg.font = `700 40px ${FONT}`;
    gg.fillStyle = '#ffb020';
    gg.fillText(E.near, 44, 40);
    gg.fillStyle = '#9fd0ff';
    gg.fillText(E.far, 44, 104);
    gg.fillStyle = '#8fa2b8';
    gg.font = `500 28px ${FONT}`;
    text(gg, wordWrap(gg, E.note, W - 88), 44, 176, 36);
  });
  light(c, [x + 1.4, c.kit.ceiling - 0.25, z + 1.2], [x, 1.0, z - 0.4], { intensity: 380, angle: 0.45 });
  let t = 0;
  let acc = 1;
  const nearZ = 0.45;
  const farZ = 2.6;
  return {
    update(dt: number) {
      t += dt;
      // 공이 천천히 멀어졌다가 다시 가까워진다(한 번 오가는 데 10초)
      const s = 0.5 - 0.5 * Math.cos((t / 10) * Math.PI * 2);
      const Z = nearZ + (farZ - nearZ) * s;
      const bz = camZ - 0.115 - Z;
      ball.position.set(x, camY, bz);
      for (let i = 0; i < 2; i++) {
        const cp = cams[i]!;
        lp.set([cp.x, cp.y, cp.z, x, camY, bz], i * 6);
      }
      lineGeo.attributes.position!.needsUpdate = true;
      acc += dt;
      if (acc > 0.12) {
        acc = 0;
        draw(Z);
      }
    },
    dispose() {
      lineGeo.dispose();
      tex.dispose();
    }
  };
}

export function buildCenter(c: Ctx): { update(dt: number): void; dispose(): void } {
  const a = bigLeg(c);
  const b = eyes(c);
  return {
    update(dt: number) {
      a.update(dt);
      b.update(dt);
    },
    dispose() {
      a.dispose();
      b.dispose();
    }
  };
}
