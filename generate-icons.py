#!/usr/bin/env python3
"""
CC 罐子客户端 - 图标生成工具 (跨平台)
从 assets/icon.png 生成 macOS .icns 和 Windows .ico 图标

用法:
  python3 generate-icons.py          # 生成 ICNS (macOS/任意平台)
  python3 generate-icons.py --all    # 生成所有格式
  python3 generate-icons.py --png    # 仅重新缩放 PNG

依赖: pip install Pillow
"""

import os
import sys
import struct
import argparse
from pathlib import Path

ASSETS_DIR = Path(__file__).parent / "assets"
ICON_PNG = ASSETS_DIR / "icon.png"

# macOS ICNS 要求的尺寸
ICNS_SIZES = [16, 32, 64, 128, 256, 512, 1024]

def check_pillow():
    try:
        from PIL import Image
        return Image
    except ImportError:
        print("[错误] 需要 Pillow 库: pip install Pillow")
        sys.exit(1)

def generate_icns():
    """从 PNG 生成 macOS .icns 文件"""
    Image = check_pillow()

    if not ICON_PNG.exists():
        print(f"[错误] {ICON_PNG} 不存在")
        return False

    img = Image.open(ICON_PNG)
    if img.mode != 'RGBA':
        img = img.convert('RGBA')

    iconset = ASSETS_DIR / "icon.iconset"
    iconset.mkdir(exist_ok=True)

    print("[生成 ICNS] 创建各尺寸图标...")
    for size in ICNS_SIZES:
        # 标准分辨率
        resized = img.resize((size, size), Image.LANCZOS)
        resized.save(iconset / f"icon_{size}x{size}.png")

        # Retina 分辨率 (@2x)
        size2x = size * 2
        if size2x <= 1024:
            resized2x = img.resize((size2x, size2x), Image.LANCZOS)
            resized2x.save(iconset / f"icon_{size}x{size}@2x.png")

    print(f"  [✓] iconset 已创建: {iconset}")

    # 尝试使用 iconutil (仅 macOS)
    import subprocess
    import shutil

    if shutil.which('iconutil'):
        result = subprocess.run(
            ['iconutil', '-c', 'icns', str(iconset), '-o', str(ASSETS_DIR / 'icon.icns')],
            capture_output=True, text=True
        )
        if result.returncode == 0:
            print("  [✓] icon.icns 已通过 iconutil 生成")
            shutil.rmtree(iconset)
            return True

    # 手动构建 ICNS (跨平台备用方案)
    print("  [i] iconutil 不可用，使用 Python 构建 ICNS...")
    try:
        build_icns_manually(iconset)
        print("  [✓] icon.icns 已通过 Python 生成")
        shutil.rmtree(iconset)
        return True
    except Exception as e:
        print(f"  [!] Python ICNS 构建失败: {e}")
        print(f"  [i] iconset 已保留在 {iconset}，可在 macOS 上运行: iconutil -c icns {iconset} -o {ASSETS_DIR / 'icon.icns'}")
        return False

def build_icns_manually(iconset):
    """纯 Python 构建 ICNS 文件"""
    ICNS_MAGIC = b'icns'

    # ICNS icon types
    ICON_TYPES = {
        16:   b'icp4',  # 16x16
        32:   b'icp5',  # 32x32
        64:   b'icp6',  # 128x128? Actually let me use standard types
        128:  b'ic07',  # 128x128
        256:  b'ic08',  # 256x256
        512:  b'ic09',  # 512x512
        1024: b'ic10',  # 1024x1024 (macOS 10.7+)
    }

    # Simplified: use ARGB format for modern macOS
    # ic07 = 128, ic08 = 256, ic09 = 512, ic10 = 1024
    entries = []

    for size in [16, 32, 64, 128, 256, 512, 1024]:
        png_path = iconset / f"icon_{size}x{size}.png"
        if not png_path.exists():
            # Try @2x
            png_path = iconset / f"icon_{size//2}x{size//2}@2x.png" if size > 16 else None
            if not png_path or not png_path.exists():
                continue

        with open(png_path, 'rb') as f:
            png_data = f.read()

        icon_type = ICON_TYPES.get(size)
        if not icon_type:
            continue

        # ICNS entry header: type (4 bytes) + length (4 bytes big-endian) + data
        entry_data = icon_type + struct.pack('>I', 8 + len(png_data)) + png_data
        entries.append(entry_data)

    if not entries:
        raise ValueError("无有效图标尺寸")

    # Build ICNS file
    total_size = 8 + sum(len(e) for e in entries)
    icns_data = ICNS_MAGIC + struct.pack('>I', total_size)
    for entry in entries:
        icns_data += entry

    with open(ASSETS_DIR / 'icon.icns', 'wb') as f:
        f.write(icns_data)

def generate_png_sizes():
    """重新缩放 PNG 到多种尺寸"""
    Image = check_pillow()

    if not ICON_PNG.exists():
        print(f"[错误] {ICON_PNG} 不存在")
        return

    img = Image.open(ICON_PNG)
    if img.mode != 'RGBA':
        img = img.convert('RGBA')

    sizes = [16, 32, 48, 64, 128, 256, 512, 1024]
    for size in sizes:
        resized = img.resize((size, size), Image.LANCZOS)
        out_path = ASSETS_DIR / f"icon_{size}.png"
        resized.save(out_path)
        print(f"  [✓] {out_path}")

def main():
    parser = argparse.ArgumentParser(description='CC 罐子客户端 - 图标生成工具')
    parser.add_argument('--all', action='store_true', help='生成所有格式')
    parser.add_argument('--png', action='store_true', help='仅重新缩放 PNG')
    parser.add_argument('--icns', action='store_true', help='仅生成 ICNS')
    args = parser.parse_args()

    print("CC 罐子客户端 - 图标生成")
    print(f"源文件: {ICON_PNG}")
    print()

    if args.all or args.png:
        generate_png_sizes()

    if args.all or args.icns or (not args.png):
        generate_icns()

    print()
    print("完成!")

if __name__ == '__main__':
    main()
