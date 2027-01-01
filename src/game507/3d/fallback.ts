// 아직 3D 모형이 없는 부품·동력원·부하의 대신: 2D 그림을 붙인 상자. 들고 나는 축·막대·관은 실제 신호대로 움직인다.
import * as THREE from 'three';
import { mesh } from '../../models/parts/geom';
import type { Signal } from './g507';
import { B, C, grp, M, Pipe, U, V } from './kit';
import type { Ctx, Model, ModelDef, State } from './types';

function iconPanel(svg: string, w: number, h: number): THREE.Mesh {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * h) / w);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  m.map = map;
  m.userData.ownMap = true;
  const x = c.getContext('2d')!;
  x.fillStyle = '#eaf4fb';
  x.fillRect(0, 0, c.width, c.height);
  const im = new Image();
  im.onload = () => { x.drawImage(im, 12, 12, c.width - 24, c.height - 24); map.needsUpdate = true; };
  im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', `<svg width="${c.width}" height="${c.height}" `))}`;
  return mesh(new THREE.PlaneGeometry(w, h), m);
}

/** 포트 하나: 회전이면 도는 축 끝, 직선이면 미끄러지는 막대, 흐름이면 관 */
function port(g: THREE.Group, s: Signal | null, x: number, y: number, side: -1 | 1): (v: number) => void {
  if (!s || s.kind === 'none') return () => undefined;
  if (s.kind === 'rot' || s.kind === 'interm' || s.kind === 'osc') {
    const q = grp(g, x, y);
    q.add(C('z', 0.17, 0.74, M.steelD()), B(0.05, 0.14, 0.76, M.yellow(), 0, 0.09));
    if (s.axis === 'v') q.rotation.x = -Math.PI / 2;
    const e = q.clone(); e.clear(); e.add(q.children[0]!, q.children[1]!); q.removeFromParent();
    const spin = grp(); spin.add(...e.children); e.add(spin); g.add(e);
    return (v) => { spin.rotation.z = -v; };
  }
  if (s.kind === 'lin' || s.kind === 'recip') {
    const r = C('x', 0.06, 1.2, M.steel(), x - side * 0.6, y);
    g.add(r);
    return (v) => { r.position.x = x - side * 0.6 + v * U; };
  }
  const p = new Pipe(side < 0 ? [[x, y, 0], [x + 0.5, y, 0]] : [[x - 0.5, y, 0], [x, y, 0]], s.kind === 'flow' ? 'water' : s.kind === 'steam' ? 'steam' : 'heat');
  g.add(p.group);
  return (v) => p.set(v);
}

export function fallback(kind: 'parts' | 'sources' | 'loads', icon: string, outSig?: Signal | null): ModelDef {
  return {
    axisAware: true,
    build(c: Ctx): Model {
      const g = grp();
      const load = kind === 'loads';
      const src = kind === 'sources';
      const w = load ? 2.9 : src ? 1.4 : 1.7;
      const h = load ? 2.55 : src ? 1.75 : 1.7;
      const cx = load ? 0.25 + w / 2 : src ? -0.35 - w / 2 : 1;
      const cy = load ? 0.1 : 0;
      const body = B(w + 0.14, h + 0.14, 0.5, M.cream(), cx, cy);
      const face = iconPanel(icon, w, h);
      face.position.copy(V(cx, cy, 0.256));
      g.add(body, face, B(w + 0.24, 0.08, 0.6, M.tealD(), cx, cy + h / 2 + 0.1), B(w + 0.24, 0.08, 0.6, M.tealD(), cx, cy - h / 2 - 0.1));
      const o = outSig === undefined ? c.outSig : outSig;
      const pi = src ? () => undefined : port(g, c.inSig, 0, 0, -1);
      const po = load ? () => undefined : port(g, src ? c.inSig : o, src ? 0 : 2, 0, 1);
      for (const x of [cx - w * 0.35, cx + w * 0.35]) c.stand(x, cy - h / 2 - 0.1, 0, 'leg');
      return { group: g, out: [2, 0, 0], update: (_t: number, s: State) => { pi(s.in); po(src ? s.in : s.out); } };
    }
  };
}
