#!/bin/bash
# ============================================================
#  CC 罐子客户端 macOS 首次环境配置脚本
#  猫又大总管
# ============================================================

set -e

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║       CC 罐子客户端 macOS 环境配置                            ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# 1. 检查 Homebrew
echo "[1/4] 检查 Homebrew..."
if ! command -v brew &> /dev/null; then
    echo "  [!] Homebrew 未安装"
    echo "  安装 Homebrew:"
    echo "  /bin/bash -c \"\$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)\""
    echo ""
    read -p "  是否现在安装 Homebrew? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
        echo "  [✓] Homebrew 安装完成"
    else
        echo "  [!] 跳过 Homebrew 安装，请手动安装后重试"
        exit 1
    fi
else
    echo "  [✓] Homebrew: $(brew --version | head -1)"
fi

# 2. 检查 Node.js
echo ""
echo "[2/4] 检查 Node.js..."
if ! command -v node &> /dev/null; then
    echo "  [!] Node.js 未安装，正在安装..."
    brew install node
    echo "  [✓] Node.js 安装完成"
else
    echo "  [✓] Node.js: $(node --version)"
    echo "  [✓] npm:     $(npm --version)"
fi

# 3. 检查 Claude Code CLI
echo ""
echo "[3/4] 检查 Claude Code CLI..."
if command -v claude &> /dev/null; then
    echo "  [✓] Claude Code CLI: $(claude --version 2>/dev/null || echo '已安装')"
else
    echo "  [!] Claude Code CLI 未安装"
    echo "  可以通过应用内的 Agent 安装功能一键安装"
fi

# 4. 安装项目依赖
echo ""
echo "[4/4] 安装项目依赖..."
npm install
echo "  [✓] 依赖安装完成"

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║                    环境配置完成！                             ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""
echo "启动应用:"
echo "  npm start"
echo ""
echo "构建 macOS 安装包:"
echo "  ./build.sh"
echo ""
