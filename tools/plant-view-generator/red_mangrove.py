#!/usr/bin/env python3
"""Red mangrove (Rhizophora mucronata), Siwar entry 20dc5b54-4233-4ca2-abf2-5303fe58fe31.

The three Siwar photographs show a continuous low crown, glossy paired blades
and small coloured stipules. Photos 1 and 3 also show reddish roots above the
waterline. The entry describes roots arching from the lower trunk and branches.
This reconstruction uses that description for root origins hidden by foliage.
The individual branch junctions and the unseen side of the crown are inferred.

Entry: https://siwar.ksaa.gov.sa/dicts/nabat-test/entry/?id=20dc5b54-4233-4ca2-abf2-5303fe58fe31
Gallery: https://siwar.ksaa.gov.sa/s-images/ed449298-380c-4530-a374-b06ba0307252.png
         https://siwar.ksaa.gov.sa/s-images/7f0b08b4-005e-42e1-9d52-e5538ed6e764.png
         https://siwar.ksaa.gov.sa/s-images/05b46356-2b7a-464c-bcf6-8a28a0403140.png
Morphology: https://www.nparks.gov.sg/florafaunaweb/flora/4/6/4639
            https://pza.sanbi.org/rhizophora-mucronata

Place alongside meshkit.py and trees.py. Run `python red_mangrove.py`, or pass
`--out path/to/red-mangrove.glb`. All geometry and colours are deterministic.
"""

import argparse
import math
import random
from pathlib import Path

import numpy as np

from meshkit import Mesh, unit
from trees import UP, bark, between, blend, point, radial, sample, taper, tone


DEFAULT_OUTPUT = Path(__file__).resolve().parents[2] / 'public/plant-view/models/red-mangrove.glb'
OLIVES = [(79, 106, 32), (86, 122, 42), (109, 137, 43), (103, 135, 62),
          (132, 154, 66), (135, 158, 71), (117, 145, 49), (91, 124, 48)]
ROOTS = [(133, 72, 42), (157, 88, 48), (115, 66, 43), (146, 81, 48), (127, 80, 50)]
LIMBS = [(106, 82, 63), (97, 75, 59), (115, 84, 59), (111, 86, 65), (106, 76, 54)]


def curve(start, control_a, control_b, end, count):
    return [(1-t)**3*start + 3*(1-t)**2*t*control_a + 3*(1-t)*t*t*control_b + t**3*end
            for t in np.linspace(0., 1., count)]


def growth_path(rng, base, bearing, reach, lift, count):
    drift = rng.uniform(-.34, .34)
    end = base + radial(bearing, reach, lift)
    shoulder = base + radial(bearing+drift, reach*.36, lift*.15-reach*rng.uniform(.015, .11))
    wrist = end - radial(bearing-drift*.75, reach*.26, lift*.52 + reach*rng.uniform(-.055, .09))
    return curve(base, shoulder, wrist, end, count)


def old_wood(mesh, rng, knots, radii, color, sides, markings, wet=False):
    """Small broken cork marks sit directly on the tapered, fluted bark facets."""
    start = len(mesh.positions)
    phase = rng.random()*math.tau
    bark(mesh, knots, radii, color, sides, phase, fluting=.10)
    if wet:
        for i, knot in enumerate(knots):
            stain = np.clip(1 - knot[2]/.20, 0., 1.)
            for j in range(sides):
                index = start + i*sides + j
                angle = math.tau*j/sides
                grain = .11*math.cos(4*angle + i*.53 + phase) + .07*math.sin(2*angle-i*.72)
                cork = max(0., math.sin(3*angle + .61*i - phase) - .36)*.39
                streak = blend(tone(mesh.colors[index], 1+grain), (177, 119, 77), cork)
                mesh.colors[index] = blend(streak, (59, 36, 25), float(.56*stain))

    points = np.asarray(mesh.positions[start:start+len(knots)*sides]).reshape(-1, sides, 3)
    for _ in range(markings):
        i = rng.randrange(len(knots)-1)
        j = rng.randrange(sides)
        corners = points[i:i+2, [j, (j+1) % sides]]
        along = rng.uniform(.14, .86)
        across = rng.uniform(.27, .73)
        half = rng.uniform(.11, .25)
        thick = rng.uniform(.017, .032)
        mid = between(knots[i], knots[i+1], along)

        def surface(s, t):
            lower = between(corners[0, 0], corners[0, 1], s)
            upper = between(corners[1, 0], corners[1, 1], s)
            p = between(lower, upper, t)
            return p + unit(p-mid)*radii[i]*.032

        pale = rng.random() < .64
        shade = blend(color, (181, 137, 89) if pale else (47, 34, 27), rng.uniform(.24, .58))
        mark = [surface(across-half, along), surface(across, along-thick),
                surface(across+half, along+.013), surface(across+.015, along+thick)]
        mesh.surface(mark, [(0, 1, 2, 3)], shade)


def stilt(mesh, rng, origin, bearing, span, radius, split):
    """A shallow shoulder, a descending arch and an almost upright terminal foot."""
    foot = origin + radial(bearing, span)
    foot[2] = .005
    sway = rng.uniform(-.37, .37)
    arched = split and (radius >= .046 or np.linalg.norm(origin[:2]) > .60)
    shoulder_reach = rng.uniform(.60, .88) if arched else rng.uniform(.28, .68)
    shoulder_rise = rng.uniform(.005, .15) if arched else rng.uniform(-.24, .025)
    shoulder = origin + radial(bearing+sway, span*shoulder_reach, origin[2]*shoulder_rise)
    foot_offset = rng.uniform(.02, .17) if arched else rng.uniform(.18, .48)
    knee = foot - radial(bearing-sway*.85, span*foot_offset)
    knee[2] = origin[2]*(rng.uniform(.53, .73) if arched else rng.uniform(.33, .59))
    path = curve(origin, shoulder, knee, foot, 10)
    phase = rng.uniform(-math.pi, math.pi)
    side = radial(bearing+math.pi*.5)
    for i, t in enumerate(np.linspace(0, 1, len(path))):
        path[i] += side*(span*.044*math.sin(2*math.pi*t+phase)*math.sin(math.pi*t))
    radii = [radius*(1.09-.67*t+.075*math.sin(3.8*math.pi*t+phase)) for t in np.linspace(0, 1, len(path))]
    color = rng.choice(ROOTS)
    old_wood(mesh, rng, path, radii, color, 9, 14, wet=True)
    if split:
        joint = sample(path, rng.uniform(.35, .64))
        twig_direction = bearing+rng.choice((-1, 1))*rng.uniform(.61, 1.58)
        stilt(mesh, rng, joint, twig_direction, span*rng.uniform(.33, .56), radius*.50, False)


def whole_leaf(mesh, rng, joint, direction, length, color, roll, detailed):
    """An opposed blade, its attached petiole, short mucro and separate lower face."""
    axis = unit(direction)
    width = length*rng.uniform(.43, .55)
    lateral = unit(np.cross(UP, axis), (0, 1, 0))
    upper = unit(np.cross(axis, lateral))
    lateral = lateral*math.cos(roll) + upper*math.sin(roll)
    upper = unit(np.cross(axis, lateral))
    stalk = length*rng.uniform(.12, .20)
    blade = joint + axis*stalk + UP*stalk*.11
    w = length*.012
    # The petiole shares its distal edge with the blade. For smaller leaves
    # its width is subpixel in the normal view, even at the maximum zoom.
    cupping = rng.uniform(.065, .16)*width
    crooked = rng.uniform(-.14, .14)*width
    twist = rng.uniform(-.24, .24)
    droop = rng.uniform(.012, .11)*length
    row_times = (.19, .43, .70, .88) if detailed else (.31, .66)
    fullness = (.70, .995, .92, .54) if detailed else (.90, .97)
    points = [joint, blade-lateral*w, blade+lateral*w]
    colors = [(114, 122, 55), tone(color, .86), tone(color, .91)]
    faces = [(0, 1, 2)]
    left, right, centers = [], [], []
    rib = blend(color, (186, 184, 91), .23)
    for t, full in zip(row_times, fullness):
        turn = twist*(t-.22)
        across = lateral*math.cos(turn) + upper*math.sin(turn)
        normal = unit(np.cross(axis, across))
        arch = math.sin(math.pi*t)
        mid = blade + axis*(length*t) + normal*(cupping*arch) + lateral*(crooked*arch) - UP*(droop*t**2)
        half = width*.5*full
        folded = normal*width*(.060+.024*math.sin(math.pi*t))
        edge_low = mid-across*half - folded*.22
        edge_high = mid+across*half - folded*.27
        left.append(len(points))
        centers.append(len(points)+1)
        right.append(len(points)+2)
        points.extend((edge_low, mid+folded, edge_high))
        # Some waxy shoulders reflect a paler sky tint, while mature blades
        # and recurved edges retain a deeper, more saturated olive.
        sheen = max(0., crooked/width + .045)*1.10*(1.-.52*t)
        colors.extend((tone(color, .865+.090*t), rib,
                       blend(tone(color, 1.055-.045*t), (173, 189, 133), sheen)))

    # The rounded shoulders of the distal blade end in a very short, fine point.
    tip_t = .965 if detailed else .896
    tip_half = .095 if detailed else .252
    tip_base = blade + axis*(length*tip_t) - UP*(droop*tip_t**2)
    tip_left, tip_right, tip = len(points), len(points)+1, len(points)+2
    points.extend((tip_base-lateral*width*tip_half, tip_base+lateral*width*tip_half,
                   blade+axis*length*1.025 - UP*droop))
    colors.extend((tone(color, .97), tone(color, 1.02), blend(color, (98, 86, 42), .30)))
    faces.extend(((1, left[0], centers[0], 2), (2, centers[0], right[0])))
    for i in range(len(left)-1):
        faces.extend(((left[i], left[i+1], centers[i+1], centers[i]),
                      (centers[i], centers[i+1], right[i+1], right[i])))
    faces.extend(((left[-1], tip_left, centers[-1]), (centers[-1], tip_left, tip_right),
                  (centers[-1], tip_right, right[-1]), (tip_left, tip, tip_right)))

    if detailed:
        underside = blend(color, (163, 180, 88), .48)
        under = len(points)
        points.extend((points[centers[1]]-upper*width*.16, points[centers[2]]-upper*width*.16))
        colors.extend((underside, tone(underside, 1.035)))
        faces.append((1, 2, under))
        for root, edge, last in ((1, left, tip_left), (2, right, tip_right)):
            panel = [(root, under, edge[0]), (edge[0], under, edge[1]),
                     (edge[1], under, under+1, edge[2]), (edge[2], under+1, edge[3]),
                     (edge[3], under+1, last), (last, under+1, tip)]
            faces.extend(panel if root == 1 else [p[::-1] for p in panel])
        # A fine strip follows the gently curved midrib. Its warm colour is most
        # conspicuous at the base of mature, sunward blades in the gallery.
        offset = len(points)
        for i, t in enumerate(row_times[:3]):
            mid = points[centers[i]] + upper*width*.003
            half = width*.012*(1.-t)
            points.extend((mid-lateral*half, mid+lateral*half))
            vein = blend(color, (188, 189, 103), .38-.15*t)
            colors.extend((vein, vein))
        faces.extend(((1, offset, offset+1), (offset, offset+2, offset+3, offset+1),
                      (offset+2, offset+4, offset+5, offset+3)))
    mesh.surface(points, faces, colors)


def stipule(mesh, rng, base, direction):
    length = rng.uniform(.042, .080)
    axis = unit(direction*.64 + UP*.56)
    side = unit(np.cross(axis, UP), (1, 0, 0))
    face = unit(np.cross(side, axis))
    scale = length*rng.uniform(.055, .09)
    mid = base + axis*(length*.33)
    tip = base + axis*length + side*rng.uniform(-.008, .008)
    palette = [(136, 112, 49), (134, 89, 48), (150, 100, 50), (138, 131, 56), (126, 122, 58)]
    color = rng.choice(palette)
    mesh.surface([base, mid-side*scale, mid+face*scale*.68, mid+side*scale,
                  mid-face*scale*.65, tip], [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 1, 4),
                                             (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 1, 5)],
                 [blend(color,(82, 91, 37),.51), tone(color,.86), tone(color,1.12),
                  color, tone(color,.90), tone(color,1.08)])


def leafy_shoot(mesh, rng, base, bearing, spread, lift):
    path = growth_path(rng, base, bearing, spread, lift, 4)
    bark(mesh, path, [.0075, .0055, .0037, .0022], (121, 126, 65), 5, rng.random()*math.tau)
    travel = unit(path[-1]-path[0])
    horizontal = radial(bearing)
    # The plane of each opposite pair turns about the shoot, with a slight
    # forward and upward bias at the crowded tips. Older lateral blades droop.
    side = radial(bearing+math.pi*.5)
    up_plane = unit(np.cross(travel, side))
    phase = rng.uniform(0, math.pi)
    pairs = rng.choices((3, 4, 5), (3, 7, 1))[0]
    warm = rng.uniform(0., .12)
    exposed = np.clip((base[2]-.9)*.28 + np.linalg.norm(base[:2])*.22, .12, .95)
    flush = rng.random() < .34
    color = blend(rng.choice(OLIVES), (147, 153, 68), warm)
    for j in range(pairs):
        t = .20 + .75*j/(pairs-1)
        node = sample(path, t)
        phi = phase + j*math.pi*.5 + rng.uniform(-.16, .16)
        pair_direction = math.cos(phi)*side + math.sin(phi)*up_plane
        young = j == pairs-1 and flush
        size = rng.uniform(.170, .235)*(1.06-.14*t)*(.82 if young else 1.)
        for sign in (-1, 1):
            direction = pair_direction*sign + horizontal*rng.uniform(.34, .66) + UP*rng.uniform(.09, .43)
            leaf_color = blend(color, rng.choice(OLIVES), rng.uniform(.09, .31))
            if young:
                leaf_color = blend(leaf_color, (166, 174, 78), rng.uniform(.37, .69))
            exposure = rng.uniform(.82, 1.06) + .14*exposed
            whole_leaf(mesh, rng, node, direction, size*rng.uniform(.88, 1.08), tone(leaf_color, exposure),
                       rng.uniform(-.78, .78), detailed=exposed > .50 and rng.random() < .35)
    stipule(mesh, rng, path[-1], travel)


def secondary(mesh, rng, base, bearing, reach, lift, low):
    path = growth_path(rng, base, bearing, reach, lift, 6)
    bark(mesh, path, taper(path, .023, .0063), rng.choice(LIMBS), 6, rng.random()*math.tau)
    for k, t in enumerate((.26, .51, .78, 1.)):
        az = bearing + (-1)**k*rng.uniform(.30, 1.17)
        joint = sample(path, t)
        span = rng.uniform(.16, .30)*(1.07-.22*t)
        rise = rng.uniform(-.13, .25) if low else rng.uniform(.025, .31)
        twig = growth_path(rng, joint, az, span, rise, 4)
        bark(mesh, twig, taper(twig, .010, .0046), rng.choice(((125, 103, 68), (118, 102, 70),
                                                               (135, 112, 74))), 5, rng.random()*math.tau)
        for s, u in enumerate((.59, 1.)):
            direction = az+(-1)**s*rng.uniform(.32, 1.02)
            final_lift = rng.uniform(-.05, .19) if low else rng.uniform(.055, .23)
            leafy_shoot(mesh, rng, sample(twig, u), direction, rng.uniform(.105, .21), final_lift)


def canopy_shade(mesh):
    """Bake diffuse shelter beneath the foliage for the atlas's single-pass shader."""
    pos = np.asarray(mesh.positions)
    colors = np.asarray(mesh.colors, dtype=float)
    leaf = (colors[:, 1] > colors[:, 0]+8) & (colors[:, 1] > colors[:, 2]+23)
    cell = .14
    low = pos.min(axis=0)-cell
    shape = np.ceil((pos.max(axis=0)-low)/cell).astype(int)+2
    grid = np.zeros(shape, dtype=float)
    bins = ((pos[leaf]-low)/cell).astype(int)
    np.add.at(grid, tuple(bins.T), 1)
    density = np.minimum(grid/14, 1.)
    sky = np.zeros(len(pos))
    # Five broad sky directions sample the voxelised leaf mass; nearby foliage
    # has the most effect. No textures or runtime shadow buffers are required.
    for dx, dy in ((0, 0), (.85, .35), (-.85, -.35), (.35, -.85), (-.35, .85)):
        path = unit((dx,dy,1))
        depth = np.zeros(len(pos))
        for step in range(1, 11):
            vox = ((pos-low + path*(cell*(step+.30)))/cell).astype(int)
            inside = ((vox >= 0) & (vox < shape)).all(axis=1)
            depth[inside] += density[tuple(vox[inside].T)] * (1.-.04*step)
        sky += np.exp(-.55*depth)
    sky /= 5.
    light = np.where(leaf, .60+.55*sky, .67+.41*sky)
    mesh.colors = np.clip(np.rint(colors*light[:,None]), 0, 255).astype(int).tolist()


def build():
    rng = random.Random(206302)
    inner_rng = random.Random(71360)
    root_rng = random.Random(53962)
    mesh = Mesh()
    trunk = [point(.035,.07,.012), point(-.025,.045,.37), point(-.068,.02,.70),
             point(-.13,.04,.92), point(-.11,.10,1.16), point(.01,.12,1.34),
             point(.05,.145,1.53), point(-.02,.10,1.75), point(-.15,.13,1.95),
             point(-.20,.045,2.16)]
    for knot in trunk:
        knot[2] *= .84
    old_wood(mesh, rng, trunk, [.048,.077,.111,.106,.086,.072,.063,.050,.034,.017],
             (100, 70, 49), 13, 85, wet=True)
    # Some roots descend directly from the central scaffold; additional roots
    # below emerge farther out along its low branches and bifurcate on the way.
    for degrees, height, span, width, split in ((-31,.31,.87,.057,1), (20,.42,.71,.047,0),
            (57,.36,.88,.053,1), (116,.42,.79,.047,1), (145,.30,.68,.048,0),
            (185,.50,.90,.058,1), (218,.35,.78,.049,1), (264,.40,.71,.050,0), (292,.32,.86,.056,1)):
        stilt(mesh, rng, sample(trunk, height), math.radians(degrees), span*1.075, width, split)

    # Several low spreading limbs carry the outer edge down toward the tidal
    # roots. The shorter interior leaders are taller and meet in the crown.
    scaffold = [( .32, 205, 1.02, 1.03), (.39, 340, .99, 1.14), (.46, 56, .98, 1.14),
                (.48, 126, 1.01, 1.32), (.54, 269, .76, 1.39), (.57, 11, .93, 1.55),
                (.64, 167, .87, 1.68), (.71, 307, .74, 1.82), (.75, 74, .67, 1.95),
                (.80, 215, .56, 2.05), (.89, 149, .41, 2.19), (.99, 22, .26, 2.28)]
    for i, (t, degrees, reach, height) in enumerate(scaffold):
        origin = sample(trunk, t)
        az = math.radians(degrees)
        limb = growth_path(rng, origin, az, reach*1.20, height*.84-origin[2], 8)
        radius = .061 if i < 5 else .047 if i < 9 else .029
        old_wood(mesh, rng, limb, taper(limb, radius, .013), rng.choice(LIMBS), 8, 15)
        if i < 7:
            start = sample(limb, rng.uniform(.35, .70))
            stilt(mesh, rng, start, az+rng.uniform(-.76, .76), rng.uniform(.56, .85),
                  rng.uniform(.033, .052), i%2 == 0)
        if i in (0, 2, 3, 5):
            stilt(mesh, rng, sample(limb, rng.uniform(.75, .88)), az+rng.uniform(-.75, .75),
                  rng.uniform(.36, .65), rng.uniform(.019, .028), False)
        if i in (0, 1, 3, 4, 5, 6):
            # Older branch-borne props cross the central roots at a tangent.
            # They break up the radial footprint of the youngest outside roots.
            start = sample(limb, root_rng.uniform(.48, .80))
            bearing = az + (-1)**i*root_rng.uniform(1.40, 2.22)
            stilt(mesh, root_rng, start, bearing, root_rng.uniform(.50, .83),
                  root_rng.uniform(.021, .036), i in (0, 3))
        count = 4 if i in (0, 2, 3, 6, 8) else 3
        for j, u in enumerate(np.linspace(.37, .97, count)):
            u = min(.99, u+rng.uniform(-.05, .04))
            bearing = az + (-1)**(i+j)*rng.uniform(.38, 1.19)
            length = rng.uniform(.38,.57)*(1.07-.26*t)
            rise = rng.uniform(-.15, .13) if i < 4 else rng.uniform(.025, .28)
            secondary(mesh, rng, sample(limb, u), bearing, length, rise, low=i < 5)
        if i in (0, 1, 3, 4, 6, 7, 9, 10):
            # Short shoots growing back toward the branch axils close the
            # canopy over the root bracing, as in the gallery's habitat view.
            bearing = az + (-1)**i*inner_rng.uniform(.65, 1.3)
            shoot = growth_path(inner_rng, sample(limb,.41), bearing, .32, .08, 5)
            bark(mesh, shoot, taper(shoot,.014,.0048), inner_rng.choice(LIMBS), 5, i+.35)
            for k, u in enumerate((.40, .69, 1.)):
                leafy_shoot(mesh, inner_rng, sample(shoot,u), bearing + (k-1)*.78,
                            inner_rng.uniform(.11, .19), inner_rng.uniform(-.03, .15))
    canopy_shade(mesh)
    # Present the broad, leaf-covered side in the gallery viewer's initial view.
    yaw = math.radians(-39)
    rot = np.array(((math.cos(yaw), -math.sin(yaw), 0), (math.sin(yaw), math.cos(yaw), 0), (0, 0, 1)))
    mesh.positions = (np.asarray(mesh.positions) @ rot.T).tolist()
    return mesh


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    specimen = build()
    path = specimen.save(args.out, 'Rhizophora mucronata')
    print(f'{path.name}: {len(specimen.positions):,} vertices, {len(specimen.triangles):,} triangles, '
          f'{path.stat().st_size:,} bytes')
