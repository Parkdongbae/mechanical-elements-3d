# 308 분리형 추 탈진기 — 진자 P 는 충격을 받고 바퀴를 풀어 줄 때 말고는 바퀴와 떨어져 자유롭다(원문).
# 팔레트는 I 하나뿐이고 진자가 왼쪽으로 갈 때만 충격을 받는다. 레버 Q 가 바퀴를 잠가 두다가, 진자에 달린 걸쇠 C 가 레버 꼬리 핀을 밀어 풀어 준다.
# 진자가 오른쪽으로 돌아올 때는 축에 매달린 걸쇠가 꼬리 핀에 밀려 옆으로 젖혀졌다 돌아온다(레버는 받침 핀에 얹힌 채).
# 레버 머리 팔레트의 잠금면은 레버 축 QL 중심 원호라 잠긴 동안 바퀴가 꼼짝하지 않는다.
# 설계표: docs/mm507-sheets/308.md (이 5, 이끝 0.42, QL = 바퀴 축 + (0.70, 0.47), 진자 ±11°) 를 34.3 배로 옮김(이끝 반지름 14.4).
# 받침: 11×15 틀을 세우고 왼변·오른변에 15칸 빔 기둥을 핀 2개씩(8·9번)으로 달아 위로 56 내민다. 기둥 사이에 11칸 빔 둘을 건다.
#   매단 곳 S = 위 가로 빔(기둥 15번) 6번, 레버 축 QL = 아래 가로 빔(기둥 10번) 9번, 바퀴 축 W = 틀 윗변 6번.
#   진자 P = 두 번째 11×15 틀(판화의 양옆 띠 P 와 가로대)을 S 에 매달고, 아래 변에 I 팔(출력)을 핀으로 단다. 50 g 추는 아래 변 가운데.
# 층(뒤 → 앞): 도르래 → 받침 틀 → 기둥 → 가로 빔 → 진자 틀 → 바퀴·I·레버 팔레트 → 걸쇠·꼬리 핀 → 레버 몸통.
# 계산: 진자 각 ψ(t) = 11°·sin(πt). 왼쪽으로 가는 동안 레버 들림 λ = 걸쇠 손가락과 꼬리 핀이 겹치지 않는 가장 작은 각,
#   오른쪽으로 가는 동안 걸쇠 젖힘 κ 도 같은 방법. 바퀴 각은 매 순간 「레버 팔레트나 I 에 닿을 때까지 시계 방향으로 돈 각」.
import math
from functools import lru_cache

import shapely

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 308
NAME = "분리형 추 탈진기"

K = 14.4 / 0.42              # 설계표 → mm 34.3
S = (40.0, 168.0)            # 매단 곳(그림 좌표: 받침 틀 왼쪽 아래 구멍 0,0)
W = (40.0, 112.0)            # 바퀴 축 = 받침 틀 윗변 6번
QL = (64.0, 128.0)           # 레버 축 = 아래 가로 빔 9번
R = 14.4                     # 이끝 반지름
Z = 5
PITCH = 72.0
HUB = 5.0
TL = (W[0], W[1] + R)        # 맨 위 이끝 자리
RL = math.dist(TL, QL)       # 레버 잠금면 반지름(QL 중심)
LPW = 3.0                    # 레버 팔레트 두께(반지름 방향)
LREL = 2.0                   # 레버가 2° 들리면 풀림
STOP_PIN = (56.0, 128.0)     # 레버 받침 핀(아래 가로 빔 8번에 꽂은 3칸 핀)
I_X = (41.5, 45.0)           # 팔레트 I(오른면 45 가 충격면)
I_TOP = W[1] - R * math.cos(math.radians(18))
I_BOT = I_TOP - 5.2
CP0 = (43.4, 89.7)           # 설계표의 걸쇠 축 자리
CP_D = 7.0                   # 레고 핀 축 둘레(반지름 4.6)가 떨어지는 꼬리 핀과 부딪지 않게 축을 손가락 방향 뒤로 7 물리고 손가락을 그만큼 늘림
CP = (CP0[0] + CP_D * math.cos(math.radians(-45)), CP0[1] + CP_D * math.sin(math.radians(-45)))
Q = (35.9, 93.8)             # 레버 꼬리 핀(쉼)
QR = 2.0                     # 꼬리 핀 반지름
F_LEN, F_R = 7.5 + 7.0, 1.5  # 걸쇠 손가락(135° 쪽) 길이·반굵기
T_LEN, T_R = 11.0, 3.0        # 걸쇠 꼬리(−45° 쪽) — 꼬리가 무거워 받침에 얹혀 쉼
C_HUB = 4.6
C_STOP = 2.0                 # 걸쇠 받침(I 팔 위 기둥) 반지름
PF_BOT = S[1] - 14 * STUD    # 진자 틀 아래 변 높이 56
ARM_PINS = ((48.0, PF_BOT), (56.0, PF_BOT))
AMP = 11.0


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(x, y):
    return math.degrees(math.atan2(y, x))


# ═════════════ 바퀴 ═════════════
def tooth_local():
    return [(3.0, -2.2), (8.0, 0.8), (R, 0.0), (R - 2.0, 3.0), (8.5, 5.2), (3.0, 3.0)]


@lru_cache(None)
def wheel_outline():
    """바퀴 중심 원점. 이 k 의 끝 방향 90° − 72°·k(φ = 0), 끝이 시계 방향으로 앞섬"""
    g = [rot(Polygon(tooth_local()), 90.0 - PITCH * k, 0, 0) for k in range(Z)]
    return unary_union(g + [Point(0, 0).buffer(HUB, 64)]).buffer(0.5, 16).buffer(-0.5, 16)


def wheel_plan():
    return wheel_outline().difference(P.cross_hole())


def tips_local():
    return [pol(R, 90.0 - PITCH * k) for k in range(Z)]


def wheel_world(phi):
    return mv(rot(wheel_outline(), phi, 0, 0), *W)


# ═════════════ 레버 Q ═════════════
@lru_cache(None)
def lever_pallet():
    """QL 중심 고리 조각, 바깥 원호(반지름 RL)의 왼면이 잠금면. 아래 끝은 TL 보다 RL·2° 아래"""
    a_tl = _ang(TL[0] - QL[0], TL[1] - QL[1])
    a_lo = a_tl + LREL                       # (각이 커지면 시계 반대 = 아래쪽 왼편) 아래 끝
    a_hi = a_tl - 6.0
    pts = [pol(RL, a_hi + (a_lo - a_hi) * i / 24, QL) for i in range(25)] + [pol(RL - LPW, a_lo - (a_lo - a_hi) * i / 24, QL) for i in range(25)]
    return Polygon(pts).buffer(0)


def lock_line():
    a_tl = _ang(TL[0] - QL[0], TL[1] - QL[1])
    return LineString([pol(RL, a_tl - 6.0 + 8.0 * i / 24, QL) for i in range(25)])


@lru_cache(None)
def lever_layers():
    """(몸통 층 L6, 가운데 층 L5, 팔레트 층 L4) — 그림 좌표, λ = 0"""
    pal = lever_pallet()
    hub = Point(*QL).buffer(6.0, 64)
    top_y = pal.bounds[3]
    head = box(pal.bounds[0] - 0.5, top_y - 3.5, QL[0], top_y + 0.5)
    tab = box(STOP_PIN[0] - 3.0, STOP_PIN[1] + 2.4, STOP_PIN[0] + 3.0, top_y)
    tail = LineString([QL, Q]).buffer(3.0, 16)
    body = unary_union([hub, head, tail, pal.buffer(0.01), tab, Point(*Q).buffer(QR + 1.5, 32)]).buffer(1.0, 16).buffer(-1.0, 16)
    body = body.difference(P.round_hole(*QL))
    mid = unary_union([pal, tab, Point(*Q).buffer(QR, 48)])
    low = unary_union([pal, tab])
    return body, mid, low


def lever_rot(g, lam):
    """들림 λ(시계 방향) 만큼 QL 둘레로"""
    return rot(g, -lam, *QL)


def _lever_make():
    body, mid, low = lever_layers()
    return CM.layers([(body, 0, T), (mid, T, 2 * T), (low, 2 * T, 3 * T)])


# ═════════════ 진자: I 팔과 걸쇠 ═════════════
@lru_cache(None)
def i_block():
    return box(I_X[0], I_BOT, I_X[1], I_TOP)


def c_stop_center():
    d = T_R + C_STOP
    dl = math.degrees(math.asin(d / 6.0))
    return pol(6.0, -45.0 - dl, CP)


@lru_cache(None)
def arm_layers():
    """(I 팔 L4, 걸쇠 받침 L5) — 그림 좌표, ψ = 0"""
    base = unary_union([Point(*p).buffer(5.5, 48) for p in ARM_PINS]).convex_hull
    bar = box(I_X[0] - 1.0, ARM_PINS[0][1], I_X[1], I_BOT + 0.5)
    leg = LineString([ARM_PINS[0], (I_X[0] + 1.5, I_BOT - 8)]).buffer(3.5, 16)
    cp_pad = Point(*CP).buffer(C_HUB + 0.4, 48)
    st = Point(*c_stop_center()).buffer(C_STOP, 32)
    body = unary_union([base, bar, leg, cp_pad, st, i_block()]).buffer(1.0, 16).buffer(-1.0, 16)
    body = body.difference(unary_union([P.round_hole(*p) for p in ARM_PINS] + [P.round_hole(*CP)]))
    return body, st


def _arm_make():
    a, st = arm_layers()
    return CM.layers([(a, 0, T), (st.intersection(a.buffer(-0.1, 32)), T - 0.01, 2 * T)])


@lru_cache(None)
def click_plan():
    """걸쇠(쉼): 축 구멍 + 손가락(135°) + 꼬리(−45°)"""
    hub = Point(*CP).buffer(C_HUB, 48)
    fing = LineString([CP, pol(F_LEN, 135.0, CP)]).buffer(F_R, 16)
    tail = LineString([CP, pol(T_LEN, -45.0, CP)]).buffer(T_R, 16)
    return unary_union([hub, fing, tail]).difference(P.round_hole(*CP))


def finger(kap=0.0):
    return rot(LineString([CP, pol(F_LEN, 135.0, CP)]).buffer(F_R, 16), kap, *CP)


def pend(g, psi):
    return rot(g, psi, *S)


def psi_of(t):
    return AMP * math.sin(math.pi * t)


def left_going(t):
    return math.cos(math.pi * t) < 0


# ═════════════ 움직임 계산 ═════════════
def _qpeg(lam):
    return lever_rot(Point(*Q).buffer(QR, 48), lam)


def lift_of(t):
    """(λ, κ) — 접촉에서"""
    psi = psi_of(t)
    if left_going(t):
        f = pend(finger(0.0), psi)
        if not f.intersects(_qpeg(0.0)):
            return 0.0, 0.0
        lo, hi = 0.0, 25.0
        if f.intersects(_qpeg(hi)):
            return hi, 0.0
        for _ in range(30):
            m = (lo + hi) / 2
            if f.intersects(_qpeg(m)):
                lo = m
            else:
                hi = m
        return hi, 0.0
    q = _qpeg(0.0)
    if not pend(finger(0.0), psi).intersects(q):
        return 0.0, 0.0
    lo, hi = 0.0, 80.0
    for _ in range(30):
        m = (lo + hi) / 2
        if pend(finger(m), psi).intersects(q):
            lo = m
        else:
            hi = m
    return 0.0, hi


def _overlap_fn():
    wl = Polygon(wheel_outline().exterior)
    shapely.prepare(wl)
    a, _ = arm_layers()
    arm_near = a.intersection(Point(*S).buffer(200)).intersection(Point(*rot(Point(*W), 0, *S).coords[0]).buffer(40))

    def ov(phi, psi, lam):
        g = unary_union([mv(lever_rot(lever_pallet(), lam), -W[0], -W[1]), mv(pend(arm_near, psi), -W[0], -W[1])])
        return shapely.intersects(wl, rot(g, -phi, 0, 0))
    return ov


@lru_cache(None)
def simulate():
    """t 0~4.6. [(t, ψ, λ, κ, φ, 닿은 곳 'Q'|'I'|'')], 걸림, 헛돎"""
    ov = _overlap_fn()
    dt = 0.002
    t, phi = 0.0, 0.0
    lam0, _ = lift_of(0.0)
    while ov(phi, psi_of(0.0), lam0):
        phi += 0.5
    rows, jam, run = [], False, False
    while t <= 4.6 + 1e-9:
        psi = psi_of(t)
        lam, kap = lift_of(t)
        if ov(phi, psi, lam):
            b, hi = 0.0, None
            while b < 15.0:
                b += 0.05
                if not ov(phi + b, psi, lam):
                    hi = b
                    break
            if hi is None:
                jam, hi = True, 0.0
            else:
                lo = hi - 0.05
                for _ in range(12):
                    m = (lo + hi) / 2
                    if ov(phi + m, psi, lam):
                        lo = m
                    else:
                        hi = m
            phi += hi
        else:
            d, lo, hi = 0.0, 0.0, None
            while d < PITCH:
                d = min(d + 0.25, PITCH)
                if ov(phi - d, psi, lam):
                    hi = d
                    break
                lo = d
            if hi is None:
                run = True
                phi -= PITCH
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if ov(phi - m, psi, lam):
                        hi = m
                    else:
                        lo = m
                phi -= lo
        # 닿은 곳
        wl = wheel_world(phi)
        who = ""
        if wl.distance(lever_rot(lever_pallet(), lam)) < 0.02:
            who = "Q"
        elif wl.distance(pend(i_block(), psi)) < 0.05:
            who = "I"
        rows.append((round(t, 6), psi, lam, kap, phi, who))
        t += dt
    return tuple(rows), jam, run


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-escape-wheel.stl", label="탈진 바퀴(굽은 이 5)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-lever.stl", label="레버 Q(팔레트·꼬리 핀, 세 층)", count=1, make=_lever_make, probe=[QL]),
    dict(file=f"{NO}-i-arm.stl", label="I 팔(팔레트 I·걸쇠 축·받침)", count=1, make=_arm_make, probe=list(ARM_PINS) + [CP]),
    dict(file=f"{NO}-click.stl", label="걸쇠 C", count=1, make=lambda: CM.layers([(click_plan(), 0, T)]), probe=[CP]),
]

GUIDE = dict(
    principle=("진자는 거의 언제나 바퀴와 떨어져 자유롭게 흔들려요. 바퀴는 레버 머리의 팔레트에 이가 걸려 서 있어요. "
               "진자가 왼쪽으로 가면 진자에 달린 걸쇠가 레버 꼬리 핀을 밀어 레버를 들고, 풀린 바퀴의 아래 이가 팔레트 I 를 왼쪽으로 밀어 진자에 힘을 줘요. "
               "걸쇠가 핀을 지나면 레버가 떨어져 다음 이를 다시 잡아요. 진자가 오른쪽으로 돌아올 때는 걸쇠가 핀에 밀려 젖혀졌다가 제자리로 돌아와 레버를 건드리지 않아요. "
               "진자가 한 번 오갈 때 바퀴는 이 하나(72°)씩 나아가요."),
    lego=[("frame11x15", 2, "받침 1·진자 틀 P 1"), ("beam15", 2, "기둥(위로 내밈)"), ("beam11", 2, "S·QL 가로 빔"),
          ("axle4", 1, "매단 곳 S 축"), ("axle7", 2, "바퀴 축·레버 축"), ("bush", 9),
          ("pin", 9, "기둥 4·가로 빔 4·고무줄 걸이 1"), ("pin_free", 3, "I 팔 2·걸쇠 축 1"), ("pin3", 1, "레버 받침 핀"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "40 cm")],
    steps=[
        "받침 11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 15칸 빔(검정) 두 개를 왼변·오른변 앞에 세로로 대고 빔 1번·2번 구멍을 틀 옆변 8번·9번에 핀으로 꽂아요(빔이 위로 7칸 솟음). 11칸 빔(자홍) 두 개를 두 기둥의 10번 구멍끼리, 15번 구멍끼리 핀으로 가로질러 걸어요.",
        "7칸 축(노랑)을 뒤에서 부시 → 901 큰 도르래(틀 뒤) → 받침 틀 윗변 6번 → 부시 3개 → 탈진 바퀴 차례로 꽂아요(이끝이 시계 방향으로 앞서게).",
        "3칸 핀(파랑)을 아래 가로 빔 8번에 앞으로 꽂아 레버 받침으로 해요. 또 하나의 7칸 축을 뒤에서 부시 → 아래 가로 빔 9번 → (진자 틀 자리 비움) → 부시 2개 → 레버(몸통이 앞, 팔레트가 뒤) → 부시 차례로 꽂아요. 레버 팔레트가 바퀴 맨 위 이 왼쪽에 오고, 레버가 받침 핀에 얹혀요.",
        "진자 틀(두 번째 11×15 틀)의 아래 변 7번·8번 구멍에 I 팔을 마찰 없는 핀(연회색)으로 달고, I 팔의 걸쇠 축 구멍에 마찰 없는 핀으로 걸쇠를 끼워요(걸쇠 꼬리가 받침 기둥에 얹히게). 4칸 축(검정)을 뒤에서 부시 → 위 가로 빔 6번 → 진자 틀 윗변 6번 → 부시 차례로 꽂아 진자를 매달아요. 진자 틀 아래 변 6번에 핀을 뒤로 꽂고 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), 끝을 노랑 고무줄에 묶어 왼쪽 기둥 14번 구멍에 뒤로 꽂은 핀에 걸어요. 진자를 흔들어 걸쇠가 레버를 드는 때와 젖혀지는 때를 봐요.",
    ],
    ask=["진자가 한 번 오가는 동안 진자가 바퀴 쪽 부품에 닿는 때는 언제와 언제일까요? 나머지 때 진자는 어떤 상태일까요?",
         "진자가 오른쪽으로 돌아올 때 걸쇠가 젖혀지지 않고 딱딱하다면 무슨 일이 생길까요?"],
    note="바퀴·걸쇠는 그대로 눕혀 뽑아요. 레버는 몸통 층을 바닥에 두면 팔레트·꼬리 핀·받침 혀가 그 위에 서고, I 팔도 팔 층을 바닥에 두면 걸쇠 받침 기둥이 위에 서서 지지대가 필요 없어요.",
    common=["901"],
    simplify=["판화의 진자(양옆 휜 띠 P 와 가로대) 대신 두 번째 11×15 틀을 진자로 매달고, I 와 걸쇠는 아래 변에 핀으로 단 I 팔(출력)에 붙였어요.",
              "판화의 바퀴는 아주 작아요. 설계표대로 이 5개, 이끝 반지름을 키웠어요(14.4).",
              "레버 머리 팔레트의 잠금면을 레버 축 중심 원호로 깎아 잠긴 동안 바퀴가 움직이지 않게 했어요(설계표).",
              "걸쇠 받침 핀 대신 I 팔에 작은 받침 기둥을 세웠고, 걸쇠 꼬리를 무겁게 해 늘 받침에 얹혀 쉬게 했어요. 레버도 무게로 받침 핀에 얹혀 쉬어요.",
              "받침 틀 위로 기둥을 세운 것은 진자가 길어 책상에 닿지 않게 하려고요. 책의 태엽통 대신 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요."],
)


# ═════════════ 그림 ═════════════
def _scene(f, t, title):
    rows, _, _ = simulate()
    r = min(rows, key=lambda x: abs(x[0] - t))
    _, psi, lam, kap, phi, _ = r
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.25, 0.8, dash="4 2")
    for x0 in (0.0, 80.0):
        g, pts = beam(15, x0, 56, 90)
        f.lego(g, "beam15", 0.4, 0.8)
    hole_numbers(f, beam(15, 80, 56, 90)[1], dx=7.0, dy=-1.2, every=2)
    for y in (128.0, 168.0):
        g, _ = beam(11, 0, y)
        f.lego(g, "beam11", 0.4, 0.8)
    f.path(Point(*W).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(W[0] - 14.3, W[1]), (W[0] - 14.3, 140), (0, 160)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(W[0] - 14.3, 142), (0, 158)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(0, 160)
    pf, *_ = frame(11, 15, 0, PF_BOT)
    f.lego(pend(pf, psi), "frame11x15", 0.55, 0.9)
    a, st = arm_layers()
    f.printed(pend(a, psi), 0.9)
    f.printed(mv(rot(wheel_plan(), phi, 0, 0), *W), 1.0, "hp2")
    f.axle(*W, phi, key="axle7")
    f.printed(rot(click_plan(), kap, *CP) if psi == 0 else pend(rot(click_plan(), kap, *CP), psi), 1.0, "hp2")
    body, mid, low = lever_layers()
    f.printed(lever_rot(body, lam), 0.85)
    f.pin(*STOP_PIN, "pin3")
    f.axle(*QL, 0, key="axle7")
    f.axle(*S, psi, key="axle4")
    kb = pend(Point(40, PF_BOT), psi)
    f.line(kb.x, kb.y, kb.x, kb.y - 8, "dim")
    f.path(box(kb.x - 8, kb.y - 36, kb.x + 8, kb.y - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.8)
    f.text(kb.x, kb.y - 22, "50 g", "n")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][4]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::8])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    sy = (h - 16) / 76.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (ph0 - r[4] + 2) * sy:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 4 - r[2] * 4:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{C["blue"]}" stroke-width="1.4"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 바퀴가 시계 방향으로 나아간 각(한 번 오갈 때 72°)  파랑: 레버 들림 — 진자가 왼쪽으로 갈 때 한 번만", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 탈진 바퀴 + 레버 Q(세 층) + I 팔 + 걸쇠 C — 1개씩 뽑기", "h", "start", px=True)
    f.at(110, 200, 3.6)
    f.printed(wheel_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.dimension(-R, -R - 5, R, -R - 5, f"이끝 지름 {2 * R:.1f}", (0, 14))
    f.label(*tips_local()[0], 6, R + 8, "굽은 이 5(끝이 시계 방향으로 앞섬)", "start")
    body, mid, low = lever_layers()
    f.at(330 - 3.0 * 52, 300 + 3.0 * 113, 3.0)
    f.printed(body, 0.55)
    f.printed(mid, 0.8)
    f.printed(low, 1.0, "hp2")
    f.polyline(list(lock_line().coords), C["red"], 2.4)
    round_mark(f, *QL)
    f.label(*lock_line().interpolate(0.5, normalized=True).coords[0], 30, 164, f"잠금면(QL 중심 반지름 {RL:.1f})", "start")
    f.label(*Q, 28, 84, "꼬리 핀 Q", "end")
    f.label(STOP_PIN[0], STOP_PIN[1] + 3, 60, 150, "받침 혀(받침 핀에 얹힘)", "start")
    f.text(52, 76, "레버: 몸통(흐림) 위에 팔레트·꼬리 핀·받침 혀", "s")
    a, st = arm_layers()
    f.at(650 - 3.0 * 49, 300 + 3.0 * 75, 3.0)
    f.printed(a, 0.7)
    f.printed(st, 1.0, "hp2")
    f.printed(click_plan(), 1.0, "hp2")
    f.polyline([(I_X[1], I_BOT), (I_X[1], I_TOP)], C["blue"], 2.4)
    for p in ARM_PINS + (CP,):
        round_mark(f, *p)
    f.label(I_X[1], I_TOP - 1, 62, 108, "I 충격면(오른면)", "start")
    f.label(*pol(F_LEN, 135, CP), 26, 104, "걸쇠 손가락", "end")
    f.label(*c_stop_center(), 66, 86, "걸쇠 받침", "start")
    f.label(*ARM_PINS[1], 66, 50, "진자 틀 아래 변 7·8번", "start")
    notes(f, 480, [
        f"레버 잠금면(빨강)은 레버 축 QL 중심 원호 — 이가 얹힌 동안 바퀴가 꼼짝 않아요. 레버가 {LREL:.0f}° 들리면 풀려요.",
        "걸쇠는 마찰 없는 핀으로 I 팔에 매달려, 진자가 왼쪽으로 갈 때는 받침에 막혀 꼬리 핀을 밀고, 오른쪽으로 올 때는 젖혀져요.",
    ], x=20)
    _chart(f, 20, 548, 840, 100)
    f.h = 690
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    t_lift = max((r for r in rows if 2.0 <= r[0] <= 4.0), key=lambda r: r[2])[0]
    t_kap = max((r for r in rows if 2.0 <= r[0] <= 4.0), key=lambda r: r[3])[0]
    f = Fig(880, 900)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(받침 틀·기둥·가로 빔은 흐리게, 도르래는 틀 뒤라 점선)", "h", "start", px=True)
    f.at(60, 500, 2.3)
    _scene(f, t_lift, "왼쪽으로 가는 중: 걸쇠가 레버를 들어 바퀴가 I 를 밂")
    hole_tag(f, 40, 168, "S 6번", dx=0, dy=10)
    hole_tag(f, 64, 128, "QL 9번", dx=4, dy=-12)
    hole_tag(f, 40, 112, "윗변 6번", dx=-20, dy=-8)
    f.at(490, 500, 2.3)
    _scene(f, t_kap, "오른쪽으로 오는 중: 걸쇠가 젖혀져 지나감")
    y = notes(f, 560, [
        "층(뒤 → 앞): 도르래 → 받침 틀 → 기둥 → 가로 빔 → 진자 틀 → 바퀴·I·레버 팔레트 → 걸쇠·꼬리 핀 → 레버 몸통.",
        f"S ~ W {S[1] - W[1]:.0f} mm, 레버 축 QL = W + ({QL[0] - W[0]:.0f}, {QL[1] - W[1]:.0f}) — 맨 위 이끝과 거의 같은 높이라 이가 QL 쪽으로 곧게 밀어요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "레버 Q", "1개", body), ("print", "I 팔", "1개", a),
             ("print", "걸쇠 C", "1개", click_plan()), ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")),
             ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "40 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[0][4] - sec[-1][4]
    lam_max = max(r[2] for r in sec)
    kap_max = max(r[3] for r in sec)
    lifts = [r for r in sec if r[2] > 0]
    lift_left = all(left_going(r[0]) for r in lifts)
    # 레버가 잠근 동안 바퀴 움직임
    spread, seg = 0.0, []
    for r in sec + [(0, 0, 9, 0, 0, "")]:
        if r[5] == "Q" and r[2] < LREL:
            seg.append(r[4])
        else:
            if seg:
                spread = max(spread, max(seg) - min(seg))
            seg = []
    imp = [r for r in sec if r[5] == "I"]
    imp_deg = (max(r[4] for r in imp) - min(r[4] for r in imp)) if imp else 0.0
    imp_left = all(left_going(r[0]) for r in imp)
    # 겹침과 틈
    ovmax, free_i, qpeg_d = 0.0, 9e9, 9e9
    body, mid, low = lever_layers()
    a, st = arm_layers()
    for r in sec[::5]:
        _, psi, lam, kap, phi, who = r
        wl = wheel_world(phi)
        pal = lever_rot(lever_pallet(), lam)
        ib = pend(i_block(), psi)
        ovmax = max(ovmax, wl.intersection(pal).area, wl.intersection(pend(a, psi)).area)
        if who == "Q":
            free_i = min(free_i, wl.distance(pend(a, psi)))
        # 꼬리 핀(L5) ~ 걸쇠 축 패드·받침 기둥(L5 에 있는 진자 쪽 것)
        qp = lever_rot(Point(*Q).buffer(QR, 32), lam)
        qpeg_d = min(qpeg_d, qp.distance(pend(unary_union([Point(*CP).buffer(C_HUB), st]), psi)))
        del ib
    # 레버가 떨어질 때 다음 이와 겹치지 않음(위 검사에 포함), 걸쇠 무게 중심
    cg = click_plan().centroid.x - CP[0]
    lever_cg = body.centroid.x - QL[0]
    ring = Point(0, 0).buffer(R - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(p.length / 2 for p in polys(wheel_outline().intersection(ring)) if p.length < 30)
    # 진자 틀 안쪽 ~ QL 축(흔들림)
    pf_in = min(76.0 + (S[1] - QL[1]) * math.sin(math.radians(-AMP)) - (QL[0] + 2.4), 99)
    return [
        ("한 번 오갈 때 바퀴가 이 하나(시계 방향)", abs(per - PITCH) < 0.05, f"{per:.3f}° (이 간격 {PITCH:.0f}°)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("레버는 진자가 왼쪽으로 갈 때만 들림", lift_left and lam_max >= LREL + 1.0, f"들림 최대 {lam_max:.2f}° (풀림 {LREL:.0f}°)"),
        ("오른쪽으로 올 때 걸쇠가 젖혀짐", kap_max > 3.0, f"젖힘 최대 {kap_max:.1f}°"),
        ("정지: 레버에 걸린 동안 바퀴가 꼼짝 않음", spread < 0.02, f"움직임 {spread:.4f}°"),
        ("충격: 바퀴가 I 를 미는 것은 왼쪽으로 갈 때만", len(imp) > 0 and imp_left, f"I 를 밀며 바퀴 {imp_deg:.1f}° 나아감"),
        ("바퀴 × 레버 팔레트·I 팔 겹침", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("자유: 레버에 걸린 동안 바퀴 ~ I 팔", free_i >= 0.5, f"{free_i:.2f} mm"),
        ("꼬리 핀 ~ 걸쇠 축·받침(같은 층)", qpeg_d >= 0.3, f"{qpeg_d:.2f} mm"),
        ("걸쇠 무게 중심이 축 오른쪽(꼬리가 받침에 얹힘)", cg > 0.2, f"{cg:+.2f} mm"),
        ("레버 무게 중심이 축 왼쪽(받침 핀에 얹힘)", lever_cg < -2.0, f"{lever_cg:+.1f} mm"),
        ("이 굵기(이끝 2 mm 안쪽)", tooth_w >= 2.0, f"{tooth_w:.2f} mm"),
        ("살 두께: 바퀴·레버·I 팔·걸쇠", min_wall(wheel_plan()) >= 2.0 and thin_area(body) < 1.0 and thin_area(a) < 1.0 and thin_area(click_plan()) < 1.0 and LPW >= 2.0 and 2 * F_R >= 2.0,
         f"바퀴 {min_wall(wheel_plan()):.2f}, 얇은 곳 {thin_area(body):.2f}/{thin_area(a):.2f}/{thin_area(click_plan()):.2f} mm², 팔레트 {LPW:.1f}, 손가락 {2 * F_R:.1f}"),
        ("진자 틀 안쪽 ~ 레버 축(흔들림 포함)", pf_in >= 1.0, f"{pf_in:.1f} mm"),
        ("레버 받침 핀 ~ 이끝 원", math.dist(STOP_PIN, W) - 2.4 - R >= 1.0, f"{math.dist(STOP_PIN, W) - 2.4 - R:.1f} mm"),
        ("추 아래 ~ 책상(추 44 mm 로 봄)", PF_BOT - 44 + 4.0 >= 3.0, f"{PF_BOT - 44 + 4.0:.1f} mm"),
    ]
