// ★ 돛 맞추기 따로 장면(주인) — 방에서 멀리 떨어진 ORIGIN 에 둔 위에서 보는 바다(36 × 24 m)와 작은 돛배.
// 체험을 열면 x.isolate 로 방을 숨기고 이 묶음만 보인다. 그리기 호출: 바다·물가·배(합친 한 덩이 + 돛 + 키 손잡이 + 키)·화살표 둘·부채꼴·부표·바람 줄(인스턴스 1)·자취.
// 배 모형(위에서 본 길이 2.4 m)은 실제보다 크게 그렸다(꼬리표 bigger 대신 체험 창에 「단순하게 그린 모형이에요」).

import * as THREE from 'three';
import { type Ctx, rigid, canvasTex, SAILC, WIND, C_COLOR } from '../common';
import { SEA_X, SEA_Z, NO_GO, DEG } from './sim';

export const ORIGIN = new THREE.Vector3(0, 0, 90);
const WATER_Y = 0;
const STREAKS = 48;
const TRAIL = 400;

export interface SailScene {
  group: THREE.Group;
  boat: THREE.Group;
  boom: THREE.Group;
  sail: THREE.Mesh;
  tiller: THREE.Group;
  rudder: THREE.Mesh;
  board: THREE.Mesh;
  fwd: THREE.Group;
  side: THREE.Group;
  fan: THREE.Group;
  buoy: THREE.Group;
  ring: THREE.Mesh;
  next: THREE.Group[];
  /** 배 위 이름표 자리(세계 좌표를 얻을 때 쓰는 빈 물체) */
  spots: Record<'sail' | 'rudder' | 'board' | 'tiller' | 'mast' | 'fwd' | 'side', THREE.Object3D>;
  setTrail(pts: [number, number][]): void;
  update(dt: number, t: number, windFrom: number, strength: number): void;
}

function arrow(color: number, len = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 });
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(len * 0.82, 0.06, 0.12), mat);
  shaft.position.x = len * 0.41;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.22, len * 0.2, 12), mat);
  head.rotation.z = -Math.PI / 2;
  head.position.x = len * 0.9;
  g.add(shaft, head);
  g.renderOrder = 8;
  shaft.renderOrder = head.renderOrder = 8;
  return g;
}

export function buildSailScene(c: Ctx): SailScene {
  const M = c.M;
  const g = new THREE.Group();
  g.name = 'wh:sailScene';
  g.position.copy(ORIGIN);
  g.visible = false;
  // 빛(장면 안에서만)
  g.add(new THREE.HemisphereLight(0xeaf6ff, 0x3a5060, c.bright ? 1.7 : 1.35));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
  sun.position.set(-8, 20, 10);
  g.add(sun, sun.target);

  // 바다(격자 무늬 — 움직임이 보이게) + 물가 모래 띠 + 바깥 어두운 바닥
  const tex = canvasTex(1024, 704, (q) => {
    const grd = q.createLinearGradient(0, 0, 0, 704);
    grd.addColorStop(0, '#2b6f9e');
    grd.addColorStop(1, '#2f80ad');
    q.fillStyle = grd;
    q.fillRect(0, 0, 1024, 704);
    q.strokeStyle = 'rgba(255,255,255,.16)';
    q.lineWidth = 2;
    const step = 1024 / (SEA_X * 2) * 2; // 2 m 칸
    for (let x = 0; x <= 1024; x += step) {
      q.beginPath();
      q.moveTo(x, 0);
      q.lineTo(x, 704);
      q.stroke();
    }
    for (let y = 0; y <= 704; y += step) {
      q.beginPath();
      q.moveTo(0, y);
      q.lineTo(1024, y);
      q.stroke();
    }
    q.strokeStyle = 'rgba(255,255,255,.22)';
    for (let i = 0; i < 160; i++) {
      const x = (i * 337) % 1024;
      const y = (i * 211) % 704;
      q.beginPath();
      q.arc(x, y, 10, Math.PI * 1.15, Math.PI * 1.85);
      q.stroke();
    }
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(SEA_X * 2, SEA_Z * 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.05 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = WATER_Y;
  g.add(sea);
  const shore = new THREE.Group();
  const sand = c.P.get('wh:sand', () => new THREE.MeshStandardMaterial({ color: 0xd9c08a, roughness: 0.95 }));
  for (const [w, d, x, z] of [
    [SEA_X * 2 + 3, 1.5, 0, -SEA_Z - 0.75],
    [SEA_X * 2 + 3, 1.5, 0, SEA_Z + 0.75],
    [1.5, SEA_Z * 2, -SEA_X - 0.75, 0],
    [1.5, SEA_Z * 2, SEA_X + 0.75, 0]
  ] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), sand);
    m.position.set(x, 0.05, z);
    shore.add(m);
  }
  const ground = new THREE.Mesh(new THREE.BoxGeometry(SEA_X * 2 + 30, 0.1, SEA_Z * 2 + 30), c.P.get('wh:land', () => new THREE.MeshStandardMaterial({ color: 0x5f7b4a, roughness: 1 })));
  ground.position.y = -0.1;
  shore.add(ground);
  g.add(shore);
  rigid([shore]);

  // 배: 앞 = 묶음의 +x, 오른쪽 = +z
  const boat = new THREE.Group();
  // 위에서 넓은 바다를 볼 때 배가 잘 보이게 크게 그린다(실제보다 큼)
  boat.scale.setScalar(1.6);
  g.add(boat);
  const hullG = new THREE.Group();
  const hs = new THREE.Shape();
  hs.moveTo(1.2, 0);
  hs.quadraticCurveTo(0.6, 0.55, -0.9, 0.48);
  hs.lineTo(-1.15, 0.42);
  hs.lineTo(-1.15, -0.42);
  hs.lineTo(-0.9, -0.48);
  hs.quadraticCurveTo(0.6, -0.55, 1.2, 0);
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: 0.32, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 14 }), M.wood);
  hull.rotation.x = Math.PI / 2;
  hull.position.y = 0.26;
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(hs, 14), M.woodLight);
  deck.rotation.x = -Math.PI / 2;
  deck.scale.setScalar(0.86);
  deck.position.y = 0.3;
  const thwart = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.8), M.woodDark);
  thwart.position.set(-0.2, 0.34, 0);
  hullG.add(hull, deck, thwart);
  rigid([hullG]);
  boat.add(hullG);
  // 돛대
  const mastX = 0.55;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 8), M.woodDark);
  mast.position.set(mastX, 1.6, 0);
  boat.add(mast);
  // 돛 + 아래 활대(돎)
  const boom = new THREE.Group();
  boom.position.set(mastX, 0, 0);
  boat.add(boom);
  const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), M.woodDark);
  spar.rotation.z = Math.PI / 2;
  spar.position.set(-0.75, 0.55, 0);
  boom.add(spar);
  const sg = new THREE.BufferGeometry();
  // 삼각 돛: 돛대 아래(0,0.55) · 돛대 위(0,2.8) · 활대 끝(−1.5,0.55), 가운데를 조금 부풀릴 칸
  const sp = new Float32Array([0, 0.58, 0, 0, 2.8, 0, -1.5, 0.58, 0, -0.5, 1.3, 0]);
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setIndex([0, 3, 1, 1, 3, 2, 0, 2, 3]);
  sg.computeVertexNormals();
  const sail = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: SAILC, roughness: 0.8, side: THREE.DoubleSide }));
  boom.add(sail);
  // 키(뒤쪽 물속 판)와 키 손잡이(배 위 막대) — 같은 축에 붙어 함께 돈다
  const tiller = new THREE.Group();
  tiller.position.set(-1.17, 0, 0);
  boat.add(tiller);
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.04), c.P.get('wh:rudder', () => new THREE.MeshStandardMaterial({ color: 0xb8442e, roughness: 0.6 })));
  rudder.position.set(-0.22, -0.05, 0);
  tiller.add(rudder);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.05), M.brass);
  bar.position.set(0.37, 0.42, 0);
  tiller.add(bar);
  // 센터보드(물속 넓은 판, 배 가운데)
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.8, 0.04), c.P.get('wh:board', () => new THREE.MeshStandardMaterial({ color: 0x2c3d55, roughness: 0.5 })));
  board.position.set(0.05, -0.25, 0);
  boat.add(board);
  // 힘 화살표 둘(돛대 밑동에서)
  const fwd = arrow(0x7be38a);
  fwd.position.set(mastX, 0.75, 0);
  boat.add(fwd);
  const side = arrow(0xffa64a);
  side.position.set(mastX, 0.75, 0);
  boat.add(side);
  // 이름표 자리
  const spot = (x: number, y: number, z: number, parent: THREE.Object3D = boat): THREE.Object3D => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const spots = {
    sail: spot(-0.5, 1.6, 0, boom),
    rudder: spot(-0.4, 0.05, 0, tiller),
    board: spot(0.05, 0.1, 0.55),
    tiller: spot(0.6, 0.45, 0, tiller),
    mast: spot(mastX, 2.9, 0),
    fwd: spot(0, 0, 0, fwd),
    side: spot(0, 0, 0, side)
  };

  // 가기 어려운 쪽 부채꼴(바람 쪽 ±45°, 배를 따라다님)
  const fanMat = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const fanM = new THREE.Mesh(new THREE.CircleGeometry(6, 24, -NO_GO * DEG, NO_GO * 2 * DEG), fanMat);
  fanM.rotation.x = -Math.PI / 2;
  fanM.position.y = 0.04;
  fanM.renderOrder = 2;
  // 묶음의 +x 가 부채꼴 가운데 — 묶음을 rotation.y = −(바람이 불어오는 쪽 각)으로 돌린다
  const fan = new THREE.Group();
  fan.add(fanM);
  g.add(fan);

  // 목적지 부표 + 물결 고리
  const buoy = new THREE.Group();
  const bb = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.5, 14), M.red);
  b1.position.y = 0.25;
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, 0.35, 14), M.white);
  b2.position.y = 0.67;
  const b3 = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 14), M.red);
  b3.position.y = 1.04;
  bb.add(b1, b2, b3);
  rigid([bb]);
  buoy.add(bb);
  g.add(buoy);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.62, 40), new THREE.MeshBasicMaterial({ color: 0xffe07a, transparent: true, opacity: 0.8, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  buoy.add(ring);
  // 다음 목적지(보통: 흐린 부표 둘)
  const next: THREE.Group[] = [];
  const dim = c.P.get('wh:buoyDim', () => new THREE.MeshStandardMaterial({ color: 0xd8a090, roughness: 0.7, transparent: true, opacity: 0.6 }));
  for (let i = 0; i < 2; i++) {
    const n = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 0.6, 12), dim);
    m.position.y = 0.3;
    n.add(m);
    n.visible = false;
    g.add(n);
    next.push(n);
  }

  // 바람 줄(바람이 불어 가는 쪽으로 흐르는 흰 줄, 인스턴스 하나)
  const streakMat = new THREE.MeshBasicMaterial({ color: WIND, transparent: true, opacity: 0.4, depthWrite: false });
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.02, 0.08), streakMat, STREAKS);
  streaks.frustumCulled = false;
  g.add(streaks);
  const seeds = Array.from({ length: STREAKS }, (_, i) => [((i * 0.6180339) % 1) * 2 - 1, ((i * 0.41421) % 1) * 2 - 1, (i * 0.7548) % 1] as [number, number, number]);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  let flow = 0;

  // 자취
  const trailGeo = new THREE.BufferGeometry();
  const tp = new Float32Array(TRAIL * 3);
  trailGeo.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  trailGeo.setDrawRange(0, 0);
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0.8 }));
  trail.frustumCulled = false;
  g.add(trail);

  void C_COLOR;
  return {
    group: g,
    boat,
    boom,
    sail,
    tiller,
    rudder,
    board,
    fwd,
    side,
    fan,
    buoy,
    ring,
    next,
    spots,
    setTrail(pts) {
      const n = Math.min(TRAIL, pts.length);
      for (let i = 0; i < n; i++) {
        const p = pts[pts.length - n + i]!;
        tp[i * 3] = p[0];
        tp[i * 3 + 1] = 0.05;
        tp[i * 3 + 2] = p[1];
      }
      (trailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      trailGeo.setDrawRange(0, n);
    },
    update(dt, t, windFrom, strength) {
      // 바람 줄: 불어 가는 쪽(windFrom + π)으로 흐른다
      flow += dt * 3.2 * strength;
      const dx = -Math.cos(windFrom);
      const dz = -Math.sin(windFrom);
      const px = -dz;
      const pz = dx;
      q.setFromAxisAngle(up, -Math.atan2(dz, dx));
      const span = 44;
      seeds.forEach(([a, b, k], i) => {
        const along = ((((k * span + flow) % span) + span) % span) - span / 2;
        pos.set(dx * along + px * a * 22, 0.12, dz * along + pz * a * 22);
        if (Math.abs(pos.x) > SEA_X || Math.abs(pos.z) > SEA_Z) pos.y = -5;
        void b;
        mtx.compose(pos, q, one);
        streaks.setMatrixAt(i, mtx);
      });
      streaks.instanceMatrix.needsUpdate = true;
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(t * 4));
      ring.scale.setScalar(1 + 0.06 * Math.sin(t * 4));
    }
  };
}
