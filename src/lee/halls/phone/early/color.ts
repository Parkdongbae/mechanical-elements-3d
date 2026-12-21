// phone-color 「화면이 컬러가 되려면」: 선 틀 위 화소 판(6 × 4 화소, 화소마다 빨강·초록·파랑 세 칸 — 아주 크게 키운 모형).
// 확대가 작으면 판이 작고, 세 칸 위에 「눈에 보이는 색」 판이 덮여 한 색으로 보인다. 확대를 올리면 판이 커지고 덮개가 옅어져 세 칸이 드러난다.
// 칸마다 밝기 슬라이더 → 세 칸 밝기와 섞인 색이 함께 바뀐다. 왼쪽 작은 판은 흑백 화면의 한 점(밝기만).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, type TagItem, light, lerp } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, head, tail } from './ui';

const CX = -20.6;
const CZ = 4.4;
const CY = 1.75;
const NX = 6;
const NY = 4;
const PITCH = 0.42;

export function buildColor(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.color;
  // 선 틀(뒤판 + 다리)
  const FW = NX * PITCH + 0.5;
  const FH = NY * PITCH + 0.5;
  const back = new THREE.Mesh(new THREE.BoxGeometry(FW, FH, 0.08), c.M.caseBlack);
  back.position.set(CX, CY, CZ - 0.06);
  c.statics.add(back);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(FW + 0.06, 0.04, 0.1), c.M.glow);
  rim.position.set(CX, CY + FH / 2, CZ - 0.06);
  c.statics.add(rim);
  for (const dx of [-FW / 2 + 0.25, FW / 2 - 0.25]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, CY - FH / 2, 0.08), c.M.frame);
    leg.position.set(CX + dx, (CY - FH / 2) / 2, CZ - 0.06);
    c.statics.add(leg);
  }
  const foot = new THREE.Mesh(new THREE.BoxGeometry(FW, 0.06, 0.6), c.M.frame);
  foot.position.set(CX, 0.03, CZ - 0.06);
  c.statics.add(foot);
  c.kit.collider.addBox(CX, CZ - 0.06, FW / 2 + 0.1, 0.35);
  // 흑백 한 점(왼쪽 작은 판)
  const bwMat = new THREE.MeshBasicMaterial({ color: 0x808080 });
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), bwMat);
  bw.position.set(CX - FW / 2 - 0.55, 1.35, CZ);
  c.kit.root.add(bw);
  const bwBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.05), c.M.caseBlack);
  bwBack.position.set(CX - FW / 2 - 0.55, 1.35, CZ - 0.03);
  const bwLeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.13, 0.05), c.M.frame);
  bwLeg.position.set(CX - FW / 2 - 0.55, 0.565, CZ - 0.03);
  c.statics.add(bwBack, bwLeg);
  tags.push({ text: T.bw, pos: [CX - FW / 2 - 0.55, 1.68, CZ + 0.02] }, { text: T.rgb, pos: [CX, CY + FH / 2 + 0.16, CZ] }, { text: T.scale, pos: [CX, 0.32, CZ + 0.3], color: 0x8a9aa0 });

  // 화소 판(움직이는 묶음)
  const grid = new THREE.Group();
  grid.position.set(CX, CY, CZ);
  c.kit.root.add(grid);
  const sub = new THREE.BoxGeometry(PITCH / 3 - 0.02, PITCH - 0.03, 0.03);
  const subMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const subs = new THREE.InstancedMesh(sub, subMat, NX * NY * 3);
  const m4 = new THREE.Matrix4();
  let n = 0;
  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      for (let k = 0; k < 3; k++) {
        const x = (i - (NX - 1) / 2) * PITCH + (k - 1) * (PITCH / 3);
        const y = (j - (NY - 1) / 2) * PITCH;
        subs.setMatrixAt(n, m4.makeTranslation(x, y, 0));
        subs.setColorAt(n, new THREE.Color(0xffffff));
        n++;
      }
    }
  }
  grid.add(subs);
  // 가운데 화소 하나를 둘러싼 테
  const frame = new THREE.Mesh(new THREE.RingGeometry(PITCH * 0.68, PITCH * 0.72, 4, 1, Math.PI / 4), c.M.glowSoft);
  frame.position.set(-PITCH / 2, -PITCH / 2, 0.02);
  frame.scale.set(1, 1, 1);
  grid.add(frame);
  // 「눈에 보이는 색」 덮개
  const mixMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false });
  const mix = new THREE.Mesh(new THREE.PlaneGeometry(NX * PITCH, NY * PITCH), mixMat);
  mix.position.z = 0.03;
  mix.renderOrder = 2;
  grid.add(mix);
  light(c, [CX + 0.5, 5.8, CZ + 3], [CX, CY, CZ], { intensity: 110, angle: 0.4, lens: 'mid' });

  const rgb = [0.9, 0.55, 0.15];
  let zoom = 0.15;
  let zoomNow = zoom;
  const demo = new Demo();
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  const sl: { set(v: number): void }[] = [];
  const col = new THREE.Color();
  const base = [new THREE.Color(0xff2a2a), new THREE.Color(0x2aff4a), new THREE.Color(0x2a6aff)];
  const apply = (): void => {
    for (let p = 0; p < NX * NY; p++) {
      for (let k = 0; k < 3; k++) subs.setColorAt(p * 3 + k, col.copy(base[k]!).multiplyScalar(0.08 + 0.92 * rgb[k]!));
    }
    subs.instanceColor!.needsUpdate = true;
    mixMat.color.setRGB(rgb[0]!, rgb[1]!, rgb[2]!, THREE.SRGBColorSpace);
    const avg = (rgb[0]! + rgb[1]! + rgb[2]!) / 3;
    bwMat.color.setRGB(avg, avg, avg, THREE.SRGBColorSpace);
    const hex = `#${mixMat.color.getHexString(THREE.SRGBColorSpace)}`;
    card?.set('■', T.mixed, hex);
    const el = (card as unknown as { el?: HTMLElement } | null)?.el;
    if (el) (el.querySelector('strong') as HTMLElement).style.color = hex;
  };
  apply();
  const zoomApply = (): void => {
    grid.scale.setScalar(lerp(0.32, 1, zoomNow));
    mixMat.opacity = Math.max(0, 1 - zoomNow * 1.4);
    mix.visible = mixMat.opacity > 0.01;
  };
  zoomApply();

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      sl.length = 0;
      sl.push(x.panel.slider({ label: T.zoom, min: 0, max: 100, value: Math.round(zoom * 100), ends: T.zoomEnds, format: () => '', onInput: (v) => ((zoom = v / 100), demo.stop()) }));
      (['r', 'g', 'b'] as const).forEach((key, k) =>
        sl.push(x.panel.slider({ label: T[key], min: 0, max: 2, value: Math.round(rgb[k]! * 2), format: (v) => T.levels[v] ?? '', onInput: (v) => ((rgb[k] = v / 2), demo.stop(), apply()) }))
      );
      card = x.panel.card();
      x.panel.text([T.count], 'mk-exp-note');
      demoButton(x, () =>
        demo.start([
          [0, () => ((zoom = 0), sl[0]?.set(0))],
          [1.2, () => ((zoom = 1), sl[0]?.set(100))],
          [3.5, () => ((rgb[0] = 1), (rgb[1] = 0), (rgb[2] = 0), sl[1]?.set(2), sl[2]?.set(0), sl[3]?.set(0), apply())],
          [5, () => ((rgb[1] = 1), sl[2]?.set(2), apply())],
          [6.5, () => ((rgb[2] = 1), sl[3]?.set(2), apply())],
          [8, () => ((zoom = 0), sl[0]?.set(0))]
        ])
      );
      tail(x, T);
      for (let k = 0; k < 3; k++) rgb[k] = Math.round(rgb[k]! * 2) / 2;
      apply();
      x.focus({ pos: [CX + 0.2, CY - 0.1, CZ + 4.2], target: [CX, CY - 0.1, CZ] });
      x.setOrbitLimits(2, 7);
    },
    update() {},
    exit() {
      demo.stop();
      card = null;
      sl.length = 0;
    }
  };
  c.kit.station({ id: 'phone-color', title: T.title, pos: [CX, CZ + 1.4], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.4, bubbleY: 2.0, desc: T.desc, experience: exp });

  return {
    update(dt) {
      demo.update(dt);
      const p = zoomNow;
      zoomNow += (zoom - zoomNow) * Math.min(1, dt * 3);
      if (Math.abs(p - zoomNow) > 1e-4) zoomApply();
    }
  };
}
