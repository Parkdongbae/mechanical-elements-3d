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
