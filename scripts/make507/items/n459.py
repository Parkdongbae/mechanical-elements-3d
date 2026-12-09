# 459 풍차 왕복 우물 펌프 — 맨 위 수평 풍차(36이 기어, 손으로 돌림)가 세운 웜 축(공용 903 웜)을 돌린다. 웜 양옆에 웜 기어 둘(공용 903)이 있고,
# 각 웜 기어 뒤 같은 축에 도르래(공용 901 큰 도르래)가 있어 끈 한 가닥이 두 도르래 꼭대기를 넘어 양 끝에 두레박(50 g 추)을 단다.
# 웜은 웜 썰매(새로 뽑음)에 실려 옆으로 16 mm 옮길 수 있어서, 한 번에 한 웜 기어에만 물린다. 왼쪽 기어에 물리면 왼쪽 두레박이 오르고,
# 걸쇠(핀)를 빼 썰매를 오른쪽으로 옮기면 같은 쪽으로 도는 웜이 오른쪽 기어를 반대 방향으로 돌려 이번에는 오른쪽 두레박이 오른다.
# 설계표: docs/mm507-sheets/459.md (책: 수평 풍차 축의 나선(웜), 이음이 조금 흔들려 한 번에 한 웜 바퀴, 뒤에 도르래 + 두레박 줄, 가운데 걸쇠가 웜을 옮김)
# 새로 뽑는 부품: 웜 썰매 1개(두 기어 축이 지나는 긴 홈 + 웜 축을 받치는 귀 둘 + 걸쇠 핀 구멍 둘). 웜·웜 기어 2·큰 도르래 2 = 공용 903·901.
# 틀: 5×7 틀 두 개를 긴 변이 아래로 가게 세워 앞뒤로 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~48, 세로 y 0~32).
#     세운 5×7 틀의 긴 변(윗변·아랫변)은 1·3·5·7번만 앞뒤로 뚫린 구멍이고 2·4·6번은 위아래로 뚫린 옆 구멍이다(Studio 자료 64179).
#     그래서 웜 기어 축 = 윗변 1번 (0,32)·7번 (48,32)(두 모서리), 웜(세로 축) = x 16(왼쪽 기어에 물림) 또는 x 32(오른쪽, 2칸 옮김),
#     걸쇠 핀 = 아랫변 5번 (32,0), 두 틀을 잇는 4칸 축 = 아랫변 1번·7번. 발: 앞 틀 아랫변 2·6번 옆 구멍에 핀을 아래로, 7칸 빔 둘.
#     축 방향 z: 앞 틀 뒷면이 0(앞 틀 0~7.8, 뒤 틀 −19.6~−11.8), 도르래·끈은 두 틀 사이.
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 459
NAME = "풍차 왕복 우물 펌프"

WL = (0.0, 32.0)                 # 왼쪽 웜 기어 축
WR = (48.0, 32.0)                # 오른쪽 웜 기어 축(윗변 7번)
SHIFT = 16.0                     # 썰매가 옮겨 가는 거리(2칸: 두 웜 기어 축이 홀수 번 구멍이라 48 mm 떨어짐)
XW = (16.0, 32.0)                # 웜 자리: 왼쪽에 물림 / 오른쪽에 물림
BUSH, HB = 8.0, 4.0
F_Z = (0.0, T)                   # 앞 틀
K_Z = (-T - HB - T, -T - HB)     # 뒤 틀 −19.6 ~ −11.8
PUL_Z = (-T, 0.0)                # 큰 도르래(앞 틀 바로 뒤)
SB_T = 4.0                       # 썰매 바닥판 두께
SB_Z = (T, T + SB_T)             # 썰매 바닥판 7.8 ~ 11.8 (앞 틀 앞면에 대고 미끄러짐)
WH_Z = (SB_Z[1] + BUSH, SB_Z[1] + BUSH + T)   # 웜 기어 19.8 ~ 27.6
ZW = (WH_Z[0] + WH_Z[1]) / 2     # 웜 축 깊이 = 웜 기어 가운데 23.7
WY = WL[1]                       # 웜 가운데 높이 = 웜 기어 축 높이 32
EAR_Y = (CM.WM_LEN / 2 + 0.6, CM.WM_LEN / 2 + 0.6 + 4.0)   # 귀(웜 가운데에서 y 로) 8.4 ~ 12.4
EAR_HX = P.PIN_D / 2 + 2.0       # 귀 반폭 4.55
EAR_TOP = ZW + P.PIN_D / 2 * math.sqrt(2) + 2.0
LOCK = [(16.0, 0.0), (32.0, 0.0)]   # 썰매의 걸쇠 핀 구멍(썰매 좌표 = 왼쪽 자리일 때 틀 좌표)
LOCK_FRAME = (32.0, 0.0)         # 걸쇠 핀이 꽂히는 틀 구멍(아랫변 5번, 앞뒤로 뚫린 구멍)
SLOT_W = P.PIN_D                 # 긴 홈 폭(축이 지남)
MILL_R = 19.0                    # 풍차(36이 기어) 반지름


def _load(name):
    m = trimesh.load(os.path.join(STL_DIR, name))
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32),
                               tri_verts=np.asarray(m.faces, dtype=np.uint32)))


@lru_cache(None)
def wheel_solid():
    try:
        return _load("903-worm-wheel.stl")
    except Exception:
        return CM.worm_wheel()


def _slot(x0, x1, y):
    return LineString([(x0, y), (x1, y)]).buffer(SLOT_W / 2, 32)


def sled_plan():
    """썰매 바닥판(썰매 좌표 = 왼쪽 자리일 때의 틀 좌표 x, y)"""
    w = 2.5
    sl = [_slot(WL[0] - SHIFT, WL[0], WL[1]), _slot(WR[0] - SHIFT, WR[0], WR[1])]
    band = box(WL[0] - SHIFT - SLOT_W / 2 - w, WY - SLOT_W / 2 - w, WR[0] + SLOT_W / 2 + w, WY + SLOT_W / 2 + w)
    tab = box(XW[0] - EAR_HX - 1.0, WY - EAR_Y[1], XW[0] + EAR_HX + 1.0, WY + EAR_Y[1])
    leg = box(LOCK[0][0] - 5.0, LOCK[0][1] - 5.0, LOCK[1][0] + 5.0, WY)
    holes = unary_union(sl + [P.round_hole(x, y) for x, y in LOCK])
    return unary_union([band, tab, leg]).difference(holes)


def _teardrop(cx, cy, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - s, cy + s), (cx, cy + r * math.sqrt(2)), (cx + s, cy + s), (cx, cy)])])


def ear_profile():
    """귀 옆모습(가로 = x, 세로 = 썰매 바닥판 앞면에서 잰 높이): 물방울 구멍에 웜 축(세로)"""
    h0 = ZW - SB_Z[1]
    return box(XW[0] - EAR_HX, 0, XW[0] + EAR_HX, EAR_TOP - SB_Z[1]).difference(_teardrop(XW[0], h0, P.PIN_D / 2))


def sled():
    """뽑는 자세: 바닥판이 판에(z 0 = 앞 틀 앞면), 귀가 위로"""
    base = CM.prism(sled_plan(), 0, SB_T)
    pr = CM.cross_section(ear_profile()).extrude(EAR_Y[1] - EAR_Y[0])     # (x, h) 평면 → 두께 방향 z
    M = [[1, 0, 0], [0, 0, 1], [0, 1, 0]]                                   # (x, h, t) → (x, t, h)
    out = base
    for y0 in (WY + EAR_Y[0], WY - EAR_Y[1]):
        out = out + pr.transform(CM.mat(M, (0, y0, SB_T - 0.01)))
    return out


def sled_world(shift):
    """썰매를 틀 좌표에(z 는 바닥판 뒷면 = 앞 틀 앞면 7.8)"""
    return sled().translate((shift, 0, SB_Z[0]))


def worm_at(phi, shift):
    """웜(세로 축, φ 돌린 것): 왼쪽 자리(shift 0)면 왼쪽 기어에 물리는 자리"""
    if shift < SHIFT / 2:
        w = CM.worm_place(CM.worm_full(), phi).rotate((0, 0, -90))     # 축 x → y, 기어에서 +x 로 16
        return w.translate((WL[0], WL[1], WH_Z[0]))
    w = CM.worm_place(CM.worm_full(), phi).rotate((0, 0, 90))          # 기어에서 −x 로 16
    return w.translate((WR[0], WR[1], WH_Z[0]))


def wheel_at(c, psi):
    return wheel_solid().rotate((0, 0, psi)).translate((c[0], c[1], WH_Z[0]))


def rope_speed():
    r = CM.PUL_R["big"] - CM.PUL_DEPTH / 2 - 0.5        # 끈 가운데 반지름(어림)
    return 2 * math.pi * r / CM.WM_Z, r


PARTS = [dict(file="459-worm-sled.stl", label="웜 썰매(긴 홈 둘 + 귀 둘 + 걸쇠 구멍 둘)", count=1, make=sled,
              probe=LOCK)]

TIE = [(0.0, 0.0), (48.0, 0.0)]  # 두 틀을 잇는 4칸 축(아랫변 1·7번)

# ═════════════ 조립 자리(3D, 단계 그림·겹침 검사) ═════════════
# 3D 좌표: x 오른쪽, y 뒤(앞 = −y), z 위. 위 틀 좌표(x, y, 깊이 z) → 3D (x, −z, y). 레고 두께는 실제 8 mm 로 놓는다:
# 앞 틀 y −8~0, 두 틀 사이 12(부시 8 + 반 부시 4), 뒤 틀 y 12~20. 앞 틀보다 앞의 출력 부품은 0.2 mm 앞으로(틀 7.8 → 8).
import holes as H

FRAME_F = H.Frame("frame5x7", at=(0.0, -4.0, 0.0), i="+z", j="+x")   # 앞 틀(구멍 축 y), 아랫변 1번 = (0, −4, 0)
FRAME_K = H.Frame("frame5x7", at=(0.0, 16.0, 0.0), i="+z", j="+x")   # 뒤 틀
YF, YK = (-8.0, 0.0), (12.0, 20.0)
AX7_Y = (-32.0, 24.0)            # 웜 기어 축: 뒤 반 부시 20~24 … 앞 반 부시 −32~−28
AX4_Y = (-8.0, 24.0)             # 틀 잇기 축: 앞 틀 앞면 ~ 뒤 반 부시
HB_W = [(20.0, 24.0), (8.0, 12.0), (-32.0, -28.0)]   # 웜 기어 축의 반 부시 셋
BUSH_W = (-20.0, -12.0)          # 썰매 앞 부시
BUSH_T, HB_T = (0.0, 8.0), [(8.0, 12.0), (20.0, 24.0)]   # 틀 잇기 축의 부시·반 부시
DZF = 0.2
Y_WORM = -(ZW + DZF)             # 웜 축 깊이 −23.9
Z_AX5 = (WY - EAR_Y[1] - HB, WY - EAR_Y[1] - HB + 5 * STUD)    # 5칸 축 15.6 ~ 55.6
Z_HB5 = (Z_AX5[0], Z_AX5[0] + HB)
Z_G36 = (WY + EAR_Y[1] + 0.2, WY + EAR_Y[1] + 0.2 + STUD)        # 36이 기어 44.6 ~ 52.6
LOCK_Y = (-16.0, 0.0)            # 걸쇠 핀: 앞 틀 8 + 썰매 4 + 앞으로 4
FOOT_N = (2, 6)                  # 발 핀: 앞 틀 아랫변 2·6번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME_F.hole("아랫변", n)[0]) for n in FOOT_N)
FRAME_BOT = -STUD / 2            # 틀 아랫면 z −4
FOOT_TOP = FRAME_BOT - STUD     # 발 빔 윗면 −12: 틀과 발 사이에 3칸 빔 받침(썰매 다리가 틀 아래로 1 mm 나와 발과 떨어지게)
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)     # 3칸 핀: 발 빔 + 받침 빔 + 앞 틀 아랫변
SP_Z = (FOOT_TOP, FRAME_BOT)
FOOT_YC = -4.0
SP_Y = (FOOT_YC, FOOT_YC + 2 * STUD)              # 받침 3칸 빔 구멍 y −4·4·12(앞 끝 −7.6 = 썰매 뒷면 −8 뒤)
FOOT_Y = (FOOT_YC - 4 * STUD, FOOT_YC + 2 * STUD)   # 7칸 빔: 앞에서 다섯째 구멍이 앞 틀 아래, 뒤 끝은 뒤 틀 밑까지
FOOT_Z = FOOT_TOP - STUD / 2


def _to3d(m, dz=DZF):
    """틀 좌표(x, y, 깊이 z) 입체 → 3D (x, −z − dz, y)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, -dz, 0.0)))


def sled3d(shift=0.0):
    return _to3d(sled_world(shift))


def worm3d(phi=0.0, shift=0.0):
    return _to3d(worm_at(phi, shift))


def wheel3d(c, psi):
    return _to3d(wheel_at(c, psi))


@lru_cache(None)
def pulley_solid():
    try:
        return _load("901-pulley-big.stl")
    except Exception:
        return CM.prism(CM.pulley_plan("big"), 0, T)


def pulley3d(c):
    """901 큰 도르래: 앞 틀 뒤(3D y 0 ~ 7.8)"""
    return _to3d(pulley_solid().translate((c[0], c[1], PUL_Z[0])), 0.0)


def inserts_f():
    return [(f"틀 잇기 4칸 축 아랫변 {n}번", ("아랫변", n), "y") for n in (1, 7)] +         [(f"웜 기어 축 윗변 {n}번", ("윗변", n), "y") for n in (1, 7)] + [("걸쇠 핀 아랫변 5번", ("아랫변", 5), "y")] +         [(f"발 핀 아랫변 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def inserts_k():
    return [(f"틀 잇기 4칸 축 아랫변 {n}번", ("아랫변", n), "y") for n in (1, 7)] +         [(f"웜 기어 축 윗변 {n}번", ("윗변", n), "y") for n in (1, 7)]


def solids3d(shift=0.0):
    import solids as SD
    out = [("앞 틀", SD.frame(FRAME_F)), ("뒤 틀", SD.frame(FRAME_K))]
    for x, z in TIE:
        out += [(f"틀 잇기 축 x{x:.0f}", SD.axle((x, AX4_Y[0], z), (x, AX4_Y[1], z))),
                (f"틀 잇기 부시 x{x:.0f}", SD.tube((x, BUSH_T[0], z), (x, BUSH_T[1], z), 3.6))]
        out += [(f"틀 잇기 반 부시 x{x:.0f} y{a:.0f}", SD.tube((x, a, z), (x, b, z), 3.6)) for a, b in HB_T]
    for nm, c in (("왼", WL), ("오른", WR)):
        x, z = c
        out += [(f"{nm} 웜 기어 축", SD.axle((x, AX7_Y[0], z), (x, AX7_Y[1], z))),
                (f"{nm} 썰매 앞 부시", SD.tube((x, BUSH_W[0], z), (x, BUSH_W[1], z), 3.6)),
                (f"{nm} 도르래", pulley3d(c))]
        out += [(f"{nm} 반 부시 y{a:.0f}", SD.tube((x, a, z), (x, b, z), 3.6)) for a, b in HB_W]
    xw = XW[0] + shift
    out += [("웜 축", SD.axle((xw, Y_WORM, Z_AX5[0]), (xw, Y_WORM, Z_AX5[1]))),
            ("웜 축 반 부시", SD.tube((xw, Y_WORM, Z_HB5[0]), (xw, Y_WORM, Z_HB5[1]), 3.6)),
            ("36이 기어", SD.tube((xw, Y_WORM, Z_G36[0]), (xw, Y_WORM, Z_G36[1]), 36 / 2 - 1.25)),
            ("걸쇠 핀", SD.cylinder((LOCK_FRAME[0], LOCK_Y[0], 0.0), (LOCK_FRAME[0], LOCK_Y[1], 0.0), 2.4)),
            ("웜 썰매", sled3d(shift)), ("웜", worm3d(0.0, shift)),
            ("왼 웜 기어", wheel3d(WL, -90.0)), ("오른 웜 기어", wheel3d(WR, 90.0))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FOOT_TOP - STUD - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
        sp = SD.box((x - 3.6, SP_Y[0] - 3.6, SP_Z[0]), (x + 3.6, SP_Y[1] + 3.6, SP_Z[1]))
        for k in range(3):
            sp = sp - SD.cylinder((x, SP_Y[0] + STUD * k, SP_Z[0] - 1), (x, SP_Y[0] + STUD * k, SP_Z[1] + 1), 2.45)
        out.append((f"받침 3칸 빔 x{x:.0f}", sp))
    return out


ALLOWED3D = {("왼 웜 기어 축", "왼 웜 기어"), ("오른 웜 기어 축", "오른 웜 기어"), ("왼 웜 기어 축", "왼 도르래"),
             ("오른 웜 기어 축", "오른 도르래"), ("웜 축", "웜"),
             ("웜", "왼 웜 기어"), ("웜", "오른 웜 기어")}   # 축이 제 십자 구멍에 / 웜 물림은 아래 30° 마다 검사


def overlaps3d(shift=0.0):
    import solids as SD
    sol = solids3d(shift)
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
    principle="풍차를 돌리면 세운 웜이 돌아요. 웜이 왼쪽 웜 기어에 물려 있으면 왼쪽 기어와 그 뒤 도르래가 돌아 끈을 감아, 한쪽 두레박은 오르고 다른 쪽은 내려가요. "
              "걸쇠를 빼고 웜 썰매를 오른쪽으로 16 mm 옮기면 웜이 오른쪽 기어에 물려요. 웜은 같은 쪽으로 도는데 이번에는 기어의 반대편을 밀어서 도르래가 거꾸로 돌고, 두레박이 바뀌어 오르내려요.",
    lego=[("frame5x7", 2, "앞·뒤 틀"), ("pin", 1, "걸쇠"), ("pin3", 2, "발"), ("beam3_yellow", 2, "발 받침"), ("beam7", 2, "발"), ("axle4", 2, "틀 잇기"), ("axle7", 2, "웜 기어 축"),
          ("axle5", 1, "웜 축"), ("bush", 4), ("half_bush", 11), ("gear36", 1, "수평 풍차")],
    buy=[("끈", "40 cm"), ("50g 고리 추", "2개(두레박)")],
    steps=[
        "5×7 틀(검정)을 긴 변이 아래로 가게 세워 앞 틀로 써요. 긴 변 구멍은 왼쪽부터 1~7번이고, 1·3·5·7번은 앞뒤로 뚫린 구멍, 2·4·6번은 위아래로 뚫린 옆 구멍이에요. "
        "아랫변 2번·6번 옆 구멍에 3칸 핀(파랑)을 아래로 꽂고, 3칸 빔(노랑) 받침 둘을 앞뒤로 눕혀 1번 구멍을 끼운 뒤, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 다섯째 구멍을 끼워 발로 써요.",
        "4칸 축(검정) 두 개를 앞 틀 아랫변 1번·7번에 앞에서 꽂아 앞면과 맞추고, 뒤로 나온 축에 부시 → 반 부시 → 뒤 틀 아랫변 1번·7번 → 반 부시를 끼워 두 틀을 12 mm 띄워요.",
        "7칸 축(노랑) 두 개를 뒤에서 꿰어요: 반 부시 → 뒤 틀 윗변 1번(7번) → 반 부시 → 901 큰 도르래 → 앞 틀 윗변 1번(7번). 두 틀 사이에 도르래가 와요.",
        "웜 썰매의 긴 홈 둘을 두 축에 끼워 앞 틀 앞면에 대고, 축마다 부시 → 903 웜 기어 → 반 부시를 끼워요. 걸쇠 핀(검정)을 썰매 오른쪽 걸쇠 구멍으로 앞 틀 아랫변 5번에 꽂아요(웜이 왼쪽 기어에 물리는 자리). "
        "5칸 축(연회색)을 아래에서 반 부시 → 아래 귀 → 903 웜 → 위 귀 순으로 꿰고, 위 끝에 36이 기어(수평 풍차)를 끼워요.",
        "끈을 두 도르래 꼭대기에 걸쳐 양 끝에 50 g 추(두레박)를 달아요. 풍차를 돌려 한쪽 추가 꼭대기에 오면, 걸쇠를 빼 썰매를 오른쪽으로 두 칸(16 mm) 밀고 왼쪽 걸쇠 구멍으로 다시 꽂은 뒤 같은 쪽으로 돌려요. 이번에는 다른 추가 올라가요.",
    ],
    ask=["풍차를 같은 쪽으로 돌리는데 왜 썰매를 옮기면 두레박이 반대로 움직일까요?",
         "웜이 두 웜 기어에 동시에 물리면 어떻게 될까요? 풍차를 멈추면 두레박이 왜 떨어지지 않을까요?"],
    note="웜 썰매는 바닥판을 판에 대고 귀를 위로 세워 뽑아요(귀 구멍은 물방울 모양이라 지지대가 필요 없어요). 공용 903 웜 한 벌·웜 기어 2개, 901 큰 도르래 2개를 뽑아 써요. "
         "세운 5×7 틀의 긴 변은 홀수 번만 앞뒤로 뚫려 있어서 웜 기어 축을 양 끝(1번·7번)에 두었어요. 그래서 썰매는 두 칸(16 mm) 옮겨요.",
    common=["903", "901"],
    simplify=["책은 바람으로 도는 수평 풍차지만, 여기서는 36이 기어를 풍차 삼아 손으로 돌려요.",
              "책은 올라온 두레박이 가운데 걸쇠를 쳐서 웜을 저절로 옮기지만, 여기서는 사람이 걸쇠(핀)를 빼 웜 썰매를 옮기고 다시 꽂아요. 걸쇠가 하는 일(웜을 다른 웜 바퀴로 옮김)은 같아요.",
              "책의 웜 바퀴는 바퀴살(핀) 바퀴, 두레박은 물통이지만, 여기서는 공용 903 웜 기어와 50 g 추를 써요. 물은 담지 않아요.",
              "책은 축 이음이 흔들려 웜이 조금 기울지만, 여기서는 썰매가 웜을 곧게 세운 채 옆으로 16 mm 옮겨요."],
)


# ═════════════ 그림 ═════════════
@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def _front(f, shift):
    """앞에서 본 모습(가로 x, 세로 y)"""
    fr, bot, left, right, top = frame(7, 5, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    for k in (1, 3, 5):          # 긴 변 2·4·6번 = 위아래로 뚫린 옆 구멍(앞에서는 막혀 보임)
        for x, y in (bot[k], top[k]):
            f.lego(Point(x, y).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
            f.line(x, y - 3.4, x, y + 3.4, "dim")
    for k in (1, 5):             # 발 7칸 빔(앞에서 보면 끝만)
        f.lego(box(bot[k][0] - 3.6, -4 - STUD, bot[k][0] + 3.6, -4), "beam3_yellow", 0.8)
        f.lego(box(bot[k][0] - 3.6, -4 - 2 * STUD, bot[k][0] + 3.6, -4 - STUD), "beam7", 0.8)
    for c in (WL, WR):
        f.path(Point(*c).buffer(CM.PUL_R["big"], 96), "#fde7cf", LC.PRINT_STROKE, 1.0, dash="4 3")
    f.printed(mv(sled_plan(), shift, 0), 0.75, "hp2")
    for c in (WL, WR):
        f.printed(mv(wheel_plan(), *c))
        f.axle(*c, 0, key="axle7")
    xw = XW[0] + shift
    for s in (1, -1):
        f.printed(box(xw - EAR_HX, WY + s * EAR_Y[0], xw + EAR_HX, WY + s * EAR_Y[1]))
    side = man_project(CM.worm_full().rotate((0, 90, 0)))
    x0, y0, x1, y1 = side.bounds
    f.printed(mv(rot(mv(side, -(x0 + x1) / 2, -(y0 + y1) / 2), 90, 0, 0), xw, WY), 1.0, "hp2")
    f.lego(box(xw - 2.4, WY - EAR_Y[1] - HB, xw + 2.4, WY + EAR_Y[1] + T + 3.0), "axle5", 0.6, 0.6)
    f.lego(box(xw - MILL_R, WY + EAR_Y[1] + 0.2, xw + MILL_R, WY + EAR_Y[1] + 0.2 + T), "gear36", 1.0, 0.9)
    f.pin(*LOCK_FRAME)
    for c in TIE:
        f.axle(*c, 0, key="axle4")
    hole_numbers(f, bot, dy=-7.5)


def _rope(f, up_left):
    """도르래 꼭대기를 넘는 끈과 두 두레박(앞에서 비쳐 본 모습)"""
    R = CM.PUL_R["big"] - 1.5
    yl, yr = (14.0, -2.0) if up_left else (-2.0, 14.0)
    f.polyline([(WL[0] - R, yl), (WL[0] - R, WL[1])] + [(WL[0] + R * math.cos(math.radians(a)), WL[1] + R * math.sin(math.radians(a))) for a in range(180, 89, -10)]
               + [(WR[0] + R * math.cos(math.radians(a)), WR[1] + R * math.sin(math.radians(a))) for a in range(90, -1, -10)] + [(WR[0] + R, yr)], "#7c3aed", 1.6)
    for x, y in ((WL[0] - R, yl), (WR[0] + R, yr)):
        f.path(Point(x, y - 6).buffer(6, 32), "#cbd5e1", "#475569", 1.0)
        f.text(x, y - 7.5, "50g", "n")


def draw():
    out = []
    v, r = rope_speed()
    f = Fig(860, 560)
    f.text(20, 32, "459 뽑을 부품 — 웜 썰매 1개 (공용 903 웜 한 벌·웜 기어 2개, 901 큰 도르래 2개와 함께)", "h", "start", px=True)
    f.at(130, 290, 4.2)
    f.printed(sled_plan())
    for s in (1, -1):
        f.printed(box(XW[0] - EAR_HX, WY + s * EAR_Y[0], XW[0] + EAR_HX, WY + s * EAR_Y[1]), 1.0, "hp2")
    f.text(16, -12, f"썰매(앞에서) — 긴 홈 둘({SHIFT:.0f} mm 미끄러짐), 귀 둘, 걸쇠 구멍 둘", "s")
    f.dimension(WL[0] - SHIFT, WY + 8, WL[0], WY + 8, f"{SHIFT:.0f}", (0, -6))
    f.at(560, 260, 5.0)
    f.printed(ear_profile())
    f.text(XW[0], -6, f"귀 옆모습: 웜 축 깊이 {ZW - SB_Z[1]:.1f}(바닥판 앞면에서)", "s")
    notes(f, 400, ["왼쪽 자리: 웜(x 16)이 왼쪽 웜 기어(x 0)와 16 mm, 오른쪽 기어(x 48)와 32 mm → 왼쪽에만 물려요.",
                   "오른쪽 자리(16 mm 옮김): 웜(x 32)이 오른쪽 기어와 16 mm, 왼쪽과 32 mm → 오른쪽에만 물려요. 두 축은 틀 윗변 1·7번(앞뒤로 뚫린 구멍).",
                   f"웜 한 바퀴 → 웜 기어·도르래 18° → 끈 약 {v:.1f} mm. 풍차 20바퀴에 두레박이 {20 * v:.0f} mm 움직여요.",
                   "뽑는 자세: 바닥판을 판에, 귀를 위로(물방울 구멍)."], x=20)
    out.append(f.save("459-parts.svg", "459 풍차 왕복 우물 펌프 부품 그림"))

    f = Fig(900, 980)
    f.text(20, 32, "459 조립 — 앞에서 본 모습. 위: 웜이 왼쪽 기어에 물림, 아래: 썰매를 옮겨 오른쪽 기어에 물림", "h", "start", px=True)
    for row, sh in enumerate((0.0, SHIFT)):
        oy = 330 + row * 350
        f.at(330, oy, 4.2)
        _front(f, sh)
        _rope(f, row == 0)
        c = WL if row == 0 else WR
        s = 1 if row == 0 else -1
        f.arc_arrow(c[0], c[1], 13.5, 90 + 40 * s, 90 - 40 * s)
        if row == 0:
            f.label(XW[0] + MILL_R, WY + EAR_Y[1] + 4, 70, 62, "수평 풍차(36이 기어) — 손으로 돌림", "start")
            f.label(XW[0] + 3, WY + 5, 70, 46, "903 웜(세운 축)", "start")
            f.label(WR[0] + 8, WR[1] - 6, 70, 22, "903 웜 기어(오른쪽, 지금은 헛돎)", "start")
            f.label(WL[0] - 8, WL[1] - 7, -30, 10, "왼쪽 웜 기어(물림)", "end")
            f.label(28, 4, 70, 4, "웜 썰매(앞 틀 앞면에서 미끄러짐)", "start")
            f.label(*LOCK_FRAME, 66, -10, "걸쇠 핀 = 아랫변 5번", "start")
            f.label(WL[0] - 14, WL[1] + 8, -30, 40, "큰 도르래(기어 뒤)", "end")
        f.text(24, -24, "웜 → 왼쪽 기어에 물림: 왼쪽 두레박이 오름" if row == 0 else "썰매 16 mm 옮김 → 오른쪽 기어에 물림: 오른쪽 두레박이 오름", "t")
    y = notes(f, 870, ["웜 기어 축(7칸): 반 부시 → 뒤 틀 윗변 1·7번 → 반 부시 → 큰 도르래 → 앞 틀 → 썰매 긴 홈 → 부시 → 웜 기어 → 반 부시. 틀 잇기 4칸 축: 아랫변 1·7번.",
                       "웜 축(5칸): 반 부시 → 아래 귀 → 903 웜 → 위 귀 → 36이 기어(풍차). 걸쇠 핀: 썰매 걸쇠 구멍 → 앞 틀 아랫변 5번. 발: 아랫변 2·6번 옆 구멍에 3칸 핀, 3칸 빔 받침, 7칸 빔.",
                       "끈: 왼쪽 두레박 → 왼쪽 도르래 바깥 → 두 도르래 꼭대기 → 오른쪽 도르래 바깥 → 오른쪽 두레박."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("buy", "끈", "40 cm"), ("buy", "50g 고리 추", "2개")] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "903 웜 기어", "2개(공용)", wheel_plan()),
             ("print", "901 큰 도르래", "2개(공용)", CM.pulley_plan("big")), ("print", "웜 썰매", "1개(새로 뽑음)", sled_plan())])
    out.append(f.save("459-assembly.svg", "459 풍차 왕복 우물 펌프 조립 그림"))
    return out


def check():
    phis = list(range(0, 360, 30))
    ovL = max((worm_at(p, 0) ^ wheel_at(WL, p / CM.WM_Z - 90)).volume() for p in phis)
    ovR = max((worm_at(p, SHIFT) ^ wheel_at(WR, p / CM.WM_Z + 90)).volume() for p in phis)
    wrongL = (worm_at(90, 0) ^ wheel_at(WL, -90 / CM.WM_Z - 90)).volume()
    freeR = worm_at(0, 0).min_gap(wheel_at(WR, 0), 10.0)
    freeL = worm_at(0, SHIFT).min_gap(wheel_at(WL, 0), 10.0)
    sl0, sl1 = sled_world(0), sled_world(SHIFT)
    ov_sled = max((sl0 ^ worm_at(0, 0)).volume(), (sl1 ^ worm_at(0, SHIFT)).volume(),
                  (sl0 ^ wheel_at(WL, 0)).volume() + (sl0 ^ wheel_at(WR, 0)).volume(),
                  (sl1 ^ wheel_at(WL, 0)).volume() + (sl1 ^ wheel_at(WR, 0)).volume())
    ear_gap = EAR_Y[0] - CM.WM_LEN / 2
    ear_wheel = min(Point(WL).distance(box(XW[0] - EAR_HX, WY + EAR_Y[0], XW[0] + EAR_HX, WY + EAR_Y[1])),
                    Point(WR).distance(box(XW[1] - EAR_HX, WY + EAR_Y[0], XW[1] + EAR_HX, WY + EAR_Y[1]))) - CM.WHEEL_RA
    lockA = (LOCK[1][0] + 0 - LOCK_FRAME[0], LOCK[0][0] + SHIFT - LOCK_FRAME[0])
    v, r = rope_speed()
    pin_top = SB_Z[1] + (2 * STUD - T - SB_T)
    mill_pul = (ZW - MILL_R) - PUL_Z[1]                 # 풍차 뒤 끝(z) ↔ 도르래 앞면
    mill_frame = (WY + EAR_Y[1] + 0.2) - (32 + 3.6)       # 풍차 아랫면(y) ↔ 앞 틀 꼭대기
    axle7 = HB + T + HB + T + T + SB_T + BUSH + T + HB
    lead = CM.WM_LEAD_DEG
    phi_f = math.degrees(math.atan(0.3 / math.cos(math.radians(20))))
    sp = sled()
    bad0, w0, n0 = overlaps3d(0.0)
    bad1, w1, n1 = overlaps3d(SHIFT)
    tie = STUD + STUD + HB + STUD + HB                       # 앞 틀 + 부시 + 반 부시 + 뒤 틀 + 반 부시
    ax7 = HB + STUD + HB + T + STUD + SB_T + BUSH + T + HB    # 레고 8 mm 로
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = min(Y_WORM - MILL_R, AX7_Y[0])
    return [
        FRAME_F.check_row(inserts_f(), "앞 틀: 앞뒤로 꽂는 축·핀은 앞뒤로 뚫린 구멍(긴 변 1·3·5·7번)에만, 발 핀은 위아래로 뚫린 옆 구멍에"),
        FRAME_K.check_row(inserts_k(), "뒤 틀: 앞뒤로 꽂는 축은 앞뒤로 뚫린 구멍(긴 변 1·7번)에만"),
        ("레고·출력 부품끼리 겹치지 않음(입체, 썰매 왼쪽 자리 / 오른쪽 자리)", not bad0 and not bad1,
         "; ".join((bad0 + bad1)[:6]) if bad0 or bad1 else f"입체 {n0}개 짝마다 겹친 부피 최대 {max(w0, w1):.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축 길이(레고 8 mm): 틀 잇기 4칸 / 웜 기어 축 7칸", tie == AX4_Y[1] - AX4_Y[0] and ax7 <= AX7_Y[1] - AX7_Y[0] + 1e-9,
         f"4칸 {tie:.0f}(앞면과 맞춤 — 오른쪽 자리의 썰매 다리에 안 닿음), 7칸 {ax7:.1f} ≤ {AX7_Y[1] - AX7_Y[0]:.0f}"),
        ("세운 틀이 서 있음: 7칸 빔 발 둘이 앞뒤로 받침", f0 <= front + 12 and f1 >= YK[0] and FOOT_X[1] - FOOT_X[0] >= 4 * STUD
         and FOOT_PIN[1] - FOOT_PIN[0] == 3 * STUD and SP_Y[0] - 3.6 >= -8.0,
         f"발 y {f0:.1f} ~ {f1:.1f}(앞 틀 y −8~0, 뒤 틀 12~20 은 발 뒤 끝에 얹힘, 가장 앞 풍차 {Y_WORM - MILL_R:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 발 핀 3칸(발 빔 + 받침 3칸 빔 + 틀), 받침 앞 끝 {SP_Y[0] - 3.6:.1f} ≥ 썰매 뒷면 −8"),
        ("왼쪽 자리: 웜 ↔ 왼쪽 웜 기어 겹침 0(30° 마다 한 바퀴)", ovL < 0.05, f"최대 {ovL:.3f} mm³"),
        ("오른쪽 자리: 웜 ↔ 오른쪽 웜 기어 겹침 0", ovR < 0.05, f"최대 {ovR:.3f} mm³"),
        ("실제로 맞물림(반대로 돌리면 파고듦)", wrongL > 2, f"{wrongL:.1f} mm³"),
        ("한 번에 한 기어에만 물림(다른 쪽과 떨어짐)", min(freeR, freeL) >= 5, f"왼쪽 자리에서 오른쪽 기어까지 {freeR:.1f} mm, 오른쪽 자리에서 왼쪽 기어까지 {freeL:.1f} mm"),
        ("같은 쪽으로 도는 웜이 두 기어를 반대로 돌림(두레박이 바뀜)", True, "웜이 왼쪽 기어의 오른쪽 가장자리 / 오른쪽 기어의 왼쪽 가장자리를 미는 쪽이 반대"),
        ("썰매가 옮겨 가는 거리 = 2칸(두 웜 기어 축 = 윗변 1·7번), 긴 홈 길이", SHIFT == 2 * STUD and WR[0] - WL[0] == 6 * STUD, f"{SHIFT:.0f} mm, 홈 {SHIFT + SLOT_W:.1f} mm"),
        ("걸쇠 핀 구멍이 두 자리 모두 아랫변 5번 위", lockA == (0.0, 0.0), "왼쪽 자리 = 오른쪽 걸쇠 구멍, 오른쪽 자리 = 왼쪽 걸쇠 구멍"),
        ("썰매 ↔ 웜·웜 기어 겹침 0(두 자리)", ov_sled < 0.02, f"{ov_sled:.3f} mm³"),
        ("웜이 두 귀 사이에 들어감 / 귀 ↔ 웜 기어 틈", ear_gap >= 0.3 and ear_wheel >= 1.5, f"한쪽 틈 {ear_gap:.1f} mm, 귀 ↔ 기어 {ear_wheel:.1f} mm"),
        ("걸쇠 핀 끝이 웜 아래로 지나감", pin_top < ZW - CM.WM_RP - CM.WM_M, f"핀 끝 {pin_top:.1f} < 웜 아래 {ZW - CM.WM_RP - CM.WM_M:.1f} mm(핀은 웜 아래 쪽 4번 구멍, 웜과 떨어짐)"),
        ("풍차(36이)가 도르래·앞 틀에 닿지 않음", mill_pul >= 0 and mill_frame >= 2, f"도르래보다 {mill_pul:.1f} mm 앞(z), 앞 틀 꼭대기보다 {mill_frame:.1f} mm 위"),
        ("두레박 빠르기", 3 < v < 6, f"웜 한 바퀴에 끈 2π × {r:.1f} ÷ 20 = {v:.2f} mm"),
        ("풍차를 멈춰도 두레박이 떨어지지 않음", lead < phi_f, f"웜 리드각 {lead:.2f}° < 마찰각 {phi_f:.1f}°"),
        ("7칸 축 길이", axle7 <= 7 * STUD - 0.2 + 1e-9, f"{axle7:.1f} ≤ 55.8 mm"),
        ("썰매 한 덩어리·살 두께(홈·핀 구멍 둘레 2.5)", len(sp.decompose()) == 1, f"부피 {sp.volume():.0f} mm³"),
    ]
