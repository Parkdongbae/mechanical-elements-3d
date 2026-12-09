# 265 원뿔 마찰 변속 — 원뿔 드럼이 같은 빠르기로 돌고, 그 겉면에 눌려 구르는 마찰 바퀴(롤러)를 원뿔 길이 방향으로 옮기면
# 롤러가 닿는 곳의 굵기(반지름)가 바뀌어 롤러 빠르기가 바뀐다. 굵은 쪽에서 빠르고 가는 쪽에서 느리다.
# 설계표: docs/mm507-sheets/265.md (롤러 각속도 = 드럼 각속도 × R(s) / 롤러 반지름)
# 7×11 틀 둘을 세워 마주 놓고(사이 73 mm), 왼변 5번 구멍에 원뿔 축, 오른변 7번 구멍에 흔들 팔 받침 축.
# 흔들 팔(7칸 빔 2개)의 끝 구멍에 롤러 축을 꿰고, 롤러는 상자의 작은 바퀴(고무 타이어 Ø24). 팔 무게와 흰 고무줄이
# 롤러를 원뿔에 눌러 준다. 롤러 축은 원뿔 축과 나란하고, 팔이 기울며 원뿔 굵기를 따라 오르내린다.
# 원뿔은 넓은 끝을 바닥에 세워 뽑는다(비탈 11°).
# 틀 구멍(Studio 부품 자료 39794, holes.py): 7×11 틀은 네 변 홀수 번만 틀 면을 앞뒤로 꿰뚫고, 짝수 번은 옆 구멍(틀 면을 따라 뚫림)이다.
#   그래서 전에 쓰던 왼변 4번(원뿔 축)·오른변 2번(고무줄 핀)에는 앞뒤로 꽂을 수 없다.
#   → 원뿔 축을 왼변 5번(한 칸 위), 고무줄 핀을 오른변 3번으로 옮겼다. 팔 받침 축(오른변 7번)은 그대로라 팔이 조금 더 서지만
#     (수평에서 +6° ~ +19°) 롤러는 그대로 원뿔 위에 얹혀 닿는 곳·빠르기 비는 바뀌지 않는다.
#   팔 받침 축(12칸 = 96)은 두 틀 바깥끼리(89)보다 7 mm 만 길어 바깥에 부시를 끼울 수 없으므로, 부시 둘을 두 팔 안쪽에 끼워
#     팔과 함께 두 틀 사이에 물리게 했다(축이 앞뒤로 빠지지 않음).
# 조립 좌표(단계 그림·구멍·겹침 검사): x = 틀 가로, y = 축 방향 z(앞 틀 안쪽 면 0, 손잡이 쪽 = 앞 = −y), z = 틀 세로(위) → world().
#   원뿔·축·부시는 축 둘레로 대칭이라 이렇게 바꾼 자리에 그대로 놓는다.
# 두 틀은 12칸 축 둘로 이어져 앞뒤 89 mm 로 서므로 발이 필요 없다.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 265
NAME = "원뿔 마찰 변속"

# ── 배치(틀 정면, 7×11 틀 좌표: 왼쪽 아래 구멍 (−24, 0)) ──
CONE = (-24.0, 32.0)       # 원뿔 축 = 왼변 5번
PIV = (24.0, 48.0)         # 흔들 팔 받침 축 = 오른변 7번
ARM = 6 * STUD             # 팔 길이 48(7칸 빔 1번 ~ 7번 구멍)
BAND_ARM = 2 * STUD        # 고무줄 거는 핀 = 팔 3번 구멍(받침에서 16)
ANCHOR = (24.0, 16.0)      # 고무줄 다른 끝 = 오른변 3번 구멍의 핀
GAP = 73.0                 # 두 틀 안쪽 면 사이(앞 틀 안쪽 면 z=0)
ARM_Z = ((0.5, 8.3), (GAP - 8.3, GAP - 0.5))   # 팔 두 개의 z 자리

# ── 원뿔 ──
CZ0, CZ1 = 9.0, 64.0       # 원뿔 z 자리(넓은 끝이 앞)
HC = CZ1 - CZ0             # 55
ZC0, ZC1 = 12.0, 52.0      # 롤러가 닿는 자리 범위
R_BIG, R_SMALL = 17.0, 9.0     # 롤러 축(원뿔 축과 나란히 원뿔 길이 내내 지남)이 원뿔 굵은 끝에 닿지 않게: 17 + 1.5 + 2.4 < 9 + 12
KS = (R_BIG - R_SMALL) / (ZC1 - ZC0)   # 비탈 0.3
FL_H, FL_R, LIP = 2.0, 1.5, 1.5
END_X, BORE = 8.0, 5.5

# ── 롤러(상자의 작은 바퀴: 타이어 Ø24×7, 흰 테) ──
RT, WT = 12.0, 7.0         # 타이어 반지름, 폭
EDGE = 1.0                 # 타이어 모서리 둥근 만큼(닿는 곳은 가장자리에서 1 mm 안)
GEAR_Z = (55.5, 63.3)      # 롤러 축의 12이 기어(빠르기 표시) 자리

# ── 조립 자리(축 방향 z 구간) ──
FT = H.THICK                                  # 레고 틀 두께 8
CONE_AX = (-15.0, 81.0)                       # 원뿔 축(12칸): 손잡이 ~ 뒤 틀 바깥 면
HANDLE_Z = (-FT - T, -FT)                     # 손잡이 20이 기어(7 mm 만 축에 걸림)
CONE_BUSH = [(0.5, 8.5), (CZ1 + 0.5, CZ1 + 8.5)]   # 원뿔 양옆 부시
PIV_AX = (-11.5, 84.5)                        # 팔 받침 축(12칸): 두 틀 바깥으로 3.5 mm 씩
PIV_BUSH = [(ARM_Z[0][1], ARM_Z[0][1] + 8.0), (ARM_Z[1][0] - 8.0, ARM_Z[1][0])]   # 두 팔 안쪽 부시
ROLLER_AX = (ARM_Z[0][0], ARM_Z[1][1])        # 롤러 축(9칸) 0.5 ~ 72.5
ARM_PIN = [(ARM_Z[0][0], ARM_Z[0][0] + 2 * STUD), (ARM_Z[1][1] - 2 * STUD, ARM_Z[1][1])]   # 팔 3번 구멍 핀(안쪽으로)
ANCHOR_PIN = [(-FT, FT), (GAP - FT, GAP + FT)]     # 틀 오른변 3번 핀(안쪽으로)


def world(p):
    """틀 앞에서 본 좌표 (x 가로, y 위, z 축 방향) → 조립 좌표 (x, y = z, z = y)"""
    return (p[0], p[2], p[1])


FRAMES = {"앞": H.Frame("frame7x11", at=(-24.0, -FT / 2, 0.0), i="+x", j="+z"),
          "뒤": H.Frame("frame7x11", at=(-24.0, GAP + FT / 2, 0.0), i="+x", j="+z")}
FRAME = FRAMES["앞"]


def cone_r(z):
    """틀 사이 z → 원뿔 겉면 반지름(닿는 자리 밖은 곧은 원기둥)"""
    return R_BIG - KS * (min(max(z, ZC0), ZC1) - ZC0)


def cone_profile():
    """원뿔 제 좌표(넓은 끝면에서 u, 반지름 r) 단면"""
    c = lambda u: cone_r(CZ0 + u)  # noqa: E731
    u_lip0 = HC - 2.0 - LIP
    pts = [(0, 0), (c(FL_H) + FL_R, 0), (c(FL_H) + FL_R, FL_H - 0.5), (c(FL_H), FL_H + FL_R - 0.5)]
    pts += [(c(ZC0 - CZ0), ZC0 - CZ0), (c(ZC1 - CZ0), ZC1 - CZ0)]
    pts += [(c(u_lip0), u_lip0), (c(u_lip0) + LIP, u_lip0 + LIP), (c(u_lip0) + LIP, HC), (0, HC)]
    return Polygon(pts)


def prof_r(prof, u):
    seg = prof.intersection(box(0, u - 1e-6, 100, u + 1e-6))
    return seg.bounds[2] if not seg.is_empty else 0.0


@lru_cache(None)
def cone_solid():
    body = CM.cross_section(cone_profile()).revolve(160)
    hole = CM.prism(P.cross_hole(), -1, END_X) + CM.prism(P.cross_hole(), HC - END_X, HC + 1)
    hole = hole + CM.prism(Point(0, 0).buffer(BORE / 2, 48), END_X - 0.01, HC - END_X + 0.01)
    return body - hole


PARTS = [
    dict(file="265-cone-drum.stl", label="원뿔 드럼", count=1, make=cone_solid, probe=None),
]

GUIDE = dict(
    principle="원뿔 드럼은 손잡이로 같은 빠르기로 돌려요. 그 위에 고무 타이어 롤러가 눌려 미끄러지지 않고 굴러요. 롤러를 원뿔의 굵은 쪽으로 밀면 "
              "닿는 곳의 둘레가 길어서 롤러가 빨리 돌고, 가는 쪽으로 밀면 천천히 돌아요. 롤러 빠르기 = 드럼 빠르기 × (닿는 곳 반지름 ÷ 롤러 반지름)이에요. "
              "롤러를 조금씩 옮기면 빠르기도 끊김 없이 바뀌어요.",
    lego=[("frame7x11", 2, "양쪽 받침(세움)"), ("axle12", 2, "원뿔 축·팔 받침 축"), ("axle9", 1, "롤러 축"), ("beam7", 2, "흔들 팔"),
          ("tire_small", 1, "롤러(타이어 + 흰 테)"), ("gear12", 1, "롤러 빠르기 표시"), ("gear20", 1, "손잡이"), ("bush", 4),
          ("pin", 4, "고무줄 걸이"), ("band_white", 2, "롤러 누르기")],
    steps=[
        "7×11 틀(자홍) 두 개를 짧은 변이 아래로 가게 세워 73 mm 떨어지게 마주 놓아요. 틀마다 왼변(아래에서 셈) 5번 = 원뿔 축, 오른변 7번 = 팔 받침 축, 오른변 3번 = 고무줄 핀이에요(모두 앞뒤로 꿰뚫는 홀수 번 구멍).",
        "12칸 축(빨강)을 앞 틀 왼변 5번 → 부시 → 원뿔 드럼(넓은 끝이 앞) → 부시 → 뒤 틀 5번으로 꿰고, 앞 끝에 20이 기어를 손잡이로 끼워요.",
        "다른 12칸 축을 앞 틀 오른변 7번 → 7칸 빔(하늘색, 흔들 팔) 1번 구멍 → 부시 → (빈칸) → 부시 → 다른 팔 1번 구멍 → 뒤 틀 7번으로 꿰어요. 두 팔은 틀 안쪽 면에 붙이고, 부시가 팔 안쪽을 받쳐요.",
        "9칸 축(연회색)에 작은 바퀴(타이어 + 흰 테)와 12이 기어(뒤쪽 끝)를 끼우고, 축 양 끝을 두 팔의 7번 구멍에 꽂아요. 바퀴가 원뿔 위에 얹혀요.",
        "팔마다 3번 구멍에 핀을 안쪽으로 꽂고, 틀 오른변 3번 구멍에도 핀을 안쪽으로 꽂아 흰 고무줄로 이어요. 손잡이를 돌리면서 바퀴를 손가락으로 앞뒤로 밀어 12이 기어 빠르기를 견주어 봐요.",
    ],
    ask=["원뿔을 한 바퀴 돌리는 동안, 롤러가 맨 앞(굵은 쪽)에 있을 때와 맨 뒤(가는 쪽)에 있을 때 롤러는 각각 몇 바퀴 돌까요?",
         "고무줄을 빼면 어떻게 될까요? 롤러를 원뿔에 누르는 힘이 왜 필요할까요?"],
    note="원뿔 드럼은 넓은 끝을 바닥에 세워 뽑아요(비탈 11°, 가는 끝 턱 아래 45°). 롤러가 미끄러지지 않게 겉면을 매끈하게(0.2 mm 층) 뽑고, 사포로 결을 살짝 다듬어도 좋아요. "
         "축을 밀어 넣기 쉽게 양 끝 8 mm 만 십자 구멍이에요.",
    common=[],
    simplify=["판화의 오목한 원뿔 대신 곧은 원뿔이에요. 롤러가 어디서나 한 점에서 닿게 하려고 설계표처럼 곧게 했어요.",
              "판화는 롤러 축이 원뿔 비탈과 나란히 기울어 있지만, 레고 구멍으로는 비스듬한 축을 잡을 수 없어서 롤러 축을 원뿔 축과 나란히 두고 "
              "흔들 팔로 오르내리게 했어요. 그래서 롤러 타이어는 원뿔 굵은 쪽 가장자리로 닿아요(닿는 곳 반지름은 아래 검사 숫자).",
              "롤러를 옮기는 포크 대신 손가락으로 바퀴를 밀어 옮겨요(바퀴 십자 구멍이 축을 따라 미끄러져요).",
              "롤러를 누르는 힘은 판화에 없어서 팔 무게와 흰 고무줄 2개로 더했어요.",
              "롤러 축이 원뿔 길이 내내 나란히 지나므로, 롤러가 가는 쪽에 있을 때도 축이 원뿔 굵은 끝에 닿지 않게 원뿔을 덜 뾰족하게(닿는 곳 지름 34 → 18) 했어요."],
)


# ═════════════ 계산 ═════════════
def roller_axle(zt):
    """타이어 앞 가장자리가 z = zt 일 때: 닿는 z, 닿는 반지름 R, 롤러 축 자리(팔 끝)"""
    zc = zt + EDGE
    R = cone_r(zc)
    d = R + RT - EDGE * 0.0                       # 닿는 곳: 원뿔 반지름 + 타이어 반지름(모서리 둥근 만큼은 닿는 z 에 넣음)
    # 원뿔 축 둘레 반지름 d 원과 받침 둘레 반지름 ARM 원의 위쪽 만남점
    cx, cy = CONE
    px, py = PIV
    dx, dy = px - cx, py - cy
    D = math.hypot(dx, dy)
    a = (d * d - ARM * ARM + D * D) / (2 * D)
    h = math.sqrt(max(0.0, d * d - a * a))
    mx, my = cx + a * dx / D, cy + a * dy / D
    x, y = mx - h * dy / D, my + h * dx / D
    return zc, R, (x, y)


def tire_range():
    return ARM_Z[0][1] + 0.5, GEAR_Z[0] - 0.5 - WT


def rows(n=6):
    z0, z1 = tire_range()
    out = []
    for zt in np.linspace(z0, z1, n):
        zc, R, (x, y) = roller_axle(zt)
        ang = math.degrees(math.atan2(y - PIV[1], x - PIV[0]))
        out.append((zt, zc, R, R / RT, (x, y), ang))
    return out


def band_point(rx, ry):
    """팔 3번 구멍(받침에서 16) 자리"""
    ux, uy = (rx - PIV[0]) / ARM, (ry - PIV[1]) / ARM
    return PIV[0] + BAND_ARM * ux, PIV[1] + BAND_ARM * uy


def overhang_deg(prof):
    worst = 0.0
    pts = list(prof.exterior.coords)
    for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
        if (r0 < 0.01 and r1 < 0.01) or abs(z1 - z0) < 1e-9:
            continue
        if z1 < z0:
            (r0, z0), (r1, z1) = (r1, z1), (r0, z0)
        mid = ((r0 + r1) / 2 + 0.05, (z0 + z1) / 2)
        if r1 > r0 and not prof.contains(Point(mid)):
            worst = max(worst, math.degrees(math.atan2(r1 - r0, z1 - z0)))
    return worst


# ═════════════ 그림 ═════════════
def _side_scene(f, zt, ghost=None):
    fr, bot, left, right, top = frame(7, 11, -24, 0)
    f.lego(fr, "frame7x11", 0.95)
    zc, R, (x, y) = roller_axle(zt)
    f.printed(Point(*CONE).buffer(R_BIG + FL_R, 96), 0.2)
    f.printed(Point(*CONE).buffer(R, 96), 0.9)
    if ghost is not None:
        _, _, (gx, gy) = roller_axle(ghost)
        g, _ = beam(7, PIV[0], PIV[1], math.degrees(math.atan2(gy - PIV[1], gx - PIV[0])))
        f.path(g, "none", C["lego_s"], 0.9, dash="4 3")
        f.path(Point(gx, gy).buffer(RT, 64), "none", C["lego_s"], 0.9, dash="4 3")
    f.lego(Point(x, y).buffer(RT, 64), "tire_small", 0.95)
    f.lego(Point(x, y).buffer(9.0, 64), "beam3_white", 0.95)
    ang = math.degrees(math.atan2(y - PIV[1], x - PIV[0]))
    g, pts = beam(7, PIV[0], PIV[1], ang)
    f.lego(g, "beam7", 0.9)
    bx, by = band_point(x, y)
    f.line(bx, by, *ANCHOR, "dim", extra=f' style="stroke:{LC.color_of("band_white")[1]};stroke-width:2.5"')
    f.pin(bx, by)
    f.pin(*ANCHOR)
    f.axle(*CONE, 0, key="axle12")
    f.axle(*PIV, 0, key="axle12")
    f.axle(x, y, 10, key="axle9")
    hole_numbers(f, left, dx=-7.5, dy=-1.0)
    hole_numbers(f, right, dx=7.5, dy=-1.0)
    return (x, y), R


def _front_scene(f, zt, title):
    """옆에서 본 모습: 가로 = z(왼쪽 = 앞 틀), 세로 = 높이(원뿔 축 높이를 0 으로)"""
    zc, R, (x, y) = roller_axle(zt)
    yo = -CONE[1]
    for x0 in (-T, GAP):
        f.lego(box(x0, -3.6 + yo, x0 + T, 83.6 + yo), "frame7x11", 0.55, 0.8)
    pts = list(cone_profile().exterior.coords)
    up = [(CZ0 + u, r) for r, u in pts]
    f.printed(Polygon([(zz, r) for zz, r in up] + [(zz, -r) for zz, r in up[::-1]]).buffer(0), 0.95)
    f.lego(box(-T - 8, -2.4, GAP + T, 2.4), "axle12", 0.9, 0.8)
    f.lego(box(-T - 8, -17, -T, 17), "gear20", 1.0, 0.8)
    ry = y + yo
    f.lego(box(0.5, ry - 2.4, GAP - 0.5, ry + 2.4), "axle9", 0.9, 0.8)
    f.lego(box(zt, ry - RT, zt + WT, ry + RT), "tire_small", 1.0, 0.9)
    f.lego(box(GEAR_Z[0], ry - 6.5, GEAR_Z[1], ry + 6.5), "gear12", 1.0, 0.8)
    for z0, z1 in ARM_Z:
        f.lego(box(z0, ry - 3.6, z1, ry + 3.6), "beam7", 0.8, 0.8)
    f.line(zc, ry - RT, zc, R, "dim", extra=f' style="stroke:{C["red"]};stroke-width:2"')
    f.text(GAP / 2, 83.6 + yo + 14, f"{title}: 닿는 반지름 {R:.1f} → 롤러 {R / RT:.2f} 배", "t")


def draw():
    out = []
    f = Fig(920, 520)
    f.text(20, 32, "265 원뿔 드럼 1개 — 넓은 끝이 바닥(뽑는 자세)", "h", "start", px=True)
    f.at(320, 360, 4.6)
    prof = cone_profile()
    sec = unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))])
    cut = unary_union([box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, END_X), box(-BORE / 2, END_X, BORE / 2, HC - END_X),
                       box(-P.AX_LEN / 2, HC - END_X, P.AX_LEN / 2, HC + 1)])
    f.printed(sec.difference(cut))
    u0, u1 = ZC0 - CZ0, ZC1 - CZ0
    f.text(0, -9, "축을 지나게 자른 모습", "s")
    f.label(R_BIG, u0, R_BIG + 8, u0 - 2, f"닿는 자리 앞 끝 지름 {2 * R_BIG:.0f}", "start")
    f.label(R_SMALL, u1, R_BIG + 8, u1 + 2, f"닿는 자리 뒤 끝 지름 {2 * R_SMALL:.0f}", "start")
    f.label(cone_r((ZC0 + ZC1) / 2), (u0 + u1) / 2, R_BIG + 8, (u0 + u1) / 2, f"비탈 {math.degrees(math.atan(KS)):.0f}°(매끈하게)", "start")
    f.dimension(-R_BIG - 6, 0, -R_BIG - 6, HC, f"{HC:.0f}", (-14, 4))
    f.label(-1.0, HC - 3, -R_BIG - 10, HC + 4, "십자 구멍(양 끝 8 mm)", "end")
    f.label(-1.6, HC / 2, -R_BIG - 10, HC / 2 - 4, "가운데 둥근 구멍 Ø5.5", "end")
    x0 = 640
    f.text(x0, 90, "롤러 자리마다(원뿔 1바퀴에 롤러 바퀴 수)", "t", "start", px=True)
    for j, h in enumerate(("닿는 z", "반지름", "롤러")):
        f.text(x0 + 30 + 75 * j, 112, h, "s", "middle", px=True)
    for i, (zt, zc, R, rt, xy, ang) in enumerate(rows()):
        for j, v in enumerate((f"{zc:.1f}", f"{R:.1f}", f"{rt:.2f} 배")):
            f.text(x0 + 30 + 75 * j, 130 + 17 * i, v, "s", "middle", px=True)
    notes(f, 250, ["롤러 = 상자의 작은 바퀴(타이어 Ø24).", "빠르기 = 닿는 곳 반지름 ÷ 12.", f"굵은 쪽 {R_BIG / RT:.1f} 배 ~ 가는 쪽 {R_SMALL / RT:.1f} 배."], x=x0)
    notes(f, 470, ["롤러가 원뿔 겉면을 미끄러지지 않고 굴러야 하므로, 겉면은 매끈하게 뽑고 롤러는 고무 타이어를 그대로 써요."], x=20)
    out.append(f.save("265-parts.svg", "265 원뿔 마찰 변속 부품 그림"))

    f = Fig(900, 860)
    f.text(20, 32, "265 조립 — 왼쪽: 틀 정면(구멍 번호), 오른쪽: 옆에서 본 모습(롤러 두 자리)", "h", "start", px=True)
    z0, z1 = tire_range()
    f.at(200, 470, 3.6)
    (x, y), R = _side_scene(f, z1, ghost=z0)
    f.label(*CONE, 32, 4, "왼변 5번: 원뿔 축(손잡이)", "start")
    f.label(*PIV, 32, 80, "오른변 7번: 팔 받침 축", "start")
    f.label(x + 6, y + 10, -10, 100, "롤러(작은 바퀴) — 점선: 굵은 쪽에 있을 때", "start")
    f.label(*ANCHOR, 32, 16, "오른변 3번: 고무줄 핀", "start")
    bx, by = band_point(x, y)
    f.label(bx, by, 32, 60, "팔 3번 구멍: 고무줄 핀", "start")
    f.text(0, -16, "틀 정면(앞 틀을 앞에서 본 모습)", "s")
    for k, (zt, title) in enumerate(((z0, "롤러가 앞(굵은 쪽)"), (z1, "롤러가 뒤(가는 쪽)"))):
        f.at(560, 250 + 270 * k, 2.6)
        _front_scene(f, zt, title)
    f.at(560, 250, 2.6)
    f.text(-T - 10, 20, "손잡이", "s", "end")
    f.text(-T / 2, 83.6 - CONE[1] + 3, "앞 틀", "s")
    f.text(GAP + T / 2, 83.6 - CONE[1] + 3, "뒤 틀", "s")
    y = notes(f, 670, ["원뿔 축 차례: 손잡이(20이 기어) → 앞 틀 → 부시 → 원뿔(넓은 끝이 앞) → 부시 → 뒤 틀.",
                       "팔 받침 축 차례: 앞 틀 → 팔 → 부시 → (빈칸) → 부시 → 팔 → 뒤 틀. 롤러 축(9칸)은 두 팔의 7번 구멍에 걸쳐요.",
                       "빨간 선: 롤러가 원뿔에 닿는 곳. 롤러는 타이어의 앞쪽(굵은 쪽) 가장자리로 닿아요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "원뿔 드럼", "1개", Point(0, 0).buffer(R_BIG, 64))])
    out.append(f.save("265-assembly.svg", "265 원뿔 마찰 변속 조립 그림"))
    return out


def inserts():
    """틀 구멍에 꽂는 것(앞·뒤 틀 같음): (이름, 자리, 꽂는 방향)"""
    return [("원뿔 축", ("왼변", 5), "y"), ("팔 받침 축", ("오른변", 7), "y"), ("고무줄 핀", ("오른변", 3), "y")]


def _cyl(xy, z0, z1, r, r_in=0.0):
    p0, p1 = world((*xy, z0)), world((*xy, z1))
    return S.tube(p0, p1, r, r_in) if r_in else S.cylinder(p0, p1, r)


def cone_at():
    """원뿔 드럼(조립 좌표): 넓은 끝 = z CZ0, 축 = +y"""
    return cone_solid().transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], world((*CONE, CZ0))))


def arm_solid(rxy, z0, z1):
    """7칸 빔(팔): 받침 축 ~ 롤러 축, 두께 z0~z1"""
    import manifold3d as mf
    body = mf.Manifold.batch_hull([_cyl(PIV, z0, z1, 3.6), _cyl(rxy, z0, z1, 3.6)])
    ux, uy = (rxy[0] - PIV[0]) / ARM, (rxy[1] - PIV[1]) / ARM
    holes = [_cyl((PIV[0] + ux * STUD * k, PIV[1] + uy * STUD * k), z0 - 1, z1 + 1, 2.45) for k in range(7)]
    return body - mf.Manifold.batch_boolean(holes, mf.OpType.Add)


def solids(zt):
    """[(이름, 입체)] 조립 좌표 — 롤러 앞 가장자리가 z = zt 일 때"""
    zc, R, rxy = roller_axle(zt)
    out = [(f"{k} 틀", S.frame(F)) for k, F in FRAMES.items()]
    out += [("원뿔 축", _cyl(CONE, *CONE_AX, 2.4)), ("손잡이 20이 기어", _cyl(CONE, *HANDLE_Z, 15.0, 2.45)), ("원뿔 드럼", cone_at())]
    out += [(f"원뿔 축 부시 z{a:.0f}", _cyl(CONE, a, b, 3.6, 2.45)) for a, b in CONE_BUSH]
    out += [("팔 받침 축", _cyl(PIV, *PIV_AX, 2.4))]
    out += [(f"팔 받침 축 부시 z{a:.0f}", _cyl(PIV, a, b, 3.6, 2.45)) for a, b in PIV_BUSH]
    out += [(f"흔들 팔 z{a:.0f}", arm_solid(rxy, a, b)) for a, b in ARM_Z]
    out += [("롤러 축", _cyl(rxy, *ROLLER_AX, 2.4)), ("작은 바퀴", _cyl(rxy, zt, zt + WT, RT, 2.45)),
            ("12이 기어(롤러 축)", _cyl(rxy, *GEAR_Z, 6.8, 2.45))]
    bp = band_point(*rxy)
    out += [(f"팔 핀 z{a:.0f}", _cyl(bp, a, b, 2.4)) for a, b in ARM_PIN]
    out += [(f"고무줄 핀 z{a:.0f}", _cyl(ANCHOR, a, b, 2.4)) for a, b in ANCHOR_PIN]
    return out


ALLOWED = {("작은 바퀴", "원뿔 드럼"), ("원뿔 축", "원뿔 드럼")}   # 바퀴는 원뿔에 닿아 구름 / 축 ↔ 원뿔 십자 구멍(축을 원기둥으로 봄)


def overlaps():
    bad, worst, n = [], 0.0, 0
    for zt in tire_range():
        sol = solids(zt)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = S.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f}(바퀴 z{zt:.0f})")
    return bad, worst, n


def check():
    rs = rows(9)
    ratios = [r[3] for r in rs]
    tbl = ", ".join(f"z{r[1]:.0f}:{r[3]:.2f}" for r in rs)
    prof = cone_profile()
    oh = overhang_deg(prof)
    small = cone_r(CZ1 - 2.0 - LIP)
    # 롤러 축이 원뿔에서 떨어진 정도와 팔 각
    angs = [math.degrees(math.asin((r[4][1] - PIV[1]) / ARM)) for r in rs]
    ys = [r[4][1] for r in rs]
    # 타이어(원기둥)가 원뿔에 닿는 곳이 앞 가장자리 한 곳뿐인지: 타이어 폭 안에서 원뿔 반지름이 가장 큰 곳
    edge_ok = all(cone_r(r[1]) >= cone_r(r[1] + WT - 2 * EDGE) for r in rs)
    spread = max(cone_r(r[1]) - cone_r(r[1] + WT - 2 * EDGE) for r in rs)
    # 12이 기어(반지름 6.5) ~ 원뿔 가는 끝(턱 포함)
    zc_small, R_small, (sx, sy) = roller_axle(tire_range()[1])
    d_small = math.hypot(sx - CONE[0], sy - CONE[1])
    gear_clear = d_small - 6.5 - (prof_r(prof, HC - 0.1))
    # 팔(7칸 빔, 반폭 3.6)이 원뿔 테·바퀴에 닿지 않음: 팔은 z 0.5~8.3 / 64.7~72.5, 원뿔은 9~64
    arm_z_ok = ARM_Z[0][1] < CZ0 - 0.5 and ARM_Z[1][0] > CZ1 + 0.5
    # 고무줄이 원뿔에 닿지 않음
    band_d = []
    for r in rs:
        bx, by = band_point(*r[4])
        band_d.append(LineString([(bx, by), ANCHOR]).distance(Point(*CONE)) - (R_BIG + FL_R))
    band_len = [math.hypot(band_point(*r[4])[0] - ANCHOR[0], band_point(*r[4])[1] - ANCHOR[1]) for r in rs]
    press = [BAND_ARM / ARM * abs(math.cos(math.atan2(ANCHOR[1] - band_point(*r[4])[1], ANCHOR[0] - band_point(*r[4])[0]) - math.radians(r[5]) - math.pi / 2)) for r in rs]
    low = CONE[1] - (R_BIG + FL_R)
    bad_ov, worst, nov = overlaps()
    d_min = min(math.hypot(r[4][0] - CONE[0], r[4][1] - CONE[1]) for r in rows(41))
    ax_clear = d_min - 2.4 - prof_r(prof, FL_H / 2)
    return [
        ("롤러 축 ↔ 원뿔 굵은 끝(바퀴가 가는 쪽에 있을 때도)", ax_clear >= 0.3,
         f"원뿔 축 ~ 롤러 축 가장 가까울 때 {d_min:.1f} − 축 2.4 − 굵은 끝 테 {prof_r(prof, FL_H / 2):.1f} = {ax_clear:.2f} mm"),
        FRAMES["앞"].check_row(inserts(), "앞 틀: 축·핀은 앞뒤로 꿰뚫는 홀수 번 구멍에만"),
        FRAMES["뒤"].check_row(inserts(), "뒤 틀: 축·핀은 앞뒤로 꿰뚫는 홀수 번 구멍에만"),
        ("틀·축·부시·기어·팔·핀·바퀴·원뿔끼리 겹치지 않음(바퀴 앞·뒤)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 바퀴 ↔ 원뿔은 닿음 계산)"),
        ("팔 받침 축(12칸 = 96): 두 틀 바깥끼리 89 + 양쪽 3.5, 부시 둘은 두 팔 안쪽", abs((PIV_AX[1] - PIV_AX[0]) - 96) < 1e-9 and PIV_AX[0] < -FT and PIV_AX[1] > GAP + FT,
         f"축 z {PIV_AX[0]} ~ {PIV_AX[1]}, 부시 {PIV_BUSH[0]} / {PIV_BUSH[1]}"),
        ("서 있기: 두 틀을 12칸 축 둘이 이어 앞뒤로 넓게 섬(발 필요 없음)", GAP + 2 * FT > 40, f"앞뒤 {GAP + 2 * FT:.0f} mm × 옆 56 mm"),
        ("빠르기 비(롤러/원뿔) — 닿는 자리마다", min(ratios) < 0.85 and max(ratios) > 1.35, f"{min(ratios):.2f}(가장 느림, 가는 쪽) ~ {max(ratios):.2f}(가장 빠름, 굵은 쪽) 배 · {tbl}"),
        ("닿는 반지름이 롤러 자리에 따라 한결같이 줄어듦(끊김 없는 변속)", all(a > b for a, b in zip(ratios, ratios[1:])), f"{rs[0][2]:.1f} → {rs[-1][2]:.1f} mm"),
        ("타이어는 굵은 쪽 가장자리 한 곳으로 닿음(원기둥 롤러·나란한 축)", edge_ok, f"타이어 폭 안 원뿔 반지름 차 {spread:.2f} mm → 닿는 곳 앞뒤로 빠르기 오차 ±{spread / 2 / RT * 100:.1f}%"),
        ("흔들 팔: 롤러 축 높이·팔 각", CONE[1] + 16 < min(ys) and max(ys) < CONE[1] + 38, f"롤러 축 y {min(ys):.1f} ~ {max(ys):.1f}, 팔이 수평에서 {min(angs):+.1f}° ~ {max(angs):+.1f}°(7칸 빔 1번 = 받침, 7번 = 롤러 축)"),
        ("롤러 축이 틀 왼변 막대 위로 지나지 않음(팔은 틀 안쪽)", arm_z_ok, f"팔 z {ARM_Z[0]} / {ARM_Z[1]}, 원뿔 z {CZ0}~{CZ1}"),
        ("12이 기어(빠르기 표시)가 원뿔 가는 끝에 닿지 않음", gear_clear >= 1.0, f"{gear_clear:.1f} mm"),
        ("흰 고무줄이 원뿔에 닿지 않음", min(band_d) >= 2.0, f"고무줄 ~ 원뿔 테 {min(band_d):.1f} mm"),
        ("흰 고무줄(Ø15, 펴면 23.5) 늘어남 / 누르는 힘", 1.4 < min(band_len) / 23.5 and max(band_len) / 23.5 < 2.6,
         f"{min(band_len) / 23.5:.2f} ~ {max(band_len) / 23.5:.2f} 배, 롤러를 누르는 힘 = 고무줄 힘 × {min(press):.2f} ~ {max(press):.2f}(팔 무게 더함)"),
        ("지지대 없이 뽑힘: 원뿔 겉면 가장 큰 처짐 각", oh <= 45.01, f"{oh:.1f}° (비탈 {math.degrees(math.atan(KS)):.0f}°, 턱 45°)"),
        ("살 두께: 원뿔 가는 끝 ~ 십자 구멍", small - math.hypot(P.AX_LEN / 2, P.AX_W / 2) >= 2.0, f"{small - math.hypot(P.AX_LEN / 2, P.AX_W / 2):.2f} mm"),
        ("원뿔·손잡이가 책상에 닿지 않음", low >= -4.0 + 2 and CONE[1] - 15.0 >= -4.0 + 2, f"원뿔 가장 낮은 곳 y {low:.1f}, 손잡이 {CONE[1] - 15.0:.1f} (책상 −4)"),
        ("롤러 축(9칸 = 72)이 두 팔에 걸치고 틀에 닿지 않음", abs((ARM_Z[1][1] - ARM_Z[0][0]) - 72) < 0.01 and ARM_Z[0][0] >= 0.4, f"팔 바깥 면 {ARM_Z[0][0]} ~ {ARM_Z[1][1]} = 72"),
        ("원뿔 축 12칸(96): 틀 바깥끼리 + 손잡이", 96 - (GAP + 2 * T) >= 7.0, f"남는 {96 - (GAP + 2 * T):.1f} mm 에 20이 기어(7.8) 거의 다 끼움"),
    ]
