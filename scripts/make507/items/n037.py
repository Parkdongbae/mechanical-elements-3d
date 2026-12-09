# 037 원뿔 스터드 기어 — 평행한 두 축. 위(돌리는 쪽)는 모선 방향 홈이 쭉 난 원뿔, 아래(따라 도는 쪽)는 거꾸로 놓인 원뿔에
# 돌기(스터드)가 나선처럼 높이를 바꿔 가며 박혀 있다. 위 원뿔이 한 홈 돌 때마다 돌기 하나가 홈에 물리는데, 물리는 높이의
# 두 반지름 비만큼 아래 원뿔이 돌아서, 같은 빠르기로 돌려도 아래 원뿔은 빨라졌다 느려졌다 한다(고르지 않은 돌림).
# 설계표: docs/mm507-sheets/037.md (홈 18 · 돌기 18, 12개 오르고 6개 내려오는 닫힌 나선, Σ 비 = 홈 수 → 한 바퀴에 한 바퀴)
# 여기서: 홈 12 · 돌기 12(8개 오르고 4개 내려옴), 축 사이 32, 위 원뿔 피치 반지름 10 → 20, 아래 = 32 − 위.
# 7×11 틀 둘을 세워(사이 56) 왼변 9번(위)·5번(아래) 구멍(앞뒤로 뚫린 홀수 번)에 축. 두 원뿔 모두 넓은 끝을 바닥에 세워 뽑는다:
# 홈 벽은 세운 면, 돌기 아랫면은 45° 비탈, 돌기 윗면은 위를 보는 평평한 면이라 지지대가 필요 없다.
# 축 길이(3D 로 맞춰 봄): 손잡이 8 + 앞 틀 8 + 반 부시 4 + 원뿔 사이 48 + 반 부시 4 + 뒤 틀 8 + 부시 8 = 88 → 11칸 축(전에는 9칸이라 16 mm 모자랐음).
# 돌기 원뿔은 넓은 끝이 앞이라 뽑는 자세의 바닥 면이 앞을 본다. 앞에서 본 돌기 방위 ψ 가 그대로 보이게 STL 은 뽑는 자세에서 −ψ 에 돌기를 둔다
# (전에는 앞에서 본 좌표 그대로 뽑아 끼우면 좌우 거울 꼴이 됐음).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 37
NAME = "원뿔 스터드 기어"

# ── 배치 ──
TOP = (-24.0, 64.0)          # 홈 원뿔(돌리는 쪽) = 왼변 9번
BOT = (-24.0, 32.0)          # 돌기 원뿔(따라 도는 쪽) = 왼변 5번
DC = TOP[1] - BOT[1]         # 축 사이 32
GAP = 56.0
HB = 4.0
Z0 = HB + 0.3                # 원뿔 끝면 z
HC = GAP - 2 * Z0            # 원뿔 길이 47.4

# ── 홈 원뿔(위) ──
N = 12                       # 홈 수 = 돌기 수
ZA, ZB = 8.0, 48.0           # 피치 반지름이 곧게 바뀌는 범위(틀 사이 z)
PL0, PL1 = 11.5, 20.0        # z = ZA → ZB 에서 위 원뿔 피치 반지름(뒤로 갈수록 굵음)
RIB_UP, GROOVE_DN = 1.2, 1.8 # 피치 원에서 이끝·홈 바닥까지
GW = 3.6                     # 홈 폭(둘레 방향 mm, 어디서나 같음)
CHAM = 0.8                   # 이끝 모서리 깎음(돌기가 들고 날 때 걸리지 않게)
# ── 돌기 원뿔(아래) ──
ST_T = 2.0                   # 돌기 두께(둘레 방향)
CLR = 0.6                    # 몸통 ~ 위 이끝, 돌기 끝 ~ 홈 바닥 틈
RISE = 2 / 3                 # 돌기 차례 중 오르는 몫(8개 오르고 4개 내려옴)
AMP = 15.0                   # 돌기 높이 오르내림 반폭(mm)
ST_DOWN, ST_UP = 3.0, 1.0    # 돌기 가운데 높이에서 아래(45° 비탈)·위로 뻗은 만큼


def pL(z):
    """위 원뿔 피치 반지름: 원뿔 길이 전체에서 곧게 바뀜"""
    return PL0 + (PL1 - PL0) * (z - ZA) / (ZB - ZA)


def pR(z):
    return DC - pL(z)


def ratio(z):
    return pL(z) / pR(z)


def h_curve(u):
    return -math.cos(math.pi * u / RISE) if u < RISE else math.cos(math.pi * (u - RISE) / (1 - RISE))


@lru_cache(None)
def stud_z():
    """돌기 높이: Σ 비 = N 이 되게 가운데 높이 ym 을 이분법으로"""
    lo, hi = ZA + AMP, ZB - AMP
    for _ in range(80):
        ym = (lo + hi) / 2
        s = sum(ratio(ym + AMP * h_curve(j / N)) for j in range(N))
        if s < N:
            lo = ym
        else:
            hi = ym
    ym = (lo + hi) / 2
    return tuple(ym + AMP * h_curve(j / N) for j in range(N))


@lru_cache(None)
def stud_psi():
    """돌기 방위(아래 원뿔 제 좌표, 도): 차례 i 의 가운데에서 돌기 i 가 두 축을 잇는 선(위쪽 90°)에 오게"""
    zs = stud_z()
    rs = [ratio(z) for z in zs]
    d = 360.0 / N
    out, acc = [], 0.0
    for i in range(N):
        out.append(90.0 + d * (acc + rs[i] / 2))
        acc += rs[i]
    return tuple(out)


# ── 모양 ──
def top_profile_plan(z):
    """높이 z 에서 홈 원뿔 단면(평면 모양)"""
    p = pL(z)
    disc = Point(0, 0).buffer(p + RIB_UP, 180)
    cuts = []
    for k in range(N):
        a = 1.5 * math.pi + 2 * math.pi * k / N
        c, s = math.cos(a), math.sin(a)
        r0, rc, r1 = p - GROOVE_DN, p + RIB_UP - CHAM, p + RIB_UP + 2
        w1 = GW / 2 + CHAM + 2
        g = Polygon([(r0 * c - GW / 2 * s, r0 * s + GW / 2 * c), (rc * c - GW / 2 * s, rc * s + GW / 2 * c), (r1 * c - w1 * s, r1 * s + w1 * c),
                     (r1 * c + w1 * s, r1 * s - w1 * c), (rc * c + GW / 2 * s, rc * s - GW / 2 * c), (r0 * c + GW / 2 * s, r0 * s - GW / 2 * c)])
        cuts.append(g)
    return disc.difference(unary_union(cuts)).union(Point(0, 0).buffer(p - GROOVE_DN, 180))


def groove_cutter(k):
    """홈 k 를 파는 볼록한 덩이(뽑는 자세 좌표: 넓은 끝(뒤)이 바닥, 높이 u = GAP − Z0 − z)"""
    pts = []
    for u in (-1.0, HC + 1.0):
        p = pL(GAP - Z0 - u)
        bot, ch, tip = p - GROOVE_DN, p + RIB_UP - CHAM, p + RIB_UP
        for r, w in ((bot, GW / 2), (ch, GW / 2), (tip + 3.0, GW / 2 + CHAM + 3.0)):
            for sgn in (-1, 1):
                pts.append((r, sgn * w, u))
    a = 1.5 * math.pi + 2 * math.pi * k / N
    c, s_ = math.cos(a), math.sin(a)
    return mf.Manifold.hull_points(np.asarray([(x * c - y * s_, x * s_ + y * c, z) for x, y, z in pts]))


@lru_cache(None)
def top_cone():
    """뽑는 자세: 넓은 끝(뒤, z 큼)이 바닥. 이끝 원뿔에서 곧은 홈 12개를 판다"""
    tip0, tip1 = pL(GAP - Z0) + RIB_UP, pL(Z0) + RIB_UP
    body = CM.cross_section(Polygon([(0, 0), (tip0, 0), (tip1, HC), (0, HC)])).revolve(192)
    cut = mf.Manifold.batch_boolean([groove_cutter(k) for k in range(N)], mf.OpType.Add)
    hole = CM.prism(P.cross_hole(), -1, 8.0) + CM.prism(P.cross_hole(), HC - 8.0, HC + 1)
    hole = hole + CM.prism(Point(0, 0).buffer(2.75, 48), 7.99, HC - 7.99)
    return body - cut - hole


def body_r(z):
    """돌기 원뿔 몸통 반지름: 위 원뿔 이끝에서 CLR 띄움"""
    return DC - (pL(z) + RIB_UP) - CLR


def tip_r(z):
    """돌기 끝 반지름: 위 원뿔 홈 바닥에서 CLR 띄움"""
    return DC - (pL(z) - GROOVE_DN) - CLR


def stud_solid(i):
    """돌기 i(뽑는 자세 좌표: 넓은 끝(앞, z 작음)이 바닥 → 높이 = z − Z0)"""
    zc = stud_z()[i]
    rb, rt = body_r(zc) - 0.4, tip_r(zc)
    u = zc - Z0
    pts = []
    for r, z0, z1 in ((rb, u - ST_DOWN - 0.4, u + ST_UP), (rt, u, u + ST_UP)):
        for t in (-ST_T / 2, ST_T / 2):
            for zz in (z0, z1):
                pts.append((r, t, zz))
    a = math.radians(-stud_psi()[i])         # 바닥 면(넓은 끝)이 앞을 보므로 거울: 앞에서 보면 ψ 자리
    c, s = math.cos(a), math.sin(a)
    pts = [(x * c - y * s, x * s + y * c, z) for x, y, z in pts]
    return mf.Manifold.hull_points(np.asarray(pts))


def bot_profile():
    """몸통 단면(반지름, 높이 u = z − Z0)"""
    us = np.linspace(0, HC, 120)
    pts = [(0, 0)] + [(body_r(Z0 + u), u) for u in us] + [(0, HC)]
    return Polygon(pts)


@lru_cache(None)
def bot_cone():
    body = CM.cross_section(bot_profile()).revolve(180)
    studs = mf.Manifold.batch_boolean([stud_solid(i) for i in range(N)], mf.OpType.Add)
    hole = CM.prism(P.cross_hole(), -1, 8.0) + CM.prism(P.cross_hole(), HC - 8.0, HC + 1)
    hole = hole + CM.prism(Point(0, 0).buffer(2.75, 48), 7.99, HC - 7.99)
    return body + studs - hole


PARTS = [
    dict(file="037-fluted-cone.stl", label="홈 원뿔(돌리는 쪽, 홈 12)", count=1, make=top_cone, probe=None),
    dict(file="037-stud-cone.stl", label="돌기 원뿔(따라 도는 쪽, 돌기 12)", count=1, make=bot_cone, probe=None),
]

GUIDE = dict(
    principle="위 원뿔에는 길이 방향 홈이 12개, 아래 원뿔에는 돌기 12개가 높이를 바꿔 가며 나선처럼 박혀 있어요. 위 원뿔이 한 홈만큼 돌 때마다 돌기 하나가 홈에 물리는데, "
              "물리는 높이에서 위 반지름이 크고 아래 반지름이 작으면 아래 원뿔이 많이(빨리) 돌고, 반대면 적게(천천히) 돌아요. "
              "그래서 손잡이를 같은 빠르기로 돌려도 아래 원뿔은 빨라졌다 느려졌다 하고, 위가 한 바퀴 돌면 아래도 꼭 한 바퀴 돌아요.",
    lego=[("frame7x11", 2, "양쪽 받침(세움)"), ("axle11", 2, "두 원뿔 축"), ("half_bush", 4, "원뿔 양옆"), ("bush", 2, "축 뒤 끝"), ("gear20", 1, "손잡이"), ("beam2", 1, "빠르기 표시")],
    steps=[
        "7×11 틀(자홍) 두 개를 짧은 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 틀마다 왼변(아래에서 셈) 9번 = 홈 원뿔 축, 5번 = 돌기 원뿔 축이에요(둘 다 앞뒤로 뚫린 구멍).",
        "11칸 축(노랑) 앞 끝에 20이 기어(손잡이)를 끼우고, 앞 틀 왼변 9번 → 반 부시 → 홈 원뿔(넓은 끝이 뒤) → 반 부시 → 뒤 틀 9번으로 꿰어 뒤 끝에 부시를 끼워요.",
        "다른 11칸 축 앞 끝에 2칸 빔(빠르기 표시)을 끼우고, 앞 틀 왼변 5번 → 반 부시 → 돌기 원뿔(넓은 끝이 앞) → 반 부시 → 뒤 틀 5번으로 꿰어 뒤 끝에 부시를 끼워요.",
        "돌기 원뿔을 손으로 돌려, 넓은 끝(앞)에 가장 가까운 돌기(1번)가 위쪽(위 원뿔 쪽)에 오게 하고, 위 원뿔을 살짝 돌려 그 돌기가 홈에 들어가게 맞춰요. 돌기 하나만 홈에 있어야 해요.",
        "손잡이를 같은 빠르기로 천천히 돌리며 2칸 빔 표시가 빨라졌다 느려졌다 하는지 봐요. 위 한 바퀴에 아래도 한 바퀴인지 세어 봐요.",
    ],
    ask=["돌기가 위 원뿔의 굵은 쪽(뒤)에서 물릴 때 아래 원뿔은 빨리 돌까요, 천천히 돌까요? 왜 그럴까요?",
         "돌기들이 한쪽으로만 오르면(나선 한 줄) 맨 위 돌기에서 맨 아래 돌기로 넘어갈 때 무슨 일이 생길까요?"],
    note="두 원뿔 모두 넓은 끝을 바닥에 세워 뽑아요. 홈 원뿔의 홈 벽은 세운 면이고, 돌기는 아랫면이 45° 비탈이라 지지대가 필요 없어요. "
         "돌기와 홈 사이 틈은 둘레 방향 0.4 mm 씩이라 0.2 mm 층으로 정밀하게 뽑고, 빡빡하면 돌기 옆면을 사포로 다듬어요.",
    common=[],
    simplify=["판화의 돌기는 한쪽으로 오르는 나선 한 줄이지만, 그대로면 맨 위에서 맨 아래 돌기로 넘어갈 때 빠르기 비가 크게 뛰어 홈이 돌기를 쳐요. "
              "설계표처럼 8개는 오르고 4개는 내려와 닫힌 나선으로 했어요(앞에서 보이는 쪽은 판화처럼 올라가요).",
              "홈·돌기를 18개에서 12개로 줄였어요. 3D 프린터로 뽑을 수 있는 돌기·홈 굵기를 지키려고요.",
              "판화의 둥근 돌기 대신, 아랫면이 45° 인 납작한 돌기(두께 2)예요. 지지대 없이 뽑으려고 이렇게 했어요.",
              "두 틀은 위아래 두 축으로 이어져 앞뒤 72 mm 로 넓게 서서 따로 발을 달지 않았어요."],
)


# ═════════════ 계산: 맞물림 ═════════════
def driven_angle(theta_deg):
    """위 원뿔 각 θ(도, 반시계) → 아래 원뿔이 돈 각 Ψ(도, 시계), 그때 물린 돌기 번호"""
    d = 360.0 / N
    zs = stud_z()
    rs = [ratio(z) for z in zs]
    t = theta_deg + d / 2
    w = math.floor(t / d)
    q, i = divmod(w, N)
    return q * 360.0 + d * (sum(rs[:i]) + rs[i] * (t - w * d) / d), i


def stud_points(i, psi_deg):
    """돌기 i 의 단면 꼭짓점·가장자리 점(틀 좌표 xy, 높이 = 돌기 가운데)"""
    zc = stud_z()[i]
    rb, rt = body_r(zc), tip_r(zc)
    a = math.radians(stud_psi()[i] - psi_deg)
    c, s = math.cos(a), math.sin(a)
    pts = []
    for r in np.linspace(rb, rt, 7):
        for t in (-ST_T / 2, 0.0, ST_T / 2):
            pts.append((BOT[0] + r * c - t * s, BOT[1] + r * s + t * c))
    return zc, pts


def rib_clear(x, y, z, theta_deg):
    """점(x, y)이 높이 z 의 위 원뿔 살(이)에서 떨어진 거리(+ 틈, − 박힘)"""
    dx, dy = x - TOP[0], y - TOP[1]
    rho = math.hypot(dx, dy)
    p = pL(z)
    tip, bot = p + RIB_UP, p - GROOVE_DN
    phi = math.atan2(dy, dx) - math.radians(theta_deg)
    d = 2 * math.pi / N
    a = abs(((phi - 1.5 * math.pi) + d / 2) % d - d / 2)
    tang = rho * math.sin(a)                       # 가장 가까운 홈 가운데 선까지 둘레 방향 거리
    if rho <= bot:
        return -(bot - rho)
    half = GW / 2 + max(0.0, min(rho, tip) - (tip - CHAM))   # 이끝 모서리 깎은 곳은 홈 어귀가 넓음
    flank = half - tang                            # + 이면 홈 위
    if rho >= tip:
        return rho - tip if flank < 0 else math.hypot(rho - tip, flank)
    return flank if flank >= 0 else max(flank, -(tip - rho))


def mesh_scan(step=0.25):
    """위 한 바퀴 동안 모든 돌기의 점이 위 원뿔 이에서 떨어진 가장 작은 거리"""
    worst = 9e9
    where = None
    for th in np.arange(0.0, 360.0, step):
        psi, eng = driven_angle(th)
        for i in range(N):
            zc, pts = stud_points(i, psi)
            for x, y in pts:
                c_ = rib_clear(x, y, zc, th)
                if c_ < worst:
                    worst, where = c_, (th, i, eng)
    return worst, where


def engaged_ok():
    """물린 돌기가 늘 홈 깊이 안에 있는지(차례 가운데 ±반 칸)"""
    deep = []
    for th in np.arange(0.0, 360.0, 1.0):
        psi, i = driven_angle(th)
        zc = stud_z()[i]
        a = math.radians(stud_psi()[i] - psi)
        x, y = BOT[0] + tip_r(zc) * math.cos(a), BOT[1] + tip_r(zc) * math.sin(a)
        deep.append(pL(zc) + RIB_UP - math.hypot(x - TOP[0], y - TOP[1]))
    return min(deep)


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 번호 좌표(x 가로, y 높이, z 앞 틀 안쪽 면에서 뒤로) → 단계 좌표(x, y 뒤, z 위) = W(x, y, z) (돌림이라 거울이 아님).
import holes as HOL
import solids as SOL

TH = HOL.THICK                                   # 레고 틀 두께 8
FRAME = HOL.Frame("frame7x11", at=(-24.0, -TH / 2, 0.0), i="+x", j="+z")            # 앞 틀(구멍 축 = 앞뒤)
FRAME_B = HOL.Frame("frame7x11", at=(-24.0, GAP + TH / 2, 0.0), i="+x", j="+z")     # 뒤 틀
AX_Y = (-2 * TH, GAP + 2 * TH)                   # 11칸 축: 손잡이(2칸 빔) 8 + 앞 틀 8 + 원뿔 사이 56 + 뒤 틀 8 + 부시 8 = 88
KNOB_Y = (-2 * TH, -TH)                          # 20이 기어·2칸 빔(앞 틀 앞)
BUSH_Y = (GAP + TH, GAP + 2 * TH)                # 뒤 끝 부시
HB_Y = ((0.0, HB), (GAP - HB, GAP))              # 반 부시(원뿔 양옆)
BEAM2_X = 1.0                                    # 2칸 빔 둥근 구멍 쪽(+x, 오른쪽)
THETA0 = 0.0                                     # 그림 자세: 위 원뿔 0°, 돌기 1번이 물림


def W(x, y, z):
    return (x, z, y)


def top_cone_at(theta=THETA0):
    """홈 원뿔: 뽑는 자세(넓은 끝 바닥, 높이 u = GAP − Z0 − z) → 단계 좌표. 앞에서 본 각 = 뽑는 자세 각(반시계 θ)"""
    return top_cone().rotate((0, 0, theta)).transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (TOP[0], GAP - Z0, TOP[1])))


def bot_cone_at(theta=THETA0):
    """돌기 원뿔: 뽑는 자세(넓은 끝 바닥, 높이 u = z − Z0) → 단계 좌표. 앞에서 본 각 = −(뽑는 자세 각), 시계로 ψ 돎"""
    psi, _ = driven_angle(theta)
    return bot_cone().rotate((0, 0, psi)).transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (BOT[0], Z0, BOT[1])))


def inserts():
    """틀 구멍에 꽂는 것(앞 틀·뒤 틀 같음)"""
    return [("홈 원뿔 11칸 축", ("왼변", 9), "y"), ("돌기 원뿔 11칸 축", ("왼변", 5), "y")]


def _yax(c, y0, y1, r=2.4):
    return SOL.cylinder(W(c[0], c[1], y0), W(c[0], c[1], y1), r)


def _ytube(c, y0, y1, ro):
    return SOL.tube(W(c[0], c[1], y0), W(c[0], c[1], y1), ro)


def beam2_solid():
    """2칸 빔(십자 구멍이 돌기 원뿔 축, 둥근 구멍이 오른쪽 8 mm)"""
    x, y = BOT
    m = SOL.box(W(x - 3.6, y - 3.6, KNOB_Y[0]), W(x + STUD + 3.6, y + 3.6, KNOB_Y[1]))
    for dx in (0.0, STUD):
        m = m - SOL.cylinder(W(x + dx, y, KNOB_Y[0] - 1), W(x + dx, y, KNOB_Y[1] + 1), 2.45)
    return m


def solids3d(theta=THETA0):
    out = [("앞 틀", SOL.frame(FRAME)), ("뒤 틀", SOL.frame(FRAME_B))]
    for nm, c in (("위", TOP), ("아래", BOT)):
        out += [(f"{nm} 11칸 축", _yax(c, *AX_Y)), (f"{nm} 뒤 부시", _ytube(c, *BUSH_Y, 3.6))]
        out += [(f"{nm} 반 부시 {k + 1}", _ytube(c, *hb, 3.6)) for k, hb in enumerate(HB_Y)]
    out += [("20이 기어", _ytube(TOP, *KNOB_Y, 10.8)), ("2칸 빔", beam2_solid()),
            ("홈 원뿔", top_cone_at(theta)), ("돌기 원뿔", bot_cone_at(theta))]
    return out


ALLOWED3 = {("위 11칸 축", "홈 원뿔"), ("아래 11칸 축", "돌기 원뿔")}   # 원뿔 끝의 십자 구멍에 꽂힌 축


def overlaps3d():
    bad, worst, n = [], 0.0, 0
    for th in (THETA0, 15.0, 40.0):
        sol = solids3d(th)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if th != THETA0 and "원뿔" not in a + b:
                    continue
                if (a, b) in ALLOWED3 or (b, a) in ALLOWED3:
                    continue
                v, hit = SOL.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(위 {th:.0f}°) {v:.2f}")
    return bad, worst, n


# ═════════════ 그림 ═════════════
def _front_scene(f, theta, title):
    fr, bot, left, right, top = frame(7, 11, -24, 0)
    f.lego(fr, "frame7x11", 0.6)
    psi, eng = driven_angle(theta)
    zc = stud_z()[eng]
    f.printed(affinity.translate(affinity.rotate(top_profile_plan(zc), theta, origin=(0, 0)), *TOP), 0.9)
    f.printed(mv(Point(0, 0).buffer(body_r(zc), 128), *BOT), 0.9, "hp2")
    for i in range(N):
        a = math.radians(stud_psi()[i] - psi)
        zi = stud_z()[i]
        rb, rt = body_r(zc), tip_r(zi)
        c, s = math.cos(a), math.sin(a)
        g = Polygon([(rb * c - ST_T / 2 * s, rb * s + ST_T / 2 * c), (rt * c - ST_T / 2 * s, rt * s + ST_T / 2 * c),
                     (rt * c + ST_T / 2 * s, rt * s - ST_T / 2 * c), (rb * c + ST_T / 2 * s, rb * s - ST_T / 2 * c)])
        f.path(mv(g, *BOT), "#c2410c" if i == eng else "#fdba74", LC.PRINT_STROKE, 0.8, op=1.0 if i == eng else 0.7)
    f.axle(*TOP, theta, key="axle11")
    f.axle(*BOT, -psi, key="axle11")
    hole_numbers(f, left, dx=-7.5, dy=-1.0)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 12, f"{title}: 돌기 {eng + 1}번이 물림(높이 z {zc:.0f}), 비 {ratio(zc):.2f}", "s", px=True)


def _table(f, x0, y0, heads, xs, rows):
    for j, h_ in enumerate(heads):
        f.text(x0 + xs[j], y0, h_, "s", "middle", px=True)
    for i, row in enumerate(rows):
        for j, v in enumerate(row):
            f.text(x0 + xs[j], y0 + 18 + 16 * i, v, "s", "middle", px=True)


def draw():
    out = []
    f = Fig(980, 660)
    f.text(20, 32, "037 홈 원뿔 + 돌기 원뿔 — 둘 다 넓은 끝이 바닥(뽑는 자세)", "h", "start", px=True)
    zs = np.linspace(Z0, GAP - Z0, 60)
    # 옆모습(틀 사이 z 를 가로로, 앞 틀이 왼쪽)
    f.at(70, 170, 3.6)
    up = [(z, pL(z) + RIB_UP) for z in zs]
    f.printed(Polygon([(z, r) for z, r in up] + [(z, -r) for z, r in up[::-1]]), 0.9)
    for k in range(-2, 3):
        yk = (pL(Z0) + RIB_UP) * math.sin(math.radians(30 * k)) * 0.95
        yk1 = (pL(GAP - Z0) + RIB_UP) * math.sin(math.radians(30 * k)) * 0.95
        f.line(Z0, yk, GAP - Z0, yk1, "lead")
    f.text(GAP / 2, 26, f"홈 원뿔(위, 돌리는 쪽): 피치 지름 {2 * pL(Z0):.0f} → {2 * pL(GAP - Z0):.0f}, 홈 {N}개(폭 {GW})", "s")
    f.at(70, 370, 3.6)
    bp = [(z, body_r(z)) for z in zs]
    f.printed(Polygon([(z, r) for z, r in bp] + [(z, -r) for z, r in bp[::-1]]), 0.9, "hp2")
    for i, (zc, ps) in enumerate(zip(stud_z(), stud_psi())):
        a = math.radians(ps)
        if math.cos(a) > -0.1:                     # 앞(보는 쪽)에 있는 돌기
            yv = tip_r(zc) * math.sin(a)
            f.path(box(zc - 1.0, yv - 1.0, zc + 1.0, yv + 1.0), "#c2410c", LC.PRINT_STROKE, 0.6)
            f.text(zc + 1.4, yv - 0.8, str(i + 1), "n", "start")
    f.text(GAP / 2, -27, "돌기 원뿔(아래, 따라 도는 쪽): 앞쪽 돌기와 번호(물리는 차례)", "s")
    f.dimension(Z0, -30.5, GAP - Z0, -30.5, f"원뿔 길이 {HC:.1f}(왼쪽 = 앞 틀)", (0, 14))
    # 끝에서 본 모습
    f.at(440, 190, 3.6)
    f.printed(top_profile_plan(GAP - Z0).difference(P.cross_hole()), 1.0)
    f.text(0, -26, "홈 원뿔 넓은 끝(바닥 면)", "s")
    f.at(440, 410, 3.6)
    f.path(Point(0, 0).buffer(body_r(Z0), 128), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    f.printed(Point(0, 0).buffer(body_r(GAP - Z0), 128).difference(P.cross_hole()), 0.9, "hp2")
    for i, (zc, ps) in enumerate(zip(stud_z(), stud_psi())):
        a = math.radians(ps)
        c, s_ = math.cos(a), math.sin(a)
        rb, rt = body_r(zc), tip_r(zc)
        g = Polygon([(rb * c - ST_T / 2 * s_, rb * s_ + ST_T / 2 * c), (rt * c - ST_T / 2 * s_, rt * s_ + ST_T / 2 * c),
                     (rt * c + ST_T / 2 * s_, rt * s_ - ST_T / 2 * c), (rb * c + ST_T / 2 * s_, rb * s_ - ST_T / 2 * c)])
        f.printed(g, 1.0, "hp2")
        f.text((rt + 2.4) * c, (rt + 2.4) * s_ - 1.0, str(i + 1), "n")
    f.text(0, -29, "돌기 원뿔을 앞(넓은 끝 쪽)에서 꿰뚫어 본 돌기 방위(점선 = 넓은 끝 둘레)", "s")
    # 돌기 옆 단면
    f.at(560, 555, 8.0)
    rb, rt = body_r(stud_z()[0]), tip_r(stud_z()[0])
    pr = rt - rb
    f.printed(box(-3, -ST_DOWN - 1.5, 0, ST_UP + 1.5), 0.6, "hp2")
    f.printed(Polygon([(0, -ST_DOWN), (pr, 0), (pr, ST_UP), (0, ST_UP)]), 1.0, "hp2")
    f.label(pr / 2, -ST_DOWN / 2, pr + 3, -ST_DOWN, "아랫면 45°", "start")
    f.label(pr, ST_UP / 2, pr + 3, ST_UP + 1, f"돌기 끝(몸통에서 {pr:.1f})", "start")
    f.text(-3.6, -0.6, "몸통", "s", "end")
    f.text(-26, -ST_DOWN - 3.5, f"돌기 옆 자른 모습(둘레 방향 두께 {ST_T})", "s", "start")
    zz = stud_z()
    rows = [(f"{i + 1}", f"{zz[i]:.1f}", f"{pL(zz[i]):.1f} / {pR(zz[i]):.1f}", f"{ratio(zz[i]):.2f} 배") for i in range(N)]
    f.text(700, 80, "돌기마다 물리는 높이와 비", "t", "start", px=True)
    _table(f, 700, 102, ("번호", "높이 z", "위 / 아래 반지름", "아래 빠르기"), (12, 62, 145, 230), rows)
    notes(f, 102 + 18 + 16 * N + 12, [f"합 {sum(ratio(z) for z in zz):.2f} = 홈 {N}개 → 위 한 바퀴에 아래 한 바퀴.",
                                      "1 → 9번은 오르고 10 → 12번은 내려와요."], x=700)
    notes(f, 635, [f"틈: 돌기 끝 ~ 홈 바닥, 몸통 ~ 이끝 {CLR} mm. 홈 폭 {GW} − 돌기 {ST_T} = 둘레 방향 틈 {GW - ST_T:.1f} mm, 이끝 모서리는 {CHAM} mm 깎음."], x=20)
    out.append(f.save("037-parts.svg", "037 원뿔 스터드 기어 부품 그림"))

    f = Fig(900, 760)
    f.text(20, 32, "037 조립 — 틀 정면(위 원뿔이 돌 때 물리는 돌기가 바뀜)", "h", "start", px=True)
    for k, th in enumerate((0.0, 75.0)):
        f.at(170 + 420 * k, 400, 3.4)
        _front_scene(f, th, f"위 {th:.0f}°")
    f.at(170, 400, 3.4)
    f.label(*TOP, 30, 96, "왼변 9번: 홈 원뿔(손잡이)", "start")
    f.label(*BOT, 30, 6, "왼변 5번: 돌기 원뿔(2칸 빔 표시)", "start")
    y = notes(f, 470, ["11칸 축 차례(위·아래 같음): 손잡이(2칸 빔) → 앞 틀 → 반 부시 → 원뿔 → 반 부시 → 뒤 틀 → 부시. 홈 원뿔은 넓은 끝이 뒤, 돌기 원뿔은 넓은 끝이 앞.",
                       "진한 돌기가 지금 물린 돌기예요. 위가 30° 돌 때마다 다음 돌기로 넘어가고, 그 높이의 반지름 비만큼 아래가 돌아요."])
    f.table(20, y + 12, [("lego", k_, f"{n}개") for k_, n, *_ in GUIDE["lego"]] +
            [("print", "홈 원뿔", "1개", top_profile_plan(ZB)), ("print", "돌기 원뿔", "1개", Point(0, 0).buffer(body_r(ZA), 64))])
    out.append(f.save("037-assembly.svg", "037 원뿔 스터드 기어 조립 그림"))
    return out


def check():
    zs = stud_z()
    rs = [ratio(z) for z in zs]
    worst, where = mesh_scan(0.5)
    deep = engaged_ok()
    # 한 바퀴에 한 바퀴
    psi360, _ = driven_angle(360.0 - 1e-9)
    psi0, _ = driven_angle(0.0)
    # 이웃 돌기 사이(아래 원뿔 둘레 방향) 거리
    ps = stud_psi()
    gaps = []
    for i in range(N):
        j = (i + 1) % N
        da = math.radians((ps[j] - ps[i]) % 360)
        r_ = min(tip_r(zs[i]), tip_r(zs[j]))
        gaps.append(2 * r_ * math.sin(da / 2) - ST_T)
    rib_min = 2 * math.pi * pL(Z0) / N - GW
    wall_top = pL(Z0) - GROOVE_DN - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    wall_bot = body_r(GAP - Z0) - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    low = BOT[1] - max(body_r(Z0), max(tip_r(z) for z in zs))
    tbl = ", ".join(f"{i + 1}:{r:.2f}" for i, r in enumerate(rs))
    bad3, worst3, n3 = overlaps3d()
    return [
        ("물리는 자리마다 비(아래/위 빠르기, 돌기 차례)", min(rs) < 0.7 and max(rs) > 1.4, f"{min(rs):.2f}(가장 느림) ~ {max(rs):.2f}(가장 빠름) 배 · {tbl}"),
        ("위 한 바퀴에 아래 한 바퀴(Σ 비 = 홈 수)", abs(sum(rs) - N) < 1e-6 and abs(psi360 - psi0 - 360) < 0.01, f"Σ = {sum(rs):.4f}, 위 360° → 아래 {psi360 - psi0:.2f}°"),
        ("닫힌 나선: 8개 오르고 4개 내려옴(넘어갈 때 비가 크게 뛰지 않음)", max(abs(rs[i] - rs[i - 1]) for i in range(N)) < 0.4,
         f"이웃 돌기 비 차이 최대 {max(abs(rs[i] - rs[i - 1]) for i in range(N)):.2f}(한 줄 나선이면 맨 위 → 맨 아래로 {max(rs) - min(rs):.2f} 한꺼번에)"),
        ("물린 돌기 끝이 늘 홈 깊이 안", deep > 0.3, f"이끝 원에서 안쪽으로 가장 얕을 때 {deep:.2f} mm"),
        ("돌기가 위 원뿔 이에 박히지 않음(위 한 바퀴, 0.5° 마다, 돌기 12개)", worst >= 0.2, f"가장 가까운 거리 {worst:.2f} mm (위 {where[0]:.1f}°, 돌기 {where[1] + 1}번, 물린 돌기 {where[2] + 1}번)"),
        ("이웃 돌기 사이(둘레 방향)", min(gaps) >= 1.0, f"{min(gaps):.1f} mm"),
        ("살 두께: 홈 원뿔 가장 가는 이(가는 끝, 피치 원) / 홈 바닥 ~ 축 구멍", rib_min >= 1.99 and wall_top >= 2.0, f"이 {rib_min:.2f} mm / {wall_top:.2f} mm"),
        ("살 두께: 돌기 원뿔 가장 가는 몸통 ~ 축 구멍", wall_bot >= 2.0, f"{wall_bot:.2f} mm"),
        ("지지대 없이 뽑힘: 돌기 아랫면 45°, 몸통·홈 원뿔은 위로 갈수록 가늘어짐", (tip_r(ZA) - body_r(ZA)) <= ST_DOWN + 0.01, f"돌기 나온 길이 {tip_r(ZA) - body_r(ZA):.1f} ≤ 아랫면 높이 {ST_DOWN}, 원뿔 비탈 {math.degrees(math.atan((PL1 - PL0) / (ZB - ZA))):.0f}°"),
        ("돌기 원뿔이 책상에 닿지 않음", low >= -3.6 + 2, f"가장 낮은 곳 y {low:.1f}"),
        ("원뿔이 두 틀 사이에 들어감(반 부시 포함)", abs(GAP - 2 * HB - HC - 0.6) < 1e-6, f"원뿔 {HC:.1f} + 반 부시 8 + 틈 0.6 = {GAP:.0f}"),
        FRAME.check_row(inserts(), "앞 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME_B.check_row(inserts(), "뒤 틀: 틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        ("11칸 축 길이 = 손잡이 + 앞 틀 + 원뿔 사이 + 뒤 틀 + 부시", abs((AX_Y[1] - AX_Y[0]) - 11 * STUD) < 1e-9 and AX_Y[0] <= KNOB_Y[0] and AX_Y[1] >= BUSH_Y[1],
         f"축 y {AX_Y[0]:.0f} ~ {AX_Y[1]:.0f}(88 mm): 손잡이·2칸 빔 {KNOB_Y[0]:.0f}~{KNOB_Y[1]:.0f}, 앞 틀 −8~0, 뒤 틀 {GAP:.0f}~{GAP + TH:.0f}, 부시 {BUSH_Y[0]:.0f}~{BUSH_Y[1]:.0f}"),
        ("레고·원뿔끼리 겹치지 않음(입체, 위 0°·15°·40°)", not bad3, ("; ".join(bad3[:6])) if bad3 else f"짝 {n3}번 재어 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("받침: 두 틀이 두 축으로 이어져 앞뒤로 넓게 섬(발 없이)", GAP + 2 * TH > 40, f"앞뒤 {GAP + 2 * TH:.0f} mm, 좌우 56 mm(틀 하나는 8 mm)"),
    ]
