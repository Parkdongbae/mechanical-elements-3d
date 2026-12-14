// xAI 데이터센터 통로: 서버 랙 두 줄(깜박이는 불), 천장 냉각 배관(찬물·더운물 흐름), 냉각기, 바닥 빛.
// 걸어 지나가는 통로 x 7.25~10.25, 랙은 z -9.2 … 2.7. 글자 없음(간판은 index.ts 가 data.ts 글로 만든다).
import * as THREE from 'three';
import { darkMetal, emissive, stainless } from '../../kit/mats';
import { FlowDots, lightPool } from '../../kit/fx';
import { mergeStatic } from '../../kit/merge';
import { polyline } from './parts';

export const DC = {
  aisleX: 8.75,
  aisleHalf: 1.5,
  rackFrom: -9.2,
  rackStep: 0.85,
  rackCount: 15,
  rowLX: 6.7,
  rowRX: 10.8,
  height: 2.3,
  pipeY: 3.0
};

let rackTex: THREE.CanvasTexture | null = null;
/** 서버 랙 앞문 무늬: 얇은 서버 12칸(환기 구멍 줄 + 손잡이) */
function rackFront(): THREE.CanvasTexture {
  if (rackTex) return rackTex;
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#242a33';
  g.fillRect(0, 0, 192, 512);
  const n = 12;
  const uh = 512 / n;
  for (let i = 0; i < n; i++) {
    const y = i * uh;
    g.fillStyle = '#39414d';
    g.fillRect(6, y + 3, 180, uh - 6);
    g.fillStyle = '#566170';
    g.fillRect(6, y + 3, 180, 3);
    // 환기 구멍
    g.fillStyle = '#0a0c10';
    for (let k = 0; k < 14; k++) g.fillRect(40 + k * 7.6, y + 9, 4, uh - 18);
    // 손잡이
    g.fillStyle = '#58606b';
    g.fillRect(12, y + 8, 6, uh - 16);
  }
  rackTex = new THREE.CanvasTexture(c);
  rackTex.colorSpace = THREE.SRGBColorSpace;
  rackTex.anisotropy = 4;
  rackTex.userData.keep = true;
  return rackTex;
}

let backTex: THREE.CanvasTexture | null = null;
/** 랙 뒷면 무늬: 구멍 뚫린 문 + 굵은 케이블 다발(파랑·노랑·검정) */
function rackBack(): THREE.CanvasTexture {
  if (backTex) return backTex;
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#262c35';
  g.fillRect(0, 0, 192, 512);
  g.fillStyle = '#0d1014';
  for (let y = 10; y < 500; y += 12) for (let x = 12; x < 180; x += 12) g.fillRect(x, y, 6, 6);
  const cols = ['#2f9bbd', '#d9b43a', '#101216', '#2f9bbd', '#101216'];
  cols.forEach((col, i) => {
    g.strokeStyle = col;
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(34 + i * 30, 20);
    g.bezierCurveTo(60 + i * 24, 170, 20 + i * 30, 330, 40 + i * 28, 492);
    g.stroke();
  });
  backTex = new THREE.CanvasTexture(c);
  backTex.colorSpace = THREE.SRGBColorSpace;
  backTex.anisotropy = 4;
  backTex.userData.keep = true;
  return backTex;
}

const LED_VS = /* glsl */ `
  attribute vec3 aCol; attribute float aPh; attribute float aRate;
  uniform float uTime; varying vec3 vC;
  void main() {
    float f = fract(uTime * aRate + aPh);
    float on = aRate < 0.01 ? step(0.25, aPh) : step(0.4, f);
    vC = aCol * (0.12 + 1.5 * on);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }`;
const LED_FS = /* glsl */ `
  varying vec3 vC;
  void main() { gl_FragColor = vec4(vC, 1.0); }`;

function pipeMesh(pts: [number, number, number][], r: number, mat: THREE.Material, into: THREE.Object3D): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(...pts[i]!);
    const b = new THREE.Vector3(...pts[i + 1]!);
    const d = new THREE.Vector3().subVectors(b, a);
    const len = d.length();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14, 1), mat);
    cyl.position.copy(a).addScaledVector(d, 0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    into.add(cyl);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r * 1.08, 12, 8), mat);
    ball.position.copy(b);
    into.add(ball);
  }
}

export interface DataCenter {
  group: THREE.Group;
  update(dt: number, t: number): void;
}

export function buildDataCenter(_quality: 'high' | 'low'): DataCenter {
  const g = new THREE.Group();
  const total = DC.rackCount * 2;
  const bodyMat = darkMetal({ color: 0x1b2027, rough: 0.5 });
  const frameMat = darkMetal({ color: 0x0c0e12, rough: 0.6 });

  // ───── 랙 몸통·앞문·불빛(InstancedMesh) ─────
  const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, DC.height, 0.8), bodyMat, total);
  const fronts = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.74, DC.height - 0.14),
    new THREE.MeshStandardMaterial({ map: rackFront(), emissive: 0xaad4ee, emissiveMap: rackFront(), emissiveIntensity: 0.3, metalness: 0.5, roughness: 0.5, envMapIntensity: 0.8 }),
    total
  );
  const backs = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.74, DC.height - 0.14),
    new THREE.MeshStandardMaterial({ map: rackBack(), emissive: 0x9ab8c8, emissiveMap: rackBack(), emissiveIntensity: 0.22, metalness: 0.5, roughness: 0.55 }),
    total
  );
  const ledPer = 12 * 3;
  const ledGeo = new THREE.PlaneGeometry(0.026, 0.012);
  const leds = new THREE.InstancedMesh(
    ledGeo,
    new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: LED_VS, fragmentShader: LED_FS, side: THREE.DoubleSide }),
    total * ledPer
  );
  const aCol = new Float32Array(total * ledPer * 3);
  const aPh = new Float32Array(total * ledPer);
  const aRate = new Float32Array(total * ledPer);
  const palette = [new THREE.Color(0x3fe07a), new THREE.Color(0x3fe07a), new THREE.Color(0x5fd7ff), new THREE.Color(0xffa23a), new THREE.Color(0x7d8cff)];
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  let ri = 0;
  let li = 0;
  const rnd = (() => {
    let s = 12345;
    return (): number => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  })();
  for (const side of [-1, 1] as const) {
    const cx = side < 0 ? DC.rowLX : DC.rowRX;
    // 앞면이 통로(가운데)를 본다: 왼쪽 줄은 +x, 오른쪽 줄은 -x
    const faceDir = side < 0 ? 1 : -1;
    q.setFromEuler(new THREE.Euler(0, faceDir > 0 ? Math.PI / 2 : -Math.PI / 2, 0));
    for (let i = 0; i < DC.rackCount; i++) {
      const z = DC.rackFrom + i * DC.rackStep;
      mat.compose(new THREE.Vector3(cx, DC.height / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      bodies.setMatrixAt(ri, mat);
      const bx = cx - faceDir * (0.55 + 0.004);
      mat.compose(new THREE.Vector3(bx, DC.height / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, faceDir > 0 ? -Math.PI / 2 : Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1));
      backs.setMatrixAt(ri, mat);
      const fx = cx + faceDir * (0.55 + 0.004);
      mat.compose(new THREE.Vector3(fx, DC.height / 2, z), q, new THREE.Vector3(1, 1, 1));
      fronts.setMatrixAt(ri, mat);
      // 서버 12칸마다 불 3개
      const uh = (DC.height - 0.14) / 12;
      for (let u = 0; u < 12; u++) {
        const y = 0.07 + uh * u + uh * 0.5;
        for (let k = 0; k < 3; k++) {
          const lz = z + (-0.3 + k * 0.045) * 1;
          mat.compose(new THREE.Vector3(fx + faceDir * 0.002, y, lz + 0.22), q, new THREE.Vector3(1, 1, 1));
          leds.setMatrixAt(li, mat);
          const c = palette[Math.floor(rnd() * palette.length)]!;
          aCol[li * 3] = c.r;
          aCol[li * 3 + 1] = c.g;
          aCol[li * 3 + 2] = c.b;
          aPh[li] = rnd();
          aRate[li] = rnd() < 0.3 ? 0 : 0.6 + rnd() * 2.4;
          li++;
        }
      }
      ri++;
    }
  }
  for (const im of [bodies, fronts, backs, leds]) im.instanceMatrix.needsUpdate = true;
  ledGeo.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3));
  ledGeo.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 1));
  ledGeo.setAttribute('aRate', new THREE.InstancedBufferAttribute(aRate, 1));
  for (const im of [bodies, fronts, backs, leds]) im.frustumCulled = false;
  g.add(bodies, fronts, backs, leds);

  // 랙 줄 위 틀(윗판 + 케이블 트레이)
  for (const cx of [DC.rowLX, DC.rowRX]) {
    const len = DC.rackCount * DC.rackStep;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.05, len), frameMat);
    top.position.set(cx, DC.height + 0.025, DC.rackFrom + (len - DC.rackStep) / 2);
    g.add(top);
  }

  // ───── 바닥 빛(찬 통로) ─────
  const coldStrip = emissive(0x5fd7ff, 2.6);
  for (const x of [DC.aisleX - DC.aisleHalf + 0.06, DC.aisleX + DC.aisleHalf - 0.06]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, DC.rackCount * DC.rackStep), coldStrip);
    s.position.set(x, 0.008, DC.rackFrom + (DC.rackCount * DC.rackStep - DC.rackStep) / 2);
    g.add(s);
  }
  const aislePool = lightPool(2.6, 0x5fd7ff, 0.2);
  aislePool.scale.set(1.3, 5.2, 1);
  aislePool.rotation.z = 0;
  aislePool.position.set(DC.aisleX, 0.01, -3.3);
  aislePool.rotation.x = -Math.PI / 2;
  g.add(aislePool);

  // ───── 냉각 배관: 찬물(청록) 두 줄, 더운물(주황) 두 줄 ─────
  const coldMat = new THREE.MeshStandardMaterial({ color: 0x2f9bbd, metalness: 0.7, roughness: 0.3, emissive: 0x0b3a4a, emissiveIntensity: 0.8 });
  const hotMat = new THREE.MeshStandardMaterial({ color: 0xc8662a, metalness: 0.7, roughness: 0.3, emissive: 0x4a1d08, emissiveIntensity: 0.8 });
  const Y = DC.pipeY;
  const zN = DC.rackFrom - 1.2; // 북쪽 모음 관
  const zNh = DC.rackFrom - 1.7;
  const zS = DC.rackFrom + DC.rackCount * DC.rackStep + 0.3;
  const chillX = 13.6;
  const mk = (x: number, zEnd: number, headerZ: number, hot: boolean): [number, number, number][] => {
    const y = hot ? Y + 0.34 : Y;
    return hot
      ? [
          [x, y, zS],
          [x, y, headerZ],
          [chillX, y, headerZ]
        ]
      : [
          [chillX, y, headerZ],
          [x, y, headerZ],
          [x, y, zEnd]
        ];
  };
  const coldL = mk(DC.rowLX - 0.2, zS, zN, false);
  const coldR = mk(DC.rowRX - 0.2, zS, zN, false);
  const hotL = mk(DC.rowLX + 0.3, zS, zNh, true);
  const hotR = mk(DC.rowRX + 0.3, zS, zNh, true);
  const plumbing = new THREE.Group();
  for (const p of [coldL, coldR]) pipeMesh(p, 0.075, coldMat, plumbing);
  for (const p of [hotL, hotR]) pipeMesh(p, 0.075, hotMat, plumbing);
  // 랙 윗면으로 내려가는 짧은 가지
  for (let i = 1; i < DC.rackCount; i += 3) {
    const z = DC.rackFrom + i * DC.rackStep;
    for (const [x, mt, yy] of [
      [DC.rowLX - 0.2, coldMat, Y],
      [DC.rowRX - 0.2, coldMat, Y],
      [DC.rowLX + 0.3, hotMat, Y + 0.34],
      [DC.rowRX + 0.3, hotMat, Y + 0.34]
    ] as const) {
      const len = yy - (DC.height + 0.05);
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 10), mt);
      d.position.set(x, DC.height + 0.05 + len / 2, z);
      plumbing.add(d);
    }
  }
  mergeStatic(plumbing);
  g.add(plumbing);

  // 흐름 점: 찬물은 냉각기에서 랙으로, 더운물은 랙에서 냉각기로
  const dots: FlowDots[] = [];
  const addDots = (pts: [number, number, number][], color: number, n: number): void => {
    const d = new FlowDots(polyline(pts), { count: n, color, size: 0.2, speed: 1.5 });
    g.add(d);
    dots.push(d);
  };
  addDots(coldL, 0x7fe6ff, 46);
  addDots(coldR, 0x7fe6ff, 46);
  addDots(hotL, 0xffb070, 46);
  addDots(hotR, 0xffb070, 46);

  // ───── 냉각기(북동쪽): 상자 + 돌아가는 팬 ─────
  const cx = chillX + 1.0;
  const cz = DC.rackFrom - 1.4;
  const chill = new THREE.Group();
  const unit = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.6, 1.5), bodyMat);
  unit.position.set(cx, 1.3, cz - 0.4);
  chill.add(unit);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.08, 1.6), stainless({ color: 0x8e99a6, rough: 0.4 }));
  rim.position.set(cx, 2.64, cz - 0.4);
  chill.add(rim);
  const fans: THREE.Group[] = [];
  const hubMat = stainless();
  const bladeMat = stainless({ color: 0x9fa9b5 });
  for (const fx of [-0.9, 0.9]) {
    const fg = new THREE.Group();
    fg.position.set(cx + fx, 1.4, cz + 0.37);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 8, 40), frameMat);
    ring.position.set(cx + fx, 1.4, cz + 0.37);
    chill.add(ring);
    const hubM = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 16), hubMat);
    hubM.rotation.x = Math.PI / 2;
    fg.add(hubM);
    for (let b = 0; b < 5; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.02), bladeMat);
      const arm = new THREE.Group();
      blade.position.y = 0.4;
      blade.rotation.y = 0.5;
      arm.add(blade);
      arm.rotation.z = (b / 5) * Math.PI * 2;
      fg.add(arm);
    }
    mergeStatic(fg);
    g.add(fg);
    fans.push(fg);
  }
  const chillLight = emissive(0x5fd7ff, 3);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 0.02), chillLight);
  stripe.position.set(cx, 2.35, cz + 0.36);
  chill.add(stripe);
  // 냉각기 위에서 배관으로 올라가는 기둥 관
  const riser: [number, number, number][][] = [
    [[chillX, 2.6, zN], [chillX, Y, zN]],
    [[chillX, 2.6, zNh], [chillX, Y + 0.34, zNh]]
  ];
  const risers = new THREE.Group();
  pipeMesh(riser[0]!, 0.075, coldMat, risers);
  pipeMesh(riser[1]!, 0.075, hotMat, risers);
  chill.add(risers);
  mergeStatic(chill);
  g.add(chill);

  const ledMat = leds.material as THREE.ShaderMaterial;
  return {
    group: g,
    update(dt, t): void {
      ledMat.uniforms.uTime!.value = t;
      for (const d of dots) d.update(dt);
      for (const f of fans) f.rotation.z += dt * 7;
    }
  };
}

/** 통로 끝 받침 위에 놓는 작은 서버 랙 한 대(전시대 모형) */
export function miniRack(): { object: THREE.Group; update(t: number): void } {
  const g = new THREE.Group();
  const s = 0.42;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.1 * s, DC.height * s, 0.8 * s), darkMetal({ color: 0x1b2027, rough: 0.5 }));
  body.position.y = (DC.height * s) / 2;
  g.add(body);
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74 * s, (DC.height - 0.14) * s),
    new THREE.MeshStandardMaterial({ map: rackFront(), metalness: 0.6, roughness: 0.45 })
  );
  front.position.set(0, (DC.height * s) / 2, 0.8 * s * 0.5 + 0.003);
  g.add(front);
  const cols = [0x3fe07a, 0x5fd7ff, 0xffa23a, 0x7d8cff].map((c) => new THREE.Color(c));
  const per = 2;
  const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.026 * s * 1.6, 0.012 * s * 1.6), new THREE.MeshBasicMaterial({ toneMapped: false }), 12 * per);
  const m4 = new THREE.Matrix4();
  const uh = ((DC.height - 0.14) / 12) * s;
  for (let u = 0; u < 12; u++) {
    for (let k = 0; k < per; k++) {
      m4.makeTranslation((-0.2 + k * 0.045 * 1.6) * s * 1.2, 0.07 * s + uh * u + uh * 0.5, 0.8 * s * 0.5 + 0.006);
      lights.setMatrixAt(u * per + k, m4);
    }
  }
  lights.instanceMatrix.needsUpdate = true;
  lights.setColorAt(0, cols[0]!);
  g.add(lights);
  const c = new THREE.Color();
  return {
    object: g,
    update(t): void {
      for (let i = 0; i < 12 * per; i++) {
        const on = fract(t * (0.8 + (i % 5) * 0.5) + i * 0.37) > 0.4;
        c.copy(cols[i % cols.length]!).multiplyScalar(on ? 1.6 : 0.2);
        lights.setColorAt(i, c);
      }
      lights.instanceColor!.needsUpdate = true;
    }
  };
}

function fract(x: number): number {
  return x - Math.floor(x);
}
