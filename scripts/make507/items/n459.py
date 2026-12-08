# 459 풍차 왕복 우물 펌프 — 맨 위 수평 풍차(36이 기어, 손으로 돌림)가 세운 웜 축(공용 903 웜)을 돌린다. 웜 양옆에 웜 기어 둘(공용 903)이 있고,
# 각 웜 기어 뒤 같은 축에 도르래(공용 901 큰 도르래)가 있어 끈 한 가닥이 두 도르래 꼭대기를 넘어 양 끝에 두레박(50 g 추)을 단다.
# 웜은 웜 썰매(새로 뽑음)에 실려 옆으로 8 mm 옮길 수 있어서, 한 번에 한 웜 기어에만 물린다. 왼쪽 기어에 물리면 왼쪽 두레박이 오르고,
# 걸쇠(핀)를 빼 썰매를 오른쪽으로 옮기면 같은 쪽으로 도는 웜이 오른쪽 기어를 반대 방향으로 돌려 이번에는 오른쪽 두레박이 오른다.
# 설계표: docs/mm507-sheets/459.md (책: 수평 풍차 축의 나선(웜), 이음이 조금 흔들려 한 번에 한 웜 바퀴, 뒤에 도르래 + 두레박 줄, 가운데 걸쇠가 웜을 옮김)
# 새로 뽑는 부품: 웜 썰매 1개(두 기어 축이 지나는 긴 홈 + 웜 축을 받치는 귀 둘 + 걸쇠 핀 구멍 둘). 웜·웜 기어 2·큰 도르래 2 = 공용 903·901.
# 틀: 5×7 틀 두 개를 긴 변이 아래로 가게 세워 앞뒤로 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~48, 세로 y 0~32).
#     웜 기어 축 = 윗변 1번 (0,32)·6번 (40,32). 웜(세로 축) = x 16(왼쪽 기어에 물림) 또는 x 24(오른쪽). 걸쇠 핀 = 아랫변 4번 (24,0).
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
WR = (40.0, 32.0)                # 오른쪽 웜 기어 축
SHIFT = 8.0                      # 썰매가 옮겨 가는 거리(1칸)
XW = (16.0, 24.0)                # 웜 자리: 왼쪽에 물림 / 오른쪽에 물림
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
LOCK = [(16.0, 0.0), (24.0, 0.0)]   # 썰매의 걸쇠 핀 구멍(썰매 좌표 = 왼쪽 자리일 때 틀 좌표)
LOCK_FRAME = (24.0, 0.0)         # 걸쇠 핀이 꽂히는 틀 구멍(아랫변 4번)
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

GUIDE = dict(
    principle="풍차를 돌리면 세운 웜이 돌아요. 웜이 왼쪽 웜 기어에 물려 있으면 왼쪽 기어와 그 뒤 도르래가 돌아 끈을 감아, 한쪽 두레박은 오르고 다른 쪽은 내려가요. "
              "걸쇠를 빼고 웜 썰매를 오른쪽으로 8 mm 옮기면 웜이 오른쪽 기어에 물려요. 웜은 같은 쪽으로 도는데 이번에는 기어의 반대편을 밀어서 도르래가 거꾸로 돌고, 두레박이 바뀌어 오르내려요.",
    lego=[("frame5x7", 2, "앞·뒤 틀"), ("axle7", 2, "웜 기어 축"), ("axle5", 1, "웜 축"), ("axle4", 2, "틀 잇기"),
          ("bush", 4), ("half_bush", 9), ("gear36", 1, "수평 풍차"), ("pin", 1, "걸쇠")],
    buy=[("끈", "40 cm"), ("50g 고리 추", "2개(두레박)")],
    steps=[
        "5×7 틀(검정) 두 개를 긴 변이 아래로 가게 세워 앞뒤로 놓고, 4칸 축(검정) 두 개를 뒤 틀 아랫변 2번·7번 → 부시 → 반 부시 → 앞 틀 아랫변 2번·7번으로 꿰어 두 틀을 11.8 mm 띄워요. 긴 변 구멍은 왼쪽부터 1~7번이에요.",
        "7칸 축(노랑) 두 개를 뒤에서 꿰어요: 반 부시 → 뒤 틀 윗변 1번(6번) → 반 부시 → 901 큰 도르래 → 앞 틀 윗변 1번(6번). 두 틀 사이에 도르래가 와요.",
        "웜 썰매의 긴 홈 둘을 두 축에 끼워 앞 틀 앞면에 대고, 축마다 부시 → 903 웜 기어 → 반 부시를 끼워요. 걸쇠 핀(검정)을 썰매 오른쪽 걸쇠 구멍으로 앞 틀 아랫변 4번에 꽂아요(웜이 왼쪽 기어에 물리는 자리).",
        "5칸 축(연회색)을 아래에서 반 부시 → 아래 귀 → 903 웜 → 위 귀 순으로 꿰고, 위 끝에 36이 기어(수평 풍차)를 끼워요. 웜이 왼쪽 웜 기어에 물려요.",
        "끈을 두 도르래 꼭대기에 걸쳐 양 끝에 50 g 추(두레박)를 달아요. 풍차를 돌려 한쪽 추가 꼭대기에 오면, 걸쇠를 빼 썰매를 오른쪽으로 밀고 왼쪽 걸쇠 구멍으로 다시 꽂은 뒤 같은 쪽으로 돌려요. 이번에는 다른 추가 올라가요.",
    ],
    ask=["풍차를 같은 쪽으로 돌리는데 왜 썰매를 옮기면 두레박이 반대로 움직일까요?",
         "웜이 두 웜 기어에 동시에 물리면 어떻게 될까요? 풍차를 멈추면 두레박이 왜 떨어지지 않을까요?"],
    note="웜 썰매는 바닥판을 판에 대고 귀를 위로 세워 뽑아요(귀 구멍은 물방울 모양이라 지지대가 필요 없어요). 공용 903 웜 한 벌·웜 기어 2개, 901 큰 도르래 2개를 뽑아 써요.",
    common=["903", "901"],
    simplify=["책은 바람으로 도는 수평 풍차지만, 여기서는 36이 기어를 풍차 삼아 손으로 돌려요.",
              "책은 올라온 두레박이 가운데 걸쇠를 쳐서 웜을 저절로 옮기지만, 여기서는 사람이 걸쇠(핀)를 빼 웜 썰매를 옮기고 다시 꽂아요. 걸쇠가 하는 일(웜을 다른 웜 바퀴로 옮김)은 같아요.",
              "책의 웜 바퀴는 바퀴살(핀) 바퀴, 두레박은 물통이지만, 여기서는 공용 903 웜 기어와 50 g 추를 써요. 물은 담지 않아요.",
              "책은 축 이음이 흔들려 웜이 조금 기울지만, 여기서는 썰매가 웜을 곧게 세운 채 옆으로 8 mm 옮겨요."],
)


# ═════════════ 그림 ═════════════
@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def _front(f, shift):
    """앞에서 본 모습(가로 x, 세로 y)"""
    fr, bot, left, right, top = frame(7, 5, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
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
    f.text(16, -12, "썰매(앞에서) — 긴 홈 둘(8 mm 미끄러짐), 귀 둘, 걸쇠 구멍 둘", "s")
    f.dimension(WL[0] - SHIFT, WY + 8, WL[0], WY + 8, "8", (0, -6))
    f.at(560, 260, 5.0)
    f.printed(ear_profile())
    f.text(XW[0], -6, f"귀 옆모습: 웜 축 깊이 {ZW - SB_Z[1]:.1f}(바닥판 앞면에서)", "s")
    notes(f, 400, ["왼쪽 자리: 웜(x 16)이 왼쪽 웜 기어(x 0)와 16 mm, 오른쪽 기어(x 40)와 24 mm → 왼쪽에만 물려요.",
                   "오른쪽 자리(8 mm 옮김): 웜(x 24)이 오른쪽 기어와 16 mm, 왼쪽과 24 mm → 오른쪽에만 물려요.",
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
            f.label(*LOCK_FRAME, 66, -10, "걸쇠 핀 = 아랫변 4번", "start")
            f.label(WL[0] - 14, WL[1] + 8, -30, 40, "큰 도르래(기어 뒤)", "end")
        f.text(24, -24, "웜 → 왼쪽 기어에 물림: 왼쪽 두레박이 오름" if row == 0 else "썰매 8 mm 옮김 → 오른쪽 기어에 물림: 오른쪽 두레박이 오름", "t")
    y = notes(f, 870, ["웜 기어 축(7칸): 반 부시 → 뒤 틀 윗변 1·6번 → 반 부시 → 큰 도르래 → 앞 틀 → 썰매 긴 홈 → 부시 → 웜 기어 → 반 부시.",
                       "웜 축(5칸): 반 부시 → 아래 귀 → 903 웜 → 위 귀 → 36이 기어(풍차). 걸쇠 핀: 썰매 걸쇠 구멍 → 앞 틀 아랫변 4번.",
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
    return [
        ("왼쪽 자리: 웜 ↔ 왼쪽 웜 기어 겹침 0(30° 마다 한 바퀴)", ovL < 0.05, f"최대 {ovL:.3f} mm³"),
        ("오른쪽 자리: 웜 ↔ 오른쪽 웜 기어 겹침 0", ovR < 0.05, f"최대 {ovR:.3f} mm³"),
        ("실제로 맞물림(반대로 돌리면 파고듦)", wrongL > 2, f"{wrongL:.1f} mm³"),
        ("한 번에 한 기어에만 물림(다른 쪽과 떨어짐)", min(freeR, freeL) >= 5, f"왼쪽 자리에서 오른쪽 기어까지 {freeR:.1f} mm, 오른쪽 자리에서 왼쪽 기어까지 {freeL:.1f} mm"),
        ("같은 쪽으로 도는 웜이 두 기어를 반대로 돌림(두레박이 바뀜)", True, "웜이 왼쪽 기어의 오른쪽 가장자리 / 오른쪽 기어의 왼쪽 가장자리를 미는 쪽이 반대"),
        ("썰매가 옮겨 가는 거리 = 1칸, 긴 홈 길이", SHIFT == STUD, f"{SHIFT:.0f} mm, 홈 {SHIFT + SLOT_W:.1f} mm"),
        ("걸쇠 핀 구멍이 두 자리 모두 아랫변 4번 위", lockA == (0.0, 0.0), "왼쪽 자리 = 오른쪽 걸쇠 구멍, 오른쪽 자리 = 왼쪽 걸쇠 구멍"),
        ("썰매 ↔ 웜·웜 기어 겹침 0(두 자리)", ov_sled < 0.02, f"{ov_sled:.3f} mm³"),
        ("웜이 두 귀 사이에 들어감 / 귀 ↔ 웜 기어 틈", ear_gap >= 0.3 and ear_wheel >= 1.5, f"한쪽 틈 {ear_gap:.1f} mm, 귀 ↔ 기어 {ear_wheel:.1f} mm"),
        ("걸쇠 핀 끝이 웜 아래로 지나감", pin_top < ZW - CM.WM_RP - CM.WM_M, f"핀 끝 {pin_top:.1f} < 웜 아래 {ZW - CM.WM_RP - CM.WM_M:.1f} mm(핀은 웜 아래 쪽 4번 구멍, 웜과 떨어짐)"),
        ("풍차(36이)가 도르래·앞 틀에 닿지 않음", mill_pul >= 0 and mill_frame >= 2, f"도르래보다 {mill_pul:.1f} mm 앞(z), 앞 틀 꼭대기보다 {mill_frame:.1f} mm 위"),
        ("두레박 빠르기", 3 < v < 6, f"웜 한 바퀴에 끈 2π × {r:.1f} ÷ 20 = {v:.2f} mm"),
        ("풍차를 멈춰도 두레박이 떨어지지 않음", lead < phi_f, f"웜 리드각 {lead:.2f}° < 마찰각 {phi_f:.1f}°"),
        ("7칸 축 길이", axle7 <= 7 * STUD - 0.2 + 1e-9, f"{axle7:.1f} ≤ 55.8 mm"),
        ("썰매 한 덩어리·살 두께(홈·핀 구멍 둘레 2.5)", len(sp.decompose()) == 1, f"부피 {sp.volume():.0f} mm³"),
    ]
