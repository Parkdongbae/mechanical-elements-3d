// 전시대: 조선소와 배를 한꺼번에 — 두 줄 타임라인 미니어처.
// 위(뒤) 줄: 바닷가 땅 → 도크 두 개를 파고 → 골리앗 크레인이 서고 → 공장 건물. 아래(앞) 줄: 받침목 위에 첫 배가 블록으로 자란다.
// 체험: 시간 슬라이더(1971.10 → 1974.11)로 두 줄이 함께 자란다. 쉬는 동안에는 천천히 저절로 돈다.

import * as THREE from 'three';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { type Ctx, boxPlinth, light, tagSheet, rootLabel, canvasTex, smooth, RUST } from '../common';
import { TEXT } from '../data';
import { hullGeometry, dims, tankerMats, propeller } from '../hull';
import { FONT } from '../../../../musk/kit/text';
import { sfx } from '../../../../musk/kit/audio';
import { mergeStatic } from '../../../../musk/kit/merge';

const TH = 0.84; // 받침 윗면
const HW = 2.7;
const HD = 1.45;

export interface TwinDisplay {
  update(dt: number, t: number): void;
}

export function buildTwin(c: Ctx, pos: [number, number]): TwinDisplay {
  const [px, pz] = pos;
  const kit = c.kit;
  const P = c.P;
  boxPlinth(c, px, pz, HW, HD, TH);
  const root = new THREE.Group();
  root.position.set(px, TH, pz);
  kit.root.add(root);
  // ── 위 줄(뒤, z<0): 땅과 바다
  const ground = P.get('sh:ground', () => new THREE.MeshStandardMaterial({ color: 0x8c7552, roughness: 0.95 }));
  const sand = P.get('sh:sand', () => new THREE.MeshStandardMaterial({ color: 0x8a7556, roughness: 0.95, side: THREE.BackSide }));
  const sea = P.get('sh:sea', () => new THREE.MeshStandardMaterial({ color: 0x1f5f8f, roughness: 0.15, metalness: 0.2 }));
  const concrete = P.get('sh:concrete', () => new THREE.MeshStandardMaterial({ color: 0xa8aaa6, roughness: 0.8 }));
  const yardZ0 = -HD + 0.08;
  const yardZ1 = -0.08;
  const seaW = 0.28;
  const gT = 0.12; // 땅 두께
  const docks = [
    { x: -0.9, w: 0.5 },
    { x: 0.1, w: 0.5 }
  ];
  const dockZ0 = yardZ0 + seaW; // 바다 쪽 끝(문)
  const dockZ1 = dockZ0 + 0.9;
  // 땅: 구멍 둘 뚫린 판
  const shape = new THREE.Shape();
  const gx0 = -HW + 0.08;
  const gx1 = HW - 0.08;
  shape.moveTo(gx0, -(yardZ0 + seaW));
  shape.lineTo(gx1, -(yardZ0 + seaW));
  shape.lineTo(gx1, -yardZ1);
  shape.lineTo(gx0, -yardZ1);
  shape.closePath();
  for (const dk of docks) {
    const h = new THREE.Path();
    // 바다 쪽(문)까지 열린 구멍은 판 가장자리에 닿으므로 1 cm 안쪽에서 닫는다(문 자리)
    h.moveTo(dk.x - dk.w / 2, -(dockZ0 + 0.03));
    h.lineTo(dk.x - dk.w / 2, -dockZ1);
    h.lineTo(dk.x + dk.w / 2, -dockZ1);
    h.lineTo(dk.x + dk.w / 2, -(dockZ0 + 0.03));
    h.closePath();
    shape.holes.push(h);
  }
  const gGeo = new THREE.ExtrudeGeometry(shape, { depth: gT, bevelEnabled: false });
  gGeo.rotateX(-Math.PI / 2); // 모양의 y → -z, 뽑은 쪽(z) → y
  const gMesh = new THREE.Mesh(gGeo, ground);
  root.add(gMesh);
  // 바다 띠(뒤 끝)
  const seaM = new THREE.Mesh(new THREE.BoxGeometry(gx1 - gx0, gT - 0.03, seaW), sea);
  seaM.position.set((gx0 + gx1) / 2, (gT - 0.03) / 2, yardZ0 + seaW / 2);
  root.add(seaM);
  // 도크 구덩이(안쪽 면만 보이는 상자) + 파낸 흙 더미 + 문
  const pits: THREE.Mesh[] = [];
  const piles: THREE.Mesh[] = [];
  const gates: THREE.Mesh[] = [];
  const walls: THREE.Group[] = [];
  for (const dk of docks) {
    const len = dockZ1 - dockZ0 - 0.03;
    const pit = new THREE.Mesh(new THREE.BoxGeometry(dk.w - 0.004, 1, len - 0.004), sand);
    pit.position.set(dk.x, gT, dockZ0 + 0.03 + len / 2);
    root.add(pit);
    pits.push(pit);
    // 도크 벽(콘크리트 테) — 다 파면 나타남
    const wall = new THREE.Group();
    for (const [w, dd, ox, oz] of [
      [dk.w + 0.06, 0.03, 0, len / 2],
      [0.03, len, -dk.w / 2 - 0.015, 0],
      [0.03, len, dk.w / 2 + 0.015, 0]
    ] as const) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.014, dd), concrete);
      r.position.set(ox, 0, oz);
      wall.add(r);
    }
    mergeStatic(wall);
    wall.position.set(dk.x, gT + 0.007, dockZ0 + 0.03 + len / 2);
    root.add(wall);
    walls.push(wall);
    const gate = new THREE.Mesh(new THREE.BoxGeometry(dk.w, 0.1, 0.03), concrete);
    gate.position.set(dk.x, gT - 0.05, dockZ0 + 0.015);
    root.add(gate);
    gates.push(gate);
    const pile = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 14), P.get('sh:soil', () => new THREE.MeshStandardMaterial({ color: 0x7a5d3c, roughness: 1 })));
    pile.position.set(dk.x + 0.42, gT, dockZ1 - 0.15);
    root.add(pile);
    piles.push(pile);
  }
  // 골리앗 크레인(첫 도크 위, 레일을 따라 z 로 움직일 수 있는 문 모양)
  const craneM = P.get('sh:craneYellow', () => new THREE.MeshStandardMaterial({ color: 0xe8b021, roughness: 0.45, metalness: 0.4 }));
  const crane = new THREE.Group();
  const span = docks[0]!.w + 0.32;
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    for (const dz of [-0.06, 0.06]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.62, 0.025), craneM);
      m.position.set(0, 0.31, dz);
      m.rotation.x = -Math.sign(dz) * 0.09;
      leg.add(m);
    }
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.22), craneM);
    foot.position.y = 0.015;
    leg.add(foot);
    leg.position.set(s * (span / 2), gT, 0);
    mergeStatic(leg);
    crane.add(leg);
    legs.push(leg);
  }
  const girder = new THREE.Group();
  const gb = new THREE.Mesh(new THREE.BoxGeometry(span + 0.12, 0.07, 0.08), craneM);
  girder.add(gb);
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.1), P.get('sh:craneDark', () => new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.5, metalness: 0.5 })));
  trolley.position.set(0.05, -0.05, 0);
  girder.add(trolley);
  girder.position.y = gT + 0.62 + 0.035;
  crane.add(girder);
  crane.position.set(docks[0]!.x, 0, (dockZ0 + dockZ1) / 2 + 0.05);
  root.add(crane);
  // 레일 두 줄
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, dockZ1 - dockZ0 + 0.1), c.M.frame);
    // 움직이지 않으므로 관 정적 묶음에 넣어 같은 재질과 합친다(받침 위 자리 = root 위치 + 지역 자리)
    r.position.set(px + docks[0]!.x + s * (span / 2), TH + gT + 0.003, pz + (dockZ0 + dockZ1) / 2);
    c.statics.add(r);
  }
  // 공장 건물(지붕 박공) 셋
  const shed = P.get('sh:shed', () => new THREE.MeshStandardMaterial({ color: 0x7f8f9e, roughness: 0.6, metalness: 0.3 }));
  const sheds: THREE.Group[] = [];
  for (const [x, z, w, d] of [
    [1.15, -0.95, 0.5, 0.36],
    [1.8, -0.95, 0.5, 0.36],
    [1.5, -0.42, 1.1, 0.3]
  ] as const) {
    const s = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), shed);
    body.position.y = 0.08;
    s.add(body);
    const roofG = new THREE.CylinderGeometry(d * 0.6, d * 0.6, w, 3, 1);
    const roof = new THREE.Mesh(roofG, P.get('sh:shedRoof', () => new THREE.MeshStandardMaterial({ color: 0x8a3b28, roughness: 0.6 })));
    roof.rotation.z = Math.PI / 2;
    roof.rotation.x = Math.PI / 2;
    roof.scale.set(1, 1, 0.45);
    roof.position.y = 0.16 + d * 0.13;
    s.add(roof);
    mergeStatic(s);
    s.position.set(x, gT, z);
    root.add(s);
    sheds.push(s);
  }

  // ── 아래 줄(앞, z>0): 받침목 위에서 자라는 첫 배
  const shipRow = new THREE.Group();
  shipRow.position.set(-0.4, 0, 0.72);
  root.add(shipRow);
  const yardFloor = new THREE.Mesh(new THREE.BoxGeometry(HW * 2 - 0.16, 0.03, 1.1), P.get('sh:dockFloor', () => new THREE.MeshStandardMaterial({ color: 0x6d6f6c, roughness: 0.9 })));
  yardFloor.position.set(0.4, 0.015, 0);
  shipRow.add(yardFloor);
  const SL = 2.6;
  const d = dims(SL);
  const tm = tankerMats(c.P, dims(8.4));
  const blocks: THREE.Mesh[] = [];
  const NB = 9;
  for (let i = 0; i < NB; i++) {
    const u0 = i / NB;
    const u1 = (i + 1) / NB;
    const g = hullGeometry(d, { side: 'both', u0, u1, segU: 6, segT: 9 });
    const m = new THREE.Mesh(g, i % 2 ? tm.hull : P.get('sh:primer', () => new THREE.MeshStandardMaterial({ color: 0x8c5a43, roughness: 0.7, metalness: 0.2 })));
    blocks.push(m);
  }
  const ship = new THREE.Group();
  for (const b of blocks) ship.add(b);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(SL * 0.82, 0.006, d.B * 0.92), tm.deck);
  deck.position.set(SL * 0.5, d.D - 0.002, 0);
  ship.add(deck);
  const sup = new THREE.Mesh(new THREE.BoxGeometry(SL * 0.06, d.D * 0.62, d.B * 0.86), tm.white);
  sup.position.set(SL * 0.075, d.D + d.D * 0.31, 0);
  ship.add(sup);
  const prop = propeller(d.D * 0.19, tm.bronze);
  prop.position.set(SL * 0.032, d.D * 0.24, 0);
  ship.add(prop);
  const KB = 0.05; // 받침목 높이
  ship.position.set(-SL / 2, 0.03 + KB, 0);
  shipRow.add(ship);
  const kb = P.get('sh:keelBlock', () => new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 }));
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, KB, 0.1), kb);
    b.position.set(-SL / 2 + 0.25 + i * 0.27, 0.03 + KB / 2, 0);
    shipRow.add(b);
  }
  // 받침목·바닥은 움직이지 않는다 → 관 전체 statics 로 옮겨 같은 재질끼리 합친다(그리기 호출 줄이기)
  root.updateMatrixWorld(true);
  for (const o of shipRow.children.filter((o) => o !== ship)) c.statics.attach(o);
  // ── 앞 가장자리 시간 띠(눈금) + 움직이는 표시
  const stripTex = canvasTex(2048, 96, (g) => {
    g.fillStyle = '#12161d';
    g.fillRect(0, 0, 2048, 96);
    g.strokeStyle = '#ffb070';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(40, 48);
    g.lineTo(2008, 48);
    g.stroke();
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = `800 28px ${FONT}`;
    for (const st of TEXT.twin.stages) {
      const x = 40 + st.at * 1968;
      g.fillStyle = '#ffb070';
      g.beginPath();
      g.arc(x, 48, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillText(st.big, Math.min(1960, Math.max(80, x)), 20);
    }
  });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 0.2, 0.2), new THREE.MeshStandardMaterial({ map: stripTex, emissive: 0xffffff, emissiveMap: stripTex, emissiveIntensity: 0.6, roughness: 0.5 }));
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(0, 0.004, HD - 0.14);
  root.add(strip);
  const cursor = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 4), c.M.glowRust);
  cursor.rotation.x = Math.PI;
  cursor.position.set(0, 0.06, HD - 0.14);
  root.add(cursor);
  // 줄 이름표
  rootLabel(c, root,
    tagSheet(
      [
        { text: TEXT.twin.rowYard, pos: [-HW + 0.62, 0.3, -0.6] },
        { text: TEXT.twin.rowShip, pos: [-HW + 0.62, 0.3, 0.72] }
      ],
      0.06
    )
  );
  rootLabel(c, root, tagSheet([{ text: TEXT.simple, pos: [HW - 0.7, 0.5, HD - 0.05], color: RUST }], 0.05));
  light(c, [px + 2.5, 8, pz + 4], [px, TH, pz], { intensity: 120, angle: 0.42, lens: 'warm', color: 0xfff0dc });

  // ── 시간 p(0~1) → 모습
  let p = 0;
  const apply = (): void => {
    // 도크 파기 0.14 → 0.6
    const dig = smooth(0.14, 0.6, p);
    pits.forEach((pit, i) => {
      const depth = 0.004 + 0.1 * smooth(0.14 + i * 0.06, 0.55 + i * 0.05, p);
      pit.scale.y = depth;
      pit.position.y = gT - depth / 2;
      walls[i]!.visible = dig > 0.98;
      gates[i]!.visible = p > 0.6;
      piles[i]!.scale.setScalar(Math.max(0.001, Math.min(1, dig * 1.2) * (1 - smooth(0.7, 0.86, p))));
      piles[i]!.position.y = gT + 0.07 * piles[i]!.scale.y;
    });
    // 크레인 다리 0.42 → 0.56, 거더 0.56 → 0.62
    const lg = smooth(0.42, 0.56, p);
    for (const l of legs) {
      l.visible = lg > 0.01;
      l.scale.y = Math.max(0.001, lg);
    }
    const gd = smooth(0.56, 0.62, p);
    girder.visible = gd > 0.01;
    girder.position.y = gT + 0.62 + 0.035 + (1 - gd) * 0.5;
    // 공장 0.3 → 0.86
    sheds.forEach((s, i) => {
      const k = smooth(0.3 + i * 0.12, 0.42 + i * 0.12, p);
      s.visible = k > 0.01;
      s.scale.set(1, Math.max(0.001, k), 1);
    });
    // 배 블록 0.2 → 0.82(선미부터 차례로), 선교 0.82 → 0.9, 칠 0.9 → 1
    blocks.forEach((b, i) => {
      const a = 0.2 + (i / NB) * 0.58;
      const k = smooth(a, a + 0.06, p);
      b.visible = k > 0.01;
      b.position.y = (1 - k) * 0.35;
    });
    deck.visible = p > 0.8;
    const sk = smooth(0.82, 0.9, p);
    sup.visible = sk > 0.01;
    sup.scale.y = Math.max(0.001, sk);
    sup.position.y = d.D + d.D * 0.31 * sk;
    prop.visible = p > 0.88;
    cursor.position.x = -HW + 0.1 + p * (HW * 2 - 0.2) * (1968 / 2048) + (40 / 2048) * (HW * 2 - 0.2);
  };
  // 칠: 블록 홀짝 재질을 마지막에 모두 붉은 선체로 바꾸므로 처음 재질을 기억해 둔다
  const firstMat = blocks.map((b) => b.material as THREE.Material);
  const applyAll = (): void => {
    blocks.forEach((b, i) => (b.material = p > 0.92 ? tm.hull : firstMat[i]!));
    apply();
  };
  applyAll();

  const exp = new TwinExperience((v) => {
    p = v;
    applyAll();
  });
  kit.station({
    id: 'yard-and-ship',
    title: TEXT.twin.title,
    pos: [px, pz + HD + 0.2],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 2.6,
    bubbleY: TH + 1.1,
    verb: TEXT.twin.verb,
    experience: exp,
    view: { pos: [px + 0.8, 4.4, pz + 7.4], target: [px + 0.8, TH, pz] }
  });
  let idle = 0;
  return {
    update(dt: number): void {
      if (!exp.active) {
        idle += dt / 26;
        const q = idle % 1.25; // 끝에서 잠깐 멈춤
        p = Math.min(1, q);
        applyAll();
      }
    }
  };
}

class TwinExperience implements Experience {
  active = false;
  private card: ReturnType<ExperienceCtx['panel']['card']> | null = null;
  private last = -1;
  constructor(private set: (p: number) => void) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.twin;
    this.active = true;
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    this.card = x.panel.card();
    x.panel.slider({
      label: T.slider,
      min: 0,
      max: 100,
      value: 0,
      ends: T.ends,
      format: (v) => this.stageOf(v / 100).big,
      onInput: (v) => this.go(v / 100)
    });
    x.panel.text([T.principle, TEXT.simple], 'mk-exp-note');
    this.go(0);
  }
  private stageOf(p: number): (typeof TEXT.twin.stages)[number] {
    let s = TEXT.twin.stages[0]!;
    for (const st of TEXT.twin.stages) if (p >= st.at - 1e-6) s = st;
    return s;
  }
  private go(p: number): void {
    this.set(p);
    const s = this.stageOf(p);
    const i = TEXT.twin.stages.indexOf(s);
    if (i !== this.last) {
      this.last = i;
      this.card?.set(s.big, s.t, s.n);
      sfx('blip');
    }
  }
  update(): void {}
  exit(): void {
    this.active = false;
    this.last = -1;
  }
}
