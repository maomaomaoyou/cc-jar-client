# Claude Desktop

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Electron](https://img.shields.io/badge/Electron-30-blue.svg)](https://electronjs.org/)
[![Node.js](https://img.shields.io/badge/Node.js-16%2B-green.svg)](https://nodejs.org/)

一个现代化的 **Claude Code** 桌面应用，提供美观的 GUI 界面和便捷的操作体验。

![Claude Desktop Screenshot](screenshot.png)

## ✨ 特性

- 🎨 **Claude 风格设计** - 深色主题 + 橙色强调色，完美还原 Claude 品牌风格
- 🖥️ **内置终端** - 基于 xterm.js 的高性能终端
- ⚡ **快捷操作** - 一键执行 Skills、Help、Clear 等常用命令
- 🎯 **像素图标** - 定制的 Claude 像素风格图标
- 🌐 **多平台支持** - Windows、macOS、Linux（即将支持）
- 🔧 **易于配置** - 支持 CC Switch，中国大陆用户友好

## 📦 安装

### 方法一：一键安装（推荐）

1. 下载最新版本的安装包
2. 解压并运行 `setup.bat`
3. 按提示完成安装

### 方法二：手动安装

```bash
# 克隆仓库
git clone https://github.com/yourusername/claude-desktop.git
cd claude-desktop

# 安装依赖
npm install

# 启动应用
npm start
```

### 前提条件

- **Node.js** 16+ 
- **Claude Code CLI** (可选，安装程序会自动检测)

## 🚀 快速开始

### 对于中国大陆用户

由于 Claude Code 官方 API 在中国大陆访问受限，建议使用 **CC Switch**：

1. 下载并安装 [CC Switch](https://github.com/AliBahaari/Claude-Code-Switch)
2. 配置 API 代理（硅基流动/DeepSeek）
3. 通过 CC Switch 安装 Claude Code
4. 安装 Claude Desktop

详细配置请参考 [CC_SWITCH_GUIDE.md](CC_SWITCH_GUIDE.md)

### 启动应用

- **桌面快捷方式** - 双击 "Claude Desktop"
- **命令行** - 运行 `npm start`

## 🎮 使用指南

### 快捷操作

| 按钮 | 功能 |
|------|------|
| 💻 终端 | 切换到终端视图 |
| ⚡ Skills | 显示已安装的 Skills |
| 🔄 重新加载 | 重新加载 Skills |
| ❓ 帮助 | 显示帮助信息 |
| 🗑️ 清除 | 清屏 |
| 🚪 退出 | 退出 Claude Code |

### 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl+L` | 清屏 |
| `Ctrl++` | 放大字体 |
| `Ctrl+-` | 缩小字体 |
| `Ctrl+0` | 重置字体大小 |
| `F12` | 开发者工具 |

## 🏗️ 项目结构

```
claude-desktop/
├── src/
│   ├── main.js          # Electron 主进程
│   ├── index.html       # 渲染进程页面
│   └── renderer.js      # 终端控制逻辑
├── assets/
│   └── icon.svg         # 应用图标
├── setup.bat            # Windows 安装程序
├── start.bat            # 启动脚本
├── package.json         # 项目配置
├── README.md            # 项目说明
└── CC_SWITCH_GUIDE.md   # CC Switch 配置指南
```

## 🛠️ 开发

### 环境准备

```bash
# 安装依赖
npm install

# 开发模式启动
npm run dev

# 打包应用
npm run build
```

### 技术栈

- **Electron** 30 - 跨平台桌面应用框架
- **xterm.js** 5 - 终端组件
- **node-pty** - 伪终端
- **原生 JavaScript** - 无前端框架依赖

## 📝 配置

### 自定义 Claude Code 路径

如果 Claude Code 安装在非默认位置，编辑 `src/main.js`：

```javascript
const claudePath = '你的自定义路径';
```

### 主题配置

编辑 `src/index.html` 中的 CSS 变量：

```css
:root {
  --claude-bg: #0D0D0D;
  --claude-orange: #D97757;
  /* ... */
}
```

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

### 贡献步骤

1. Fork 本仓库
2. 创建你的特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 📄 许可证

本项目采用 [MIT](LICENSE) 许可证。

## 🙏 致谢

- [Claude Code](https://code.claude.com/) - Anthropic 的命令行工具
- [CC Switch](https://github.com/AliBahaari/Claude-Code-Switch) - Claude Code 代理工具
- [Electron](https://electronjs.org/) - 跨平台桌面应用框架
- [xterm.js](https://xtermjs.org/) - 终端组件

## 📧 联系

如有问题或建议，欢迎通过以下方式联系：

- 提交 [GitHub Issue](https://github.com/yourusername/claude-desktop/issues)
- 发送邮件至: your.email@example.com

---

**注意**: 本项目与 Anthropic 公司无官方关联，Claude 是 Anthropic 的商标。
