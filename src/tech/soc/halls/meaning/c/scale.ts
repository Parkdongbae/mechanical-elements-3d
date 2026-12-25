// 큰 영향 저울(작업자) — 셋째 구역 남쪽, 가운데 [SCALE_X, SCALE_Z], 앞면이 북쪽 통로(−z)를 본다. 전시대가 아니라 좋은 영향(good)·나쁜 영향(bad)
// 두 전시대가 함께 쓰는 모형이다(station 등록 없음). 서쪽 접시 = 좋은 영향(칸 넷 판 + 카드 토큰), 동쪽 접시 = 나쁜 영향(카드 토큰),
// 동쪽 접시 뒤에 작은 도시 단면(건물·공장·굴뚝·연기 구름)과 대기 정화법 판. 받침대 앞에 눈금판과 바늘.
// 저울대 기울기 = 좋은 카드 수 − 나쁜 카드 무게(스모그는 더 무겁고, 고친 일을 이으면 가벼워짐) — 부드럽게 따라간다(체험용 눈금, SCALE.tilt).
// 그리기 호출: 저울대 1 · 접시 묶음 2 · 칸 판 1 · 토큰 2(InstancedMesh) · 반짝임 고리 1 · 바늘 1 · 연기 1 · 정화법 판 1 (+ 정적 묶음은 주인이 합침).

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Board, rod, rigid, ease, wrapText, C_COLOR, GOOD as GOOD_C, BAD as BAD_C } from '../common';
import { FONT } from '../../../../../musk/kit/text';
import { SCALE, GOOD, BAD } from '../data';
import { SCALE_X as X, SCALE_Z as Z } from '../zone';

/** 받침점 높이 · 팔 길이 · 접시가 매달린 깊이 · 접시 반지름 */
const PIV_Y = 1.55;
const ARM = 1.5;
const DROP = 0.6;
const PAN_R = 0.45;
/** 기울기 눈금(카드 하나에 rad) · 최대 */
const PER = 0.03;
const MAX = 0.2;

/** 좋은 영향 칸 넷의 판 위 자리(판 좌표: 오른쪽 +, 위 = 먼 쪽) */
const BIN_AT: Record<string, [number, number]> = { life: [-0.2, 0.18], econ: [0.2, 0.18], art: [-0.2, -0.18], job: [0.2, -0.18] };
/** 칸 안에서 토큰은 바깥쪽(위·아래 끝), 칸 이름은 가운데 줄 쪽에 둔다 */
const TOKEN_OUT = 0.07;
const NAME_IN = 0.08;
const BIN_COLOR: Record<string, number> = { life: 0x3fa060, econ: 0x3f86d0, art: 0x9a5ac8, job: 0xe0a02a };
/** 나쁜 영향 카드 자리(접시 좌표 x, z) */
const BAD_AT: Record<string, [number, number]> = { b1: [-0.22, -0.14], b2: [0, -0.2], b3: [0.22, -0.14], b4: [-0.2, 0.14], b5: [0.2, 0.14], smog: [0, 0.06] };

export interface Scale extends Part {
  /** 왼쪽(서쪽) 접시에 올린 토큰의 칸 id(올린 차례) */
  good: string[];
  /** 오른쪽(동쪽) 접시에 올린 카드 id */
  bad: string[];
  /** 스모그 카드에 고친 일(대기 정화법)을 이었는지 */
  linked: boolean;
  /** 좋은 영향 네 칸이 다 차서 반짝이는지 */
  glow: boolean;
  /** 위 값을 바꾼 뒤 부른다(토큰·판 다시 그리기) */
  refresh(): void;
  /** 지금 기울기(rad, + = 서쪽 접시가 내려감) */
  tilt(): number;
  /** 목표 기울기 */
  target(): number;
  /** 연기 구름 짙기 0~1 */
  smoke(): number;
}

export function buildScale(c: Ctx, tags: TagBag): Scale {
  const M = c.M;
  const S = c.statics;
  const box = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  };
  // ── 받침대(정적) ──
  S.add(box(M.woodDark, 1.3, 0.14, 0.8, X, 0.07, Z), box(M.wood, 0.9, 0.08, 0.55, X, 0.18, Z));
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 1.3, 16), M.brass);
  pillar.position.set(X, 0.22 + 0.65, Z);
  S.add(pillar, box(M.brass, 0.2, 0.12, 0.16, X, 1.5, Z));
  // 눈금판(기둥 앞, 북쪽을 봄): 흰 판 + 서쪽 초록 · 동쪽 주황 호
  S.add(box(M.white, 0.56, 0.34, 0.025, X, 0.56, Z - 0.1));
  const arc = (mat: THREE.Material, start: number): void => {
    const g = new THREE.RingGeometry(0.15, 0.2, 16, 1, start, 0.75);
    g.rotateY(Math.PI); // 북쪽을 보게(뒤집히며 x 가 바뀐다: 판 좌표 오른쪽 = 서쪽)
    const m = new THREE.Mesh(g, mat);
    m.position.set(X, 0.46, Z - 0.115);
    S.add(m);
  };
  arc(M.good, Math.PI / 2 - 0.75); // 서쪽(좋은 영향)
  arc(M.bad, Math.PI / 2); // 동쪽(나쁜 영향)
  const tick = box(M.black, 0.008, 0.06, 0.004, X, 0.69, Z - 0.116);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12), M.black);
  cap.rotation.x = Math.PI / 2;
  cap.position.set(X, 0.46, Z - 0.13);
  S.add(tick, cap);
  // 바늘(받침대 눈금판 위에서 기울기를 따라 돎)
  const needle = new THREE.Group();
  needle.position.set(X, 0.46, Z - 0.125);
  needle.add(box(M.red, 0.012, 0.21, 0.006, 0, 0.105, 0));
  rigid([needle]);
  c.kit.root.add(needle);

  // ── 저울대(한 메시로 돎) ──
  const beam = new THREE.Group();
  beam.position.set(X, PIV_Y, Z);
  beam.add(box(M.brass, ARM * 2 + 0.1, 0.06, 0.07, 0, 0, 0));
  const piv = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 14), M.steel);
  piv.rotation.x = Math.PI / 2;
  beam.add(piv);
  for (const sx of [-1, 1]) {
    const hook = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), M.steel);
    hook.position.set(sx * ARM, -0.02, 0);
    beam.add(hook);
  }
  const point = box(M.brass, 0.05, 0.22, 0.05, 0, 0.12, 0);
  beam.add(point);
  rigid([beam]);
  c.kit.root.add(beam);

  // ── 접시 둘(늘 수평, 저울대 끝을 따라 오르내림) ──
  const tokenGeo = new THREE.BoxGeometry(0.17, 0.02, 0.11);
  const tokenMat = c.P.get('mn:c:token', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
  const pan = (side: -1 | 1, rim: THREE.Material): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(X + side * ARM, PIV_Y - DROP, Z);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(PAN_R, PAN_R * 0.84, 0.05, 32), M.brass);
    dish.position.y = -0.025;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(PAN_R, 0.014, 6, 40), rim);
    lip.rotation.x = Math.PI / 2;
    g.add(dish, lip);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
      g.add(rod([Math.cos(a) * (PAN_R - 0.04), 0, Math.sin(a) * (PAN_R - 0.04)], [0, DROP - 0.04, 0], 0.005, M.black, 4));
    }
    c.kit.root.add(g);
    return g;
  };
  const panW = pan(-1, M.good);
  const panE = pan(1, M.bad);
  rigid([panW, panE]);

  // 좋은 영향 접시의 칸 넷 판(조명 영향 없음, 위에서 본다)
  const binBoard = new Board(512, 512, PAN_R * 1.86, PAN_R * 1.86, () => undefined, 0.9);
  const bm = binBoard.mesh.material as THREE.MeshBasicMaterial;
  bm.alphaTest = 0.5;
  binBoard.mesh.geometry.rotateX(-Math.PI / 2);
  binBoard.mesh.geometry.rotateY(Math.PI); // 판 위쪽 = 먼 쪽(남쪽), 판 왼쪽 = 보는 사람 왼쪽(동쪽)
  binBoard.mesh.position.y = 0.004;
  panW.add(binBoard.mesh);
  // 반짝임 고리(네 칸이 다 차면)
  const sparkMat = c.P.get('mn:c:spark', () => new THREE.MeshStandardMaterial({ color: 0x9ff0b8, emissive: new THREE.Color(C_COLOR), emissiveIntensity: 2.5, roughness: 0.4 }));
  const spark = new THREE.Mesh(new THREE.TorusGeometry(PAN_R + 0.05, 0.022, 8, 48), sparkMat);
  spark.rotation.x = Math.PI / 2;
  spark.position.y = 0.02;
  spark.visible = false;
  panW.add(spark);
  // 토큰(카드 조각) — 접시마다 InstancedMesh 하나
  const tokW = new THREE.InstancedMesh(tokenGeo, tokenMat, GOOD.exp.cards.length);
  const tokE = new THREE.InstancedMesh(tokenGeo, tokenMat, BAD.exp.cards.length + 2);
  for (const t of [tokW, tokE]) {
    t.frustumCulled = false;
    t.count = 0;
    for (let i = 0; i < t.instanceMatrix.count; i++) t.setColorAt(i, new THREE.Color(0xffffff));
  }
  panW.add(tokW);
  panE.add(tokE);

  // ── 도시 단면(동쪽 접시 뒤, 정적) ──
  S.add(box(M.stone, 2.1, 0.06, 1.3, 13.5, 0.03, 8.95));
  const bl: [number, number, number, number, number, THREE.Material][] = [
    [12.75, 8.75, 0.42, 0.75, 0.4, M.plaster],
    [13.2, 8.6, 0.36, 1.15, 0.36, M.terra],
    [14.15, 8.75, 0.4, 0.9, 0.42, M.plaster],
    [14.15, 9.35, 0.36, 0.6, 0.36, M.terra]
  ];
  for (const [bx, bz, w, h, d, mat] of bl) {
    S.add(box(mat, w, h, d, bx, 0.06 + h / 2, bz));
    // 창(어두운 띠)
    for (let k = 0; k < Math.floor(h / 0.3); k++) S.add(box(M.black, w * 0.7, 0.06, 0.01, bx, 0.06 + 0.2 + k * 0.28, bz - d / 2 - 0.005));
  }
  // 공장 + 굴뚝
  S.add(box(M.woodDark, 0.7, 0.55, 0.6, 13.65, 0.06 + 0.275, 9.3));
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.25, 12), M.pot);
  chim.position.set(13.75, 0.6 + 0.625, 9.3);
  const chimTop = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), M.black);
  chimTop.position.set(13.75, 1.85, 9.3);
  S.add(chim, chimTop);
  // 연기 구름(회색 공 여섯을 한 덩이로 — 짙기에 따라 커지고 진해짐)
  const puffs: THREE.BufferGeometry[] = [];
  const PUFF: [number, number, number, number][] = [
    [0, 0, 0, 0.2],
    [0.22, 0.08, 0.04, 0.17],
    [-0.2, 0.06, -0.03, 0.16],
    [0.08, 0.2, -0.05, 0.15],
    [0.4, 0.16, 0.02, 0.14],
    [-0.1, 0.22, 0.06, 0.13]
  ];
  for (const [px, py, pz, r] of PUFF) {
    const gg = new THREE.IcosahedronGeometry(r, 2);
    gg.translate(px, py, pz);
    puffs.push(gg.index ? gg.toNonIndexed() : gg);
  }
  const smokeGeo = mergeList(puffs);
  const smokeMat = c.P.get('mn:c:smoke', () => new THREE.MeshStandardMaterial({ color: 0x8c8985, roughness: 1, transparent: true, opacity: 0.4, depthWrite: false }));
  const cloud = new THREE.Mesh(smokeGeo, smokeMat);
  cloud.position.set(13.8, 2.05, 9.3);
  c.kit.root.add(cloud);
  // 대기 정화법 판(고친 일 카드 자리, 북쪽을 봄)
  S.add(box(M.woodDark, 0.05, 0.85, 0.05, 14.85, 0.425, 8.45));
  const law = new Board(512, 256, 0.84, 0.42, () => undefined, 0.9);
  law.mesh.geometry.rotateY(Math.PI);
  law.mesh.position.set(14.85, 1.06, 8.42);
  c.kit.root.add(law.mesh);
  S.add(box(M.frame, 0.88, 0.46, 0.02, 14.85, 1.06, 8.44));

  // ── 이름표(북쪽을 봄) ──
  const N = Math.PI;
  tags.add(SCALE.title, [X, 2.2, Z - 0.05], { yaw: N, color: C_COLOR });
  tags.add(SCALE.left, [X - ARM, 0.42, Z - 0.62], { yaw: N, color: GOOD_C });
  tags.add(SCALE.right, [X + ARM, 0.42, Z - 0.62], { yaw: N, color: BAD_C });
  tags.add(SCALE.stand, [X, 0.26, Z - 0.44], { yaw: N, color: C_COLOR });
  tags.add(SCALE.needle, [X - 0.46, 0.6, Z - 0.14], { yaw: N, color: C_COLOR });
  tags.add(BAD.labels.city, [12.95, 1.3, 8.4], { yaw: N, color: BAD_C });
  tags.add(BAD.labels.chimney, [13.75, 1.62, 9.08], { yaw: N, color: BAD_C });
  tags.add(BAD.labels.smoke, [14.55, 2.3, 9.2], { yaw: N, color: BAD_C });
  tags.add(BAD.labels.law, [14.85, 1.42, 8.4], { yaw: N, color: GOOD_C });

  // ── 상태 ──
  let tilt = 0;
  let smoke = 0.25;
  const st: Scale = {
    good: [],
    bad: [],
    linked: false,
    glow: false,
    refresh,
    tilt: () => tilt,
    target,
    smoke: () => smoke,
    update,
    dispose() {
      binBoard.tex.dispose();
      law.tex.dispose();
    }
  };
  function badWeight(): number {
    let w = 0;
    for (const id of st.bad) w += id === 'smog' ? 1.5 : 1;
    if (st.linked) w -= 1;
    return Math.max(0, w);
  }
  function target(): number {
    return Math.max(-MAX, Math.min(MAX, PER * (st.good.length - badWeight())));
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  function refresh(): void {
    // 왼쪽 접시: 칸마다 쌓기
    const per: Record<string, number> = {};
    st.good.forEach((bin, i) => {
      const k = per[bin] ?? 0;
      per[bin] = k + 1;
      const [px, py] = BIN_AT[bin] ?? [0, 0];
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (k - 1) * 0.25);
      m4.compose(new THREE.Vector3(-px, 0.016 + k * 0.022, py + Math.sign(py) * TOKEN_OUT), q, new THREE.Vector3(1, 1, 1));
      tokW.setMatrixAt(i, m4);
      tokW.setColorAt(i, col.set(BIN_COLOR[bin] ?? GOOD_C));
    });
    tokW.count = st.good.length;
    tokW.instanceMatrix.needsUpdate = true;
    if (tokW.instanceColor) tokW.instanceColor.needsUpdate = true;
    // 오른쪽 접시: 카드 자리마다, 고친 일은 스모그 위에
    let n = 0;
    for (const id of st.bad) {
      const [px, pz] = BAD_AT[id] ?? [0, 0];
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (n % 3 - 1) * 0.2);
      m4.compose(new THREE.Vector3(px, 0.016, pz), q, new THREE.Vector3(1, 1, 1));
      tokE.setMatrixAt(n, m4);
      tokE.setColorAt(n, col.set(id === 'smog' ? 0x8a8784 : BAD_C));
      n++;
    }
    if (st.linked) {
      const [px, pz] = BAD_AT.smog!;
      m4.compose(new THREE.Vector3(px, 0.04, pz), q.identity(), new THREE.Vector3(1.05, 1, 1.05));
      tokE.setMatrixAt(n, m4);
      tokE.setColorAt(n, col.set(GOOD_C));
      n++;
    }
    tokE.count = n;
    tokE.instanceMatrix.needsUpdate = true;
    if (tokE.instanceColor) tokE.instanceColor.needsUpdate = true;
    spark.visible = st.glow;
    drawBins();
    drawLaw();
  }
  function drawBins(): void {
    binBoard.setDraw((g, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      const r = w / 2 - 4;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fillStyle = '#f6efe0';
      g.fill();
      for (const b of GOOD.bins) {
        const [px, py] = BIN_AT[b.id]!;
        const u = cx + (px / (PAN_R * 1.86)) * w;
        const v = cy - (py / (PAN_R * 1.86)) * h;
        const n = st.good.filter((x) => x === b.id).length;
        const need = GOOD.exp.cards.filter((x) => x.bin === b.id).length;
        // 칸 = 접시의 4분의 1(다 차면 진하게)
        const a0 = px < 0 ? (py > 0 ? Math.PI : Math.PI / 2) : py > 0 ? Math.PI * 1.5 : 0;
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, r - 10, a0, a0 + Math.PI / 2);
        g.closePath();
        g.fillStyle = n >= need ? hex(BIN_COLOR[b.id]!, 0.5) : hex(BIN_COLOR[b.id]!, 0.14);
        g.fill();
        g.lineWidth = 6;
        g.strokeStyle = hex(BIN_COLOR[b.id]!, 1);
        g.stroke();
        g.fillStyle = '#1d1a16';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `900 46px ${FONT}`;
        const tv = v + Math.sign(py) * (NAME_IN / (PAN_R * 1.86)) * h;
        g.fillText(b.name, u, tv);
      }
      // 십자 칸막이
      g.strokeStyle = 'rgba(80,60,40,.55)';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(cx, cy - r);
      g.lineTo(cx, cy + r);
      g.moveTo(cx - r, cy);
      g.lineTo(cx + r, cy);
      g.stroke();
    });
  }
  function drawLaw(): void {
    law.setDraw((g, w, h) => {
      g.fillStyle = st.linked ? '#e4f4e8' : '#f3ede2';
      g.fillRect(0, 0, w, h);
      g.fillStyle = st.linked ? '#2f7a4a' : '#8a7f70';
      g.fillRect(0, 0, w, 58);
      g.fillStyle = '#ffffff';
      g.font = `900 34px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`${BAD.exp.lawTag} · ${BAD.labels.law}`, 18, 30);
      if (st.linked) {
        g.fillStyle = '#1d2a20';
        g.font = `900 46px ${FONT}`;
        g.textBaseline = 'top';
        wrapText(g, BAD.exp.law.text, 22, 84, w - 44, 56, 3);
      } else {
        g.setLineDash([14, 10]);
        g.strokeStyle = '#a89a86';
        g.lineWidth = 5;
        g.strokeRect(40, 82, w - 80, h - 110);
        g.setLineDash([]);
      }
    });
  }
  function update(dt: number, t: number): void {
    tilt = ease(tilt, target(), dt, 2.2);
    beam.rotation.z = tilt;
    const cs = Math.cos(tilt) * ARM;
    const sn = Math.sin(tilt) * ARM;
    panW.position.set(X - cs, PIV_Y - sn - DROP, Z);
    panE.position.set(X + cs, PIV_Y + sn - DROP, Z);
    needle.rotation.z = tilt * 2.2;
    const smogOn = st.bad.includes('smog');
    const to = st.linked ? 0.08 : smogOn ? 1 : 0.25;
    smoke = ease(smoke, to, dt, 1.6);
    cloud.scale.setScalar(0.55 + smoke * 0.85);
    cloud.position.set(13.8 + Math.sin(t * 0.3) * 0.05 + smoke * 0.15, 2.0 + smoke * 0.2, 9.3);
    smokeMat.opacity = 0.18 + smoke * 0.55;
    if (st.glow) sparkMat.emissiveIntensity = 1.6 + Math.sin(t * 5) * 1.2;
  }
  // 충돌: 저울(받침·접시) 한 상자, 도시 단면·정화법 판 한 상자 — 통로(|z|<2.2)·남쪽 벽 0.9 m(z>10.1) 안쪽
  c.kit.collider.addBox(X, Z, ARM + PAN_R + 0.08, 0.58);
  c.kit.collider.addBox(13.75, 8.95, 1.35, 0.78);
  refresh();
  update(0, 0);
  return st;
}

function hex(c: number, a: number): string {
  return `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
}

function mergeList(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  for (const g of list) n += g.attributes.position!.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    o += g.attributes.position!.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
