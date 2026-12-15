// 전시대: 블록으로 짓는 배 — 앞줄 네 작업장(자르기·굽히기·용접·도장) + 뒷줄 작은 도크(블록 하나가 빈 배).
// 체험: 공정 카드를 순서대로 누르면 철판 한 장이 작업장을 차례로 지나 블록이 되고, 크레인이 도크의 빈자리에 올린다.
// 순서가 틀리면 조각이 제자리로 튕겨 돌아오고 「지금 할 일」을 알려 준다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, boxPlinth, tagSheet, rootLabel, smooth, RUST } from '../common';
import { TEXT } from '../data';
import { dims, hullGeometry, tankerMats, deckGeometry } from '../hull';
import { glowSprite } from '../../../../musk/kit/fx';
import { sfx } from '../../../../musk/kit/audio';
import { mergeStatic } from '../../../../musk/kit/merge';

const TH = 0.8;
const HW = 2.3;
const HD = 1.15;
const SL = 2.4; // 작은 배 길이
const GAP: [number, number] = [0.44, 0.56]; // 빈 블록 자리(u)

export interface BlockDisplay {
  update(dt: number, t: number): void;
}

export function buildBlock(c: Ctx, pos: [number, number]): BlockDisplay {
  const [px, pz] = pos;
  const kit = c.kit;
  const P = c.P;
  boxPlinth(c, px, pz, HW, HD, TH);
  const root = new THREE.Group();
  root.position.set(px, TH, pz);
  kit.root.add(root);
  const d = dims(SL);
  const tm = tankerMats(P, dims(8.4));
  const steel = P.get('sh:plateSteel', () => new THREE.MeshStandardMaterial({ color: 0x8e979f, roughness: 0.42, metalness: 0.75 }));
  const primer = P.get('sh:primer', () => new THREE.MeshStandardMaterial({ color: 0x8c5a43, roughness: 0.7, metalness: 0.2 }));
  const dark = P.get('sh:craneDark', () => new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.5, metalness: 0.5 }));
  const yellow = P.get('sh:craneYellow', () => new THREE.MeshStandardMaterial({ color: 0xe8b021, roughness: 0.45, metalness: 0.4 }));
  const floorM = P.get('sh:shopFloor', () => new THREE.MeshStandardMaterial({ color: 0x55595e, roughness: 0.85 }));
  const stat = new THREE.Group();
  root.add(stat);
  // 작업장 바닥(앞줄) — 받침 윗면(0) 위 1 cm
  const shop = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 - 0.2, 0.02, 0.9), floorM);
  shop.position.set(0, 0.01, 0.55);
  stat.add(shop);
  const SX = [-1.7, -0.75, 0.2, 1.15]; // 작업장 x
  const SZ = 0.55;
  // 1 자르기: 철판 더미 + 문 모양 절단기
  for (let k = 0; k < 4; k++) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.32), steel);
    pl.position.set(SX[0]!, 0.026 + k * 0.013, SZ - 0.02);
    stat.add(pl);
  }
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.3, 0.025), yellow);
    leg.position.set(SX[0]! + s * 0.3, 0.17, SZ - 0.22);
    stat.add(leg);
  }
  const cutBeam = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.035, 0.04), yellow);
  cutBeam.position.set(SX[0]!, 0.33, SZ - 0.22);
  stat.add(cutBeam);
  const torch = new THREE.Group();
  const th = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.006, 0.12, 8), dark);
  th.position.y = -0.06;
  torch.add(th);
  const torchGlow = glowSprite(0x7fd4ff, 0.12, 0.9);
  torchGlow.position.y = -0.13;
  torch.add(torchGlow);
  torch.position.set(SX[0]!, 0.31, SZ);
  root.add(torch);
  // 2 굽히기: 굴대 셋
  for (const [dx, dy] of [
    [-0.12, 0.06],
    [0.12, 0.06],
    [0, 0.17]
  ] as const) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 16), steel);
    r.rotation.x = Math.PI / 2;
    r.position.set(SX[1]! + dx, dy, SZ - 0.05);
    stat.add(r);
  }
  for (const s of [-1, 1]) {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.03), dark);
    fr.position.set(SX[1]!, 0.13, SZ - 0.05 + s * 0.23);
    stat.add(fr);
  }
  // 3 용접: 받침 지그 + 불꽃
  const jig = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.36), dark);
  jig.position.set(SX[2]!, 0.04, SZ);
  stat.add(jig);
  const spark = glowSprite(0x9fe0ff, 0.14, 1);
  spark.position.set(SX[2]! + 0.12, 0.2, SZ + 0.12);
  root.add(spark);
  // 4 도장: 칸막이 부스
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.4, 0.42), P.get('sh:booth', () => new THREE.MeshStandardMaterial({ color: 0x6f7d88, roughness: 0.6, transparent: true, opacity: 0.55 })));
    w.position.set(SX[3]! + s * 0.3, 0.22, SZ);
    root.add(w);
  }
  const mist = glowSprite(0xd0704a, 0.3, 0.0);
  mist.position.set(SX[3]!, 0.2, SZ);
  root.add(mist);
  // 뒷줄: 작은 도크(구덩이 테) + 빈자리가 있는 배 + 문 모양 크레인
  const dockM = P.get('sh:concrete', () => new THREE.MeshStandardMaterial({ color: 0xa8aaa6, roughness: 0.8 }));
  const DZ = -0.5;
  const dockFloor = new THREE.Mesh(new THREE.BoxGeometry(SL + 0.5, 0.02, d.B + 0.3), P.get('sh:dockFloor', () => new THREE.MeshStandardMaterial({ color: 0x6d6f6c, roughness: 0.9 })));
  dockFloor.position.set(0, 0.01, DZ);
  stat.add(dockFloor);
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(SL + 0.5, 0.12, 0.05), dockM);
    w.position.set(0, 0.06, DZ + s * (d.B / 2 + 0.175));
    stat.add(w);
  }
  const ship = new THREE.Group();
  ship.position.set(-SL / 2, 0.06, DZ);
  for (const [u0, u1] of [
    [0, GAP[0]],
    [GAP[1], 1]
  ] as const) {
    ship.add(new THREE.Mesh(hullGeometry(d, { side: 'both', u0, u1, segU: 16, segT: 10 }), tm.hull));
  }
  // 갑판은 빈자리 앞뒤로 나눠서(빈자리 위에는 없음)
  const deckAll = deckGeometry(d, 'both', 40);
  const deckM = new THREE.Mesh(deckAll, tm.deck);
  deckM.visible = false; // 빈자리를 덮으므로 다 채운 뒤에만
  ship.add(deckM);
  for (let i = 0; i < 6; i++) {
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.1), P.get('sh:keelBlock', () => new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 })));
    kb.position.set(-SL / 2 + 0.25 + i * 0.38, 0.045, DZ);
    stat.add(kb);
  }
  root.add(ship);
  // 크레인(도크 위를 가로지르는 문 모양, 갈고리가 오르내림)
  const crane = new THREE.Group();
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.75, 0.03), yellow);
    leg.position.set(0, 0.375, s * 0.62);
    crane.add(leg);
  }
  const girder = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.34), yellow);
  girder.position.y = 0.78;
  crane.add(girder);
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.1), dark);
  trolley.position.y = 0.73;
  crane.add(trolley);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), dark);
  crane.add(rope);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 12, Math.PI * 1.4), dark);
  crane.add(hook);
  mergeStatic(crane, [trolley, rope, hook]);
  crane.position.set(0, 0, -0.05);
  root.add(crane);
  // 이름표(작업장 앞 가장자리에 비스듬히)
  rootLabel(c, root,
    tagSheet(
      [
        ...TEXT.block.steps.slice(0, 4).map((s, i) => ({ text: `${i + 1} ${s}`, pos: [SX[i]!, 0.04, HD - 0.08] as [number, number, number], pitch: 1.15 })),
        { text: `5 ${TEXT.block.steps[4]}`, pos: [0.9, 0.2, DZ + d.B / 2 + 0.22] as [number, number, number] },
        { text: TEXT.simple, pos: [-HW + 0.6, 0.2, DZ + d.B / 2 + 0.22] as [number, number, number], color: RUST }
      ],
      0.05
    )
  );

  // 움직이지 않는 부분은 관 전체 statics 로 옮겨 다른 전시의 같은 재질과 함께 합친다(그리기 호출 줄이기)
  root.updateMatrixWorld(true);
  c.statics.attach(stat);
  mergeStatic(ship, [deckM]);
  // ── 움직이는 조각(공정마다 모양이 바뀜)
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.28), steel);
  const cut = new THREE.Group();
  for (const [x, w] of [
    [-0.11, 0.18],
    [0.11, 0.18]
  ] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.014, 0.26), steel);
    m.position.x = x;
    cut.add(m);
  }
  const bentGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.28, 18, 1, true, Math.PI * 0.75, Math.PI * 0.5);
  bentGeo.rotateX(Math.PI / 2);
  const bent = new THREE.Mesh(bentGeo, new THREE.MeshStandardMaterial({ color: 0x8e979f, roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide }));
  // 블록 = 배의 빈자리 조각(선체 + 늑골)
  const blockGeo = hullGeometry(d, { side: 'both', u0: GAP[0], u1: GAP[1], segU: 4, segT: 10 });
  blockGeo.translate(-((GAP[0] + GAP[1]) / 2) * SL, 0, 0);
  const welded = new THREE.Group();
  welded.add(new THREE.Mesh(blockGeo, steel));
  const painted = new THREE.Group();
  painted.add(new THREE.Mesh(blockGeo, primer));
  for (const g of [welded, painted]) {
    for (const fx of [-0.1, 0, 0.1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.008, d.D * 0.9, d.B * 0.92), dark);
      rib.position.set(fx, d.D * 0.48, 0);
      g.add(rib);
    }
  }
  const forms: THREE.Object3D[] = [plate, cut, bent, welded, painted];
  const piece = new THREE.Group();
  for (const f of forms) piece.add(f);
  root.add(piece);
  // 조각이 머무는 자리(공정 k 를 마친 뒤)
  const spotOf = (k: number): THREE.Vector3 => {
    if (k <= 0) return new THREE.Vector3(SX[0]!, 0.09, SZ + 0.05);
    if (k === 1) return new THREE.Vector3(SX[0]!, 0.09, SZ + 0.05);
    if (k === 2) return new THREE.Vector3(SX[1]!, 0.26, SZ - 0.05);
    if (k === 3) return new THREE.Vector3(SX[2]!, 0.06, SZ);
    if (k === 4) return new THREE.Vector3(SX[3]!, 0.03, SZ);
    // 도크의 빈자리
    return new THREE.Vector3(-SL / 2 + ((GAP[0] + GAP[1]) / 2) * SL, 0.06, DZ);
  };
  const st = { k: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 1, bounce: 0, auto: 0 };
  st.to.copy(spotOf(0));
  piece.position.copy(st.to);
  const show = (k: number): void => {
    forms.forEach((f, i) => (f.visible = i === Math.min(k, 4)));
    deckM.visible = k >= 5;
  };
  show(0);
  const setK = (k: number): void => {
    st.from.copy(piece.position);
    st.k = k;
    st.to.copy(spotOf(k));
    st.t = 0;
  };
  const exp = new BlockExperience(
    () => st.k,
    (k) => setK(k),
    () => {
      st.bounce = 1;
    }
  );
  kit.station({
    id: 'block-method',
    title: TEXT.block.title,
    pos: [px, pz + HD + 0.25],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.5,
    bubbleY: TH + 1.2,
    verb: TEXT.block.verb,
    experience: exp,
    view: { pos: [px + 0.8, 3.6, pz + 6.2], target: [px + 0.8, TH + 0.1, pz] }
  });
  return {
    update(dt: number, t: number): void {
      // 쉬는 동안에는 저절로 한 바퀴씩(6초마다 다음 공정)
      if (!exp.active) {
        st.auto += dt;
        if (st.auto > 3.2) {
          st.auto = 0;
          setK(st.k >= 5 ? 0 : st.k + 1);
          if (st.k === 0) {
            piece.position.copy(spotOf(0));
            st.t = 1;
          }
        }
      }
      // 옮기기: 크레인 단계(5)는 위로 들어 올렸다가 내린다
      if (st.t < 1) {
        st.t = Math.min(1, st.t + dt / (st.k === 5 ? 2.2 : 0.9));
        const e = smooth(0, 1, st.t);
        piece.position.lerpVectors(st.from, st.to, e);
        piece.position.y += Math.sin(Math.PI * e) * (st.k === 5 ? 0.55 : 0.12);
        if (st.t > 0.5) show(st.k);
      }
      // 틀린 순서: 조각이 튀었다 돌아옴
      if (st.bounce > 0) {
        st.bounce = Math.max(0, st.bounce - dt * 2.5);
        piece.position.x = st.to.x + Math.sin(st.bounce * 18) * 0.04 * st.bounce;
      }
      // 크레인 따라가기(5 단계 동안)
      const cx = st.k === 5 ? piece.position.x : st.to.x * 0.2;
      crane.position.x += (cx - crane.position.x) * Math.min(1, dt * 3);
      const hy = st.k === 5 && st.t < 1 ? piece.position.y + d.D + 0.04 : 0.55;
      hook.position.set(0, hy, piece.position.z - crane.position.z);
      trolley.position.z = hook.position.z;
      rope.scale.y = Math.max(0.01, 0.73 - hy);
      rope.position.set(0, (0.73 + hy) / 2, hook.position.z);
      // 작업장 불빛
      torch.position.x = SX[0]! + Math.sin(t * 1.3) * 0.18;
      torchGlow.material.opacity = st.k === 1 && st.t < 1 ? 1 : 0.35 + 0.2 * Math.sin(t * 20);
      spark.material.opacity = st.k === 3 && st.t > 0.6 ? 0.6 + 0.4 * Math.sin(t * 37) : 0.15;
      mist.material.opacity = st.k === 4 && st.t > 0.6 ? 0.55 : 0;
    }
  };
}

class BlockExperience implements Experience {
  active = false;
  private msg: HTMLElement | null = null;
  private meter: ReturnType<ExperienceCtx['panel']['meter']> | null = null;
  private btns: HTMLButtonElement[] = [];
  private order: number[] = [];
  constructor(
    private getK: () => number,
    private setK: (k: number) => void,
    private wrong: () => void
  ) {}
  enter(x: ExperienceCtx): void {
    this.active = true;
    const T = TEXT.block;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.setK(0);
    // 섞은 순서(늘 같은 섞음 — 정답 순서가 아니게)
    this.order = [3, 0, 4, 2, 1];
    const row = document.createElement('div');
    row.className = 'mk-exp-seg';
    row.style.flexWrap = 'wrap';
    this.btns = this.order.map((i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = T.steps[i]!;
      b.addEventListener('click', () => this.pick(i, b));
      row.appendChild(b);
      return b;
    });
    x.panel.body.appendChild(row);
    this.meter = x.panel.meter(T.progress);
    this.msg = x.panel.text('', 'mk-exp-note');
    x.panel.button(T.again, () => this.reset());
    x.panel.text([T.principle, TEXT.simple], 'mk-exp-note');
    this.paint();
  }
  private reset(): void {
    this.setK(0);
    this.btns.forEach((b) => b.classList.remove('is-on'));
    if (this.msg) this.msg.textContent = '';
    this.paint();
  }
  private pick(i: number, b: HTMLButtonElement): void {
    const T = TEXT.block;
    const k = this.getK();
    if (k >= 5) return;
    if (i === k) {
      this.setK(k + 1);
      b.classList.add('is-on');
      sfx(k + 1 >= 5 ? 'badge' : 'ok');
      if (this.msg) this.msg.textContent = k + 1 >= 5 ? `${T.why[i]} ${T.done}` : T.why[i]!;
    } else {
      this.wrong();
      sfx('wrong');
      if (this.msg) this.msg.textContent = k === 0 ? T.wrongFirst : T.wrong.replace('{s}', T.steps[k - 1]!);
    }
    this.paint();
  }
  private paint(): void {
    const k = this.getK();
    this.meter?.set(k / 5, `${k} / 5`);
  }
  update(): void {}
  exit(): void {
    this.active = false;
  }
}
