# 398 삼각 캠으로 간헐 회전 — 원판 C 앞면의 세 잎 홈이 핀을 밀고 당겨 미끄럼 틀이 오가고, 연결 막대가 바퀴의 크랭크를 돌린다.
# 홈의 가장 안쪽 20° 는 원판 중심과 같은 원호라 그동안 틀과 바퀴가 쉰다. 원판 한 바퀴에 바퀴 세 바퀴, 세 번 쉼.
# 설계표: docs/mm507-sheets/398.md (ρ = ρmin + 왕복·s(u), u = (α mod 120°)/120°, 안쪽 5/12~7/12 쉼, 틀 왕복 = 크랭크 지름)
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 398
NAME = "삼각 캠으로 간헐 회전"

RMIN, STROKE = 16.0, 16.0   # 홈 가운데 선: 가장 안쪽 반지름, 왕복(= 크랭크 지름 2×8)
RMAX = RMIN + STROKE
R_DISC = 37.0
PIN_R = 2.4                 # 레고 핀(홈 속)
GW = 2.65                   # 홈 반폭(핀과 틈 0.25)
FLOOR, DEPTH = 2.0, 8.6
TH = FLOOR + DEPTH
FW = 10 * STUD              # 7×11 틀: 왼변 핀 ~ 오른변 핀 80
CR, LL = STUD, 2 * STUD     # 크랭크 반지름 8(2칸 빔), 연결 막대 16(3칸 빔 1~3번)
MX = 9 * STUD               # 바퀴 축 x = 72
BUSH_R = 3.6                # 부시 바깥 반지름(Studio 3713: 지름 7.2)

# ── 조립 자리(틀 좌표 mm): x 오른쪽, y 뒤(앞 = −y), z 위. 미끄럼 틀 가운데 높이 z 0 ──
# 틀 구멍(Studio 39794): 7×11 틀은 네 변 홀수 번만 앞뒤로 뚫렸고 짝수 번은 옆 구멍이다. 가로로 세운 미끄럼 틀의 왼변·오른변 4번(가운데)은
# 옆(x 방향) 구멍이라 앞으로 핀을 꽂을 수 없다 → 핀은 왼변·오른변 5번(가운데보다 8 위)에 꽂고, 원판 축·바퀴 축도 한 칸 위(z 8)로 올렸다.
# 틀·안내 빔은 그대로, 캠·크랭크 계산(축에서 잰 x)도 그대로.
AZ = STUD                   # 원판 축·바퀴 축 높이 = 핀 줄
GZ = (-4 * STUD, 4 * STUD)  # 안내 빔 높이(A·C 3번·11번)
AC_Z0 = -6 * STUD           # 11칸 빔 A·C 1번 구멍 높이 −48(맨 위 11번 = 32)
FOOT_Z = AC_Z0              # 발 축: A·C 1번 구멍
DESK = AC_Z0 - 3.6          # 책상 = A·C 아래 끝 −51.6
WHEEL_R, WHEEL_W = 43.9, 14.0
Y_AC = (0.0, 8.0)           # 11칸 빔 A·C
Y_G = (-8.0, 0.0)           # 안내 빔·미끄럼 틀·부시
Y_DISC = (-8.0 - TH, -8.0)  # 원판(홈이 뒤 = 틀 쪽)
Y_CRANK = (-16.0, -8.0)     # 2칸 빔 크랭크
Y_ROD = (-24.0, -16.0)      # 3칸 빔 연결 막대
Y_HB = (8.0, 12.0)          # A 뒤 반 부시(축이 앞으로 빠지지 않게)
Y_ABUSH = (Y_DISC[0] - 8.0, Y_DISC[0])
Y_GEAR = (Y_ABUSH[0] - 8.0, Y_ABUSH[0])
AX_A = (Y_GEAR[0], Y_GEAR[0] + 6 * STUD)       # A 6칸 축: 12이 기어 앞면 ~ 반 부시 뒤로 1.4
Y_WHEEL = (8.0, 8.0 + WHEEL_W)                  # 큰 바퀴(C 뒤)
AX_C = (Y_CRANK[0], Y_CRANK[0] + 6 * STUD)      # C 6칸 축: 크랭크 앞면 ~ 바퀴 뒤
FOOT_Y = (4.0 - 4 * STUD, 4.0 + 4 * STUD)       # 발 8칸 축(A·C 가운데 면에서 앞뒤로 32씩)
FOOT_BUSH = ((-8.0, 0.0), (8.0, 16.0))


def g_(x):
    return x - math.sin(2 * math.pi * x) / (2 * math.pi)


def s_(u):
    u = u % 1.0
    if u <= 5 / 12:
        return 1 - g_(u / (5 / 12))
    if u < 7 / 12:
        return 0.0
    return 1 - g_((1 - u) / (5 / 12))


def rho(alpha):
    """홈 가운데 선 반지름(원판 로컬 각, 도). 잎 끝 0°·120°·240°, 가장 안쪽(쉼) 50°~70° + 120°k"""
    return RMIN + STROKE * s_((alpha % 120.0) / 120.0)


@lru_cache(None)
def centerline():
    return [(rho(a) * math.cos(math.radians(a)), rho(a) * math.sin(math.radians(a))) for a in np.linspace(0, 360, 2881)[:-1]]


@lru_cache(None)
def groove():
    from shapely.geometry import LinearRing
    return LinearRing(centerline()).buffer(GW, 32)


def disc_plan():
    return Point(0, 0).buffer(R_DISC, 180)


@lru_cache(None)
def groove_layer():
    return disc_plan().difference(groove()).difference(P.cross_hole())


def _make():
    return CM.layers([(disc_plan().difference(P.cross_hole()), 0, FLOOR), (groove_layer(), FLOOR, TH)])


PARTS = [dict(file="398-three-lobe-groove-cam.stl", label="세 잎 홈 캠", count=1, make=_make, probe=None)]

GUIDE = dict(
    principle="원판 C 의 세 잎 모양 홈이 틀의 핀을 밖으로 밀었다 안으로 당겼다 해서, 틀이 왔다 갔다 하고 연결 막대가 바퀴를 돌려요. 홈의 가장 안쪽은 원판 중심과 같은 둥근 길이라 그동안 핀이 움직이지 않아 바퀴가 쉬어요. 원판 한 바퀴에 바퀴는 세 바퀴 돌고 세 번 쉬어요.",
    lego=[("beam11", 2, "뒤 받침 A·C"), ("axle8", 2, "발(앞뒤로)"), ("beam15", 2, "안내 빔"), ("frame7x11", 1, "미끄럼 틀"), ("beam3_yellow", 1, "연결 막대"),
          ("beam2", 1, "크랭크"), ("wheel_big", 1, "바퀴(뒤)"), ("pin", 4), ("pin_free", 2), ("pin3_free", 1),
          ("axle6", 2), ("bush", 7, "발 4 + 축 3"), ("half_bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        "11칸 빔(자홍) 두 개를 세로로 세워 9칸(72 mm) 떨어지게 놓아요. 왼쪽이 A, 오른쪽이 C 예요(구멍은 아래부터 1~11번). 두 빔의 1번 구멍에 8칸 축(검정)을 앞뒤로 꿰고 빔 앞뒤에 부시를 끼워 발로 써요.",
        "15칸 빔(검정) 두 개를 가로로 A·C 앞에 대요. 위 빔은 6번 구멍을 A 의 11번, 15번 구멍을 C 의 11번에, 아래 빔은 6번을 A 의 3번, 15번을 C 의 3번에 핀(검정)으로 달아요. 두 빔이 안내 빔이에요.",
        "7×11 틀(자홍)을 가로로 두 안내 빔 사이에 끼워요(왼쪽·오른쪽으로만 미끄러져요). 틀 왼변 5번(아래부터, 앞뒤로 뚫린 구멍) 구멍에 마찰 없는 핀(연회색)을 앞으로 나오게 꽂아요. 6칸 축(빨강)에 반 부시를 끼워 A 의 8번에 뒤에서 꽂고 부시를 끼운 뒤, 원판을 홈이 뒤(틀 쪽)를 보게 끼우면서 핀을 홈에 넣어요. 앞에 부시와 12이 기어 손잡이를 끼워요.",
        "다른 6칸 축에 큰 바퀴를 끼워 C 의 8번 구멍에 뒤에서 꽂아요. 앞쪽에는 부시와 2칸 빔(하늘색, 십자 구멍 쪽)을 끼워 크랭크로 써요. 축 앞끝은 2칸 빔 앞면에서 멈춰요.",
        "3칸 빔(노랑, 연결 막대)의 1번 구멍을 틀 오른변 5번 구멍에 3칸 마찰 없는 핀(황갈색)으로, 3번 구멍을 크랭크의 둥근 구멍에 마찰 없는 핀으로 이어요. 연결 막대는 크랭크 앞에 와요. 손잡이를 시계 방향으로 돌려 봐요.",
    ],
    ask=["원판을 한 바퀴 돌리는 동안 바퀴는 몇 바퀴 돌고, 몇 번 쉴까요? 쉬는 동안 핀은 홈의 어디에 있나요?",
         "바퀴가 쉬었다가 다시 돌 때, 가끔 거꾸로 도는 일이 생겨요. 왜 그럴까요? 바퀴가 무거우면 왜 덜 그럴까요?"],
    note="원판은 홈이 위로 오게(바닥판이 프린터 바닥에) 눕혀 지지대 없이 뽑아요. 끼울 때는 뒤집어 홈이 틀 쪽을 보게 해요.",
    common=[],
    simplify=["책 그림의 롤러 대신 마찰 없는 레고 핀이 홈 속을 지나가요(핀이 돌 수 있어 덜 뻑뻑해요).",
              "책 그림의 미끄럼 틀과 위아래 안내 막대 대신, 레고 틀이 두 빔 사이에서 미끄러져요.",
              "책 그림의 바퀴는 크랭크와 같은 쪽에 있지만, 연결 막대가 축 끝을 지나가야 해서 큰 바퀴를 뒤 받침 C 뒤에 달았어요. 바퀴는 무게로 계속 도는 일을 해요.",
              "쉬는 자리에서 크랭크와 연결 막대가 한 줄이 되어(죽은 점), 다시 돌 때 어느 쪽으로 돌지는 바퀴의 무게(관성)가 정해요. 책도 그렇게 설명해요. 천천히 돌리면 거꾸로 돌 수 있어요.",
              "레고 틀은 홀수 번 구멍만 앞뒤로 뚫려 있어서, 핀을 틀 왼변·오른변 가운데(4번)가 아니라 한 칸 위(5번)에 꽂고 원판 축·바퀴 축도 한 칸 올렸어요. "
              "큰 바퀴가 책상에 닿지 않게 받침을 11칸 빔으로 늘이고, 맨 아래 구멍에 8칸 축을 앞뒤로 꿰어 넘어지지 않게 하는 발로 썼어요."],
)


def pin_x(psi):
    """원판이 ψ(도) 시계로 돌았을 때 핀 중심 x(핀은 축 왼쪽 가로선 위). 원판 로컬 각 = 180° + ψ"""
    return -rho(180.0 + psi)


def xs_of(psi):
    return pin_x(psi) + FW


def xs_from_phi(phi):
    """크랭크 각 φ(도, +x 에서 반시계) → 틀 오른변 핀 x"""
    p = math.radians(phi)
    return MX + CR * math.cos(p) - math.sqrt(LL ** 2 - (CR * math.sin(p)) ** 2)


def phi_half(xs):
    """xs → φ ∈ [0, 180] (xs 는 φ 에 따라 줄어든다)"""
    lo, hi = 0.0, 180.0
    xs = min(max(xs, xs_from_phi(180.0)), xs_from_phi(0.0))
    for _ in range(50):
        m = (lo + hi) / 2
        if xs_from_phi(m) > xs:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


@lru_cache(None)
def wheel_track(step=0.25):
    """원판을 시계로 step 도씩 돌리며 바퀴 각을 이어 붙인다(바퀴는 관성으로 늘 시계 = φ 가 줄어드는 쪽).
    [(ψ, xs, φ)]"""
    out, prev, psi = [], 0.0, 0.0
    while psi <= 360.0 + 1e-9:
        xs = xs_of(psi)
        a = phi_half(xs)
        cands = [s * a + 360.0 * k for s in (1, -1) for k in range(-6, 2)]
        ok = [c for c in cands if c <= prev + 1e-7]
        cur = max(ok)
        out.append((psi, xs, cur))
        prev = cur
        psi += step
    return out


def crank_plan(phi):
    g, _ = beam(2, MX, 0, phi)
    return g


def _scene(f, psi, phi, title):
    """앞에서 본 모습: 가로 x, 세로 z(원판 축·바퀴 축 높이 AZ, 미끄럼 틀 가운데 z 0)"""
    xp = pin_x(psi)
    xs = xp + FW
    pc = (MX + CR * math.cos(math.radians(phi)), AZ + CR * math.sin(math.radians(phi)))
    f.line(-60, DESK, 130, DESK, "dim")
    # 바퀴(뒤)
    wb = Point(MX, AZ).buffer(44, 96).difference(Point(MX, AZ).buffer(30, 96))
    f.lego(wb, "wheel_big", 0.25, 0.8, dash="4 3")
    f.path(Point(MX + 37 * math.cos(math.radians(phi + 180)), AZ + 37 * math.sin(math.radians(phi + 180))).buffer(2.5, 24), C["red"], "none", 0, 0.8)
    for xb in (0, MX):
        g, pts = beam(11, xb, AC_Z0, 90)
        f.lego(g, "beam11", 0.45, 0.9, dash="4 2")
        f.lego(box(xb - 2.4, FOOT_Z - 2.4, xb + 2.4, FOOT_Z + 2.4), "axle8", 0.9, 0.8)
    for yg in GZ:
        g, pts = beam(15, -40, yg)
        f.lego(g, "beam15", 0.95)
        if yg == GZ[1]:
            hole_numbers(f, pts, dy=6.0, every=3)
    fr, bot, left, right, top = frame(11, 7, xp, -24)
    f.lego(fr, "frame7x11", 0.95)
    f.pin(xp, AZ, "pin_free")
    f.lego(Point(0, AZ).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.path(mv(rot(disc_plan(), -psi), 0, AZ), LC.PRINT_FILL, "none", 0, 0.18)
    f.printed(mv(rot(groove_layer(), -psi), 0, AZ), 0.4)
    f.path(mv(rot(LineString(list(centerline()) + [centerline()[0]]).buffer(0.25), -psi), 0, AZ), C["red"], "none", 0, 0.7)
    f.axle(0, AZ, -psi, key="axle6")
    f.lego(mv(crank_plan(phi), 0, AZ), "beam2", 0.95)
    f.axle(MX, AZ, phi, key="axle6")
    rod = LineString([(xs, AZ), pc]).buffer(3.6, 32).difference(unary_union([Point(xs, AZ).buffer(2.4), Point(*pc).buffer(2.4)]))
    f.lego(rod, "beam3_yellow", 0.95)
    f.pin(xs, AZ, "pin3_free")
    f.pin(pc[0], pc[1], "pin_free")
    f.arc_arrow(0, AZ, 42, 120, 60)
    X, _ = f.xy(30, 0)
    f.text(X, f.oy + f.s * 73, title, "t", px=True)


def draw():
    out = []
    f = Fig(800, 470)
    f.text(20, 32, "398 세 잎 홈 캠(원판 C) — 1개 뽑기(두께 10.6, 홈 깊이 8.6)", "h", "start", px=True)
    f.at(200, 210, 3.6)
    f.printed(disc_plan().difference(P.cross_hole()), 0.35)
    f.printed(groove_layer())
    f.polyline(centerline(), C["red"], 0.9, dash="4 3", close=True)
    cross_mark(f, 0, 0)
    f.label(RMAX + GW, 0, 40, 10, f"잎 끝(반지름 {RMAX:.0f})", "start")
    a = math.radians(60)
    f.label((RMIN - GW) * math.cos(a), (RMIN - GW) * math.sin(a), 12, 42, f"가장 안쪽(반지름 {RMIN:.0f}, 20° 둥근 길 = 쉼)", "start")
    f.line(-R_DISC, -2, -R_DISC, -R_DISC - 4, "lead")
    f.line(R_DISC, -2, R_DISC, -R_DISC - 4, "lead")
    f.dimension(-R_DISC, -R_DISC - 3, R_DISC, -R_DISC - 3, f"지름 {2 * R_DISC:.0f}", (0, 15))
    f.at(610, 180, 3.0)
    sec = box(-R_DISC, 0, R_DISC, TH)
    sec = sec.difference(box(RMAX - GW, FLOOR, RMAX + GW, TH + 1)).difference(box(-rho(180) - GW, FLOOR, -rho(180) + GW, TH + 1))
    sec = sec.difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, TH + 1))
    f.printed(sec)
    f.text(0, TH + 5, "가운데로 자른 모습(왼쪽: 가장 안쪽, 오른쪽: 잎 끝)", "s")
    f.dimension(R_DISC + 3, 0, R_DISC + 3, FLOOR, "2", (10, 4))
    f.dimension(R_DISC + 3, FLOOR, R_DISC + 3, TH, f"{DEPTH}", (16, 4))
    notes(f, 380, [f"홈 가운데 선(빨간 점선): 잎 끝 {RMAX:.0f} mm → 가장 안쪽 {RMIN:.0f} mm 로 50° 동안 들어오고, 20° 동안 둥근 길(쉼), 50° 동안 다시 나간다.",
                   "120° 마다 되풀이(잎 셋). 핀이 이 선을 따라가므로 틀은 16 mm 를 오가고, 크랭크(반지름 8)가 반 바퀴씩 돈다.",
                   "홈 벽은 가운데 선을 2.65 mm 씩 안팎으로 옮긴 것(핀 지름 4.8 + 틈 0.25×2). 가운데 섬과 바깥 테는 바닥판으로 이어진 한 조각.",
                   "뽑기: 바닥판이 프린터 바닥, 홈이 위. 끼울 때는 뒤집어 홈이 틀(핀) 쪽을 보게 한다."], x=20)
    out.append(f.save("398-parts.svg", "398 세 잎 홈 캠 부품 그림"))

    tr = wheel_track()
    dwell = min(tr, key=lambda r: abs(r[0] - 0))
    mid = min(tr, key=lambda r: abs(r[0] - 36))
    f = Fig(840, 640)
    f.text(20, 32, "398 조립 — 앞에서 본 모습(원판은 비쳐 보이게, 뒤 받침 빔·뒤의 큰 바퀴는 점선)", "h", "start", px=True)
    f.at(120, 230, 2.0)
    _scene(f, dwell[0], dwell[2], "핀이 가장 안쪽: 틀·바퀴가 쉼")
    f.label(0, AC_Z0, -14, -58, "A: 11칸 빔(뒤) 8번 = 원판 축, 1번 = 발 축", "start")
    hole_tag(f, -40, GZ[1], "1", dy=6.0)
    f.at(530, 230, 2.0)
    _scene(f, mid[0], mid[2], "핀이 밖으로 밀리는 중: 바퀴가 돎")
    f.label(MX, AC_Z0, MX - 10, -58, "C: 11칸 빔(뒤) 8번 = 바퀴 축", "middle")
    f.label(xs_of(mid[0]) + 4, AZ + 3, 40, 58, "3칸 빔(연결 막대)", "middle")
    f.label(MX + 44 * 0.7, AZ + 44 * 0.7, 112, 58, "큰 바퀴(C 뒤)", "middle")
    y = notes(f, 400, [
        "층(뒤 → 앞): [큰 바퀴] → 11칸 빔 A·C → 15칸 안내 빔·7×11 틀·부시 → 원판(홈이 뒤)·크랭크(2칸 빔) → 연결 막대(3칸 빔) / 원판 앞에 부시·12이 기어 손잡이.",
        "위 안내 빔: 6번 → A 의 11번, 15번 → C 의 11번.  아래 안내 빔: 6번 → A 의 3번, 15번 → C 의 3번(모두 핀). A·C 1번 구멍에 8칸 축(발)을 앞뒤로 꿰고 부시로 막음.",
        "틀 왼변 5번 구멍(앞뒤로 뚫린 구멍)의 핀이 홈 속에. 틀 오른변 5번 구멍 ↔ 연결 막대 1번(3칸 핀), 연결 막대 3번 ↔ 크랭크 둥근 구멍(핀).",
        "원판을 시계로 한 바퀴 → 바퀴 시계로 세 바퀴, 세 번 쉼(원판 20° 동안씩).",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "세 잎 홈 캠", "1개", groove_layer())])
    out.append(f.save("398-assembly.svg", "398 삼각 캠으로 간헐 회전 조립 그림"))
    return out



# ═════════════ 조립 자리(단계 그림·겹침 검사용) ═════════════
def frame_at(psi=0.0):
    """원판이 ψ 돌았을 때 미끄럼 틀(가로로 세운 7×11, 구멍 축 y, 틀 두께 y −8~0). 왼변 5번 = (핀 x, −4, 8)"""
    return HOL.Frame("frame7x11", at=(pin_x(psi), -4.0, -24.0), i="+z", j="+x")


FRAME = frame_at(0.0)


def inserts():
    """미끄럼 틀 구멍에 꽂는 것(틀이 움직여도 같은 구멍)"""
    return [("홈에 들어가는 마찰 없는 핀", ("왼변", 5), "y"), ("연결 막대 3칸 핀", ("오른변", 5), "y")]


def crank_pin(phi):
    return (MX + CR * math.cos(math.radians(phi)), AZ + CR * math.sin(math.radians(phi)))


def disc_at(psi=0.0):
    """원판: 바닥판이 앞(y −18.6), 홈이 뒤(틀 쪽). 제 z → 틀 y, 제 y → −z(돌림, 거울 아님). 원판 그림의 −ψ 돌림과 같은 자세"""
    m = _make().rotate((0, 0, psi))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (0.0, Y_DISC[0], AZ)))


def _slab(g, y0, y1):
    """앞에서 본 2D 모양(x, z)을 y0~y1 두께로"""
    return CM.layers([(g, 0, y1 - y0)]).transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y1, 0.0)))


def _beam2d(p0, p1):
    n = int(round(math.dist(p0, p1) / STUD))
    body = LineString([p0, p1]).buffer(3.6, 32)
    hs = [Point(p0[0] + (p1[0] - p0[0]) * k / n, p0[1] + (p1[1] - p0[1]) * k / n).buffer(2.45, 32) for k in range(n + 1)]
    return body.difference(unary_union(hs))


def solids_at(psi, phi):
    import solids as SD
    xp = pin_x(psi)
    xs = xp + FW
    pc = crank_pin(phi)
    out = []
    for nm, x in (("A", 0.0), ("C", MX)):
        out.append((f"11칸 빔 {nm}", _slab(_beam2d((x, AC_Z0), (x, AC_Z0 + 10 * STUD)), *Y_AC)))
        out.append((f"발 8칸 축 {nm}", SD.axle((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z))))
        for k, (a, b) in enumerate(FOOT_BUSH):
            out.append((f"발 부시 {nm}{k + 1}", SD.tube((x, a, FOOT_Z), (x, b, FOOT_Z), BUSH_R)))
        for g in GZ:
            out.append((f"안내 빔 핀 {nm} z{g:.0f}", SD.cylinder((x, -7.8, g), (x, 7.8, g), 2.4)))
    for g in GZ:
        out.append((f"안내 빔 z{g:.0f}", _slab(_beam2d((-40.0, g), (MX, g)), *Y_G)))
    out.append(("미끄럼 틀", SD.frame(frame_at(psi))))
    out.append(("홈 핀", SD.cylinder((xp, -15.8, AZ), (xp, -0.2, AZ), 2.4)))
    out.append(("3칸 핀", SD.cylinder((xs, -23.7, AZ), (xs, -0.3, AZ), 2.4)))
    out += [("A 축", SD.axle((0, AX_A[0], AZ), (0, AX_A[1], AZ))), ("A 반 부시", SD.tube((0, Y_HB[0], AZ), (0, Y_HB[1], AZ), BUSH_R)),
            ("A 부시(뒤)", SD.tube((0, Y_G[0], AZ), (0, Y_G[1], AZ), BUSH_R)), ("A 부시(앞)", SD.tube((0, Y_ABUSH[0], AZ), (0, Y_ABUSH[1], AZ), BUSH_R)),
            ("12이 기어", SD.tube((0, Y_GEAR[0], AZ), (0, Y_GEAR[1], AZ), 7.0)), ("원판", disc_at(psi)),
            ("C 축", SD.axle((MX, AX_C[0], AZ), (MX, AX_C[1], AZ))), ("C 부시", SD.tube((MX, Y_G[0], AZ), (MX, Y_G[1], AZ), BUSH_R)),
            ("큰 바퀴", SD.tube((MX, Y_WHEEL[0], AZ), (MX, Y_WHEEL[1], AZ), WHEEL_R)),
            ("크랭크", _slab(_beam2d((MX, AZ), pc), *Y_CRANK)), ("연결 막대", _slab(_beam2d((xs, AZ), pc), *Y_ROD)),
            ("크랭크 핀", SD.cylinder((pc[0], -23.8, pc[1]), (pc[0], -8.2, pc[1]), 2.4))]
    return out


ALLOWED = {("A 축", "원판")}      # 원판의 십자 구멍(축을 원기둥으로 봐서 겹쳐 보임)


def overlaps(step=8):
    import solids as SD
    tr = wheel_track()
    bad, worst, n = [], 0.0, 0
    for r in tr[::step * 4][:16]:
        sol = solids_at(r[0], r[2])
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED or (b, a) in ALLOWED:
                    continue
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(ψ {r[0]:.0f}°) {v:.2f}")
    return bad, worst, n

def check():
    gr = groove()
    worst_in, play_lo, play_hi = 0.0, 9e9, 0.0
    for psi in range(0, 360, 2):
        g = rot(gr, -psi)
        x = pin_x(psi)
        worst_in = max(worst_in, Point(x, 0).buffer(PIN_R, 32).difference(g).area)
        a = b = 0.0
        for sgn in (1, -1):
            l_, h_ = 0.0, 1.5
            for _ in range(22):
                m = (l_ + h_) / 2
                if Point(x + sgn * m, 0).buffer(PIN_R, 32).difference(g).area > 1e-5:
                    h_ = m
                else:
                    l_ = m
            if sgn == 1:
                a = l_
            else:
                b = l_
        play_lo, play_hi = min(play_lo, a + b), max(play_hi, a + b)
    tr = wheel_track()
    turns = (tr[-1][2] - tr[0][2]) / 360.0
    # 쉼: 원판 50°~70° (핀 쪽 로컬 각 기준) 동안 틀이 움직이지 않음
    rest = [r for r in tr if 0.5 <= (r[0] + 180.0 - 50.0) % 120.0 <= 19.5]
    rest_dx = max(r[1] for r in rest) - min(r[1] for r in rest)
    rest_dphi = 0.0
    for i in range(1, len(tr)):
        if 0.5 <= (tr[i][0] + 180.0 - 50.0) % 120.0 <= 19.5 and 0.5 <= (tr[i - 1][0] + 180.0 - 50.0) % 120.0 <= 19.5:
            rest_dphi = max(rest_dphi, abs(tr[i][2] - tr[i - 1][2]))
    jump = max(abs(tr[i][2] - tr[i - 1][2]) for i in range(1, len(tr)))
    # 압력각(핀이 홈에 밀리는 기울기)
    pa = 0.0
    for a in np.linspace(0, 120, 481):
        d = (rho(a + 0.05) - rho(a - 0.05)) / math.radians(0.1)
        pa = max(pa, math.degrees(math.atan2(abs(d), rho(a))))
    gl = groove_layer()
    island = min(polys(gl), key=lambda p: p.distance(Point(0, 0)))
    wall = min_wall(island)
    rim = R_DISC - RMAX - GW
    # 틀 오른변 핀(3칸 핀, 크랭크 층을 지나감)과 크랭크 사이
    cl_pin = 9e9
    for r in tr[::8]:
        cl_pin = min(cl_pin, Point(r[1], 0).buffer(2.4, 24).distance(crank_plan(r[2])))
    xps = [pin_x(p) for p in range(0, 360, 2)]
    win_l = -BUSH_R - (max(xps) + 4.0)   # 틀 왼변 안쪽 ~ 원판 축 부시(틀 테 폭 8)
    win_r = (MX - BUSH_R) - (max(xps) + FW + 4.0)   # 틀 오른변 바깥 ~ 바퀴 축 부시
    rod_disc = min(xps) + FW - 3.6 - R_DISC
    bad_ov, worst_ov, nov = overlaps()
    ax_a = (Y_HB[1] - Y_HB[0]) + 8 + 8 + TH + 8 + 8
    ax_c = (Y_CRANK[1] - Y_CRANK[0]) + 8 + 8 + WHEEL_W
    low = min(AZ - WHEEL_R, AZ - R_DISC, -28.0, AZ - CR - 3.6)
    tilt = math.degrees(math.atan2(FOOT_Z - 2.4 - DESK, FOOT_BUSH[0][0] - FOOT_Y[0]))
    return [
        FRAME.check_row(inserts()),     # 앞으로 꽂는 핀은 미끄럼 틀의 앞뒤로 뚫린 구멍에만(holes.py)
        ("레고·원판끼리 겹치지 않음(입체, 원판 여러 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("핀 줄 = 원판 축·바퀴 축 높이(틀 왼변·오른변 5번 = A·C 8번)", abs(FRAME.hole("왼변", 5)[2] - AZ) < 1e-9 and abs(AC_Z0 + 7 * STUD - AZ) < 1e-9,
         f"핀 z {FRAME.hole('왼변', 5)[2]:.0f}, 축 z {AZ:.0f} (A·C 1번 z {AC_Z0:.0f})"),
        ("A 6칸 축: 반 부시 + A + 부시 + 원판 + 부시 + 12이 기어", ax_a <= 6 * STUD and abs(AX_A[1] - AX_A[0] - 6 * STUD) < 1e-9 and AX_A[1] >= Y_HB[1],
         f"{ax_a:.1f} ≤ 48 mm(반 부시가 뒤에서 막아 원판이 핀에서 빠지지 않음)"),
        ("C 6칸 축: 큰 바퀴 + C + 부시 + 크랭크(축 앞끝 = 크랭크 앞면)", ax_c <= 6 * STUD and AX_C[0] == Y_CRANK[0] and AX_C[1] >= Y_WHEEL[1],
         f"{ax_c:.0f} ≤ 48 mm, 축 뒤끝이 바퀴 뒤로 {AX_C[1] - Y_WHEEL[1]:.0f} mm"),
        ("핀 길이: 홈 핀(틀 + 홈) / 3칸 핀(틀 + 크랭크 층 + 막대) / 크랭크 핀", DEPTH >= 8.4 and Y_ROD[0] == -24.0 and Y_ROD[1] == Y_CRANK[0],
         f"홈 깊이 {DEPTH} ≥ 핀 8, 3칸 핀 24 = 8 + 8 + 8, 크랭크 핀 16 = 8 + 8"),
        ("큰 바퀴·움직이는 부품이 책상에 안 닿음", low - DESK >= 3.0,
         f"가장 낮은 곳 z {low:.1f}(큰 바퀴 {AZ - WHEEL_R:.1f}) / 책상 {DESK:.1f} → 틈 {low - DESK:.1f} mm"),
        ("발: 8칸 축이 A·C 앞뒤로 32 mm 씩 뻗어 넘어지지 않음", FOOT_Y[0] < Y_DISC[0] and FOOT_Y[1] > Y_WHEEL[1] and tilt < 5.0,
         f"발 y {FOOT_Y[0]:.0f} ~ {FOOT_Y[1]:.0f}(원판 앞면 {Y_DISC[0]:.1f}, 바퀴 뒷면 {Y_WHEEL[1]:.0f}), 빔 끝·부시가 책상에 닿고 "
         f"축 끝은 1.2 mm 떠서 {tilt:.1f}° 기울면 받침"),
        ("핀이 늘 홈 안에 있음(한 바퀴, 2° 마다)", worst_in < 1e-4, f"홈 밖으로 나간 넓이 최대 {worst_in:.5f} mm²"),
        ("핀의 가로 헐거움(0.2~1.0 mm)", 0.2 <= play_lo and play_hi <= 1.0, f"{play_lo:.2f}~{play_hi:.2f} mm"),
        ("틀 왕복 = 크랭크 지름", abs((max(xps) - min(xps)) - 2 * CR) < 1e-6, f"{max(xps) - min(xps):.2f} mm / {2 * CR:.0f} mm"),
        ("원판 한 바퀴에 바퀴 세 바퀴(시계)", abs(turns + 3) < 1e-6, f"{turns:.3f} 바퀴"),
        ("쉬는 20° 동안 틀이 그대로", rest_dx < 1e-9, f"틀 움직임 {rest_dx:.2e} mm"),
        ("쉬는 동안 바퀴도 그대로", rest_dphi < 1e-6, f"바퀴 움직임 최대 {rest_dphi:.2e}°"),
        ("바퀴 각이 끊기지 않음(0.25° 마다)", jump < 8.0, f"한 걸음 최대 {jump:.2f}°"),
        ("핀을 미는 기울기(압력각) 60° 아래", pa < 60, f"최대 {pa:.1f}°"),
        ("살 두께: 가운데 섬의 십자 구멍 둘레", wall >= 2.0, f"{wall:.2f} mm"),
        ("살 두께: 바깥 테", rim >= 2.0, f"{rim:.2f} mm"),
        ("홈 바닥 두께 / 핀 끝~바닥", FLOOR >= 2.0 and DEPTH - 8.0 >= 0.4, f"{FLOOR} mm / {DEPTH - 8.0:.1f} mm"),
        ("틀 왼변 안쪽 ~ 원판 축 부시", win_l >= 0.3, f"{win_l:.2f} mm"),
        ("틀 오른쪽 끝 ~ 바퀴 축 부시", win_r >= 0.3, f"{win_r:.2f} mm"),
        ("3칸 핀 ~ 크랭크(같은 층을 지나감)", cl_pin >= 0.3, f"{cl_pin:.2f} mm"),
        ("연결 막대 ~ 원판 가장자리", rod_disc >= 1.0, f"{rod_disc:.2f} mm"),
    ]
