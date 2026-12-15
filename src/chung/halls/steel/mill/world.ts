// ★ 체험 전용 장면: 어두운 제철소 안에 네 자리를 x 방향으로 늘어놓는다(카메라가 단계마다 옮겨 간다).
//  제강 자리(전로·랜스·덮개·쇳물 받는 래들·고로 쇳물 래들)  x ≈ -70
//  연속 주조 자리(래들·턴디시·구리 주형·굽은 가닥·받침 롤·자르는 불꽃)  x ≈ -35
//  압연 자리(가열로 → 물 뿌리기 → 스탠드 넷 → 물로 식히기 → 코일러) x -6 ~ 53  — line.ts 를 그대로 쓴다
//  프레스 자리(코일 펴기 → 자르기 → 프레스 → 문짝) x ≈ 64 ~ 80
// 크기는 단순하게 나타냈다(사람 인형으로 크기만 짐작하게).

import * as THREE from 'three';
import { Flame, Particles, glowSprite } from '../../../../musk/kit/fx';
import { MillLine, lineMats, ringTexture, STRIP_W, type LineSpec, type Mats } from './line';
import { Strip, addHeat, hotMaterial, heatColor } from './hot';
import { canvasTex, person } from './common';
import { mergeStatic } from '../../../../musk/kit/merge';
import { textSprite } from '../../../../musk/kit/text';
import { MILL_TEXT } from './data';
import { doorShape } from './overview';

export const BOF_X = -70;
export const CAST_X = -35;
export const PRESS_X = 76;
export const TRUNNION_Y = 6.5;

export const MILL_SPEC: LineSpec = {
  P: 1.5,
  stands: [5, 11, 17, 23],
  gaps: [0.15, 0.11, 0.08, 0.06],
  h0: 0.2,
  furnace: { x0: -6, x1: 0 },
  descaler: 2,
  cooling: { x0: 27, x1: 45 },
  coiler: { x: 52, y: 1.0 },
  pitch: 0.55
};

const HEAT_GLSL = /* glsl */ `
vec3 heatCol(float k) {
  k = clamp(k, 0.0, 1.0);
  vec3 c0 = vec3(0.0); vec3 c1 = vec3(0.18, 0.012, 0.0); vec3 c2 = vec3(0.62, 0.06, 0.01);
  vec3 c3 = vec3(0.98, 0.28, 0.03); vec3 c4 = vec3(1.0, 0.6, 0.1); vec3 c5 = vec3(1.0, 0.88, 0.5);
  if (k < 0.18) return mix(c0, c1, k / 0.18);
  if (k < 0.38) return mix(c1, c2, (k - 0.18) / 0.2);
  if (k < 0.58) return mix(c2, c3, (k - 0.38) / 0.2);
  if (k < 0.78) return mix(c3, c4, (k - 0.58) / 0.2);
  return mix(c4, c5, (k - 0.78) / 0.22);
}`;

/** 굽은 가닥: 속(아직 액체)과 겉껍질(굳음)을 잘라 보인 재질 */
function strandMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLs: { value: 17 },
      uShift: { value: 0 },
      uLen: { value: 29 },
      uFlash: { value: 0 },
      fogColor: { value: new THREE.Color() },
      fogNear: { value: 1 },
      fogFar: { value: 1000 }
    },
    fog: true,
    vertexShader: /* glsl */ `
      attribute float aS; attribute float aV; attribute float aSide;
      varying float vS; varying float vV; varying float vSide; varying vec3 vN;
      #include <fog_pars_vertex>
      void main() {
        vS = aS; vV = aV; vSide = aSide;
        vN = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLs; uniform float uShift; uniform float uLen; uniform float uFlash;
      varying float vS; varying float vV; varying float vSide; varying vec3 vN;
      #include <fog_pars_fragment>
      ${HEAT_GLSL}
      void main() {
        float f = clamp(sqrt(max(0.0, vS) / max(0.01, uLs)), 0.0, 1.0);
        float core = 1.0 - f;
        float a = abs(vV);
        float sk = 0.86 - 0.42 * clamp(vS / uLen, 0.0, 1.0);
        float k;
        if (vSide > 0.5 && a < core) {
          k = 0.97 + 0.03 * sin(vS * 3.0 - uShift * 4.0);
        } else {
          float into = vSide > 0.5 ? clamp((a - core) / max(0.02, 1.0 - core), 0.0, 1.0) : 1.0;
          k = mix(sk + 0.12, sk, into);
        }
        float mk = 0.0;
        float fm = fract((vS - uShift) / 0.7);
        mk = 1.0 - smoothstep(0.0, 0.04, min(fm, 1.0 - fm));
        vec3 col = heatCol(k) * (0.7 + 2.2 * k * k) * (1.0 - 0.35 * mk);
        float lit = 0.65 + 0.35 * max(0.0, dot(vN, normalize(vec3(0.3, 0.8, 0.5))));
        col *= lit;
        col += vec3(1.0, 0.2, 0.05) * uFlash;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}

export interface BofSet {
  root: THREE.Group;
  pivot: THREE.Group;
  bath: THREE.Mesh;
  bathMat: THREE.MeshStandardMaterial;
  lance: THREE.Group;
  flame: Flame;
  sparks: Particles;
  smoke: Particles;
  light: THREE.PointLight;
  /** 받는 래들 */
  ladle: THREE.Group;
  ladleFill: THREE.Mesh;
  /** 고로 쇳물 래들(넣기) */
  charge: THREE.Group;
  stream: THREE.Mesh;
  mouthLocal: THREE.Vector3;
  lipLocal: THREE.Vector3;
}

export interface CastSet {
  root: THREE.Group;
  strandMat: THREE.ShaderMaterial;
  /** 가닥 위 s(m) 자리·방향 */
  at(s: number, out?: THREE.Vector3): THREE.Vector3;
  len: number;
  sCut: number;
  mouldTop: THREE.Vector3;
  meniscus: THREE.Mesh;
  meniscusMat: THREE.MeshStandardMaterial;
  slab: THREE.Mesh;
  torch: THREE.Group;
  torchSparks: Particles;
  leak: Particles;
  spill: Particles;
  mist: Particles;
  light: THREE.PointLight;
  rolls: THREE.InstancedMesh;
  rollIdx: { s: number; side: number }[];
}

export interface PressSet {
  root: THREE.Group;
  coil: THREE.Mesh;
  coilCaps: THREE.Mesh;
  sheet: THREE.Mesh;
  blade: THREE.Mesh;
  slide: THREE.Group;
  blank: THREE.Mesh;
  blankGeo: THREE.BufferGeometry;
  flat: Float32Array;
  formed: Float32Array;
  trimMat: THREE.MeshStandardMaterial;
  rawMat: THREE.MeshStandardMaterial;
  dieY: number;
}

export interface PlayWorld {
  group: THREE.Group;
  bg: number;
  M: Mats;
  bof: BofSet;
  cast: CastSet;
  line: MillLine;
  strip: Strip;
  stripMesh: THREE.Mesh;
  millLights: THREE.PointLight[];
  spray: Particles[];
  steam: Particles;
  press: PressSet;
  update(dt: number): void;
  dispose(): void;
}

export function buildWorld(lite: boolean): PlayWorld {
  const g = new THREE.Group();
  g.name = 'mill-play-world';
  const bg = 0x0b0806;
  const M = lineMats(false);
  const refr = new THREE.MeshStandardMaterial({ color: 0x5b3a2d, metalness: 0.15, roughness: 0.85 });
  const shell = new THREE.MeshStandardMaterial({ color: 0x33363b, metalness: 0.6, roughness: 0.5 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.9, roughness: 0.3 });
  const deck = new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.5, roughness: 0.7 });
  const statics = new THREE.Group();
  g.add(statics);
  const box = (mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, parent: THREE.Object3D = statics): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const cyl = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r: number, parent: THREE.Object3D = statics, seg = 16): THREE.Mesh => {
    const d = new THREE.Vector3().subVectors(b, a);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), mat);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    parent.add(m);
    return m;
  };
  const lathe = (pts: [number, number][], seg = 40): THREE.LatheGeometry => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);

  // ── 공장 껍데기: 바닥·뒷벽·기둥·천장 크레인 보·천장 등 ──
  const floorTex = canvasTex(512, 512, (x) => {
    x.fillStyle = '#2a2724';
    x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1400; i++) {
      x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,240,220'},${Math.random() * 0.06})`;
      x.fillRect(Math.random() * 512, Math.random() * 512, 3 + Math.random() * 10, 3 + Math.random() * 10);
    }
    x.strokeStyle = 'rgba(0,0,0,0.45)';
    x.lineWidth = 3;
    x.strokeRect(0, 0, 512, 512);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(40, 12);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 70), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85, metalness: 0.1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(5, 0, 4);
  floor.receiveShadow = true;
  g.add(floor);
  box(shell, 5, 12, -17, 240, 24, 0.4);
  const cols: THREE.Matrix4[] = [];
  for (let x = -110; x <= 120; x += 12) for (const z of [-16.2]) cols.push(new THREE.Matrix4().makeTranslation(x, 11, z));
  const colMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 22, 0.9), M.housing, cols.length);
  cols.forEach((m, i) => colMesh.setMatrixAt(i, m));
  g.add(colMesh);
  for (const z of [-15.2]) box(M.dark, 5, 19.5, z, 240, 1.2, 0.8);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xcfe2ff, emissiveIntensity: 2.2 });
  for (let x = -100; x <= 110; x += 15) box(lampMat, x, 21.5, 2, 1.6, 0.12, 0.8);

  // ───────── 제강 자리 ─────────
  const bofRoot = new THREE.Group();
  bofRoot.position.set(BOF_X, 0, 0);
  g.add(bofRoot);
  // 받침대(트러니언 받침)
  for (const s of [-1, 1]) {
    box(M.housing, 0, TRUNNION_Y / 2, s * 4.4, 1.6, TRUNNION_Y, 1.2, bofRoot);
    box(M.dark, 0, 0.3, s * 4.4, 3.2, 0.6, 2.2, bofRoot);
  }
  const pivot = new THREE.Group();
  pivot.position.set(0, TRUNNION_Y, 0);
  bofRoot.add(pivot);
  const vessel = new THREE.Mesh(
    lathe([
      [0.01, -3.3],
      [2.2, -3.3],
      [2.9, -2.4],
      [3.0, -0.6],
      [3.0, 0.8],
      [2.55, 2.0],
      [1.6, 3.1],
      [1.55, 3.45],
      [1.22, 3.45],
      [1.25, 3.0],
      [2.25, 1.75],
      [2.62, 0.6],
      [2.6, -0.7],
      [2.45, -2.1],
      [1.85, -2.75],
      [0.01, -2.75]
    ]),
    shell
  );
  pivot.add(vessel);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 40), refr);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 3.45;
  pivot.add(lip);
  const tring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.3, 10, 48), M.housing);
  tring.rotation.x = Math.PI / 2;
  pivot.add(tring);
  for (const s of [-1, 1]) cyl(M.steel, new THREE.Vector3(0, 0, s * 3.2), new THREE.Vector3(0, 0, s * 4.0), 0.45, pivot);
  const bathMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc04a, emissiveIntensity: 3.2 });
  const bath = new THREE.Mesh(new THREE.CircleGeometry(2.3, 40), bathMat);
  bath.rotation.x = -Math.PI / 2;
  bath.position.y = 1.2;
  pivot.add(bath);
  // 덮개(후드)와 굴뚝
  const hoodY = TRUNNION_Y + 4.9;
  const hood = new THREE.Mesh(lathe([[2.6, 0], [2.4, 1.0], [1.6, 2.2], [1.6, 2.25]]), shell);
  hood.position.set(0, hoodY, 0);
  bofRoot.add(hood);
  cyl(shell, new THREE.Vector3(0, hoodY + 2.2, 0), new THREE.Vector3(0, hoodY + 5.0, -2.0), 1.55, bofRoot, 24);
  cyl(shell, new THREE.Vector3(0, hoodY + 5.0, -2.0), new THREE.Vector3(0, hoodY + 5.6, -12), 1.55, bofRoot, 24);
  // 랜스(위아래로 움직임)
  const lance = new THREE.Group();
  bofRoot.add(lance);
  cyl(M.steel, new THREE.Vector3(0.6, 0, 0), new THREE.Vector3(0.6, 12, 0), 0.16, lance, 12);
  box(M.yellow, 0.6, 12.3, 0, 0.8, 0.7, 0.8, lance);
  cyl(M.dark, new THREE.Vector3(0.6, 12.6, 0), new THREE.Vector3(0.6, 12.6, -3), 0.12, lance, 8);
  lance.position.y = 13;
  // 작업대(뒤)
  box(deck, 0, 5.2, -6.2, 12, 0.3, 3.0, bofRoot);
  for (let x = -5.5; x <= 5.6; x += 1.4) box(M.yellow, x, 5.85, -4.8, 0.06, 1.0, 0.06, bofRoot);
  box(M.yellow, 0, 6.3, -4.8, 11.2, 0.06, 0.06, bofRoot);
  const man = person(new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.6 }));
  man.position.set(-3.8, 5.35, -6.0);
  bofRoot.add(man);
  // 받는 래들(오른쪽 대차)
  const ladle = new THREE.Group();
  ladle.position.set(4.4, 0, 0);
  bofRoot.add(ladle);
  ladle.add(new THREE.Mesh(lathe([[0.01, 0.8], [1.6, 0.8], [2.0, 3.7], [2.12, 3.75], [2.12, 3.85], [1.9, 3.85], [1.8, 3.6], [0.01, 3.6]]), refr));
  box(M.dark, 0, 0.4, 0, 3.4, 0.8, 3.0, ladle);
  const ladleFill = new THREE.Mesh(new THREE.CircleGeometry(1.95, 32), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb347, emissiveIntensity: 3.0 }));
  ladleFill.rotation.x = -Math.PI / 2;
  ladleFill.position.y = 1.0;
  ladleFill.visible = false;
  ladle.add(ladleFill);
  for (const s of [-1, 1]) box(M.dark, 0, 0.03, s * 0.9, 12, 0.06, 0.18, ladle);
  // 고로 쇳물 래들(크레인 갈고리에 매달림)
  const charge = new THREE.Group();
  charge.position.set(-5.8, 11.0, 0);
  bofRoot.add(charge);
  charge.add(new THREE.Mesh(lathe([[0.01, -1.5], [1.4, -1.5], [1.7, 1.3], [1.8, 1.35], [1.8, 1.45], [1.6, 1.45], [0.01, 1.2]]), refr));
  const cFill = new THREE.Mesh(new THREE.CircleGeometry(1.55, 30), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd27a, emissiveIntensity: 3.2 }));
  cFill.rotation.x = -Math.PI / 2;
  cFill.position.y = 1.2;
  charge.add(cFill);
  cyl(M.steel, new THREE.Vector3(0, 1.4, -1.9), new THREE.Vector3(0, 1.4, 1.9), 0.12, charge, 8);
  for (const s of [-1, 1]) cyl(M.dark, new THREE.Vector3(0, 1.4, s * 1.9), new THREE.Vector3(0, 6.5, s * 0.5), 0.05, charge, 6);
  // 쇳물 줄기(넣기·붓기에 함께 씀)
  const streamMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc86a, emissiveIntensity: 3.6 });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1, 12, 1, true).translate(0, 0.5, 0), streamMat);
  stream.visible = false;
  g.add(stream);
  // 불꽃·불티·연기·빛
  const flame = new Flame({ length: 4.2, radius: 1.0, core: 0xfff3d0, outer: 0xff8a2a });
  flame.rotation.x = Math.PI;
  flame.position.set(0, TRUNNION_Y + 3.5, 0);
  flame.throttle = 0;
  bofRoot.add(flame);
  const sparks = new Particles({ kind: 'glow', count: lite ? 160 : 320, rate: 320, life: [0.5, 1.4], size: [0.3, 0.05], velocity: [0, 9, 0], spread: 4.5, gravity: -9.8, drag: 0.3, radius: 1.0, opacity: 1, color: 0xffb347 });
  sparks.position.set(0, TRUNNION_Y + 3.6, 0);
  bofRoot.add(sparks);
  const smoke = new Particles({ kind: 'smoke', count: 180, rate: 70, life: [1.5, 3.2], size: [1.2, 4.5], velocity: [0, 3.5, 0], spread: 0.8, gravity: 0.6, drag: 0.6, radius: 1.0, opacity: 0.45, color: 0x6b5345 });
  smoke.position.set(0, TRUNNION_Y + 4.0, 0);
  bofRoot.add(smoke);
  const bofLight = new THREE.PointLight(0xff9a40, 60, 46, 1.3);
  bofLight.position.set(1.5, TRUNNION_Y + 5, 4);
  bofRoot.add(bofLight);

  const bof: BofSet = {
    root: bofRoot,
    pivot,
    bath,
    bathMat,
    lance,
    flame,
    sparks,
    smoke,
    light: bofLight,
    ladle,
    ladleFill,
    charge,
    stream,
    mouthLocal: new THREE.Vector3(0, 3.45, 0),
    lipLocal: new THREE.Vector3(1.75, 1.4, 0)
  };

  // ───────── 연속 주조 자리 ─────────
  const castRoot = new THREE.Group();
  castRoot.position.set(CAST_X, 0, 0);
  g.add(castRoot);
  const R = 7.0;
  const y0 = 8.6;
  const arcLen = (Math.PI / 2) * R;
  const straight = 18;
  const len = arcLen + straight;
  const at = (s: number, out = new THREE.Vector3()): THREE.Vector3 => {
    if (s <= arcLen) {
      const a = Math.PI + s / R;
      return out.set(-3 + R + R * Math.cos(a), y0 + R * Math.sin(a), 0);
    }
    return out.set(-3 + R + (s - arcLen), y0 - R, 0);
  };
  const tan = (s: number): THREE.Vector2 => {
    if (s <= arcLen) {
      const a = Math.PI + s / R;
      return new THREE.Vector2(-Math.sin(a), Math.cos(a));
    }
    return new THREE.Vector2(1, 0);
  };
  // 가닥 지오메트리(단면 네모, 속성 aS·aV·aSide)
  const TH = 0.5;
  const WD = 1.5;
  const N = 150;
  const pos: number[] = [];
  const nor: number[] = [];
  const aS: number[] = [];
  const aV: number[] = [];
  const aSide: number[] = [];
  const idx: number[] = [];
  const sAt = (i: number): number => (i / (N - 1)) * len;
  // 면 4개를 따로(꼭짓점 공유 안 함): 0 바깥(위), 1 안(아래), 2 +z 옆, 3 -z 옆
  for (let f = 0; f < 4; f++) {
    const base = pos.length / 3;
    for (let i = 0; i < N; i++) {
      const s = sAt(i);
      const p = at(s);
      const t = tan(s);
      const nx = -t.y;
      const ny = t.x; // 진행 방향 왼쪽(가닥 바깥쪽 = 위)
      const corners: [number, number, number][] =
        f === 0
          ? [[TH / 2, -WD / 2, 1], [TH / 2, WD / 2, 1]]
          : f === 1
            ? [[-TH / 2, WD / 2, -1], [-TH / 2, -WD / 2, -1]]
            : f === 2
              ? [[-TH / 2, WD / 2, -1], [TH / 2, WD / 2, 1]]
              : [[TH / 2, -WD / 2, 1], [-TH / 2, -WD / 2, -1]];
      for (const [o, z, v] of corners) {
        pos.push(p.x + nx * o, p.y + ny * o, z);
        if (f === 0) nor.push(nx, ny, 0);
        else if (f === 1) nor.push(-nx, -ny, 0);
        else nor.push(0, 0, f === 2 ? 1 : -1);
        aS.push(s);
        aV.push(v);
        aSide.push(f >= 2 ? 1 : 0);
      }
    }
    for (let i = 0; i < N - 1; i++) {
      const a = base + i * 2;
      const b = base + (i + 1) * 2;
      idx.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  sg.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  sg.setAttribute('aV', new THREE.Float32BufferAttribute(aV, 1));
  sg.setAttribute('aSide', new THREE.Float32BufferAttribute(aSide, 1));
  sg.setIndex(idx);
  const strandMat = strandMaterial();
  strandMat.uniforms.uLen!.value = len;
  const strand = new THREE.Mesh(sg, strandMat);
  strand.frustumCulled = false;
  castRoot.add(strand);
  // 받침 롤(가닥 양쪽, 같은 간격)
  const rollIdx: { s: number; side: number }[] = [];
  for (let s = 0.6; s < len - 0.2; s += 0.62) for (const side of [-1, 1]) rollIdx.push({ s, side });
  const rollGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.75, 12).rotateX(Math.PI / 2);
  const rolls = new THREE.InstancedMesh(rollGeo, M.steel, rollIdx.length);
  const m4 = new THREE.Matrix4();
  rollIdx.forEach((r, i) => {
    const p = at(r.s);
    const t = tan(r.s);
    m4.makeTranslation(p.x + -t.y * r.side * (TH / 2 + 0.14), p.y + t.x * r.side * (TH / 2 + 0.14), 0);
    rolls.setMatrixAt(i, m4);
  });
  castRoot.add(rolls);
  // 롤 틀(옆판) — 몇 칸
  for (let s = 1.5; s < len - 1; s += 3.0) {
    const p = at(s);
    const t = tan(s);
    for (const z of [-1.05]) {
      const fr = box(M.housing, p.x, p.y, z, 2.6, 1.3, 0.16, castRoot);
      fr.rotation.z = Math.atan2(t.y, t.x);
    }
  }
  // 주형(구리) + 턴디시 + 래들 + 회전대 + 주조대
  const mouldTop = new THREE.Vector3(-3, y0 + 0.95, 0);
  for (const s of [-1, 1]) {
    box(copper, -3 + s * (TH / 2 + 0.2), y0 + 0.45, 0, 0.4, 0.95, WD + 0.5, castRoot);
    box(copper, -3, y0 + 0.45, s * (WD / 2 + 0.2), TH + 0.8, 0.95, 0.4, castRoot);
  }
  const meniscusMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd27a, emissiveIntensity: 3.4 });
  const meniscus = new THREE.Mesh(new THREE.PlaneGeometry(TH + 0.02, WD + 0.02), meniscusMat);
  meniscus.rotation.x = -Math.PI / 2;
  meniscus.position.set(-3, y0 + 0.6, 0);
  castRoot.add(meniscus);
  box(deck, -5, y0 + 0.92, -2.6, 12, 0.25, 3.4, castRoot);
  box(refr, -4.2, y0 + 1.8, 0, 5.4, 1.2, 2.4, castRoot);
  const tundFill = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.0), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb347, emissiveIntensity: 2.6 }));
  tundFill.rotation.x = -Math.PI / 2;
  tundFill.position.set(-4.2, y0 + 2.41, 0);
  castRoot.add(tundFill);
  cyl(refr, new THREE.Vector3(-3, y0 + 1.2, 0), new THREE.Vector3(-3, y0 + 0.5, 0), 0.12, castRoot);
  const cLadle = new THREE.Mesh(lathe([[0.01, 0], [1.6, 0], [1.95, 3.0], [2.05, 3.1], [0.01, 3.1]]), refr);
  cLadle.position.set(-5.2, y0 + 3.2, 0);
  castRoot.add(cLadle);
  cyl(refr, new THREE.Vector3(-5.2, y0 + 3.2, 0), new THREE.Vector3(-5.2, y0 + 2.2, 0), 0.14, castRoot);
  box(M.housing, -9.5, (y0 + 6) / 2, 0, 1.4, y0 + 6, 1.4, castRoot);
  box(M.housing, -7.4, y0 + 5.6, 0, 4.6, 0.6, 1.0, castRoot);
  for (let x = -3; x < 16; x += 6) for (const z of [-1.6, 1.6]) box(M.dark, x, (y0 + 0.8) / 2, z, 0.5, y0 + 0.8, 0.5, castRoot);
  // 받침 롤 테이블(가닥 끝 → 압연 가열로까지)
  const tableRolls: THREE.Matrix4[] = [];
  for (let x = -3 + R + 1; x < 29; x += 0.7) tableRolls.push(new THREE.Matrix4().makeTranslation(x, y0 - R - TH / 2 - 0.14, 0));
  const table = new THREE.InstancedMesh(rollGeo, M.roll, tableRolls.length);
  tableRolls.forEach((m, i) => table.setMatrixAt(i, m));
  castRoot.add(table);
  box(M.dark, 12, (y0 - R - 0.3) / 2, 0, 34, y0 - R - 0.3, 1.2, castRoot);
  // 자른 슬래브(움직이는 뜨거운 덩이)
  const slabGeo = new THREE.BoxGeometry(1, TH, WD);
  addHeat(slabGeo, () => 0.62, (p) => p.x);
  const slab = new THREE.Mesh(slabGeo, hotMaterial({ markEvery: 0 }));
  slab.visible = false;
  castRoot.add(slab);
  // 자르는 불꽃 수레
  const torch = new THREE.Group();
  box(M.yellow, 0, 0.9, 0, 1.2, 0.5, 2.6, torch);
  for (const s of [-1, 1]) box(M.dark, 0, 0.4, s * 1.2, 0.2, 0.8, 0.2, torch);
  cyl(M.steel, new THREE.Vector3(0, 0.6, 0.6), new THREE.Vector3(0, TH / 2 + 0.05, 0.6), 0.05, torch);
  const tglow = glowSprite(0x9fd4ff, 1.2, 0.0);
  tglow.position.set(0, TH / 2 + 0.05, 0.6);
  torch.add(tglow);
  torch.userData.glow = tglow;
  const cutP = at(len - 2.5);
  torch.position.set(cutP.x, cutP.y, 0);
  castRoot.add(torch);
  const torchSparks = new Particles({ kind: 'glow', count: 220, rate: 0, life: [0.3, 0.9], size: [0.18, 0.03], velocity: [0, -2, 2.5], spread: 3.5, gravity: -9.8, drag: 0.2, radius: 0.1, opacity: 1, color: 0xffc070 });
  torchSparks.position.set(cutP.x, cutP.y, 0.6);
  castRoot.add(torchSparks);
  const leak = new Particles({ kind: 'glow', count: 200, rate: 0, life: [0.6, 1.4], size: [0.35, 0.1], velocity: [0, -1, 1.5], spread: 1.6, gravity: -9.8, drag: 0.2, radius: 0.3, opacity: 1, color: 0xffa040 });
  castRoot.add(leak);
  const spill = new Particles({ kind: 'glow', count: 160, rate: 0, life: [0.6, 1.4], size: [0.3, 0.08], velocity: [0, 1.5, 0], spread: 1.6, gravity: -9.8, drag: 0.2, radius: 0.6, opacity: 1, color: 0xffc060 });
  spill.position.set(-3, y0 + 1.0, 0);
  castRoot.add(spill);
  const mist = new Particles({ kind: 'smoke', count: lite ? 60 : 140, rate: 26, life: [1.5, 3.0], size: [0.6, 2.4], velocity: [0.6, 0.6, 0], spread: 0.5, gravity: 0.3, drag: 0.5, radius: 2.6, opacity: 0.22, color: 0xd9e2ea });
  mist.position.set(-3 + R * 0.35, y0 - R * 0.55, 0);
  castRoot.add(mist);
  const cutTag = textSprite(MILL_TEXT.play.cast.cutaway, 0.75, { color: '#ffffff', bg: 'rgba(20,12,8,0.88)', weight: 800, size: 52 });
  cutTag.position.set(-3 + R * 0.9, y0 - R * 0.42, 1.2);
  castRoot.add(cutTag);
  const castLight = new THREE.PointLight(0xff9a40, 45, 30, 1.4);
  castLight.position.set(0, y0 - 2, 4);
  castRoot.add(castLight);

  const cast: CastSet = {
    root: castRoot,
    strandMat,
    at: (s, out) => at(s, out),
    len,
    sCut: len - 2.5,
    mouldTop,
    meniscus,
    meniscusMat,
    slab,
    torch,
    torchSparks,
    leak,
    spill,
    mist,
    light: castLight,
    rolls,
    rollIdx
  };

  // ───────── 압연 자리 ─────────
  const line = new MillLine(MILL_SPEC, M);
  g.add(line.group);
  const strip = new Strip(280);
  const stripMesh = new THREE.Mesh(strip.geo, M.hot);
  stripMesh.frustumCulled = false;
  line.group.add(stripMesh);
  const millLights: THREE.PointLight[] = [];
  for (const x of [0.8, 11, 23]) {
    const l = new THREE.PointLight(0xff8a3a, 30, 16, 1.5);
    l.position.set(x, 3.2, 3.5);
    line.group.add(l);
    millLights.push(l);
  }
  const spray: Particles[] = [];
  for (const dir of [-1, 1]) {
    const p = new Particles({ kind: 'smoke', count: 120, rate: 80, life: [0.3, 0.8], size: [0.1, 0.6], velocity: [0, dir * -2.6, 0], spread: 1.0, gravity: -2, drag: 1.5, radius: 0.6, opacity: 0.5, color: 0xeaf4ff });
    p.position.set(MILL_SPEC.descaler, MILL_SPEC.P + dir * 0.35, 0);
    line.group.add(p);
    spray.push(p);
  }
  const steam = new Particles({ kind: 'smoke', count: lite ? 120 : 260, rate: 90, life: [1.8, 3.6], size: [0.6, 3.0], velocity: [0, 1.2, 0], spread: 0.4, gravity: 0.3, drag: 0.5, radius: 4.0, opacity: 0.3, color: 0xd9e2ea });
  steam.position.set((MILL_SPEC.cooling.x0 + MILL_SPEC.cooling.x1) / 2, MILL_SPEC.P + 0.3, 0);
  line.group.add(steam);
  const mman = person(new THREE.MeshStandardMaterial({ color: 0x3d6fa8, roughness: 0.7 }));
  mman.position.set(8, 0, 2.6);
  mman.rotation.y = -0.4;
  g.add(mman);

  // ───────── 프레스 자리 ─────────
  const pr = new THREE.Group();
  g.add(pr);
  const greyM = new THREE.MeshStandardMaterial({ color: 0x8e9399, metalness: 0.85, roughness: 0.32 });
  // 풀개(코일 받침) + 코일
  box(M.housing, PRESS_X - 12, 0.7, -0.9, 1.4, 1.4, 0.4, pr);
  const pcg = new THREE.CylinderGeometry(1, 1, STRIP_W, 40, 1, true).rotateX(Math.PI / 2);
  const pcoil = new THREE.Mesh(pcg, greyM);
  pcoil.position.set(PRESS_X - 12, 1.45, 0);
  pr.add(pcoil);
  const pcapM = new THREE.MeshStandardMaterial({ map: ringTexture(), color: 0xaab0b6, metalness: 0.6, roughness: 0.45 });
  const cap1 = new THREE.CircleGeometry(1, 40).translate(0, 0, STRIP_W / 2 + 0.002);
  const cap2 = new THREE.CircleGeometry(1, 40).rotateY(Math.PI).translate(0, 0, -STRIP_W / 2 - 0.002);
  const pcaps = new THREE.Mesh(mergeTwo(cap1, cap2), pcapM);
  pcaps.position.copy(pcoil.position);
  pr.add(pcaps);
  // 펴는 롤
  for (let i = 0; i < 5; i++) cyl(M.roll, new THREE.Vector3(PRESS_X - 10 + i * 0.35, 1.45 + (i % 2 ? 0.16 : -0.16), -0.75), new THREE.Vector3(PRESS_X - 10 + i * 0.35, 1.45 + (i % 2 ? 0.16 : -0.16), 0.75), 0.12, pr);
  box(M.housing, PRESS_X - 9.3, 1.0, -0.95, 2.0, 2.0, 0.2, pr);
  // 판(펴진 띠) — 길이를 늘인다
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, STRIP_W).translate(0.5, 0, 0), greyM);
  sheet.position.set(PRESS_X - 8.5, 1.45, 0);
  sheet.scale.x = 0.01;
  pr.add(sheet);
  // 자르는 날(전단기)
  box(M.housing, PRESS_X - 6, 1.8, -0.95, 0.6, 3.6, 0.3, pr);
  box(M.housing, PRESS_X - 6, 1.8, 0.95, 0.6, 3.6, 0.3, pr);
  box(M.housing, PRESS_X - 6, 3.4, 0, 0.6, 0.4, 2.2, pr);
  const blade = box(M.steel, PRESS_X - 6, 2.4, 0, 0.3, 0.8, 1.6, pr);
  box(M.dark, PRESS_X - 6, 0.7, 0, 0.8, 1.4, 1.6, pr);
  // 프레스: 기둥 넷 + 윗머리 + 슬라이드(위 금형) + 받침(아래 금형)
  for (const sx of [-1.9, 1.9]) for (const sz of [-1.6, 1.6]) box(M.motor, PRESS_X + sx, 3.6, sz, 0.7, 7.2, 0.7, pr);
  box(M.motor, PRESS_X, 7.6, 0, 4.6, 1.4, 4.0, pr);
  box(M.dark, PRESS_X, 0.5, 0, 4.4, 1.0, 3.8, pr);
  const dieY = 1.3;
  box(M.steel, PRESS_X, dieY - 0.15, 0, 2.4, 0.3, 2.2, pr);
  const slide = new THREE.Group();
  slide.position.set(PRESS_X, 4.6, 0);
  pr.add(slide);
  box(M.motor, 0, 0.6, 0, 3.4, 1.2, 3.0, slide);
  box(M.steel, 0, -0.2, 0, 2.4, 0.4, 2.2, slide);
  for (const s of [-1, 1]) cyl(M.steel, new THREE.Vector3(s * 0.8, 1.2, 0), new THREE.Vector3(s * 0.8, 2.6, 0), 0.22, slide);
  // 블랭크(평판 → 문짝 모양으로 눌림). 수평(위가 +y), 너비 1.5(x) × 1.3(z)
  const BW = 1.5;
  const BH = 1.3;
  const blankGeo = new THREE.PlaneGeometry(BW, BH, 48, 42);
  blankGeo.rotateX(-Math.PI / 2);
  const bp = blankGeo.getAttribute('position') as THREE.BufferAttribute;
  const flat = new Float32Array(bp.array as Float32Array);
  const formed = new Float32Array(flat.length);
  for (let i = 0; i < bp.count; i++) {
    const x = flat[i * 3]!;
    const z = flat[i * 3 + 2]!;
    const u = x / BW + 0.5;
    const v = 0.5 - z / BH;
    // 가운데가 살짝 볼록 + 허리 줄(캐릭터 라인) + 가장자리 꺾임
    const bulge = 0.07 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * Math.sin(Math.PI * Math.min(1, Math.max(0, v)));
    const crease = 0.012 * Math.exp(-Math.pow((v - 0.55) / 0.03, 2));
    const edge = Math.min(u, 1 - u, v, 1 - v);
    const flange = edge < 0.05 ? -0.08 * (1 - edge / 0.05) : 0;
    formed[i * 3] = x;
    formed[i * 3 + 1] = bulge + crease + flange;
    formed[i * 3 + 2] = z;
  }
  const rawMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide });
  const mask = canvasTex(512, 444, (x) => {
    x.fillStyle = '#000';
    x.fillRect(0, 0, 512, 444);
    const sh = doorShape(1, 1);
    const pts = sh.getPoints(40);
    const hole = sh.holes[0]!.getPoints(30);
    const tr = (p: THREE.Vector2): [number, number] => [20 + p.x * 472, 424 - p.y * 404];
    x.fillStyle = '#fff';
    x.beginPath();
    pts.forEach((p, i) => (i ? x.lineTo(...tr(p)) : x.moveTo(...tr(p))));
    x.closePath();
    x.fill();
    x.fillStyle = '#000';
    x.beginPath();
    hole.forEach((p, i) => (i ? x.lineTo(...tr(p)) : x.moveTo(...tr(p))));
    x.closePath();
    x.fill();
  });
  mask.colorSpace = THREE.NoColorSpace;
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xa4aab0, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide, alphaMap: mask, alphaTest: 0.5 });
  const blank = new THREE.Mesh(blankGeo, rawMat);
  blank.position.set(PRESS_X, dieY + 0.02, 0);
  blank.visible = false;
  blank.rotation.order = 'YXZ';
  pr.add(blank);
  const pressLight = new THREE.PointLight(0xdfe9ff, 40, 22, 1.3);
  pressLight.position.set(PRESS_X - 3, 6, 6);
  pr.add(pressLight);
  const pman = person(new THREE.MeshStandardMaterial({ color: 0x3d6fa8, roughness: 0.7 }));
  pman.position.set(PRESS_X - 3.4, 0, 2.4);
  pr.add(pman);

  const press: PressSet = { root: pr, coil: pcoil, coilCaps: pcaps, sheet, blade, slide, blank, blankGeo, flat, formed, trimMat, rawMat, dieY };

  // 빛(공장 전체): 차가운 천장 빛 + 반구광
  const hemi = new THREE.HemisphereLight(0x6d7888, 0x2a1d14, 1.1);
  g.add(hemi);
  const key = new THREE.DirectionalLight(0xa9bcff, 0.8);
  key.position.set(10, 30, 20);
  g.add(key, key.target);

  // 정적 부분 합치기
  mergeStatic(statics);
  mergeStatic(line.statics);
  mergeStatic(bofRoot, [pivot, lance, ladle, charge, flame, sparks, smoke]);
  mergeStatic(castRoot, [strand, meniscus, slab, torch, torchSparks, leak, spill, mist, cutTag]);
  mergeStatic(pr, [pcoil, pcaps, sheet, blade, slide, blank]);

  return {
    group: g,
    bg,
    M,
    bof,
    cast,
    line,
    strip,
    stripMesh,
    millLights,
    spray,
    steam,
    press,
    update(dt: number) {
      bof.sparks.update(dt);
      bof.smoke.update(dt);
      cast.torchSparks.update(dt);
      cast.leak.update(dt);
      cast.spill.update(dt);
      cast.mist.update(dt);
      for (const p of spray) p.update(dt);
      steam.update(dt);
    },
    dispose() {
      g.traverse((o) => {
        if (o instanceof Particles) o.dispose();
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material;
        if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => {
          for (const v of Object.values(x)) if (v instanceof THREE.Texture && !v.userData.keep) v.dispose();
          x.dispose();
        });
      });
    }
  };
}

/** 쇳물 줄기: a(위) → b(아래) 를 잇는다 */
export function setStream(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r = 1): void {
  const d = new THREE.Vector3().subVectors(a, b);
  const l = d.length();
  m.position.copy(b);
  m.scale.set(r, Math.max(0.01, l), r);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

/** 온도 색을 재질 빛에 */
export function setGlow(m: THREE.MeshStandardMaterial, k: number, mul = 1): void {
  heatColor(k, m.emissive);
  m.emissiveIntensity = (0.6 + 2.6 * k * k) * mul;
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry {
  const pa = a.toNonIndexed();
  const pb = b.toNonIndexed();
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) {
    const x = pa.getAttribute(k) as THREE.BufferAttribute;
    const y = pb.getAttribute(k) as THREE.BufferAttribute;
    const arr = new Float32Array(x.array.length + y.array.length);
    arr.set(x.array as Float32Array, 0);
    arr.set(y.array as Float32Array, x.array.length);
    out.setAttribute(k, new THREE.BufferAttribute(arr, x.itemSize));
  }
  a.dispose();
  b.dispose();
  return out;
}


