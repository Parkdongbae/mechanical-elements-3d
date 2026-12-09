# -*- coding: utf-8 -*-
"""겹침 검사용 레고 입체(manifold3d) — 번호 파일(items/nNNN.py)의 check() 가 복사해 쓰던 것을 한곳에.

    import holes as H, solids as S
    F = H.Frame('frame5x7')                          # 눕힌 틀 (세운 틀: H.Frame('frame5x7', at=(0, 0, 4), i='+x', j='+z'))
    S.frame(F)                                       # 실제 방향 구멍만 뚫린 틀 입체(눕힘·세움·돌림 모두 F 가 정함)
    S.cylinder((32, 16, -12), (32, 16, 28), 2.4)     # 두 끝점 사이 원기둥(축 = 반지름 2.4)
    S.axle((32, 16, -12), (32, 16, 28))              # 축(반지름 2.4) = cylinder(…, 2.4)
    S.tube((32, 16, 0), (32, 16, 8), 3.6, 2.45)      # 관(부시·반 부시·기어 어림: 바깥 r, 안 r)
    S.box((0, 0, 0), (8, 8, 8))                      # 축과 나란한 상자
    S.on_frame(F, S.cylinder(...))                   # 틀 「제 좌표」(눕힌 틀처럼 적은 것)로 만든 입체를 F 자리로 옮김

좌표는 번호 파일의 틀 좌표 mm(x 오른쪽, y 안쪽, z 위). 틀 두께는 레고 8 mm(holes.THICK) — 출력 부품 두께 7.8(parts.T)와 다르다.
"""
import numpy as np
import manifold3d as mf

import holes as H

HOLE_R = 2.45        # 틀 구멍 반지름(레고 4.8 + 틈)
RIM = H.STUD         # 틀 테두리 폭 8 mm


def _frame_of(z):
    """z 축을 방향 z 로 보내는 돌림 행렬(열 = 새 x, y, z)"""
    z = np.asarray(z, float)
    z = z / np.linalg.norm(z)
    u = np.cross(z, [1.0, 0, 0] if abs(z[0]) < 0.9 else [0, 1.0, 0])
    u /= np.linalg.norm(u)
    return np.column_stack([u, np.cross(z, u), z])


def _place(m, R, t):
    R = np.asarray(R, float)
    return m.transform([[*R[i], float(t[i])] for i in range(3)])


def cylinder(p0, p1, r, seg=48):
    """두 끝점(틀 좌표 mm) 사이 반지름 r 원기둥"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    d = p1 - p0
    L = float(np.linalg.norm(d))
    return _place(mf.Manifold.cylinder(L, r, r, seg), _frame_of(d), p0)


def axle(p0, p1, r=2.4):
    """십자 축 어림(반지름 2.4 원기둥)"""
    return cylinder(p0, p1, r, 32)


def tube(p0, p1, r_out, r_in=HOLE_R, seg=48):
    """관(부시·반 부시·기어·바퀴 어림)"""
    return cylinder(p0, p1, r_out, seg) - cylinder(p0, p1, r_in, 24)


def box(lo, hi):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    return mf.Manifold.cube(tuple(hi - lo)).translate(tuple(lo))


def on_frame(F, m):
    """틀 「제 좌표」(눕힌 기본 틀: 구멍 (0,0) = (0,0), 윗면 z 0)로 만든 입체를 F 의 자리·자세로 옮김(세운 틀용)"""
    R = np.column_stack([F.u, F.v, F.n])
    t = F.at + F.n * (H.THICK / 2)
    return _place(m, R, t)


def frame(F, holes=True, hole_r=HOLE_R):
    """holes.Frame 으로 정한 틀 입체: 네 변 테두리(폭 8, 두께 8)만, 가운데는 비어 있음.
    구멍은 holes.py 표의 실제 방향으로만 뚫는다(위아래 구멍은 두께 방향, 옆 구멍은 변 방향).
    11×15 판(panel11x15)·11×19 판(plate_big)은 가운데도 막힌 판으로 본다(가운데 구멍은 표에 없어 뚫지 않음)."""
    nx, ny, T = F.nx, F.ny, H.THICK
    s = H.STUD
    full = box((-s / 2, -s / 2, -T), ((nx - 0.5) * s, (ny - 0.5) * s, 0))
    if H.FRAMES[F.key].get('rim_only'):
        m = full
    else:
        m = full - box((s / 2, s / 2, -T - 1), ((nx - 1.5) * s, (ny - 1.5) * s, 1))
    if holes:
        cut = []
        for i in range(nx):
            for j in range(ny):
                d = H.own_dir(F.key, i, j)
                x, y = i * s, j * s
                if d == 'n':
                    cut.append(cylinder((x, y, -T - 1), (x, y, 1), hole_r, 24))
                elif d == 'i':
                    cut.append(cylinder((x - s / 2 - 1, y, -T / 2), (x + s / 2 + 1, y, -T / 2), hole_r, 24))
                elif d == 'j':
                    cut.append(cylinder((x, y - s / 2 - 1, -T / 2), (x, y + s / 2 + 1, -T / 2), hole_r, 24))
        if cut:
            m = m - mf.Manifold.batch_boolean(cut, mf.OpType.Add)
    return on_frame(F, m)


def overlap(a, b, tol=0.5):
    """두 입체가 겹친 부피 mm³(tol 넘으면 겹침으로 본다) — (부피, 겹침?)"""
    v = (a ^ b).volume()
    return v, v > tol


# ═════════════ 빔(곧은 빔·T 빔·L 빔) ═════════════
# 레고 빔: 폭 7.2(반지름 3.6 둥근 끝), 구멍 축 방향 두께 8(holes.THICK), 구멍 8 mm 마다.
# 자리는 ldraw.place 와 같은 약속: 부품 원점 at, 제 Z 축 → z_to, 제 Y 축(구멍 축) → y_to (제 X = 제 Y × 제 Z).
# 원점·구멍 자리는 steps/README.md 「부품 제 좌표」 표와 같다.
BEAM_W = 3.6         # 빔 반폭
CELLS = {            # 제 (X, Z) mm 의 구멍 자리와 팔(이어진 구멍 짝)
    'tbeam': ([(0, 0), (0, 8), (0, 16), (-8, 16), (8, 16)], [((0, 0), (0, 16)), ((-8, 16), (8, 16))]),
    'lbeam_yellow': ([(0, 0), (0, 8), (0, 16), (0, 24), (8, 24)], [((0, 0), (0, 24)), ((0, 24), (8, 24))]),
    'lbeam_white': ([(0, 0), (0, 8), (0, 16), (0, 24), (0, 32), (8, 32), (16, 32)], [((0, 0), (0, 32)), ((0, 32), (16, 32))]),
}
CELLS['tbeam_dark'] = CELLS['tbeam_yellow'] = CELLS['tbeam']
CELLS['lbeam_azure'] = CELLS['lbeam_white']


def _axes(z_to, y_to):
    ez, ey = H.vec(z_to), H.vec(y_to)
    if abs(ez @ ey) > 1e-6:
        raise ValueError('z_to 와 y_to 는 서로 직각이어야 해요')
    return np.cross(ey, ez), ey, ez


def _arm_solid(cells, arms, hole_r=HOLE_R):
    """제 좌표(X, Y, Z mm, 구멍 축 Y)의 빔 입체: 팔마다 둥근 끝 막대(두께 8) − 구멍"""
    T = H.THICK
    bars = []
    for (x0, z0), (x1, z1) in arms:
        c0 = cylinder((x0, -T / 2, z0), (x0, T / 2, z0), BEAM_W, 32)
        c1 = cylinder((x1, -T / 2, z1), (x1, T / 2, z1), BEAM_W, 32)
        bars.append(mf.Manifold.batch_hull([c0, c1]))
    m = mf.Manifold.batch_boolean(bars, mf.OpType.Add)
    cut = [cylinder((x, -T / 2 - 1, z), (x, T / 2 + 1, z), hole_r, 24) for x, z in cells]
    return m - mf.Manifold.batch_boolean(cut, mf.OpType.Add)


def _put(m, at, ex, ey, ez):
    return _place(m, np.column_stack([ex, ey, ez]), np.asarray(at, float))


def beam(p0, p1, hole='z', hole_r=HOLE_R):
    """곧은 빔 입체: 끝 구멍 가운데 p0·p1(틀 좌표 mm), 구멍 축 hole('z'·'+y'·벡터). 구멍 사이가 8 의 배수여야 함.
    예) S.beam((0, 0, 12), (32, 0, 12), hole='y')  — 앞을 보고 선 5칸 빔"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    L = float(np.linalg.norm(p1 - p0))
    n = L / H.STUD
    if abs(n - round(n)) > 1e-3:
        raise ValueError(f'beam: 끝 구멍 사이 {L:.2f} mm 가 8 의 배수가 아니에요')
    n = int(round(n))
    ez = (p1 - p0) / L
    ex, ey, ez = _axes(ez, hole)
    cells = [(0.0, k * H.STUD) for k in range(n + 1)]
    return _put(_arm_solid(cells, [((0.0, 0.0), (0.0, L))], hole_r), p0, ex, ey, ez)


def tbeam(at, z_to, y_to, hole_r=HOLE_R):
    """T 빔(60484) 입체: 원점 = 기둥 끝 구멍, 기둥 = 제 +Z(구멍 0·8·16), 가로대 = Z 16 에서 X −8·0·+8 (ldraw.place 와 같은 자리 약속)"""
    cells, arms = CELLS['tbeam']
    return _put(_arm_solid(cells, arms, hole_r), at, *_axes(z_to, y_to))


def lbeam(key, at, z_to, y_to, hole_r=HOLE_R):
    """L 빔 입체: key = 'lbeam_yellow'(32140, 2×4) / 'lbeam_white'·'lbeam_azure'(32526, 3×5).
    원점 = 긴 팔 끝 구멍(모서리 아님), 긴 팔 = 제 +Z, 짧은 팔 = 모서리에서 제 +X (ldraw.place 와 같은 자리 약속).
    32140 의 원점 구멍은 실제로 십자 구멍이지만 여기서는 둥근 구멍으로 본다(겹침 어림)."""
    cells, arms = CELLS[key]
    return _put(_arm_solid(cells, arms, hole_r), at, *_axes(z_to, y_to))


# ═════════════ 세운 틀의 발(핀 + 눕힌 빔) ═════════════
def foot(F, n, beam_n=7, k=None, side='아랫변', pin_len=16.0):
    """세운 틀 F 의 아랫변 n 번(위아래로 뚫린 옆 구멍)에 아래에서 2칸 핀을 꽂고, 틀 면에 직각으로 눕힌 beam_n 칸 빔을 끼운 발.
    k = 핀이 들어가는 빔 구멍 번호(1부터, 기본 = 가운데). 빔은 틀 앞뒤(F.n 방향)로 뻗는다.
    돌려주는 것: dict(pin=핀 입체, beam=빔 입체, ends=(빔 끝 구멍 둘), bottom=빔 밑면 z, top=빔 윗면 z)"""
    if F.hole_dir(side, n) != 'z':
        raise ValueError(f'foot: {side} {n}번은 위아래로 뚫린 구멍이 아니에요({F.hole_dir(side, n)})')
    c = np.asarray(F.hole(side, n), float)
    T = H.THICK
    top = c[2] - T / 2                       # 틀 밑면 = 빔 윗면
    zc = top - T / 2                         # 빔 두께 가운데
    k = (beam_n + 1) // 2 if k is None else k
    d = np.asarray(F.n, float)
    d = d - d[2] * np.array([0, 0, 1.0])
    d /= np.linalg.norm(d)
    q = np.array([c[0], c[1], zc])
    p0 = q - d * H.STUD * (k - 1)
    p1 = p0 + d * H.STUD * (beam_n - 1)
    pin = cylinder((c[0], c[1], c[2] + T / 2), (c[0], c[1], c[2] + T / 2 - pin_len), 2.4, 24)
    return dict(pin=pin, beam=beam(p0, p1, 'z'), ends=(p0, p1), bottom=zc - T / 2, top=top)


def _mass(m):
    """입체 → (부피, 무게 중심, 무게 중심 둘레 2차 모멘트 3×3) — 사면체 공식(scipy 없이)"""
    mm = m.to_mesh()
    V = np.asarray(mm.vert_properties, float)[:, :3]
    Fc = np.asarray(mm.tri_verts)
    a, b, c = V[Fc[:, 0]], V[Fc[:, 1]], V[Fc[:, 2]]
    det = np.einsum('ij,ij->i', a, np.cross(b, c))
    vol = det.sum() / 6
    s = a + b + c
    cen = (det[:, None] * s).sum(0) / 24 / vol
    C = (det[:, None, None] * (np.einsum('ni,nj->nij', a, a) + np.einsum('ni,nj->nij', b, b) +
                               np.einsum('ni,nj->nij', c, c) + np.einsum('ni,nj->nij', s, s))).sum(0) / 120
    return vol, cen, C - vol * np.outer(cen, cen)


def stand_check(solids, feet, margin=2.0, density=None, label='발이 받침 · 무게 중심이 발 안'):
    """세운 틀이 발로 서는지: ① 바닥에 닿는 것이 발뿐(발 밑면이 가장 낮고, 다른 입체는 그보다 tol 넘게 높음)
    ② 무게 중심(입체 부피 무게, density = {이름: g/mm³} 로 다르게 줄 수 있음)이 발 밑면들의 볼록 껍질 안에 margin mm 넘게 들어감.
    solids = [(이름, 입체)] 모든 부품(발 포함), feet = [발 입체] — 발 빔과, 밑면이 발 빔 밑면과 같은 발 핀도 넣는다
    (foot() 의 'beam'·'pin'). check() 에 바로 넣는 (이름, 통과, 설명)을 돌려줌."""
    from shapely.geometry import MultiPoint, Point
    fb = [f.bounding_box() for f in feet]
    floor = min(b[2] for b in fb)
    below = [f'{n}(z {s.bounding_box()[2]:.1f})' for n, s in solids
             if all(s is not f for f in feet) and s.bounding_box()[2] < floor + 0.2]
    pts = []
    for f in feet:
        sl = f.slice(floor + 0.3).to_polygons()
        for poly in sl:
            pts += [tuple(p) for p in poly]
    hull = MultiPoint(pts).convex_hull
    tot, mom = 0.0, np.zeros(3)
    for n, s in solids:
        v, c, _ = _mass(s)
        w = v * ((density or {}).get(n, 1.0))
        tot += w
        mom += w * c
    com = mom / tot
    inside = hull.contains(Point(com[0], com[1]))
    dist = hull.exterior.distance(Point(com[0], com[1])) * (1 if inside else -1)
    ok = not below and inside and dist >= margin
    msg = (f'바닥 z {floor:.1f}, 무게 중심 ({com[0]:.1f}, {com[1]:.1f}, {com[2]:.1f}), 발 껍질 가장자리까지 {dist:.1f} mm'
           + (f'; 발보다 낮거나 같은 것: {", ".join(below)}' if below else ''))
    return (label, ok, msg)


# ═════════════ 뒤집어 끼운 출력 부품 ↔ 설계 모양(거울 꼴 아닌지) ═════════════
def is_mirror(T):
    """자리 옮김 행렬(3×3 또는 4×4)이 거울(행렬식 < 0)이면 True — 뒤집어 놓을 때는 돌림만 써야 한다(scale(-1) 금지)"""
    T = np.asarray(T, float)
    return float(np.linalg.det(T[:3, :3])) < 0


def same_shape(a, b, tol=0.01, step=3.0):
    """입체 a(설계·출력 자세)와 b(조립 자리에 놓인 것)가 돌림+옮김만으로 같은 모양인지, 거울 꼴인지 견준다.
    무게 중심·주축을 맞춘 뒤 돌림(행렬식 +)과 거울(행렬식 −) 맞춤을 모두 해 보고, 남는 부피(대칭 차)가 가장 작은 것을 고른다
    (주축 둘이 거의 같은 둥근 부품은 남은 축 둘레로 step° 씩 돌려 봄).
    돌려주는 것: dict(ok=돌림으로 같음, mirror=거울로만 같음, proper=돌림 맞춤의 남는 부피 비율, improper=거울 맞춤의 비율, vol=(a, b) 부피).
    거울 대칭인 부품(대부분의 판)은 둘 다 0 에 가까워 ok=True, mirror=False."""
    va, ca, Ca = _mass(a)
    vb, cb, Cb = _mass(b)
    wa, Ea = np.linalg.eigh(Ca)
    wb, Eb = np.linalg.eigh(Cb)
    extra = [np.eye(3)]
    rel = np.abs(np.diff(wa)) / max(abs(wa[-1]), 1e-9)
    if (rel < 0.02).any():                  # 주축이 정해지지 않음 → 남은 축 둘레로 돌려 봄
        k = 2 if rel[0] < 0.02 else 0       # 서로 다른 축
        for t in np.arange(step, 360.0, step):
            r = np.radians(t)
            R = np.eye(3)
            i, j = [q for q in range(3) if q != k]
            R[i, i], R[i, j], R[j, i], R[j, j] = np.cos(r), -np.sin(r), np.sin(r), np.cos(r)
            extra.append(R)
    a0 = a.translate(tuple(-ca))
    best = {1: 9e18, -1: 9e18}
    for sx in (1, -1):
        for sy in (1, -1):
            for sz in (1, -1):
                D = np.diag([sx, sy, sz])
                for X in extra:
                    R = Eb @ D @ X @ Ea.T
                    sg = 1 if np.linalg.det(R) > 0 else -1
                    m = a0.transform([[*R[i], float(cb[i])] for i in range(3)])
                    v = (m - b).volume() + (b - m).volume()
                    best[sg] = min(best[sg], v)
    p, q = best[1] / max(vb, 1e-9), best[-1] / max(vb, 1e-9)
    return dict(ok=bool(p <= tol), mirror=bool(p > tol and q <= tol), proper=float(p), improper=float(q), vol=(float(va), float(vb)))
