# 073 스프링 래칫 간헐 회전 — 구동 원판 D 에 멈치(걸쇠) B 가 달려 있고, 받침에 붙은 센 판 스프링 C 가 래칫 바퀴 A 위에 걸쳐 있다.
# D 가 시계 방향으로 돌면 멈치가 C 밑으로 들어가고, C 가 멈치 머리를 A 의 이 속으로 눌러 A 를 이 하나(36°)만큼 끌고 간다.
# 멈치가 C 끝을 지나면 풀려 나오고, A 는 D 가 한 바퀴 더 돌 때까지 쉰다. C 의 끝은 A 의 이 사이에 걸려 A 가 거꾸로 돌지 못하게 막는다.
# 설계표: docs/mm507-sheets/073.md (이 10개, 걸쇠가 C 끝의 31.4° 앞에서 쉬던 절벽을 만나 36° 밀고, C 가 걸쇠 등에 얹혀 휨)
# 여기서는: C = 공용 908 판 스프링(띠 0.9 × 7.8, 길이 48)을 A 의 맨 위에서 접하게 가로로, B = 출력한 멈치(핀으로 D 에 달고 흰 고무줄로 바깥에 붙듦).
# 층(앞으로): 틀 → L1 원판 D → L2 멈치 팔·부시 → L3 래칫 A·908 띠·멈치 머리 → 반 부시.
# 틀: 7×11 틀을 긴 변이 아래로 가게 세움. 축 O = (80, 24), 틀 왼쪽 아래 구멍 (0, 8) — 틀 구멍 x 0~80, 높이 8~56.
#   틀 구멍(holes.py, Studio 자료 39794): 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이다. 전에는 축이 오른변 4번,
#   C 받침 핀이 윗변 3·4번이었는데 4번은 옆 구멍이다. 그래서 틀을 장치에 대해 한 칸(8 mm) 올려 축 = 오른변 3번,
#   C 받침 핀 = 윗변 3·5번으로 했다(C 받침이 위로 커짐, 장치 자리·움직임은 그대로). 원판 아래 끝이 틀 아랫면보다 6 mm 낮아,
#   아랫변 4번·10번 옆 구멍(위아래로 뚫림)에 핀을 아래로 꽂아 7칸 빔 두 개를 눕혀 발로 단다(틀을 8 mm 띄우고 넘어지지 않게).
#   오른발은 원판이 틀 아래로 내려오는 앞쪽을 피해 틀 뒤로만 뻗는다.
# 입체(단계 그림·겹침 검사)는 틀 좌표 x 오른쪽, y 뒤(앞 = −y), z 위 = 2D 의 y. 층(y): 손잡이 [8, 16] → 틀 [0, 8] → L1 [−8, 0] → L2 [−16, −8] → L3 [−24, −16] → 반 부시
# 계산(2D, 축 O 원점): 원판 각 θ(시계로 줄어듦)마다 ① 멈치는 C 에 밀리는 만큼만 안으로(고무줄이 약함) ② 머리가 A 에 닿으면 A 를 시계로 밀고,
#   이 꼭대기에 얹히면 C 가 들림 ③ C 는 A·머리에 얹히는 만큼 들림 ④ 멈치가 빠진 뒤 C 끝이 이의 비탈을 눌러 A 를 절벽까지 되돌림.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 73
NAME = "스프링 래칫 간헐 회전"

O = (80.0, 24.0)                 # 축(틀 오른변 3번)
FY0 = 8.0                        # 틀 왼쪽 아래 구멍 높이(틀을 장치에 대해 한 칸 올림)
FT = H.THICK                     # 레고 틀·빔 두께 8
FRAME = H.Frame("frame7x11", at=(0.0, FT / 2, FY0), i="+z", j="+x")   # 긴 변이 아래로 가게 세운 7×11 틀(y 0~8, 구멍 축 y)
Z = 10
RT, RR = 16.0, 11.0              # A 이끝·이뿌리 반지름
C0 = 83.0                        # 쉴 때 막는 절벽 각(C 끝 90° 의 시계 쪽)
RTIP = 14.6                      # C 끝 공(반지름 1.5) 가운데 반지름 — 띠가 A 꼭대기(90°)에 접함
AH, RH, HW, HH = 150.0, 20.0, 3.6, 3.0    # 멈치 머리(원판 θ = 0 자세): 각, 가운데 반지름, 폭, 높이
PIV_R, PIV_DA = 21.0, -34.0      # 멈치 핀(머리보다 34° 시계 쪽 = 앞)
D_R = 26.0                       # 원판 반지름
ARM_W = 5.0
LEAF_X0 = 13.0                   # 908 띠 시작(뿌리 구멍 0 에서)
L_TIP = 61.0                     # 908 뿌리 구멍 0 ~ 끝 공
BR_PINS = [(16.0, FY0 + 48.0), (32.0, FY0 + 48.0)]   # C 받침 핀(윗변 3·5번)
BR_H = 2 * T                     # 받침 높이(L1 + L2)
FOOT_X = (3 * STUD, 9 * STUD)    # 발 핀: 아랫변 4번·10번(위아래로 뚫린 옆 구멍)
FEET = [(FOOT_X[0], FT / 2 - 5 * STUD, FT / 2 + STUD),   # 왼발: 뒤에서 둘째 구멍에 핀, 앞으로 길게
        (FOOT_X[1], FT / 2, FT / 2 + 6 * STUD)]          # 오른발: 앞 끝 구멍에 핀, 뒤로만(앞쪽은 원판이 틀 아래로 내려옴)
FOOT_Z = FY0 - FT                # 발 빔 가운데 높이 0 (틀 아랫면 4, 책상 −4)
DESK = FOOT_Z - FT / 2
Y_L = [(-FT * (k + 1), -FT * k) for k in range(3)]   # L1·L2·L3 층 y
Y_HANDLE = (FT, 2 * FT)          # 손잡이 2칸 빔(틀 뒤)
Y_HB = (Y_L[2][0] - 4.0, Y_L[2][0])
AX6 = (2 * FT, 2 * FT - 6 * STUD)   # 6칸 축: 손잡이 → 틀 → 원판 → 부시 → 래칫 → 반 부시


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))


PIV = pol(PIV_R, AH + PIV_DA)
ROOT0 = (-L_TIP, RTIP)                       # 908 뿌리 구멍 0 (O 기준)
FLEX = (-L_TIP + LEAF_X0, RTIP)              # 띠가 휘는 곳(뿌리 끝)


# ═════════════ 모양(축 O 원점) ═════════════
@lru_cache(None)
def ratchet_outline():
    pts = []
    for k in range(Z):
        c = C0 + 36 * k
        pts.append(pol(RR, c))
        for i in range(1, 13):
            a = c + 36 * i / 12 - (1e-4 if i == 12 else 0.0)
            pts.append(pol(RR + (RT - RR) * i / 12, a))
    return Polygon(pts).buffer(0)


def ratchet_plan():
    return ratchet_outline().difference(P.round_hole())


@lru_cache(None)
def head0():
    return mv(rot(box(-HH / 2, -HW / 2, HH / 2, HW / 2), AH), *pol(RH, AH))


@lru_cache(None)
def pawl_arm():
    """멈치 팔(L2): 핀 둘레 + 팔 + 머리 밑"""
    hc = pol(RH, AH)
    g = unary_union([Point(*PIV).buffer(5.0, 48), LineString([PIV, hc]).buffer(ARM_W / 2, 16), head0()])
    return g.difference(P.round_hole(*PIV))


def _arm_out_normal():
    hc = pol(RH, AH)
    mx, my = (PIV[0] + hc[0]) / 2, (PIV[1] + hc[1]) / 2
    dx, dy = hc[0] - PIV[0], hc[1] - PIV[1]
    L = math.hypot(dx, dy)
    nx, ny = -dy / L, dx / L
    if nx * mx + ny * my < 0:
        nx, ny = -nx, -ny
    return (mx, my), (nx, ny)


@lru_cache(None)
def stop_pin():
    """원판의 멈춤 핀: 쉴 때 멈치 팔 바깥쪽 면에 닿는 자리(흰 고무줄이 팔을 이 핀에 붙듦)"""
    (mx, my), (nx, ny) = _arm_out_normal()
    d = ARM_W / 2 + 2.4
    return (mx + nx * d, my + ny * d)


@lru_cache(None)
def disc_plan():
    return Point(0, 0).buffer(D_R, 128).difference(unary_union([P.cross_hole(), P.round_hole(*PIV), P.round_hole(*stop_pin())]))


@lru_cache(None)
def band():
    return mv(CM.leaf_spring_plan(), *ROOT0)


@lru_cache(None)
def bracket_plan():
    """C 받침(틀 좌표): 틀 핀 2 + 908 뿌리 핀 2"""
    rp = [(O[0] + ROOT0[0], O[1] + ROOT0[1]), (O[0] + ROOT0[0] + STUD, O[1] + ROOT0[1])]
    g = unary_union([Point(*p).buffer(5.0, 48) for p in BR_PINS + rp]).convex_hull
    return g, rp


def head_w(th, phi):
    return rot(rot(head0(), phi, *PIV), th, 0, 0)


def A_w(al):
    return rot(ratchet_outline(), al, 0, 0)


def C_w(ps):
    return rot(band(), ps, *FLEX)


# ═════════════ 움직임 계산 ═════════════
def _track(prev, hit, top, step=0.25):
    if hit(prev):
        lo, x = prev, prev
        while x < top:
            x = min(x + step, top)
            if not hit(x):
                break
            lo = x
        else:
            return top
        hi = x
        for _ in range(20):
            m = (lo + hi) / 2
            if hit(m):
                lo = m
            else:
                hi = m
        return hi
    x = prev
    while x > 0:
        nx = max(x - step, 0.0)
        if hit(nx):
            lo, hi = nx, x
            for _ in range(20):
                m = (lo + hi) / 2
                if hit(m):
                    lo = m
                else:
                    hi = m
            return hi
        x = nx
    return 0.0


def _bis(f, lo, hi, it=22):
    if not f(lo):
        return lo
    if f(hi):
        return None
    for _ in range(it):
        m = (lo + hi) / 2
        if f(m):
            lo = m
        else:
            hi = m
    return hi


@lru_cache(None)
def simulate(turns=3.0, dth=0.5):
    """[(θ, α, φ, ψ)] — θ 원판 각(시계로 줄어듦), α 래칫 각, φ 멈치가 안으로 든 각, ψ C 가 들린 각"""
    al = psi = phi = 0.0
    th = 0.0
    rows = []
    for _ in range(int(360 * turns / dth)):
        th -= dth
        for _ in range(6):
            Al = A_w(al)
            Cc = C_w(psi)
            phi = _track(phi, lambda f: head_w(th, f).intersects(Cc), 60.0)
            h = head_w(th, phi)
            moved = False
            if h.intersects(Al):
                d = _bis(lambda x: h.intersects(A_w(al - x)), 0.0, 4.0)
                if d is not None and d > 0:
                    al -= d
                    Al = A_w(al)
                    moved = True
                else:
                    f2 = phi
                    while f2 > 0 and head_w(th, f2).intersects(Al):
                        f2 = max(0.0, f2 - 0.2)
                    phi = f2
                    h = head_w(th, phi)
            ps0 = psi
            psi = _track(psi, lambda p: C_w(p).intersects(Al) or C_w(p).intersects(h), 25.0)
            if not moved and abs(psi - ps0) < 1e-6:
                break
        for _ in range(400):   # C 끝이 비탈을 눌러 A 를 되돌림
            h = head_w(th, phi)
            a2 = al + 0.1
            A2 = A_w(a2)
            if h.intersects(A2):
                break
            p2 = _track(psi, lambda p: C_w(p).intersects(A2) or C_w(p).intersects(h), 25.0)
            if p2 < psi - 1e-5:
                al, psi = a2, p2
            else:
                break
        rows.append((th, al, phi, psi))
    return tuple(rows)


def per_rev():
    rows = simulate()
    n = int(round(360 / 0.5))
    return [rows[n * (k + 1) - 1][1] - rows[n * k - 1][1] for k in range(1, len(rows) // n)]


# ═════════════ 출력 부품 ═════════════
def _pawl_make():
    arm = pawl_arm()
    return CM.layers([(arm, 0, T), (head0(), T, 2 * T - 0.2)])


def _bracket_make():
    g, rp = bracket_plan()
    m = CM.prism(g, 0, BR_H)
    m = m - CM.prism(unary_union([P.round_hole(*p) for p in BR_PINS]), -1, 8.6)
    m = m - CM.prism(unary_union([P.round_hole(*p) for p in rp]), BR_H - 8.6, BR_H + 1)
    return m


PARTS = [
    dict(file="073-ratchet.stl", label="래칫 바퀴 A(이 10, 둥근 구멍 — 축 위에서 헛돎)", count=1,
         make=lambda: CM.prism(ratchet_plan(), 0, T), probe=[(0.0, 0.0)]),
    dict(file="073-disc.stl", label="구동 원판 D(십자 구멍 + 멈치 핀 구멍 + 멈춤 핀 구멍)", count=1,
         make=lambda: CM.prism(disc_plan(), 0, T), probe=[PIV, stop_pin()]),
    dict(file="073-pawl.stl", label="멈치 B(팔 + 두 층에 걸친 머리)", count=1, make=_pawl_make, probe=[PIV]),
    dict(file="073-c-bracket.stl", label="C 받침(908 뿌리를 L3 높이로)", count=1, make=_bracket_make, probe=BR_PINS),
]

GUIDE = dict(
    principle="원판 D 를 돌리면 멈치 머리가 판 스프링 C 밑으로 들어가요. C 는 비스듬히 내려와 있어서 멈치 머리를 래칫 바퀴 A 의 이 사이로 꾹 눌러 넣고, 멈치는 이의 절벽을 걸어 A 를 끌고 가요. "
              "멈치가 C 의 끝을 지나면 누르던 힘이 없어져 멈치가 튕겨 나오고 A 는 멈춰요. 그래서 D 는 쉬지 않고 도는데 A 는 한 바퀴에 이 하나(36°)씩 툭툭 나아가요. "
              "C 의 끝은 A 의 이 사이에 걸려 있어서 A 가 거꾸로 돌지 못하게 막는 일도 해요.",
    lego=[("frame7x11", 1, "세움"), ("beam7", 2, "발"), ("axle6", 1, "축"), ("bush", 1, "L2 띄우개"), ("half_bush", 1), ("beam2", 1, "손잡이"),
          ("pin", 8, "발 2·받침 2·908 2·멈춤 1·손잡이 1"), ("pin_free", 1, "멈치 축"), ("band_white", 1, "멈치를 바깥으로")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 오른변은 아래부터 1~7번이에요. "
        "아랫변 4번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요(왼발은 앞으로 길게, 오른발은 뒤로만).",
        "C 받침의 아래 구멍 두 개를 윗변 3·5번에 핀(검정)으로 붙이고, 908 판 스프링 뿌리 두 구멍을 받침 위 구멍에 핀으로 붙여요(띠가 오른쪽으로 가로로).",
        "원판 D 의 둥근 구멍에 마찰 없는 핀(연회색)을 앞으로 꽂아 멈치를 끼우고, 바깥쪽 구멍에 핀(검정)을 꽂아요. 흰 고무줄을 그 핀과 멈치 팔에 걸어 팔이 핀에 붙게 해요.",
        "6칸 축(빨강)을 뒤에서 2칸 빔(손잡이, 핀 꽂음) → 오른변 3번 → 원판 D → 부시 → 래칫 A(둥근 구멍) → 반 부시 차례로 꽂아요. 908 띠 끝이 A 맨 위의 이 사이에 오게 해요.",
        "손잡이를 시계 방향(앞에서 보아)으로 천천히 돌리며 A 의 이 하나에 펜으로 점을 찍어 몇 칸씩 가는지 세어 봐요.",
    ],
    ask=["D 를 10바퀴 돌리면 A 는 몇 바퀴 돌까요? D 가 한 바퀴 도는 동안 A 가 움직이는 때는 언제인가요?",
         "A 를 손가락으로 거꾸로(반시계) 돌려 보세요. 무엇이 막나요? 멈치를 누르는 C 를 떼어 내면 어떻게 될까요?"],
    note="래칫 A·원판 D 는 그대로 눕혀, 멈치는 팔을 바닥에 두고(머리가 위로 섬), C 받침은 아래 구멍 쪽을 바닥에 두고 뽑아요. 지지대가 필요 없어요. 센 스프링 C 는 공용 908 을 써요.",
    common=["908"],
    simplify=["책의 B 는 원판에 붙은 굽은 판 스프링이에요. 여기서는 핀에 걸린 멈치(출력)를 흰 고무줄이 바깥으로 당기게 했어요. 하는 일(눌리면 이 속으로 들어가고, 놓이면 빠져나옴)은 같아요.",
              "책의 C 는 굽은 띠이고 끝을 길게 고쳤어요(설계표). 여기서는 곧은 908 띠를 A 맨 위에서 접하게 가로로 걸었어요. 곧은 띠가 A 둘레에서 멀어지는 모양이 C 의 비스듬한 안쪽 면 구실을 해요.",
              "멈치가 C 끝을 지날 때 A 를 5~8° 더 끌고 가지만, C 끝이 이의 비탈을 눌러 A 를 절벽까지 되돌려서 한 바퀴에 꼭 36° 씩 나아가요.",
              "책에는 손잡이가 없어요. 2칸 빔과 핀으로 손잡이를, 출력한 받침으로 908 뿌리를 L3 높이에 붙였어요.",
              "틀의 앞뒤 구멍(홀수 번)에 맞추려고 틀을 장치보다 한 칸 높게 달았어요. 그래서 원판이 틀 아래로 나와, 7칸 빔 두 개로 발을 달아 틀을 띄웠어요."],
)


# ═════════════ 그림 ═════════════
def _scene(f, row, title):
    th, al, phi, psi = row
    fr, bot, left, right, top = frame(11, 7, -O[0], FY0 - O[1])
    for x in FOOT_X:
        f.lego(box(x - O[0] - 3.6, DESK - O[1], x - O[0] + 3.6, DESK + FT - O[1]), "beam7", 0.3, 0.8, dash="4 2")
    f.lego(fr, "frame7x11", 0.3, 0.8, dash="4 2")
    hole_numbers(f, right, dx=6.5, dy=-1.2)
    hole_numbers(f, top, dy=6.0, every=2)
    g, rp = bracket_plan()
    f.printed(mv(g, -O[0], -O[1]), 0.6, "hp2")
    for p in BR_PINS:
        f.pin(p[0] - O[0], p[1] - O[1])
    f.printed(rot(disc_plan(), th, 0, 0), 0.35, sw=0.8)
    f.pin(*pol(math.hypot(*stop_pin()), math.degrees(math.atan2(stop_pin()[1], stop_pin()[0])) + th))
    f.printed(rot(rot(pawl_arm(), phi, *PIV), th, 0, 0), 0.75)
    f.printed(rot(ratchet_plan(), al, 0, 0), 1.0, "hp2")
    f.path(head_w(th, phi), LC.PRINT_FILL, "#7c2d12", 1.6)
    f.path(C_w(psi), "#e5e7eb", "#374151", 1.0)
    f.pin(*pol(math.hypot(*PIV), math.degrees(math.atan2(PIV[1], PIV[0])) + th), "pin_free")
    f.axle(0, 0, th, key="axle6")
    mark = pol(RT - 2.0, C0 + 18 + al)
    f.path(Point(*mark).buffer(1.2, 16), C["red"], C["red"], 0.5)
    X, _ = f.xy(0, -30)
    f.text(X, f.oy + f.s * 33, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows = simulate()
    n = int(360 / 0.5)
    sec = rows[n: 3 * n]
    a0 = sec[0][1]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    sx = w / (2 * 360)
    sy = (h - 14) / 75.0
    pts = " ".join(f"{x0 + (-(r[0]) - 360) * sx:.1f},{y0 + 6 + (r[1] - a0) * -sy:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    pts = " ".join(f"{x0 + (-(r[0]) - 360) * sx:.1f},{y0 + h - 4 - r[3] * 4:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#16a34a" stroke-width="1.3"/>')
    for k in range(3):
        f.text(x0 + w * k / 2, y0 + h + 14, f"D {k}바퀴", "s", px=True)
    f.text(x0, y0 - 8, "주황: 래칫 A 가 돈 각(D 한 바퀴에 36° 씩 계단처럼)   초록: C 가 들린 각(멈치·이에 얹힐 때만)", "s", "start", px=True)


def draw():
    out = []
    rows = simulate()
    n = int(360 / 0.5)
    sec = rows[n: 2 * n]
    f = Fig(880, 640)
    f.text(20, 32, "073 뽑는 부품 — 래칫 A, 원판 D, 멈치 B, C 받침 (+ 공용 908 판 스프링)", "h", "start", px=True)
    f.at(120, 190, 3.2)
    f.printed(ratchet_plan(), 1.0, "hp2")
    round_mark(f, 0, 0)
    f.text(0, -22, f"래칫 A: 이 {Z}, 이끝 Ø{2 * RT:.0f}, 둥근 구멍(헛돎)", "s")
    f.at(320, 190, 2.6)
    f.printed(disc_plan())
    cross_mark(f, 0, 0)
    round_mark(f, *PIV)
    round_mark(f, *stop_pin())
    f.text(0, -32, f"원판 D: Ø{2 * D_R:.0f}, 십자 구멍 + 멈치 핀 + 멈춤 핀", "s")
    f.at(560, 200, 4.0)
    f.printed(mv(pawl_arm(), -PIV[0], -PIV[1]), 0.8)
    f.path(mv(head0(), -PIV[0], -PIV[1]), LC.PRINT_FILL, "#7c2d12", 1.6)
    round_mark(f, 0, 0)
    f.label(*mv(head0(), -PIV[0], -PIV[1]).centroid.coords[0], -14, 12, "머리(두 층 높이)", "end", cls="s")
    f.text(-4, -12, "멈치 B: 팔 두께 7.8 + 머리 15.4", "s")
    f.at(760, 210, 3.0)
    g, rp = bracket_plan()
    cx, cy = g.centroid.x, g.centroid.y
    f.printed(mv(g, -cx, -cy))
    for p in BR_PINS + rp:
        round_mark(f, p[0] - cx, p[1] - cy)
    f.text(0, -16, f"C 받침: 높이 {BR_H:.1f}", "s")
    f.text(0, -21, "아래 구멍 = 틀, 위 구멍 = 908", "s")
    f.at(250, 420, 2.4)
    f.path(band(), "#e5e7eb", "#374151", 1.0)
    f.text(-30, -8, "공용 908 판 스프링 = C (띠 0.9 × 7.8, 길이 48) — 1개", "s")
    k, s10 = CM.leaf_numbers()
    ps = max(r[3] for r in sec)
    tip = (L_TIP - LEAF_X0) * math.sin(math.radians(ps))
    notes(f, 490, [f"C 는 A 맨 위(90°)에서 접하는 가로 띠: 끝 공이 반지름 {RTIP} 의 이 사이에 걸려 거꾸로 돌기를 막아요.",
                   f"멈치 머리는 C 끝의 약 41° 앞에서 이끝 원 안으로 눌려 들어가, 약 30° 앞에서 쉬던 절벽을 걸어요.",
                   f"C 가 가장 많이 들릴 때 끝이 {tip:.1f} mm 휘고, 그때 멈치를 누르는 힘은 약 {k * tip * 1000:.0f} mN(약 {k * tip * 1000 / 9.8:.0f} g 무게).",
                   f"그때 띠 뿌리의 굽힘 응력 약 {s10 * tip / 10:.0f} N/mm² — PLA 가 버티는 값(약 50)의 {s10 * tip / 10 / 50 * 100:.0f}%."], x=20)
    out.append(f.save("073-parts.svg", "073 스프링 래칫 간헐 회전 부품 그림"))

    f = Fig(900, 900)
    f.text(20, 32, "073 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 908 띠는 회색)", "h", "start", px=True)
    pick = []
    for want in ("rest", "press", "push", "after"):
        if want == "rest":
            r = sec[10]
        elif want == "press":
            r = max((x for x in sec if x[1] == sec[0][1]), key=lambda x: x[2])
        elif want == "push":
            push = [x for x in sec if x[2] > 0 and x[1] < sec[0][1] - 10]
            r = push[len(push) // 2]
        else:
            r = [x for x in sec if x[2] == 0 and x[1] < sec[0][1] - 20][5]
        pick.append(r)
    titles = ["쉼: 멈치는 바깥, C 끝이 이 사이에", "C 밑으로 들어가 눌리는 멈치", f"이를 걸어 A 를 끌고 감(C 가 들림)", "풀려 나옴: A 는 36° 나아가 섬"]
    for i, (r, t) in enumerate(zip(pick, titles)):
        f.at(250 + 440 * (i % 2), 190 + 270 * (i // 2), 2.6)
        _scene(f, r, t)
    f.at(250, 190, 2.6)
    f.label(-40, RTIP + 0.5, -60, 44, "908 판 스프링 C", "start")
    f.label(*pol(RT, 220), -40, -24, "래칫 A", "end")
    f.label(*stop_pin(), 20, 44, "멈춤 핀 + 흰 고무줄", "start")
    _chart(f, 60, 640, 780, 80)
    y = notes(f, 755, ["축(6칸) 차례(뒤 → 앞): 2칸 빔 손잡이 → 틀 오른변 3번 → 원판 D → 부시 → 래칫 A(헛돎) → 반 부시.",
                       "908 뿌리는 C 받침(윗변 3·5번)에 핀 두 개로. 띠는 A 꼭대기에서 끝나요. 발: 7칸 빔 둘(아랫변 4·10번, 점선)."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "래칫 A", "1개", ratchet_plan()), ("print", "원판 D", "1개", disc_plan()), ("print", "멈치 B", "1개", pawl_arm()),
             ("print", "C 받침", "1개", bracket_plan()[0]), ("print", "908 판 스프링", "1개(공용)", CM.leaf_spring_plan())])
    out.append(f.save("073-assembly.svg", "073 스프링 래칫 간헐 회전 조립 그림"))
    return out


# ═════════════ 입체(틀 좌표) — 틀 구멍 방향·겹침·서 있음 검사, 단계 그림 ═════════════
M_FRONT = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]      # 평면 모양·뽑는 자세 (u, v, w) → 틀 좌표 (u, −w, v): 앞에서 본 모양 그대로


def W(p, y):
    """축 O 원점 2D 자리 + 앞뒤 y → 틀 좌표"""
    return (O[0] + p[0], y, O[1] + p[1])


@lru_cache(None)
def rest_pose():
    """쉬는 자세(원판 둘째 바퀴 시작 근처): (θ, α, φ, ψ) — φ = ψ = 0"""
    rows = simulate()
    return rows[int(360 / 0.5) + 10]


def _place(m, y_back, rot_deg=0.0, about=(0.0, 0.0)):
    """축 O 원점 2D 로 만든 입체(두께 방향 w)를 θ 만큼 돌려, 뒷면(w = 0)이 y_back 에 오게"""
    if rot_deg:
        m = m.translate((-about[0], -about[1], 0)).rotate((0, 0, rot_deg)).translate((about[0], about[1], 0))
    return m.transform(CM.mat(M_FRONT, (O[0], y_back, O[1])))


def disc_at():
    th = rest_pose()[0]
    return _place(CM.prism(disc_plan(), 0, T), Y_L[0][1] - 0.1, th)


def ratchet_at():
    al = rest_pose()[1]
    return _place(CM.prism(ratchet_plan(), 0, T), Y_L[2][1] - 0.1, al)


def pawl_at():
    th, _, phi, _ = rest_pose()
    m = _pawl_make().translate((-PIV[0], -PIV[1], 0)).rotate((0, 0, phi)).translate((PIV[0], PIV[1], 0))
    return _place(m, Y_L[1][1] - 0.1, th)


def bracket_at():
    return _bracket_make().transform(CM.mat(M_FRONT, (0.0, 0.0, 0.0)))


def leaf_at():
    return CM.leaf_spring().translate((ROOT0[0], ROOT0[1], 0)).transform(CM.mat(M_FRONT, (O[0], Y_L[2][1] - 0.1, O[1])))


def turned(p, deg):
    """축 O 원점 2D 점 p 를 원판 각만큼 돌린 자리"""
    a = math.radians(deg)
    return (p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("축(6칸)", ("오른변", 3), "y"), ("C 받침 핀 왼쪽", ("윗변", 3), "y"), ("C 받침 핀 오른쪽", ("윗변", 5), "y"),
            ("발 핀 왼쪽", ("아랫변", 4), "z"), ("발 핀 오른쪽", ("아랫변", 10), "z")]


def _foot(x, y0, y1):
    m = S.box((x - 3.6, y0 - 3.6, DESK), (x + 3.6, y1 + 3.6, DESK + FT))
    for k in range(7):
        y = y0 + k * STUD
        m = m - S.cylinder((x, y, DESK - 1), (x, y, DESK + FT + 1), 2.45)
    return m


@lru_cache(None)
def solids():
    th = rest_pose()[0]
    g, rp = bracket_plan()
    piv, stp = turned(PIV, th), turned(stop_pin(), th)
    hdl = (0.0, -STUD)                                   # 손잡이 2칸 빔: 둥근 구멍이 축 아래
    hb = LineString([(O[0], O[1]), (O[0] + hdl[0], O[1] + hdl[1])]).buffer(3.6, 24).difference(
        unary_union([Point(O).buffer(2.45, 24), Point(O[0] + hdl[0], O[1] + hdl[1]).buffer(2.45, 24)]))
    out = [("틀", S.frame(FRAME))]
    out += [(f"발 핀 x{x:.0f}", S.cylinder((x, FT / 2, FY0 - FT / 2 - T), (x, FT / 2, FY0 - FT / 2 + T), 2.4)) for x in FOOT_X]
    out += [(f"발 7칸 빔 x{x:.0f}", _foot(x, y0, y1)) for x, y0, y1 in FEET]
    out += [(f"C 받침 핀 x{x:.0f}", S.cylinder((x, -T, z), (x, T, z), 2.4)) for x, z in BR_PINS]
    out += [(f"908 뿌리 핀 x{x:.0f}", S.cylinder((x, Y_L[1][0] - T, z), (x, Y_L[1][0] + T, z), 2.4)) for x, z in rp]
    out += [("6칸 축", S.axle(W((0, 0), AX6[0]), W((0, 0), AX6[1]))),
            ("부시", S.tube(W((0, 0), Y_L[1][0]), W((0, 0), Y_L[1][1]), 3.6)),
            ("반 부시", S.tube(W((0, 0), Y_HB[0]), W((0, 0), Y_HB[1]), 3.6)),
            ("손잡이 2칸 빔", CM.prism(hb, 0, FT).transform(CM.mat(M_FRONT, (0.0, Y_HANDLE[1], 0.0)))),
            ("손잡이 핀", S.cylinder((O[0] + hdl[0], Y_HANDLE[0], O[1] + hdl[1]), (O[0] + hdl[0], Y_HANDLE[0] + 2 * T, O[1] + hdl[1]), 2.4)),
            ("멈치 핀", S.cylinder(W(piv, Y_L[0][0] - T), W(piv, Y_L[0][0] + T), 2.4)),
            ("멈춤 핀", S.cylinder(W(stp, Y_L[0][0] - T), W(stp, Y_L[0][0] + T), 2.4))]
    out += [("C 받침", bracket_at()), ("908 판 스프링", leaf_at()), ("원판 D", disc_at()), ("멈치 B", pawl_at()), ("래칫 A", ratchet_at())]
    return out


ALLOWED = {("6칸 축", "원판 D")}      # 십자 구멍(축 어림 원기둥이 구멍 모서리에 걸림)


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = S.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f} mm³")
    return bad, worst, n


def standing():
    """무게 중심(모든 입체를 같은 밀도로)이 두 발 빔이 책상에 닿는 넓이 안에 있는지 — (여유 mm, 무게 중심)"""
    import trimesh
    tot, acc = 0.0, np.zeros(3)
    for _, m in solids():
        mm = m.to_mesh()
        t = trimesh.Trimesh(np.asarray(mm.vert_properties)[:, :3], np.asarray(mm.tri_verts), process=False)
        v = abs(t.volume)
        tot += v
        acc += v * np.asarray(t.center_mass)
    c = acc / tot
    feet = unary_union([box(x - 3.6, y0 - 3.6, x + 3.6, y1 + 3.6) for x, y0, y1 in FEET]).convex_hull
    p = Point(c[0], c[1])
    return feet.exterior.distance(p) * (1 if feet.contains(p) else -1), c


# ═════════════ 검사 ═════════════
def check():
    rows = simulate()
    n = int(360 / 0.5)
    revs = per_rev()
    back = max(0.0, max(rows[i][1] - min(r[1] for r in rows[:i + 1]) for i in range(len(rows))))
    sec = rows[n: 2 * n]
    moving = [r for r, q in zip(sec[1:], sec[:-1]) if abs(r[1] - q[1]) > 1e-6]
    rest_frac = 1 - len(moving) / len(sec)
    ov = 0.0
    for th, al, phi, psi in sec[::6]:
        A, h, Cc = A_w(al), head_w(th, phi), C_w(psi)
        ov = max(ov, A.intersection(h).area, A.intersection(Cc).area, Cc.intersection(h).area)
    psmax = max(r[3] for r in rows)
    phmax = max(r[2] for r in rows)
    tip = (L_TIP - LEAF_X0) * math.sin(math.radians(psmax))
    k, s10 = CM.leaf_numbers()
    force = k * tip
    stress = s10 * tip / 10
    # 거꾸로 돌리기: 쉬는 자리에서 A 를 반시계로 얼마나 돌릴 수 있나(C 가 그대로일 때)
    al_rest = sec[-1][1]
    rev_free = _bis(lambda x: not A_w(al_rest + x).intersects(C_w(0.0)), 0.0, 20.0)
    # 멈치를 누르지 않으면(C 를 떼면) A 는 그대로인지: 쉬는 멈치 머리가 이끝 원 밖
    h_rest = min(math.hypot(*p) for p in head0().exterior.coords)
    d_low = O[1] - D_R - DESK
    wall_d = min_wall(disc_plan())
    wall_p = min_wall(pawl_arm())
    g, rp = bracket_plan()
    br_sep = min(Point(*a).distance(Point(*b)) for a in BR_PINS for b in rp) - P.PIN_D
    head_axle = min(min(math.hypot(*p) for p in head_w(th, phi).exterior.coords) for th, al, phi, psi in sec[::6]) - 3.6
    bad_ov, worst, nov = overlaps()
    margin, com = standing()
    ax6 = T + 0.2 + T + 0.2 + T + 0.2 + 8.0 + 0.2 + T + 0.2 + 4.0
    return [
        ("D 한 바퀴에 A 가 이 하나(36°)", all(abs(abs(v) - 36.0) < 0.6 for v in revs), "바퀴마다 " + ", ".join(f"{abs(v):.2f}°" for v in revs)),
        ("쉴 때 A 를 거꾸로 돌리면 C 끝이 곧 막음(정지구)", rev_free is not None and rev_free < 3.0, f"거꾸로 돌릴 수 있는 각 {rev_free if rev_free is not None else 99:.1f}° 뿐"),
        ("멈치가 빠진 뒤 C 끝이 비탈을 눌러 A 를 절벽까지 되돌림", back < 10.0, f"멈치가 끌고 간 뒤 되돌아오는 각 {back:.1f}°(책은 0 — 간추린 점에 적음)"),
        ("한 바퀴의 대부분은 쉼(간헐 회전)", rest_frac > 0.8, f"A 가 멈춰 있는 동안 = D 의 {rest_frac * 360:.0f}°"),
        ("멈치·C·A 겹침 0", ov < 1e-3, f"최대 {ov:.5f} mm²"),
        ("쉴 때 멈치 머리는 이끝 원 밖", h_rest > RT + 1.0, f"머리 안쪽 반지름 {h_rest:.1f} > 이끝 {RT:.0f} mm"),
        ("908 이 멈치를 누르는 힘(C 가 가장 많이 들릴 때)", force > 0.05, f"끝 휨 {tip:.1f} mm → 약 {force * 1000:.0f} mN(약 {force * 1000 / 9.8:.0f} g) — A 를 끄는 데 드는 힘은 축 마찰뿐이라 충분"),
        ("908 굽힘 응력 < PLA 견딤(약 50 N/mm²)", stress < 35.0, f"{stress:.0f} N/mm² (C 들림 최대 {psmax:.1f}°)"),
        ("멈치가 안으로 드는 각 / 머리 ~ 축(부시)", phmax < 40 and head_axle > 3.0, f"최대 {phmax:.1f}°, 머리가 축 부시에서 {head_axle:.1f} mm"),
        ("원판 아래 ~ 책상(발로 틀을 8 mm 띄움)", d_low > 1.0, f"{d_low:.1f} mm"),
        ("살 두께: 원판 / 멈치 / C 받침(위·아래 구멍 사이)", wall_d >= 2.0 and wall_p >= 2.0 and br_sep >= 2.0, f"{wall_d:.2f} / {wall_p:.2f} / {br_sep:.1f} mm"),
        ("6칸 축 길이", ax6 <= 6 * STUD, f"{ax6:.1f} ≤ 48 mm"),
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 축·핀은 앞뒤로 뚫린 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에(holes.py)
        ("틀·발·축·부시·받침·원판·멈치·래칫·908 끼리 겹치지 않음(쉬는 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("서 있음: 무게 중심이 두 발 빔 안", margin > 5.0, f"무게 중심 (x {com[0]:.1f}, 앞뒤 {com[1]:.1f}) ~ 발 넓이 가장자리 {margin:.1f} mm"),
        ("6칸 축 48 = 손잡이 8 + 틀 8 + 원판 8 + 부시 8 + 래칫 8 + 반 부시 4", AX6[0] - AX6[1] >= Y_HANDLE[1] - Y_HB[0],
         f"{Y_HANDLE[1] - Y_HB[0]:.0f} ≤ 48 mm"),
    ]
