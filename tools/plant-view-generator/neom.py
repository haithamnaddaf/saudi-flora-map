"""Build the flowering Neom plant, Muscari longipes subsp. longipes.

Siwar gallery photo 1 supplies the low scape and the looping, grey-green
blades. Photo 2 provides the ascendant flower stalks, purple urns, yellow-green
lobes and clustered apical buds. Depth and hidden surfaces are approximate.
Dimensions are authored in centimetres and exported in metres.
"""

import argparse
import math
import random
from pathlib import Path

import numpy as np

from meshkit import Mesh, rgb, unit


TAU = math.tau
GOLDEN = math.pi * (3 - math.sqrt(5))
UP = np.array((0., 0., 1.))
OUTPUT = Path(__file__).resolve().parents[2] / 'public/plant-view/models/neom.glb'


def tone(hex_color):
    return np.array(rgb(hex_color), dtype=float)


def mix(first, last, fraction):
    return first + (last - first) * fraction


def horizontal(angle):
    return np.array((math.cos(angle), math.sin(angle), 0.))


def rings(count, sides):
    faces = []
    for row in range(count - 1):
        for col in range(sides):
            a = row * sides + col
            b = row * sides + (col + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    return faces


def sample_leaf_path(knots):
    """Sample a smooth centre line through the observed bends in a ribbon leaf."""
    points = np.asarray(knots)
    distances = np.r_[0., np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    tangent = np.gradient(points, distances, axis=0)
    result = []
    for s in np.linspace(0., distances[-1], 69):
        i = np.clip(np.searchsorted(distances, s) - 1, 0, len(points) - 2)
        span = distances[i + 1] - distances[i]
        t = (s - distances[i]) / span
        result.append((2*t**3 - 3*t*t + 1) * points[i] + (t**3 - 2*t*t + t) * span * tangent[i]
                      + (3*t*t - 2*t**3) * points[i + 1] + (t**3 - t*t) * span * tangent[i + 1])
    return result


def leaf(mesh, knots, width, twist, leaf_color, tip_age):
    """A tapered, channelled leaf, including its rolled margins and lower face."""
    centerline = sample_leaf_path(knots)
    along = np.linspace(0., 1., len(centerline))
    blade = tone(leaf_color)
    lower_color, edge_color, dry_color = map(tone, ('#546652', '#c1c9aa', '#b9a473'))
    edges = (-1., -.95, -.83, -.68, -.50, -.33, -.18, -.06, 0., .06,
             .18, .33, .50, .68, .83, .95, 1.)
    vertices, colors = [], []
    for i, (t, center) in enumerate(zip(along, centerline)):
        axis = unit(centerline[min(i + 1, len(along) - 1)] - centerline[max(0, i - 1)])
        lateral = unit(np.cross(UP, axis))
        face = np.cross(axis, lateral)
        roll = np.interp(t, (0., .22, .45, .68, .86, 1.), twist)
        lateral, face = (lateral * math.cos(roll) + face * math.sin(roll),
                         face * math.cos(roll) - lateral * math.sin(roll))
        profile = np.interp(t, (0., .055, .18, .40, .64, .78, .90, .976, 1.),
                            (.46, .80, 1., .94, .87, .72, .47, .14, .012))
        half = .5 * width * profile
        cup = .18 + .76 * (1 - t)**5 + .09 * math.sin(2.7 * math.pi * t)
        age = math.sin(math.pi * t)**.45
        row_start = len(vertices)
        for lower, us in ((False, edges), (True, reversed(edges))):
            for u in us:
                rib = 1 - abs(u)
                margin = max(0., (abs(u) - .86) / .14)
                corrugation = .014 * math.cos(8 * math.pi * u + .1 * math.sin(t * 9))
                relief = cup * abs(u)**1.65 + .095 * margin**2 + corrugation
                if lower:
                    relief -= .039 + .13 * rib**2
                width_shift = 1 + .036 * u * math.sin(9 * t + twist[0])
                vertices.append(center + half * (lateral * u * width_shift + face * relief))
                pigment = 5 * math.sin(8 * math.pi * u + .24 * math.sin(t * 7)) * age
                pigment += 10 * abs(u)**2 - 12 * (1 - abs(u))**2 + 3 * math.sin(9 * t + u)
                color = mix(blade, tone('#aba67c'), .34 * (1 - t)**8) + .72 * pigment
                if lower:
                    color = mix(color, lower_color, .49) + 14 * rib**8
                color = mix(color, edge_color, .46 * margin**2)
                colors.append(mix(color, dry_color, tip_age * min(1., t**17 + .38 * t*t * margin)))
        # Rest the recumbent portions of the leaves on a common ground plane.
        lift = max(0., .012 - min(p[2] for p in vertices[row_start:]))
        for vertex in vertices[row_start:]:
            vertex[2] += lift
    sides = 2 * len(edges)
    faces = [tuple(reversed(face)) for face in rings(len(along), sides)]
    for i in range(len(edges) - 1):
        end = (i, i + 1, sides - i - 2, sides - i - 1)
        faces.append(end)
        faces.append(tuple((len(along) - 1) * sides + j for j in reversed(end)))
    mesh.surface(vertices, faces, colors)


def stalk(mesh, centers, radii, stations, palette, sides, phase=0.):
    """A coloured tubular scape or pedicel, with subtle longitudinal striations."""
    stops, shades = zip(*palette)
    shades = np.array([tone(c) for c in shades])
    colors = []
    for t in stations:
        base = np.array([np.interp(t, stops, shades[:, i]) for i in range(3)])
        for j in range(sides):
            a = TAU * j / sides
            colors.append(base + 4 * math.cos(3 * a + phase) + 2 * math.cos(5 * a - .8 * t))
    mesh.tube(centers, radii, colors, sides)


def flower(mesh, base, direction, length, radius, body, tips, is_bud, phase, rng):
    """One fused, urn-shaped perianth. Open flowers have six short turned-out lobes."""
    axis = unit(direction)
    reference = (0., 1., 0.) if abs(axis[2]) > .9 else UP
    side = unit(np.cross(reference, axis))
    across = np.cross(axis, side)
    bow = .056 * length * rng.uniform(-1, 1)
    ellipse = rng.uniform(.86, .97)
    curl_angle = rng.uniform(-.11, .11)
    lid_tilt = rng.uniform(-.055, .055)
    basal_color = mix(body, tone('#877b85'), .22)
    if is_bud:
        bands = [(0., .28), (.14, .76), (.32, .94), (.55, 1.), (.71, .98),
                 (.82, .93), (.91, .78), (.956, .52), (.963, .22)]
    else:
        # The six thick lobes bend inward. Their tips nearly meet over a small
        # uneven aperture; a second wall recedes behind them to form the throat.
        bands = [(0., .29), (.11, .77), (.31, .94), (.55, 1.), (.73, .99),
                 (.84, .98), (.88, .93), (.93, .89), (.965, .86),
                 (.986, .62), (.979, .40), (.966, .245), (.90, .19), (.79, .13)]
    sides = 36
    teeth = [rng.uniform(.71, 1.20) for _ in range(6)]
    grain_phase = rng.uniform(0., TAU)
    vertices, colors = [], []
    for row, (t, breadth) in enumerate(bands):
        center = base + t * length * axis + bow * math.sin(math.pi * t) * side
        for j in range(sides):
            a = j * TAU / sides
            ridge_angle = a + curl_angle * t + .045 * math.sin(3*a + phase)
            spine = math.cos(6 * ridge_angle)
            lobe = max(0., .5 + .5 * spine)**.92
            lobe *= teeth[round(j * 6 / sides) % 6]
            radial = math.cos(a + phase) * side + ellipse * math.sin(a + phase) * across
            r = radius * breadth * (1 + .035 * spine + .023 * math.sin(3 * a + t))
            extension = length * lid_tilt * math.sin(a + .3) * t**3
            if is_bud and row >= 5:
                fold = (0.26, .80, 1., .42)[row - 5]
                extension += length * .060 * fold * lobe
                r += radius * .12 * fold * (lobe - .65)
            elif not is_bud and row in (7, 8, 9):
                curl = (0.38, 1., .76)[row - 7] * lobe
                extension += length * .083 * curl
                r += radius * .14 * curl
            elif not is_bud and row in (10, 11, 12):
                fold = (1., 1., .50)[row - 10]
                extension += length * .045 * fold * lobe
                r -= radius * .12 * fold * (lobe - .32)
            vertices.append(center + radial * r + axis * extension)
            # Enamel-like plum gives way to six greenish teeth. Their pointed
            # bases extend a little down the tube, as in the gallery close-up.
            transition = .71 + .096 * (1 - lobe) + .031 * math.sin(3 * a + grain_phase)
            at_tip = np.clip((t - transition) / .16, 0., 1.)
            color = mix(mix(basal_color, body, min(1., t / .37)), tips, at_tip)
            grain = math.sin(j * 2.17 + row * 5.11 + grain_phase) * math.cos(j * 5.7 - row * 2.60)
            shade = 4 * spine + 5 * math.sin(3 * a - 2.5 * t + phase) + 3.5 * grain
            if is_bud and t > .85:
                color = mix(color, body, .29 * (1 - min(1., lobe)))
            if not is_bud and row >= 9:
                darkness = (.015, .04, .17, .56, .90)[row - 9]
                color = mix(color, tone('#51463a'), darkness)
            colors.append(color + shade)
    faces = rings(len(bands), sides)
    faces.append(tuple(reversed(range(sides))))
    last = (len(bands) - 1) * sides
    cap = len(vertices)
    vertices.append(base + axis * length * (.951 if is_bud else .75))
    colors.append(mix(tips, body, .65) if is_bud else tone('#514339'))
    faces.extend((last + j, last + (j + 1) % sides, cap) for j in range(sides))
    mesh.surface(vertices, faces, colors)


def scape_position(t):
    return np.array((-.43 * t**1.7 + .09 * math.sin(math.pi * t),
                     .19 * math.sin(1.15 * math.pi * t) + .08 * t**2, 7.35 * t))


def build():
    rng = random.Random(9228)
    mesh = Mesh()
    # The featured specimen has a long loop sweeping behind the flower and
    # two right-hand blade arcs at different depths. The bulb stays buried.
    blades = [([(-.12, .08, .06), (-.47, .69, .51), (-1.51, 2.82, .71),
                (-2.85, 5.45, .56), (-3.60, 7.98, .29), (-3.41, 10.52, .17),
                (-2.10, 12.28, .22), (-.10, 12.75, .43), (1.64, 12.01, .46),
                (2.43, 10.61, .29), (2.25, 9.13, .14), (1.26, 8.13, .065),
                (.31, 7.66, .045)], .65, (-1.14, -.57, -.18, .97, .69, .05), '#879e96', .48),
              ([(.12, -.05, .045), (.45, -.11, .65), (1.86, -.11, 1.74),
                (3.89, .12, 2.48), (5.72, .16, 2.61), (7.04, -.10, 2.14),
                (7.75, -.60, 1.35), (7.87, -1.36, .57), (7.53, -2.26, .13),
                (7.0, -2.83, .07)], .73, (.79, 1.02, 1.08, .58, -.32, -.80), '#81958a', .30),
              ([(.07, -.16, .04), (.45, -.22, .64), (1.87, -.24, 1.68),
                (3.63, -.21, 2.30), (5.33, -.37, 2.35), (6.92, -1.13, 1.97),
                (8.02, -1.90, 1.63), (8.41, -2.64, 1.35), (8.26, -3.53, .99),
                (7.35, -4.40, .52), (6.13, -5.01, .19), (5.04, -5.36, .05)],
               .59, (1.17, .69, .24, -.50, -1.04, -.35), '#88937e', .90)]
    for spec in blades:
        leaf(mesh, *spec)
    stations = np.linspace(0., 1., 44)
    radii = [np.interp(t, (0., .18, .52, .77, .94, 1.), (.232, .225, .234, .167, .085, .021))
             for t in stations]
    stalk(mesh, [scape_position(t) for t in stations], radii, stations,
          [(0., '#9d9e62'), (.12, '#9e906a'), (.33, '#a79d75'), (.55, '#acb77c'),
           (.77, '#adb17b'), (.94, '#978f88'), (1., '#a99aad')], 20)

    # Mature flowers stand farther from the axis; the crown consists of shorter,
    # canted buds on short pedicels. The spiral tightens gradually towards its apex.
    # More flowers overlap in the middle of the cone than on the exposed base.
    count = 62
    for i in range(count):
        progress = np.interp(i + rng.uniform(.10, .72), (0., 8., 44., count), (0., .16, .64, 1.))
        position = .59 * progress + .41 * (1 - (1 - progress)**1.83)
        h = .515 + .481 * position
        angle = GOLDEN * i + .42 + rng.uniform(-.105, .105)
        out = horizontal(angle)
        side = np.cross(UP, out)
        root = scape_position(h)
        length = np.interp(progress, (0., .19, .40, .70, .83, 1.), (.93, .86, .68, .53, .44, .25))
        length *= rng.uniform(.86, 1.13)
        radius = length * rng.uniform(.31, .36)
        reach = np.interp(progress, (0., .14, .35, .60, .85, 1.), (.72, .68, .48, .31, .17, .044))
        reach *= rng.uniform(.87, 1.13)
        rise = reach * rng.uniform(.18, .34) + .025
        upturn = reach * (.86 * math.sin(math.pi * progress) + .08) * rng.uniform(.70, 1.05)
        bend = rng.uniform(-.14, .14) * reach
        stalk_t = (0., .24, .52, .78, 1.)
        branch = [root + out * (reach * t) + side * (bend * t*t)
                  + UP * (rise * t + upturn * t**2.8) for t in stalk_t]
        stalk_r = radius * (.23 + .015 * (1 - progress))
        flush = np.clip((progress - .27) * 1.38, 0., 1.)
        accent = mix(tone('#9e966c'), tone('#938597'), flush)
        stalk(mesh, branch, [stalk_r * (.97 - .27 * t + .17 * t**5) for t in stalk_t],
              stalk_t, [(0., '#a7a273'), (.53, accent), (1., accent + 3)], 9, angle)

        body = mix(tone('#593755'), tone('#815c87'), rng.random())
        body = mix(body, tone('#8063a3'), .83 * progress**1.8)
        lip = mix(tone('#b8b86c'), tone('#d3d193'), rng.random())
        ripeness = progress + .047 * math.sin(2 * angle + .68) + rng.uniform(-.018, .018)
        is_bud = ripeness >= .37
        if is_bud:
            # Greenish folded lids are distinct in the upper-middle ranks. Only
            # the very top of the spike becomes predominantly violet and mauve.
            violet_tip = np.clip((progress - .68) / .24, 0., 1.)
            lip = mix(lip, tone('#987a9f'), .35 + .61 * violet_tip)
        else:
            lip = mix(lip, body, .03 + .115 * (1 + math.cos(angle + .86)))
        tilt = np.interp(progress, (0., .12, .30, .48, .78, 1.), (-.51, -.09, .51, .91, 1.05, 1.70))
        direction = out + side * rng.uniform(-.16, .16) + UP * (tilt + rng.uniform(-.31, .31))
        flower(mesh, branch[-1], direction, length, radius, body, lip,
               is_bud, rng.uniform(0., TAU), rng)

    mesh.positions = np.asarray(mesh.positions) * .01
    return mesh


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=OUTPUT)
    build().save(parser.parse_args().out, 'نبتة نيوم · Muscari longipes subsp. longipes')
