// 조립 라인이 쓰는 포니: 주인의 pony/model.ts(buildPony)를 가져와 공정별로 나눠 쓴다.
// 원점 = 바닥 가운데, +z = 앞, 1 = 1 m. 공정마다 보이고 숨길 부품 묶음과 도장 재질을 돌려준다.

import * as THREE from 'three';

export interface PonyRig {
  group: THREE.Group;
  /** 차체 겉판(문 빼고) — 도장 재질을 쓰는 메시 */
  shell: THREE.Object3D[];
  hood: THREE.Object3D | null;
  doors: THREE.Object3D[];
  glass: THREE.Object3D[];
  seats: THREE.Object3D[];
  engine: THREE.Object3D[];
  drive: THREE.Object3D[];
  wheels: THREE.Object3D[];
  /** 바퀴의 구르는 부분(x축 회전) — wheels 와 같은 순서 [앞왼, 앞오른, 뒤왼, 뒤오른] */
  spins: THREE.Object3D[];
  /** 그 밖의 겉 부품(범퍼·전조등 테 등 — 의장 전에도 보임) */
  trim: THREE.Object3D[];
  /** 도장 재질(공정에 따라 색을 바꾼다) */
  paint: THREE.MeshPhysicalMaterial;
  head: THREE.MeshStandardMaterial;
  tail: THREE.MeshStandardMaterial;
  /** 바퀴 반지름 */
  wheelR: number;
  /** 차체 바닥(문턱) 높이 — 받침 대차가 받치는 곳 */
  sillY: number;
  length: number;
  dispose(): void;
}

export const BARE = 0x8e979e;

/** 임시 포니(주인 모델이 아직 없을 때만): 옆모습 곡선을 폭 방향으로 뽑은 차체 */
export function buildPonyRig(color = 0xe8742c): PonyRig {
  const L = 3.97;
  const W = 1.558;
  const WB = 2.34;
  const R = 0.29;
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.4, roughness: 0.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd7dade, metalness: 1, roughness: 0.18 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x8fb0c2, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const seatM = new THREE.MeshStandardMaterial({ color: 0x3a2e28, roughness: 0.85 });
  const engM = new THREE.MeshStandardMaterial({ color: 0x4d545b, metalness: 0.7, roughness: 0.42 });
  const tireM = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.92 });
  const head = new THREE.MeshStandardMaterial({ color: 0xdfe6ea, emissive: 0xfff4d6, emissiveIntensity: 0, metalness: 0.3, roughness: 0.2 });
  const tail = new THREE.MeshStandardMaterial({ color: 0x7a1010, emissive: 0xff2a1a, emissiveIntensity: 0, roughness: 0.4 });

  // 옆모습(차 길이 방향 = 모양의 x, 위 = y). 앞 = +x → 나중에 +z 로 돌린다
  const s = new THREE.Shape();
  const P: [number, number][] = [
    [1.96, 0.3], [1.99, 0.52], [1.96, 0.72], [1.3, 0.8], [0.72, 0.84], [0.18, 1.33], [-0.7, 1.34],
    [-1.62, 0.96], [-1.95, 0.9], [-1.99, 0.62], [-1.96, 0.3], [-1.55, 0.24], [1.55, 0.24]
  ];
  s.moveTo(P[0]![0], P[0]![1]);
  for (const [x, y] of P.slice(1)) s.lineTo(x, y);
  s.closePath();
  const bodyW = W - 0.12;
  const bodyGeo = new THREE.ExtrudeGeometry(s, { depth: bodyW, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, steps: 1 });
  bodyGeo.translate(0, 0, -bodyW / 2);
  bodyGeo.rotateY(-Math.PI / 2);
  const shell = new THREE.Mesh(bodyGeo, paint);
  g.add(shell);
  // 문(옆면에 붙은 판, 앞뒤 둘씩)
  const doors: THREE.Object3D[] = [];
  for (const side of [-1, 1])
    for (const [z0, z1] of [
      [0.62, -0.32],
      [-0.34, -1.16]
    ] as const) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.56, z0 - z1 - 0.02), paint);
      d.position.set(side * (W / 2 + 0.005), 0.62, (z0 + z1) / 2);
      g.add(d);
      doors.push(d);
    }
  // 유리(앞·뒤·옆 창)
  const glass: THREE.Object3D[] = [];
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(bodyW - 0.1, 0.62), glassM);
  ws.position.set(0, 1.09, 0.45);
  ws.rotation.x = -0.96;
  g.add(ws);
  glass.push(ws);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(bodyW - 0.14, 0.82), glassM);
  rw.position.set(0, 1.16, -1.15);
  rw.rotation.x = 1.17;
  g.add(rw);
  glass.push(rw);
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.34), glassM);
    sw.position.set(side * (W / 2 - 0.02), 1.08, -0.25);
    sw.rotation.y = side * Math.PI / 2;
    g.add(sw);
    glass.push(sw);
  }
  // 좌석·계기판
  const seats: THREE.Object3D[] = [];
  for (const [x, z] of [
    [0.36, -0.15],
    [-0.36, -0.15]
  ] as const) {
    const cush = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.5), seatM);
    cush.position.set(x, 0.5, z);
    g.add(cush);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.12), seatM);
    back.position.set(x, 0.82, z - 0.27);
    back.rotation.x = -0.15;
    g.add(back);
    seats.push(cush, back);
  }
  const rear = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 0.5), seatM);
  rear.position.set(0, 0.52, -0.95);
  g.add(rear);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.22, 0.3), dark);
  dash.position.set(0, 0.85, 0.48);
  g.add(dash);
  seats.push(rear, dash);
  // 엔진·변속기(앞, 세로 놓임)
  const engine: THREE.Object3D[] = [];
  const blk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.56), engM);
  blk.position.set(0, 0.58, 1.3);
  g.add(blk);
  const head2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.52), dark);
  head2.position.set(0, 0.84, 1.3);
  g.add(head2);
  const box = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.6, 14), engM);
  box.rotation.x = Math.PI / 2;
  box.position.set(0, 0.48, 0.74);
  g.add(box);
  engine.push(blk, head2, box);
  // 추진축·뒤차축
  const drive: THREE.Object3D[] = [];
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 10), chrome);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 0.36, -0.28);
  g.add(shaft);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.25, 10), dark);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, R, -WB / 2);
  g.add(axle);
  const diff = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), dark);
  diff.position.set(0, R, -WB / 2);
  g.add(diff);
  drive.push(shaft, axle, diff);
  // 바퀴
  const wheels: THREE.Object3D[] = [];
  const spins: THREE.Object3D[] = [];
  for (const zz of [WB / 2, -WB / 2])
    for (const side of [1, -1]) {
      const w = new THREE.Group();
      const sp = new THREE.Group();
      w.add(sp);
      spins.push(sp);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.17, 24), tireM);
      t.rotation.z = Math.PI / 2;
      sp.add(t);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.6, R * 0.6, 0.175, 18), chrome);
      hub.rotation.z = Math.PI / 2;
      sp.add(hub);
      w.position.set(side * (W / 2 - 0.08), R, zz);
      g.add(w);
      wheels.push(w);
    }
  // 범퍼·등
  const trim: THREE.Object3D[] = [];
  for (const zz of [L / 2 + 0.02, -L / 2 - 0.02]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.09, 0.08), chrome);
    b.position.set(0, 0.42, zz);
    g.add(b);
    trim.push(b);
  }
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.03), head);
    hl.position.set(side * 0.5, 0.62, L / 2 - 0.01);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.03), tail);
    tl.position.set(side * 0.55, 0.7, -L / 2 + 0.01);
    g.add(tl);
    trim.push(hl, tl);
  }
  const mats = [paint, dark, chrome, glassM, seatM, engM, tireM, head, tail];
  return {
    group: g,
    shell: [shell],
    hood: null,
    doors,
    glass,
    seats,
    engine,
    drive,
    wheels,
    spins,
    trim,
    paint,
    head,
    tail,
    wheelR: R,
    sillY: 0.24,
    length: L,
    dispose() {
      g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      mats.forEach((m) => m.dispose());
    }
  };
}
