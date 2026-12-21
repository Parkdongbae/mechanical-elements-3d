// phone-first 「첫 휴대전화」: 받침 위 양팔 저울 + 실물 손 크기 느낌의 벽돌 꼴 전화기(형태만) + 물 0.7 L 병.
// 옆에 사람 키만 하게 키운 벽돌 꼴 전화기(형태만, 「크게 키운 모형」). 체험: 접시에 올리고 내리며 저울이 어느 쪽으로 기우는지 본다.
// 무게는 「700 g을 훌쩍 넘었어요」만 있으므로 눈금 숫자는 그리지 않고 기우는 쪽만 보인다(양팔 저울).

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, type TagItem, boxPlinth, roundPlinth, light, rod, lerp } from '../common';
import { EARLY } from '../data';
import { brickPhone, bottle } from './models';
import { Demo, demoButton, head, tail } from './ui';

const SX = -20.5;
const SZ = -8.2;
const PH = 0.9;
const BIG: [number, number] = [-19.6, -2.4];

export function buildFirst(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.first;
  boxPlinth(c, SX, SZ, 0.85, 0.5, PH);
  // ── 저울(움직이는 막대·접시는 따로) ──
  const post = rod([SX, PH, SZ - 0.1], [SX, PH + 0.62, SZ - 0.1], 0.022, c.M.caseSilver, 12);
  c.statics.add(post);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.04, 24), c.M.frame);
  foot.position.set(SX, PH + 0.02, SZ - 0.1);
  c.statics.add(foot);
  const pivot = new THREE.Group();
  pivot.position.set(SX, PH + 0.64, SZ - 0.1);
  c.kit.root.add(pivot);
  const L = 0.36;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(L * 2 + 0.04, 0.03, 0.03), c.M.caseSilver);
  pivot.add(beam);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 16), c.M.glow);
  hub.rotation.x = Math.PI / 2;
  pivot.add(hub);
  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.14, 8), c.M.glow);
  needle.position.y = 0.07;
  pivot.add(needle);
  // 눈금판(가운데 선만 — 숫자 없음)
  const dial = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.15, 24, 1, Math.PI * 0.3, Math.PI * 0.4), c.M.white);
  dial.position.set(SX, PH + 0.64, SZ - 0.08);
  c.statics.add(dial);
  const mid = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.04, 0.004), c.M.glow);
  mid.position.set(SX, PH + 0.64 + 0.14, SZ - 0.078);
  c.statics.add(mid);
  const pans: THREE.Group[] = [];
  for (let k = 0; k < 2; k++) {
    const pan = new THREE.Group();
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.015, 28), c.M.caseSilver);
    dish.position.y = -0.3;
    pan.add(dish);
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      pan.add(rod([0, 0, 0], [Math.cos(a) * 0.11, -0.295, Math.sin(a) * 0.11], 0.002, c.M.caseSilver, 4));
    }
    c.kit.root.add(pan);
    pans.push(pan);
  }
  // 올려놓을 것(실물 크기): 벽돌 꼴 전화기(눕히지 않고 세움)·물병
  const phone = brickPhone(c);
  const water = bottle(c);
  c.kit.root.add(phone, water);
  const restP = new THREE.Vector3(SX - 0.6, PH, SZ + 0.25);
  const restW = new THREE.Vector3(SX + 0.6, PH, SZ + 0.25);
  // 받침 위 이름표(앞 가장자리)
  tags.push({ text: T.realTag, pos: [SX - 0.45, PH + 0.04, SZ + 0.53], pitch: 0.5 }, { text: T.bottleTag, pos: [SX + 0.5, PH + 0.04, SZ + 0.53], pitch: 0.5 });
  light(c, [SX + 0.8, 5.6, SZ + 2.4], [SX, PH + 0.4, SZ], { intensity: 170, angle: 0.28, lens: 'mid', shadow: true });

  // ── 크게 키운 벽돌 꼴 전화기(사람 키만큼) ──
  roundPlinth(c, BIG[0], BIG[1], 0.75, 0.14);
  const big = brickPhone(c);
  big.scale.setScalar(1.72 / 0.285);
  big.position.set(BIG[0], 0.14, BIG[1]);
  big.rotation.y = 0;
  c.statics.add(big);
  tags.push({ text: T.bigTag, pos: [BIG[0] + 0.35, 0.5, BIG[1] + 0.8], yaw: 0 }, { text: T.bigNote, pos: [BIG[0] + 0.35, 0.3, BIG[1] + 0.8], yaw: 0, color: 0x8a9aa0 });
  light(c, [BIG[0] + 2, 6.2, BIG[1] + 3], [BIG[0], 1.0, BIG[1]], { intensity: 150, angle: 0.3, lens: 'mid' });

  // ── 상태 ──
  let onP = 0; // 0~1 (올라간 정도)
  let onW = 0;
  let wantP = 0;
  let wantW = 0;
  let ang = 0;
  const demo = new Demo();
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let shown = '';
  const tmp = new THREE.Vector3();
  const place = (): void => {
    pivot.rotation.z = ang;
    pivot.updateMatrixWorld();
    pans.forEach((p, i) => {
      tmp.set(i === 0 ? -L : L, 0, 0).applyMatrix4(pivot.matrixWorld);
      p.position.copy(tmp);
    });
    const arc = (k: number, from: THREE.Vector3, pan: THREE.Group, obj: THREE.Object3D): void => {
      const to = pan.position.clone();
      to.y -= 0.3 - 0.008;
      obj.position.set(lerp(from.x, to.x, k), lerp(from.y, to.y, k) + Math.sin(k * Math.PI) * 0.25, lerp(from.z, to.z, k));
    };
    arc(onP, restP, pans[0]!, phone);
    arc(onW, restW, pans[1]!, water);
  };
  place();
  const refresh = (): void => {
    if (!card) return;
    const key = `${wantP}${wantW}`;
    if (key === shown) return;
    shown = key;
    const [a, b] = wantP && wantW ? T.both : wantP ? T.phoneOnly : wantW ? T.waterOnly : T.empty;
    card.set(wantP || wantW ? '⚖' : '—', a!, b);
  };

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      card = x.panel.card();
      shown = '';
      x.panel.button(T.btnPhone, () => {
        demo.stop();
        wantP = wantP ? 0 : 1;
        refresh();
      }, true);
      x.panel.button(T.btnWater, () => {
        demo.stop();
        wantW = wantW ? 0 : 1;
        refresh();
      });
      x.panel.button(T.btnBoth, () => {
        demo.stop();
        wantP = 1;
        wantW = 1;
        refresh();
      });
      x.panel.button(T.btnClear, () => {
        demo.stop();
        wantP = 0;
        wantW = 0;
        refresh();
      });
      demoButton(x, () =>
        demo.start([
          [0, () => ((wantP = 0), (wantW = 0), refresh())],
          [1.0, () => ((wantW = 1), refresh())],
          [3.2, () => ((wantW = 0), (wantP = 1), refresh())],
          [5.6, () => ((wantW = 1), refresh())]
        ])
      );
      tail(x, T);
      refresh();
      x.focus({ pos: [SX + 0.4, PH + 1.15, SZ + 2.3], target: [SX, PH + 0.38, SZ] });
      x.setOrbitLimits(1.2, 5);
    },
    update() {},
    exit() {
      demo.stop();
      card = null;
      wantP = 0;
      wantW = 0;
    }
  };
  c.kit.station({
    id: 'phone-first',
    title: T.title,
    pos: [SX, SZ],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    reach: 2.4,
    bubbleY: 1.9,
    desc: T.desc,
    experience: exp
  });

  return {
    update(dt) {
      demo.update(dt);
      const sp = Math.min(1, dt * 2.2);
      onP += (wantP - onP) * sp;
      onW += (wantW - onW) * sp;
      // 실은 무게가 아니라 「어느 쪽이 무거운가」만 — 전화기(700 g을 훌쩍 넘음) > 물(700 g)
      const load = (onP > 0.97 ? 1.25 : 0) - (onW > 0.97 ? 1 : 0);
      const target = Math.max(-0.2, Math.min(0.2, load * 0.2));
      ang += (target - ang) * Math.min(1, dt * 3);
      place();
    }
  };
}
