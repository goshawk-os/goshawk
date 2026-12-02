#!/usr/bin/env python3
"""Generate the true-color ANSI Unicode half-block Goshawk OS logo for Fastfetch.

Reads the official coloured Goshawk OS vector-rendered icon (apexos-welcome-icon.png)
using pure Python stdlib (no Pillow required) and outputs a crisp, transparent-background
24-bit TrueColor half-block logo file for Fastfetch (`type: file-raw`).
"""

from __future__ import annotations

import pathlib
import struct
import zlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC_PNG = ROOT / "airootfs" / "usr" / "share" / "pixmaps" / "apexos-welcome-icon.png"
OUT_TXT = ROOT / "airootfs" / "usr" / "share" / "apexos" / "fastfetch-logo.txt"

# 36 cols x 32 pixels = 36 chars wide x 16 terminal rows (matches ~1.15:1 logo aspect ratio)
TARGET_W = 36
TARGET_H = 32
ALPHA_THRESHOLD = 0.42


def read_png_rgba8(path: pathlib.Path) -> tuple[int, int, list[bytearray]]:
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"Not a valid PNG: {path}")

    pos = 8
    idat = bytearray()
    width = height = bit_depth = color_type = 0
    while pos < len(data):
        length = struct.unpack(">I", data[pos : pos + 4])[0]
        ctype = data[pos + 4 : pos + 8]
        chunk = data[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            width, height, bit_depth, color_type = struct.unpack(">IIBB", chunk[:10])
        elif ctype == b"IDAT":
            idat.extend(chunk)
        elif ctype == b"IEND":
            break

    if color_type != 6 or bit_depth not in (8, 16):
        raise ValueError(f"Unsupported PNG format: bit_depth={bit_depth}, color_type={color_type}")

    ch_bytes = bit_depth // 8
    bpp = 4 * ch_bytes
    stride = width * bpp
    raw = zlib.decompress(bytes(idat))

    rows: list[bytearray] = []
    prev = bytearray(stride)
    idx = 0
    for _ in range(height):
        ftype = raw[idx]
        idx += 1
        row = bytearray(raw[idx : idx + stride])
        idx += stride
        if ftype == 1:
            for i in range(bpp, stride):
                row[i] = (row[i] + row[i - bpp]) & 0xFF
        elif ftype == 2:
            for i in range(stride):
                row[i] = (row[i] + prev[i]) & 0xFF
        elif ftype == 3:
            for i in range(stride):
                a = row[i - bpp] if i >= bpp else 0
                b = prev[i]
                row[i] = (row[i] + ((a + b) >> 1)) & 0xFF
        elif ftype == 4:
            for i in range(stride):
                a = row[i - bpp] if i >= bpp else 0
                b = prev[i]
                c = prev[i - bpp] if i >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                row[i] = (row[i] + pr) & 0xFF

        if ch_bytes == 2:
            row8 = bytearray(width * 4)
            row8[0::4] = row[0::8]
            row8[1::4] = row[2::8]
            row8[2::4] = row[4::8]
            row8[3::4] = row[6::8]
            rows.append(row8)
        else:
            rows.append(row)
        prev = row

    return width, height, rows


def sample_grid(
    w: int,
    h: int,
    rows: list[bytearray],
    tw: int = TARGET_W,
    th: int = TARGET_H,
) -> list[list[tuple[int, int, int] | None]]:
    min_x, min_y, max_x, max_y = w, h, 0, 0
    for y in range(h):
        row = rows[y]
        for x in range(w):
            if row[x * 4 + 3] > 20:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y

    bw = max_x - min_x + 1
    bh = max_y - min_y + 1
    grid: list[list[tuple[int, int, int] | None]] = []

    for py in range(th):
        line: list[tuple[int, int, int] | None] = []
        y0 = min_y + py * bh / th
        y1 = min_y + (py + 1) * bh / th
        iy0, iy1 = int(y0), min(h, int(y1) + 1)
        for px in range(tw):
            x0 = min_x + px * bw / tw
            x1 = min_x + (px + 1) * bw / tw
            ix0, ix1 = int(x0), min(w, int(x1) + 1)
            a_sum = r_sum = g_sum = b_sum = cnt = 0
            for yy in range(iy0, iy1):
                row = rows[yy]
                for xx in range(ix0, ix1):
                    a = row[xx * 4 + 3]
                    a_sum += a
                    if a > 0:
                        r_sum += row[xx * 4] * a
                        g_sum += row[xx * 4 + 1] * a
                        b_sum += row[xx * 4 + 2] * a
                    cnt += 1
            avg_a = a_sum / (cnt * 255.0) if cnt else 0.0
            if avg_a >= ALPHA_THRESHOLD and a_sum > 0:
                line.append((int(r_sum / a_sum), int(g_sum / a_sum), int(b_sum / a_sum)))
            else:
                line.append(None)
        grid.append(line)

    return grid


def render_ansi(grid: list[list[tuple[int, int, int] | None]]) -> str:
    th = len(grid)
    tw = len(grid[0])
    out_lines: list[str] = []

    for r in range(0, th, 2):
        parts: list[str] = []
        cur_fg: tuple[int, int, int] | None = None
        cur_bg: tuple[int, int, int] | None = None

        for c in range(tw):
            top = grid[r][c]
            bot = grid[r + 1][c]

            if top is None and bot is None:
                fg, bg, ch = None, None, " "
            elif top is not None and bot is None:
                fg, bg, ch = top, None, "▀"
            elif top is None and bot is not None:
                fg, bg, ch = bot, None, "▄"
            elif top == bot:
                fg, bg, ch = top, None, "█"
            else:
                fg, bg, ch = top, bot, "▀"

            if fg != cur_fg or bg != cur_bg:
                if fg is None and bg is None:
                    parts.append("\x1b[0m")
                elif bg is None:
                    if cur_bg is not None:
                        parts.append(f"\x1b[0;38;2;{fg[0]};{fg[1]};{fg[2]}m")
                    else:
                        parts.append(f"\x1b[38;2;{fg[0]};{fg[1]};{fg[2]}m")
                else:
                    parts.append(
                        f"\x1b[38;2;{fg[0]};{fg[1]};{fg[2]};48;2;{bg[0]};{bg[1]};{bg[2]}m"
                    )
                cur_fg, cur_bg = fg, bg
            parts.append(ch)

        if cur_fg is not None or cur_bg is not None:
            parts.append("\x1b[0m")
        out_lines.append("".join(parts))

    return "\n".join(out_lines) + "\n"


def main() -> None:
    w, h, rows = read_png_rgba8(SRC_PNG)
    grid = sample_grid(w, h, rows)
    ansi = render_ansi(grid)
    OUT_TXT.parent.mkdir(parents=True, exist_ok=True)
    OUT_TXT.write_text(ansi, encoding="utf-8")
    print(f"Wrote {OUT_TXT} ({TARGET_W} cols x {TARGET_H // 2} rows, {len(ansi)} bytes)")


if __name__ == "__main__":
    main()
