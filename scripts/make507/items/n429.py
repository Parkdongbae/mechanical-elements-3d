# 429 홀리의 이중 타원 회전 기관 — 가운데 축으로 도는 길쭉한(두 끝) 기어 둘이 서로 물려 반대로 돈다.
# 맞물린 곳의 반지름이 바뀌어 한 바퀴에 빨라졌다 느려졌다를 두 번 한다(책의 증기 피스톤 둘).
# 설계표: docs/mm507-sheets/429.md (피치 곡선 r(φ) = 2ab / ((a + b) − (a − b)·cos 2φ), a : b = 0.62 : 0.46, 이 22개, 축 거리 a + b).
# 이 곡선은 초점으로 도는 타원의 각을 두 배로 늘린 꼴이라 같은 모양 둘이 축 거리 a + b 에서 정확히 굴러 맞물린다.
# 이는 곧은 랙(압력각 20°)을 피치 곡선 위로 미끄럼 없이 굴려 깎은 모양(창성) — 같은 랙으로 깎은 두 기어는 서로 맞물린다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 429
NAME = "홀리의 이중 타원 회전 기관"

DIST = 5 * STUD                  # 축 거리 40
AR, BR = 0.62, 0.46
A = DIST * AR / (AR + BR)        # 긴 반지름 22.96
B = DIST * BR / (AR + BR)        # 짧은 반지름 17.04
NZ = 22                          # 이 수(4k + 2: 긴 끝은 골, 옆은 이 → 같은 모양 둘이 맞물림)
BL = 0.12                        # 이 두께에서 뺀 틈(한쪽)
X1, X2 = -2 * STUD, 3 * STUD     # 11칸 빔 4번·9번 구멍
# ── 받침(3D, 좌표: x 오른쪽, y 뒤(앞 = −y), z 위, 왼쪽 기어 축 = (0, ·, 0)) ──
# 틀 구멍(Studio 부품 자료 39794): 7×11 틀은 네 변의 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)으로 뚫리고 짝수 번은 옆 구멍이다.
# 그래서 긴 변이 아래로 세운 틀을 한 칸 내려(구멍 높이 z −32 ~ 16) 11칸 빔 1번·11번을 왼변·오른변 5번(z 0, 앞뒤로 뚫림)에 핀으로 단다.
# 층(y): 틀 [0, 8] → 11칸 빔 [−8, 0] → 기어 [−15.9, −8.1] → 앞 부시·12이 기어 [−23.9, −15.9]. 뒤 부시는 틀 안쪽 빈 곳 [0, 8].
import holes as H
FR_T = H.THICK
FRAME = H.Frame("frame7x11", at=(-24.0, FR_T / 2, -32.0), i="+z", j="+x")   # 아랫변 1~11번 x −24~56, 왼변·오른변 1~7번 z −32~16
BEAM_X = (-24.0, 56.0)                                   # 11칸 빔 1번·11번 = 왼변·오른변 5번
AXLE_X = (0.0, float(DIST))                              # 빔 4번·9번
Y_BEAM = (-FR_T, 0.0)
Y_GEAR = (-FR_T - 0.1 - T, -FR_T - 0.1)                  # 출력 기어(두께 7.8), 빔 앞 0.1 띄움
Y_FRONT = (Y_GEAR[0] - STUD, Y_GEAR[0])                  # 앞 부시(오른쪽) · 12이 기어 손잡이(왼쪽)
Y_REAR = (0.0, FR_T)                                     # 뒤 부시(틀 안쪽 빈 곳)
AX4 = (FR_T, FR_T - 4 * STUD)                            # 4칸 축 뒤 끝 ~ 앞 끝
FRAME_BOT = -32.0 - 4.0                                  # 틀 아랫면
FOOT_N = (2, 10)                                         # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)            # 7칸 빔(발) 끝 구멍: 앞으로 다섯 칸, 뒤로 한 칸
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)           # 발 핀(2칸): 발 빔 8 + 틀 아랫변 8
DESK = FOOT_TOP - STUD                                   # 책상 z −44


def r_of(phi):
    return 2 * A * B / ((A + B) - (A - B) * np.cos(2 * phi))


class Pitch:
    def __init__(self, n=6000):
        ph = np.linspace(0, 2 * math.pi, n, endpoint=False)
        r = r_of(ph)
        xy = np.c_[r * np.cos(ph), r * np.sin(ph)]
        c = np.vstack([xy, xy[:1]])
        seg = np.hypot(*np.diff(c, axis=0).T)
        self.s = np.concatenate([[0], np.cumsum(seg)])
        self.L = self.s[-1]
        self.c = c
        t = np.roll(xy, -1, 0) - np.roll(xy, 1, 0)
        ang = np.unwrap(np.arctan2(t[:, 1], t[:, 0]))
        self.tau = np.concatenate([ang, [ang[0] + 2 * math.pi]])

    def at(self, s):
        k, s0 = divmod(s, self.L)
        x = np.interp(s0, self.s, self.c[:, 0])
        y = np.interp(s0, self.s, self.c[:, 1])
        ta = np.interp(s0, self.s, self.tau) + 2 * math.pi * k
        return x, y, ta


@lru_cache(None)
def pitch():
    return Pitch()


def module():
    return pitch().L / NZ / math.pi


@lru_cache(None)
def gear_body():
    """피치 곡선을 이끝(+1 모듈)까지 부풀린 판에서, 피치 곡선 위를 구르는 랙의 이(골을 파는 칼)가 지난 자리를 깎는다"""
    pc = pitch()
    m = module()
    p = math.pi * m
    tn = math.tan(math.radians(20))
    blank = Polygon(pc.c[:-1]).buffer(m, 32)
    cuts = []
    v0, v1 = -1.25 * m, 1.3 * m
    half = lambda v: (p / 2 + 2 * BL) / 2 + v * tn  # noqa: E731  — 칼 이 반폭(칼 이 두께 = 골 폭 = p/2 + 틈)
    for s in np.arange(0, pc.L, p / 48):
        x, y, ta = pc.at(s)
        tx, ty = math.cos(ta), math.sin(ta)
        nx, ny = ty, -tx                            # 반시계 곡선의 바깥 법선
        k0 = math.floor((s - 3 * p) / p)
        for k in range(k0, k0 + 7):
            u = k * p - s
            if abs(u) > 2.6 * p:
                continue
            pts = [(u - half(v0), v0), (u + half(v0), v0), (u + half(v1), v1), (u - half(v1), v1)]
            cuts.append(Polygon([(x + tx * a + nx * b, y + ty * a + ny * b) for a, b in pts]))
    return blank.difference(unary_union(cuts)).buffer(0)


def gear_plan():
    return gear_body().difference(P.cross_hole())


PARTS = [
    dict(file="429-oval-gear.stl", label="길쭉한(두 끝) 기어", count=2, make=lambda: CM.layers([(gear_plan(), 0, T)]), probe=None),
]


# ── 움직임 ─────────────────────────────────────────────
@lru_cache(None)
def motion(n=3600):
    """왼쪽 기어 각 θ1(반시계, 0 = 긴 끝이 오른쪽 기어를 봄) → 오른쪽 기어 각 θ2(시계로 돎).
    맞닿는 점: 왼쪽 로컬 각 −θ1(반지름 r1), 오른쪽 로컬 각 180° − θ2. 굴림: dθ2 = −r1 / (축 거리 − r1)·dθ1"""
    th1 = np.linspace(0, 2 * math.pi, n + 1)
    r1 = r_of(-th1)
    w = -r1 / (DIST - r1)
    th2 = np.concatenate([[0.0], np.cumsum((w[1:] + w[:-1]) / 2 * np.diff(th1))]) + math.pi / 2
    return th1, th2, w


def place(g, x, ang):
    return mv(rot(g, math.degrees(ang), 0, 0), x, 0)


GUIDE = dict(
    principle="두 기어는 긴 끝이 둘인 길쭉한 모양이고 가운데 축으로 돌아요. 한쪽을 고르게 돌리면 맞물린 곳이 긴 끝일 때는 상대를 빨리, 짧은 옆일 때는 "
              "천천히 돌려요. 그래서 다른 쪽 기어는 한 바퀴에 빨라졌다 느려졌다를 두 번 해요. 책에서는 두 기어 사이로 들어온 증기가 긴 끝을 밀어 둘을 반대로 돌려요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam11", 1, "가로 빔"), ("beam7", 2, "발"), ("pin", 4, "빔 2 · 발 2"), ("axle4", 2), ("bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~7번이고 홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요(앞으로 길게).",
        "11칸 빔(자홍)을 가로로 대어 빔 1번·11번 구멍을 틀 왼변·오른변 5번 구멍(앞뒤로 뚫림)에 핀(검정)으로 달아요. 빔 구멍은 왼쪽부터 1~11번이에요.",
        "4칸 축(검정) 두 개를 뒤에서 부시 → 빔 4번 구멍, 부시 → 빔 9번 구멍으로 꽂아요. 두 축 사이는 40 mm(5칸)예요.",
        "4번 축에 길쭉한 기어를 긴 끝이 오른쪽을 보게 끼우고, 9번 축에 다른 기어를 긴 끝이 위를 보게 끼워 왼쪽 기어의 긴 끝(골)이 오른쪽 기어의 옆(이)에 물리게 해요.",
        "9번 축 앞에 부시, 4번 축 앞에 12이 기어(검정) 손잡이를 끼워요. 뒤 부시와 앞 부시(손잡이)가 축을 양쪽에서 잡아요.",
        "손잡이를 고르게 돌리며 오른쪽 기어가 빨라지고 느려지는 때를 봐요.",
    ],
    ask=["오른쪽 기어가 가장 빠를 때, 왼쪽 기어의 긴 끝은 어디를 보고 있나요?",
         "왼쪽을 한 바퀴 돌리는 동안 오른쪽은 몇 번 빨라지나요? 그래도 한 바퀴 다 돌고 나면 둘이 돈 바퀴 수가 같은 까닭은?"],
    note="같은 기어 두 개를 넓은 면을 바닥에 두고 지지대 없이 뽑아요. 이 모듈이 1.8 mm 쯤이라 0.2 mm 층이면 충분해요.",
    common=[],
    simplify=["책은 증기 기관이라 두 피스톤(기어)이 몸통 속에서 증기에 밀려 돌아요. 여기서는 증기·몸통·패킹 없이 서로 물린 두 기어의 움직임만 보여요(손잡이로 돌림).",
              f"책 설계의 비(긴 반지름 : 짧은 반지름 = 0.62 : 0.46)와 이 수 22개는 그대로 두고, 축 거리를 레고 구멍 5칸(40 mm)에 맞췄어요(긴 반지름 {A:.2f}, 짧은 반지름 {B:.2f}).",
              "판화의 긴 끝 각(약 62°)은 이런 모양의 기어에서는 나올 수 없어 설계표처럼 두 긴 끝이 나란한 자세를 기준으로 했어요.",
              "손잡이(12이 기어)와 받침(틀·빔)은 책에 없는 것을 더했어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, i, title):
    th1, th2, w = motion()
    fr, bot, left, right, top = frame(11, 7, -40 - X1, -32)
    f.lego(fr, "frame7x11", 0.3, 0.9, dash="4 2")
    g, pts = beam(11, -40 - X1, 0)
    f.lego(g, "beam11", 0.45, 0.9, dash="4 2")
    f.printed(place(gear_plan(), 0, th1[i]), 0.95)
    f.printed(place(gear_plan(), DIST, th2[i]), 0.95, "hp2")
    f.axle(0, 0, math.degrees(th1[i]), key="axle4")
    f.axle(DIST, 0, math.degrees(th2[i]), key="axle4")
    for x, a, deg in ((0, th1[i], 1), (DIST, th2[i], 1)):
        f.line(x, 0, x + (A - 4) * math.cos(a), (A - 4) * math.sin(a), "arr", m1=True)
    f.arc_arrow(0, 0, 9, 200, 280)
    f.arc_arrow(DIST, 0, 9, 340, 260)
    hole_numbers(f, pts, dy=-28.5)
    hole_numbers(f, left, dx=-7.0, dy=-1.2)
    for x in FOOT_X:
        f.lego(box(x - 3.6, DESK, x + 3.6, FOOT_TOP), "beam7", 0.4, 0.9, dash="4 2")
    Xp, _ = f.xy(DIST / 2, 0)
    f.text(Xp, f.oy + f.s * 50, title, "t", px=True)
    f.text(Xp, f.oy + f.s * 50 + 18, f"오른쪽 빠르기 = 왼쪽의 {abs(w[i]):.2f}배", "s", px=True)


def draw():
    out = []
    m = module()
    f = Fig(820, 480)
    f.text(20, 32, "429 길쭉한(두 끝) 기어 — 같은 것 2개 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(250, 230, 5.0)
    f.printed(gear_plan())
    cross_mark(f, 0, 0)
    f.polyline([tuple(q) for q in pitch().c], C["red"], 0.8, dash="3 3")
    f.dimension(-A, -B - 6, A, -B - 6, f"피치 곡선 긴 지름 {2 * A:.1f}", (0, 15))
    f.dimension(A + 5, -B, A + 5, B, f"짧은 지름 {2 * B:.1f}", (40, 4))
    f.label(A + 0.5, 0, 34, 26, "긴 끝 = 이 골", "start")
    f.label(0, B + 0.6, 12, 30, "옆 = 이", "start")
    notes(f, 400, [
        f"이 {NZ}개, 모듈 {m:.2f}(피치 곡선 둘레 {pitch().L:.1f} = {NZ} × π × 모듈). 빨간 점선 = 피치 곡선 r = 2ab / ((a + b) − (a − b)·cos 2φ).",
        f"같은 모양 둘이 축 거리 {DIST:.0f} mm(= 긴 반지름 + 짧은 반지름)에서 굴러 맞물려요. 이는 곧은 랙을 피치 곡선 위로 굴려 깎은 모양이에요.",
        "십자 구멍 = 가운데(긴 지름과 짧은 지름이 만나는 곳). 뽑기: 눕혀서, 지지대 없음.",
    ])
    out.append(f.save("429-parts.svg", "429 홀리의 이중 타원 회전 기관 부품 그림"))

    th1, th2, w = motion()
    f = Fig(860, 690)
    f.text(20, 32, "429 조립 — 앞에서 본 모습(뒤판·빔은 흐리게). 화살표 = 긴 끝 방향", "h", "start", px=True)
    i_fast = int(np.argmax(np.abs(w[:900])))
    i_slow = int(np.argmin(np.abs(w[:900])))
    f.at(120, 220, 3.3)
    _scene(f, i_fast, "왼쪽 긴 끝이 맞물림: 오른쪽 빠름")
    f.at(540, 220, 3.3)
    _scene(f, i_slow, "왼쪽 옆이 맞물림: 오른쪽 느림")
    y = notes(f, 440, [
        "층(뒤 → 앞): 뒤 부시(틀 안쪽 빈 곳) · 7×11 뒤판 → 11칸 가로 빔(1번·11번을 뒤판 왼변·오른변 5번에 핀) → 두 기어(4번·9번 구멍) → 앞 부시·12이 기어 손잡이. 발: 아랫변 2번·10번 아래 7칸 빔 둘.",
        f"왼쪽을 고르게 돌리면 오른쪽은 반대로 돌며 빠르기가 왼쪽의 {abs(w).min():.2f}배 ~ {abs(w).max():.2f}배 사이를 한 바퀴에 두 번 오가요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "길쭉한 기어", "2개", gear_plan())])
    out.append(f.save("429-assembly.svg", "429 홀리의 이중 타원 회전 기관 조립 그림"))
    return out


def check():
    g = gear_body()
    th1, th2, w = motion()
    # 굴림이 맞는지: 맞닿는 점의 오른쪽 반지름 = 축 거리 − 왼쪽 반지름
    r2 = r_of(math.pi - th2)
    roll_err = float(np.max(np.abs(r2 - (DIST - r_of(-th1)))))
    close = th2[-1] - th2[0]
    ov, dmin, dmax = 0.0, 9e9, 0.0
    for i in range(0, 1800, 3):
        a = place(g, 0, th1[i] + 0.0)
        b = place(g, DIST, th2[i])
        ov = max(ov, a.intersection(b).area)
        d = a.distance(b)
        dmin, dmax = min(dmin, d), max(dmax, d)
    # 헐거움: 오른쪽 기어를 제자리에서 돌려 본 폭(도)
    loose = []
    for i in range(0, 1800, 150):
        a = place(g, 0, th1[i])
        free = [d for d in np.arange(-3, 3.001, 0.1) if place(g, DIST, th2[i] + math.radians(d)).intersection(a).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    teeth = len(polys(g.difference(Polygon(pitch().c[:-1]).buffer(0.3))))
    m = module()
    tip = min(g.difference(Polygon(pitch().c[:-1]).buffer(0.75 * m)).geoms, key=lambda q: q.area).area if teeth else 0
    aw = np.abs(w[:-1])
    peaks = int(np.sum((aw >= np.roll(aw, 1)) & (aw > np.roll(aw, -1))))
    w_hole = g.buffer(0).exterior.distance(P.cross_hole().exterior)
    return [
        ("두 기어가 정확히 굴러 맞물림(맞닿는 점 반지름 합 = 축 거리)", roll_err < 0.02, f"어긋남 최대 {roll_err:.4f} mm (축 거리 {DIST:.0f})"),
        ("왼쪽 한 바퀴 → 오른쪽 반대로 한 바퀴", abs(abs(close) - 2 * math.pi) < 1e-3, f"오른쪽 {math.degrees(close):.2f}°"),
        ("반 바퀴(두 끝이 같아 나머지 반도 같음, 600 자세) 겹침 없음", ov < 1e-4, f"겹친 넓이 최대 {ov:.5f} mm²"),
        ("가장 가까운 거리(물림 틈)", 0.03 <= dmin and dmax <= 0.6, f"{dmin:.3f}~{dmax:.3f} mm"),
        ("늘 물려 있음(헐거움)", min(loose) >= 0 and max(loose) < 5, f"오른쪽 기어 헐거움 {min(loose):.1f}~{max(loose):.1f}°"),
        ("빠르기 비 바뀜(가장 느림 ~ 가장 빠름)", abs(abs(w).min() - B / A) < 0.01 and abs(abs(w).max() - A / B) < 0.01,
         f"{abs(w).min():.3f} ~ {abs(w).max():.3f} 배(= 짧은 / 긴 반지름 {B / A:.3f} ~ {A / B:.3f}), 한 바퀴에 빨라짐 {peaks}번"),
        ("이 수 / 이끝이 남음", teeth == NZ and tip > 0.3, f"{teeth}개, 가장 작은 이끝 조각 {tip:.2f} mm²"),
        ("살 두께: 십자 구멍 둘레", w_hole >= 2.0, f"{w_hole:.2f} mm (모듈 {m:.2f})"),
    ] + rows3d()


# ═════════════ 3D: 틀 구멍 방향·겹침·축 길이·발 ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return ([("11칸 빔 1번 핀", ("왼변", 5), "y"), ("11칸 빔 11번 핀", ("오른변", 5), "y")] +
            [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def gear_at(x, ang):
    """출력 기어(조립 자리): 평면 모양(u, v) → (x + u, ·, v), 두께 w → y = Y_GEAR[1] − w (돌림이라 거울 아님)"""
    m = CM.layers([(place(gear_plan(), 0, ang), 0, T)])
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (x, Y_GEAR[1], 0.0)))


def solids3d(i):
    import solids as SD
    th1, th2, w = motion()
    out = [("틀", SD.frame(FRAME))]
    bm = SD.box((BEAM_X[0] - 3.6, Y_BEAM[0], -3.6), (BEAM_X[1] + 3.6, Y_BEAM[1], 3.6))
    for k in range(11):
        x = BEAM_X[0] + STUD * k
        bm = bm - SD.cylinder((x, Y_BEAM[0] - 1, 0), (x, Y_BEAM[1] + 1, 0), 2.45)
    out.append(("11칸 빔", bm))
    for x in BEAM_X:
        out.append((f"빔 핀 x{x:.0f}", SD.cylinder((x, -FR_T + 0.1, 0), (x, FR_T - 0.1, 0), 2.4)))
    for x in AXLE_X:
        out.append((f"4칸 축 x{x:.0f}", SD.axle((x, AX4[0], 0), (x, AX4[1], 0))))
        out.append((f"뒤 부시 x{x:.0f}", SD.tube((x, Y_REAR[0], 0), (x, Y_REAR[1], 0), 3.6)))
    out.append(("12이 기어 손잡이", SD.tube((AXLE_X[0], Y_FRONT[0], 0), (AXLE_X[0], Y_FRONT[1], 0), 12 / 2 - 1.25)))
    out.append(("앞 부시", SD.tube((AXLE_X[1], Y_FRONT[0], 0), (AXLE_X[1], Y_FRONT[1], 0), 3.6)))
    out.append(("왼쪽 기어", gear_at(AXLE_X[0], th1[i])))
    out.append(("오른쪽 기어", gear_at(AXLE_X[1], th2[i])))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0] + 0.1), (x, FOOT_YC, FOOT_PIN[1] - 0.1), 2.4)))
        fb = SD.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            fb = fb - SD.cylinder((x, y, DESK - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", fb))
    return out


# 축이 기어의 십자 구멍을 지나는 짝(십자 구멍 모서리를 원기둥 축이 스침), 두 기어의 이 물림(2D 검사로 따로 봄)
ALLOW3D = {("4칸 축 x0", "왼쪽 기어"), ("4칸 축 x40", "오른쪽 기어"), ("왼쪽 기어", "오른쪽 기어")}


def overlaps3d():
    import solids as SD
    th1, th2, w = motion()
    bad, worst, n = [], 0.0, 0
    for i in (0, 450, 900, 1350):
        sol = solids3d(i)
        for a in range(len(sol)):
            for b in range(a + 1, len(sol)):
                if (sol[a][0], sol[b][0]) in ALLOW3D:
                    continue
                v, hit = SD.overlap(sol[a][1], sol[b][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{sol[a][0]}↔{sol[b][0]} {v:.2f} mm³ (자세 {i})")
    return bad, worst, n


def rows3d():
    bad, worst, n = overlaps3d()
    stack = (Y_REAR[1] - Y_REAR[0]) + (Y_BEAM[1] - Y_BEAM[0]) + 0.1 + T + (Y_FRONT[1] - Y_FRONT[0])
    ax_ok = abs((AX4[0] - AX4[1]) - 4 * STUD) < 1e-9 and AX4[0] <= Y_REAR[1] + 1e-9 and AX4[1] >= Y_FRONT[0] - 0.5
    tip = A + module()
    low = -tip - DESK
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    pin_len = FOOT_PIN[1] - FOOT_PIN[0]
    return [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만, 발 핀은 아랫변 위아래 옆 구멍에(holes.py)
        ("틀·빔·핀·축·부시·기어·발끼리 겹치지 않음(입체, 네 자세)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("4칸 축: 뒤 부시 + 빔 + 기어 + 앞 부시(손잡이) — 양쪽에서 잡힘", ax_ok and stack <= 4 * STUD + 1e-9,
         f"쌓은 두께 {stack:.1f} ≤ 32, 축 y {AX4[0]:.0f} ~ {AX4[1]:.0f}, 축 앞 끝이 앞 부시·손잡이 앞면보다 {Y_FRONT[0] - AX4[1]:.1f} mm 나옴"),
        ("뒤 부시가 틀 안쪽 빈 곳에 듦(틀 테에 안 닿음)", AXLE_X[0] - 3.6 >= BEAM_X[0] + 4.0 + 1.0 and AXLE_X[1] + 3.6 <= BEAM_X[1] - 4.0 - 1.0,
         f"틀 테 안쪽 x {BEAM_X[0] + 4:.0f} ~ {BEAM_X[1] - 4:.0f}, 부시 x {AXLE_X[0] - 3.6:.1f} ~ {AXLE_X[1] + 3.6:.1f}"),
        ("발 핀 길이 = 발 빔 + 틀 아랫변", abs(pin_len - 2 * STUD) < 1e-9, f"2칸 핀 {pin_len:.0f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= Y_FRONT[0] - 8 and f1 >= FR_T + 2 and FOOT_X[1] - FOOT_X[0] >= 6 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 부품 {Y_FRONT[0]:.1f}, 틀 뒷면 {FR_T:.0f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
        ("기어가 책상·발에 안 닿음", low >= 5.0, f"기어 이끝 가장 낮은 곳 z {-tip:.1f}, 책상 z {DESK:.0f} (틈 {low:.1f}), 발 윗면 z {FOOT_TOP:.0f}"),
    ]
