"""Build the two flowers using the Siwar specimen galleries as visual references.

Coordinates are Z-up, in relative plant units. The dictionary's featured plant
sets the habit; the other photographs supply the detail of each organ. Unknown
reverse surfaces are modelled, so both meshes are approximate.
"""
import json
import math
import random
from pathlib import Path

from meshkit import Mesh, rgb


TAU = math.tau
UP = (0, 0, 1)
ORIGIN = (0, 0, 0)
MODELS = Path(__file__).resolve().parents[2] / 'public' / 'plant-view' / 'models'


# A small grid of colour measurements from the official close-ups is baked into
# vertex colours. The viewer never needs a separate texture or a network request.
REFERENCE = json.loads(Path(__file__).with_name('flower-reference-colours.json').read_text())


def colour_grid(rows):
    return [[tuple(bytes.fromhex(row[col:col + 6])) for col in range(0, len(row), 6)] for row in rows]


PETAL_COLOURS = [colour_grid(grid) for grid in REFERENCE['petals']]
CALYX_COLOURS = colour_grid(REFERENCE['calyx'])
BRACT_COLOURS = colour_grid(REFERENCE['bract'])


def sampled(grid, u, v):
    x = min(1, max(0, u)) * (len(grid[0]) - 1)
    y = min(1, max(0, v)) * (len(grid) - 1)
    left, top = int(x), int(y)
    right, bottom = min(left + 1, len(grid[0]) - 1), min(top + 1, len(grid) - 1)
    lo = mix(grid[top][left], grid[top][right], x - left)
    hi = mix(grid[bottom][left], grid[bottom][right], x - left)
    return mix(lo, hi, y - top)


def plus(a, b):
    return tuple(x + y for x, y in zip(a, b))


def times(v, factor):
    return tuple(x * factor for x in v)


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def unit(v):
    return times(v, 1 / math.sqrt(sum(x * x for x in v)))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])


def frame(direction):
    axis = unit(direction)
    reference = (0, 1, 0) if abs(axis[2]) > .93 else UP
    right = unit(cross(reference, axis))
    return axis, right, cross(axis, right)


def local(origin, axes, height, radius = 0, angle = 0):
    along, right, across = axes
    x, y = radius * math.cos(angle), radius * math.sin(angle)
    return tuple(p + h * height + r * x + a * y for p, h, r, a in zip(origin, along, right, across))


def polar(angle, radius, z):
    return (radius * math.cos(angle), radius * math.sin(angle), z)


def shade(color, amount):
    return tuple(c + amount for c in color)


def ring_faces(count, bands):
    return [(i * count + j, i * count + (j + 1) % count,
             (i + 1) * count + (j + 1) % count, (i + 1) * count + j)
            for i in range(bands) for j in range(count)]


def strip_faces(rows, cols):
    return [(i * cols + j, i * cols + j + 1, (i + 1) * cols + j + 1, (i + 1) * cols + j)
            for i in range(rows - 1) for j in range(cols - 1)]


def caudex(m):
    # Only the visible grey-brown shoulder is above ground in the featured specimen.
    profile = [(0, .218), (.035, .252), (.09, .281), (.17, .291), (.23, .270), (.30, .236),
               (.36, .199), (.42, .151), (.475, .097), (.52, .035)]
    roots = [(-.34, .096, .26), (.81, .075, .37), (1.78, .110, .36), (3.06, .077, .31), (4.18, .097, .26), (5.20, .083, .35)]
    sides, bands = 80, 32
    vertices, colors = [], []
    for i in range(bands):
        z = .52 * i / (bands - 1)
        j = next(j for j in range(1, len(profile)) if profile[j][0] + 1e-8 >= z)
        z0, w0 = profile[j - 1]
        z1, w1 = profile[j]
        radius = w0 + (w1 - w0) * (z - z0) / (z1 - z0)
        for j in range(sides):
            a = TAU * j / sides
            ridges = 0
            for az, reach, spread in roots:
                delta = math.atan2(math.sin(a - az - .5 * z), math.cos(a - az - .5 * z))
                ridges += reach * math.exp(-.5 * (delta / spread)**2 - z / .20)
            furrow = math.sin(13 * a + 4 * z + .8 * math.sin(4 * a + 3 * z)) + .4 * math.sin(24 * a - 8 * z)
            r = radius * (1 + .077 * math.sin(3 * a + z) + .029 * math.cos(7 * a + 3 * z)) + ridges + .002 * furrow
            vertices.append((-.04 * math.sin(7 * z) + r * math.cos(a), .015 * math.sin(7 * z) + .90 * r * math.sin(a), .83 * z - .013 * math.cos(3 * a) * math.exp(-z / .035)))
            grain = 4 * furrow + 4.5 * math.sin(15 * a + 49 * z) * math.sin(8 * a - 16 * z) + 3.5 * math.sin(25 * a - 112 * z)
            colors.append(shade((138, 128, 110), grain - 21 * math.exp(-z / .085)))
    m.surface(vertices, ring_faces(sides, bands - 1), colors)
    m.surface([ORIGIN] + vertices[:sides], [(0, 1 + (j + 1) % sides, 1 + j) for j in range(sides)], '#736958')
    cap = tuple(sum(v[k] for v in vertices[-sides:]) / sides for k in range(3))
    m.surface([cap] + vertices[-sides:], [(0, 1 + j, 1 + (j + 1) % sides) for j in range(sides)], '#89806e')


def bark_branch(m, knots, radii, rng, sides = 11):
    """Tapered Catmull-Rom branch, with shallow, interrupted leaf-scar bands."""
    points, wide = [], []
    for i in range(len(knots) - 1):
        a, b, c, d = knots[max(i - 1, 0)], knots[i], knots[i + 1], knots[min(i + 2, len(knots) - 1)]
        for t in (0, .25, .5, .75):
            points.append(tuple(.5 * (2 * q + (-p + r) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (-p + 3 * q - 3 * r + s) * t**3)
                                for p, q, r, s in zip(a, b, c, d)))
            wide.append(radii[i] * (1 - t) + radii[i + 1] * t)
    points.append(knots[-1])
    wide.append(radii[-1])
    vertices, colors, bases = [], [], []
    previous_side = None
    phase = rng.uniform(0, TAU)
    for i, p in enumerate(points):
        direction = tuple(y - x for x, y in zip(points[max(0, i - 1)], points[min(i + 1, len(points) - 1)]))
        axis = unit(direction)
        if previous_side is None:
            _, side, across = frame(direction)
        else:
            projection = sum(x * y for x, y in zip(axis, previous_side))
            side = unit(plus(previous_side, times(axis, -projection)))
            across = cross(axis, side)
        axes = axis, side, across
        previous_side = side
        bases.append(axes)
        for j in range(sides):
            a = TAU * j / sides
            r = wide[i] * (1 + .042 * math.cos(3 * a + phase) + .023 * math.sin(a * 5 + i * .1))
            vertices.append(local(p, axes, 0, r, a))
            pale = 5 * math.sin(a * 3 + phase) + 4 * math.cos(i * 1.4 + math.sin(a)) + 2 * math.sin(a * 5 - i * .9)
            colors.append(shade((112, 102, 87), pale + 10 * i / len(points)))
    m.surface(vertices, ring_faces(sides, len(points) - 1), colors)
    for i in range(2, len(points) - 1, 2):
        # Narrow bark crescents denote the scars of shed leaves on the sparsely foliated wood.
        p, axes, r = points[i], bases[i], wide[i]
        phase += 2.37
        verts, tones = [], []
        for j in range(7):
            t = j / 6
            a = phase + (t - .5) * 2.9
            outer = r * (1.015 + .07 * math.sin(t * math.pi))
            h = r * (.12 * math.sin(2 * math.pi * t) - .18 * math.sin(math.pi * t))
            for d, color in ((-.038, '#74695a'), (.036, '#b1a58e'), (.089, '#a3967f')):
                verts.append(local(p, axes, h + d * r, outer, a))
                tones.append(color)
        m.surface(verts, strip_faces(7, 3), tones)


def adenium_leaf(m, base, angle, length, width, tilt, young, rng):
    # Blunt, thick blades with a pale underside, a visibly rolled rim and a continuous midrib.
    direction, side, normal = frame(polar(angle, 1, tilt))
    roll = rng.uniform(-.66, .66)
    side, normal = (plus(times(side, math.cos(roll)), times(normal, math.sin(roll))),
                    plus(times(normal, math.cos(roll)), times(side, -math.sin(roll))))
    top_color = rgb(rng.choice(['#39733e', '#31663a', '#305f35', '#395e36', '#528043', '#386945']))
    if young:
        top_color = rgb(rng.choice(['#85a840', '#7ba248', '#90b846', '#749c3c']))
    bottom_color = rgb(rng.choice(['#83996a', '#839b62', '#8da168', '#7f9b64']))
    rows = [(0, .035), (.12, .19), (.28, .45), (.45, .71), (.60, .91), (.72, 1), (.84, .96), (.93, .74), (.982, .40), (1, .025)]
    across = [-1, -.47, 0, .47, 1]
    vertices, top, lower = [], [], []
    centerline = []
    curl, tip_turn = rng.uniform(.60, .95), rng.uniform(.017, .075)
    tilt_bias = 1 if rng.random() > .5 else -1
    for t, fullness in rows:
        turn = tilt_bias * tip_turn * (t * t + .25 * math.sin(t * math.pi)) * length
        arch = .095 * length * math.sin(t * math.pi) - .12 * length * t * t
        center = plus(plus(base, times(direction, length * t)), plus(times(normal, arch), times(side, turn)))
        centerline.append(center)
        for x in across:
            wave = math.sin(t * math.pi * 2.15 + tilt_bias * x)
            cupping = (abs(x)**1.9) * width * fullness * (.15 + curl * t * .18 + wave * .035)
            twist = tilt_bias * x * .16 * t * t * width
            p = plus(plus(center, times(side, x * width * .5 * fullness)), times(normal, cupping + twist))
            vertices.append(p)
            edge = max(0, (abs(x) - .60) / .40)
            top.append(shade(top_color, 8 * t - 6 * (1 - abs(x)) * math.sin(math.pi * t) + 7 * edge))
            lower.append(shade(bottom_color, 8 * abs(x) - 6 * (1 - t)))
    # Both skins use the same diagonal on each curved quad. Opposing diagonals
    # can cross on tightly rolled leaves, making speckles when the plant turns.
    quads = strip_faces(len(rows), len(across))
    faces = [tri for a, b, c, d in quads for tri in ((a, b, c), (a, c, d))]
    n = len(vertices)
    bottom = [plus(p, times(normal, -.015 * width)) for p in vertices]
    edge = [i * 5 for i in range(len(rows))] + [i * 5 + 4 for i in reversed(range(len(rows)))]
    rim_faces = [(i, j, n + j, n + i) for i, j in zip(edge, edge[1:] + edge[:1])]
    m.surface(vertices + bottom, faces + [tuple(n + x for x in reversed(f)) for f in faces] + rim_faces, top + lower)
    vein, shades = [], []
    for (t, _), p in zip(rows, centerline):
        w = width * (.010 + .017 * (1 - t))
        p = plus(p, times(normal, .005 * width))
        vein.extend([plus(p, times(side, -w)), plus(p, times(side, w))])
        shades.extend([mix(top_color, rgb('#b6c991'), .44 * (1 - t * .8))] * 2)
    m.surface(vein, strip_faces(len(rows), 2), shades)


def rose_bud(m, base, direction, length):
    axes = frame(direction)
    rings = [(0, .052, '#8e8965'), (.18, .11, '#a49a74'), (.43, .14, '#c58691'), (.65, .205, '#c9648e'),
           (.82, .14, '#be4d7c'), (.92, .09, '#b54a77'), (1, .012, '#a8446e')]
    vertices, colors = [], []
    for t, w, c in rings:
        for j in range(12):
            a = TAU * j / 12
            seam = (1 + math.cos(3 * a + 4 * t)) * .5
            vertices.append(local(base, axes, t * length, length * w * (1 - .11 * seam), a))
            colors.append(shade(rgb(c), 6 - 16 * seam))
    m.surface(vertices, ring_faces(12, len(rings) - 1), colors)


def desert_rose(m, base, direction, radius, rng):
    """The featured flower and the second gallery photograph share a rose-pink five-lobed limb."""
    axes = frame(direction)
    def at(h, rad, angle):
        return local(base, axes, h * radius, rad * radius, angle)
    # The exterior of the long fused tube and its recessed, golden striped inner throat.
    bands = [(0, .065, '#9e967c'), (.17, .11, '#b49881'), (.44, .14, '#ba8a84'), (.69, .22, '#cc907f'),
           (.82, .28, '#e4abab'), (.78, .235, '#ebbd92'), (.65, .196, '#d99c63'), (.48, .146, '#bb793f'), (.40, .120, '#8b532f')]
    vertices, colors = [], []
    for idx, (h, w, col) in enumerate(bands):
        for j in range(45):
            a = TAU * j / 45
            ridge = max(0, math.cos(10 * a + .25 * math.sin(5 * a)))**3
            vertices.append(at(h, w * (1 + .025 * math.cos(5 * a)), a))
            color = rgb(col)
            if idx > 4:
                color = mix(color, rgb('#995933'), .38 * ridge)
            colors.append(shade(color, -14 * ridge if idx > 4 else 4 * math.cos(5 * a)))
    m.surface(vertices, ring_faces(45, len(bands) - 1), colors)
    disk = [at(.393, 0, 0)] + [at(.401, .119, TAU * j / 20) for j in range(20)]
    m.surface(disk, [(0, 1 + j, 1 + (j + 1) % 20) for j in range(20)], '#805c3c')
    for k in range(5):
        a = TAU * k / 5
        m.surface([at(.01, .064, a), at(.12, .11, a - .29), at(.15, .14, a), at(.12, .11, a + .29), at(.26, .145, a + .13)],
                  [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3)], ['#687b49', '#7c895a', '#8b955c', '#7f8d58', '#9e9e72'])

    # Each petal has its own rounded, slightly folded blade. The paddles flare from the narrow tube.
    rows = [(0, .228, .165), (.09, .32, .245), (.22, .465, .326), (.39, .637, .396), (.56, .803, .425),
          (.71, .952, .405), (.83, 1.04, .342), (.93, 1.096, .239), (.985, 1.12, .116), (1, 1.12, .015)]
    xs = [-1, -.77, -.5, -.25, 0, .25, .5, .77, 1]
    phase = rng.uniform(0, TAU)
    for k in range(5):
        a = phase + TAU * k / 5
        petal_tint = rng.uniform(-4, 4)
        curl = rng.uniform(.095, .178)
        length = rng.uniform(.96, 1.025)
        vertices, colors = [], []
        for t, dist, half in rows:
            for x in xs:
                tangential = half * x + .08 * t * t - .032 * t
                depth = dist * length - .060 * x * x * t + .014 * math.sin(5 * t + 2 * x + k) * t
                d = math.hypot(depth, tangential)
                direction = a + math.atan2(tangential, depth)
                level = .81 + .23 * math.sin(t * math.pi * .8) + .08 * t
                level += curl * x * x * t - .105 * x * t + .042 * math.sin(7 * t + x * 2.8 + k) * t - .07 * t**5
                level += .032 * math.sin(16 * t + 4 * x + k) * abs(x)**3 * t * t
                vertices.append(at(level, d, direction))
                center = mix(rgb('#efb6ae'), rgb('#e991b3'), min(1, t * 5))
                # Slightly deepened margins and five very fine veins leading into the warm throat.
                edge = (abs(x)**4 * .88 + .26 * t**4) * t
                veins = (.5 + .5 * math.cos(15 * x + .4 * math.sin(4 * t)))**8
                base_tone = mix(center, rgb('#c86291'), min(1, edge * .85))
                measured = sampled(PETAL_COLOURS[k], (x + 1) / 2, t)
                pigment = mix(base_tone, measured, .74 if t > .14 else .40)
                colors.append(shade(pigment, petal_tint - 7 * veins * (1 - t) + 3 * math.sin(5 * t + k)))
        m.surface(vertices, strip_faces(len(rows), len(xs)), colors)
    # A set of thin, recurved anther appendages just inside the throat.
    for k in range(5):
        a = phase + TAU * k / 5
        path = [at(.48, .11, a), at(.60, .135, a + .08), at(.69, .095, a + .22), at(.75, .045, a + .14)]
        m.tube(path, [.006 * radius, .0064 * radius, .005 * radius, .002 * radius], '#a47b4b', sides = 4)


def rosette(m, tip, angle, size, rng, flower = False):
    leaves = rng.choice([5, 6, 7, 8])
    phase = rng.uniform(0, TAU)
    for j in range(leaves):
        a = phase + j * 2.398 + rng.uniform(-.27, .27)
        young = j >= leaves - 2
        base = plus(tip, polar(a, .006 * size, (-.028 + .0044 * j) * size))
        length = rng.uniform(.146, .216) * size * (.73 if young else 1)
        width = length * rng.uniform(.43, .55)
        tilt = rng.uniform(.72, 1.8) if young else rng.uniform(-.22, 1.03)
        adenium_leaf(m, base, a, length, width, tilt, young, rng)
    if flower:
        heading = -1.95
        pedicel = plus(tip, polar(heading, .075, .033))
        m.tube([tip, pedicel], [.007, .0046], '#7b8758', sides = 6)
        desert_rose(m, pedicel, polar(heading, 1, .42), .080, rng)
        bud = plus(tip, polar(heading - .65, .026, .030))
        rose_bud(m, bud, polar(heading - .90, .42, .93), .100)


def adenium():
    rng = random.Random(87151)
    m = Mesh()
    caudex(m)
    # The photographed plant has spreading, crooked branches. Its single flower sits low at front left.
    limbs = [(-145, .79, .44), (-96, .50, .67), (-38, .66, .62), (4, .95, .52), (23, .68, .72),
           (66, .60, .81), (101, .39, .91), (148, .48, .74), (177, .59, .61), (-9, .34, .86)]
    for i, (degrees, reach, height) in enumerate(limbs):
        a = math.radians(degrees)
        z0 = rng.uniform(.21, .32)
        bend = rng.uniform(-.36, .33)
        root = polar(a, .085, z0)
        first = polar(a - .20, reach * .26, z0 + (height - z0) * .37)
        elbow = polar(a + bend, reach * .46, z0 + (height - z0) * .54)
        branch = polar(a + bend * .36, reach * .69, z0 + (height - z0) * .70)
        neck = polar(a - .05, reach * .86, z0 + (height - z0) * .83)
        tip = polar(a, reach, height)
        thick = rng.uniform(.040, .059)
        bark_branch(m, [root, first, elbow, branch, neck, tip], [thick, thick * .85, thick * .63, .023, .014, .009], rng)
        rosette(m, tip, a, rng.uniform(.92, 1.15), rng, flower = i == 0)
        for j in range(2 if i in (1, 2, 3, 4, 5, 6, 7, 8) else 1):
            node = branch if j == 0 else elbow
            turn = (.86 + j * .22) * (-1 if (i + j) % 2 else 1)
            aa = a + turn
            h = rng.uniform(.075, .18)
            v = rng.uniform(.12, .22)
            joint = plus(node, polar(aa - .13, v * .48, h * .34))
            end = plus(node, polar(aa, v, h))
            bark_branch(m, [node, joint, end], [.023, .013, .008], rng, sides = 9)
            rosette(m, end, aa, rng.uniform(.85, 1.05), rng)
        if i in (0, 1, 3, 4, 5, 6, 7, 8, 9):
            end = plus(first, polar(a - .8, .17, rng.uniform(.14, .21)))
            bark_branch(m, [first, mix(first, end, .51), end], [.026, .018, .010], rng, sides = 8)
            rosette(m, end, a - 1, rng.uniform(.80, .94), rng)
    # Low outer shoots break the dark lower outline, as on the side lit by the sun in image one.
    for a, h, r in [(-.78, .25, .62), (-1.56, .23, .43), (-2.65, .29, .41)]:
        root = polar(a, .12, .21)
        elbow = polar(a + .17, r * .56, .28)
        end = polar(a, r, h)
        bark_branch(m, [root, elbow, end], [.030, .018, .009], rng, sides = 9)
        rosette(m, end, a, 1, rng)
    return m


def lavender_leaf(m, base, angle, length, width, slope, rng):
    direction, side, normal = frame(polar(angle, 1, slope))
    tone = rgb(rng.choice(['#6d845c', '#7a925e', '#638258', '#728761', '#758b61', '#7f966d']))
    vertices, colors = [], []
    teeth = rng.choice([4, 5])
    count = teeth * 2 + 3
    tilt = rng.uniform(-.29, .29)
    for i in range(count):
        t = i / (count - 1)
        center = plus(plus(base, times(direction, length * t)), times(normal, length * (.07 * math.sin(math.pi * t) - .05 * t * t)))
        fullness = math.sin(t * math.pi)**.64
        recess = .74 if i % 2 else 1
        for x in [-1, 0, 1]:
            p = plus(center, times(side, x * .5 * width * (.018 + fullness * recess)))
            if x and i % 2 == 0:
                p = plus(p, times(direction, -length * .018 * fullness))
            p = plus(p, times(normal, (abs(x) * -.10 + x * tilt * t) * width * fullness))
            vertices.append(p)
            colors.append(shade(tone, (9 + 2 * math.sin(t * 8 + angle)) if not x else -1 + 4 * t))
    m.surface(vertices, strip_faces(count, 3), colors)


def foliage(m, start, end, outward, rng, pairs):
    phase = outward + rng.uniform(-.7, .7)
    for i in range(pairs):
        t = (i + .38) / pairs
        node = mix(start, end, t)
        length = rng.uniform(.082, .125) * (1.13 - .20 * t)
        width = length * rng.uniform(.105, .160)
        angle = phase + i * math.pi / 2 + rng.uniform(-.13, .13)
        for heading in [angle, angle + math.pi]:
            lavender_leaf(m, node, heading, length, width, rng.uniform(.24, 1.35), rng)


def lavender_calyx(m, base, direction, length, width, rng):
    """Short velvety violet-grey calyx, with a five-toothed rim and a recessed mouth."""
    axes = frame(direction)
    phase = rng.uniform(0, TAU)
    body = rgb(rng.choice(['#706573', '#736772', '#615a65', '#716975', '#81727e', '#6b6071']))
    patch = rng.random()
    vertices, colors = [], []
    sides = 6
    rings = [(0, .49, -9), (.53, 1, -4), (1, .83, 23), (.84, .45, 0)]
    for row, (h, w, tint) in enumerate(rings):
        for j in range(sides):
            a = TAU * j / sides
            ridge = math.cos(4 * a + phase)
            h1 = h + (.052 * ridge if row == 2 else 0)
            vertices.append(local(base, axes, length * h1, width * w * (1 + .115 * ridge), a))
            measured = sampled(CALYX_COLOURS, (patch + j / sides) % 1, (patch * .78 + row * .22) % 1)
            colors.append(shade(mix(body, measured, .67), tint + 8 * ridge + 4 * math.sin(3 * a + 1.3 * row)))
    # The closed dark centre shares its rim vertices with the calyx.
    opening = len(vertices)
    inner = opening - sides
    vertices.append(local(base, axes, length * .79))
    colors.append('#4c4252')
    cap = [(inner + j, inner + (j + 1) % sides, opening) for j in range(sides)]
    m.surface(vertices, ring_faces(sides, len(rings) - 1) + cap, colors)
    # Thin grey cilia soften the cup margin at close range, as in the dictionary macro.
    for j in range(2 if int(phase * 9) % 4 == 0 else 1):
        a = phase + j * 2.53
        m.surface([local(base, axes, .88 * length, .89 * width, a - .05),
                   local(base, axes, .91 * length, .92 * width, a + .05),
                   local(base, axes, 1.045 * length, 1.17 * width, a + .035)],
                  [(0, 1, 2)], [rgb('#807781'), rgb('#8e858d'), rgb('#b6abb6')])
    return local(base, axes, length * .99)


def lilac_floret(m, base, direction, width, rng):
    axes = frame(direction)
    tint = rng.choice(['#ddcced', '#d1bde7', '#dac6ec', '#e4d5ee', '#cbb7e2'])
    throat = local(base, axes, width * .55)
    phase = rng.uniform(0, TAU)
    # Unequal lobes split the upper and three-part lower lip of the tiny pale flowers.
    for j, size in enumerate((.62, .68, .91, 1.03, .87)):
        a = phase + TAU * j / 5
        vertices = [local(base, axes, .13 * width, .13 * width, a),
                  local(throat, axes, .07 * width, size * .66 * width, a - .28),
                  local(throat, axes, .09 * width, size * .66 * width, a + .28),
                  local(throat, axes, .18 * width, size * .90 * width, a - .23),
                  local(throat, axes, .22 * width, size * .98 * width, a),
                  local(throat, axes, .13 * width, size * .91 * width, a + .23)]
        m.surface(vertices, [(0, 1, 2), (1, 3, 4, 2), (2, 4, 5)], ['#ac98c3', tint, tint, tint, '#e6dbef', tint])


def lavender_spike(m, base, direction, length, radius, rng):
    axes = frame(direction)
    phase = rng.uniform(0, TAU)
    def at(h, rad, angle):
        return local(base, axes, h * length, rad * radius, angle)
    rows = [(0, .15, '#8e8c7e'), (.045, .52, '#77746e'), (.15, .82, '#625c67'),
          (.39, .90, '#635865'), (.58, .80, '#776578'), (.76, .62, '#786381'), (.88, .24, '#796381')]
    verts, colors = [], []
    for i, (h, w, tone) in enumerate(rows):
        for j in range(12):
            a = TAU * j / 12
            verts.append(at(h, w * (1 + .064 * math.sin(3 * a + i)), a))
            colors.append(shade(rgb(tone), 5 * math.sin(4 * a + i * 1.59)))
    m.surface(verts, ring_faces(12, len(rows) - 1), colors)
    for ring in range(4):
        h = .045 + .148 * ring
        reach = .58 + .31 * math.sin(math.pi * (h + .09))
        for j in range(4):
            a = phase + TAU * j / 4 + ring * .80 + rng.uniform(-.12, .12)
            x = at(h, reach * .75, a)
            outward = unit(plus(times(axes[0], .91), plus(times(axes[1], math.cos(a) * .42), times(axes[2], math.sin(a) * .42))))
            opening = lavender_calyx(m, x, outward, rng.uniform(.175, .225) * length, radius * rng.uniform(.27, .40), rng)
            if (j + ring * 2) % 5 == 1:
                lilac_floret(m, opening, outward, radius * rng.uniform(.43, .64), rng)

    # Multiple cupped violet bracts form the visibly folded crown in the macro photograph.
    for j in range(5):
        a = phase + j * TAU / 5 + rng.uniform(-.21, .16)
        tall = rng.uniform(.92, 1.08)
        w = rng.uniform(.48, .65)
        levels = [(.59, .49, .04), (.69, .68, w * .65), (.80, .76, w), (.89, .71, w * .79), (tall, .42 + rng.random() * .21, .015)]
        vertices, tones = [], []
        mid_tone = rgb(rng.choice(['#8963aa', '#8765ad', '#835ca4', '#9270b1', '#795799']))
        for i, (h, rad, width) in enumerate(levels):
            for x in [-1, 0, 1]:
                vertices.append(at(h + (i * .007 if x else 0), rad * (1 - .17 * abs(x)), a + x * width))
                measured = sampled(BRACT_COLOURS, (x + 1) / 2, 1 - i / (len(levels) - 1))
                tones.append(shade(mix(mid_tone, measured, .57), 13 if x == 1 else (-5 if x == - 1 else 5)))
        m.surface(vertices, strip_faces(len(levels), 3), tones)


def lavender():
    rng = random.Random(75389)
    m = Mesh()
    m.tube([ORIGIN, (.003, .002, .04), (-.011, .006, .105), (.010, .015, .16)],
           [.047, .043, .031, .016], '#887c67', sides = 9)
    # A crowded grey-green mound with pale, bare flower stalks rising well above the foliage.
    for i in range(16):
        a = i * TAU / 16 + rng.uniform(-.15, .15)
        reach = rng.uniform(.23, .47)
        start = polar(a, rng.uniform(.012, .046), rng.uniform(.010, .060))
        fork = polar(a - .15, reach * .46, rng.uniform(.085, .185))
        leafy = polar(a + .04, reach * .79, rng.uniform(.27, .38))
        tip = polar(a + .12, reach * .95, leafy[2] + rng.uniform(.08, .17))
        m.tube([start, fork, leafy, tip], [.017, .012, .007, .0042], rng.choice(['#928475', '#8e8271', '#918570']), sides = 6)
        foliage(m, fork, leafy, a, rng, 4)
        foliage(m, leafy, tip, a + .6, rng, 4)
        for j in range(2):
            node = mix(fork, leafy, rng.uniform(.08, .60))
            heading = a + (-.84 if j == 0 else .81) + rng.uniform(-.35, .35)
            offshoot = plus(node, polar(heading, rng.uniform(.105, .19), rng.uniform(.070, .15)))
            m.tube([node, offshoot], [.006, .0029], '#83906e', sides = 5)
            foliage(m, node, offshoot, heading, rng, 4)
        for j in range(2):
            node = tip if j == 0 else mix(leafy, tip, rng.uniform(.03, .48))
            heading = a + (rng.uniform(-.4, .4) if j == 0 else -1.18)
            lean = rng.uniform(.10, .48)
            length = rng.uniform(.23, .42) * (1 if j == 0 else .86)
            root = plus(node, polar(heading, rng.uniform(.038, .073), rng.uniform(.050, .11)))
            m.tube([node, root], [.0055, .0038], '#879372', sides = 5)
            foliage(m, node, root, heading, rng, 2)
            high = plus(root, polar(heading, length * lean, length))
            middle = plus(root, polar(heading - .09, length * lean * .53, length * .53))
            m.tube([root, middle, high], [.0038, .0035, .0033], rng.choice(['#b0ac9e', '#aca997', '#aea897']), sides = 6)
            spike = rng.uniform(.084, .118)
            lavender_spike(m, high, polar(heading + .17, lean + .05, 1), spike, spike * rng.uniform(.124, .158), rng)
    for i in range(6):
        a = i * TAU / 6 + .35
        below = polar(a, .038, .085)
        leafy = polar(a + .21, rng.uniform(.108, .18), rng.uniform(.43, .58))
        m.tube([below, leafy], [.011, .004], '#7e8c70', sides = 6)
        foliage(m, mix(below, leafy, .19), leafy, a, rng, 6)
        top = plus(leafy, polar(a, rng.uniform(.01, .09), rng.uniform(.24, .35)))
        m.tube([leafy, top], [.0040, .0032], '#b5b09d', sides = 6)
        spike = rng.uniform(.091, .118)
        lavender_spike(m, top, polar(a, .16, 1), spike, spike * rng.uniform(.14, .16), rng)
    for j in range(9):
        a = j * TAU / 9 + rng.uniform(-.11, .12)
        root = polar(a, .031, .044)
        elbow = polar(a - .11, rng.uniform(.145, .20), rng.uniform(.10, .16))
        end = polar(a + .06, rng.uniform(.28, .38), rng.uniform(.18, .28))
        m.tube([root, elbow, end], [.010, .006, .0033], '#83846b', sides = 5)
        foliage(m, elbow, end, a, rng, 4)
    return m


if __name__ == '__main__':
    MODELS.mkdir(parents = True, exist_ok = True)
    adenium().save(MODELS / 'adenium.glb', 'Adenium obesum')
    lavender().save(MODELS / 'lavender.glb', 'Lavandula dentata')
