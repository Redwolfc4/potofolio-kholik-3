#!/usr/bin/env python3
"""Clean leftover white fringes, halos, and stray specks from transparent brand logos.

Combines ImageMagick 7 (`magick`) near-white transparency + morphological alpha erosion
with Pillow boundary gray-white halo peeling and connected-component speck filtering.
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
from collections import deque
from dataclasses import dataclass
from pathlib import Path
from PIL import Image


@dataclass(frozen=True)
class LogoCleanupProfile:
    path: str
    erode_radius: float = 1.4
    blur_sigma: float = 0.5
    strip_white_fuzz: int | None = None
    boundary_luma_cutoff: int | None = None


DEFAULT_PROFILES = [
    LogoCleanupProfile(
        "public/imgPortofolio/qualita.webp",
        erode_radius=0.9,
        blur_sigma=0.45,
        strip_white_fuzz=28,
        boundary_luma_cutoff=155,
    ),
    LogoCleanupProfile(
        "public/imgPortofolio/brands/alibaba-cloud.webp",
        erode_radius=1.5,
        blur_sigma=0.55,
        strip_white_fuzz=22,
        boundary_luma_cutoff=175,
    ),
    LogoCleanupProfile(
        "public/imgPortofolio/brands/codepolitan.webp",
        erode_radius=1.4,
        blur_sigma=0.5,
        strip_white_fuzz=22,
        boundary_luma_cutoff=175,
    ),
    LogoCleanupProfile(
        "public/imgPortofolio/brands/coding-camp.webp",
        erode_radius=0.9,
        blur_sigma=0.4,
        strip_white_fuzz=28,
        boundary_luma_cutoff=155,
    ),
    LogoCleanupProfile(
        "public/imgPortofolio/brands/haltev.webp",
        erode_radius=1.5,
        blur_sigma=0.5,
        strip_white_fuzz=22,
        boundary_luma_cutoff=175,
    ),
    LogoCleanupProfile(
        "public/imgPortofolio/brands/lincah.webp",
        erode_radius=0.9,
        blur_sigma=0.4,
        strip_white_fuzz=28,
        boundary_luma_cutoff=150,
    ),
    LogoCleanupProfile(
        "public/imgPortofolio/brands/lx-international.webp",
        erode_radius=0.8,
        blur_sigma=0.4,
        strip_white_fuzz=26,
        boundary_luma_cutoff=165,
    ),
    LogoCleanupProfile(
        "public/imgPortofolio/brands/microsoft.webp",
        erode_radius=1.5,
        blur_sigma=0.55,
        strip_white_fuzz=22,
        boundary_luma_cutoff=175,
    ),
    LogoCleanupProfile(
        "public/imgPortofolio/brands/winnicode.webp",
        erode_radius=1.4,
        blur_sigma=0.5,
        strip_white_fuzz=22,
        boundary_luma_cutoff=175,
    ),
]


def is_near_white(r: int, g: int, b: int, min_luma: int = 185, max_chroma: int = 50) -> bool:
    return min(r, g, b) >= min_luma and (max(r, g, b) - min(r, g, b)) <= max_chroma


def peel_boundary_halo(path: Path, max_luma: int) -> int:
    """Peel bright low-chroma pixels on the outer 2px boundary touching transparency."""
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    px = im.load()
    peeled = 0

    for _ in range(2):
        to_clear: list[tuple[int, int]] = []
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                touches_bg = False
                for ny in range(max(0, y - 1), min(h, y + 2)):
                    for nx in range(max(0, x - 1), min(w, x + 2)):
                        if px[nx, ny][3] <= 20:
                            touches_bg = True
                            break
                    if touches_bg:
                        break
                if touches_bg:
                    luma = (r + g + b) / 3.0
                    chroma = max(r, g, b) - min(r, g, b)
                    if (luma >= max_luma and chroma <= 45) or a < 140:
                        to_clear.append((x, y))

        for x, y in to_clear:
            r, g, b, _ = px[x, y]
            px[x, y] = (r, g, b, 0)
        peeled += len(to_clear)

    if peeled > 0:
        im.save(path, format="WEBP", lossless=True, quality=100, method=6)
    return peeled


def remove_stray_specks(path: Path, max_speck_area: int = 60, alpha_threshold: int = 12) -> int:
    """Remove tiny disconnected foreground islands (noise specks)."""
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    px = im.load()

    visited = bytearray(w * h)
    removed = 0

    for sy in range(h):
        for sx in range(w):
            idx = sy * w + sx
            if visited[idx] or px[sx, sy][3] <= alpha_threshold:
                continue

            queue = deque([(sx, sy)])
            visited[idx] = 1
            component: list[tuple[int, int]] = []
            max_alpha = 0
            white_like_count = 0

            while queue:
                cx, cy = queue.popleft()
                component.append((cx, cy))
                r, g, b, a = px[cx, cy]
                if a > max_alpha:
                    max_alpha = a
                if is_near_white(r, g, b):
                    white_like_count += 1

                for ny in range(max(0, cy - 1), min(h, cy + 2)):
                    for nx in range(max(0, cx - 1), min(w, cx + 2)):
                        nidx = ny * w + nx
                        if not visited[nidx] and px[nx, ny][3] > alpha_threshold:
                            visited[nidx] = 1
                            queue.append((nx, ny))

            area = len(component)
            if area <= max_speck_area and (
                max_alpha < 210 or (white_like_count / area) >= 0.65 or area <= 10
            ):
                for cx, cy in component:
                    r, g, b, _ = px[cx, cy]
                    px[cx, cy] = (r, g, b, 0)
                removed += area

    if removed > 0:
        im.save(path, format="WEBP", lossless=True, quality=100, method=6)

    return removed


def run_magick_alpha_cleanup(path: Path, profile: LogoCleanupProfile) -> None:
    """Use ImageMagick 7 morphological alpha erosion and smooth edge ramping."""
    cmd = ["magick", str(path), "-alpha", "set"]
    if profile.strip_white_fuzz is not None:
        cmd.extend(["-fuzz", f"{profile.strip_white_fuzz}%", "-transparent", "white"])
    cmd.extend(
        [
            "-channel",
            "A",
            "-morphology",
            "Erode",
            f"Disk:{profile.erode_radius}",
            "-blur",
            f"0x{profile.blur_sigma}",
            "-level",
            "30%,95%",
            "+channel",
            "-define",
            "webp:lossless=true",
            str(path),
        ]
    )
    subprocess.run(cmd, check=True)


def clean_logo(profile: LogoCleanupProfile, dry_run: bool = False) -> tuple[int, int]:
    path = Path(profile.path)
    if dry_run:
        return 0, 0

    run_magick_alpha_cleanup(path, profile)
    peeled = (
        peel_boundary_halo(path, profile.boundary_luma_cutoff)
        if profile.boundary_luma_cutoff is not None
        else 0
    )
    specks = remove_stray_specks(path)
    return peeled, specks


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Clean white fringes and specks from brand logos using ImageMagick 7 + Pillow."
    )
    parser.add_argument("files", nargs="*", help="Optional specific image paths to clean.")
    parser.add_argument(
        "--erode",
        type=float,
        default=1.4,
        help="Erosion radius in pixels when passing custom files (default: 1.4).",
    )
    parser.add_argument(
        "--fuzz",
        type=int,
        default=24,
        help="Near-white fuzz percentage when passing custom files (default: 24).",
    )
    parser.add_argument(
        "--luma-cutoff",
        type=int,
        default=160,
        help="Boundary gray-white luma cutoff when passing custom files (default: 160).",
    )
    parser.add_argument("--dry-run", action="store_true", help="List targets without modifying files.")
    args = parser.parse_args()

    if not shutil.which("magick"):
        raise SystemExit("Error: ImageMagick 7 (`magick`) is required but not found in PATH.")

    profiles = (
        [
            LogoCleanupProfile(
                path=p,
                erode_radius=args.erode,
                strip_white_fuzz=args.fuzz,
                boundary_luma_cutoff=args.luma_cutoff,
            )
            for p in args.files
        ]
        if args.files
        else DEFAULT_PROFILES
    )

    for profile in profiles:
        target = Path(profile.path)
        if not target.exists():
            print(f"[SKIP] {target} (not found)")
            continue
        peeled, specks = clean_logo(profile, dry_run=args.dry_run)
        mode = "DRY-RUN" if args.dry_run else "CLEANED"
        print(
            f"[{mode}] {target} (erode=Disk:{profile.erode_radius}, peeled={peeled}px, specks_removed={specks}px)"
        )


if __name__ == "__main__":
    main()
