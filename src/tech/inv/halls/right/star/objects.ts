// ★ 돌림판에 올리는 물건 넷 — 교과서의 보기 의자, 지어낸 보기 휴대 전화·운동화·음료수 병(이름 없는 보통 물건, 글자·로고 없음).
// 물건마다 부분(part) 묶음을 만들고 묶음 하나를 한 메시로 합친다(그리기 호출). 묶음 userData.part = 부분 id, userData.anchor = 깃발 꽂을 자리(물건 좌표).
// 물건 좌표: 돌림판 윗면 가운데가 원점, 위 +y. 크기는 실제와 다르다(휴대 전화는 크게, 의자는 작게).

import * as THREE from 'three';
import { type Ctx, box, cyl, rigid, canvasTex, colorMat } from '../common';

export interface StarObject {
  root: THREE.Group;
  parts: Map<string, THREE.Group>;
}

function partGroup(root: THREE.Group, parts: Map<string, THREE.Group>, id: string, anchor: [number, number, number]): THREE.Group {
  const g = new THREE.Group();
  g.userData.part = id;
  g.userData.anchor = new THREE.Vector3(...anchor);
  root.add(g);
  parts.set(id, g);
  return g;
}

function finish(o: StarObject, keepTex: THREE.Object3D[] = []): StarObject {
  // 무늬(텍스처) 없는 부분만 한 메시로 합친다. 텍스처 판은 그대로 둔다
  for (const g of o.parts.values()) rigid([g], keepTex);
  return o;
}

/** 의자(교과서의 보기) — 다섯 발 받침·가스 기둥(회전·고정 장치), 앉는 판 아래 짜임, 등받이 각도 경첩, 팔걸이(높낮이 단추), 쿠션(모양), 이름표 자리, 포장 상자, 만드는 법 카드 */
export function chair(c: Ctx): StarObject {
  const M = c.M;
  const root = new THREE.Group();
  const parts = new Map<string, THREE.Group>();
  const fabric = colorMat(c, 0x4a5aa8, 0.85, 0.0);
  const black = M.rubber;
  // 회전·고정 장치: 다섯 발 + 바퀴 + 가스 기둥
  const sw = partGroup(root, parts, 'swivel', [0.12, 0.22, 0.12]);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const leg = box(M.steel, [0.3, 0.03, 0.04], [Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15]);
    leg.rotation.y = -a;
    sw.add(leg);
    sw.add(new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), black).translateX(Math.cos(a) * 0.29).translateY(0.028).translateZ(Math.sin(a) * 0.29));
  }
  sw.add(cyl(M.steel, 0.03, 0.32, [0, 0.22, 0], 'y', 12), cyl(black, 0.045, 0.1, [0, 0.12, 0], 'y', 12));
  // 의자 전체의 짜임: 앉는 판 아래 틀 + 가운데 장치 상자
  const fr = partGroup(root, parts, 'frame', [0.24, 0.42, 0.05]);
  fr.add(box(M.ink, [0.42, 0.025, 0.4], [0, 0.41, 0]), box(M.gray, [0.15, 0.06, 0.15], [0, 0.37, 0]));
  // 등받이 각도 조절: 경첩 + 등받이 받침 막대
  const tl = partGroup(root, parts, 'tilt', [0, 0.47, -0.27]);
  tl.add(cyl(M.brass, 0.022, 0.16, [0, 0.43, -0.2], 'x', 12), box(M.ink, [0.06, 0.34, 0.03], [0, 0.6, -0.23]));
  // 모양·부품 디자인: 앉는 쿠션 + 등받이 쿠션
  const sh = partGroup(root, parts, 'shape', [0, 0.55, 0.22]);
  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.38, 4, 10), fabric);
  seat.rotation.z = Math.PI / 2;
  seat.scale.set(1, 1, 6);
  seat.position.set(0, 0.47, 0);
  const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.36, 4, 10), fabric);
  back.scale.set(6, 1.15, 1);
  back.position.set(0, 0.86, -0.25);
  sh.add(seat, back);
  // 팔걸이 높낮이 조절 장치: 기둥 + 받침 + 붉은 단추
  const ar = partGroup(root, parts, 'arm', [0.27, 0.62, 0.05]);
  for (const sx of [-1, 1]) {
    ar.add(box(M.ink, [0.03, 0.2, 0.05], [sx * 0.24, 0.53, 0]), box(black, [0.05, 0.025, 0.22], [sx * 0.24, 0.64, 0.02]), box(M.red, [0.012, 0.035, 0.03], [sx * 0.257, 0.52, 0.03]));
  }
  // 이름표와 마크 자리(등받이 뒤, 비어 있음)
  const pl = partGroup(root, parts, 'plate', [0, 0.98, -0.3]);
  pl.add(box(M.white, [0.14, 0.05, 0.008], [0, 0.98, -0.288]));
  // 포장 디자인: 돌림판 위 상자
  const bx = partGroup(root, parts, 'box', [0.55, 0.26, 0.28]);
  bx.add(box(colorMat(c, 0xc49a64, 0.8, 0), [0.24, 0.2, 0.24], [0.55, 0.1, 0.28]), box(colorMat(c, 0x5b6fd6, 0.6, 0), [0.245, 0.04, 0.245], [0.55, 0.12, 0.28]));
  // 만드는 기술과 방법: 세운 카드(도면 줄 + 톱니)
  const md = partGroup(root, parts, 'method', [-0.52, 0.24, 0.3]);
  const card = box(M.paper, [0.2, 0.15, 0.01], [-0.52, 0.12, 0.3]);
  card.rotation.x = -0.2;
  const gear = cyl(M.brass, 0.035, 0.012, [-0.55, 0.13, 0.31], 'z', 8);
  gear.rotation.x = -0.2;
  md.add(card, gear, box(M.ink, [0.1, 0.006, 0.012], [-0.48, 0.09, 0.305]), box(M.ink, [0.016, 0.1, 0.02], [-0.52, 0.04, 0.32]));
  return finish({ root, parts });
}

/** 휴대 전화(지어낸 보기예요) — 반쯤 펼친 접는 전화: 껍데기(겉모양), 가운데 경첩(화면을 접는 짜임), 첫 화면 그림, 뒤 이름표 자리, 옆에 뜬 벨소리 음표 */
export function phone(c: Ctx): StarObject {
  const M = c.M;
  const root = new THREE.Group();
  const parts = new Map<string, THREE.Group>();
  const shell = colorMat(c, 0x2b3142, 0.35, 0.5);
  const A = 0.2; // 펼친 각(반쪽마다)
  const half = (sx: number): [number, number, number] => [sx * 0.165 * Math.cos(A), 0.42, sx * 0.165 * Math.sin(A) * -1 + 0.0];
  // 받침(꾸밈)
  const st = partGroup(root, parts, 'stand', [0, 0.05, 0]);
  st.userData.part = '';
  st.add(box(M.woodDark, [0.5, 0.04, 0.18], [0, 0.02, 0.02]), box(M.woodDark, [0.04, 0.12, 0.04], [0, 0.08, -0.05]));
  // 겉모양: 두 반쪽 껍데기
  const bd = partGroup(root, parts, 'body', [-0.3, 0.62, 0.02]);
  for (const sx of [-1, 1]) {
    const p = box(shell, [0.32, 0.6, 0.024], half(sx));
    p.rotation.y = sx * A;
    bd.add(p);
  }
  // 화면을 접는 새로운 짜임: 가운데 경첩
  const fd = partGroup(root, parts, 'fold', [0, 0.75, 0.04]);
  fd.add(cyl(M.steel, 0.018, 0.6, [0, 0.42, 0.005], 'y', 14), cyl(M.brass, 0.022, 0.05, [0, 0.16, 0.005], 'y', 12), cyl(M.brass, 0.022, 0.05, [0, 0.68, 0.005], 'y', 12));
  // 첫 화면 그림(텍스처 판 — 하늘·해·언덕, 글자 없음)
  const tex = canvasTex(512, 256, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, '#5c8fe0');
    sky.addColorStop(1, '#bfe1ff');
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#ffd25a';
    g.beginPath();
    g.arc(390, 70, 34, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4fae6a';
    g.beginPath();
    g.moveTo(0, 256);
    g.quadraticCurveTo(140, 120, 300, 210);
    g.quadraticCurveTo(420, 150, 512, 200);
    g.lineTo(512, 256);
    g.closePath();
    g.fill();
  });
  const scMat = c.P.get('ir:star:screen', () => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  const sc = partGroup(root, parts, 'screen', [0.22, 0.58, 0.08]);
  const geos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(0.29, 0.54);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + (sx < 0 ? 0 : 1)) / 2);
    geo.rotateY(sx * A);
    const [x, y, z] = half(sx);
    geo.translate(x, y, z + 0.0135 / Math.cos(A));
    geos.push(geo);
  }
  const scMesh = new THREE.Mesh(mergeTwo(geos), scMat);
  sc.add(scMesh);
  // 이름과 마크 자리(뒤쪽, 비어 있음)
  const pl = partGroup(root, parts, 'plate', [0.16, 0.5, -0.07]);
  const badge = box(M.white, [0.1, 0.05, 0.006], [half(1)[0], 0.5, half(1)[2] - 0.016]);
  badge.rotation.y = A;
  pl.add(badge);
  // 벨소리 음악: 옆에 뜬 음표(점 + 기둥 + 꼬리) — 소리를 그림으로
  const rg = partGroup(root, parts, 'ring', [0.46, 0.86, 0.06]);
  const note = colorMat(c, 0xb04fae, 0.4, 0.1);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), note);
  head.scale.set(1.3, 1, 1);
  head.position.set(0.44, 0.66, 0.06);
  rg.add(head, cyl(note, 0.008, 0.2, [0.476, 0.76, 0.06], 'y', 6), box(note, [0.07, 0.02, 0.012], [0.505, 0.85, 0.06]));
  // 소리 물결(둥근 테 둘)
  for (const r of [0.06, 0.1]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.005, 4, 20, Math.PI * 0.6), note);
    t.position.set(0.34, 0.86, 0.06);
    t.rotation.z = -Math.PI * 0.3;
    rg.add(t);
  }
  return finish({ root, parts }, [scMesh]);
}

/** 운동화(지어낸 보기예요) — 밑창(투명 공기 주머니 창), 겉모양·무늬(옆 줄무늬), 끈 조이는 다이얼, 옆 이름표 자리, 옆에 세운 광고 그림판 */
export function shoe(c: Ctx): StarObject {
  const M = c.M;
  const root = new THREE.Group();
  const parts = new Map<string, THREE.Group>();
  // 밑창의 새 공기 주머니 짜임
  const so = partGroup(root, parts, 'sole', [-0.26, 0.06, 0.14]);
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.48, 4, 12), colorMat(c, 0xf1eee8, 0.6, 0));
  sole.rotation.z = Math.PI / 2;
  sole.scale.set(0.42, 1, 1.15);
  sole.position.set(0, 0.05, 0);
  const air = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.1, 4, 10), colorMat(c, 0x7fc8ff, 0.1, 0.2));
  air.rotation.z = Math.PI / 2;
  air.scale.set(0.6, 1, 1.9);
  air.position.set(-0.22, 0.05, 0);
  so.add(sole, air);
  // 겉모양·무늬: 몸(옆 모양 밀어내기) + 줄무늬 둘
  const up = partGroup(root, parts, 'upper', [0.1, 0.24, 0.13]);
  const prof = new THREE.Shape();
  prof.moveTo(-0.32, 0.08);
  prof.lineTo(0.34, 0.08);
  prof.quadraticCurveTo(0.38, 0.16, 0.22, 0.19);
  prof.lineTo(-0.04, 0.24);
  prof.lineTo(-0.2, 0.34);
  prof.lineTo(-0.33, 0.33);
  prof.quadraticCurveTo(-0.36, 0.2, -0.32, 0.08);
  const ug = new THREE.ExtrudeGeometry(prof, { depth: 0.2, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 8 });
  ug.translate(0, 0, -0.1);
  up.add(new THREE.Mesh(ug, colorMat(c, 0xd9682f, 0.7, 0)));
  for (const [dx, col] of [
    [-0.06, 0x2b3142],
    [0.06, 0xf1eee8]
  ] as [number, number][]) {
    const s = box(colorMat(c, col, 0.6, 0), [0.04, 0.16, 0.012], [dx, 0.17, 0.125]);
    s.rotation.z = -0.5;
    up.add(s);
    const s2 = s.clone();
    s2.position.z = -0.125;
    up.add(s2);
  }
  // 끈 조이는 장치를 고친 것: 혀 위 다이얼 + 끈
  const lc = partGroup(root, parts, 'lace', [-0.1, 0.33, 0.06]);
  lc.add(cyl(M.ink, 0.045, 0.03, [-0.12, 0.29, 0], 'y', 16), cyl(M.steel, 0.02, 0.035, [-0.12, 0.31, 0], 'y', 10));
  for (let k = 0; k < 3; k++) {
    const l = box(M.white, [0.012, 0.006, 0.2], [-0.02 + k * 0.07, 0.25 - k * 0.022, 0]);
    l.rotation.z = -0.25;
    lc.add(l);
  }
  // 이름·마크 자리(옆, 비어 있음)
  const pl = partGroup(root, parts, 'plate', [-0.26, 0.24, 0.16]);
  pl.add(box(M.white, [0.09, 0.05, 0.008], [-0.25, 0.22, 0.128]));
  // 광고 그림(옆에 세운 판 — 달리는 길, 글자 없음)
  const tex = canvasTex(256, 320, (g) => {
    g.fillStyle = '#ffe9c8';
    g.fillRect(0, 0, 256, 320);
    g.fillStyle = '#ff9a4a';
    g.beginPath();
    g.arc(200, 70, 34, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#6aa8e0';
    g.beginPath();
    g.moveTo(0, 320);
    g.lineTo(110, 150);
    g.lineTo(146, 150);
    g.lineTo(256, 320);
    g.closePath();
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.setLineDash([18, 16]);
    g.beginPath();
    g.moveTo(128, 160);
    g.lineTo(128, 320);
    g.stroke();
  });
  const ad = partGroup(root, parts, 'ad', [0.5, 0.42, -0.2]);
  const adMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.32), c.P.get('ir:star:ad', () => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
  adMesh.position.set(0.5, 0.3, -0.28);
  adMesh.rotation.y = -0.5;
  ad.add(adMesh);
  const easel = new THREE.Group();
  easel.add(box(M.woodDark, [0.3, 0.36, 0.012], [0, 0.3, -0.008]), box(M.woodDark, [0.02, 0.3, 0.02], [0, 0.15, -0.06]));
  easel.position.set(0.5, 0, -0.28);
  easel.rotation.y = -0.5;
  easel.updateMatrix();
  for (const ch of [...easel.children]) {
    (ch as THREE.Mesh).updateMatrix();
    ch.applyMatrix4(easel.matrix);
    ad.add(ch);
  }
  return finish({ root, parts }, [adMesh]);
}

/** 음료수 병(지어낸 보기예요) — 병 모양(돌려 깎은 몸), 새로 고안한 마개, 라벨 그림 띠, 어깨의 이름표 자리 */
export function bottle(c: Ctx): StarObject {
  const M = c.M;
  const root = new THREE.Group();
  const parts = new Map<string, THREE.Group>();
  const prof = [
    [0, 0],
    [0.12, 0],
    [0.135, 0.03],
    [0.13, 0.32],
    [0.115, 0.42],
    [0.06, 0.55],
    [0.045, 0.62],
    [0.045, 0.66],
    [0, 0.66]
  ].map(([a, b]) => new THREE.Vector2(a!, b!));
  const sh = partGroup(root, parts, 'shape', [0.14, 0.4, 0.06]);
  sh.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 28), colorMat(c, 0x7fc4b0, 0.15, 0.1)));
  // 새로 고안한 마개 짜임: 마개 + 홈 + 당겨 여는 고리
  const cp = partGroup(root, parts, 'cap', [0, 0.74, 0.06]);
  cp.add(cyl(M.blue, 0.052, 0.07, [0, 0.69, 0], 'y', 18), cyl(M.white, 0.054, 0.012, [0, 0.665, 0], 'y', 18));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 18), M.white);
  ring.position.set(0, 0.73, 0);
  ring.rotation.x = Math.PI / 2;
  cp.add(ring);
  // 라벨 그림 띠(텍스처 — 물결과 잎, 글자 없음)
  const tex = canvasTex(512, 128, (g) => {
    g.fillStyle = '#fff6df';
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#3f8fd6';
    g.lineWidth = 10;
    g.beginPath();
    for (let x = 0; x <= 512; x += 8) g.lineTo(x, 70 + Math.sin(x / 26) * 16);
    g.stroke();
    g.fillStyle = '#3c9a5e';
    for (let k = 0; k < 6; k++) {
      g.beginPath();
      g.ellipse(40 + k * 86, 34, 20, 10, -0.5, 0, Math.PI * 2);
      g.fill();
    }
  });
  const lb = partGroup(root, parts, 'label', [-0.1, 0.2, 0.12]);
  const lbMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.134, 0.134, 0.14, 28, 1, true), c.P.get('ir:star:label', () => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })));
  lbMesh.position.set(0, 0.2, 0);
  lb.add(lbMesh);
  // 병의 이름과 마크 자리(어깨, 비어 있음)
  const pl = partGroup(root, parts, 'plate', [0, 0.4, 0.14]);
  const badge = box(M.white, [0.08, 0.04, 0.006], [0, 0.37, 0.127]);
  badge.rotation.x = -0.12;
  pl.add(badge);
  root.scale.setScalar(1.25);
  return finish({ root, parts }, [lbMesh]);
}

function mergeTwo(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const pos: number[] = [];
  const uv: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  let o = 0;
  for (const g of list) {
    const p = g.attributes.position!;
    const u = g.attributes.uv!;
    const n = g.attributes.normal!;
    for (let k = 0; k < p.count; k++) {
      pos.push(p.getX(k), p.getY(k), p.getZ(k));
      uv.push(u.getX(k), u.getY(k));
      nor.push(n.getX(k), n.getY(k), n.getZ(k));
    }
    const gi = g.index!;
    for (let k = 0; k < gi.count; k++) idx.push(gi.getX(k) + o);
    o += p.count;
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}
