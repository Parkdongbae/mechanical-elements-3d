// 체험 장면: 1970년대 자동차 공장 안(톱날 지붕의 천창, 철 기둥, 콘크리트 바닥, 바닥 컨베이어 한 줄과 공정 아홉 칸).
// 자기 조명(천창 햇빛 + 반구광 + 매단 등). 공정 칸마다 작업자·도구가 있고, 일할 때 움직인다.

import * as THREE from 'three';
import { mergeStatic } from '../../../../musk/kit/merge';
import { Particles } from '../../../../musk/kit/fx';
import { STEPS } from './data';
import {
  LineMats, worker, poseWorker, conveyorFrame, conveyorSlats, overheadBeam, weldGun, weldJig, paintBooth, liftTable,
  workbench, rack, tireGeo, inspectArch, stepSignTex, canvasTex, chainHoist, SLAT_Y, CONV_W, type Worker
} from './props';

/** 공정 칸 사이 거리·칸 반길이(m) */
export const PITCH = 6.5;
export const ZONE_HALF = 2.6;
/** 칸 i 의 가운데 x */
export const stX = (i: number): number => i * PITCH;
export const LINE_START = -11;
export const LINE_END = 8 * PITCH + 11;

export interface StationRig {
  workers: { w: Worker; ph: number }[];
  /** 0~1: 지금 일하는 정도(사람 동작) */
  busy: number;
}

export interface Factory {
  group: THREE.Group;
  mats: LineMats;
  slatTex: THREE.CanvasTexture;
  slatPitch: number;
  st: StationRig[];
  /** 칸 바닥 빛(칸마다 색) */
  setZone(i: number, color: number, k: number): void;
  gun: THREE.Group;
  gunHome: THREE.Vector3;
  sparks: Particles;
  mist: Particles;
  lift: { group: THREE.Group; table: THREE.Group; arms: THREE.Group };
  sun: THREE.DirectionalLight;
  bg: number;
  update(dt: number, t: number): void;
  dispose(): void;
}

const HALL = { x0: -18, x1: 8 * PITCH + 18, z0: -13, z1: 19, h: 7.2 };

function concreteTex(): THREE.CanvasTexture {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = '#8f8b84';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const v = 120 + Math.random() * 40;
      g.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.05 + Math.random() * 0.08})`;
      const r = 2 + Math.random() * 10;
      g.fillRect(Math.random() * 512, Math.random() * 512, r, r);
    }
    // 기름 얼룩
    for (let i = 0; i < 8; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const gr = g.createRadialGradient(x, y, 2, x, y, 30 + Math.random() * 40);
      gr.addColorStop(0, 'rgba(50,45,40,0.22)');
      gr.addColorStop(1, 'rgba(50,45,40,0)');
      g.fillStyle = gr;
      g.fillRect(x - 80, y - 80, 160, 160);
    }
    // 이음매
    g.strokeStyle = 'rgba(60,58,54,0.55)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, 510, 510);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** 벽(아래 칠한 벽 + 위 창 띠) 텍스처 */
function wallTex(): THREE.CanvasTexture {
  const t = canvasTex(512, 256, (g) => {
    g.fillStyle = '#5f6e62';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#4d5a50';
    g.fillRect(0, 150, 512, 106);
    g.fillStyle = '#3a4239';
    g.fillRect(0, 146, 512, 6);
    // 창 띠(격자 창)
    g.fillStyle = '#2b302c';
    g.fillRect(0, 20, 512, 100);
    for (let i = 0; i < 4; i++) {
      const x = 8 + i * 128;
      const gr = g.createLinearGradient(0, 26, 0, 114);
      gr.addColorStop(0, '#f6f1dc');
      gr.addColorStop(1, '#cfd8cf');
      g.fillStyle = gr;
      g.fillRect(x, 26, 112, 88);
      g.strokeStyle = '#2b302c';
      g.lineWidth = 4;
      for (let c = 1; c < 4; c++) {
        g.beginPath();
        g.moveTo(x + c * 28, 26);
        g.lineTo(x + c * 28, 114);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(x, 70);
      g.lineTo(x + 112, 70);
      g.stroke();
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function buildFactory(opts: { lite: boolean; color: number }): Factory {
  const m = new LineMats();
  const g = new THREE.Group();
  g.name = 'line-factory';
  const stat = new THREE.Group();
  g.add(stat);
  const own: { dispose(): void }[] = [];
  const W = HALL.x1 - HALL.x0;
  const D = HALL.z1 - HALL.z0;
  const cx = (HALL.x0 + HALL.x1) / 2;
  const cz = (HALL.z0 + HALL.z1) / 2;

  // ── 바닥 ──
  const ct = concreteTex();
  ct.repeat.set(W / 6, D / 6);
  const floorMat = new THREE.MeshStandardMaterial({ map: ct, roughness: 0.88, metalness: 0.02 });
  own.push(floorMat, ct);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz);
  floor.receiveShadow = true;
  g.add(floor);
  // 통로 노란 선(바닥에서 띄움)
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xd9a51e, roughness: 0.7 });
  own.push(lineMat);
  for (const z of [3.4, -3.6]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(LINE_END - LINE_START + 4, 0.12), lineMat);
    l.rotation.x = -Math.PI / 2;
    l.position.set((LINE_START + LINE_END) / 2, 0.006, z);
    stat.add(l);
  }

  // ── 벽 ──
  const wt = wallTex();
  const wallMat = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.85, emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: 0.08 });
  own.push(wallMat, wt);
  const wallH = HALL.h;
  const addWall = (len: number, x: number, z: number, ry: number): void => {
    const tex = wt.clone();
    tex.repeat.set(len / 12, 1);
    tex.needsUpdate = true;
    const mm = wallMat.clone();
    mm.map = tex;
    mm.emissiveMap = tex;
    own.push(mm, tex);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(len, wallH), mm);
    w.position.set(x, wallH / 2, z);
    w.rotation.y = ry;
    g.add(w);
  };
  addWall(W, cx, HALL.z0, 0);
  addWall(W, cx, HALL.z1, Math.PI);
  addWall(D, HALL.x0, cz, Math.PI / 2);
  addWall(D, HALL.x1, cz, -Math.PI / 2);

  // ── 톱날 지붕(경사 지붕 + 북쪽을 보는 천창) ──
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x4a4740, roughness: 0.9, side: THREE.DoubleSide });
  const skyMat = new THREE.MeshStandardMaterial({ color: 0xdfe8ea, emissive: 0xf4f0e0, emissiveIntensity: 1.25, roughness: 0.4, side: THREE.DoubleSide });
  own.push(roofMat, skyMat);
  const tooth = 6.5;
  const rise = 1.6;
  for (let z = HALL.z0; z < HALL.z1 - 0.01; z += tooth) {
    const len = Math.min(tooth, HALL.z1 - z);
    const slope = new THREE.Mesh(new THREE.PlaneGeometry(W, Math.hypot(len, rise)), roofMat);
    slope.position.set(cx, wallH + rise / 2, z + len / 2);
    slope.rotation.x = -Math.PI / 2 + Math.atan2(rise, len);
    stat.add(slope);
    const glassP = new THREE.Mesh(new THREE.PlaneGeometry(W, rise), skyMat);
    glassP.position.set(cx, wallH + rise / 2, z + 0.001);
    stat.add(glassP);
  }
  // 천장 트러스(가로 들보) — 같은 상자 여럿
  const trussGeo = new THREE.BoxGeometry(0.16, 0.36, D);
  const nT = Math.floor(W / PITCH) + 1;
  const truss = new THREE.InstancedMesh(trussGeo, m.frame, nT * 2);
  const colGeo = new THREE.BoxGeometry(0.3, wallH, 0.3);
  const cols = new THREE.InstancedMesh(colGeo, m.frame, nT * 2);
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < nT; i++) {
    const x = HALL.x0 + 2 + i * PITCH;
    mtx.makeTranslation(x, wallH - 0.2, cz);
    truss.setMatrixAt(i * 2, mtx);
    mtx.makeTranslation(x, wallH + 0.6, cz);
    truss.setMatrixAt(i * 2 + 1, mtx);
    mtx.makeTranslation(x, wallH / 2, -8.5);
    cols.setMatrixAt(i * 2, mtx);
    mtx.makeTranslation(x, wallH / 2, 17.5);
    cols.setMatrixAt(i * 2 + 1, mtx);
  }
  cols.castShadow = true;
  g.add(truss, cols);
  // 매단 등(갓 + 전구)
  const nL = Math.floor((LINE_END - LINE_START) / 4.5);
  const shadeGeo = new THREE.ConeGeometry(0.42, 0.3, 18, 1, true);
  const bulbGeo = new THREE.SphereGeometry(0.12, 10, 8);
  const cordGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 4);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0x2f4a3a, roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffe7b8, emissiveIntensity: 3.2 });
  own.push(shadeMat, bulbMat);
  const shades = new THREE.InstancedMesh(shadeGeo, shadeMat, nL * 2);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, nL * 2);
  const cords = new THREE.InstancedMesh(cordGeo, m.cable, nL * 2);
  for (let i = 0; i < nL; i++)
    for (const [k, z] of [
      [0, -2.6],
      [1, 4.6]
    ] as const) {
      const x = LINE_START + 2 + i * 4.5;
      const y = 5.4;
      mtx.makeTranslation(x, y, z);
      shades.setMatrixAt(i * 2 + k, mtx);
      mtx.makeTranslation(x, y - 0.12, z);
      bulbs.setMatrixAt(i * 2 + k, mtx);
      mtx.compose(new THREE.Vector3(x, (y + wallH - 0.2) / 2 + 0.1, z), new THREE.Quaternion(), new THREE.Vector3(1, wallH - 0.2 - y, 1));
      cords.setMatrixAt(i * 2 + k, mtx);
    }
  g.add(shades, bulbs, cords);

  // ── 컨베이어 ──
  const len = LINE_END - LINE_START;
  const lcx = (LINE_START + LINE_END) / 2;
  const fr = conveyorFrame(m, len);
  fr.position.x = lcx;
  stat.add(fr);
  const slats = conveyorSlats(len);
  slats.mesh.position.x = lcx;
  slats.mesh.receiveShadow = true;
  g.add(slats.mesh);
  own.push(slats.mesh.material as THREE.Material, slats.tex);
  // 머리 위 들보 + 매단 기둥
  stat.add(overheadBeam(m, len, 4.6, 0));
  for (let x = LINE_START + 1; x <= LINE_END; x += PITCH * 1.5) {
    const hang = new THREE.Mesh(new THREE.BoxGeometry(0.08, wallH - 4.75, 0.08), m.frame);
    hang.position.set(x, (wallH + 4.75) / 2, 0);
    stat.add(hang);
  }

  // ── 칸 바닥 빛(9칸, 꼭짓점 색으로 칸마다 켬) ──
  const zoneGeo = new THREE.PlaneGeometry(ZONE_HALF * 2, CONV_W + 0.9);
  zoneGeo.rotateX(-Math.PI / 2);
  const zoneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  own.push(zoneMat);
  const zones = new THREE.InstancedMesh(zoneGeo, zoneMat, 9);
  const zc = new THREE.Color();
  for (let i = 0; i < 9; i++) {
    mtx.makeTranslation(stX(i), SLAT_Y + 0.012, 0);
    zones.setMatrixAt(i, mtx);
    zones.setColorAt(i, zc.setRGB(0, 0, 0));
  }
  zones.renderOrder = 2;
  g.add(zones);
  // 칸 경계 노란 줄(통로 쪽 바닥)
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe0a91c, roughness: 0.6 });
  own.push(edgeMat);
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 1.4), edgeMat);
      e.rotation.x = -Math.PI / 2;
      e.position.set(stX(i) + s * ZONE_HALF, 0.007, 2.4);
      stat.add(e);
    }

  // ── 공정 간판(매단 판) ──
  const col = '#' + opts.color.toString(16).padStart(6, '0');
  STEPS.forEach((s, i) => {
    const tex = stepSignTex(String(i + 1), s.name, '', col);
    const sm = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45, roughness: 0.6, side: THREE.DoubleSide });
    own.push(sm, tex);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.86), sm);
    sign.position.set(stX(i), 3.85, 0.1);
    g.add(sign);
    for (const dx of [-0.85, 0.85]) {
      const wv = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.45, 4), m.cable);
      wv.position.set(stX(i) + dx, 4.45 - 0.2, 0);
      stat.add(wv);
    }
  });

  // ── 칸마다 도구·작업자 ──
  const st: StationRig[] = [];
  const addW = (i: number, dx: number, back: boolean, alt = false): Worker => {
    const w = worker(m, alt);
    w.group.position.set(stX(i) + dx, 0, back ? -1.75 : 1.75);
    w.group.rotation.y = back ? 0 : Math.PI;
    g.add(w.group);
    st[i]!.workers.push({ w, ph: i * 1.3 + dx });
    return w;
  };
  for (let i = 0; i < 9; i++) st.push({ workers: [], busy: 0 });
  // 1 용접
  const jig = weldJig(m);
  jig.position.set(stX(0), SLAT_Y, 0);
  stat.add(jig);
  const gun = weldGun(m, 2.2);
  const gunHome = new THREE.Vector3(stX(0) - 0.4, 4.45, 0.95);
  gun.position.copy(gunHome);
  g.add(gun);
  const gun2 = weldGun(m, 2.4);
  gun2.position.set(stX(0) + 0.9, 4.45, -1.0);
  stat.add(gun2);
  addW(0, -0.5, false);
  addW(0, 0.9, true, true);
  const sparks = new Particles({ kind: 'glow', count: 220, rate: 150, life: [0.15, 0.55], size: [0.1, 0.02], velocity: [0, 1.6, 0], spread: 3, gravity: -9.8, drag: 0.3, radius: 0.05, opacity: 1, color: 0xffb347 });
  sparks.emitting = false;
  g.add(sparks);
  // 2 도장 부스
  const booth = paintBooth(m, 5.4, 4.2, 3.3);
  booth.position.set(stX(1), 0, 0);
  stat.add(booth);
  addW(1, 0.3, true, true);
  const mist = new Particles({ kind: 'smoke', count: 160, rate: 60, life: [0.6, 1.5], size: [0.2, 0.9], velocity: [0, 0.15, 1.0], spread: 0.4, gravity: 0.05, drag: 1.2, radius: 0.08, opacity: 0.4, color: 0xe8742c });
  mist.emitting = false;
  mist.position.set(stX(1) + 0.35, 1.15, -1.0);
  g.add(mist);
  // 3·4 승강대(차 밑에서 올림) — 하나를 칸마다 옮겨 쓴다
  const lift = liftTable(m);
  lift.group.visible = false;
  g.add(lift.group);
  // 엔진 준비 자리: 호이스트에 매단 엔진(통로 반대쪽)
  const hb = overheadBeam(m, 3.4, 3.5, -3.0);
  hb.position.x = stX(2);
  stat.add(hb);
  for (const dx of [-1.6, 1.6]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.35, 0.12), m.yellow);
    leg.position.set(stX(2) + dx, 1.675, -3.0);
    stat.add(leg);
  }
  const hoist = chainHoist(m, 1.1);
  hoist.group.position.set(stX(2) + 0.4, 3.35, -3.0);
  stat.add(hoist.group);
  const eb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.42), m.engine);
  eb.position.set(stX(2) + 0.4, 3.35 - 0.45 - 1.1 - 0.4, -3.0);
  stat.add(eb);
  addW(2, -0.6, false);
  addW(2, 0.8, true, true);
  addW(3, 0.2, false, true);
  const bench3 = workbench(m, 1.8);
  bench3.position.set(stX(3), 0, -3.0);
  stat.add(bench3);
  // 5 좌석: 좌석 선반
  const sr = rack(m, 2.0, 1.3, 0.7);
  sr.position.set(stX(4), 0, -3.0);
  stat.add(sr);
  for (let k = 0; k < 3; k++) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), m.seat);
    seat.position.set(stX(4) - 0.6 + k * 0.6, 0.15 + 0.27 + (k === 1 ? 0.5 : 0), -3.0);
    stat.add(seat);
  }
  addW(4, 0.4, true);
  // 6 유리: A형 유리 선반
  const gr = new THREE.Group();
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 0.06), m.frame);
    leg.position.set(s * 0.9, 0.8, 0);
    leg.rotation.x = 0;
    gr.add(leg);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.06), m.frame);
  ridge.position.y = 1.6;
  gr.add(ridge);
  for (let k = 0; k < 4; k++) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.62, 0.012), m.glassM);
    pane.position.set(0, 0.95, (k < 2 ? -1 : 1) * (0.12 + (k % 2) * 0.05));
    pane.rotation.x = (k < 2 ? 1 : -1) * 0.18;
    gr.add(pane);
  }
  gr.position.set(stX(5), 0, -3.0);
  stat.add(gr);
  addW(5, -0.4, true, true);
  // 7 문 선반
  const dr = rack(m, 2.2, 1.4, 0.5);
  dr.position.set(stX(6), 0, -3.0);
  stat.add(dr);
  addW(6, 0.5, true);
  addW(6, -0.4, false, true);
  // 8 바퀴: 타이어 더미
  const tg = tireGeo();
  own.push(tg);
  for (let k = 0; k < 2; k++)
    for (let j = 0; j < 4; j++) {
      const t = new THREE.Mesh(tg, m.rubber);
      t.rotation.z = Math.PI / 2;
      t.position.set(stX(7) - 0.4 + k * 0.7, 0.09 + j * 0.18, -3.0);
      stat.add(t);
    }
  addW(7, 0.5, true);
  addW(7, -0.5, false, true);
  // 9 검사: 조명 틀 + 전조등 맞추는 판
  const arch = inspectArch(m, 3.4, 2.6);
  arch.position.set(stX(8), SLAT_Y, 0);
  stat.add(arch);
  const aim = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.2, 2.2), m.booth);
  board.position.y = 1.0;
  aim.add(board);
  for (const z of [-0.5, 0.5]) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.4), m.dark);
    cr.position.set(0, 0.9, z);
    aim.add(cr);
    const cv = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.02), m.dark);
    cv.position.set(0, 0.9, z);
    aim.add(cv);
  }
  for (const z of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), m.frame);
    leg.position.set(0, 0.22, z);
    aim.add(leg);
  }
  aim.position.set(stX(8) + ZONE_HALF + 3.2, 0, 0);
  stat.add(aim);
  const chk = addW(8, -1.0, false);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.02), m.wood);
  clip.position.set(0, -0.5, 0.1);
  chk.armR.add(clip);
  addW(8, 0.6, true, true);

  // 뒤쪽 부품 상자·작업대 몇(장면 채우기)
  for (const x of [stX(0) - 6, stX(3) + 3, stX(6) + 3, stX(8) + 7]) {
    const b = workbench(m, 1.6);
    b.position.set(x, 0, -6.5);
    stat.add(b);
  }
  for (let k = 0; k < 10; k++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.8), k % 3 ? m.wood : m.frame);
    box.position.set(LINE_START + 4 + k * 7.1, 0.3, -10.6 + (k % 2) * 0.4);
    stat.add(box);
    if (k % 2 === 0) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.7), m.wood);
      top.position.set(LINE_START + 4 + k * 7.1, 0.85, -10.6);
      stat.add(top);
    }
  }

  stat.traverse((o) => {
    const mm = o as THREE.Mesh;
    if (mm.isMesh) {
      mm.castShadow = true;
      mm.receiveShadow = true;
    }
  });
  mergeStatic(stat);

  // ── 조명(자기 조명) ──
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0x5b5346, 1.25);
  g.add(hemi);
  const amb = new THREE.AmbientLight(0xfff0dc, 0.25);
  g.add(amb);
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.4);
  sun.position.set(cx - 12, 26, 18);
  sun.target.position.set(cx, 0, 0);
  sun.castShadow = !opts.lite;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -46;
  sun.shadow.camera.right = 46;
  sun.shadow.camera.top = 16;
  sun.shadow.camera.bottom = -16;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 80;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  g.add(sun, sun.target);
  // 라인 위 따뜻한 채움 빛 둘
  for (const x of [stX(2), stX(6)]) {
    const p = new THREE.PointLight(0xffdcae, 40, 26, 1.6);
    p.position.set(x, 4.8, 3);
    g.add(p);
  }

  const bg = 0x2a2824;
  return {
    group: g,
    mats: m,
    slatTex: slats.tex,
    slatPitch: slats.pitch,
    st,
    setZone(i: number, color: number, k: number) {
      zc.setHex(color).multiplyScalar(Math.max(0, Math.min(1, k)));
      zones.setColorAt(i, zc);
      zones.instanceColor!.needsUpdate = true;
    },
    gun,
    gunHome,
    sparks,
    mist,
    lift,
    sun,
    bg,
    update(dt: number, t: number) {
      for (const s of st) for (const { w, ph } of s.workers) poseWorker(w, s.busy, t, ph);
      sparks.update(dt);
      mist.update(dt);
    },
    dispose() {
      m.dispose();
      for (const o of own) o.dispose();
      trussGeo.dispose();
      colGeo.dispose();
      shadeGeo.dispose();
      bulbGeo.dispose();
      cordGeo.dispose();
      zoneGeo.dispose();
    }
  };
}
