# 490 배의 조타 장치(평면도) — 손잡이로 드럼 축을 돌리면 드럼에 반대로 감긴 밧줄의 한쪽은 감기고 다른 쪽은 같은 길이만큼 풀린다.
# 두 가닥은 안내 도르래 둘(위·아래)을 돌아 키 손잡이(틸러) 끝 양옆에 매여 있어, 감기는 쪽으로 키 손잡이 끝이 끌려가고 키는 반대로 꺾인다.
# 설계표: docs/mm507-sheets/490.md (평면도 → 바닥 틀에 눕힘, 드럼 축 가로, 도르래·키 축 세로, ψ ±100° 에 φ ±15°, 줄 합 늘어남 0.84%)
# 평면도이므로 11×15 틀을 책상에 눕혀 갑판으로 삼는다. 안내 도르래(901 작은 것 2)와 키 축은 틀 구멍에 세운 축, 드럼 축은 가로로 눕힌 축.
# 드럼 축은 틀 위에 가로지른 11칸 빔 둘 위의 직각 이음 3칸(빨강)의 가운데 핀 구멍을 지난다(둥근 구멍이라 축이 돈다).
# 틀 구멍(Studio 자료 39790): 눕힌 11×15 틀은 네 변 홀수 번만 위아래로 뚫린 구멍, 짝수 번은 옆 구멍이다.
# 그래서 들보는 긴 변 3번·9번(u 16·64), 안내 도르래 축은 긴 변 7번, 키 축은 오른쪽 짧은 변 5·7번에 핀으로 얹은 3칸 빔(키 받침)의 가운데 구멍(v 40).
# 직각 이음(42003)은 한 끝이 십자 구멍(2칸 축에 끼움), 가운데와 다른 끝이 핀 구멍이다(L.holes 로 확인).
# 새로 뽑는 부품: 490-drum(줄 감는 드럼, 바닥 폭 6.6 mm, 45° 턱, 십자 구멍) 1개 — 901 은 홈 바닥 폭이 0.4 mm 라 두 바퀴 감은 줄이 겹쳐 쌓여
# 감기는 반지름이 바뀐다(감는 길이 ≠ 푸는 길이).
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 490
NAME = "배의 조타 장치"

# ═════════════ 끈 도구(016 과 같음) ═════════════
ROPE_R = 0.5


def tangent(c1, r1, s1, c2, r2, s2):
    rho1, rho2 = s1 * r1, s2 * r2
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    L = math.hypot(dx, dy)
    th = math.atan2(dy, dx) + math.acos(max(-1.0, min(1.0, (rho2 - rho1) / L)))
    n = (math.cos(th), math.sin(th))
    return (c1[0] - rho1 * n[0], c1[1] - rho1 * n[1]), (c2[0] - rho2 * n[0], c2[1] - rho2 * n[1])


def rope(elems):
    """elems: [(x, y, r, s, 이름)] — 처음·끝은 점(r=0). dict(L, segs, arcs, pts)"""
    segs, arcs, pts, L, tps = [], [], [], 0.0, []
    for a, b in zip(elems[:-1], elems[1:]):
        p, q = tangent(a[:2], a[2], a[3], b[:2], b[2], b[3])
        segs.append((p, q, a[4], b[4]))
        tps.append((p, q))
        L += math.dist(p, q)
    for i in range(len(segs)):
        if i > 0:
            e = elems[i]
            if e[2] > 0:
                q0, p1 = tps[i - 1][1], tps[i][0]
                a0 = math.atan2(q0[1] - e[1], q0[0] - e[0])
                a1 = math.atan2(p1[1] - e[1], p1[0] - e[0])
                d = (a1 - a0) % (2 * math.pi) if e[3] > 0 else (a0 - a1) % (2 * math.pi)
                arcs.append((e[4], math.degrees(d)))
                L += e[2] * d
                n = max(2, int(d / 0.12))
                for k in range(n + 1):
                    ang = a0 + e[3] * d * k / n
                    pts.append((e[0] + e[2] * math.cos(ang), e[1] + e[2] * math.sin(ang)))
        pts += [tps[i][0], tps[i][1]]
    return dict(L=L, segs=segs, arcs=arcs, pts=pts)


def seg_dist(p, q, c):
    vx, vy = q[0] - p[0], q[1] - p[1]
    t = max(0.0, min(1.0, ((c[0] - p[0]) * vx + (c[1] - p[1]) * vy) / (vx * vx + vy * vy + 1e-12)))
    return math.hypot(p[0] + t * vx - c[0], p[1] + t * vy - c[1])


def bisect(fn, lo, hi, it=60):
    flo = fn(lo)
    for _ in range(it):
        m = (lo + hi) / 2
        fm = fn(m)
        if (fm > 0) == (flo > 0):
            lo, flo = m, fm
        else:
            hi = m
    return (lo + hi) / 2


# ═════════════ 글 도구 ═════════════
def tw(s, size=11):
    return sum(size * (1.0 if ord(c) > 0x2000 else 0.56) for c in s)


def wrap(s, px, size=11):
    lines, cur = [], ""
    for w in s.split(" "):
        t = (cur + " " + w) if cur else w
        if tw(t, size) > px and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


def para(f, x, y, items, px, gap=5):
    for s in items:
        for i, ln in enumerate(wrap(s, px)):
            f.text(x + (0 if i == 0 else 8), y, ln, "s", "start", px=True)
            y += 16
        y += gap
    return y


# ═════════════ 치수(위에서 본 u·v, 높이 z — 틀이 책상에 누운 갑판, 윗면 z 7.8) ═════════════
FT = T                                     # 틀 두께
CB_U = (2 * STUD, 8 * STUD)                # 가로지른 11칸 빔 둘: 틀 긴 변 3번·9번 구멍(u 16·64, 위아래로 뚫린 구멍)
CB_TOP = FT + T                            # 15.6
BLK_V = 4 * STUD                           # 직각 이음 끝 십자 구멍의 세로축 v 32(빔 5번 구멍)
SH_V = 5 * STUD                            # 드럼 축 v 40(직각 이음 가운데 핀 구멍, 들보 6번 위)
AX_Z = CB_TOP + T / 2                      # 드럼 축 높이 19.5
# 드럼(출력)
DR_H, DR_LIP, DR_DEP = 2 * T, 2.0, 2.5
DR_CORE = 11.7
DR_OUT = DR_CORE + DR_DEP                  # 10.2
DR_W = DR_H - 2 * DR_LIP - 2 * DR_DEP      # 바닥 폭 6.6
RD = DR_CORE + ROPE_R                      # 줄 가운데 반지름 8.2
ZRP = AX_Z + RD                            # 줄 면 높이 27.7(드럼 꼭대기에서 줄이 수평으로 떠남)
# 드럼 축(8칸) 위 차례: u 4.3 부터
SH_U0 = 4.0                                # 레고는 실제 두께 8 로 셈(팔·이음 8, 드럼만 출력 15.6) — 두 직각 이음 가운데가 u 16·64
STACK_U = [("손잡이 팔(2칸 빔)", STUD), ("직각 이음 1", STUD), ("부시", 8.0), ("반 부시", 4.0), ("드럼", DR_H), ("반 부시", 4.0), ("틈", 0.4),
           ("부시 2", 8.0), ("직각 이음 2", STUD)]
SH_LEN = 8 * STUD                          # 8칸 축


def stack_at(name):
    u = SH_U0
    for nm, w in STACK_U:
        if nm == name:
            return u, u + w
        u += w
    return u, u


DRUM_U = stack_at("드럼")
FLOOR_U = (DRUM_U[0] + DR_LIP + DR_DEP, DRUM_U[1] - DR_LIP - DR_DEP)
TURNS = 2
U_UP = sum(FLOOR_U) / 2 + TURNS / 2        # 위(+v) 가닥이 드럼을 떠나는 u 40.8
U_DN = sum(FLOOR_U) / 2 - TURNS / 2        # 아래(−v) 가닥 38.8
# 안내 도르래(901 작은 것), 키 축, 키 손잡이(11칸 빔)
RP = CM.PUL_R["small"] - CM.PUL_DEPTH + ROPE_R   # 6.8
A = (6 * STUD, 10 * STUD)                  # 위 도르래(48, 80) 틀 긴 변 7번
B = (6 * STUD, 0.0)                        # 아래 도르래(48, 0)
H = (14 * STUD, SH_V)                      # 키 축(112, 40): 짧은 변 6번은 옆 구멍이라 5·7번에 핀으로 얹은 3칸 빔(키 받침)의 가운데 구멍
KEY_PINS = (4 * STUD, 6 * STUD)            # 키 받침 3칸 빔을 꽂는 오른쪽 짧은 변 5·7번(v 32·48)
TILL_HOLE = 8                              # 키 손잡이 11칸 빔 8번 구멍이 키 축
TL = STUD * (TILL_HOLE - 1)                # 56: 1번 구멍(매듭)까지
SIDE = 3.6                                 # 매듭: 빔 옆면
PZ = (FT + 20.0, FT + 20.0 + T)            # 도르래·키 손잡이 높이 27.8~35.6(부시 2 + 반 부시 위)
PSI_MAX = 67.0


def knots(phi):
    """키 손잡이 각 phi(°, 반시계 +) → (위 매듭, 아래 매듭, 1번 구멍)"""
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    tip = (H[0] - TL * c, H[1] - TL * s)
    n = (-s, c)
    return (tip[0] + SIDE * n[0], tip[1] + SIDE * n[1]), (tip[0] - SIDE * n[0], tip[1] - SIDE * n[1]), tip


def ropes(phi):
    ku, kd, _ = knots(phi)
    ru = rope([(U_UP, SH_V, 0, 1, "드럼 위"), (A[0], A[1], RP, -1, "A"), (ku[0], ku[1], 0, 1, "위 매듭")])
    rd = rope([(U_DN, SH_V, 0, 1, "드럼 아래"), (B[0], B[1], RP, 1, "B"), (kd[0], kd[1], 0, 1, "아래 매듭")])
    return ru, rd


R0U, R0D = ropes(0.0)
D0 = R0D["L"] - R0U["L"]
S0 = R0D["L"] + R0U["L"]


@lru_cache(None)
def phi_of(psi):
    """손잡이 각 psi(°, + 면 위 가닥을 감음) → 키 손잡이 각. 감는 길이 = 푸는 길이 = RD·psi 로 차이식을 푼다"""
    want = 2 * RD * math.radians(psi)
    def f(phi):
        ru, rd = ropes(phi)
        return (rd["L"] - ru["L"]) - D0 - want
    return bisect(f, -40.0, 40.0)


def excess(psi):
    ru, rd = ropes(phi_of(psi))
    return ru["L"] + rd["L"] - S0


def drum_profile():
    a, d, w = DR_LIP, DR_DEP, DR_W
    R = DR_OUT
    return Polygon([(0, 0), (R, 0), (R, a), (R - d, a + d), (R - d, a + d + w), (R, DR_H - a), (R, DR_H), (0, DR_H)])


def drum():
    body = CM.cross_section(drum_profile()).revolve(160)
    return body - CM.prism(P.cross_hole(), -1, DR_H + 1)


def drum_plan():
    return Point(0, 0).buffer(DR_CORE, 128).difference(P.cross_hole())


PARTS = [dict(file="490-drum.stl", label="줄 감는 드럼(바닥 폭 6.6, 십자 구멍)", count=1, make=drum, probe=None)]


# ═════════════ 조립 자리(3D, 단계 그림·겹침 검사) ═════════════
# 3D: x = u(오른쪽), y = v(뒤), z 위. 레고는 실제 두께 8 mm 로: 틀 윗면 z 0(밑면 −8 = 책상), 들보 0~8, 직각 이음 8~16(드럼 축 z 12),
# 도르래·키 받침 쪽: 부시 0~8·8~16(키는 3칸 빔 0~8 + 부시 8~16), 반 부시 16~20, 도르래·키 손잡이 20~28, 반 부시 28~32.
import holes as HOL      # H 는 키 축 자리라 다른 이름으로

FRAME = HOL.Frame("frame11x15", at=(14 * STUD, 0.0, -4.0), i="+y", j="-x")   # 눕힌 11×15 틀, 긴 변이 x, 아랫변 1번 = (0, 0)
Z3_AX = STUD + STUD / 2          # 드럼 축 높이 12
Z3_P = (20.0, 20.0 + T)          # 도르래·키 손잡이
SH3 = (SH_U0, SH_U0 + SH_LEN)    # 8칸 축 x 4 ~ 68
PUL_STACK = [("bush", 0.0, 8.0), ("bush", 8.0, 16.0), ("half_bush", 16.0, 20.0), ("half_bush", 28.0, 32.0)]
KEY_STACK = [("bush", 8.0, 16.0), ("half_bush", 16.0, 20.0), ("half_bush", 28.0, 32.0)]
AX5_Z = (-STUD, 4 * STUD)        # 도르래 축(5칸): 틀 밑면 ~ 위 반 부시
AX4_Z = (0.0, 4 * STUD)          # 키 축(4칸): 키 받침 밑면(틀 윗면) ~ 위 반 부시
ARM_U = stack_at("손잡이 팔(2칸 빔)")


@lru_cache(None)
def _stl(name):
    import os
    import numpy as _np
    import trimesh
    import manifold3d as mf
    m = trimesh.load(os.path.join(STL_DIR, name))
    return mf.Manifold(mf.Mesh(vert_properties=_np.asarray(m.vertices, dtype=_np.float32), tri_verts=_np.asarray(m.faces, dtype=_np.uint32)))


def drum3d():
    """드럼: 제 축(z) → x, u 31.9 부터"""
    return drum().transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]], (DRUM_U[0], SH_V, Z3_AX)))


def pulley3d(c):
    """901 작은 도르래(평면 z 0~7.8)를 축 c 의 높이 20~27.8 에"""
    try:
        m = _stl("901-pulley-small.stl")
    except Exception:
        m = CM.prism(CM.pulley_plan("small"), 0, T)
    return m.translate((c[0], c[1], Z3_P[0]))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    out = []
    for u in CB_U:
        out += [(f"들보 핀 u{u:.0f} 앞", (u, 0.0), "z"), (f"들보 핀 u{u:.0f} 뒤", (u, 80.0), "z")]
    out += [("도르래 축 A", A, "z"), ("도르래 축 B", B, "z")]
    out += [(f"키 받침 핀 v{v:.0f}", (H[0], v), "z") for v in KEY_PINS]
    return out


def solids3d():
    import solids as SD

    def beam_y(n, x, y0, z0, z1):
        m = SD.box((x - 3.6, y0 - 3.6, z0), (x + 3.6, y0 + (n - 1) * STUD + 3.6, z1))
        for k in range(n):
            m = m - SD.cylinder((x, y0 + k * STUD, z0 - 1), (x, y0 + k * STUD, z1 + 1), 2.45)
        return m

    def perp(x):
        m = SD.box((x - 4.0, SH_V - 11.6, STUD), (x + 4.0, SH_V + 11.6, 2 * STUD))    # 42003: 길이 ±11.6, 폭 8
        m = m - SD.cylinder((x, BLK_V, STUD - 1), (x, BLK_V, 2 * STUD + 1), 2.45)
        for v in (SH_V, SH_V + STUD):
            m = m - SD.cylinder((x - 5, v, Z3_AX), (x + 5, v, Z3_AX), 2.45)
        return m

    out = [("틀", SD.frame(FRAME)), ("드럼 축", SD.axle((SH3[0], SH_V, Z3_AX), (SH3[1], SH_V, Z3_AX))), ("드럼", drum3d())]
    for u in CB_U:
        out += [(f"들보 u{u:.0f}", beam_y(11, u, 0.0, 0.0, STUD)), (f"직각 이음 u{u:.0f}", perp(u)),
                (f"2칸 축 u{u:.0f}", SD.axle((u, BLK_V, 0.0), (u, BLK_V, 2 * STUD)))]
        out += [(f"들보 핀 u{u:.0f} v{v:.0f}", SD.cylinder((u, v, -T), (u, v, T), 2.4)) for v in (0.0, 80.0)]
    for nm in ("부시", "반 부시", "부시 2"):
        a, b = stack_at(nm)
        out.append((f"드럼 축 {nm}", SD.tube((a, SH_V, Z3_AX), (b, SH_V, Z3_AX), 3.6)))
    a = DRUM_U[1]
    out.append(("드럼 축 반 부시 2", SD.tube((a, SH_V, Z3_AX), (a + 4.0, SH_V, Z3_AX), 3.6)))
    arm = SD.box((ARM_U[0], SH_V - 3.6, Z3_AX - 3.6), (ARM_U[1], SH_V + 3.6, Z3_AX + STUD + 3.6))
    out.append(("손잡이 팔", arm - SD.cylinder((ARM_U[0] - 1, SH_V, Z3_AX + STUD), (ARM_U[1] + 1, SH_V, Z3_AX + STUD), 2.45)))
    out.append(("손잡이 3칸 핀", SD.cylinder((ARM_U[1] - 3 * STUD, SH_V, Z3_AX + STUD), (ARM_U[1], SH_V, Z3_AX + STUD), 2.4)))
    for nm, c in (("A", A), ("B", B)):
        out += [(f"도르래 축 {nm}", SD.axle((c[0], c[1], AX5_Z[0]), (c[0], c[1], AX5_Z[1]))), (f"도르래 {nm}", pulley3d(c))]
        out += [(f"도르래 {nm} {k} z{z0:.0f}", SD.tube((c[0], c[1], z0), (c[0], c[1], z1), 3.6)) for k, z0, z1 in PUL_STACK]
    out += [("키 받침 3칸 빔", beam_y(3, H[0], KEY_PINS[0], 0.0, STUD)), ("키 축", SD.axle((H[0], H[1], AX4_Z[0]), (H[0], H[1], AX4_Z[1])))]
    out += [(f"키 받침 핀 v{v:.0f}", SD.cylinder((H[0], v, -T), (H[0], v, T), 2.4)) for v in KEY_PINS]
    out += [(f"키 축 {k} z{z0:.0f}", SD.tube((H[0], H[1], z0), (H[0], H[1], z1), 3.6)) for k, z0, z1 in KEY_STACK]
    till = SD.box((H[0] - TL - 3.6, H[1] - 3.6, Z3_P[0]), (H[0] + 3 * STUD + 3.6, H[1] + 3.6, Z3_P[0] + STUD))
    for k in range(11):
        x = H[0] - TL + k * STUD
        till = till - SD.cylinder((x, H[1], Z3_P[0] - 1), (x, H[1], Z3_P[0] + STUD + 1), 2.45)
    out.append(("키 손잡이", till))
    return out


ALLOWED3D = {("드럼 축", "드럼"), ("드럼 축", "손잡이 팔"), ("도르래 축 A", "도르래 A"), ("도르래 축 B", "도르래 B")}   # 축이 제 십자 구멍에


def overlaps3d():
    import solids as SD
    sol = solids3d()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED3D or (b, a) in ALLOWED3D:
                continue
            v, hit = SD.overlap(ma, mb)
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)

GUIDE = dict(
    principle="손잡이로 드럼 축을 돌리면 드럼 꼭대기에서 양쪽으로 떠나는 밧줄 가운데 한쪽은 감기고 다른 쪽은 같은 길이만큼 풀려요. "
              "두 가닥은 안내 도르래를 돌아 키 손잡이 끝 양옆에 매여 있어서, 감기는 쪽으로 키 손잡이 끝이 끌려가요. 키는 키 축 건너편이라 반대쪽으로 꺾여요. 거꾸로 돌리면 모두 거꾸로예요.",
    lego=[("frame11x15", 1, "갑판(책상에 눕힘)"), ("beam11", 3, "드럼 받침 들보 2 + 키 손잡이 1"), ("pin", 6, "들보 고정 4 · 키 받침 2"),
          ("beam3_yellow", 1, "키 받침"), ("perp_red22", 2, "드럼 축 받침"), ("axle2", 2, "직각 이음 세로축"), ("axle8", 1, "드럼 축"),
          ("axle5", 2, "도르래 축"), ("axle4", 1, "키 축"), ("bush", 7, "띄우개"), ("half_bush", 8, "축 끝·띄우개"),
          ("beam2", 1, "손잡이 팔"), ("pin3", 1, "손잡이")],
    buy=[("끈(지름 약 1 mm)", "45 cm")],
    steps=[
        "11×15 틀(하늘색)을 책상에 눕혀 갑판으로 써요(긴 변이 좌우). 네 변 모두 홀수 번 구멍만 위아래로 뚫려 있어요. 11칸 빔(자홍) 두 개를 틀 위에 앞뒤로 가로질러 긴 변 3번·9번 구멍에 대고 양 끝을 핀으로 고정해요.",
        "드럼 축 받침: 두 들보의 5번 구멍(앞에서 다섯째)에 2칸 축(빨강)을 세워 꽂고, 직각 이음 3칸(빨강)의 끝 십자 구멍을 그 위에 끼워요. 이음이 뒤로 뻗어 가운데 핀 구멍이 들보 6번 구멍 위에 오고 좌우로 뚫려 있게 해요.",
        "드럼 축(8칸): 2칸 빔(손잡이 팔) → 왼쪽 직각 이음 → 부시 → 반 부시 → 드럼(출력) → 반 부시 → 부시 → 오른쪽 직각 이음. 손잡이 팔 둥근 구멍에 3칸 핀 = 손잡이.",
        "안내 도르래: 긴 변 7번 구멍(앞·뒤)에 5칸 축을 세워 부시 2 → 반 부시 → 901 작은 도르래 → 반 부시. 키 축: 오른쪽 짧은 변 5번·7번에 핀으로 3칸 빔(노랑, 키 받침)을 얹고, 그 가운데 구멍에 4칸 축을 세워 부시 → 반 부시 → 11칸 빔(키 손잡이)의 8번 구멍 → 반 부시. 빔 1~7번이 왼쪽(드럼 쪽), 9~11번이 키 쪽이에요.",
        "끈 가운데를 드럼에 두 바퀴 감고(한 끝은 드럼 꼭대기에서 뒤로, 다른 끝은 앞으로 떠나게), 뒤 끝은 위 도르래 왼쪽 → 바깥 → 오른쪽으로 돌려 키 손잡이 1번 구멍 뒤쪽 옆에, 앞 끝은 아래 도르래를 같은 식으로 돌려 1번 구멍 앞쪽 옆에 팽팽하게 매요. 손잡이를 돌려 키 손잡이가 움직이는 것을 봐요.",
    ],
    ask=["손잡이를 한쪽으로 돌릴 때 위 가닥과 아래 가닥은 각각 감길까요, 풀릴까요? 길이는 얼마나 달라질까요?",
         "드럼을 더 굵게 하면 손잡이 한 바퀴에 키가 더 많이 꺾일까요, 적게 꺾일까요? 어느 쪽이 키를 돌리기 쉬울까요?"],
    note="드럼은 축 방향으로 세워서 뽑아요(턱 아래가 45° 라 지지대 없이). 901 작은 도르래 2개는 공용 부품.",
    common=["901"],
    simplify=["위에서 본 평면도라서 틀을 책상에 눕혀 갑판으로 썼어요. 그래서 드럼 축은 가로, 도르래와 키 축은 세로로 서 있어요(책 그대로).",
              "판화의 큰 손잡이 바퀴 대신 2칸 빔 손잡이 팔을 달았어요(드럼 축이 갑판 위 19.5 mm 라 큰 바퀴는 책상에 닿아요).", "책은 손잡이 바퀴 ±100° 에 키 ±15° 인데, 여기서는 드럼이 조금 굵어(줄 반지름 12.2 mm) 손잡이 ±67° 에 키 ±15° 예요.",
              "키는 실제로는 갑판 밑 물속에 있어요. 여기서는 키 손잡이 빔이 키 축 건너편(9~11번 구멍)으로 이어진 부분이 키가 향하는 쪽을 보여 줘요.",
              "책은 드럼에 밧줄을 4~5 바퀴 감지만 여기서는 두 바퀴 감았어요. 가닥이 떠나는 자리가 2 mm 떨어져 아래 가닥이 드럼에 조금 비스듬히 들어가요(아래 검사 숫자).",
              "키 손잡이 끝이 원을 그려 두 가닥 길이의 합이 조금 늘어나요(책과 같은 까닭). 도르래와 매듭 자리를 골라 0.3% 안으로 줄였어요."],
)


# ═════════════ 그림 ═════════════
ROPE_COL = "#6b4f2a"


def plan(f, psi, title, tags=True):
    phi = phi_of(psi)
    fr, bot, left, right, top = frame(15, 11, 0, 0)
    f.lego(fr, "frame11x15", 0.35, 0.8)
    if tags:
        hole_numbers(f, bot, dy=-9, every=1)
        hole_numbers(f, right, dx=9, dy=-1.5, every=1)
    for u in CB_U:
        g, pts = beam(11, u, 0, 90)
        f.lego(g, "beam11", 0.75)
        for v in (0, 80):
            f.pin(u, v, "pin")
        g2, _ = beam(3, u, BLK_V, 90)
        f.lego(g2.buffer(0.01), "perp_red22", 0.9)
        f.axle(u, BLK_V, 0, key="axle2")
    # 드럼 축
    f.lego(box(SH_U0, SH_V - 1.2, SH_U0 + SH_LEN, SH_V + 1.2), "axle8", 0.8, 0.7)
    for nm in ("부시", "반 부시"):
        u0, u1 = stack_at(nm)
        f.lego(box(u0, SH_V - 3.6, u1, SH_V + 3.6), "bush" if nm == "부시" else "half_bush", 0.9, 0.8)
    u1b = DRUM_U[1]
    f.lego(box(u1b, SH_V - 3.6, u1b + 4, SH_V + 3.6), "half_bush", 0.9, 0.8)
    a2, b2 = stack_at("부시 2")
    f.lego(box(a2, SH_V - 3.6, b2, SH_V + 3.6), "bush", 0.9, 0.8)
    gk, _ = beam(3, H[0], KEY_PINS[0], 90)
    f.lego(gk, "beam3_yellow", 0.85)
    for v in KEY_PINS:
        f.pin(H[0], v, "pin")
    f.printed(box(DRUM_U[0], SH_V - DR_OUT, DRUM_U[1], SH_V + DR_OUT), 0.95)
    f.path(box(FLOOR_U[0], SH_V - DR_CORE, FLOOR_U[1], SH_V + DR_CORE), "#fde7d1", LC.PRINT_STROKE, 0.6)
    for k in range(TURNS + 1):
        x = U_DN + k * (U_UP - U_DN) / TURNS
        f.line(x - 0.5, SH_V - DR_CORE, x + 0.5, SH_V + DR_CORE, "dim", extra=f' style="stroke:{ROPE_COL};stroke-width:1.6"')
    u0, u1 = stack_at("손잡이 팔(2칸 빔)")
    a = math.radians(psi)
    f.lego(box(u0, SH_V - 3.6, u1, SH_V + 3.6 + STUD * abs(math.cos(a))), "beam2", 0.85, 0.8)
    f.pin((u0 + u1) / 2 - 4, SH_V + STUD * math.cos(a), "pin3")
    # 도르래
    for c in (A, B):
        g = Point(*c).buffer(CM.PUL_R["small"], 64).difference(mv(CM.pulley_holes("small"), *c))
        f.printed(g, 0.95)
        f.axle(c[0], c[1], 0, key="axle5")
    # 키 손잡이
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    g, pts = beam(11, H[0] - TL * c, H[1] - TL * s, phi)
    f.lego(g, "beam11", 0.9)
    f.axle(H[0], H[1], phi, key="axle5")
    aft = pts[TILL_HOLE:]
    f.path(LineString([pts[TILL_HOLE - 1], aft[-1]]).buffer(2.0), "#dc2626", "#7f1d1d", 0.6, 0.55)
    ru, rd = ropes(phi)
    f.polyline(ru["pts"], ROPE_COL, 1.7)
    f.polyline(rd["pts"], ROPE_COL, 1.7)
    if tags:
        f.label(DRUM_U[0] + 2, SH_V + DR_OUT, DRUM_U[0] - 6, SH_V + 26, "드럼(출력)", "end")
        f.label(u0 + 2, SH_V - 3, u0 - 8, SH_V - 22, "손잡이", "end")
        f.label(A[0] + 5, A[1] + 5, A[0] + 14, A[1] + 16, "위 안내 도르래", "start")
        f.label(B[0] + 5, B[1] - 5, B[0] + 14, B[1] - 16, "아래 안내 도르래", "start")
        f.label(aft[-1][0], aft[-1][1], aft[-1][0] - 4, aft[-1][1] - 30, "키 쪽", "start")
        f.label(pts[4][0], pts[4][1] + 3, pts[4][0] - 4, pts[4][1] + 24, "키 손잡이", "start")
    X, _ = f.xy(56, 0)
    f.text(X, f.oy + f.s * 22, title, "t", px=True)
    return phi


def elevation(f, title):
    """앞(아래 도르래 쪽)에서 본 높이: 가로 = u, 세로 = z(책상 0)"""
    f.lego(box(-3.6, 0, 115.6, FT), "frame11x15", 0.4, 0.8)
    f.text(-6, FT / 2 - 1.5, "틀(갑판)", "s", "end")
    for u in CB_U:
        f.lego(box(u - 3.6, FT, u + 3.6, CB_TOP), "beam11", 0.8, 0.8)
        f.lego(box(u - 3.6, CB_TOP, u + 3.6, CB_TOP + T), "perp_red22", 0.9, 0.8)
    f.lego(box(SH_U0, AX_Z - 1.2, SH_U0 + SH_LEN, AX_Z + 1.2), "axle8", 0.7, 0.7)
    prof = drum_profile()
    for sgn in (1, -1):
        g = Polygon([(DRUM_U[0] + y, AX_Z + sgn * x) for x, y in prof.exterior.coords])
        f.printed(g.buffer(0), 0.95)
    u0, u1 = stack_at("손잡이 팔(2칸 빔)")
    f.lego(box(u0, AX_Z - 3.6, u1, AX_Z + STUD + 3.6), "beam2", 0.85, 0.8)
    f.text((u0 + u1) / 2, AX_Z + STUD + 7, "손잡이", "s")
    for nm in ("부시", "반 부시"):
        a, b = stack_at(nm)
        f.lego(box(a, AX_Z - 3.6, b, AX_Z + 3.6), "bush" if nm == "부시" else "half_bush", 0.9, 0.8)
    f.lego(box(DRUM_U[1], AX_Z - 3.6, DRUM_U[1] + 4, AX_Z + 3.6), "half_bush", 0.9, 0.8)
    a2, b2 = stack_at("부시 2")
    f.lego(box(a2, AX_Z - 3.6, b2, AX_Z + 3.6), "bush", 0.9, 0.8)
    f.lego(box(H[0] - TL - 3.6, PZ[0], H[0] + 3 * STUD + 3.6, PZ[1]), "beam11", 0.6, 0.8)
    f.printed(box(B[0] - 8, PZ[0], B[0] + 8, PZ[1]), 0.9)
    f.lego(box(B[0] - 1.2, 0, B[0] + 1.2, 40), "axle5", 0.6, 0.6)
    for z0, w, k in ((FT, 8, "bush"), (FT + 8, 8, "bush"), (FT + 16, 4, "half_bush"), (PZ[1], 4, "half_bush")):
        f.lego(box(B[0] - 3.6, z0, B[0] + 3.6, z0 + w), k, 0.9, 0.8)
        f.lego(box(H[0] - 3.6, z0, H[0] + 3.6, z0 + w), "beam3_yellow" if z0 == FT else k, 0.9, 0.8)
    f.lego(box(H[0] - 1.2, FT, H[0] + 1.2, FT + 32), "axle4", 0.6, 0.6)
    f.text(H[0] + 6, FT + 3, "키 받침(3칸 빔)", "s", "start")
    f.line(U_DN, ZRP, B[0] + 30, ZRP, "dim", extra=f' style="stroke:{ROPE_COL};stroke-width:1.6"')
    f.text(B[0] + 32, ZRP - 1.5, f"줄 면 {ZRP:.1f}", "s", "start")
    f.text(sum(DRUM_U) / 2, -7, f"드럼 축 높이 {AX_Z:.1f}", "s")
    X, _ = f.xy(56, 0)
    f.text(X, f.oy + f.s * 16, title, "t", px=True)


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    f = Fig(900, 600)
    f.text(20, 32, "490 배의 조타 장치 — 출력 드럼과 높이 맞춤(앞에서 본 모습)", "h", "start", px=True)
    f.at(110, 210, 3.6)
    f.printed(drum_plan())
    f.path(Point(0, 0).buffer(DR_OUT, 96), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.dimension(-DR_OUT, -14, DR_OUT, -14, f"턱 Ø{2 * DR_OUT:.1f}", (0, 14))
    f.text(0, 16, f"바닥 Ø{2 * DR_CORE:.1f}", "s")
    f.at(250, 190, 3.6)
    g = drum_profile()
    f.printed(Polygon([(x, y) for x, y in g.exterior.coords]), 0.95)
    f.printed(Polygon([(-x, y) for x, y in g.exterior.coords]), 0.95)
    f.dimension(DR_OUT + 4, 0, DR_OUT + 4, DR_H, f"{DR_H:.1f}", (24, 4))
    f.dimension(-DR_CORE + 0.5, DR_LIP + DR_DEP, -DR_CORE + 0.5, DR_LIP + DR_DEP + DR_W, f"바닥 폭 {DR_W:.1f}", (-44, 4))
    f.text(0, -8, "옆 단면(세워 뽑기, 턱 45°)", "s")
    f.at(90, 470, 3.3)
    elevation(f, "앞에서 본 높이(아래 도르래·키 축 쪽)")
    para(f, 520, 80, [
        "드럼 꼭대기 높이 = 줄 면 높이: 드럼 축 " + f"{AX_Z:.1f} + 줄 반지름 {RD:.1f} = {ZRP:.1f} mm, 도르래 홈과 키 손잡이 가운데도 {(PZ[0] + PZ[1]) / 2:.1f} mm 라 모든 줄이 한 수평면에 있어요.",
        "901 작은 도르래는 홈 바닥 폭이 0.4 mm 라 두 바퀴를 감으면 줄이 겹쳐 반지름이 바뀌어요. 그래서 바닥 폭 6.6 mm 드럼을 따로 뽑아요.",
        "키 각: " + rows["손잡이 각 → 키 각"][2] + ".",
        "줄 길이 합: " + rows["두 가닥 길이의 합(늘어남)"][2] + ".",
    ], 360)
    out.append(f.save("490-parts.svg", "490 배의 조타 장치 드럼과 높이"))

    f = Fig(940, 900)
    f.text(20, 32, "490 조립 — 위에서 본 모습(틀을 책상에 눕힘). 왼쪽: 손잡이 −67°, 오른쪽: +67°", "h", "start", px=True)
    f.at(75, 400, 2.75)
    plan(f, -PSI_MAX, f"손잡이 −{PSI_MAX:.0f}° → 키 손잡이 {phi_of(-PSI_MAX):+.1f}°")
    f.at(505, 400, 2.75)
    plan(f, PSI_MAX, f"손잡이 +{PSI_MAX:.0f}° → 키 손잡이 {phi_of(PSI_MAX):+.1f}°", tags=False)
    y = para(f, 20, 510, [
        "숫자는 틀 구멍 번호(아래 긴 변 1~15, 오른쪽 짧은 변 1~11)예요. 홀수 번만 위아래로 뚫린 구멍이라 들보는 긴 변 3번·9번, 안내 도르래는 긴 변 7번(앞·뒤), 키 축은 짧은 변 5·7번에 얹은 3칸 빔의 가운데 구멍.",
        f"드럼 축 받침: 들보 5번 구멍에 세운 2칸 축에 직각 이음의 끝 십자 구멍, 드럼 축은 이음의 가운데 핀 구멍(들보 6번 위, 높이 {AX_Z:.1f}).",
        "손잡이를 + 쪽으로 돌리면 위(뒤) 가닥이 감기고 아래(앞) 가닥이 풀려 키 손잡이 끝이 뒤로 끌려가요. 빨간 띠(9~11번)는 키가 향하는 쪽이에요 — 손잡이 끝과 반대로 꺾여요.",
        "끈 길이: " + rows["끈 길이"][2] + ".",
    ], 900)
    f.table(20, max(y, 620) + 6, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "줄 감는 드럼", "1개", drum_plan()), ("print", "901 작은 도르래", "2개", CM.pulley_plan("small")), ("buy", "끈", "45 cm")])
    out.append(f.save("490-assembly.svg", "490 배의 조타 장치 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    psis = [PSI_MAX * (k / 10) for k in range(-10, 11)]
    phis = [phi_of(p) for p in psis]
    exs = [excess(p) for p in psis]
    ku1, kd1, tip1 = knots(phi_of(PSI_MAX))
    ku0, _, tip0 = knots(0.0)
    sl_up = math.degrees(math.atan2(abs(A[0] - RP - U_UP), A[1] - SH_V))
    sl_dn = math.degrees(math.atan2(abs(B[0] - RP - U_DN), SH_V - B[1]))
    wraps = []
    rmin, amin = 99.0, 99.0
    for p in psis:
        ru, rd = ropes(phi_of(p))
        wraps += [ru["arcs"][0][1], rd["arcs"][0][1]]
        for r, other in ((ru, B), (rd, A)):
            for s in r["segs"]:
                rmin = min(rmin, seg_dist(s[0], s[1], other) - CM.PUL_R["small"] - ROPE_R)
                amin = min(amin, seg_dist(s[0], s[1], H) - 3.6 - ROPE_R)
    # 드럼 축 위 차례
    ax_len = sum(w for _, w in STACK_U)
    bad3, worst3, n3 = overlaps3d()
    blk_in = all(abs(u - CB_U[i]) < T / 2 + 1e-9 for i, u in enumerate((sum(stack_at("직각 이음 1")) / 2, sum(stack_at("직각 이음 2")) / 2)))
    # 높이 맞춤
    pz_mid = (PZ[0] + PZ[1]) / 2
    crank_low = AX_Z - STUD - 3.6
    drum_low = AX_Z - DR_OUT
    tiller_clear = PZ[0] - (CB_TOP + T)
    tip_sweep = min(math.dist(knots(ph)[2], (CB_U[1], BLK_V)) for ph in phis) - 3.6 - 2.4
    wall_core = DR_CORE - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    on_grid = all(abs(v / STUD - round(v / STUD)) < 1e-9 for v in (*A, *B, *H, *CB_U, BLK_V, SH_V))
    used = {k: n for k, n, *_ in GUIDE["lego"]}
    over = [k for k, n in used.items() if n > LC.LEGO[k][2]]
    L_rope = S0 + 2 * math.pi * RD * TURNS
    return [
        FRAME.check_row(inserts()),     # 세로로 꽂는 축·핀은 위아래로 뚫린 구멍(홀수 번)에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(입체, 손잡이 0° 자세)", not bad3,
         "; ".join(bad3[:6]) if bad3 else f"입체 {n3}개 짝마다 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("손잡이 각 → 키 각", abs(abs(phis[-1]) - 15) < 1.5 and all(a > b for a, b in zip(phis, phis[1:])),
         f"손잡이 ±{PSI_MAX:.0f}° 에 키 손잡이 {phis[-1]:+.1f}° / {phis[0]:+.1f}°(매듭 끝 움직임 ±{abs(tip1[1] - tip0[1]):.1f} mm), 감는 길이 = 푸는 길이 = 줄 반지름 {RD:.1f} × 각"),
        ("감기는 쪽으로 끌려감", ku1[1] > ku0[1] and phis[-1] < 0, "손잡이 + → 위 가닥 감김 → 위 매듭이 위 도르래 쪽(+v)으로 → 키 쪽(9~11번)은 −v 로 꺾임"),
        ("두 가닥 길이의 합(늘어남)", max(exs) <= 1.0 and min(exs) >= -0.2,
         f"가운데에서 0, 끝(±{PSI_MAX:.0f}°)에서 +{max(exs):.2f} mm(드럼 밖 줄 {S0:.0f} mm 의 {100 * max(exs) / S0:.2f}%) — 처음에 팽팽히 매면 끝에서 조금 더 팽팽해질 뿐 늘어지지 않음"),
        ("줄이 도르래 홈에 감긴 각", min(wraps) >= 90, f"위·아래 도르래 {min(wraps):.0f}° ~ {max(wraps):.0f}°, 도르래 홈 가운데 z {pz_mid:.1f} = 줄 면 {ZRP:.1f} → 홈 면에서 벗어난 각 0°"),
        ("가닥이 드럼에 들어가는 각", max(sl_up, sl_dn) <= 5, f"위 가닥 {sl_up:.1f}°, 아래 가닥 {sl_dn:.1f}°(두 바퀴 감아 떠나는 자리가 {U_UP - U_DN:.0f} mm 떨어짐, 드럼 턱 사이 바닥 {DR_W:.1f} mm 안)"),
        ("모든 줄이 한 수평면", abs(pz_mid - ZRP) < 1e-6, f"드럼 꼭대기 {AX_Z:.1f} + {RD:.1f} = {ZRP:.1f}, 도르래·키 손잡이 가운데 {FT:.1f} + 부시 16 + 반 부시 4 + {T / 2:.1f} = {pz_mid:.1f}"),
        ("줄이 다른 도르래·키 축에 닿지 않음", rmin >= 1.0 and amin >= 1.0, f"다른 도르래까지 {rmin:.1f} mm, 키 축(부시)까지 {amin:.1f} mm"),
        ("드럼 축 8칸 길이와 받침 자리", ax_len <= SH_LEN and blk_in, f"{' + '.join(f'{w:g}' for _, w in STACK_U)} = {ax_len:.1f} ≤ {SH_LEN:.0f}, 직각 이음 가운데가 들보 u {CB_U[0]:.0f}·{CB_U[1]:.0f} 위"),
        ("손잡이·드럼이 갑판에 닿지 않음", crank_low > FT and drum_low > 0, f"손잡이 팔 가장 낮은 곳 {crank_low:.1f} > 틀 윗면 {FT:.1f}(팔은 틀 안쪽 빈칸 위), 드럼 턱 아래 {drum_low:.1f} > 책상 0(틀 빈칸)"),
        ("키 손잡이가 드럼 받침에 닿지 않음", tiller_clear >= 3.0, f"키 손잡이 아랫면 {PZ[0]:.1f} − 직각 이음 윗면 {CB_TOP + T:.1f} = {tiller_clear:.1f} mm(키 손잡이 끝이 오른쪽 받침 위를 지나가도 닿지 않음, 2칸 축은 이음 윗면에서 끝)"),
        ("드럼 살 두께", wall_core >= 2.0 and DR_LIP >= 2.0, f"바닥 반지름 {DR_CORE:.1f} − 십자 구멍 끝 {math.hypot(P.AX_LEN / 2, P.AX_W / 2):.2f} = {wall_core:.1f} mm, 턱 테 {DR_LIP:.1f} mm, 턱 아래 45°(세워 뽑기)"),
        ("끈 길이", L_rope < 450, f"드럼 밖 {S0:.0f} + 드럼에 두 바퀴 {2 * math.pi * RD * TURNS:.0f} = {L_rope:.0f} mm + 매듭 → 45 cm"),
        ("축 자리가 레고 구멍 위", on_grid, f"도르래 A {A}·B {B}(긴 변 7번), 키 축 {H}(짧은 변 5·7번에 얹은 키 받침 3칸 빔 가운데), 들보 u {CB_U}(긴 변 3·9번), 직각 이음 십자 구멍 v {BLK_V:.0f}, 드럼 축 v {SH_V:.0f}(들보 6번 위)"),
        ("상자 수량 안", not over, ", ".join(f"{k} {n}/{LC.LEGO[k][2]}" for k, n in used.items())),
    ]
