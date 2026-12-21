// phone-fold-first 「접으면 작아지는 화면」: 크게 키운 책 꼴 접는 전화기(형태만, 두 쪽 + 가운데 접힘) — 슬라이더로 펼침 ↔ 접힘.
// 펼치면 안쪽 큰 화면 한 장, 접으면 안쪽 화면은 마주 보며 가려지고 바깥 커버 화면이 앞으로 온다. 어느 화면이 보이는지 이름표가 켜진다.
// 옆 받침에 실물 크기 느낌의 접힌 모형. 접는 원리(힌지·두께)는 지금 구역(now/)에서 다룬다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { emissive } from '../../../../musk/kit/mats';
import { type Ctx, type TagItem, canvasTex, light, roundPlinth, roundedSlab, tag, smooth } from '../common';
import { EARLY } from '../data';
import { Demo, demoButton, head, tail } from './ui';

const FX = -1.3;
const FZ = 4.0;
const BASE = 0.16;
/** 한 쪽 너비·높이·두께(실물 느낌의 약 10배) */
const W = 0.6;
const H = 1.6;
const T_ = 0.055;
const REAL: [number, number] = [0.9, 5.2];

function screenTex(cover: boolean): THREE.CanvasTexture {
  return canvasTex(cover ? 256 : 512, 512, (g) => {
    const w = cover ? 256 : 512;
    const gr = g.createLinearGradient(0, 0, w, 512);
    gr.addColorStop(0, cover ? '#123a3a' : '#10243e');
    gr.addColorStop(1, cover ? '#1d6b63' : '#2b4f8a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, 512);
    // 글자 없는 둥근 칸들
    g.fillStyle = 'rgba(255,255,255,0.18)';
    const cols = cover ? 3 : 5;
    const cw = w / (cols + 1);
    for (let r = 0; r < 6; r++) for (let k = 0; k < cols; k++) {
      g.beginPath();
      g.arc(cw * (k + 1), 90 + r * 64, cover ? 16 : 18, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** 접는 전화기 한 벌. fold(0 펼침 ~ 1 접힘)로 오른쪽 쪽을 돌린다 */
function makeFold(c: Ctx, innerMat: THREE.Material, coverMat: THREE.Material): { group: THREE.Group; set(k: number): void } {
  const group = new THREE.Group();
  const half = (): THREE.Group => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(roundedSlab(W, H, T_, 0.05, 0.008), c.M.caseGrey);
    body.position.set(W / 2, H / 2, 0);
    g.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.05, H - 0.07), innerMat);
    scr.position.set(W / 2 + 0.012, H / 2, T_ / 2 + 0.002);
    g.add(scr);
    return g;
  };
  const left = half();
  left.scale.x = -1; // 왼쪽 쪽(x −W~0)
  left.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry.type === 'PlaneGeometry') m.scale.x = -1;
  });
  group.add(left);
  // 오른쪽 쪽: 화면 면(z = T/2)에 있는 축으로 돈다
  const pivot = new THREE.Group();
  pivot.position.z = T_ / 2 + 0.004;
  const right = half();
  right.position.z = -(T_ / 2 + 0.004);
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, H - 0.16), coverMat);
  cover.rotation.y = Math.PI;
  cover.position.set(W / 2, H / 2, -T_ / 2 - 0.002);
  right.add(cover);
  pivot.add(right);
  group.add(pivot);
  // 가운데 접힘 덮개(뒤쪽 둥근 막대)
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(T_ * 0.45, T_ * 0.45, H - 0.06, 16), c.M.caseBlack);
  spine.position.set(0, H / 2, -T_ * 0.1);
  group.add(spine);
  return {
    group,
    set(k: number) {
      pivot.rotation.y = -Math.PI * 0.985 * smooth(0, 1, k);
    }
  };
}

export function buildFoldFirst(c: Ctx, tags: TagItem[]): { update(dt: number, t: number): void } {
  const T = EARLY.foldFirst;
  roundPlinth(c, FX, FZ, 0.95, BASE);
  const innerMat = new THREE.MeshStandardMaterial({ map: screenTex(false), emissive: 0xffffff, emissiveMap: screenTex(false), emissiveIntensity: 0.9, roughness: 0.25 });
  const coverMat = new THREE.MeshStandardMaterial({ map: screenTex(true), emissive: 0xffffff, emissiveMap: screenTex(true), emissiveIntensity: 0.9, roughness: 0.25 });
  const big = makeFold(c, innerMat, coverMat);
  big.group.position.set(FX + 0.1, BASE, FZ - 0.25);
  c.kit.root.add(big.group);
  // 뒤 받침대(투명하지 않은 가는 기둥 — 큰 모형을 세워 두는 받침)
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.06), c.M.frame);
  post.position.set(FX - 0.3, BASE + 0.6, FZ - 0.4);
  c.statics.add(post);
  // 화면 이름표 둘(켜짐/꺼짐)
  const tIn = tag(T.inner, 0.07, 0x5fa8ff);
  tIn.position.set(FX - 0.2, BASE + H + 0.22, FZ - 0.2);
  const tCov = tag(T.cover, 0.07, 0x29d3bf);
  tCov.position.set(FX - 0.2, BASE + H + 0.06, FZ - 0.2);
  c.kit.root.add(tIn, tCov);
  tags.push({ text: T.bigTag, pos: [FX, BASE + 0.22, FZ + 0.96] });
  light(c, [FX + 1.2, 5.8, FZ + 3.2], [FX, 1.0, FZ], { intensity: 170, angle: 0.34, lens: 'mid' }); // 그림자 예산(관 전체 3)은 구역마다 하나씩: 다음 세대 first, 체험 철탑, 지금 카메라

  // 실물 크기 느낌(접힌 채, 받침 위)
  roundPlinth(c, REAL[0], REAL[1], 0.36, 0.95);
  const realIn = c.P.get('ph:realIn', () => emissive(0x2b4f8a, 0.6));
  const realCov = c.P.get('ph:realCov', () => emissive(0x1d6b63, 0.8));
  // 0.1배로 줄이면 화면과 몸통 사이가 0.2 mm 뿐이라 멀리서 깜빡인다 → 화면 재질을 앞으로 당긴다
  for (const m of [realIn, realCov]) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -4;
  }
  const real = makeFold(c, realIn, realCov);
  real.set(1);
  real.group.scale.setScalar(0.1);
  real.group.position.set(REAL[0] + 0.03, 0.95, REAL[1] - 0.03);
  real.group.rotation.y = -0.3;
  c.statics.add(real.group);
  tags.push({ text: EARLY.first.realTag, pos: [REAL[0], 0.95 + 0.27, REAL[1]] });

  let fold = 0;
  let foldNow = 0;
  const demo = new Demo();
  let card: { set(big: string, title: string, note?: string): void } | null = null;
  let slider: { set(v: number): void } | null = null;
  let state = -1;
  const apply = (): void => {
    big.set(foldNow);
    const st = foldNow < 0.05 ? 0 : foldNow > 0.95 ? 2 : 1;
    (tIn.material as THREE.MeshBasicMaterial).opacity = st === 0 ? 1 : 0.3;
    (tCov.material as THREE.MeshBasicMaterial).opacity = st === 2 ? 1 : 0.3;
    innerMat.emissiveIntensity = st === 2 ? 0.15 : 0.9;
    if (card && st !== state) {
      state = st;
      const [a, b] = [T.open, T.half, T.closed][st]!;
      card.set(st === 0 ? T.inner.split(' ').pop()! : st === 2 ? T.cover.split(' ').pop()! : '…', a!, b);
    }
  };
  apply();

  const exp: Experience = {
    enter(x: ExperienceCtx) {
      head(x, T);
      slider = x.panel.slider({ label: T.fold, min: 0, max: 100, value: Math.round(fold * 100), ends: T.foldEnds, format: () => '', onInput: (v) => ((fold = v / 100), demo.stop()) });
      card = x.panel.card();
      state = -1;
      x.panel.text([T.diag], 'mk-exp-note');
      demoButton(x, () =>
        demo.start([
          [0, () => ((fold = 0), slider?.set(0))],
          [1.2, () => ((fold = 0.5), slider?.set(50))],
          [2.8, () => ((fold = 1), slider?.set(100))],
          [5.2, () => ((fold = 0), slider?.set(0))]
        ])
      );
      tail(x, T);
      apply();
      x.focus({ pos: [FX + 1.2, 1.5, FZ + 3.6], target: [FX, 1.0, FZ] });
      x.setOrbitLimits(2, 7);
    },
    update() {},
    exit() {
      demo.stop();
      card = null;
      slider = null;
    }
  };
  c.kit.station({ id: 'phone-fold-first', title: T.title, pos: [FX, FZ + 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.2, bubbleY: 2.1, desc: T.desc, experience: exp });

  return {
    update(dt) {
      demo.update(dt);
      const p = foldNow;
      foldNow += (fold - foldNow) * Math.min(1, dt * 2.5);
      if (Math.abs(p - foldNow) > 1e-4) apply();
    }
  };
}
