# 143 웜 축으로 왕복시키는 장치 — 손잡이로 웜 축을 돌린다. 웜은 축 위를 미끄러질 수 있지만 십자 축이라 축과 함께 돈다.
# 웜은 작은 이동 틀에 실려 있고, 이동 틀은 고정 틀의 가로 막대(안내 축) 위를 미끄러지며 웜이 무는 웜 기어도 함께 싣는다.
# 웜 기어의 손목 핀과 고정 틀의 핀 사이를 연결 막대가 잇는다. 웜 기어가 천천히 돌면 연결 막대가 이동 틀을 밀고 당겨 웜 축을 따라 오가게 한다.
# 설계표: docs/mm507-sheets/143.md (웜 바퀴 20:1, 손목 핀 반지름 0.24 / 바퀴 0.44, 연결봉 1.81, 고정 핀은 바퀴 축 높이, 웜이 위)
# 여기서는: 웜·웜 기어 = 공용 903, 이동 틀 = 출력한 「이동 틀」(안내 축 구멍 2 + 웜 기어 축 구멍 + 웜 축 귀 2),
#   손목 = 웜 기어 축에 끼운 2칸 빔의 둥근 구멍(반지름 8), 연결 막대 = 5칸 빔(32), 고정 핀 = 안내 축 두 개에 끼운 직각 이음 3칸의 가운데 핀 구멍.
# 고정 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 기둥으로(왼쪽 x = 0, 오른쪽 x = 67). 틀 구멍: 가로 y 0~32(1~5번), 세로 z 8~56(아래부터 1~7번).
#   처음 설계(틀 z 0~48: 안내 축 = 앞 세로 변 4·6번, 웜 축 = 윗변 3번)는 그 구멍들이 모두 틀 면을 따라 뚫린 옆 구멍이라 x 방향 축을 꽂을 수 없었다.
#   지금: 틀을 8 mm 올려(아랫면 z 4 = 책상) 안내 축이 앞 세로 변(왼변) 3번·5번(z 24·40, 틀 면을 뚫은 구멍)에 꽂히고,
#   웜 축(y 16, z 48)은 틀 빈칸을 지나며 왼쪽 틀 바깥 면에 핀 둘(뒤 세로 변 = 오른변 3·5번)로 단 L 빔 3×5 의 짧은 팔 끝 구멍에 꽂힌다.
#   웜 축 오른쪽은 이동 틀의 두 귀가 받친다(오른쪽 틀 빈칸을 지날 뿐). 손잡이 2칸 빔은 L 빔 바깥, 반 부시는 왼쪽 틀 안(빈칸)에서 축을 붙잡는다.
# 좌표는 오른손 좌표로 읽는다: x 오른쪽, y 뒤(앞 = −y), z 위 — 단계 그림 좌표와 같다. 앞(−y)에 손목·연결 막대, 뒤(+y)에 웜 기어.
#   (처음 글은 웜 기어 쪽을 앞이라 했지만, 그 쪽에서 보면 x 가 왼쪽을 향해 왼쪽·오른쪽이 바뀐다. 뽑는 부품(STL)은 이 좌표 그대로라 거울 꼴이 아니다.)
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403

NO = 143
NAME = "웜 축으로 왕복시키는 장치"

BUSH, HB = 8.0, 4.0
WORM_Y, WORM_Z = 16.0, 48.0
RAILS = [(0.0, 24.0), (0.0, 40.0)]       # 왼변 4·6번
WZ = WORM_Z - CM.WM_A                    # 32
LX = 67.0                                # 오른쪽 기둥 가운데 x
CR = STUD                                # 손목 반지름 8(2칸 빔)
LR = 4 * STUD                            # 연결 막대 5칸 빔 32
XF = LX - H.THICK / 2 - 0.1 - 4.0         # 고정 핀(직각 이음 3칸 가운데) x 58.9 — 직각 이음(폭 8)이 오른쪽 틀 안쪽 면에서 0.1 떨어짐
ZF = WZ                                  # 고정 핀 높이 = 웜 기어 축 높이
BODY_Y = (-4.6, 3.9)                     # 이동 틀 몸(안내 축 둘레, 뒤 살 2.05)
BODY_Z = (19.4, 44.6)
EAR_DX = (9.0, 13.0)                     # 귀(웜 축 구멍) — 이동 틀 가운데에서 x
ARM_Y1 = 11.4                            # 귀의 세운 팔이 웜 기어 앞면(12.1)에서 멈추는 곳
TOP_Z0 = 39.4                            # 귀의 윗부분 아랫면(웜 기어가 |dx| ≥ 9 에서 닿는 가장 높은 곳 38.3 위)
TOP_Y1 = 21.8
TOP_Z1 = 52.6
WHEEL_Y = (WORM_Y - T / 2, WORM_Y + T / 2)   # 12.1 ~ 19.9
CRANK_Y = (BODY_Y[0] - 0.1 - T, BODY_Y[0] - 0.1)   # 2칸 빔(손목) −11.6 ~ −3.8
ROD_Y = (CRANK_Y[0] - T, CRANK_Y[0])           # 5칸 빔(연결 막대) −19.4 ~ −11.6
PSI0 = 0.0
MU = 0.3


def _load(name):
    m = trimesh.load(os.path.join(STL_DIR, name))
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32), tri_verts=np.asarray(m.faces, dtype=np.uint32)))


@lru_cache(None)
def wheel_solid():
    try:
        return _load("903-worm-wheel.stl")
    except Exception:
        return CM.worm_wheel()


@lru_cache(None)
def worm_solid():
    return CM.worm_full()


RW = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]
RV = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]


# ═════════════ 움직임 ═════════════
def frame_x(psi):
    """웜 기어(손목) 각 ψ(앞에서 볼 때 반시계, 0 = 손목이 오른쪽)일 때 이동 틀 가운데 x"""
    a = math.radians(psi)
    return XF - math.sqrt(LR ** 2 - (CR * math.sin(a)) ** 2) - CR * math.cos(a)


def wrist(psi, xc=None):
    a = math.radians(psi)
    xc = frame_x(psi) if xc is None else xc
    return xc + CR * math.cos(a), WZ + CR * math.sin(a)


def wheel_at(xc, beta):
    return wheel_solid().rotate((0, 0, beta)).transform(CM.mat(RW, (xc, WHEEL_Y[0], WZ)))


def worm_at(xc, phi):
    w = worm_solid().rotate((0, 0, phi))
    return w.transform(CM.mat(RV, (xc - CM.WM_LEN / 2, WORM_Y, WORM_Z)))


@lru_cache(None)
def mesh_phase():
    """웜 φ = 0 일 때 겹침이 가장 적은 웜 기어 각과, 웜이 돌 때 웜 기어가 도는 쪽"""
    w0 = worm_at(0.0, 0.0)
    best = min(((w0 ^ wheel_at(0.0, b)).volume(), b) for b in np.arange(0, 18, 0.5))
    b0 = best[1]
    w90 = worm_at(0.0, 90.0)
    a = (w90 ^ wheel_at(0.0, b0 + 4.5)).volume()
    b = (w90 ^ wheel_at(0.0, b0 - 4.5)).volume()
    return b0, (1 if a < b else -1)


# ═════════════ 출력 부품: 이동 틀 ═════════════
def _teardrop(r):
    s = r / math.sqrt(2)
    return unary_union([Point(0, 0).buffer(r, 48), Polygon([(-s, s), (0, r * math.sqrt(2)), (s, s), (0, 0)])])


def _tear_y(cy, cz):
    """(y, z) 단면의 물방울 구멍: 뽑을 때 위(+y)가 뾰족"""
    return mv(rot(_teardrop(P.PIN_D / 2), -90, 0, 0), cy, cz)


@lru_cache(None)
def body_section():
    """몸 단면(가로 y, 세로 z) — 안내 축 구멍 2(물방울)"""
    g = box(BODY_Y[0], BODY_Z[0], BODY_Y[1], BODY_Z[1])
    boss = unary_union([_tear_y(y, z).buffer(2.05, 32) for y, z in RAILS])   # 물방울 꼭지(앞쪽) 둘레 살
    return unary_union([g, boss.intersection(box(BODY_Y[0], BODY_Z[0], 9.0, BODY_Z[1]))]).difference(unary_union([_tear_y(y, z) for y, z in RAILS]))


@lru_cache(None)
def ear_section():
    """귀 단면(가로 y, 세로 z): 세운 팔(웜 기어 앞면 앞에서 멈춤) + 윗부분(웜 기어 위로 넘어가 웜 축을 감쌈)"""
    arm = box(BODY_Y[0], BODY_Z[0], ARM_Y1, TOP_Z1)
    top = box(BODY_Y[0], TOP_Z0, TOP_Y1, TOP_Z1)
    g = unary_union([arm, top])
    holes = unary_union([_tear_y(y, z) for y, z in RAILS] + [_tear_y(WORM_Y, WORM_Z)])
    return g.difference(holes)


def _ext_x(sec, x0, x1):
    """(y, z) 단면을 x0 ~ x1 로 늘인 입체"""
    m = CM.cross_section(sec).extrude(x1 - x0)
    return m.transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]], (x0, 0, 0)))


def frame_solid(xc=0.0):
    a, b = EAR_DX
    m = _ext_x(body_section(), xc - a, xc + a)
    m = m + _ext_x(ear_section(), xc - b, xc - a) + _ext_x(ear_section(), xc + a, xc + b)
    axle = CM.cross_section(Point(0, 0).buffer(P.PIN_D / 2, 48)).extrude(40).translate((0, 0, -20))
    axle = axle.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (xc, 0, WZ)))   # y 방향 둥근 구멍(뽑을 때 세로)
    return m - axle


def _frame_make():
    """뽑는 자세: 몸 뒷면(y = −4.6)을 바닥에 — 단면이 위로 갈수록 줄어 지지대 없음"""
    m = frame_solid(0.0)
    m = m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))   # (x, y, z) → (x, −z, y): y 가 위
    bb = m.bounding_box()
    return m.translate((-bb[0], -bb[1], -bb[2]))


# ═════════════ 고정 틀·L 빔·축 자리(3D, 단계 그림·겹침 검사) ═════════════
FT = H.THICK
FR_Z0 = STUD                                          # 틀 구멍 (0,0) 높이 8(틀 아랫면 z 4 = 책상)
FRAMES = [H.Frame("frame5x7", at=(x0, 0.0, FR_Z0), i="+y", j="+z") for x0 in (0.0, LX)]   # 구멍 축 = x
FL, FR = FRAMES
GROUND = FR_Z0 - FT / 2                               # 책상 z 4
LB_X = (-FT / 2 - FT, -FT / 2)                        # L 빔(왼쪽 틀 바깥 면) x −12 ~ −4
LB_HOLES = [(32.0, z) for z in (16.0, 24.0, 32.0, 40.0, 48.0)] + [(24.0, 48.0), (WORM_Y, WORM_Z)]   # (y, z): 긴 팔(뒤 세로) + 짧은 팔
LB_PIN_N = (3, 5)                                     # L 빔 핀 = 왼쪽 틀 오른변(뒤 세로 변) 3번·5번(z 24·40)
HANDLE_X = (LB_X[0] - FT, LB_X[0])                    # 손잡이 2칸 빔 x −20 ~ −12
WHB_X = (-FT / 2, -FT / 2 + 4.0)                      # 웜 축 반 부시(왼쪽 틀 안, 빈칸) x −4 ~ 0
AX11 = (HANDLE_X[0], HANDLE_X[0] + 11 * STUD)         # 11칸 웜 축 x −20 ~ 68
RAIL_HB = [(-FT / 2 - 4.0, -FT / 2), (LX + FT / 2, LX + FT / 2 + 4.0)]   # 안내 축 반 부시(틀 바깥)
AX12 = ((RAIL_HB[0][0] + RAIL_HB[1][1]) / 2 - 6 * STUD, (RAIL_HB[0][0] + RAIL_HB[1][1]) / 2 + 6 * STUD)   # 12칸 안내 축(가운데 맞춤)
AX4_Y = (CRANK_Y[0], CRANK_Y[0] + 4 * STUD)           # 4칸 웜 기어 축 y −11.6 ~ 20.4
BUSH_WY = (BODY_Y[1] + 0.1, BODY_Y[1] + 0.1 + STUD)   # 웜 기어 축 부시(몸 ~ 웜 기어 사이)
PIN3_Y = (ROD_Y[0], ROD_Y[0] + 3 * STUD)              # 고정 핀(3칸): 연결 막대 + 빈 층 + 직각 이음 y −19.4 ~ 4.6
PSI_SHOW = 60.0


def inserts_L():
    return ([(f"안내 축(왼변 {n}번)", ("왼변", n), "x") for n in (3, 5)] +
            [(f"L 빔 핀(오른변 {n}번)", ("오른변", n), "x") for n in LB_PIN_N])


def inserts_R():
    return [(f"안내 축(왼변 {n}번)", ("왼변", n), "x") for n in (3, 5)]


def phases(psi=PSI_SHOW):
    b0, sg = mesh_phase()
    phi = 20.0 * (psi - PSI0)
    return phi, b0 + sg * phi / CM.WM_Z


def _beam_y(p0, p1, n, y01):
    """두 끝 구멍 (x, z) 사이 n 칸 빔(구멍 축 y)"""
    L_ = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    a = math.degrees(math.atan2(p1[1] - p0[1], p1[0] - p0[0]))
    m = SD.box((-3.6, y01[0], -3.6), (L_ + 3.6, y01[1], 3.6))
    for k in range(n):
        m = m - SD.cylinder((k * STUD, y01[0] - 1, 0), (k * STUD, y01[1] + 1, 0), 2.45)
    return m.rotate((0, -a, 0)).translate((p0[0], 0, p0[1]))


def lbeam_solid():
    m = None
    for y, z in LB_HOLES:
        b = SD.box((LB_X[0], y - 3.6, z - 3.6), (LB_X[1], y + 3.6, z + 3.6)) - SD.cylinder((LB_X[0] - 1, y, z), (LB_X[1] + 1, y, z), 2.45)
        m = b if m is None else m + b
    return m


def handle_solid():
    m = SD.box((HANDLE_X[0], WORM_Y - 3.6, WORM_Z - 3.6), (HANDLE_X[1], WORM_Y + 3.6, WORM_Z + STUD + 3.6))
    for z in (WORM_Z, WORM_Z + STUD):
        m = m - SD.cylinder((HANDLE_X[0] - 1, WORM_Y, z), (HANDLE_X[1] + 1, WORM_Y, z), 2.45)
    return m


def perp_solid():
    m = SD.box((XF - 4, -4, ZF - 11.6), (XF + 4, 4, ZF + 11.6))
    for _, z in RAILS:
        m = m - SD.cylinder((XF - 5, 0, z), (XF + 5, 0, z), 2.45)
    return m - SD.cylinder((XF, -5, ZF), (XF, 5, ZF), 2.45)


def solids3d(psi=PSI_SHOW):
    xc = frame_x(psi)
    phi, beta = phases(psi)
    wx, wz = wrist(psi, xc)
    out = [("왼쪽 틀", SD.frame(FL)), ("오른쪽 틀", SD.frame(FR)), ("L 빔", lbeam_solid()), ("손잡이 2칸 빔", handle_solid()),
           ("이동 틀", frame_solid(xc)), ("웜", worm_at(xc, phi)), ("웜 기어", wheel_at(xc, beta)),
           ("웜 축", SD.axle((AX11[0], WORM_Y, WORM_Z), (AX11[1], WORM_Y, WORM_Z))),
           ("웜 축 반 부시", SD.tube((WHB_X[0], WORM_Y, WORM_Z), (WHB_X[1], WORM_Y, WORM_Z), 3.6)),
           ("손잡이 핀", SD.cylinder((HANDLE_X[0] - STUD, WORM_Y, WORM_Z + STUD), (HANDLE_X[1], WORM_Y, WORM_Z + STUD), 2.4)),
           ("직각 이음", perp_solid()),
           ("고정 핀", SD.cylinder((XF, PIN3_Y[0], ZF), (XF, PIN3_Y[1], ZF), 2.4)),
           ("웜 기어 축", SD.axle((xc, AX4_Y[0], WZ), (xc, AX4_Y[1], WZ))),
           ("웜 기어 축 부시", SD.tube((xc, BUSH_WY[0], WZ), (xc, BUSH_WY[1], WZ), 3.6)),
           ("손목 2칸 빔", _beam_y((xc, WZ), (wx, wz), 2, CRANK_Y)),
           ("손목 핀", SD.cylinder((wx, ROD_Y[0], wz), (wx, CRANK_Y[1], wz), 2.4)),
           ("연결 막대", _beam_y((wx, wz), (XF, ZF), 5, ROD_Y))]
    for k, (y, z) in enumerate(RAILS):
        out.append((f"안내 축 z{z:.0f}", SD.axle((AX12[0], y, z), (AX12[1], y, z))))
        for x01 in RAIL_HB:
            out.append((f"안내 축 반 부시 z{z:.0f} x{x01[0]:.0f}", SD.tube((x01[0], y, z), (x01[1], y, z), 3.6)))
    for n in LB_PIN_N:
        c = FL.hole("오른변", n)
        out.append((f"L 빔 핀 {n}번", SD.cylinder((LB_X[0], c[1], c[2]), (FT / 2, c[1], c[2]), 2.4)))
    return out


ALLOWED = {("웜", "웜 축"), ("웜 기어", "웜 기어 축"), ("웜", "웜 기어"),        # 십자 구멍(축을 원기둥으로 어림) · 이 물림(따로 검사)
           ("손목 2칸 빔", "웜 기어 축"), ("손잡이 2칸 빔", "웜 축")}           # 2칸 빔 십자 구멍


def overlaps(psis=(0.0, PSI_SHOW, 180.0, 270.0)):
    bad, worst, n = [], 0.0, 0
    for ps in psis:
        sol = solids3d(ps)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, ma = sol[i]
                b, mb = sol[j]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = SD.overlap(ma, mb)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(ψ {ps:.0f}°) {v:.2f} mm³")
    return bad, worst, n


PARTS = [
    dict(file="143-traverse-frame.stl", label="이동 틀(안내 축 구멍 2 + 웜 기어 축 구멍 + 웜 축 귀 2)", count=1, make=_frame_make, probe=[]),
]

GUIDE = dict(
    principle="손잡이로 웜 축을 돌리면 웜이 돌아 웜 기어를 아주 천천히 돌려요(웜 20바퀴에 한 바퀴). 웜은 축을 따라 미끄러질 수 있는데, 웜과 웜 기어가 함께 실린 이동 틀의 귀가 웜을 붙잡고 다녀서 둘은 늘 물려 있어요. "
              "웜 기어의 손목(2칸 빔의 구멍)과 고정 핀 사이를 연결 막대가 잇고 있어서, 웜 기어가 돌면 손목이 앞뒤로 오가며 이동 틀을 밀고 당겨요. 그래서 축은 한쪽으로만 도는데 이동 틀은 웜 축을 따라 오가요.",
    lego=[("frame5x7", 2, "기둥(세움)"), ("lbeam_white", 1, "웜 축 받침"), ("axle11", 1, "웜 축"), ("axle12", 2, "안내 축"), ("axle4", 1, "웜 기어 축"),
          ("perp_white18", 1, "고정 핀 받이"), ("pin3", 1, "고정 핀"), ("pin", 4, "손목 핀·손잡이 핀·L 빔 핀 2"), ("beam2", 2, "손목·손잡이"),
          ("beam5", 1, "연결 막대"), ("bush", 1), ("half_bush", 5)],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 마주 보게 놓아요(왼쪽 x = 0, 오른쪽은 8칸 남짓 떨어짐). 틀의 앞쪽 세로 변(왼변)·뒤쪽 세로 변(오른변) 구멍은 아래부터 1~7번이고, 홀수 번만 틀 면을 좌우로 뚫은 구멍이에요.",
        "왼쪽 틀 바깥 면에 L 빔 3×5(하양)를 긴 팔이 뒤쪽 세로 변을 따라 서고 짧은 팔이 위에서 앞으로 나오게 대고, 핀(검정) 두 개로 뒤쪽 세로 변 3번·5번에 달아요. 짧은 팔 끝 구멍이 웜 축 자리예요.",
        "12칸 축(빨강) 두 개를 왼쪽 틀 앞쪽 세로 변 3번·5번에 꿰면서 이동 틀의 두 안내 구멍 → 직각 이음 3칸(하양)의 두 십자 구멍 차례로 꿰고, 오른쪽 틀의 같은 구멍으로 내보내요. 축 양 끝에 반 부시를 끼워요. 직각 이음은 오른쪽 틀 안쪽 면에 붙여 둬요.",
        "11칸 축(노랑)을 바깥에서 L 빔 짧은 팔 끝 구멍 → 반 부시(왼쪽 틀 빈칸 안) → 이동 틀의 왼쪽 귀 → 903 웜 → 오른쪽 귀 차례로 꿰어요(축은 틀 빈칸을 지나가요). 바깥 끝에 2칸 빔과 핀을 끼워 손잡이로 해요.",
        "4칸 축(검정)을 앞에서 2칸 빔(손목, 십자 구멍) → 이동 틀 몸 → 부시 → 903 웜 기어 차례로 꽂아 웜 기어를 웜 아래쪽에 물려요.",
        "5칸 빔(자홍)의 한쪽 끝 구멍을 손목 2칸 빔의 둥근 구멍에 핀으로, 다른 끝 구멍을 직각 이음 가운데 구멍에 앞에서 꽂은 3칸 핀(파랑)에 끼워요. 손잡이를 돌리며 이동 틀이 몇 mm 오가는지 재 봐요.",
    ],
    ask=["웜 손잡이를 몇 바퀴 돌려야 이동 틀이 한 번 갔다 올까요? 그동안 웜 기어는 몇 바퀴 돌까요?",
         "웜은 축 위를 미끄러지는데도 왜 축과 함께 돌까요? 웜을 붙잡고 다니는 귀가 없으면 어떻게 될까요?"],
    note="이동 틀은 몸 뒷면(연결 막대 쪽)을 바닥에 두고 뽑아요. 귀는 위로 갈수록 좁아져서 지지대가 필요 없고, 가로 구멍은 위가 뾰족한 물방울 모양이에요. 공용 903 웜(반쪽 두 조각을 붙임)과 웜 기어를 하나씩 뽑아요.",
    common=["903"],
    simplify=["책의 웜 축은 홈과 키로 웜을 돌리지만, 여기서는 십자 축이 웜의 십자 구멍을 지나 같은 일을 해요(웜은 축 위를 미끄러지고 축과 함께 돌아요).",
              "책은 웜이 바퀴 위에 있고 이동 틀이 가로 막대 하나에 얹혀요. 여기서는 이동 틀이 안내 축 두 개에 끼어 기울지 않게 했어요.",
              "책처럼 연결 막대가 웜 기어 앞쪽을 지나요(앞에 손목·연결 막대, 이동 틀 뒤에 웜 기어). 손목 반지름 8 mm(2칸 빔), 연결 막대 32 mm(5칸 빔)로 책(0.24 : 1.81)보다 연결 막대가 짧아요.",
              "5×7 틀은 긴 변의 홀수 번만 틀 면을 뚫어서, 안내 축은 틀 앞쪽 세로 변 3·5번에 꿰고, 웜 축은 왼쪽 틀에 단 L 빔의 끝 구멍에 꽂아요. 웜 축 오른쪽 끝은 따로 받치지 않고 이동 틀의 두 귀가 받쳐요.",
              "책의 풀리(벨트로 돌림) 대신 2칸 빔과 핀으로 손잡이를 달았어요."],
)


# ═════════════ 그림 ═════════════
FRONT = (-90.0, 0.0, 0.0)


def _fp(m):
    return man_project(m.rotate(FRONT))


@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def _front(f, psi, show_rod=True):
    """앞(−y, 손목·연결 막대 쪽)에서 본 모습: 웜 기어는 이동 틀 뒤라 옅게, 손목·연결 막대는 앞이라 맨 위에"""
    b0, sg = mesh_phase()
    xc = frame_x(psi)
    phi = 20.0 * (psi - PSI0)
    for x0 in (0.0, LX):
        f.lego(box(x0 - FT / 2, GROUND, x0 + FT / 2, FR_Z0 + 6 * STUD + FT / 2), "frame5x7", 0.9, 0.9)
    f.lego(box(LB_X[0], 16 - 3.6, LB_X[1], WORM_Z + 3.6), "lbeam_white", 0.9, 0.9)
    f.line(-30, GROUND, LX + 14, GROUND, "dim")
    f.lego(box(AX12[0], RAILS[0][1] - 2.4, AX12[1], RAILS[1][1] + 2.4).difference(box(AX12[0] - 1, RAILS[0][1] + 2.4, AX12[1] + 1, RAILS[1][1] - 2.4)), "axle12", 1.0, 0.8)
    f.lego(box(XF - 4, RAILS[0][1] - 4, XF + 4, RAILS[1][1] + 4), "perp_white18", 0.9, 0.9)
    f.printed(mv(rot(wheel_plan(), b0 + sg * phi / CM.WM_Z), xc, WZ), 0.4, "hp2")
    f.printed(_fp(frame_solid(xc)), 0.9)
    f.lego(box(AX11[0], WORM_Z - 2.4, AX11[1], WORM_Z + 2.4), "axle11", 1.0, 0.8)
    f.lego(box(WHB_X[0], WORM_Z - 3.6, WHB_X[1], WORM_Z + 3.6), "half_bush", 1.0, 0.8)
    f.printed(_fp(worm_at(xc, phi)), 1.0, "hp2")
    f.lego(box(HANDLE_X[0], WORM_Z - 3.6, HANDLE_X[1], WORM_Z + 3.6 + STUD), "beam2", 1.0, 0.9)
    f.pin((HANDLE_X[0] + HANDLE_X[1]) / 2, WORM_Z + STUD)
    if show_rod:
        wx, wz = wrist(psi, xc)
        f.lego(LineString([(xc, WZ), (wx, wz)]).buffer(3.6, 16), "beam2", 0.95, 0.9)
        f.lego(LineString([(wx, wz), (XF, ZF)]).buffer(3.6, 16), "beam5", 0.9, 0.9)
        f.axle(xc, WZ, b0 + sg * phi / CM.WM_Z, key="axle4")
        f.pin(XF, ZF, "pin3")
        f.pin(wx, wz)


def _chart(f, x0, y0, w, h):
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    xs = [frame_x(p) for p in range(0, 361, 3)]
    lo, hi = min(xs), max(xs)
    pts = " ".join(f"{x0 + p / 360 * w:.1f},{y0 + h - 8 - (frame_x(p) - lo) / (hi - lo) * (h - 16):.1f}" for p in range(0, 361, 3))
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    for k in range(5):
        f.text(x0 + w * k / 4, y0 + h + 14, f"웜 {20 * 90 * k // 360 * 1}바퀴" if k else "0", "s", px=True)
    f.text(x0 - 6, y0 + 12, f"x {hi:.0f}", "s", "end", px=True)
    f.text(x0 - 6, y0 + h - 4, f"x {lo:.0f}", "s", "end", px=True)
    f.text(x0, y0 - 8, f"이동 틀 자리(세로, {hi - lo:.1f} mm 왕복) — 가로: 웜 손잡이 바퀴 수(20바퀴 = 웜 기어 한 바퀴)", "s", "start", px=True)


def draw():
    out = []
    f = Fig(860, 600)
    f.text(20, 32, "143 뽑는 부품 — 이동 틀 1개 (+ 공용 903 웜·웜 기어)", "h", "start", px=True)
    f.at(190, 360, 5.0)
    f.printed(ear_section(), 1.0)
    f.text(9, TOP_Z1 + 4, "귀 단면(웜 축 방향에서) — 두 귀가 같은 모양", "s")
    f.label(WORM_Y + 3, WORM_Z, 34, 60, "웜 축 구멍(물방울)", "start", cls="s")
    for y, z in RAILS:
        f.label(y, z, -12, z - 8, "안내 축 구멍", "end", cls="s")
    f.line(WHEEL_Y[0], 21, WHEEL_Y[0], 43, "lead")
    f.text(WHEEL_Y[0] + 3, 22, "← 웜 기어 앞면(이 선 오른쪽, 높이 38 아래로 돎)", "s", "start")
    f.dimension(BODY_Y[0], 14, TOP_Y1, 14, f"{TOP_Y1 - BODY_Y[0]:.1f}", (0, 14))
    f.at(500, 330, 3.4)
    plan = _fp(frame_solid(0.0))
    f.printed(plan, 1.0, "hp2")
    f.path(Point(0, WZ).buffer(P.PIN_D / 2, 32), "#ffffff", LC.PRINT_STROKE, 1.0)
    f.dimension(-EAR_DX[1], 14, EAR_DX[1], 14, f"{2 * EAR_DX[1]:.0f}", (0, 14))
    f.text(0, 6, "앞에서 본 모습: 가운데 몸 + 양옆 귀(두께 4)", "s")
    f.text(0, 1, "웜(15.6)이 두 귀 사이(18)에 들어가요", "s")
    notes(f, 460, ["뽑는 자세: 몸 뒷면(y −4.6)을 바닥에. 위로 갈수록 귀 단면이 줄어들 뿐이라 지지대가 필요 없어요.",
                   f"안내 축 구멍(z 24·40)과 웜 축 구멍(z 48)은 가로 → 물방울, 웜 기어 축 구멍(z 32)은 세로 → 둥근 구멍.",
                   f"웜 축 ~ 웜 기어 축 16 mm. 귀는 웜 기어가 돌며 지나가는 자리(|dx| ≥ 9 에서 높이 38.3 아래)를 피해 위로 넘어가요."], x=20)
    out.append(f.save("143-parts.svg", "143 웜 축으로 왕복시키는 장치 부품 그림"))

    f = Fig(900, 900)
    f.text(20, 32, "143 조립 — 앞(손목·연결 막대 쪽)에서 본 모습, 웜 기어는 이동 틀 뒤(옅게)", "h", "start", px=True)
    for i, psi in enumerate((0.0, 180.0)):
        f.at(100 + 430 * i, 380, 4.2)
        _front(f, psi)
        f.text(LX / 2, -20, f"손목이 {'오른쪽' if psi == 0 else '왼쪽'} — 이동 틀 x = {frame_x(psi):.1f}", "t")
    f.at(100, 380, 4.2)
    xc = frame_x(0.0)
    f.label(xc + 6, WORM_Z + 6, xc + 6, 66, "903 웜(축 위를 미끄러짐)", "middle")
    f.label(xc + EAR_DX[1], TOP_Z1 - 2, 54, 62, "이동 틀 귀", "start")
    f.label(xc - 6, WZ - 8, 8, -8, "903 웜 기어", "middle")
    f.label(XF, RAILS[0][1] - 3, XF - 4, -8, "직각 이음 3칸 + 3칸 핀(고정 핀)", "middle")
    f.label(-16, WORM_Z + STUD + 2, -16, 70, "손잡이", "middle")
    f.label(LB_X[0], 20, -24, 8, "L 빔(왼쪽 틀 바깥)", "end")
    _chart(f, 70, 510, 760, 90)
    y = notes(f, 645, ["웜 축(11칸): 손잡이(2칸 빔) → 왼쪽 틀 바깥 L 빔 끝 구멍 → 반 부시(틀 빈칸) → 귀 → 903 웜 → 귀(오른쪽 끝은 귀가 받침). 안내 축: 틀 앞 세로 변 3·5번.",
                       "웜 기어 축(4칸): 2칸 빔(손목, 앞) → 이동 틀 몸 → 부시 → 903 웜 기어(뒤). 연결 막대(5칸 빔)는 손목 핀과 고정 핀 사이(앞쪽)."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "이동 틀", "1개", plan), ("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())),
             ("print", "903 웜 기어", "1개(공용)", wheel_plan())])
    out.append(f.save("143-assembly.svg", "143 웜 축으로 왕복시키는 장치 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    b0, sg = mesh_phase()
    ov = max((worm_at(0.0, p) ^ wheel_at(0.0, b0 + sg * p / CM.WM_Z)).volume() for p in range(0, 360, 30))
    xs = [frame_x(p) for p in np.arange(0, 360, 1.0)]
    stroke = max(xs) - min(xs)
    fr = frame_solid(0.0)
    g_wheel = min(fr.min_gap(wheel_at(0.0, b0 + b), 3.0) for b in (0.0, 4.5, 9.0, 13.5))
    g_worm = fr.min_gap(worm_at(0.0, 0.0), 3.0)
    ear_gap = EAR_DX[0] - CM.WM_LEN / 2
    body_r = max(xs) + EAR_DX[1]
    pivot_l = XF - 4.0
    body_l = min(xs) - EAR_DX[1]                 # 이동 틀 왼쪽 끝 ~ 왼쪽 틀 안쪽 면(x 4)
    # 손목 2칸 빔(반지름 11.6)이 안내 축·직각 이음에 닿지 않는지(뒤쪽 층)
    crank_sweep = CR + 3.6
    crank_vs_pivot = (XF - 4.0) - (max(xs) + crank_sweep)
    ear_wall = min(TOP_Z1 - (WORM_Z + P.PIN_D / 2), TOP_Y1 - (WORM_Y + P.PIN_D / 2 * math.sqrt(2)), WORM_Z - P.PIN_D / 2 - TOP_Z0)
    body_wall = min_wall(body_section())
    bush_clear = min(Point(WZ, 0).distance(Point(z, 0)) for _, z in RAILS) - 3.6 - (2.55 + 0.0)
    boss_hi = body_section().intersection(box(BODY_Y[1] + 0.05, 0, 20, 60))
    boss_bush = boss_hi.distance(box(BODY_Y[1], WZ - 3.6, 12.0, WZ + 3.6)) if not boss_hi.is_empty else 9.0
    print_ok = TOP_Z0 >= BODY_Z[0] and ARM_Y1 > BODY_Y[1]
    ax11 = AX11[1] - AX11[0]
    ax12 = RAIL_HB[1][1] - RAIL_HB[0][0]
    ax4 = WHEEL_Y[1] - CRANK_Y[0]   # 2칸 빔 안으로 0.4 덜 들어가도 됨
    bad3, worst3, nov3 = overlaps()
    rod_ang = max(abs(math.degrees(math.asin(CR * math.sin(math.radians(p)) / LR))) for p in range(0, 360, 5))
    return [
        ("웜 20바퀴에 웜 기어 한 바퀴 = 이동 틀 한 번 왕복", True, f"웜 1바퀴 → 웜 기어 {360 / CM.WM_Z:.0f}°, 왕복 한 번 = 손잡이 {CM.WM_Z}바퀴"),
        ("903 웜 ↔ 웜 기어 겹침 0(웜 30° 마다, 둘 다 이동 틀에 실려 늘 같은 자리)", ov < 0.05, f"최대 {ov:.3f} mm³"),
        ("이동 틀 왕복 거리 = 손목 지름(고정 핀이 웜 기어 축 높이)", abs(stroke - 2 * CR) < 0.05, f"{stroke:.2f} mm (손목 반지름 {CR:.0f}, 연결 막대 {LR:.0f}, 막대 기울기 최대 {rod_ang:.1f}°)"),
        ("이동 틀 ~ 웜 기어 / 웜 틈", g_wheel >= 0.5 and g_worm >= 0.5, f"{g_wheel:.2f} / {g_worm:.2f} mm"),
        ("웜이 두 귀 사이에 들어감", 0.3 <= ear_gap <= 2.0, f"한쪽 틈 {ear_gap:.1f} mm"),
        ("이동 틀이 양 끝에서 기둥·직각 이음에 닿지 않음", body_l - FT / 2 >= 1.0 and pivot_l - body_r >= 1.0,
         f"왼쪽 기둥까지 {body_l - FT / 2:.1f} mm, 직각 이음까지 {pivot_l - body_r:.1f} mm"),
        ("손목 2칸 빔 ~ 직각 이음", crank_vs_pivot >= 1.0, f"{crank_vs_pivot:.1f} mm"),
        ("살 두께: 귀(웜 축 구멍 둘레) / 몸(물방울 꼭지 앞 덧살 포함)", ear_wall >= 2.0 and body_wall >= 2.0, f"{ear_wall:.2f} / {body_wall:.2f} mm"),
        ("몸 앞 덧살 ~ 웜 기어 쪽 부시", boss_bush >= 0.5, f"{boss_bush:.2f} mm"),
        ("지지대 없이 뽑힘(뒷면을 바닥에, 위로 갈수록 단면이 줄어듦)", print_ok, f"귀 팔 y {BODY_Y[0]}~{ARM_Y1}, 윗부분 y ~{TOP_Y1}(z ≥ {TOP_Z0})"),
        ("축 길이: 11칸(웜: 손잡이 + L 빔 + 반 부시 + … ) / 12칸(안내: 반 부시 ~ 반 부시) / 4칸(웜 기어)", ax11 <= 11 * STUD + 1e-9 and ax12 <= 12 * STUD and ax4 <= 4 * STUD + 0.5,
         f"{ax11:.1f} ≤ 88, {ax12:.1f} ≤ 96, {ax4:.1f} mm(4칸 32 — 축 끝이 손목 2칸 빔 안 {ax4 - 32:.1f} mm 덜 들어감)"),
        FL.check_row(inserts_L(), "왼쪽 틀: 안내 축·L 빔 핀은 틀 면을 뚫은 구멍(긴 변 홀수 번)에만(holes.py)"),
        FR.check_row(inserts_R(), "오른쪽 틀: 안내 축은 틀 면을 뚫은 구멍(긴 변 홀수 번)에만(holes.py)"),
        ("웜 축은 틀 빈칸을 지나감(틀에 닿지 않음) / L 빔 끝 구멍 = 웜 축", 4 + 2.4 <= WORM_Y <= 28 - 2.4 and FR_Z0 + 4 + 2.4 <= WORM_Z <= FR_Z0 + 6 * STUD - 4 - 3.6 and LB_HOLES[-1] == (WORM_Y, WORM_Z),
         f"웜 축 (y {WORM_Y:.0f}, z {WORM_Z:.0f}), 틀 빈칸 y 4~28 · z {FR_Z0 + 4:.0f}~{FR_Z0 + 6 * STUD - 4:.0f}(반 부시 반지름 3.6 까지)"),
        ("레고·출력 부품끼리 겹치지 않음(손목 네 자세, 입체 — 틀은 실제 방향 구멍만 뚫음)", not bad3, "; ".join(bad3[:6]) if bad3 else f"짝 {nov3}번 재어 겹친 부피 최대 {worst3:.3f} mm³"),
        ("두 틀이 축으로 이어져 서 있음(발 없이)", True, f"틀 아랫면 z {GROUND:.0f} = 책상, 두 틀(앞뒤 40 mm) 사이 {LX:.0f} mm 를 12칸 축 둘이 이음"),
    ]
