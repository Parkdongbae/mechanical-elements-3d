// 전시대: 용접 단면(확대 모형) — 홈(V)을 판 두 철판 사이를 용접봉이 지나가며 아크로 녹여 메운다.
// 앞면은 잘린 단면이라 녹아 붙은 자리(용융부)와 위에 볼록한 비드가 보인다. 용접봉 끝에 아크, 그 아래 빛나는 용융지.
// 체험: 아크 세기 슬라이더 — 약하면 아래쪽이 덜 녹아 틈이 남고, 알맞으면 끝까지 녹아 하나가 되고, 너무 세면 녹아 구멍이 난다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, roundPlinth, tagSheet, rootLabel, RUST } from '../common';
import { TEXT } from '../data';
import { glowSprite, Particles } from '../../../../musk/kit/fx';
import { emissive } from '../../../../musk/kit/mats';
import { sfx } from '../../../../musk/kit/audio';

const TH = 0.95;
const PT = 0.16; // 철판 두께(모형)
const PW = 0.55; // 철판 한 장 너비
const LEN = 0.9; // 용접 길이(z)
const GAP = 0.02; // 아래 틈 반
const BEV = 0.1; // 위 홈 반폭

/** 철판 단면(왼쪽 판, x<0): 홈 쪽이 비스듬하다 */
function plateShape(side: -1 | 1): THREE.Shape {
  const s = new THREE.Shape();
  const pts: [number, number][] = [
    [-GAP, 0],
    [-PW, 0],
    [-PW, PT],
    [-BEV, PT]
  ].map(([x, y]) => [x! * (side === -1 ? 1 : -1), y!]) as [number, number][];
  s.moveTo(pts[0]![0], pts[0]![1]);
  for (const p of pts.slice(1)) s.lineTo(p[0], p[1]);
  s.closePath();
  return s;
}

/** 녹아 굳은 용접 금속 단면. k: 아크 세기 0~1 */
function weldShape(k: number): THREE.Shape {
  // 녹는 깊이: 위(PT)에서 아래로. 0.25 아래면 바닥까지 못 감, 0.75 위면 아래로 처짐(구멍)
  const pen = k < 0.3 ? 0.4 + k * 2 : k < 0.72 ? 1 : 1 + (k - 0.72) * 1.6; // 판 두께 비율(1 = 끝까지)
  const yb = PT * (1 - Math.min(1, pen));
  const sag = pen > 1 ? (pen - 1) * PT * 1.4 : 0; // 아래로 흘러내림
  const widen = 0.012 + k * 0.03; // 홈 옆 판까지 녹는 폭
  const cap = 0.025 + (1 - Math.abs(k - 0.5)) * 0.015; // 위 볼록(비드)
  const s = new THREE.Shape();
  const bw = BEV + widen; // 위 폭
  const lw = GAP + widen * 0.6; // 아래 폭
  s.moveTo(-lw * (yb > 0 ? 0.4 : 1), yb);
  if (sag > 0) {
    s.quadraticCurveTo(0, -sag * 2, lw, yb);
  } else s.lineTo(lw * (yb > 0 ? 0.4 : 1), yb);
  // 오른쪽 녹은 경계(아래 → 위)
  const rx = (y: number): number => lw + ((bw - lw) * (y - 0)) / PT;
  s.lineTo(rx(Math.max(yb, PT * 0.5)), Math.max(yb, PT * 0.5));
  s.lineTo(bw, PT);
  // 비드(위로 볼록)
  s.quadraticCurveTo(0, PT + cap * 2, -bw, PT);
  s.lineTo(-rx(Math.max(yb, PT * 0.5)), Math.max(yb, PT * 0.5));
  s.closePath();
  return s;
}

export interface WeldDisplay {
  update(dt: number, t: number): void;
}

export function buildWeld(c: Ctx, pos: [number, number]): WeldDisplay {
  const [px, pz] = pos;
  const kit = c.kit;
  const P = c.P;
  roundPlinth(c, px, pz, 0.95, TH);
  const root = new THREE.Group();
  root.position.set(px, TH + 0.06, pz);
  kit.root.add(root);
  // 받침 위 낮은 받침틀
  // 받침틀: 바깥 두 곳만 받친다(이음매 아래는 비워 녹아 처진 쇳물이 보이게)
  for (const sx of [-1, 1]) {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, LEN + 0.04), c.M.frame);
    stand.position.set(sx * (PW - 0.06), -0.03, 0);
    stand.position.add(root.position);
    c.statics.add(stand);
  }
  const steelCut = P.get('sh:steelCut', () => new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.35, metalness: 0.8 }));
  for (const side of [-1, 1] as const) {
    const g = new THREE.ExtrudeGeometry(plateShape(side), { depth: LEN, bevelEnabled: false });
    g.translate(0, 0, -LEN / 2);
    const m = new THREE.Mesh(g, steelCut);
    m.position.copy(root.position);
    c.statics.add(m);
  }
  // 용접 금속(비드): 앞면부터 토치 자리까지 자란다
  const beadM = P.get('sh:bead', () => new THREE.MeshStandardMaterial({ color: 0xc7b69a, roughness: 0.3, metalness: 0.7 }));
  const bead = new THREE.Mesh(new THREE.BufferGeometry(), beadM);
  root.add(bead);
  // 앞 단면에 녹은 자리 테두리(열 영향 — 옅은 주황 띠)
  const hazM = P.get('sh:haz', () => new THREE.MeshBasicMaterial({ color: 0xffa060, transparent: true, opacity: 0.35, depthWrite: false }));
  const haz = new THREE.Mesh(new THREE.BufferGeometry(), hazM);
  root.add(haz);
  // 용융지(빛나는 쇳물 웅덩이)
  const pool = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), emissive(0xff8a2a, 4));
  root.add(pool);
  // 용접봉 + 집게
  const torch = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 8), P.get('sh:rod', () => new THREE.MeshStandardMaterial({ color: 0x8a8070, roughness: 0.6 })));
  rod.position.y = 0.16;
  torch.add(rod);
  const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.2, 12), P.get('sh:holder', () => new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.5 })));
  holder.position.y = 0.4;
  torch.add(holder);
  torch.rotation.z = -0.35;
  root.add(torch);
  const arc = glowSprite(0xbfe8ff, 0.22, 1);
  root.add(arc);
  const arcCore = glowSprite(0xffffff, 0.08, 1);
  root.add(arcCore);
  // 밝은 전시장에서도 보이게: 아크 심(발광 구)
  const arcBall = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), emissive(0xd8f2ff, 8));
  root.add(arcBall);
  const sparks = new Particles({ kind: 'glow', color: 0xffb050, count: 50, rate: 30, life: [0.25, 0.6], size: [0.025, 0.004], velocity: [0, 0.5, 0], spread: 0.6, gravity: -2.2, drag: 0.3, radius: 0.01 });
  root.add(sparks);
  rootLabel(c, root,
    tagSheet(
      [
        { text: TEXT.weld.labels.plate, pos: [-0.4, PT + 0.08, LEN / 2 + 0.02] },
        { text: TEXT.weld.labels.bead, pos: [0, PT + 0.12, LEN / 2 + 0.05] },
        { text: TEXT.simple, pos: [0, -0.04, 0.72], pitch: 1.1, color: RUST }
      ],
      0.045
    )
  );

  // 아크·용융지 이름표는 토치와 함께 움직인다
  const moving = tagSheet(
    [
      { text: TEXT.weld.labels.arc, pos: [-0.22, PT + 0.2, 0] },
      { text: TEXT.weld.labels.pool, pos: [0.24, PT + 0.06, 0.06] }
    ],
    0.04
  );
  root.add(moving);
  const st = { k: 0.5, kShown: -1, z: LEN / 2 };
  const rebuild = (): void => {
    const len = Math.max(0.001, LEN / 2 - st.z);
    const g = new THREE.ExtrudeGeometry(weldShape(st.k), { depth: len, bevelEnabled: false, curveSegments: 10 });
    // 앞 단면은 철판 단면보다 1.5 mm 앞(녹아 붙은 자리가 판 단면과 같은 면에서 깜박이지 않게)
    g.translate(0, 0, LEN / 2 - len + 0.0015);
    bead.geometry.dispose();
    bead.geometry = g;
    // 앞 단면 테두리(용융부보다 조금 넓은 판, 앞면 1 mm 앞)
    const hs = new THREE.ShapeGeometry(weldShape(Math.min(1, st.k + 0.12)), 10);
    hs.scale(1.25, 1, 1);
    hs.translate(0, -0.004, LEN / 2 + 0.0025);
    haz.geometry.dispose();
    haz.geometry = hs;
  };
  rebuild();
  const exp = new WeldExperience((k) => {
    st.k = k;
    st.z = LEN / 2; // 다시 앞에서부터
  });
  kit.station({
    id: 'welding',
    title: TEXT.weld.title,
    pos: [px, pz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.5,
    bubbleY: TH + 1.05,
    verb: TEXT.weld.verb,
    experience: exp,
    view: { pos: [px + 0.55, TH + 0.65, pz + 1.75], target: [px, TH + 0.12, pz] }
  });
  kit.collider.addCircle(px, pz, 1.05);
  let acc = 0;
  return {
    update(dt: number, t: number): void {
      // 토치가 앞에서 뒤로(앞면 = 다 굳은 단면)
      st.z -= dt * 0.05;
      if (st.z < -LEN / 2 + 0.05) {
        st.z = LEN / 2;
        st.kShown = -1;
      }
      acc += dt;
      if (acc > 0.08 || st.kShown !== st.k) {
        acc = 0;
        st.kShown = st.k;
        rebuild();
      }
      const flick = 0.75 + 0.25 * Math.sin(t * 53) * Math.sin(t * 31);
      const r = 0.02 + st.k * 0.035;
      pool.scale.set(r * 1.4, r * 0.5, r * 2);
      pool.position.set(0, PT + 0.012, st.z);
      torch.position.set(0.03, PT + 0.03, st.z);
      arc.position.set(0, PT + 0.03, st.z);
      arcCore.position.copy(arc.position);
      arcBall.position.copy(arc.position);
      arcBall.scale.setScalar(0.7 + 0.6 * flick * (0.5 + st.k));
      arc.material.opacity = (0.5 + st.k * 0.5) * flick;
      arc.scale.setScalar(0.15 + st.k * 0.25);
      arcCore.material.opacity = flick;
      sparks.position.set(0, PT + 0.03, st.z);
      moving.position.z = st.z;
      sparks.rate = 0.3 + st.k;
      sparks.update(dt);
    }
  };
}

class WeldExperience implements Experience {
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private last = -1;
  constructor(private set: (k: number) => void) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.weld;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    x.panel.slider({ label: T.slider, min: 0, max: 100, value: 50, ends: T.ends, format: (v) => `${v}`, onInput: (v) => this.go(v / 100) });
    x.panel.text([T.principle, T.know, TEXT.simple], 'mk-exp-note');
    this.last = -1;
    this.go(0.5);
  }
  private go(k: number): void {
    this.set(k);
    const T = TEXT.weld;
    const z = k < 0.28 ? 0 : k > 0.72 ? 2 : 1;
    if (z !== this.last) {
      this.last = z;
      this.card?.set(z === 1 ? '○' : '×', z === 0 ? T.low : z === 2 ? T.high : T.ok, '');
      sfx(z === 1 ? 'ok' : 'wrong');
    }
  }
  update(): void {}
  exit(): void {
    this.set(0.5);
  }
}
