// 착륙 체험 전용 모델: 팰컨 9 1단(+2단·페어링), 슈퍼 헤비, 스타십 우주선, 무인선, 발사탑 메카질라(젓가락 팔)·발사대.
// 1 = 1 m, 실물 비례(팰컨 9 1단 약 47 m × 3.7 m, 슈퍼 헤비 약 71 m × 9 m, 우주선 약 52 m × 9 m).
// 로켓 원점 = 바닥 가운데(팰컨은 펼친 다리 발끝, 스타십 둘은 엔진 끝), +y 위. 움직이는 부분은 메서드로 돌린다.

import * as THREE from 'three';
import { darkMetal, emissive, heatTile, microNoise, stainless } from '../../../kit/mats';
import { Flame } from '../../../kit/fx';

// ───────── 캔버스 무늬 ─────────

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** 난수(같은 무늬가 늘 같게) */
function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** 팰컨 9 몸통: 흰 바탕 + 엔진 쪽 그을음과 세로 줄 얼룩(돌아온 1단 모습) */
function sootTexture(): THREE.CanvasTexture {
  return canvasTex(256, 1024, (g) => {
    const r = rng(7);
    g.fillStyle = '#eceef0';
    g.fillRect(0, 0, 256, 1024);
    // 아래(엔진 쪽, 캔버스 아래)로 갈수록 짙은 그을음
    const gr = g.createLinearGradient(0, 1024, 0, 0);
    gr.addColorStop(0, 'rgba(30,28,26,0.92)');
    gr.addColorStop(0.12, 'rgba(45,42,38,0.55)');
    gr.addColorStop(0.35, 'rgba(70,66,60,0.18)');
    gr.addColorStop(0.7, 'rgba(80,76,70,0.05)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 1024);
    // 세로 줄 얼룩(재진입 때 흘러내린 그을음)
    for (let i = 0; i < 70; i++) {
      const x = r() * 256;
      const w = 1 + r() * 6;
      const top = 200 + r() * 700;
      const gg = g.createLinearGradient(0, top, 0, 1024);
      gg.addColorStop(0, 'rgba(40,38,35,0)');
      gg.addColorStop(1, `rgba(40,38,35,${0.15 + r() * 0.35})`);
      g.fillStyle = gg;
      g.fillRect(x, top, w, 1024 - top);
    }
    // 고리 이음매
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 60; y < 1024; y += 118) g.fillRect(0, y, 256, 2);
  });
}

/** 스테인리스 몸통: 고리 용접선과 판 얼룩(가로 고리 ≈ 1.8 m) */
function weldTexture(): THREE.CanvasTexture {
  return canvasTex(512, 1024, (g) => {
    const r = rng(11);
    g.fillStyle = '#d9dde2';
    g.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '120,126,134'},${0.04 + r() * 0.06})`;
      g.fillRect(r() * 512, r() * 1024, 20 + r() * 120, 6 + r() * 40);
    }
    g.fillStyle = 'rgba(70,74,80,0.55)';
    for (let y = 0; y < 1024; y += 64) g.fillRect(0, y, 512, 3);
    // 세로 이음매(판 이은 곳)
    g.fillStyle = 'rgba(80,84,90,0.35)';
    for (let k = 0; k < 16; k++) {
      const y = k * 64;
      const x = (k * 137) % 512;
      g.fillRect(x, y, 2, 64);
      g.fillRect((x + 256) % 512, y, 2, 64);
    }
  });
}

/** 격자 날개(그리드 핀) 무늬: 흰 선 = 막힌 곳, 검정 = 뚫린 곳(alphaMap) */
function latticeTex(n = 9, line = 0.22): THREE.CanvasTexture {
  return canvasTex(
    256,
    256,
    (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#fff';
      g.lineWidth = (256 / n) * line;
      for (let i = -n; i <= n * 2; i++) {
        const o = (i * 256) / n;
        g.beginPath();
        g.moveTo(o, 0);
        g.lineTo(o + 256, 256);
        g.stroke();
        g.beginPath();
        g.moveTo(o, 256);
        g.lineTo(o + 256, 0);
        g.stroke();
      }
      g.lineWidth = 14;
      g.strokeRect(0, 0, 256, 256);
    },
    false
  );
}

/** 무인선 갑판: 강판 이음매·녹·그을음 + 노란 동그라미 과녁 */
function deckTexture(): THREE.CanvasTexture {
  // 갑판 91 × 50 m 를 1024 × 563 에
  const W = 1024;
  const H = 563;
  const k = W / 91;
  return canvasTex(W, H, (g) => {
    const r = rng(3);
    g.fillStyle = '#4a4d50';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      const s = 30 + r() * 50;
      g.fillStyle = `rgba(${r() < 0.5 ? '30,30,30' : '120,100,80'},${0.05 + r() * 0.08})`;
      g.fillRect(r() * W, r() * H, s * (0.5 + r()), s * 0.4);
    }
    g.strokeStyle = 'rgba(20,20,20,0.5)';
    g.lineWidth = 2;
    for (let x = 0; x < W; x += 3 * k) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
    for (let y = 0; y < H; y += 2 * k) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    const cx = W / 2;
    const cy = H / 2;
    // 그을음(여러 번 내려앉은 자리)
    const sg = g.createRadialGradient(cx, cy, 0, cx, cy, 16 * k);
    sg.addColorStop(0, 'rgba(10,10,10,0.75)');
    sg.addColorStop(1, 'rgba(10,10,10,0)');
    g.fillStyle = sg;
    g.fillRect(0, 0, W, H);
    // 과녁(회사 표시가 아닌 단순 고리)
    g.strokeStyle = 'rgba(240,200,40,0.95)';
    g.lineWidth = 1.0 * k;
    g.beginPath();
    g.arc(cx, cy, 13 * k, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(245,245,240,0.85)';
    g.lineWidth = 0.5 * k;
    g.beginPath();
    g.arc(cx, cy, 6 * k, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 0.35 * k;
    g.beginPath();
    g.moveTo(cx - 4 * k, cy);
    g.lineTo(cx + 4 * k, cy);
    g.moveTo(cx, cy - 4 * k);
    g.lineTo(cx, cy + 4 * k);
    g.stroke();
    // 갑판 가장자리 노랑·검정 띠
    for (let x = 0; x < W; x += 24) {
      g.fillStyle = (x / 24) % 2 ? '#1c1c1c' : '#d8b020';
      g.fillRect(x, 0, 24, 10);
      g.fillRect(x, H - 10, 24, 10);
    }
  });
}

/** 콘크리트 발사장 바닥 */
function concreteTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 1024, (g) => {
    const r = rng(5);
    g.fillStyle = '#9a9890';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '70,68,62' : '190,188,180'},${0.04 + r() * 0.06})`;
      const s = 10 + r() * 60;
      g.fillRect(r() * 1024, r() * 1024, s, s * (0.3 + r()));
    }
    g.strokeStyle = 'rgba(70,68,62,0.22)';
    g.lineWidth = 2;
    for (let i = 0; i <= 1024; i += 128) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 1024);
      g.moveTo(0, i);
      g.lineTo(1024, i);
      g.stroke();
    }
  });
}

// ───────── 공통 부품 ─────────

/** 엔진 종(노즐): 목에서 출구까지 휘어지는 종 모양(위 = 목, 아래 = 출구). 원점 = 출구 */
function bellGeometry(rExit: number, len: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const rT = rExit * 0.38;
  for (let i = 0; i <= 14; i++) {
    const k = i / 14;
    const r = rT + (rExit - rT) * Math.pow(k, 0.62);
    pts.push(new THREE.Vector2(r, len * (1 - k)));
  }
  return new THREE.LatheGeometry(pts, 22);
}

function bellMaterial(color = 0x3b3430): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.42, side: THREE.DoubleSide, roughnessMap: microNoise() });
}

/** 여러 엔진 종을 한 번에(InstancedMesh). 원점 = 출구 */
function bells(positions: THREE.Vector3[], rExit: number, len: number, mat: THREE.Material): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(bellGeometry(rExit, len), mat, positions.length);
  const m = new THREE.Matrix4();
  positions.forEach((p, i) => im.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true;
  return im;
}

/** 원 위의 점 n 개 */
function ring(n: number, r: number, y: number, a0 = 0): THREE.Vector3[] {
  return Array.from({ length: n }, (_, i) => new THREE.Vector3(Math.cos(a0 + (i / n) * Math.PI * 2) * r, y, Math.sin(a0 + (i / n) * Math.PI * 2) * r));
}

/** 두 점 사이 막대(지지대) 맞추기 — 높이 1 짜리 원기둥을 늘린다 */
const UP = new THREE.Vector3(0, 1, 0);
function placeStrut(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = new THREE.Vector3().subVectors(b, a);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, Math.max(0.01, d.length()), 1);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
}

/** 격자 날개 하나(틀 + 격자판). 원점 = 몸통에 붙는 뿌리, +x 로 뻗고 판은 수평(xz) */
function gridFin(span: number, chord: number, frameMat: THREE.Material, latMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const t = Math.max(0.08, chord * 0.07);
  const depth = chord * 0.22;
  const boxes: THREE.BufferGeometry[] = [];
  const add = (w: number, h: number, d: number, x: number, z: number): void => {
    const b = new THREE.BoxGeometry(w, h, d);
    b.translate(x, 0, z);
    boxes.push(b);
  };
  add(span, depth, t, span / 2, chord / 2);
  add(span, depth, t, span / 2, -chord / 2);
  add(t, depth, chord, span, 0);
  add(t * 1.6, depth * 1.2, chord * 1.05, 0.02, 0);
  const merged = mergeBoxes(boxes);
  const frame = new THREE.Mesh(merged, frameMat);
  frame.castShadow = true;
  g.add(frame);
  const lat = new THREE.Mesh(new THREE.BoxGeometry(span, depth * 0.9, chord), latMat);
  lat.position.x = span / 2;
  lat.castShadow = true;
  g.add(lat);
  return g;
}

function mergeBoxes(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // 간단 합치기(위치·법선·uv, 인덱스 이어 붙이기)
  let vCount = 0;
  let iCount = 0;
  for (const b of list) {
    vCount += b.attributes.position!.count;
    iCount += b.index!.count;
  }
  const pos = new Float32Array(vCount * 3);
  const nor = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const idx = new Uint32Array(iCount);
  let vo = 0;
  let io = 0;
  for (const b of list) {
    pos.set(b.attributes.position!.array as Float32Array, vo * 3);
    nor.set(b.attributes.normal!.array as Float32Array, vo * 3);
    uv.set(b.attributes.uv!.array as Float32Array, vo * 2);
    const bi = b.index!.array;
    for (let i = 0; i < bi.length; i++) idx[io + i] = bi[i]! + vo;
    vo += b.attributes.position!.count;
    io += bi.length;
    b.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** 재진입 때 달아오르는 빛 껍질(가산 혼합, 가장자리가 밝음) */
function heatShellMaterial(color: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uHeat: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uHeat; uniform float uTime;
      varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main() {
        float rim = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), 1.6);
        float flick = 0.8 + 0.2 * sin(uTime * 23.0 + vUv.y * 40.0) * sin(uTime * 7.0 + vUv.x * 30.0);
        float a = (0.25 + rim * 1.4) * flick * uHeat;
        gl_FragColor = vec4(uColor * a * 2.0, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

// ───────── 로켓 공통 꼴 ─────────

export interface RocketRig {
  /** 원점 = 무게중심(돌기 중심). 여기에 위치·기울기를 준다 */
  holder: THREE.Group;
  /** 모델 본체(바닥이 원점) */
  model: THREE.Group;
  length: number;
  radius: number;
  /** 바닥에서 무게중심까지 */
  cm: number;
  /** 엔진 불꽃(모델 좌표에 붙어 있음) */
  flames: Flame[];
  heat: THREE.ShaderMaterial;
  /** 상태 → 모양(sim 좌표: x, y = 바닥 높이, th) */
  pose(x: number, y: number, th: number): void;
  update(dt: number, t: number): void;
}

function makeRig(model: THREE.Group, length: number, radius: number, cm: number, flames: Flame[], heat: THREE.ShaderMaterial, upd: (dt: number, t: number) => void): RocketRig {
  const holder = new THREE.Group();
  model.position.y = -cm;
  holder.add(model);
  return {
    holder,
    model,
    length,
    radius,
    cm,
    flames,
    heat,
    pose(x, y, th) {
      holder.position.set(x, y + cm, 0);
      holder.rotation.set(0, 0, -th);
    },
    update(dt, t) {
      for (const f of flames) f.update(dt, t);
      heat.uniforms.uTime!.value = t;
      upd(dt, t);
    }
  };
}

// ───────── 팰컨 9 1단 ─────────

export interface FalconRig extends RocketRig {
  /** 다리 0(접힘)~1(펼침) */
  setLegs(k: number): void;
  /** 그리드 핀 펼침 0~1, 조종 -1~1 */
  setFins(deploy: number, steer: number): void;
  /** 질소 분사기 위치(모델 좌표, 꼭대기 근처) */
  thrusterY: number;
  /** 2단 + 페어링(소개 장면용). 1단 꼭대기에 얹혀 있다 */
  upper: THREE.Group;
  upperFlame: Flame;
  /** 엔진 순서: 0 = 가운데, 1·2 = 재진입 연소 때 함께 켜는 바깥 2기, 3~8 = 나머지 */
  engineSets: { landing: number[]; entry: number[]; all: number[] };
}

export function buildFalcon(): FalconRig {
  const g = new THREE.Group();
  const R = 1.85;
  const bodyMat = new THREE.MeshStandardMaterial({ map: sootTexture(), metalness: 0.15, roughness: 0.5, roughnessMap: microNoise() });
  const black = new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0.3, roughness: 0.55, roughnessMap: microNoise() });
  const dark = darkMetal({ color: 0x24272c });
  // 몸통 2.3 ~ 40.6, 중간 단(검정) 40.6 ~ 47
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 38.3, 48, 1, true), bodyMat);
  body.position.y = 2.3 + 38.3 / 2;
  const inter = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.01, R + 0.01, 6.4, 48, 1, true), black);
  inter.position.y = 40.6 + 3.2;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 6, 48), black);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 47;
  const cap = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 40), dark);
  cap.rotation.x = -Math.PI / 2;
  cap.position.y = 46.2;
  // 엔진 쪽: 열 차폐판 + 옥타웹
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.97, 0.5, 48), dark);
  shield.position.y = 2.05;
  g.add(body, inter, lip, cap, shield);
  const ePos = [new THREE.Vector3(0, 1.2, 0), ...ring(8, 1.25, 1.2, Math.PI / 8)];
  const bellMat = bellMaterial();
  g.add(bells(ePos, 0.46, 0.95, bellMat));
  // 불꽃
  const flames = ePos.map((p) => {
    const f = new Flame({ length: 16, radius: 0.42, core: 0xfff2d8, outer: 0xff8a2a, diamonds: 4 });
    f.position.copy(p);
    f.throttle = 0;
    g.add(f);
    return f;
  });
  // 그리드 핀 4개(0·90·180·270°) — 접힘: 위로 세워 몸통에 붙음, 펼침: 수평
  const latMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.8, roughness: 0.4, alphaMap: latticeTex(), alphaTest: 0.5, side: THREE.DoubleSide });
  const finFrame = darkMetal({ color: 0x8a9097 });
  const fins: { hinge: THREE.Group; steer: THREE.Group }[] = [];
  for (let i = 0; i < 4; i++) {
    const az = new THREE.Group();
    az.rotation.y = (i * Math.PI) / 2;
    az.position.y = 44.6;
    const hinge = new THREE.Group();
    hinge.position.x = R + 0.05;
    const steer = new THREE.Group();
    steer.add(gridFin(1.55, 1.25, finFrame, latMat));
    hinge.add(steer);
    az.add(hinge);
    g.add(az);
    fins.push({ hinge, steer });
  }
  // 착륙 다리 4개(45°·135°…) — 경첩이 아래, 접히면 위를 보고 몸통에 붙음
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1d1f22, metalness: 0.35, roughness: 0.5 });
  const legGeo = new THREE.BoxGeometry(0.5, 8, 0.42);
  legGeo.translate(0, 4, 0);
  const footGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.22, 20);
  const strutGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 8);
  const strutMat = darkMetal({ color: 0x7c828a });
  const legs: { az: THREE.Group; hinge: THREE.Group; foot: THREE.Mesh; strut: THREE.Mesh }[] = [];
  for (let i = 0; i < 4; i++) {
    const az = new THREE.Group();
    az.rotation.y = Math.PI / 4 + (i * Math.PI) / 2;
    const hinge = new THREE.Group();
    hinge.position.set(R + 0.25, 2.6, 0);
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.castShadow = true;
    hinge.add(leg);
    const foot = new THREE.Mesh(footGeo, dark);
    foot.position.y = 8;
    foot.castShadow = true;
    hinge.add(foot);
    az.add(hinge);
    const strut = new THREE.Mesh(strutGeo, strutMat);
    az.add(strut);
    g.add(az);
    legs.push({ az, hinge, foot, strut });
  }
  // 2단 + 페어링(소개 장면)
  const upper = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf1f2f3, metalness: 0.1, roughness: 0.4 });
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 12.6, 48), white);
  s2.position.y = 6.3;
  const fairPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const k = i / 20;
    const r = k < 0.3 ? 2.6 : 2.6 * Math.sqrt(Math.max(0, 1 - Math.pow((k - 0.3) / 0.7, 2)));
    fairPts.push(new THREE.Vector2(Math.max(0.05, r), 13.8 + 12.2 * k));
  }
  const fairing = new THREE.Mesh(new THREE.LatheGeometry(fairPts, 40), white);
  const fairBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, R, 1.2, 40), white);
  fairBase.position.y = 13.2;
  const mvac = new THREE.Mesh(bellGeometry(1.5, 3.2), bellMaterial(0x6a5a50));
  mvac.position.y = -3.2;
  upper.add(s2, fairing, fairBase, mvac);
  upper.position.y = 47;
  upper.visible = false;
  const upperFlame = new Flame({ length: 26, radius: 1.3, core: 0xdfe8ff, outer: 0x7aa2ff, diamonds: 0 });
  upperFlame.position.y = -3.2;
  upperFlame.throttle = 0;
  upper.add(upperFlame);
  g.add(upper);
  // 재진입 빛(엔진 쪽 아래 끝을 감싸는 껍질)
  const heat = heatShellMaterial(0xff7a30);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.12, R * 1.5, 9, 32, 1, true), heat);
  shell.position.y = 4;
  shell.renderOrder = 6;
  g.add(shell);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent) m.castShadow = true;
  });

  const rig = makeRig(g, 47, R, 16, flames, heat, () => {
    shell.visible = heat.uniforms.uHeat!.value > 0.01;
  }) as FalconRig;
  rig.thrusterY = 45.5;
  rig.upper = upper;
  rig.upperFlame = upperFlame;
  rig.engineSets = { landing: [0], entry: [0, 1, 5], all: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  rig.setLegs = (k) => {
    const e = k * k * (3 - 2 * k);
    for (const L of legs) {
      L.hinge.rotation.z = -1.868 * e;
      // 발판은 늘 바닥과 나란히
      L.foot.rotation.z = 1.868 * e;
      // 지지대: 몸통(위) → 다리 3.5 m 지점
      a.set(R, 6.4, 0);
      const ang = -1.868 * e;
      b.set(R + 0.25 - Math.sin(ang) * 3.5, 2.6 + Math.cos(ang) * 3.5, 0);
      placeStrut(L.strut, a, b);
    }
  };
  rig.setFins = (deploy, steer) => {
    const e = deploy * deploy * (3 - 2 * deploy);
    fins.forEach((f, i) => {
      f.hinge.rotation.z = (1 - e) * (Math.PI / 2);
      // 마주 보는 핀은 반대로 꺾여 몸을 돌린다
      f.steer.rotation.x = steer * 0.35 * e * (i < 2 ? 1 : -1);
    });
  };
  rig.setLegs(0);
  rig.setFins(0, 0);
  return rig;
}

// ───────── 슈퍼 헤비 ─────────

export interface BoosterRig extends RocketRig {
  setFins(steer: number): void;
  /** 0 = 가운데 3기, 1~3 = 가운데 고리(13기까지), 그 밖 = 큰 불꽃 하나(소개 장면 33기) */
  bigFlame: Flame;
  pinY: number;
}

export function buildBooster(): BoosterRig {
  const g = new THREE.Group();
  const R = 4.5;
  const weld = weldTexture();
  weld.wrapS = weld.wrapT = THREE.RepeatWrapping;
  weld.repeat.set(3, 4);
  const steel = stainless({ rough: 0.3 });
  steel.map = weld;
  const dark = darkMetal({ color: 0x2a2d31 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 62, 64, 1, true), steel);
  body.position.y = 4 + 31;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 3.6, 64, 1, true), steel);
  skirt.position.y = 0.4 + 1.8;
  const skirtSoot = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.02, R + 0.02, 2.2, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x2b2724, metalness: 0.6, roughness: 0.6, transparent: true, opacity: 0.7 }));
  skirtSoot.position.y = 1.5;
  const base = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 48), dark);
  base.rotation.x = Math.PI / 2;
  base.position.y = 2.6;
  // 핫 스테이징 고리(구멍 뚫린 검은 띠) + 윗 뚜껑
  const ventTex = canvasTex(512, 64, (c) => {
    c.fillStyle = '#3a3d42';
    c.fillRect(0, 0, 512, 64);
    c.fillStyle = '#0a0a0b';
    for (let x = 6; x < 512; x += 21) c.fillRect(x, 10, 12, 44);
  });
  ventTex.wrapS = THREE.RepeatWrapping;
  ventTex.repeat.set(4, 1);
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 4.2, 64, 1, true), new THREE.MeshStandardMaterial({ map: ventTex, metalness: 0.8, roughness: 0.45 }));
  vent.position.y = 66 + 2.1;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 12, 0, Math.PI * 2, 0, 0.5), steel);
  dome.position.y = 70.2 - R * Math.cos(0.5);
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(R, 0.12, 6, 64), steel);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 70.2;
  g.add(body, skirt, skirtSoot, base, vent, dome, topRing);
  // 배선 통로(긴 덮개)
  const race = new THREE.Mesh(new THREE.BoxGeometry(0.9, 60, 0.5), steel);
  race.position.set(0, 35, -R - 0.15);
  g.add(race);
  // 엔진 33기: 안쪽 3 · 가운데 10 · 바깥 20
  const inner = ring(3, 0.95, 0.3, Math.PI / 6);
  const mid = ring(10, 2.45, 0.3);
  const outer = ring(20, 3.75, 0.3, Math.PI / 20);
  g.add(bells([...inner, ...mid, ...outer], 0.62, 2.2, bellMaterial()));
  const flames = [...inner, ...mid].map((p) => {
    const f = new Flame({ length: 22, radius: 0.58, core: 0xe9f0ff, outer: 0xff9a4a, diamonds: 5 });
    f.position.copy(p);
    f.throttle = 0;
    g.add(f);
    return f;
  });
  const bigFlame = new Flame({ length: 60, radius: 4.2, core: 0xfff3dc, outer: 0xff8a2a, diamonds: 3 });
  bigFlame.position.y = 0.3;
  bigFlame.throttle = 0;
  g.add(bigFlame);
  // 그리드 핀 4개(대각선 쪽) — 슈퍼 헤비 핀은 늘 펼쳐져 있다
  const latMat = new THREE.MeshStandardMaterial({ color: 0xb6bcc4, metalness: 0.9, roughness: 0.35, alphaMap: latticeTex(10, 0.2), alphaTest: 0.5, side: THREE.DoubleSide });
  const frameMat = stainless({ rough: 0.35 });
  const steers: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const az = new THREE.Group();
    az.rotation.y = Math.PI / 4 + (i * Math.PI) / 2;
    az.position.y = 63.6;
    const st = new THREE.Group();
    st.position.x = R;
    st.add(gridFin(3.6, 2.6, frameMat, latMat));
    az.add(st);
    g.add(az);
    steers.push(st);
  }
  // 포획 핀(팔에 걸리는 돌기) ±x
  const pinMat = darkMetal({ color: 0x55595f });
  for (const s of [-1, 1]) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.4), pinMat);
    pin.position.set(s * (R + 0.5), 66.2, 0);
    g.add(pin);
  }
  const heat = heatShellMaterial(0xff6a28);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.08, R * 1.35, 12, 40, 1, true), heat);
  shell.position.y = 5;
  shell.renderOrder = 6;
  g.add(shell);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent) m.castShadow = true;
  });
  const rig = makeRig(g, 71, R, 26, flames, heat, (dt, t) => {
    shell.visible = heat.uniforms.uHeat!.value > 0.01;
    bigFlame.update(dt, t);
  }) as BoosterRig;
  rig.bigFlame = bigFlame;
  rig.pinY = 66.2;
  rig.setFins = (steer) => {
    steers.forEach((s, i) => (s.rotation.x = steer * 0.3 * (i % 2 ? 1 : -1)));
  };
  return rig;
}

// ───────── 스타십 우주선 ─────────

export interface ShipRig extends RocketRig {
  /** 플랩: 앞 2·뒤 2 펼친 정도(0 = 펴짐, 1 = 접힘)와 좌우 차이 */
  setFlaps(foreFold: number, aftFold: number, diff: number): void;
  /** 해면용 3기 불꽃(엔진 순서 0~2) */
  pinY: number;
}

export function buildShip(): ShipRig {
  const g = new THREE.Group();
  const R = 4.5;
  const weld = weldTexture();
  weld.wrapS = weld.wrapT = THREE.RepeatWrapping;
  weld.repeat.set(3, 2);
  const steel = stainless({ rough: 0.3 });
  steel.map = weld;
  const tiles = heatTile(36, 30);
  const tilesNose = heatTile(30, 14);
  const dark = darkMetal({ color: 0x2a2d31 });
  // 몸통 0.4 ~ 34, 코 34 ~ 52(오지브 곡선)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 33.6, 64, 1, true), steel);
  body.position.y = 0.4 + 16.8;
  const pts: THREE.Vector2[] = [];
  const NL = 18;
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    const r = Math.max(0.0, R * Math.sqrt(Math.max(0, 1 - Math.pow(k, 1.6))) * (1 - 0.04 * k));
    pts.push(new THREE.Vector2(Math.max(0.02, r), 34 + NL * k));
  }
  const nose = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), steel);
  // 배 쪽(+x) 열 차폐 타일 반쪽
  const tileBody = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 31, 48, 1, true, 0.12, Math.PI - 0.24), tiles);
  tileBody.position.y = 3 + 15.5;
  const tilePts = pts.map((p) => new THREE.Vector2(p.x + 0.04, p.y));
  const tileNose = new THREE.Mesh(new THREE.LatheGeometry(tilePts, 40, 0.12, Math.PI - 0.24), tilesNose);
  const base = new THREE.Mesh(new THREE.CircleGeometry(R - 0.05, 48), dark);
  base.rotation.x = Math.PI / 2;
  base.position.y = 3.6;
  g.add(body, nose, tileBody, tileNose, base);
  // 엔진: 가운데 해면용 3(작은 종) + 바깥 진공용 3(큰 종)
  const sl = ring(3, 1.15, 1.0, Math.PI / 2);
  const vac = ring(3, 3.0, 0.2, -Math.PI / 2);
  g.add(bells(sl, 0.62, 2.0, bellMaterial()));
  g.add(bells(vac, 1.15, 3.2, bellMaterial(0x4a3e36)));
  const flames = sl.map((p) => {
    const f = new Flame({ length: 20, radius: 0.58, core: 0xe9f0ff, outer: 0xff9a4a, diamonds: 5 });
    f.position.copy(p);
    f.throttle = 0;
    g.add(f);
    return f;
  });
  // 플랩 4개(±z 옆, 살짝 바람 그늘 쪽 -x): 앞 2개 작게, 뒤 2개 크게
  const flapMat = heatTile(6, 10);
  flapMat.side = THREE.DoubleSide;
  const flapShape = (len: number, span: number, sweep: number): THREE.ExtrudeGeometry => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(span, sweep);
    s.lineTo(span, len - sweep * 0.3);
    s.lineTo(0, len);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
    // 모양 평면(xy)을 → x = 바깥, y = 길이, 두께는 x 방향이 아니라 수평 판이 되게 돌린다
    geo.translate(0, 0, -0.175);
    geo.rotateY(-Math.PI / 2); // x(바깥) → z
    return geo;
  };
  const flaps: { piv: THREE.Group; side: number; fore: boolean }[] = [];
  const mk = (fore: boolean, side: number): void => {
    const piv = new THREE.Group();
    piv.position.set(-0.6, fore ? 41 : 5, side * (R - 0.3));
    const geo = fore ? flapShape(7, 3.6, 1.6) : flapShape(11, 5.2, 1.2);
    const m = new THREE.Mesh(geo, flapMat);
    m.scale.z = side; // -z 쪽은 거울
    m.castShadow = true;
    piv.add(m);
    g.add(piv);
    flaps.push({ piv, side, fore });
  };
  mk(true, 1);
  mk(true, -1);
  mk(false, 1);
  mk(false, -1);
  // 포획 핀 ±x(앞 플랩 아래)
  const pinMat = darkMetal({ color: 0x55595f });
  for (const s of [-1, 1]) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 1.2), pinMat);
    pin.position.set(s * (R + 0.45), 39, 0);
    g.add(pin);
  }
  // 재진입 빛: 배 쪽 반쪽 껍질 + 코
  const heat = heatShellMaterial(0xff5a3a);
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.9, R + 0.9, 50, 32, 1, true, 0, Math.PI), heat);
  shell.position.y = 26;
  shell.renderOrder = 6;
  g.add(shell);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m.material as THREE.Material).transparent) m.castShadow = true;
  });
  const rig = makeRig(g, 52, R, 22, flames, heat, () => {
    shell.visible = heat.uniforms.uHeat!.value > 0.01;
  }) as ShipRig;
  rig.pinY = 39;
  rig.setFlaps = (foreFold, aftFold, diff) => {
    for (const f of flaps) {
      const base = f.fore ? foreFold : aftFold;
      // diff: + 면 앞은 더 펴고 뒤는 더 접어 코가 숙여진다(그 반대도)
      const d = (f.fore ? -diff : diff) * 0.25;
      const fold = THREE.MathUtils.clamp(base + d, 0, 1) * 1.35;
      f.piv.rotation.y = -f.side * fold;
    }
  };
  rig.setFlaps(0.2, 0.2, 0);
  return rig;
}

// ───────── 무인선(바다 위 착륙 배) ─────────

export function buildDroneShip(): THREE.Group {
  const g = new THREE.Group();
  const L = 91;
  const W = 50;
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTexture(), metalness: 0.4, roughness: 0.65 });
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x2a3138, metalness: 0.5, roughness: 0.6, roughnessMap: microNoise() });
  const rust = new THREE.MeshStandardMaterial({ color: 0x5a3a2a, metalness: 0.3, roughness: 0.8 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(L, 1.2, W), [hullMat, hullMat, deckMat, hullMat, hullMat, hullMat]);
  deck.position.y = -0.6;
  deck.receiveShadow = true;
  const hull = new THREE.Mesh(new THREE.BoxGeometry(L - 1, 8, W - 2), hullMat);
  hull.position.y = -5.2;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(L - 0.8, 1.2, W - 1.8), rust);
  stripe.position.y = -5.4;
  g.add(deck, hull, stripe);
  // 뒤쪽 바람막이 벽(+x 끝)과 작은 조종실·안테나
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3a4148, metalness: 0.5, roughness: 0.55 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(2, 6, W - 6), wallMat);
  wall.position.set(L / 2 - 1.5, 3, 0);
  const hut = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 6), wallMat);
  hut.position.set(L / 2 - 4.5, 2, W / 2 - 6);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 9, 8), darkMetal());
  mast.position.set(L / 2 - 4.5, 8.5, W / 2 - 6);
  g.add(wall, hut, mast);
  // 난간(긴 쪽 두 줄)
  const railMat = new THREE.MeshStandardMaterial({ color: 0xd8b020, metalness: 0.3, roughness: 0.5 });
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(L - 6, 0.12, 0.12), railMat);
    rail.position.set(-2, 1.1, s * (W / 2 - 0.4));
    g.add(rail);
  }
  // 가장자리 등불(노을 속에서 반짝)
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), emissive(0xffd27a, 4), 24);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 24; i++) {
    const side = i < 12 ? -1 : 1;
    const k = (i % 12) / 11;
    lamps.setMatrixAt(i, m.makeTranslation(-L / 2 + 2 + k * (L - 8), 0.3, side * (W / 2 - 0.6)));
  }
  lamps.instanceMatrix.needsUpdate = true;
  g.add(lamps);
  // (배 둘레 물거품은 바다 셰이더가 그린다)
  g.traverse((o) => {
    const mm = o as THREE.Mesh;
    if (mm.isMesh && !(mm.material as THREE.Material).transparent) {
      mm.castShadow = true;
      mm.receiveShadow = true;
    }
  });
  return g;
}

// ───────── 발사탑 메카질라 + 발사대 ─────────

export interface TowerRig {
  group: THREE.Group;
  /** 팔 벌림 0(닫힘)~1(열림) */
  setArms(open: number): void;
  armY: number;
  towerZ: number;
}

export function buildTower(armY: number, mini = false): TowerRig {
  const g = new THREE.Group();
  const H = 146;
  const half = 6;
  const towerZ = -22;
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x4a4f56, metalness: 0.75, roughness: 0.5, roughnessMap: microNoise() });
  // 격자 탑: 기둥 4 + 층마다 가로보 4 + 대각 2×4 (InstancedMesh 하나)
  const levels = Math.round(H / 9);
  const count = 4 + levels * 12;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const im = new THREE.InstancedMesh(box, steelMat, count);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  let n = 0;
  const put = (a: THREE.Vector3, b: THREE.Vector3, w: number): void => {
    const d = new THREE.Vector3().subVectors(b, a);
    p.copy(a).addScaledVector(d, 0.5);
    q.setFromUnitVectors(UP, d.clone().normalize());
    s.set(w, d.length(), w);
    im.setMatrixAt(n++, mtx.compose(p, q, s));
  };
  const corners = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half]
  ] as const;
  for (const [cx, cz] of corners) put(new THREE.Vector3(cx, 0, cz + towerZ), new THREE.Vector3(cx, H, cz + towerZ), 1.3);
  for (let l = 0; l < levels; l++) {
    const y0 = l * 9;
    const y1 = y0 + 9;
    for (let c = 0; c < 4; c++) {
      const [ax, az] = corners[c]!;
      const [bx, bz] = corners[(c + 1) % 4]!;
      put(new THREE.Vector3(ax, y1, az + towerZ), new THREE.Vector3(bx, y1, bz + towerZ), 0.55);
      put(new THREE.Vector3(ax, y0, az + towerZ), new THREE.Vector3(bx, y1, bz + towerZ), 0.4);
      put(new THREE.Vector3(bx, y0, bz + towerZ), new THREE.Vector3(ax, y1, az + towerZ), 0.4);
    }
  }
  im.count = n;
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true;
  im.receiveShadow = true;
  g.add(im);
  // 꼭대기 피뢰침
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.5, 14, 8), steelMat);
  rod.position.set(0, H + 7, towerZ);
  g.add(rod);
  // 이동대(팔을 다는 틀) — 탑을 감싸는 상자
  const carMat = new THREE.MeshStandardMaterial({ color: 0x5d636b, metalness: 0.7, roughness: 0.45 });
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(2 * half + 3, 8, 2 * half + 3), carMat);
  carriage.position.set(0, armY + 1, towerZ);
  g.add(carriage);
  // 젓가락 팔 둘(±x), 탑 앞 모서리에서 +z 로 뻗음
  const armLen = 40;
  const lat = latticeTex(14, 0.16);
  lat.wrapS = lat.wrapT = THREE.RepeatWrapping;
  lat.repeat.set(10, 1);
  const latMat = new THREE.MeshStandardMaterial({ color: 0x6a7078, metalness: 0.7, roughness: 0.45, alphaMap: lat, alphaTest: 0.5, side: THREE.DoubleSide });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x2f3338, metalness: 0.7, roughness: 0.5 });
  const pads = new THREE.MeshStandardMaterial({ color: 0xd8b020, metalness: 0.2, roughness: 0.6 });
  const arms: { piv: THREE.Group; side: number }[] = [];
  for (const side of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(side * (half - 0.3), armY, towerZ + half + 1.5);
    const arm = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, armLen), railMat);
    top.position.set(0, -0.35, armLen / 2);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, armLen * 0.92), railMat);
    bot.position.set(0, -3.6, armLen * 0.46);
    const web = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.0, armLen * 0.95), latMat);
    web.position.set(0, -2.0, armLen * 0.475);
    // 핀이 올라앉는 받침(노랑)
    const pad = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 4), pads);
    pad.position.set(0, 0.12, -towerZ - half - 1.5);
    arm.add(top, bot, web, pad);
    piv.add(arm);
    g.add(piv);
    arms.push({ piv, side });
  }
  // 발사대(둥근 탁자 + 다리 6개), 가운데 = (0, 0)
  const olmMat = new THREE.MeshStandardMaterial({ color: 0x8c8f93, metalness: 0.5, roughness: 0.6, roughnessMap: microNoise() });
  const table = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 4, 48, 1, true), olmMat);
  table.position.y = 22;
  const tableTop = new THREE.Mesh(new THREE.RingGeometry(5.2, 10, 48), olmMat);
  tableTop.rotation.x = -Math.PI / 2;
  tableTop.position.y = 24;
  const tableBot = tableTop.clone();
  tableBot.rotation.x = Math.PI / 2;
  tableBot.position.y = 20;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 4, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }));
  inner.position.y = 22;
  g.add(table, tableTop, tableBot, inner);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 20, 2.4), olmMat);
    leg.position.set(Math.cos(a) * 8.5, 10, Math.sin(a) * 8.5);
    g.add(leg);
  }
  // 발사대 아래 물 뿌리개 철판(어두운 판)
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.6, 40), darkMetal({ color: 0x2a2c30 }));
  plate.position.y = 0.3;
  g.add(plate);
  // 콘크리트 바닥
  const cTex = concreteTexture();
  cTex.wrapS = cTex.wrapT = THREE.RepeatWrapping;
  cTex.repeat.set(4, 4);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(150, 64), new THREE.MeshStandardMaterial({ map: cTex, metalness: 0, roughness: 0.9 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.03;
  pad.receiveShadow = true;
  if (!mini) g.add(pad);
  // 추진제 탱크 마을(멀리)
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xdadde0, metalness: 0.6, roughness: 0.35 });
  const tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(4, 4, 22, 24), tankMat, 10);
  for (let i = 0; i < 10; i++) {
    const r = i < 6 ? 0 : 1;
    tanks.setMatrixAt(i, mtx.makeTranslation(-140 + (i % 6) * 11 + r * 5, 11, -110 - r * 14));
  }
  tanks.instanceMatrix.needsUpdate = true;
  tanks.castShadow = true;
  if (!mini) g.add(tanks);
  g.traverse((o) => {
    const mm = o as THREE.Mesh;
    if (mm.isMesh && !(mm.material as THREE.Material).transparent) {
      mm.castShadow = true;
      mm.receiveShadow = true;
    }
  });
  pad.castShadow = false;
  return {
    group: g,
    armY,
    towerZ,
    setArms(open) {
      // 열림: 바깥으로 벌어짐(±x)
      for (const a of arms) a.piv.rotation.y = a.side * open * 0.32;
    }
  };
}

