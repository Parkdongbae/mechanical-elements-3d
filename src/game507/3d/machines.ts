// 동력원(모터)과 부하 3종(환풍기·통나무 톱·선반). 원점 = 입력축(톱은 이음쇠 기준점의 오른쪽 0.5), 작업대 윗면 y = -Y.
import * as THREE from 'three';
import { aluminum, castIron, chrome, darkSteel, paint, plastic, steel, wood } from '../../models/materials';
import { extrude, lathe, merge, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { box, cylX, cylZ, Flow, PAINT, TAU } from './util';

/** 부하가 보여 줄 모습. engine 의 show 값 + idle(힘이 닿지 않음) */
export type LoadMode = 'idle' | 'ok' | 'reverse' | 'fast' | 'slow' | 'weak' | 'run';

export interface LoadFrame {
  dt: number;
  /** 작동을 시작한 뒤 흐른 시간(초) */
  t: number;
  mode: LoadMode;
  /** 회전 입력각(반시계 +) */
  th: number;
  /** 직선 입력 변위 */
  x: number;
}

export interface Load3D {
  group: THREE.Group;
  /** 오른쪽·위·앞·뒤로 차지하는 크기(카메라 맞춤용) */
  ext: { x0: number; x1: number; y1: number; z0: number; z1: number };
  /** 앞 칸 출력이 이 부하와 이어지지 않을 때 비켜설 거리 */
  clear(outR: number, linear: boolean): number;
  update(f: LoadFrame): void;
}

export function buildMotor(Y: number): THREE.Group {
  const g = new THREE.Group();
  const R = 0.56;
  const body = paint(PAINT.red);
  const fins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 28; i++) {
    const b = new THREE.BoxGeometry(0.035, 0.09, 0.95);
    b.translate(0, R + 0.03, 0);
    b.rotateZ((i * TAU) / 28);
    b.translate(0, 0, -1.3);
    fins.push(b);
  }
  g.add(cylZ(R, -1.8, -0.8, body, 44), mesh(merge(fins), body));
  const end = aluminum();
  g.add(cylZ(R + 0.07, -0.84, -0.68, end, 44), cylZ(R + 0.07, -1.95, -1.76, end, 44), cylZ(0.2, -0.7, -0.58, end), cylZ(0.11, -0.6, -0.52, darkSteel()));
  for (let i = 0; i < 6; i++) {
    const t = (i * TAU) / 6 + 0.3;
    const b = cylZ(0.04, -0.69, -0.65, chrome(), 10);
    b.position.set(Math.cos(t) * 0.48, Math.sin(t) * 0.48, 0);
    g.add(b);
  }
  g.add(box(0.44, 0.24, 0.42, plastic(0x33414f), 0, R + 0.17, -1.3));
  // 번개 표시
  const bolt = shapeFrom([[0.03, 0.09], [-0.06, -0.01], [-0.005, -0.01], [-0.03, -0.09], [0.06, 0.015], [0.005, 0.015]]);
  const bm = mesh(extrude(bolt, 0.01), paint(PAINT.yellow));
  bm.position.set(0, R + 0.17, -1.08);
  g.add(bm);
  const base = castIron({ color: 0x4d6076 });
  const h = Y - R + 0.08;
  g.add(box(0.8, h, 0.8, base, 0, -Y + h / 2, -1.3), box(1.15, 0.1, 1.1, base, 0, -Y + 0.05, -1.3));
  return g;
}

function fan(Y: number): Load3D {
  const g = new THREE.Group();
  const R = 1.08;
  const wallZ = -1.15;
  // 타일 벽 + 둥근 구멍
  const wall = new THREE.Shape();
  const x0 = -1.5;
  const x1 = 1.5;
  const top = 1.45;
  wall.moveTo(x0, -Y); wall.lineTo(x1, -Y); wall.lineTo(x1, top); wall.lineTo(x0, top); wall.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, R + 0.08, 0, TAU, true);
  wall.holes.push(hole);
  const wg = mesh(extrude(wall, 0.12, 0, 40), paint(0xdcebe8, { roughness: 0.6 }));
  wg.position.z = wallZ;
  g.add(wg);
  const grout: THREE.BufferGeometry[] = [];
  const line = (x: number, y: number, w: number, h: number): void => { const b = new THREE.BoxGeometry(w, h, 0.006); b.translate(x, y, wallZ + 0.062); grout.push(b); };
  const hw = (y: number): number => (Math.abs(y) < R + 0.1 ? Math.sqrt((R + 0.1) ** 2 - y * y) : 0);
  for (let y = -Y + 0.4; y < top; y += 0.4) {
    const c = hw(y);
    if (c === 0) line(0, y, 3, 0.014);
    else { line((x0 - c) / 2, y, -c - x0, 0.014); line((x1 + c) / 2, y, x1 - c, 0.014); }
  }
  for (let x = x0 + 0.5; x < x1; x += 0.5) {
    const c = hw(x);
    if (c === 0) line(x, (top - Y) / 2, 0.014, top + Y);
    else { line(x, (top + c) / 2, 0.014, top - c); line(x, (-Y - c) / 2, 0.014, Y - c); }
  }
  g.add(mesh(merge(grout), plastic(0xa9c2bd)));
  const duct = lathe(tubeProfile(R + 0.02, R + 0.15, -0.2, 0.2, 0.02), 56);
  duct.rotateX(Math.PI / 2);
  const dm = mesh(duct, aluminum());
  dm.position.z = wallZ + 0.05;
  g.add(dm);
  const st = steel();
  for (let i = 0; i < 3; i++) {
    const b = box(2 * R + 0.1, 0.07, 0.05, st, 0, 0, wallZ - 0.1);
    b.rotation.z = (i * TAU) / 6 + 0.5;
    g.add(b);
  }
  g.add(cylZ(0.14, wallZ - 0.16, wallZ - 0.02, darkSteel()));
  const rotor = new THREE.Group();
  rotor.position.z = wallZ + 0.16;
  rotor.add(cylZ(0.2, -0.1, 0.12, paint(PAINT.yellow)));
  const blade = new THREE.Shape();
  blade.moveTo(0.12, -0.1); blade.quadraticCurveTo(0.6, -0.42, 1.0, -0.26); blade.quadraticCurveTo(1.1, 0.02, 0.94, 0.26); blade.quadraticCurveTo(0.5, 0.22, 0.12, 0.1); blade.closePath();
  const bg = extrude(blade, 0.025, 0.006, 12);
  const colors = [PAINT.blue, PAINT.blue, PAINT.blue, PAINT.blue, 0xff8a2a]; // 한 장만 주황: 도는 방향이 보인다
  colors.forEach((c, i) => {
    const b = mesh(bg.clone(), paint(c));
    const holder = new THREE.Group();
    holder.rotation.z = (i * TAU) / 5;
    b.rotation.x = 0.45;
    holder.add(b);
    rotor.add(holder);
  });
  bg.dispose();
  g.add(rotor);
  // 냄새 나는 국솥
  const px = 0.95;
  const pz = 0.35;
  const pot = lathe([[0, 0], [0.36, 0], [0.4, 0.05], [0.4, 0.42], [0.43, 0.44], [0.37, 0.44], [0.36, 0.3], [0, 0.3]], 36);
  const pm = mesh(pot, aluminum());
  pm.position.set(px, -Y + 0.06, pz);
  const soup = mesh(new THREE.CircleGeometry(0.365, 32), plastic(0xd9772e));
  soup.rotation.x = -Math.PI / 2;
  soup.position.set(px, -Y + 0.4, pz);
  g.add(pm, soup, box(0.9, 0.06, 0.9, castIron(), px, -Y + 0.03, pz));
  for (const s of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 20), darkSteel()); h.position.set(px + s * 0.44, -Y + 0.4, pz); h.rotation.y = Math.PI / 2; g.add(h); }
  const smell = new Flow(26, 0x9fc065, 0.55);
  g.add(smell.mesh);
  const P0 = new THREE.Vector3(px, -Y + 0.45, pz);
  const q = new THREE.Vector3();
  const bez = (p: THREE.Vector3, u: number, b: THREE.Vector3, c: THREE.Vector3): void => {
    p.copy(P0).multiplyScalar((1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(c, u * u);
  };
  const B = new THREE.Vector3(px - 0.1, 0.5, 0.2);
  const C = new THREE.Vector3();
  return {
    group: g,
    ext: { x0: -1.5, x1: 1.55, y1: 1.5, z0: -1.3, z1: 0.8 },
    clear: () => 0,
    update(f) {
      rotor.rotation.z = f.th;
      if (f.mode === 'ok') {
        smell.step(f.dt, 0.55, (u, s, p) => {
          const a = s * TAU;
          C.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, -2.6);
          bez(p, u, B, C);
          return 0.05 + 0.05 * Math.sin(Math.PI * u);
        });
      } else if (f.mode === 'reverse') { // 바람이 안으로 불어 냄새가 부엌에 퍼진다
        smell.step(f.dt, 0.4, (u, s, p) => {
          const a = s * TAU * 3;
          q.set(px + Math.cos(a) * 0.9, 0.2 + s * 0.9, 1.0);
          C.set(-0.4 + Math.cos(a) * 1.9, Math.sin(a) * 1.2, 2.6);
          bez(p, u, q, C);
          return 0.06 + 0.09 * u * (1.2 - u);
        });
      } else {
        smell.step(f.dt, 0.18, (u, s, p) => {
          p.set(px + Math.sin(u * 5 + s * 6) * 0.14, -Y + 0.45 + u * 1.1, pz + Math.cos(u * 4 + s * 9) * 0.12);
          return 0.055 * Math.sin(Math.PI * u) + 0.01;
        });
      }
    }
  };
}

/** 나이테 무늬(통나무 마구리) */
function ringTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#e8c38d';
  x.fillRect(0, 0, 256, 256);
  for (let r = 8; r < 126; r += 9) {
    x.beginPath();
    x.ellipse(126, 130, r, r * 0.96, 0.3, 0, TAU);
    x.strokeStyle = r % 2 ? '#b9824a' : '#c99659';
    x.lineWidth = 2.5;
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function saw(Y: number): Load3D {
  const g = new THREE.Group();
  const gm = castIron({ color: 0x4d6076 });
  // 좌우 안내 기둥: 톱 막대가 이 안에서만 미끄러진다
  const posts = [0.1, 3.3];
  for (const x of posts) {
    g.add(box(0.16, Y - 0.1, 0.2, gm, x, -Y + (Y - 0.1) / 2, 0), box(0.5, 0.07, 0.5, gm, x, -Y + 0.035, 0));
    const b = lathe(tubeProfile(0.055, 0.13, -0.12, 0.12, 0.012), 28);
    b.rotateZ(Math.PI / 2);
    const o = mesh(b, steel());
    o.position.x = x;
    g.add(o);
  }
  // 톱틀
  const frame = new THREE.Group();
  const fm = paint(PAINT.red);
  frame.add(cylX(0.05, -0.5, 0.65, steel()), cylX(0.05, 2.75, 3.95, steel()));
  const flange = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24).rotateZ(Math.PI / 2), paint(PAINT.yellow));
  flange.position.x = -0.46;
  frame.add(flange);
  frame.add(box(0.12, 1.3, 0.12, fm, 0.65, 0.52, 0), box(0.12, 1.3, 0.12, fm, 2.75, 0.52, 0), box(2.22, 0.12, 0.12, fm, 1.7, 1.15, 0));
  const teeth: [number, number][] = [[0.68, 0.1], [0.68, -0.06]];
  const nt = 34;
  for (let i = 0; i < nt; i++) { const a = 0.7 + (i * 2.0) / nt; teeth.push([a, -0.03], [a + 1.0 / nt, -0.09]); }
  teeth.push([2.72, -0.03], [2.72, 0.1]);
  frame.add(mesh(extrude(shapeFrom(teeth), 0.022), chrome({ color: 0xdfe6ec, roughness: 0.2 })));
  g.add(frame);
  // 통나무: 앞·뒤 두 도막 + 가운데 톱길(아직 안 잘린 부분만 남는 얇은 원판)
  const R = 0.45;
  const gap = 0.045;
  const lx = 1.7;
  const lift = new THREE.Group();
  lift.position.x = lx;
  const bark = wood(0x8a5a34);
  const tex = ringTexture();
  const endMat = (): THREE.MeshStandardMaterial => { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }); m.userData.ownMap = true; return m; };
  const piece = (z0: number, z1: number): THREE.Group => {
    const p = new THREE.Group();
    const c = new THREE.CylinderGeometry(R, R, z1 - z0, 40, 1, true);
    c.rotateX(Math.PI / 2);
    c.translate(0, 0, (z0 + z1) / 2);
    p.add(mesh(c, bark));
    const a = mesh(new THREE.CircleGeometry(R, 40), endMat());
    a.position.z = z1;
    const b = mesh(new THREE.CircleGeometry(R, 40), endMat());
    b.rotation.y = Math.PI;
    b.position.z = z0;
    p.add(a, b);
    return p;
  };
  const front = piece(gap / 2, 0.85);
  lift.add(piece(-1.05, -gap / 2), front);
  const kg = new THREE.CylinderGeometry(R - 0.004, R - 0.004, gap, 40, 1, false);
  kg.rotateX(Math.PI / 2);
  const kpos = kg.attributes.position as THREE.BufferAttribute;
  const ky = Float32Array.from({ length: kpos.count }, (_, i) => kpos.getY(i));
  const kerf = mesh(kg, wood(0xe0b67c));
  lift.add(kerf);
  // 통나무를 밀어 올리는 받침
  const vm = paint(PAINT.teal);
  for (const z of [-0.6, 0.45]) {
    const v = new THREE.Shape();
    v.moveTo(-0.5, -0.66); v.lineTo(0.5, -0.66); v.lineTo(0.5, -0.2); v.lineTo(0.02, -0.62); v.lineTo(-0.02, -0.62); v.lineTo(-0.5, -0.2); v.closePath();
    const o = mesh(extrude(v, 0.16, 0.01), vm);
    o.position.z = z;
    (z > 0 ? front : lift).add(o); // 앞 받침은 잘린 도막과 함께 미끄러진다
  }
  lift.add(box(1.3, 0.1, 2.05, steel(), 0, -0.71, 0.22));
  g.add(lift);
  const screwM = steel();
  const screws = [-0.5, 0.4].map((z) => { const s = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 20), screwM); s.position.set(lx, 0, z); g.add(s); return s; });
  for (const z of [-0.5, 0.4]) { const s = mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.3, 24), gm); s.position.set(lx, -Y + 0.15, z); g.add(s); }
  const dust = new Flow(40, 0xe9c48c);
  g.add(dust.mesh);
  const yStart = -0.09 - R - 0.03;
  const yEnd = -0.09 + R + 0.02;
  let cut = -1;
  const setCut = (p: number): void => {
    if (p === cut) return;
    cut = p;
    const y = yStart + (yEnd - yStart) * p;
    lift.position.y = y;
    const lim = -0.09 - y; // 통나무 좌표에서 톱날 끝 높이
    for (let i = 0; i < kpos.count; i++) kpos.setY(i, Math.min(ky[i]!, lim));
    kpos.needsUpdate = true;
    kerf.visible = lim > -R;
    const t = y - 0.76;
    screws.forEach((s) => { const len = t + Y - 0.1; s.scale.y = len; s.position.y = -Y + 0.1 + len / 2; });
  };
  let slid = 0;
  return {
    group: g,
    ext: { x0: -0.5, x1: 3.7, y1: 1.3, z0: -1.1, z1: 1.2 },
    clear: (outR, linear) => (linear ? 1.0 : outR > 0 ? outR + 1.05 : 0),
    update(f) {
      frame.position.x = f.x;
      const p = f.mode === 'ok' ? Math.min(1, Math.max(0, f.t - 0.5) / 6) : f.mode === 'weak' ? Math.min(0.12, f.t * 0.1) : 0;
      setCut(p);
      const done = p >= 1;
      slid = done ? Math.min(1, slid + f.dt * 1.6) : 0;
      const e = slid * slid * (3 - 2 * slid);
      front.position.z = e * 0.5;
      if (f.mode === 'ok' && !done && f.t > 0.5) {
        dust.step(f.dt, 1.5, (u, s, q) => {
          const d = s > 0.5 ? 1 : -1;
          q.set(lx + d * (0.3 + ((s * 7) % 0.2) + u * 0.35), Math.max(-Y + 0.02, -0.1 + u * 0.5 - u * u * 2.6), ((s * 13) % 0.2) - 0.1 + u * (((s * 29) % 1) - 0.3) * 0.5);
          return 0.026;
        });
      } else dust.hide();
    }
  };
}

function latheMachine(Y: number): Load3D {
  const g = new THREE.Group();
  const body = paint(PAINT.green);
  const z0 = 0.5;
  const zA = 1.08; // 나무 시작
  const zB = 2.85; // 나무 끝
  // 받침 + 침대 레일
  const cab = Y - 0.62;
  const iron = castIron({ color: 0x4d6076 });
  for (const z of [0.86, 3.05]) g.add(box(0.8, cab - 0.14, 0.5, body, 0, -Y + cab / 2 - 0.07, z), box(0.94, 0.08, 0.62, iron, 0, -Y + 0.04, z));
  g.add(box(0.8, 0.16, 3.05, body, 0, -0.7, 2.02));
  const railM = steel();
  for (const x of [-0.28, 0.28]) g.add(box(0.12, 0.1, 3.0, railM, x, -0.57, 2.02));
  // 주축대
  const hs = new THREE.Shape();
  hs.moveTo(-0.38, -0.55); hs.lineTo(0.38, -0.55); hs.lineTo(0.38, 0.1); hs.absarc(0, 0.06, 0.38, 0, Math.PI, false); hs.closePath();
  const hm = mesh(extrude(hs, 0.4, 0.02), body);
  hm.position.z = z0 + 0.2;
  g.add(hm);
  const spin = new THREE.Group();
  spin.add(cylZ(0.24, z0 + 0.42, zA - 0.02, darkSteel(), 36));
  for (let i = 0; i < 3; i++) { const j = box(0.14, 0.09, 0.14, chrome(), 0.17, 0, zA - 0.02); const h = new THREE.Group(); h.rotation.z = (i * TAU) / 3; h.add(j); spin.add(h); }
  // 깎이는 나무: 행마다 반지름을 바꾼다
  const rows = 56;
  const segs = 28;
  const wg = new THREE.CylinderGeometry(1, 1, 1, segs, rows, true);
  const pos = wg.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= segs; j++) {
    c.set(j % 7 < 1 ? 0xa8683a : j % 2 ? 0xd7a468 : 0xcf9959);
    const k = (i * (segs + 1) + j) * 3;
    col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
  }
  wg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const wm = wood(0xffffff);
  wm.vertexColors = true;
  wm.side = THREE.DoubleSide;
  const stock = mesh(wg, wm);
  stock.frustumCulled = false;
  spin.add(stock);
  const capM = wood(0xd7a468);
  capM.side = THREE.DoubleSide; // 어느 쪽에서 봐도 막힌 단면으로 보이게
  const cap = mesh(new THREE.CircleGeometry(1, segs), capM); // 끝 단면: 깎인 반지름에 맞춰 크기를 바꾼다
  cap.position.z = zB;
  spin.add(cap);
  const cap0 = mesh(new THREE.CircleGeometry(1, segs), capM); // 척 쪽 단면
  cap0.position.z = zA;
  spin.add(cap0);
  g.add(spin);
  const R0 = 0.3;
  const shape = (u: number): number => { // 완성 모양: 촛대 같은 곡선(u 0 = 척 쪽)
    if (u < 0.08) return 0.28;
    if (u < 0.13) return 0.17;
    if (u < 0.48) return 0.13 + 0.15 * Math.sin(((u - 0.13) / 0.35) * Math.PI) ** 1.2;
    if (u < 0.55) return 0.13;
    if (u < 0.6) return 0.2;
    if (u < 0.9) return 0.115 + 0.06 * ((u - 0.6) / 0.3) ** 2;
    return 0.24;
  };
  let cut = -1;
  const carve = (p: number): void => {
    if (p === cut) return;
    cut = p;
    for (let i = 0; i <= rows; i++) {
      const u = i / rows;
      const k = Math.min(1, Math.max(0, (u - (1 - p * 1.06)) / 0.05)); // 끝(u=1)에서 척 쪽으로 깎아 간다
      const r = R0 + (shape(u) - R0) * k;
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * TAU;
        pos.setXYZ(i * (segs + 1) + j, Math.cos(a) * r, Math.sin(a) * r, zA + (zB - zA) * u);
      }
      if (i === 0) cap0.scale.set(r, r, 1);
      if (i === rows) cap.scale.set(r, r, 1);
    }
    pos.needsUpdate = true;
    wg.computeVertexNormals();
  };
  // 심압대
  const ts = mesh(extrude(shapeFrom([[-0.32, -0.55], [0.32, -0.55], [0.18, 0.16], [-0.18, 0.16]]), 0.34, 0.02), body);
  ts.position.z = zB + 0.42;
  const cone = new THREE.ConeGeometry(0.07, 0.2, 24);
  cone.rotateX(-Math.PI / 2);
  cone.translate(0, 0, zB + 0.1);
  g.add(ts, mesh(cone, chrome()), cylZ(0.07, zB + 0.18, zB + 0.3, steel()), cylZ(0.05, zB + 0.55, zB + 0.72, steel()));
  const wheel = mesh(new THREE.TorusGeometry(0.16, 0.025, 10, 30), chrome());
  wheel.position.z = zB + 0.7;
  const wb = box(0.3, 0.03, 0.03, chrome(), 0, 0, zB + 0.7);
  g.add(wheel, wb);
  // 칼과 이송대(나무가 잘 보이게 뒤쪽인 왼쪽에)
  const tool = new THREE.Group();
  tool.add(box(0.7, 0.1, 0.32, darkSteel(), 0.25, -0.47, 0), box(0.2, 0.36, 0.22, paint(PAINT.yellow), 0.56, -0.24, 0), box(0.34, 0.06, 0.07, steel(), 0.5, -0.03, 0));
  const tip = mesh(new THREE.ConeGeometry(0.045, 0.14, 4).rotateZ(Math.PI / 2), chrome());
  tip.position.set(0.27, -0.03, 0);
  tool.add(tip);
  const carriage = new THREE.Group(); // 좌우를 뒤집어 왼쪽에 둔다
  carriage.scale.x = -1;
  carriage.add(tool);
  g.add(carriage);
  const chips = new Flow(34, 0xeac38a, 1, true);
  const smoke = new Flow(18, 0x4b4b4b, 0.4);
  g.add(chips.mesh, smoke.mesh);
  const burnt = new THREE.Color(0x6b4a35);
  const clean = new THREE.Color(0xffffff);
  return {
    group: g,
    ext: { x0: -0.9, x1: 0.5, y1: 0.55, z0: 0, z1: 3.6 },
    clear: () => 0,
    update(f) {
      spin.rotation.z = f.th;
      const active = f.mode !== 'idle';
      const p = f.mode === 'ok' ? Math.min(1, Math.max(0, f.t - 0.5) / 5) : f.mode === 'slow' ? Math.min(0.1, f.t * 0.02) : 0;
      carve(p);
      const u = p > 0 ? Math.max(0.06, 1 - p) : 0.97;
      const tz = zA + (zB - zA) * u;
      tool.position.z = tz;
      const r = p > 0 ? shape(Math.min(1, u + 0.03)) : R0;
      const target = (p >= 1 ? 0.32 : r - 0.2) + (active ? 0 : 0.14);
      tool.position.x += (target - tool.position.x) * Math.min(1, f.dt * 10 + (f.dt === 0 ? 1 : 0));
      if (f.mode === 'ok' && p > 0 && p < 1) {
        chips.step(f.dt, 1.3, (v, s, q) => {
          q.set(-r - v * (0.4 + s * 0.5), Math.max(-Y + 0.03, 0.05 + v * 1.5 * s - v * v * 2.4), tz + (s - 0.5) * 0.3 * v);
          return 0.035;
        });
      } else chips.hide();
      if (f.mode === 'fast') {
        smoke.step(f.dt, 0.7, (v, s, q) => {
          q.set(0.2 + Math.sin(s * 9 + v * 3) * 0.12 * (1 + v), 0.2 + v * 1.1, tz + (s - 0.5) * 0.3);
          return 0.05 + v * 0.14 * (1 - v * 0.6);
        });
        wm.color.lerpColors(clean, burnt, Math.min(1, f.t / 2.5));
      } else { smoke.hide(); wm.color.copy(clean); }
    }
  };
}

export function buildLoad3D(id: string, Y: number): Load3D {
  if (id === 'fan') return fan(Y);
  if (id === 'saw') return saw(Y);
  if (id === 'lathe') return latheMachine(Y);
  throw new Error(`3D 모형이 없는 부하: ${id}`);
}

/** 나무판 작업대. 윗면 y = 0 */
export function buildBench(x0: number, x1: number, z0: number, z1: number): THREE.Group {
  const g = new THREE.Group();
  const w = x1 - x0;
  const d = z1 - z0;
  const n = Math.round(d / 0.55);
  const tones = [0xb98552, 0xc08d5a, 0xb07c4a, 0xbb8a58];
  for (let i = 0; i < n; i++) {
    const pw = d / n;
    g.add(box(w, 0.16, pw - 0.012, wood(tones[i % 4]!), (x0 + x1) / 2, -0.08, z0 + pw * (i + 0.5)));
  }
  const leg = wood(0x8d6238);
  g.add(box(w - 0.3, 0.16, d - 0.3, leg, (x0 + x1) / 2, -0.24, (z0 + z1) / 2));
  for (const x of [x0 + 0.3, x1 - 0.3]) for (const z of [z0 + 0.3, z1 - 0.3]) g.add(box(0.24, 0.7, 0.24, leg, x, -0.55, z));
  return g;
}

