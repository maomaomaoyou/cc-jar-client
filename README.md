# CC罐子客户端

> Claude Code 桌面终端封装。玻璃态高级 UI，开箱即用，支持 macOS / Windows。

<p align="center">
  <img src="assets/icon.png" width="128" alt="CC罐子客户端">
</p>

<p align="center">
  <strong>不用敲命令，双击就能用 Claude Code。</strong><br>
  内置 Agent 一键安装、命令面板、中文支持、Mod 扩展。
</p>

---

## 下载安装

### macOS

去 [Releases](../../releases) 页面下载 `.dmg` 文件 → 双击 → 拖到 Applications → 从启动台打开。

| 芯片 | 下载文件 |
|------|---------|
| M1/M2/M3/M4 | `CC罐子客户端-x.x.x-arm64.dmg` |
| Intel | `CC罐子客户端-x.x.x-x64.dmg` |

### Windows

去 [Releases](../../releases) 页面下载 `.exe` 安装程序 → 双击运行。

---

## 功能一览

- 🤖 **Agent 一键安装** —— 点一个按钮自动装好 Claude Code CLI，不需要开终端
- 🎨 **玻璃态 UI** —— visionOS 风格，毛玻璃材质 + 动态光效
- 🌙 **双皮肤** —— 深色模式 + 棕色模式
- 🌐 **中文支持** —— 界面中英切换 + Claude 汉化资源包
- ⚡ **命令面板** —— `Ctrl+K` 打开，搜索所有 Claude Code 命令，点一下执行
- 📦 **Mod 系统** —— 可扩展的插件机制
- 🔄 **自动更新** —— 检测新版本，通知下载安装

---

## 从源码构建

```bash
# macOS
./build.sh           # Apple Silicon (M1~M4)
./build.sh --x64     # Intel Mac

# Windows
build.bat
```

构建产物在 `dist/` 目录。

### 开发运行

```bash
npm install
npm start
```

---

## 项目结构

```
├── src/
│   ├── main.js           # Electron 主进程
│   ├── renderer.js        # UI 渲染进程
│   ├── index.html         # 界面
│   ├── locale-loader.js   # 多语言
│   └── mod-loader.js      # Mod 系统
├── assets/                # 图标
├── build.sh               # macOS 一键构建
├── package.json
└── .github/workflows/     # 自动构建发布
```

## 技术栈

Electron · xterm.js · node-pty · 原生 JavaScript

## 许可证

MIT · 猫又大总管
