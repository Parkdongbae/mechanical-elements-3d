# 298 옛 회중시계 탈진기(왕관 바퀴·버지) — 왕관 바퀴(테 앞면에 톱니가 솟은 바퀴)의 이 앞을 세운 굴대(버지)가 지나가고,
# 버지에는 위·아래로 깃발 팔레트 둘이 서로 90° 벌어져 붙어 있다. 왕관 바퀴의 맨 위 이와 맨 아래 이는 서로 반대로 움직이므로,
# 버지 꼭대기의 균형 바퀴가 좌우로 돌 때 위 팔레트와 아래 팔레트가 번갈아 이를 막았다 놓는다. 한 번 흔들릴 때 바퀴는 반 칸(12°)씩 간다.
# 299 는 같은 장치(같은 부품)를 버지 축 쪽에서 본 그림이다 — items/n299.py 가 같은 치수를 쓴다(바꿀 때는 둘 다).
# 설계표: docs/mm507-sheets/298.md (균형 바퀴 각만 시간표, 왕관 바퀴 각은 이와 깃발이 닿는 데서. 닿음은 버지 축 방향으로 비춘 평면에서 푼다)
# 깃발 모양은 「밀며 감 → 놓음(드롭) → 되밀림」 동안 이가 지나가는 자리를 덩어리에서 깎아 내어 만든다(n211 과 같은 방법).
# 좌표(mm): 앞모습은 11×15 틀을 세운 모습(왼쪽 아래 구멍 (0,0)). 비춘 평면은 u = 가로(x − 40), v = 왕관 앞면에서 앞으로 잰 높이.
# 받침(2026-12-10 고침, 302 와 같은 틀 짜임): 11×15 틀은 네 변 홀수 번만 앞뒤로 뚫리고 짝수 번은 옆 구멍이다. 왕관 바퀴 축(10번 높이)과
#   위 받침 핀(윗변 6번)이 짝수 번이었고, 왕관과 두 받침 사이(각 40 mm = 5칸)를 지키면 셋 중 하나는 늘 짝수 줄이 된다. 그래서 틀 앞 양옆에
#   세로 11칸 빔 둘(5~15번 높이, 왼변·오른변 5·15번에 3칸 핀)을 세우고, 그 앞에 가로 11칸 빔 셋(5·10·15번 높이)을 단다(5·15번은 3칸 핀이
#   가로 빔·세로 빔·틀을 꿰고, 10번은 핀으로 세로 빔에 꽂음). 10번 높이 가로 빔 뒤에는 7칸 빔을 핀 둘로 겹쳐 왕관 축을 두 겹으로 받친다.
#   두 받침은 5·15번 높이 가로 빔 앞에 같은 높이로 붙고(전에는 위 받침만 틀에 붙어 8 mm 어긋났음), 왕관 축에 부시 하나를 더 끼워 왕관을
#   8 mm 앞으로 — 받침 모양(302 도 쓰는 298 받침 STL)·왕관~버지 거리·깃발 물림은 그대로. 세운 틀이 넘어지지 않게 아랫변 2번·10번
#   (위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다.
#   3D 검사(구멍 방향·겹침)는 틀 좌표(x 오른쪽, y 뒤, z 위, 틀 앞면 y 0)로 한다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403
from shapely.geometry import MultiPoint

NO = 298
NAME = "옛 회중시계 탈진기(왕관 바퀴·버지)"

CC = (40.0, 72.0)          # 왕관 바퀴 축: 10번 높이 가로 빔(세로 빔에 핀) 6번 구멍
NT, PITCH = 15, 24.0       # 이 15개(홀수라 위·아래 이가 반 칸 엇갈림)
RIN, ROUT = 23.0, 33.0     # 이가 난 테의 안·바깥 반지름
R_DISC = 34.5
DISC_T = 4.0
ZB, ZT = 0.0, 6.0          # 이 뿌리·끝(원판 앞면에서)
TIPW, SLOPE = 1.6, 0.6     # 이끝 평평한 폭(가운데 반지름에서), 뒤 비탈이 차지하는 칸
ZA = ZT + 5.2              # 버지 축 높이(원판 앞면에서)
HUB_R = 4.6
AMP = 40.0                 # 균형 바퀴 흔들림(±도)
THR, I_, DD = 11.0, 14.0, 3.0   # 뜻한 움직임: 놓는 버지 각, 밀며 가는 바퀴 각, 드롭
RC = I_ + DD - PITCH / 2
CLR, CLR_FAR = 0.12, 0.5
SHIFT = 300.0              # 계산에서 아래 짝(아래 이 × 아래 깃발)을 옆으로 옮겨 위 짝과 섞이지 않게
FLAG_L = 12.0              # 깃발 조각 길이(버지 축 방향)
Z_DISC = T + 0.5 + 4.0 + 4.0          # 원판 뒷면(앞 빔 앞 + 홈 바퀴 + 반 부시) 16.3
Z_AX = Z_DISC + DISC_T + ZA           # 버지 축의 z 31.5
Y_FLAG = (CC[1] + 28.0, CC[1] - 28.0)  # 위·아래 깃발 자리(y)
BR_Y = (112.0, 32.0)       # 버지 받침: 15번·5번 높이 가로 빔(둘 다 같은 층)
BR_BASE = 16.0             # 받침 밑면(가로 빔 앞면)의 틀 앞면에서 거리 — 버지 축은 BR_BASE + Z_AX, 왕관 뒷면은 BR_BASE + Z_DISC
BR_PINS = (40.0, 48.0)     # 받침을 다는 핀 자리(x)


# ── 왕관 바퀴의 이(비춘 모양) ──────────────────────────────
def tooth_proj(theta):
    """이(바퀴 각 θ 에 앞면이 있는 이)를 버지 축 방향(y)으로 비춘 모양 — 안·바깥 반지름 단면을 감싼 볼록 모양"""
    tw = math.degrees(TIPW / ((RIN + ROUT) / 2))
    prof = [(0.0, ZB), (0.0, ZT), (-tw, ZT), (-SLOPE * PITCH, ZB)]
    pts = [(r * math.cos(math.radians(theta + d)), v) for r in (RIN, ROUT) for d, v in prof]
    return MultiPoint(pts).convex_hull


def teeth(phi):
    out = []
    for k in range(NT):
        th = (phi + PITCH * k) % 360
        if 62 < th < 118:
            out.append((tooth_proj(th), "top", th))
        if 242 < th < 298:
            out.append((mv(tooth_proj(th), SHIFT, 0), "bot", th))
    return out


def wheel_at(phi):
    return unary_union([g for g, _, _ in teeth(phi)])


PHI0 = math.degrees(math.acos(-1.0 / ((RIN + ROUT) / 2)))   # 위 이 앞면이 u = −1 에 오는 바퀴 각


def intended():
    """[(버지 각, 바퀴 각, 닿는 줄)] — 한 번 오감 + 두 드롭"""
    out, n, phi = [], 160, PHI0
    for half in range(2):
        a1, a2 = ("top", "bot") if half == 0 else ("bot", "top")
        start = phi
        for i in range(n + 1):
            th = AMP - 2 * AMP * i / n if half == 0 else -AMP + 2 * AMP * i / n
            fd = (AMP - th) / (AMP - THR * 0 + THR) if half == 0 else (th + AMP) / (THR + AMP)
            if fd <= 1:
                out.append((th, start + I_ * fd, (a1,)))
            else:
                rest = (th + THR) / (-AMP + THR) if half == 0 else (th - THR) / (AMP - THR)
                out.append((th, start + I_ + DD - RC * rest, (a2,)))
        thr = -THR if half == 0 else THR
        for j in range(21):
            out.append((thr, start + I_ + DD * j / 20, ("top", "bot")))
        phi = start + I_ + DD - RC
    return out


def _blank(direction):
    c = (0.0, ZA)
    pts = [c] + [(15 * math.sin(math.radians(a)), ZA - 15 * math.cos(math.radians(a))) for a in [direction - 40 + i * 4 for i in range(21)]]
    return unary_union([Polygon(pts), Point(*c).buffer(HUB_R, 48)])


@lru_cache(None)
def flags():
    """(위 깃발, 아래 깃발) 단면 — 버지 각 0, 비춘 평면. 아래 것은 위 것을 좌우로 뒤집은 것과 같다"""
    near, far = {"top": [], "bot": []}, {"top": [], "bot": []}
    for th, p, act in intended():
        for g, row, tt in teeth(p):
            gg = rot(mv(g, -SHIFT, 0) if row == "bot" else g, -th, 0.0, ZA)
            (near if row in act and abs((tt % 180) - 90) < 16 else far)[row].append(gg)
    pick = lambda g: max(polys(g), key=lambda q: q.area)
    hub = Point(0, ZA).buffer(HUB_R, 48)
    out = []
    for row, d in (("top", -45), ("bot", 45)):
        sw = unary_union([unary_union(near[row]).buffer(CLR, 12), unary_union(far[row]).buffer(CLR_FAR, 12), box(-40, -40, 40, ZB + 0.6)])
        g = pick(_blank(d).difference(sw).union(hub))
        out.append(g)
    return tuple(out)


def pal_at(th):
    ft, fb = flags()
    return unary_union([rot(ft, th, 0.0, ZA), mv(rot(fb, th, 0.0, ZA), SHIFT, 0)])


def psi_of(t):
    return AMP * math.cos(math.pi * t)


# ── 탈진기 계산(번호마다 같은 도구) ─────────────────────────────
EPS = 1e-3


def _over(a, b):
    return a.intersects(b) and a.intersection(b).area > EPS


def escape_sim(wheel_at_, pal_at_, psi_of_t, phi0, s, max_adv, n_per=240, periods=3, step=0.5, it=13):
    """진자 각은 시간표 ψ(t), 바퀴 각 φ 는 닿음에서. s: 추가 바퀴를 미는 쪽(+1 반시계).
    매 자세: 팔레트가 핀을 파고들면 겹치지 않을 만큼 되밀고(되튐), 아니면 닿을 때까지 나아간다. 닿지 않고 max_adv 를 넘으면 헛돎."""
    rows, phi, run, jam = [], phi0, False, False
    for i in range(n_per * periods + 1):
        t = 2.0 * i / n_per
        psi = psi_of_t(t)
        pal = pal_at_(psi)
        if _over(wheel_at_(phi), pal):
            lo, hi = 0.0, 0.25
            while _over(wheel_at_(phi - s * hi), pal):
                lo, hi = hi, hi * 2
                if hi > 40:
                    jam = True
                    break
            for _ in range(it):
                m = (lo + hi) / 2
                if _over(wheel_at_(phi - s * m), pal):
                    lo = m
                else:
                    hi = m
            phi -= s * hi
        else:
            m, hit = 0.0, False
            while m < max_adv:
                m2 = m + step
                if _over(wheel_at_(phi + s * m2), pal):
                    lo, hi = m, m2
                    for _ in range(it):
                        mm = (lo + hi) / 2
                        if _over(wheel_at_(phi + s * mm), pal):
                            hi = mm
                        else:
                            lo = mm
                    phi += s * lo
                    hit = True
                    break
                m = m2
            if not hit:
                run = True
                phi += s * max_adv
        rows.append((t, psi, phi))
    return rows, run, jam


def halves(rows, s, drop_thr=1.2, move=0.02):
    """흔들림(반 번 오감)마다: 나아간 각, 드롭 각과 그때 ψ, 잠김이 풀리는(나아가기 시작하는) ψ, 되튐"""
    ps = [r[1] for r in rows]
    amp = max(abs(p) for p in ps)
    ext = [i for i in range(1, len(rows) - 1) if (ps[i] - ps[i - 1]) * (ps[i + 1] - ps[i]) <= 0 and abs(ps[i]) > 0.99 * amp]
    ext = [0] + [i for j, i in enumerate(ext) if j == 0 or i - ext[j - 1] > 3]
    out = []
    for a, b in zip(ext, ext[1:]):
        seg = rows[a:b + 1]
        d = [s * (q[2] - p[2]) for p, q in zip(seg, seg[1:])]
        k = max(range(len(d)), key=lambda j: d[j])
        start = next((j for j in range(k) if d[j] > move), k)
        out.append(dict(adv=s * (seg[-1][2] - seg[0][2]), drop=d[k], psi_rel=seg[k + 1][1], psi_unl=seg[start][1],
                        impulse=sum(x for x in d[:k] if x > 0), recoil=-sum(x for x in d if x < 0), to=seg[-1][1]))
    return out



@lru_cache(None)
def simulate():
    return escape_sim(wheel_at, pal_at, psi_of, PHI0 - 0.3, +1, 30.0, n_per=120, periods=3)


# ── 출력 부품 ─────────────────────────────────────────
N_LAYER = 12


def crown_layer(z):
    """원판 앞면에서 높이 z(0~ZT) 의 이 단면들(앞모습, 바퀴 중심 원점)"""
    tw = math.degrees(TIPW / ((RIN + ROUT) / 2))
    back = tw + (SLOPE * PITCH - tw) * (ZT - z) / (ZT - ZB)
    out = []
    for k in range(NT):
        a1 = 90.0 + PITCH * k
        a0 = a1 - back
        arc_o = [(ROUT * math.cos(math.radians(a0 + (a1 - a0) * i / 8)), ROUT * math.sin(math.radians(a0 + (a1 - a0) * i / 8))) for i in range(9)]
        arc_i = [(RIN * math.cos(math.radians(a1 - (a1 - a0) * i / 8)), RIN * math.sin(math.radians(a1 - (a1 - a0) * i / 8))) for i in range(9)]
        out.append(Polygon(arc_o + arc_i))
    return unary_union(out)


def crown_plan():
    return Point(0, 0).buffer(R_DISC, 180).difference(P.cross_hole())


def _crown_make():
    """원판(뒷면이 프린터 바닥) 위로 이가 솟는다. 비탈은 0.5 mm 계단"""
    lay = [(crown_plan(), 0, DISC_T)]
    for i in range(N_LAYER):
        z0 = ZT * i / N_LAYER
        lay.append((crown_layer(z0 + ZT / N_LAYER), DISC_T + z0 - 0.01, DISC_T + z0 + ZT / N_LAYER))
    return CM.layers(lay)


def flag_plan():
    """깃발 조각 단면(위 깃발, 버지 축이 원점)"""
    return mv(flags()[0], 0, -ZA).difference(P.cross_hole())


def _flag_make():
    """단면을 프린터 바닥에 대고 세워 뽑는다(버지 축 방향 = 높이 12)"""
    return CM.prism(flag_plan(), 0, FLAG_L)


BR_W = 7.2


def _bracket_make():
    """버지 받침: 틀(빔) 앞면에 핀 두 개로 달고, 앞으로 뻗어 나간 끝에 세로 구멍(버지)"""
    import manifold3d as mf
    x0, x1 = -4.5, BR_PINS[1] - BR_PINS[0] + 4.5
    zt = Z_AX + 2.55 + 3.0
    blk = mf.Manifold.cube((x1 - x0, BR_W, zt)).translate((x0, -BR_W / 2, 0))
    for x in (0.0, BR_PINS[1] - BR_PINS[0]):
        blk = blk - mf.Manifold.cylinder(9.0, P.PIN_D / 2, P.PIN_D / 2, 48).translate((x, 0, -0.5))
    hole = mf.Manifold.cylinder(BR_W + 2, P.PIN_D / 2, P.PIN_D / 2, 48).rotate((90, 0, 0)).translate((0, BR_W / 2 + 1, Z_AX))
    # 왕관 바퀴 쪽 아랫부분을 비스듬히 덜어 가볍게(버지 구멍 둘레는 남김)
    return (blk - hole).rotate((90, 0, 0)).translate((0, 0, BR_W / 2))


def bracket_side():
    """받침 옆모습(x–z, 프린터 바닥 = 이 면)"""
    x0, x1 = -4.5, BR_PINS[1] - BR_PINS[0] + 4.5
    return box(x0, 0, x1, Z_AX + 5.55).difference(Point(0, Z_AX).buffer(P.PIN_D / 2, 32))


PARTS = [
    dict(file="298-crown-wheel.stl", label="왕관 바퀴(이 15개)", count=1, make=_crown_make, probe=None),
    dict(file="298-verge-flag.stl", label="깃발 팔레트(같은 것 2개 — 하나는 위아래를 뒤집어 끼움)", count=2, make=_flag_make, probe=[]),
    dict(file="298-verge-bracket.stl", label="버지 받침(같은 것 2개)", count=2, make=_bracket_make, probe=[]),
]

GUIDE = dict(
    principle="왕관 바퀴는 테 앞면에 톱니가 솟아 있어요. 그 앞을 세운 굴대(버지)가 지나가고, 버지에는 깃발 모양 팔레트가 위·아래에 하나씩 서로 90° 벌어져 붙어 있어요. "
              "바퀴가 돌면 맨 위 이는 왼쪽으로, 맨 아래 이는 오른쪽으로 가요. 위 이가 위 깃발을 밀어 버지가 한쪽으로 돌다가 이가 깃발 끝을 넘어가면, 이번엔 아래 깃발이 아래 이에 걸려요. "
              "그래서 균형 바퀴가 한 번 흔들릴 때마다 바퀴가 반 칸(12°)씩만 가요. 팔레트가 이를 잠깐 뒤로 밀어내는 「되밀림」도 보여요.",
    lego=[("frame11x15", 1, "세움"), ("beam11", 5, "세로 빔 2, 가로 빔 3(5·10·15번 높이)"), ("beam7", 3, "왕관 축 뒤 받침 1, 발 2"),
          ("pin", 10, "10번 높이 빔 2, 7칸 빔 2, 버지 받침 4, 발 2"), ("pin3", 4, "가로 빔·세로 빔·틀 꿰기(5·15번 높이)"),
          ("axle6", 1, "왕관 바퀴 축"), ("axle12", 1, "버지"), ("disc6", 1, "끈 감는 홈 바퀴"), ("half_bush", 1, "띄우개"),
          ("bush", 2, "왕관 축 뒤 막이, 띄우개"), ("wheel_small", 1, "균형 바퀴")],
    buy=[("끈", "40 cm"), ("고리 추 50 g", "1개")],
    steps=[
        "11×15 틀(하늘색)을 세워요(긴 변이 세로, 홀수 번 구멍만 앞뒤로 뚫림). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 달아요. "
        "11칸 빔(자홍) 두 개를 틀 앞 왼쪽·오른쪽 끝에 세로로 대고(5~15번 높이), 그 앞에 11칸 빔 셋을 5·10·15번 높이에 가로로 대요. 5·15번 높이는 3칸 핀(파랑)으로 가로 빔·세로 빔·틀을 꿰고, 10번 높이는 핀(검정)으로 세로 빔에 꽂아요.",
        "10번 높이 가로 빔 뒤(세로 빔 사이)에 7칸 빔을 대고 핀 두 개로 묶어요. 6칸 축(빨강)을 뒤에서 부시 → 7칸 빔 → 가로 빔 6번 구멍으로 꽂고, 앞에 홈 바퀴(검정) → 반 부시(노랑) → 부시 → 왕관 바퀴(이가 앞) 차례로 끼워요.",
        "버지 받침 두 개를 5번·15번 높이 가로 빔의 6·7번 구멍에 핀(검정) 두 개씩으로 달아요(세로 구멍이 앞쪽 끝, 6번 구멍 바로 앞에 와요).",
        "12칸 축(빨강, 버지)을 위 받침 구멍에 위에서 내려 꽂으면서 위 깃발 → (가운데 빈 곳) → 아래 깃발을 끼우고 아래 받침 구멍까지 꽂아요. 위 깃발은 왼쪽 아래, 아래 깃발은 오른쪽 아래를 보게(서로 90°) 끼워요. "
        "버지 꼭대기에 작은 바퀴(균형 바퀴)를 끼워요(바퀴가 위 받침에 얹혀요).",
        "홈 바퀴에 끈을 감아(앞에서 볼 때 시계 방향, 끈이 왼쪽으로 내려오게) 50 g 추를 걸어요. 앞 발을 책상 모서리 밖으로 내밀어 끈이 책상 밖으로 늘어지게 하고 발 뒤쪽을 책으로 눌러 두면, "
        "균형 바퀴가 좌우로 흔들리며 왕관 바퀴가 반 칸씩 툭툭 가요. 멈추면 균형 바퀴를 손으로 살짝 돌려 줘요.",
    ],
    ask=["왕관 바퀴의 맨 위 이와 맨 아래 이는 어느 쪽으로 움직일까요? 깃발이 위·아래에 하나씩 있는 까닭은 무엇일까요?",
         "왕관 바퀴의 이를 짝수(16개)로 하면 어떻게 될까요? 위 이와 아래 이의 자리를 비교해 봐요."],
    note="왕관 바퀴는 원판 뒷면을 프린터 바닥에 대고 뽑아요(이가 위로 솟음, 비탈은 0.5 mm 계단). 깃발 팔레트는 단면이 바닥에 오게 세워서 뽑아요(높이 12). "
         "버지 받침은 넓은 옆면을 바닥에 대고 뽑아요(버지 구멍이 위아래로, 핀 구멍 둘은 가로로 — 천장이 작아 지지대 없이 돼요). 깃발 두 개는 같은 것이라 하나를 위아래 뒤집어 끼우면 90° 벌어져요. "
         "버지 받침은 302 도 같은 것을 써요.",
    common=[],
    simplify=["책의 버지 탈진기는 균형 바퀴(C) 대신 버지 꼭대기에 상자의 작은 바퀴(Ø56)를 달아요. 가는 태엽이 없는 것은 옛날 시계와 같아요(되밀림이 균형 바퀴를 되돌려 줘요).",
              "책의 왕관 바퀴는 옆에서 본 북 모양이고 웜으로 아래 톱니바퀴와 이어져 있어요. 여기서는 웜과 아래 톱니바퀴 없이, 왕관 바퀴 축의 홈 바퀴에 끈과 50 g 추를 감아 돌려요.",
              "책의 두 깃발은 100° 쯤 벌어져 있어요. 여기서는 같은 조각 둘을 뒤집어 끼워 90° 가 되게 했어요(십자 구멍이라 90° 씩만 맞출 수 있어서).",
              "깃발 모양은 계산으로 깎은 갈고리 꼴이에요(책은 곧은 판). 이가 깃발을 밀며 지나가는 자리와 되밀리는 자리를 덜어 내어, 출력한 그대로 걸리지 않게 했어요.",
              "왕관 바퀴 축을 틀에 눕혀(앞뒤로) 두고 버지를 세웠어요(책 그림과 같은 짜임). 버지 받침 두 개만 출력해서 레고 틀에 달아요.",
              "틀의 짝수 번 구멍은 옆으로 뚫려 있어서, 틀 앞에 세로 빔 둘을 세우고 가로 빔 셋을 그 세로 빔에 달아 왕관 축과 두 받침을 같은 층에 받쳤어요(302 와 같은 틀 짜임). "
              "틀 밑에 7칸 빔 두 개를 발로 달았고, 추가 앞에 매달려 앞으로 넘어지려 하니 발 뒤쪽을 책으로 눌러 주세요."],
)


# ═════════════ 조립 자리(입체·단계 그림용) — 302 와 같은 틀 짜임 ═════════════
# 틀 좌표 mm: x 오른쪽(= 앞모습 x), y 뒤(앞 = −y), z 위(= 앞모습 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
# 층(뒤 → 앞): 왕관 축 뒤 부시 [0, 8](틀 빈칸) → 세로 빔 x 0·80 / 7칸 빔(10번 높이) [−8, 0] → 가로 빔 5·10·15번 높이 [−16, −8]
#   → 홈 바퀴 [−20.3, −16.3] → 반 부시 [−24.3, −20.3] → 부시 [−32.3, −24.3] → 왕관 원판 [−36.3, −32.3](이 −42.3 까지).
#   받침 밑면 y −16(가로 빔 앞면), 버지(세로 12칸 축) y −47.5.
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y)
COLS_X = (0.0, 80.0)                 # 세로 11칸 빔(틀 왼변·오른변 앞)
COL_Z = (32.0, 112.0)                # 세로 빔 끝 구멍(5번 ~ 15번 높이)
ROWS_Z = (32.0, 72.0, 112.0)         # 가로 11칸 빔 높이(5·10·15번)
Y_COL = (-8.0, 0.0)                  # 세로 빔·7칸 빔 층
Y_ROW = (-16.0, -8.0)                # 가로 빔 층
B7_X = (CC[0] - 3 * STUD, CC[0] + 3 * STUD)     # 7칸 빔(왕관 축 뒤 받침) 끝 구멍 x 16 ~ 64
B7_PINS = (CC[0] - 2 * STUD, CC[0] + 2 * STUD)  # 7칸 빔 ~ 가로 빔 핀 x 24·56
Y_BB = (0.0, 8.0)                    # 왕관 축 뒤 부시(틀 빈칸)
Y_D6 = (-BR_BASE - 4.3, -BR_BASE - 0.3)          # 홈 바퀴
Y_HB = (Y_D6[0] - 4.0, Y_D6[0])                  # 반 부시
Y_SPB = (Y_HB[0] - 8.0, Y_HB[0])                 # 띄우개 부시(왕관을 8 앞으로)
Y_CR = -(BR_BASE + Z_DISC)                        # 왕관 원판 뒷면 y
AX6_Y = (8.0, -40.0)                              # 6칸 축: 뒤 부시 ~ 왕관 원판 앞(3.7 들어감)
Y_V = -(BR_BASE + Z_AX)                           # 버지(세로 축) y
AX12_Z = (BR_Y[1] - BR_W / 2, BR_Y[1] - BR_W / 2 + 12 * STUD)   # 12칸 축 z: 아래 받침 밑면 ~ 작은 바퀴 속
WHEEL_Z = BR_Y[0] + BR_W / 2 + 7.0               # 작은 바퀴(두께 14) 가운데 — 위 받침 위에 얹힘
STRING_R = 10.0                                   # 끈이 감기는 홈 바퀴 반지름(어림)
STRING_X, STRING_Y = CC[0] - STRING_R, sum(Y_D6) / 2
FOOT_N = (2, 10)                     # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 3 * STUD, FOOT_YC + 3 * STUD)  # 7칸 빔 끝 구멍(가운데 구멍이 핀): 앞으로 세 칸, 뒤로 세 칸
FOOT_Z = -8.0                        # 발 빔 가운데(틀 아랫면 −4 바로 밑)
DESK = -12.0                         # 책상 = 발 빔 아랫면


def show_pose():
    """그림·겹침 검사 자세: 계산한 움직임 가운데쯤 — (버지 각, 바퀴 각)"""
    rows, _, _ = simulate()
    r = rows[len(rows) // 2]
    return r[1], r[2]


def _rz(deg):
    c, s_ = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return [[c, -s_, 0], [s_, c, 0], [0, 0, 1]]


def crown_at(phi):
    """왕관 바퀴: 원판 뒷면이 Y_CR, 이가 앞(−y). 위 계산의 teeth(phi) 와 같은 자리(이 앞면 각 = phi + 이 간격·k)"""
    m = _crown_make().transform(CM.mat(_rz(phi - 90.0)))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (CC[0], Y_CR, CC[1])))


def flag_top_at(th):
    """위 깃발: 비춘 평면(u = x − 40, v = 왕관 앞면에서 앞으로)의 단면을 버지 둘레로 th 돌려 세로로 12 늘인 것.
    뽑은 조각을 뒤집어 끼우므로 제 (u, v′, w) → (40 + u, y_v − v′, z1 − w) — 돌림"""
    m = CM.layers([(rot(flag_plan(), th, 0.0, 0.0), 0, FLAG_L)])
    return m.transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]], (CC[0], Y_V, Y_FLAG[0] + FLAG_L / 2)))


def flag_bot_at(th):
    """아래 깃발: 같은 조각을 뒤집지 않고 끼움(단면이 위 깃발의 좌우 거울) — 제 (u, v′, w) → (40 − u, y_v − v′, z0 + w), 제 단면은 −th 돌림"""
    m = CM.layers([(rot(flag_plan(), -th, 0.0, 0.0), 0, FLAG_L)])
    return m.transform(CM.mat([[-1, 0, 0], [0, -1, 0], [0, 0, 1]], (CC[0], Y_V, Y_FLAG[1] - FLAG_L / 2)))


def bracket_at(k):
    """받침 k(0 = 15번 높이, 1 = 5번 높이): 밑면이 가로 빔 앞면(y −16), 세로 구멍이 버지 자리"""
    pre = _bracket_make().translate((0.0, 0.0, -BR_W / 2)).rotate((-90.0, 0.0, 0.0))   # 뽑는 자세 → 밑면 z 0, 앞으로 z+
    return pre.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (BR_PINS[0], -BR_BASE, BR_Y[k])))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    out = []
    for side in ("왼변", "오른변"):
        for n in (5, 15):
            out.append((f"3칸 핀 {side} {n}번", (side, n), "y"))
    return out + [("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _beam_solid(p0, p1, hole):
    """곧은 빔(끝 구멍 p0·p1, 두 점은 한 축으로만 다름), 구멍 축 hole('x'|'y'|'z')"""
    p0, p1 = [float(v) for v in p0], [float(v) for v in p1]
    k = [i for i in range(3) if abs(p0[i] - p1[i]) > 1e-9][0]
    h = "xyz".index(hole)
    lo, hi = list(p0), list(p0)
    for i in range(3):
        if i == k:
            lo[i], hi[i] = min(p0[k], p1[k]) - 3.6, max(p0[k], p1[k]) + 3.6
        elif i == h:
            lo[i], hi[i] = p0[i] - 4.0, p0[i] + 4.0
        else:
            lo[i], hi[i] = p0[i] - 3.6, p0[i] + 3.6
    m = SD.box(lo, hi)
    n = int(round(abs(p1[k] - p0[k]) / STUD)) + 1
    for j in range(n):
        c = list(p0)
        c[k] = min(p0[k], p1[k]) + STUD * j
        a, b = list(c), list(c)
        a[h], b[h] = c[h] - 5, c[h] + 5
        m = m - SD.cylinder(a, b, 2.45, 24)
    return m


def _axle_y(x, z, y0, y1, deg=0.0):
    """y 방향 십자 축(팔 4.8 × 1.8, 바깥 r 2.4 로 깎음) — 출력 부품 십자 구멍에 맞춰 deg 만큼 돌림"""
    lo, hi = min(y0, y1), max(y0, y1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, hi - lo)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, hi - lo))
    cr = cr ^ SD.cylinder((0, 0, 0), (0, 0, hi - lo), 2.4, 32)
    c, s_ = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return cr.transform([[c, -s_, 0, x], [0, 0, -1, hi], [s_, c, 0, z]])


def _axle_z(x, y, z0, z1, deg=0.0):
    cr = SD.box((-2.4, -0.9, z0), (2.4, 0.9, z1)) + SD.box((-0.9, -2.4, z0), (0.9, 2.4, z1))
    cr = (cr ^ SD.cylinder((0, 0, z0), (0, 0, z1), 2.4, 32)).transform(CM.mat(_rz(deg)))
    return cr.translate((x, y, 0.0))


def solids_at(th, phi):
    """[(이름, 입체)] — 레고는 실제 구멍 방향대로, 출력 부품은 조립 자리"""
    cx, cz = CC
    yc, yr = sum(Y_COL) / 2, sum(Y_ROW) / 2
    out = [("틀", SD.frame(FRAME))]
    for x in COLS_X:
        out.append((f"세로 빔 x{x:.0f}", _beam_solid((x, yc, COL_Z[0]), (x, yc, COL_Z[1]), "y")))
    for z in ROWS_Z:
        out.append((f"가로 빔 z{z:.0f}", _beam_solid((0, yr, z), (80, yr, z), "y")))
        for x in COLS_X:
            y1 = 8.0 if z != cz else 0.0           # 5·15번 높이는 3칸 핀(틀까지), 10번 높이는 핀(세로 빔까지)
            out.append((f"핀 x{x:.0f} z{z:.0f}", SD.cylinder((x, -16.0, z), (x, y1, z), 2.4)))
    out.append(("7칸 빔", _beam_solid((B7_X[0], yc, cz), (B7_X[1], yc, cz), "y")))
    for x in B7_PINS:
        out.append((f"7칸 빔 핀 x{x:.0f}", SD.cylinder((x, -16.0, cz), (x, 0.0, cz), 2.4)))
    out += [("6칸 축", _axle_y(cx, cz, *AX6_Y, deg=phi - 90.0)),
            ("뒤 부시", SD.tube((cx, Y_BB[0], cz), (cx, Y_BB[1], cz), 3.6)),
            ("홈 바퀴", SD.tube((cx, Y_D6[0], cz), (cx, Y_D6[1], cz), 12.0)),
            ("반 부시", SD.tube((cx, Y_HB[0], cz), (cx, Y_HB[1], cz), 3.6)),
            ("띄우개 부시", SD.tube((cx, Y_SPB[0], cz), (cx, Y_SPB[1], cz), 3.6)),
            ("왕관 바퀴", crown_at(phi))]
    for k in (0, 1):
        out.append((f"받침 {k + 1}", bracket_at(k)))
        for x in BR_PINS:
            out.append((f"받침 핀 x{x:.0f} z{BR_Y[k]:.0f}", SD.cylinder((x, -8.0, BR_Y[k]), (x, -24.0, BR_Y[k]), 2.4)))
    out += [("12칸 축(버지)", _axle_z(cx, Y_V, *AX12_Z, deg=-th)),      # 위 깃발을 뒤집어 끼워 위에서 보면 −th
            ("위 깃발", flag_top_at(th)), ("아래 깃발", flag_bot_at(th)),
            ("작은 바퀴", SD.tube((cx, Y_V, WHEEL_Z - 7.0), (cx, Y_V, WHEEL_Z + 7.0), 28.0))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
    return out


def overlaps():
    """세 자세(가운데, 좌우 끝)에서 모든 짝의 겹친 부피(깃발 × 왕관 이는 위 2D 계산이 봄)"""
    rows, _, _ = simulate()
    sec = [r for r in rows if 1.0 <= r[0] <= 3.0]
    poses = [show_pose(), min(((r[1], r[2]) for r in sec), key=lambda q: q[0]), max(((r[1], r[2]) for r in sec), key=lambda q: q[0])]
    bad, worst, n = [], 0.0, 0
    for k, (th, phi) in enumerate(poses):
        sol = solids_at(th, phi)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                if {sol[i][0], sol[j][0]} in ({"왕관 바퀴", "위 깃발"}, {"왕관 바퀴", "아래 깃발"}):
                    continue
                v = (sol[i][1] ^ sol[j][1]).volume()
                n += 1
                worst = max(worst, v)
                if v > 0.5:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]}(자세 {k + 1}, {th:+.0f}°) {v:.2f}")
    return bad, worst, n


def stand_rows():
    """틀 구멍 방향·겹침·축 길이·발 검사 줄"""
    bad, worst, n = overlaps()
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    br_lo = bracket_at(1).bounding_box()
    th, phi = show_pose()
    # 3D 깃발 단면(버지 축에 수직, 깃발 가운데 높이 — 자른 윤곽을 모두 합쳐 십자 구멍은 메워짐)이 2D 계산의 깃발 자리와 같은지
    def _sec(m, z):
        cs = m.slice(z).to_polygons()
        g = unary_union([Polygon(p) for p in cs])
        return g
    want_top = affinity.affine_transform(rot(flags()[0], th, 0.0, ZA), [1, 0, 0, -1, CC[0], Y_CR - DISC_T])
    got_top = _sec(flag_top_at(th), Y_FLAG[0])
    d_top = got_top.symmetric_difference(want_top).area if not got_top.is_empty else 99
    want_bot = affinity.affine_transform(rot(flags()[1], th, 0.0, ZA), [1, 0, 0, -1, CC[0], Y_CR - DISC_T])
    got_bot = _sec(flag_bot_at(th), Y_FLAG[1])
    d_bot = got_bot.symmetric_difference(want_bot).area if not got_bot.is_empty else 99
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(세 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("입체 깃발 자리 = 계산한 깃발 자리(위·아래)", d_top < 0.5 and d_bot < 0.5, f"다른 넓이 위 {d_top:.2f} / 아래 {d_bot:.2f} mm²"),
        ("두 받침이 같은 층(가로 빔 앞면 y −16)이라 버지가 곧게 섬", abs(bracket_at(0).bounding_box()[4] - br_lo[4]) < 1e-6 and abs(br_lo[4] + BR_BASE) < 1e-6,
         f"받침 밑면 y {br_lo[4]:.1f}, 버지 y {Y_V:.1f}"),
        ("왕관 앞 ~ 버지: 전과 같음(받침 밑면에서 왕관 뒷면 Z_DISC, 버지 Z_AX)", abs(-Y_CR - BR_BASE - Z_DISC) < 1e-9 and abs(Y_SPB[0] - Y_CR) < 0.05,
         f"왕관 뒷면 y {Y_CR:.1f}, 부시 앞면 {Y_SPB[0]:.1f}, 버지 {Y_V:.1f}"),
        ("6칸 축 48 = 뒤 부시 + 7칸 빔 + 가로 빔 + 홈 바퀴 + 반 부시 + 부시 + 왕관 원판", abs(AX6_Y[0] - AX6_Y[1] - 6 * STUD) < 1e-9
         and AX6_Y[0] == Y_BB[1] and Y_CR - DISC_T - ZT < AX6_Y[1] <= Y_CR - DISC_T,
         f"축 y {AX6_Y[0]:.0f} ~ {AX6_Y[1]:.0f}, 왕관 원판 {Y_CR - DISC_T:.1f} ~ {Y_CR:.1f}"),
        ("12칸 축 96 = 아래 받침 ~ 위 받침 + 작은 바퀴 속", abs(AX12_Z[1] - AX12_Z[0] - 12 * STUD) < 1e-9
         and WHEEL_Z - 7.0 < AX12_Z[1] <= WHEEL_Z + 7.0, f"축 z {AX12_Z[0]:.1f} ~ {AX12_Z[1]:.1f}, 바퀴 z {WHEEL_Z - 7:.1f} ~ {WHEEL_Z + 7:.1f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음 / 끈이 발·아래 받침에 걸리지 않음", FOOT_X[1] - FOOT_X[0] >= 6 * STUD and f0 <= -16.0
         and min(abs(STRING_X - x) for x in FOOT_X) > 10 and STRING_X < BR_PINS[0] - 4.5 - 2,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 버지 y {Y_V:.1f}), 두 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}, 끈 x {STRING_X:.0f}(y {STRING_Y:.1f})"),
    ]


# ── 검사 ─────────────────────────────────────────────
def check():
    rows, run, jam = simulate()
    hs = halves(rows, +1, move=0.1)[1:]
    adv = [h["adv"] for h in hs]
    ft, fb = flags()
    ov = max(wheel_at(phi).intersection(pal_at(th)).area for t, th, phi in rows[::3])
    disc_gap = min(rot(unary_union([ft, fb]), th, 0.0, ZA).bounds[1] for th in np.arange(-AMP, AMP + 0.1, 2.0)) - 0.0
    hub_gap = ZA - HUB_R - ZT
    mirror = mv(affinity.scale(ft, -1, 1, origin=(0, 0)), 0, 0).symmetric_difference(fb).area
    wall = HUB_R - P.AX_LEN / 2
    thin = thin_area(flag_plan())
    gap_teeth = 2 * math.pi * RIN / NT
    # 받침 ↔ 왕관 바퀴(y), 받침 ↔ 깃발(y)
    br_gap = (BR_Y[0] - BR_W / 2 - (CC[1] + R_DISC), (CC[1] - R_DISC) - (BR_Y[1] + BR_W / 2))
    fl_gap = (BR_Y[0] - BR_W / 2 - (Y_FLAG[0] + FLAG_L / 2), (Y_FLAG[1] - FLAG_L / 2) - (BR_Y[1] + BR_W / 2))
    rows_ok = all(abs(a - PITCH / 2) < 0.05 for a in adv) and not run and not jam
    return [
        ("한 번 흔들릴 때 왕관 바퀴가 반 칸(12°)씩 감", rows_ok, " / ".join(f"{a:.2f}°" for a in adv[:4]) + (" (헛돎)" if run else "") + (" (걸림)" if jam else "")),
        ("균형 바퀴 한 번 오감에 이 하나(24°)", abs(adv[0] + adv[1] - PITCH) < 0.1, f"{adv[0] + adv[1]:.2f}°"),
        ("잠김·풀림 버지 각: 한 깃발이 이를 받는(잠기는) 각 → 끝까지 되밀고 → 놓는(풀리는) 각", True,
         f"위 이를 놓는 각 {hs[0]['psi_rel']:+.2f}° 에서 아래 깃발이 잠기고, 버지가 {hs[0]['to']:+.0f}° 까지 갔다 와서 {hs[1]['psi_rel']:+.2f}° 에서 풀려요(잠긴 범위 {abs(hs[0]['to'] - hs[0]['psi_rel']) + abs(hs[0]['to'] - hs[1]['psi_rel']):.0f}°)"),
        ("밀며 가는 각(충격) / 드롭 / 되밀림(바퀴 각)", all(h["drop"] < 13 for h in hs),
         f"충격 {hs[0]['impulse']:.2f}°, 드롭 {hs[0]['drop']:.2f}°, 되밀림 {hs[0]['recoil']:.2f}° (충격 + 드롭 − 되밀림 = {hs[0]['impulse'] + hs[0]['drop'] - hs[0]['recoil']:.2f}°)"),
        ("되밀림이 있음(버지 탈진기의 특징)", min(h["recoil"] for h in hs) > 2.0, f"한 번 흔들릴 때 {min(h['recoil'] for h in hs):.2f}°"),
        ("겹침 0(이 × 깃발, 위·아래 짝)", ov < 1e-2, f"{ov:.4f} mm²"),
        ("깃발이 왕관 원판 앞면에 닿지 않음", disc_gap >= 0.5, f"가장 낮을 때 원판에서 {disc_gap:.2f} mm"),
        ("버지 허브 ↔ 이끝", hub_gap >= 0.5, f"{hub_gap:.2f} mm"),
        ("두 깃발은 같은 조각(좌우 뒤집으면 겹침)", mirror < 0.5, f"다른 넓이 {mirror:.3f} mm²"),
        ("살 두께: 십자 구멍 ~ 허브 / 깃발에 2 mm 보다 얇은 곳", wall >= 2.0 and thin < 0.5, f"{wall:.2f} mm / {thin:.2f} mm²"),
        ("이 간격(안쪽 반지름에서 6 mm 이상) / 이끝 폭", gap_teeth >= 6, f"{gap_teeth:.1f} mm / 이끝 {TIPW} mm, 이 뿌리 폭 {2 * math.pi * RIN / NT * SLOPE:.1f} mm"),
        ("버지 받침 ↔ 왕관 바퀴 / 깃발 ↔ 받침", min(br_gap) >= 1.0 and min(fl_gap) >= 1.0, f"{br_gap[0]:.1f}, {br_gap[1]:.1f} / {fl_gap[0]:.1f}, {fl_gap[1]:.1f} mm"),
    ] + stand_rows()


# ── 그림 ─────────────────────────────────────────────
def proj_panel(f, px, py, th, phi, title, s=5.0, row="top"):
    """비춘 평면(u, v) 확대 칸. row: top / bot"""
    x0, x1, y0, y1 = -18, 18, -5, 17
    f.at(px - x0 * s, py + y1 * s, s)
    f.raw(f'<rect x="{px:.0f}" y="{py:.0f}" width="{(x1 - x0) * s:.0f}" height="{(y1 - y0) * s:.0f}" fill="#f8fafc" stroke="#cbd5e1"/>')
    win = box(x0, y0, x1, y1)
    f.printed(box(x0, -5, x1, 0).intersection(win), 0.5, "hp2", 0.8)
    for g, r, tt in teeth(phi):
        if r == row:
            f.printed((mv(g, -SHIFT, 0) if r == "bot" else g).intersection(win), 0.9, "hp2", 1.0)
    ft, fb = flags()
    fl = ft if row == "top" else fb
    f.printed(rot(fl, th, 0.0, ZA).difference(P.cross_hole(0, ZA)).intersection(win), 1.0, "hp", 1.2)
    f.axle(0, ZA, th, key="axle12")
    f.text(px + (x1 - x0) * s / 2, py + (y1 - y0) * s + 15, title, "s", px=True)


def front_scene(f, phi):
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.9)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, -4.0), "beam7", 0.6, 0.9)
    for x in COLS_X:            # 세로 11칸 빔(틀 앞 양옆, 5~15번 높이)
        g, _ = beam(11, x, COL_Z[0], 90)
        f.lego(g, "beam11", 0.7, 0.9)
    g, _ = beam(7, B7_X[0], CC[1])
    f.lego(g, "beam7", 0.6, 0.9, dash="4 2")
    for y in ROWS_Z:
        g, pts = beam(11, 0, y)
        f.lego(g, "beam11", 0.95)
        for x in COLS_X:
            if y != CC[1]:
                f.lego(Point(x, y).buffer(2.4, 24), "pin3", 1.0, 0.9)
            else:
                f.pin(x, y)
    for x in B7_PINS:
        f.pin(x, CC[1])
    f.printed(rot(mv(crown_plan(), *CC), phi, *CC), 0.5)
    f.printed(rot(mv(crown_layer(ZT * 0.5), *CC), phi, *CC), 0.95, "hp2", 1.0)
    f.axle(*CC, phi, key="axle6")
    for y in BR_Y:
        f.printed(box(BR_PINS[0] - 4.5, y - BR_W / 2, BR_PINS[1] + 4.5, y + BR_W / 2), 0.95, "hp", 1.2)
        for x in BR_PINS:
            f.pin(x, y)
    f.lego(box(CC[0] - 2.4, AX12_Z[0], CC[0] + 2.4, AX12_Z[1]), "axle12", 1.0, 0.9)
    for y in Y_FLAG:
        f.printed(box(CC[0] - 4.6, y - FLAG_L / 2, CC[0] + 9.0, y + FLAG_L / 2), 1.0, "hp", 1.3)
    f.lego(box(CC[0] - 28, WHEEL_Z - 7, CC[0] + 28, WHEEL_Z + 7), "wheel_small", 0.9, 1.0)


def parts_fig(no):
    f = Fig(880, 580)
    f.text(20, 32, f"{no} 왕관 바퀴와 버지 — 왕관 바퀴 1개, 깃발 팔레트 2개(같은 것), 버지 받침 2개(같은 것) 뽑기", "h", "start", px=True)
    f.at(200, 240, 3.8)
    f.printed(crown_plan(), 0.45)
    f.printed(crown_layer(ZT * 0.5), 0.6, "hp2", 0.8)
    f.printed(crown_layer(ZT), 1.0, "hp2", 1.1)
    cross_mark(f, 0, 0)
    f.label(*(rot(Point(0, (RIN + ROUT) / 2), 0).coords[0]), 22, 46, f"이 {NT}개(테 반지름 {RIN:.0f}~{ROUT:.0f}, 높이 {ZT:.0f})", "start")
    f.text(0, -R_DISC - 8, f"앞에서 본 왕관 바퀴(원판 지름 {2 * R_DISC:.0f}, 두께 {DISC_T:.0f})", "s")
    # 이 옆모습(펼친 모습)
    f.at(120, 470, 3.0)
    tw = TIPW
    s_ = 2 * math.pi * 28 / NT
    for k in range(3):
        x = k * s_
        f.printed(Polygon([(x, 0), (x, ZT), (x - tw, ZT), (x - SLOPE * s_, 0)]), 1.0, "hp2", 1.0)
    f.printed(box(-SLOPE * s_ - 4, -DISC_T, 2 * s_ + 4, 0), 0.6, "hp", 0.8)
    f.line(-14, ZT + 3, -2, ZT + 3, "arr", False, True)
    f.text(20, 470 + 3.0 * (DISC_T + 8), "이를 테 둘레로 펼친 모습: 곧게 선 앞면이 화살표 쪽으로 앞장서 가고, 뒤는 비탈", "s", "start", px=True)
    # 깃발
    f.at(560, 250, 6.0)
    f.printed(flag_plan())
    cross_mark(f, 0, 0)
    c = flags()[0].representative_point()
    f.label(c.x, c.y - ZA, -14, -16, "깃발(갈고리 꼴)", "end")
    f.label(HUB_R * 0.7, HUB_R * 0.7, 10, 10, "허브(십자 구멍)", "start")
    f.text(0, -20, f"깃발 단면(바닥에 대고 세워 뽑기, 높이 {FLAG_L:.0f})", "s")
    # 받침
    f.at(720, 420, 3.0)
    f.printed(bracket_side())
    for x in (0.0, BR_PINS[1] - BR_PINS[0]):
        f.path(box(x - P.PIN_D / 2, 0, x + P.PIN_D / 2, 9.0), "none", C["red"], 0.9, dash="3 2")
    f.text(4, -6, "버지 받침 옆모습(핀 구멍 둘 점선)", "s")
    f.label(0, Z_AX, -14, Z_AX + 4, "버지 구멍", "end")
    notes(f, 530, [f"버지 받침 2개를 5·15번 높이 가로 빔 앞에 핀으로 달면 세로 구멍이 왕관 바퀴 앞 {Z_AX - Z_DISC - DISC_T - ZT:.1f} mm(이끝에서) 에 와요. 그 구멍에 12칸 축(버지)을 꽂아요.",
                   "깃발 2개는 같은 조각이에요. 하나를 위아래 뒤집어 끼우면 서로 90° 벌어진 위·아래 깃발이 돼요."])
    return f.save(f"{no}-parts.svg", f"{no} 왕관 바퀴와 버지 부품 그림")


def draw():
    out = [parts_fig(NO)]
    rows, run, jam = simulate()
    hs = halves(rows, +1, move=0.1)[1:]
    f = Fig(900, 1000)
    f.text(20, 32, "298 조립 — 앞에서 본 모습. 버지(12칸 축)가 왕관 바퀴 이 바로 앞을 세로로 지나가요", "h", "start", px=True)
    f.at(150, 545, 3.6)
    i0 = len(rows) // 2
    front_scene(f, rows[i0][2])
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    hole_numbers(f, top, dy=6.0)
    f.label(80, CC[1], 94, CC[1] - 6, "가로 11칸 빔(10번 높이, 세로 빔에 핀) + 뒤 7칸 빔", "start")
    f.label(80, BR_Y[1], 94, BR_Y[1] - 8, "가로 11칸 빔(5번 높이, 3칸 핀)", "start")
    f.label(80, 92, 94, 88, "세로 11칸 빔(틀 앞 양옆, 5~15번 높이)", "start")
    f.label(BR_PINS[1] + 4, BR_Y[0], 94, BR_Y[0] + 8, "버지 받침(15번 높이 빔 6·7번)", "start")
    f.label(BR_PINS[1] + 4, BR_Y[1], 94, BR_Y[1] + 4, "버지 받침(5번 높이 빔 6·7번)", "start")
    f.label(CC[0] + 9, Y_FLAG[0], 94, Y_FLAG[0], "위 깃발", "start")
    f.label(CC[0] + 9, Y_FLAG[1], 94, Y_FLAG[1] + 8, "아래 깃발(뒤집어 끼움)", "start")
    f.label(CC[0] + 28, BR_Y[0] + 8, 94, BR_Y[0] + 20, "작은 바퀴(균형 바퀴)", "start")
    f.label(STRING_X, -6, -37, -10, "끈 → 50 g 추(홈 바퀴는 왕관 뒤)", "start")
    f.line(STRING_X, CC[1] - 4, STRING_X, -12, "arr", False, True)
    f.arc_arrow(*CC, R_DISC + 3, 70, 110)
    f.text(20, 628, "버지 축 방향에서 본 닿음(계산한 자세): 위 짝은 위 이 × 위 깃발, 아래 짝은 아래 이 × 아래 깃발", "t", "start", px=True)
    sub = rows[len(rows) // 3: len(rows) // 3 + 81]
    a = min(sub, key=lambda r: abs(r[1] - AMP))
    b = min(sub, key=lambda r: abs(r[1] - (hs[0]["psi_rel"] + 3)) if r[1] > hs[0]["psi_rel"] else 99)
    c = min(sub, key=lambda r: abs(r[1] + AMP))
    for j, (r, ttl) in enumerate([(a, f"버지 {a[1]:+.0f}°: 위 이가 위 깃발을 밂"), (b, f"버지 {b[1]:+.0f}°: 곧 위 이를 놓음"), (c, f"버지 {c[1]:+.0f}°: 아래 깃발이 아래 이를 되밂")]):
        proj_panel(f, 30 + j * 290, 640, r[1], r[2], "위 짝 — " + ttl, 5.5, "top")
        proj_panel(f, 30 + j * 290, 785, r[1], r[2], "아래 짝", 5.5, "bot")
    y = notes(f, 950, [
        f"계산(균형 바퀴 ±{AMP:.0f}°): 한 번 흔들릴 때마다 왕관 바퀴가 " + " / ".join(f"{h['adv']:.2f}°" for h in hs[:2]) + " 가요(반 칸 = 12°).",
        f"한 번 흔들릴 때: 밀며 감 {hs[0]['impulse']:.1f}° → 놓고 툭 감(드롭) {hs[0]['drop']:.1f}° → 다른 깃발이 되밂 {hs[0]['recoil']:.1f}°.",
    ])
    f.table(20, y + 10, lego_rows(GUIDE["lego"]) + [("buy", "끈", "40 cm"), ("buy", "고리 추 50 g", "1개"),
                                                    ("print", "왕관 바퀴", "1개", crown_plan()), ("print", "깃발 팔레트", "2개", flag_plan()),
                                                    ("print", "버지 받침", "2개", bracket_side())])
    out.append(f.save("298-assembly.svg", "298 옛 회중시계 탈진기 조립 그림"))
    return out
