// phone-touch 「손가락을 아는 화면」: 받침 위에 아주 크게 키운 화면 단면을 층별로 띄워 놓았다(아래부터 화면 → 세로 전극 → 가로 전극 → 겉유리).
// 가로·세로 전극이 만나는 교차점(8 × 5)마다 작은 구슬. 큰 손가락 모형을 옮기면 가까운 교차점의 정전 용량 변화가 커져 구슬이 밝아지고,
// 손가락 아래 겉유리에 옅은 빛 원(전기장이 바뀌는 자리). 「장갑」이면 전기가 안 통해 값이 변하지 않는다. 값은 모형 값.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, boxPlinth, light, lerp, rod, roundPlinth } from '../common';
import { slabPhone } from './models';
import { EARLY } from '../data';
import { Demo, demoButton, head, tail } from './ui';

const TX = -13.6;
const TZ = 4.6;
const PH = 0.75;
const NC = 8;
const NR = 5;
const SW = 2.0;
const SD = 1.2;
const Y_DISP = PH + 0.08;
const Y_COL = PH + 0.2;
const Y_ROW = PH + 0.3;
const Y_GLASS = PH + 0.42;
const BIG: [number, number] = [-7.0, -2.4];

export function buildTouch(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.touch;
  boxPlinth(c, TX, TZ, SW / 2 + 0.15, SD / 2 + 0.15, PH);
  // 화면(아래층)
  const disp = new THREE.Mesh(new THREE.BoxGeometry(SW, 0.03, SD), c.P.get('ph:dispLayer', () => emissive(0x1b4f8a, 0.6)));
  disp.position.set(TX, Y_DISP, TZ);
  c.statics.add(disp);
  // 세로 전극(앞뒤로 긴 선 8개)·가로 전극(좌우로 긴 선 5개)
  const colX = (i: number): number => TX + (i - (NC - 1) / 2) * (SW / NC);
  const rowZ = (j: number): number => TZ + (j - (NR - 1) / 2) * (SD / NR);
  const eCol = c.P.get('ph:eCol', () => emissive(0x8fd0ff, 1.4));
  const eRow = c.P.get('ph:eRow', () => emissive(0xffd08a, 1.4));
  for (let i = 0; i < NC; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, SD), eCol);
    b.position.set(colX(i), Y_COL, TZ);
    c.statics.add(b);
  }
  for (let j = 0; j < NR; j++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(SW, 0.012, 0.035), eRow);
    b.position.set(TX, Y_ROW, rowZ(j));
    c.statics.add(b);
  }
  // 층을 받치는 기둥(네 귀퉁이)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.statics.add(rod([TX + sx * (SW / 2 - 0.03), PH, TZ + sz * (SD / 2 - 0.03)], [TX + sx * (SW / 2 - 0.03), Y_GLASS, TZ + sz * (SD / 2 - 0.03)], 0.012, c.M.caseSilver, 6));
  // 겉유리
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(SW + 0.04, 0.02, SD + 0.04),
    c.P.get('ph:coverGlass', () => new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, clearcoat: 1 }))
  );
  glass.position.set(TX, Y_GLASS, TZ);
  glass.renderOrder = 3;
  c.kit.root.add(glass);
  // 층 이름(앞 가장자리, 비스듬히)
  const names = T.layers;
  const ys = [Y_GLASS, Y_ROW, Y_COL, Y_DISP];
  names.forEach((nm, i) => tags.push({ text: nm, pos: [TX - SW / 2 - 0.42, ys[i]!, TZ + SD / 2 + 0.05], color: i === 1 ? 0xffd08a : i === 2 ? 0x8fd0ff : undefined }));
  tags.push({ text: T.scale, pos: [TX + 0.55, PH + 0.04, TZ + SD / 2 + 0.18], pitch: 0.5, color: 0x8a9aa0 });
  // 교차점 구슬
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), NC * NR);
  const m4 = new THREE.Matrix4();
  for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) dots.setMatrixAt(j * NC + i, m4.makeTranslation(colX(i), (Y_COL + Y_ROW) / 2, rowZ(j)));
  dots.setColorAt(0, new THREE.Color());
  c.kit.root.add(dots);
  // 손가락(크게 키움): 손가락 마디 둘 + 손톱
  const finger = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0b394, roughness: 0.6 });
  const f1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.34, 6, 16), skin);
  f1.position.y = 0.245;
  const f2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.3, 6, 16), skin);
  f2.position.set(0, 0.6, -0.13);
  f2.rotation.x = -0.55;
  const nail = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), c.M.white);
  nail.scale.set(0.9, 0.3, 1.2);
  nail.position.set(0, 0.2, -0.065);
  nail.rotation.x = Math.PI / 2;
  finger.add(f1, f2, nail);
  c.kit.root.add(finger);
  // 손가락 아래 빛 원
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x5ff0dc, transparent: true, opacity: 0.4, depthWrite: false, blending: c.bright ? THREE.NormalBlending : THREE.AdditiveBlending });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.renderOrder = 4;
  c.kit.root.add(glow);
  light(c, [TX + 0.6, 5.8, TZ + 3], [TX, PH + 0.3, TZ], { intensity: 160, angle: 0.36, lens: 'mid' }); // 그림자 예산(관 전체 3)은 구역마다 하나씩: 다음 세대 first, 체험 철탑, 지금 카메라
  // 크게 키운 판 꼴 터치 전화기(가운데 통로, 형태만)
  roundPlinth(c, BIG[0], BIG[1], 0.6, 0.14);
  const big = slabPhone(c, c.P.get('ph:slabScreen', () => emissive(0x1f6fb0, 1.1)));
  big.scale.setScalar(1.75 / 0.122);
  big.position.set(BIG[0], 0.14, BIG[1]);
  c.statics.add(big);
  tags.push({ text: EARLY.first.bigTag, pos: [BIG[0], 0.42, BIG[1] + 0.62] });
  light(c, [BIG[0] + 2, 6.2, BIG[1] + 3], [BIG[0], 1.0, BIG[1]], { intensity: 130, angle: 0.28, lens: 'mid' });

  let fx = 0.62;
  let fz = 0.4;
  let near = 0.05;
  let glove = 0;
  const cur = { x: fx, z: fz, n: near };
  const demo = new Demo();
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  const sl: { set(v: number): void }[] = [];
  let handPick: { set(i: number): void } | null = null;
  const dim = new THREE.Color(c.bright ? 0x5a6670 : 0x2a3640);
  const hot = new THREE.Color(0x5ff0dc);
  const col = new THREE.Color();
  let lastKey = '';
  const apply = (): void => {
    const wx = TX + (cur.x - 0.5) * SW;
    const wz = TZ + (cur.z - 0.5) * SD;
    const h = lerp(0, 0.55, cur.n);
    finger.position.set(wx, Y_GLASS + 0.012 + h, wz);
    const k0 = glove ? 0 : Math.max(0, 1 - cur.n * 1.3);
    let best = -1;
    let bestK = 0;
    for (let j = 0; j < NR; j++) {
      for (let i = 0; i < NC; i++) {
        const d2 = (colX(i) - wx) ** 2 + (rowZ(j) - wz) ** 2;
        const k = k0 * Math.exp(-d2 / 0.03);
        dots.setColorAt(j * NC + i, col.copy(dim).lerp(hot, Math.min(1, k)));
        const s = 1 + k * 1.6;
        dots.setMatrixAt(j * NC + i, m4.makeScale(s, s, s).setPosition(colX(i), (Y_COL + Y_ROW) / 2, rowZ(j)));
        if (k > bestK) {
          bestK = k;
          best = j * NC + i;
        }
      }
    }
    dots.instanceColor!.needsUpdate = true;
    dots.instanceMatrix.needsUpdate = true;
    glow.position.set(wx, Y_GLASS + 0.013, wz);
    glowMat.opacity = 0.45 * k0;
    glow.visible = k0 > 0.02;
    skin.color.set(glove ? 0x3a5a8a : 0xe0b394);
    const key = bestK > 0.3 ? String(best) : glove ? 'g' : 'n';
    if (card && key !== lastKey) {
      lastKey = key;
      if (bestK > 0.3) card.set('●', T.found, T.at((best % NC) + 1, Math.floor(best / NC) + 1));
      else card.set('○', T.none, glove ? T.gloveNote : '');
    }
  };
  apply();

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      sl.length = 0;
      sl.push(x.panel.slider({ label: T.x, min: 0, max: 100, value: Math.round(fx * 100), format: () => '', onInput: (v) => ((fx = v / 100), demo.stop()) }));
      sl.push(x.panel.slider({ label: T.y, min: 0, max: 100, value: Math.round(fz * 100), format: () => '', onInput: (v) => ((fz = v / 100), demo.stop()) }));
      sl.push(x.panel.slider({ label: T.near, min: 0, max: 100, value: Math.round(near * 100), ends: T.nearEnds, format: () => '', onInput: (v) => ((near = v / 100), demo.stop()) }));
      handPick = x.panel.choices(T.hand, (i) => ((glove = i), demo.stop(), (lastKey = ''), apply()), glove);
      card = x.panel.card();
      lastKey = '';
      demoButton(x, () =>
        demo.start([
          [0, () => ((glove = 0), handPick?.set(0), (near = 0.9), sl[2]?.set(90), (fx = 0.2), (fz = 0.3), sl[0]?.set(20), sl[1]?.set(30))],
          [1.2, () => ((near = 0), sl[2]?.set(0))],
          [2.6, () => ((fx = 0.8), sl[0]?.set(80))],
          [4.2, () => ((fz = 0.75), sl[1]?.set(75))],
          [5.8, () => ((glove = 1), handPick?.set(1), (lastKey = ''))]
        ])
      );
      tail(x, T);
      apply();
      x.focus({ pos: [TX + 0.2, PH + 2.0, TZ + 2.4], target: [TX, PH + 0.3, TZ] });
      x.setOrbitLimits(1.5, 6);
    },
    update() {},
    exit() {
      demo.stop();
      card = null;
      sl.length = 0;
      handPick = null;
    }
  };
  c.kit.station({ id: 'phone-touch', title: T.title, pos: [TX, TZ], object: new THREE.Group(), pedestal: 'none', collide: 0, reach: 2.4, bubbleY: 2.0, desc: T.desc, experience: exp });

  return {
    update(dt) {
      demo.update(dt);
      const k = Math.min(1, dt * 5);
      const px = cur.x;
      const pz = cur.z;
      const pn = cur.n;
      cur.x += (fx - cur.x) * k;
      cur.z += (fz - cur.z) * k;
      cur.n += (near - cur.n) * k;
      if (Math.abs(px - cur.x) + Math.abs(pz - cur.z) + Math.abs(pn - cur.n) > 1e-5 || demo.running) apply();
    }
  };
}
