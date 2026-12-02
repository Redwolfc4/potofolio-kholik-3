#!/usr/bin/env python3
"""Convert raster portfolio images (JPG/JPEG/PNG) to WebP and compress assets under 10 KB.

Usage examples:
  python3 scripts/optimize-images.py
  python3 scripts/optimize-images.py --max-kb 9.7 --dry-run
  python3 scripts/optimize-images.py --source-rev fc3a393 public/imgPortofolio/*.j*
"""

from __future__ import annotations

import argparse
import io
import os
import subprocess
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SCAN_DIRS = (
    REPO_ROOT / "public" / "imgPortofolio",
    REPO_ROOT / "public" / "docs" / "portofolio" / "preview",
)
DEFAULT_ICO_PATHS = (
    REPO_ROOT / "public" / "favicon.ico",
    REPO_ROOT / "public" / "imgPortofolio" / "pwa-icon152.ico",
    REPO_ROOT / "public" / "imgPortofolio" / "pwa-icon192.ico",
    REPO_ROOT / "public" / "imgPortofolio" / "pwa-icon512.ico",
)
DATA_REF_ROOTS = (
    REPO_ROOT / "src" / "data",
    REPO_ROOT / "src" / "components",
    REPO_ROOT / "public" / "manifest.json",
)

CONVERTIBLE_EXTS = {".jpg", ".jpeg", ".png"}
TEXT_REF_EXTS = {".json", ".ts", ".tsx", ".js", ".mjs"}


def load_source_bytes(path: Path, source_rev: str | None) -> bytes:
    if source_rev:
        rel = path.relative_to(REPO_ROOT).as_posix()
        proc = subprocess.run(
            ["git", "show", f"{source_rev}:{rel}"],
            cwd=REPO_ROOT,
            capture_output=True,
        )
        if proc.returncode == 0 and proc.stdout:
            return proc.stdout
    return path.read_bytes()


def is_logo_asset(path: Path) -> bool:
    rel = path.relative_to(REPO_ROOT).as_posix().lower()
    return "/brands/" in rel or path.name.lower() in {"qualita.webp", "s-techx.webp"}


def clean_white_fringe(im: Image.Image) -> Image.Image:
    """Attenuate bright low-alpha boundary pixels to prevent white halos on dark themes."""
    r, g, b, a = im.split()
    px_r, px_g, px_b, px_a = r.load(), g.load(), b.load(), a.load()
    width, height = im.size
    for y in range(height):
        for x in range(width):
            alpha = px_a[x, y]
            if 0 < alpha < 160 and min(px_r[x, y], px_g[x, y], px_b[x, y]) > 180:
                px_a[x, y] = int(alpha * 0.4)
    return Image.merge("RGBA", (r, g, b, a))


def encode_webp_under_limit(
    raw_bytes: bytes,
    path: Path,
    max_bytes: int,
    max_dim: int,
    force_logo: bool | None = None,
) -> tuple[bytes, tuple[int, int], int] | None:
    logo = is_logo_asset(path) if force_logo is None else force_logo

    with Image.open(io.BytesIO(raw_bytes)) as src:
        src.load()
        has_alpha = src.mode in ("RGBA", "LA") or ("transparency" in src.info)
        im = src.convert("RGBA" if has_alpha else "RGB")

    if logo and im.mode == "RGBA":
        im = clean_white_fringe(im)

    orig_w, orig_h = im.size
    dim_cap = min(max_dim, 408) if logo else max_dim
    scale = min(1.0, dim_cap / max(orig_w, orig_h))
    qualities = (90, 82, 74, 66, 58, 50) if logo else (84, 76, 68, 60, 52, 44, 38)

    for _ in range(14):
        nw = max(1, int(round(orig_w * scale)))
        nh = max(1, int(round(orig_h * scale)))
        resized = im.resize((nw, nh), Image.Resampling.LANCZOS) if (nw, nh) != (orig_w, orig_h) else im
        for q in qualities:
            buf = io.BytesIO()
            resized.save(buf, format="WEBP", quality=q, method=6)
            data = buf.getvalue()
            if len(data) <= max_bytes:
                return data, (nw, nh), q
        scale *= 0.88

    return None


def optimize_ico_under_limit(raw_bytes: bytes, max_bytes: int) -> tuple[bytes, tuple[int, int], int] | None:
    with Image.open(io.BytesIO(raw_bytes)) as src:
        im = src.convert("RGBA")
        for colors in (128, 64, 32, 24, 16):
            quantized = im.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
            buf = io.BytesIO()
            quantized.save(buf, format="ICO", sizes=[im.size])
            data = buf.getvalue()
            if len(data) <= max_bytes:
                return data, im.size, colors
    return None


def update_public_references(replacements: dict[str, str], dry_run: bool) -> list[Path]:
    if not replacements:
        return []

    updated_files: list[Path] = []
    candidates: list[Path] = []
    for root in DATA_REF_ROOTS:
        if not root.exists():
            continue
        if root.is_file():
            candidates.append(root)
        else:
            candidates.extend(p for p in root.rglob("*") if p.is_file() and p.suffix.lower() in TEXT_REF_EXTS)

    for file_path in sorted(candidates):
        original_text = file_path.read_text(encoding="utf-8")
        new_text = original_text
        for old_url, new_url in replacements.items():
            new_text = new_text.replace(old_url, new_url)
        if new_text != original_text:
            updated_files.append(file_path)
            if not dry_run:
                file_path.write_text(new_text, encoding="utf-8")
    return updated_files


def gather_image_targets(explicit_paths: list[str]) -> list[Path]:
    if explicit_paths:
        resolved: list[Path] = []
        for raw in explicit_paths:
            p = (REPO_ROOT / raw).resolve() if not Path(raw).is_absolute() else Path(raw).resolve()
            if p.is_file():
                resolved.append(p)
            elif p.is_dir():
                resolved.extend(sorted(f for f in p.rglob("*") if f.is_file()))
        return resolved

    targets: list[Path] = []
    for scan_dir in DEFAULT_SCAN_DIRS:
        if scan_dir.exists():
            targets.extend(sorted(p for p in scan_dir.rglob("*") if p.is_file()))
    return targets


def main() -> int:
    parser = argparse.ArgumentParser(description="Convert JPG/JPEG/PNG to WebP and compress assets under target KB.")
    parser.add_argument("paths", nargs="*", help="Optional files or directories to process.")
    parser.add_argument("--max-kb", type=float, default=9.67, help="Maximum size in KB (1024-byte KB). Default: 9.67 (~9900 B).")
    parser.add_argument("--max-dim", type=int, default=960, help="Initial max dimension for non-logo images. Default: 960.")
    parser.add_argument("--source-rev", default=None, help="Optional git revision to read original un-shrunk images from.")
    parser.add_argument("--dry-run", action="store_true", help="Report actions without modifying files.")
    parser.add_argument("--keep-originals", action="store_true", help="Keep original JPG/JPEG/PNG files after WebP conversion.")
    parser.add_argument("--no-update-refs", action="store_true", help="Do not rewrite image extensions in src/data.")
    parser.add_argument("--no-ico", action="store_true", help="Skip .ico quantization pass.")
    args = parser.parse_args()

    max_bytes = int(args.max_kb * 1024)
    targets = gather_image_targets(args.paths)
    ref_replacements: dict[str, str] = {}

    for path in targets:
        ext = path.suffix.lower()
        if ext not in CONVERTIBLE_EXTS and ext != ".webp":
            continue

        orig_size = path.stat().st_size
        is_convertible = ext in CONVERTIBLE_EXTS

        if not is_convertible and orig_size <= max_bytes:
            continue

        raw_bytes = load_source_bytes(path, args.source_rev)
        out_path = path.with_suffix(".webp") if is_convertible else path
        result = encode_webp_under_limit(raw_bytes, out_path, max_bytes=max_bytes, max_dim=args.max_dim)
        if result is None:
            print(f"SKIP {path.relative_to(REPO_ROOT)}: could not compress <= {max_bytes} B")
            continue

        data, dims, quality = result
        if not args.dry_run:
            out_path.write_bytes(data)

        rel_in = path.relative_to(REPO_ROOT).as_posix()
        rel_out = out_path.relative_to(REPO_ROOT).as_posix()
        print(
            f"{'[DRY] ' if args.dry_run else ''}OK  "
            f"{orig_size/1024:6.2f} KB -> {len(data)/1024:5.2f} KB | {dims[0]}x{dims[1]} (q={quality}) | {rel_in} -> {rel_out}"
        )

        if is_convertible:
            public_dir = (REPO_ROOT / "public").resolve()
            if path.resolve().is_relative_to(public_dir):
                old_url = "/" + path.resolve().relative_to(public_dir).as_posix()
                new_url = "/" + out_path.resolve().relative_to(public_dir).as_posix()
                ref_replacements[old_url] = new_url

            if not args.keep_originals and not args.dry_run and path != out_path:
                os.remove(path)

    if not args.no_ico and not args.paths:
        for ico_path in DEFAULT_ICO_PATHS:
            if not ico_path.exists():
                continue
            orig_size = ico_path.stat().st_size
            if orig_size <= max_bytes:
                continue
            result = optimize_ico_under_limit(load_source_bytes(ico_path, args.source_rev), max_bytes=max_bytes)
            if result is None:
                print(f"SKIP {ico_path.relative_to(REPO_ROOT)}: ICO > {max_bytes} B")
                continue
            data, dims, colors = result
            if not args.dry_run:
                ico_path.write_bytes(data)
            print(
                f"{'[DRY] ' if args.dry_run else ''}ICO "
                f"{orig_size/1024:6.2f} KB -> {len(data)/1024:5.2f} KB | {dims[0]}x{dims[1]} (colors={colors}) | {ico_path.relative_to(REPO_ROOT)}"
            )

    if ref_replacements and not args.no_update_refs:
        changed = update_public_references(ref_replacements, dry_run=args.dry_run)
        for file_path in changed:
            print(f"{'[DRY] ' if args.dry_run else ''}REF updated: {file_path.relative_to(REPO_ROOT)}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

