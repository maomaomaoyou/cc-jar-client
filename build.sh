#!/bin/bash
# ============================================================
#  CC 罐子客户端 macOS 一键构建脚本
#  不需要任何电脑知识 —— 双击或运行此脚本即可打出 DMG
#  猫又大总管
# ============================================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
CYAN='\033[0;36m'
NC='\033[0m'

banner() {
  echo ""
  echo "╔══════════════════════════════════════════════════════════════╗"
  echo "║        CC 罐子客户端 macOS 一键构建                          ║"
  echo "╚══════════════════════════════════════════════════════════════╝"
  echo ""
}

ok()   { echo -e "  ${GREEN}[✓]${NC} $1"; }
warn() { echo -e "  ${YELLOW}[!]${NC} $1"; }
err()  { echo -e "  ${RED}[✗]${NC} $1"; }
info() { echo -e "  ${CYAN}[i]${NC} $1"; }

# ==================== 1. 环境自检与自动修复 ====================
checkenv() {
  echo "━ 第1步：检查环境 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

  # 检查 Node.js，没有就自动装
  if ! command -v node &> /dev/null; then
    warn "未检测到 Node.js"

    if command -v brew &> /dev/null; then
      info "正在通过 Homebrew 安装 Node.js..."
      brew install node
      ok "Node.js 安装完成"
    else
      err "需要 Node.js 但 Homebrew 也不可用"
      echo ""
      echo "  请先安装 Homebrew (macOS 包管理器):"
      echo "  /bin/bash -c \"\$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)\""
      echo ""
      echo "  装完 Homebrew 后再运行此脚本即可。"
      exit 1
    fi
  fi

  echo "  Node.js  $(node --version)"
  echo "  npm      $(npm --version)"
  echo "  macOS    $(sw_vers -productVersion 2>/dev/null || echo 'unknown')"
  ok "环境就绪"
}

# ==================== 2. 生成图标 ====================
genicon() {
  echo ""
  echo "━ 第2步：生成应用图标 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

  if [ -f "assets/icon.icns" ]; then
    ok "icon.icns 已存在，跳过"
    return
  fi

  if [ ! -f "assets/icon.png" ]; then
    warn "assets/icon.png 不存在，将使用默认图标"
    return
  fi

  info "正在生成 macOS 图标 (icon.icns)..."

  ICONSET="assets/icon.iconset"
  mkdir -p "$ICONSET"

  # 生成各个尺寸的图标 (sips 是 macOS 内置工具)
  sips -z 16 16     assets/icon.png --out "$ICONSET/icon_16x16.png"       2>/dev/null
  sips -z 32 32     assets/icon.png --out "$ICONSET/icon_16x16@2x.png"    2>/dev/null
  sips -z 32 32     assets/icon.png --out "$ICONSET/icon_32x32.png"       2>/dev/null
  sips -z 64 64     assets/icon.png --out "$ICONSET/icon_32x32@2x.png"    2>/dev/null
  sips -z 128 128   assets/icon.png --out "$ICONSET/icon_128x128.png"     2>/dev/null
  sips -z 256 256   assets/icon.png --out "$ICONSET/icon_128x128@2x.png"  2>/dev/null
  sips -z 256 256   assets/icon.png --out "$ICONSET/icon_256x256.png"     2>/dev/null
  sips -z 512 512   assets/icon.png --out "$ICONSET/icon_256x256@2x.png"  2>/dev/null
  sips -z 512 512   assets/icon.png --out "$ICONSET/icon_512x512.png"     2>/dev/null
  sips -z 1024 1024 assets/icon.png --out "$ICONSET/icon_512x512@2x.png"  2>/dev/null

  iconutil -c icns "$ICONSET" -o assets/icon.icns 2>/dev/null
  rm -rf "$ICONSET"

  if [ -f "assets/icon.icns" ]; then
    ok "icon.icns 生成完成"
  else
    warn "icon.icns 生成失败，将用 PNG 替代"
    # electron-builder 在 macOS 上可以降级使用 PNG
  fi
}

# ==================== 3. 安装依赖 ====================
installdeps() {
  echo ""
  echo "━ 第3步：安装项目依赖 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

  if [ ! -d "node_modules" ]; then
    info "首次运行，正在安装依赖..."
    npm install
  else
    info "依赖已存在，跳过 (如需重装请删除 node_modules 目录)"
  fi

  ok "依赖就绪"
}

# ==================== 4. 构建 ====================
build() {
  echo ""
  echo "━ 第4步：构建 macOS 安装包 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

  local arch="${1:-arm64}"
  info "目标架构: $arch"

  if [ "$arch" = "x64" ]; then
    npx electron-builder --mac --x64
  else
    npx electron-builder --mac --arm64
  fi

  ok "构建完成"
}

# ==================== 5. 整理产物 ====================
collect() {
  echo ""
  echo "━ 第5步：整理发布文件 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

  mkdir -p release

  # DMG
  DMG=$(find dist -maxdepth 1 -name "*.dmg" 2>/dev/null | head -1)
  if [ -n "$DMG" ]; then
    cp "$DMG" "release/"
    ok "DMG:  $(basename "$DMG") ($(du -h "$DMG" | cut -f1))"
  fi

  # ZIP
  ZIP=$(find dist -maxdepth 1 -name "*.zip" -not -name "*.blockmap" 2>/dev/null | head -1)
  if [ -n "$ZIP" ]; then
    cp "$ZIP" "release/"
    ok "ZIP:  $(basename "$ZIP") ($(du -h "$ZIP" | cut -f1))"
  fi

  # 兼容旧版 mac  (也放一份在 dist 的醒目位置)
  if [ -n "$DMG" ]; then
    cp "$DMG" "$(dirname "$DMG")/双击我安装-CC罐子客户端.dmg" 2>/dev/null || true
  fi
}

# ==================== 完成 ====================
done_msg() {
  echo ""
  echo "╔══════════════════════════════════════════════════════════════╗"
  echo "║                                                              ║"
  echo "║                      ✨ 构建完成！                            ║"
  echo "║                                                              ║"
  echo "║   安装包位置:  release/  (DMG + ZIP 都有)                    ║"
  echo "║   构建文件:    dist/                                         ║"
  echo "║                                                              ║"
  echo "║   使用方法:                                                   ║"
  echo "║   1. 打开 release 文件夹                                     ║"
  echo "║   2. 双击 .dmg 文件                                          ║"
  echo "║   3. 把 CC罐子客户端 拖到 Applications 文件夹                ║"
  echo "║   4. 从启动台打开即可使用                                     ║"
  echo "║                                                              ║"
  echo "╚══════════════════════════════════════════════════════════════╝"
  echo ""
}

# ==================== 主流程 ====================
main() {
  banner

  # 解析参数
  ARCH="arm64"
  if [ "$1" = "--x64" ] || [ "$1" = "--intel" ]; then
    ARCH="x64"
  elif [ "$1" = "--help" ] || [ "$1" = "-h" ]; then
    echo "用法: ./build.sh [选项]"
    echo ""
    echo "  无参数      构建 Apple Silicon (M1/M2/M3/M4) 版本"
    echo "  --x64       构建 Intel Mac 版本"
    echo "  --help      显示此帮助"
    echo ""
    exit 0
  fi

  checkenv
  genicon
  installdeps
  build "$ARCH"
  collect
  done_msg
}

main "$@"
