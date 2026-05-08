#!/bin/bash
# ============================================================
#  CC 罐子客户端 macOS 启动脚本 (开发模式)
#  猫又大总管
# ============================================================

echo "启动 CC 罐子客户端 (开发模式)..."
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "[错误] 未检测到 Node.js"
    exit 1
fi

# 检查是否已安装依赖
if [ ! -d "node_modules" ]; then
    echo "[提示] 首次运行，正在安装依赖..."
    npm install
fi

# 启动应用
npm start
