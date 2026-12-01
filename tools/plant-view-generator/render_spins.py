#!/usr/bin/env python3
"""Render an orthographic WebP turntable from the pilot's vertex-colored glTF 2.0 mesh.

Requires Python, NumPy, Pillow with WebP support, and a C99 compiler. The small
software rasterizer is built into a temporary directory and never ships to the browser.
"""

import argparse
import ctypes
import io
import json
import math
from pathlib import Path
import os
import shlex
import struct
import subprocess
import tempfile

import numpy as np
from PIL import Image


SIZE = 512
SAMPLES = 2
SHADOW_SIZE = 768
ELEVATION = math.radians(10)
COMPONENTS = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDTHS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}

# One orthographic rasterizer handles both the light's depth map and the final
# color pass. Larger Z is nearer the camera. Pixel centers are at half-integers.
RASTERIZER = r"""
#include <math.h>
#include <stdint.h>
#include <stddef.h>

void draw(int size, size_t nfaces, const uint32_t *faces, const float *points,
          const float *colors, float *depth, float *pixels) {
    for (size_t f = 0; f < nfaces; ++f) {
        const uint32_t ia = faces[3*f], ib = faces[3*f+1], ic = faces[3*f+2];
        const float *a = points + 3*ia, *b = points + 3*ib, *c = points + 3*ic;
        const float det = (b[1]-c[1])*(a[0]-c[0]) + (c[0]-b[0])*(a[1]-c[1]);
        if (fabsf(det) < 1e-8f) continue;
        const int x0 = (int)fmaxf(0, ceilf(fminf(a[0], fminf(b[0], c[0])) - .5f));
        const int y0 = (int)fmaxf(0, ceilf(fminf(a[1], fminf(b[1], c[1])) - .5f));
        const int x1 = (int)fminf(size-1, floorf(fmaxf(a[0], fmaxf(b[0], c[0])) - .5f));
        const int y1 = (int)fminf(size-1, floorf(fmaxf(a[1], fmaxf(b[1], c[1])) - .5f));
        const float adx = (b[1]-c[1])/det, ady = (c[0]-b[0])/det;
        const float bdx = (c[1]-a[1])/det, bdy = (a[0]-c[0])/det;
        for (int y = y0; y <= y1; ++y) {
            const float yy = y + .5f - c[1], xx = x0 + .5f - c[0];
            float wa = adx*xx + ady*yy, wb = bdx*xx + bdy*yy;
            for (int x = x0; x <= x1; ++x, wa += adx, wb += bdx) {
                const float wc = 1.f-wa-wb;
                if (wa < -1e-5f || wb < -1e-5f || wc < -1e-5f) continue;
                const float z = wa*a[2] + wb*b[2] + wc*c[2];
                const size_t off = (size_t)y*size+x;
                if (z <= depth[off]) continue;
                depth[off] = z;
                if (pixels) {
                    for (int k = 0; k < 3; ++k)
                        pixels[3*off+k] = wa*colors[3*ia+k] + wb*colors[3*ib+k] + wc*colors[3*ic+k];
                }
            }
        }
    }
}
"""


def rasterizer(temp_dir):
    library = Path(temp_dir) / "raster.so"
    compiler = shlex.split(os.environ.get("CC", "cc"))
    subprocess.run(compiler + ["-O3", "-std=c99", "-fPIC", "-shared", "-x", "c", "-", "-lm",
                               "-o", str(library)], input=RASTERIZER, text=True, check=True)
    draw = ctypes.CDLL(str(library)).draw
    ptr = ctypes.c_void_p
    draw.argtypes = [ctypes.c_int, ctypes.c_size_t, ptr, ptr, ptr, ptr, ptr]
    draw.restype = None
    return draw


def read_mesh(path):
    data = Path(path).read_bytes()
    if struct.unpack_from("<4sII", data) != (b"glTF", 2, len(data)):
        raise ValueError("Expected a complete glTF 2.0 binary file")
    offset = 12
    chunks = {}
    while offset < len(data):
        length, kind = struct.unpack_from("<I4s", data, offset)
        chunks[kind] = data[offset + 8:offset + 8 + length]
        offset += 8 + length
    gltf = json.loads(chunks[b"JSON"])
    buffer = chunks[b"BIN\0"]

    def accessor(index):
        item = gltf["accessors"][index]
        view = gltf["bufferViews"][item["bufferView"]]
        dtype = np.dtype(COMPONENTS[item["componentType"]])
        width = WIDTHS[item["type"]]
        values = np.ndarray((item["count"], width), dtype=dtype, buffer=buffer,
                            offset=view.get("byteOffset", 0) + item.get("byteOffset", 0),
                            strides=(view.get("byteStride", width * dtype.itemsize), dtype.itemsize))
        if item.get("normalized"):
            return np.maximum(values.astype(np.float32) / np.iinfo(dtype).max, -1.0)
        return values

    positions, normals, colors, faces = [], [], [], []
    count = 0
    if len(gltf["meshes"]) != 1:
        raise ValueError("Expected the pilot's single mesh")
    for prim in gltf["meshes"][0]["primitives"]:
        if prim.get("mode", 4) != 4:
            raise ValueError("Expected triangle primitives")
        attributes = prim["attributes"]
        pos = accessor(attributes["POSITION"])
        normal = accessor(attributes["NORMAL"])
        color = accessor(attributes["COLOR_0"])[:, :3]
        if "material" in prim:
            material = gltf["materials"][prim["material"]].get("pbrMetallicRoughness", {})
            color = color * np.array(material.get("baseColorFactor", [1]*4)[:3], np.float32)
        indices = accessor(prim["indices"]).reshape(-1, 3).astype(np.uint32)
        positions.append(pos)
        normals.append(normal)
        colors.append(color)
        faces.append(indices + count)
        count += len(pos)
    normals = np.concatenate(normals).astype(np.float32)
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-8)
    return (np.concatenate(positions).astype(np.float32), normals,
            np.concatenate(colors).astype(np.float32), np.concatenate(faces).astype(np.uint32))


def unit(vector):
    vector = np.asarray(vector, dtype=np.float32)
    return vector / np.linalg.norm(vector)


def along(points, direction):
    return np.einsum("ij,j->i", points, direction)


def project(points, right, up, forward):
    return np.column_stack((along(points, right), along(points, up), along(points, forward)))


def render_depth(draw, side, faces, screen, colors=None, pixels=None):
    screen = np.ascontiguousarray(screen, dtype=np.float32)
    depth = np.full((side, side), -np.inf, np.float32)
    draw(side, len(faces), faces.ctypes.data, screen.ctypes.data,
         colors.ctypes.data if colors is not None else None, depth.ctypes.data,
         pixels.ctypes.data if pixels is not None else None)
    return depth


def vertex_light(draw, positions, normals, faces, view, to_light):
    # Surface normals on the reverse of a thin leaf are oriented toward the viewer.
    facing = np.where(along(normals, view) < 0, -1.0, 1.0).astype(np.float32)
    lambert = along(normals, to_light) * facing
    right = unit(np.cross([0, 1, 0], to_light))
    up = unit(np.cross(to_light, right))
    light_space = project(positions, right, up, to_light)
    xy = light_space[:, :2]
    low, high = xy.min(axis=0), xy.max(axis=0)
    scale = (SHADOW_SIZE-8) / max(high-low)
    xy -= (low + high) * .5
    xy *= [scale, -scale]
    xy += SHADOW_SIZE*.5
    shadow = render_depth(draw, SHADOW_SIZE, faces, light_space)

    # Soften self-shadowing on closely spaced leaves and bark. The slope-aware
    # bias avoids self-shadowing a face solely because its depth has been quantized.
    bias = (1.15 + 1.9 * (1-np.abs(lambert))) / scale
    blocked = np.zeros(len(positions), np.float32)
    for dx, dy in ((0, 0), (-2, 0), (2, 0), (0, -2), (0, 2), (-1, -1), (1, 1)):
        xx = np.clip(np.floor(xy[:, 0] + dx).astype(np.int32), 0, SHADOW_SIZE-1)
        yy = np.clip(np.floor(xy[:, 1] + dy).astype(np.int32), 0, SHADOW_SIZE-1)
        blocked += shadow[yy, xx] > light_space[:, 2] + bias
    visibility = 1 - blocked / 7
    sky = (normals[:, 1] * facing + 1) * .5
    ambient = (.51 + .15 * sky) * (.87 + .13 * visibility)
    direct = .54 * np.maximum(lambert, 0) * (.33 + .67 * visibility)
    return ambient + direct


def srgb_to_linear(values):
    return np.where(values <= .04045, values / 12.92, ((values + .055) / 1.055) ** 2.4)


def linear_to_image(pixels):
    linear = np.clip(pixels, 0, 1)
    srgb = np.where(linear <= .0031308, linear*12.92, 1.055*np.power(linear, 1/2.4) - .055)
    image = Image.fromarray(np.rint(srgb*255).astype(np.uint8))
    return image.resize((SIZE, SIZE), Image.Resampling.LANCZOS)


def encode_webp(image):
    for quality in (88, 82, 76, 70, 64):
        output = io.BytesIO()
        image.save(output, format="WEBP", quality=quality, method=5)
        data = output.getvalue()
        if len(data) <= 50_000:
            break
    return data


def render_spin(model, output, frames):
    positions, normals, base_colors, faces = read_mesh(model)
    side = SIZE * SAMPLES
    low, high = positions.min(axis=0), positions.max(axis=0)
    pivot = (low + high) * .5
    positions -= pivot
    y = positions[:, 1]
    radius = np.hypot(positions[:, 0], positions[:, 2])
    sin_e, cos_e = math.sin(ELEVATION), math.cos(ELEVATION)
    top = (y*cos_e + radius*sin_e).max()
    bottom = (y*cos_e - radius*sin_e).min()
    field = max(2*radius.max(), top-bottom)
    if field <= 0:
        raise ValueError("The model has no visible extent")
    screen_scale = .84 * side / field
    mid_y = (top + bottom) * .5
    base = positions[y <= y.min() + (y.max()-y.min())*.10]
    foot = (base.min(axis=0) + base.max(axis=0)) * .5
    foot[1] = y.min()
    foot_radius = np.percentile(np.hypot(base[:, 0]-foot[0], base[:, 2]-foot[2]), 85)
    shadow_radius = np.clip(max(field*.065, foot_radius*.72) * screen_scale, side*.045, side*.17)

    # A nearly flat, warm neutral field stays fixed while the specimen rotates.
    gy, gx = np.ogrid[:side, :side]
    vignette = np.minimum(1, ((gx-side*.46)/(side*.82))**2 + ((gy-side*.36)/(side*.95))**2)
    background = srgb_to_linear((np.array([250, 249, 246]) - vignette[:, :, None]*4) / 255)
    background = background.astype(np.float32)
    output.mkdir(parents=True, exist_ok=True)
    sizes = []
    with tempfile.TemporaryDirectory() as temp_dir:
        draw = rasterizer(temp_dir)
        for i in range(frames):
            angle = 2 * math.pi * i / frames
            sin_a, cos_a = math.sin(angle), math.cos(angle)
            right = unit([cos_a, 0, -sin_a])
            view = unit([sin_a*cos_e, sin_e, cos_a*cos_e])
            up = unit(np.cross(view, right))
            to_light = unit(-.52 * right + .58 * unit([sin_a, 0, cos_a]) + [0, .94, 0])
            light = vertex_light(draw, positions, normals, faces, view, to_light)
            colors = np.ascontiguousarray(base_colors * light[:, None], dtype=np.float32)
            screen = project(positions, right, up, view)
            screen[:, 0] = side*.5 + screen[:, 0] * screen_scale
            screen[:, 1] = side*.5 - (screen[:, 1]-mid_y) * screen_scale

            ground_x = side*.5 + (foot @ right) * screen_scale
            ground_y = side*.5 - (foot @ up - mid_y) * screen_scale
            ex = (gx-ground_x) / shadow_radius
            ey = (gy-ground_y) / (shadow_radius*.23)
            shade = .16 * np.exp(-.5*((ex-.22)**2 + (ey-.01)**2))
            shade += .10 * np.exp(-2.6*(ex**2 + ey**2))
            pixels = np.ascontiguousarray(background * (1-shade[:, :, None]), dtype=np.float32)
            render_depth(draw, side, faces, screen, colors, pixels)
            image = linear_to_image(pixels)
            data = encode_webp(image)
            legacy = image.resize((384, 384), Image.Resampling.LANCZOS).convert("RGB")
            legacy.save(output / f"{i:02d}.jpg", format="JPEG", quality=74, optimize=True, progressive=True)
            with tempfile.NamedTemporaryFile(dir=output, delete=False) as staging:
                staging.write(data)
                os.fchmod(staging.fileno(), 0o644)
            Path(staging.name).replace(output / f"{i:02d}.webp")
            sizes.append(len(data))
    print(f"{model.name}: {frames} × {SIZE}px, step {360/frames:g}°, "
          f"{min(sizes):,}–{max(sizes):,} bytes/frame, {sum(sizes):,} bytes total")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--frames", type=int, default=24)
    args = parser.parse_args()
    if args.frames < 1:
        parser.error("--frames must be at least 1")
    render_spin(args.model, args.out, args.frames)
