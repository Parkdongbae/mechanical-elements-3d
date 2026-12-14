// 톱니바퀴·나사 모양 만들기(액추에이터 단면과 분류 게임의 부품이 함께 쓴다). 글자는 쓰지 않는다.

import * as THREE from 'three';

/** 톱니바퀴: z 축이 회전축, 두께 thick(가운데가 z = 0). 0번 톱니가 +x 쪽을 향한다 */
export function gearGeometry(teeth: number, rOuter: number, rRoot: number, thick: number, hole = 0): THREE.ExtrudeGeometry {
  const sh = new THREE.Shape();
  const p = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * p;
    const pts: [number, number][] = [
      [a - 0.27 * p, rRoot],
      [a - 0.13 * p, rOuter],
      [a + 0.13 * p, rOuter],
      [a + 0.27 * p, rRoot]
    ];
    pts.forEach(([ang, r], k) => {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0 && k === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    });
  }
  sh.closePath();
  if (hole > 0) {
    const h = new THREE.Path();
    h.absarc(0, 0, hole, 0, Math.PI * 2, true);
    sh.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.06, bevelSize: thick * 0.06, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -thick / 2);
  return g;
}

/** 나사산: x 축 방향으로 길이 len, 중심 반지름 r, 한 바퀴당 lead 만큼 나간다(오른나사) */
export function threadGeometry(len: number, r: number, lead: number, tube: number): THREE.TubeGeometry {
  const turns = len / lead;
  const pts: THREE.Vector3[] = [];
  const n = Math.ceil(turns * 18);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(-len / 2 + t * len, Math.cos(a) * r, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, tube, 6, false);
}
