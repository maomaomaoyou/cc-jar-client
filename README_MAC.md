# CC罐子客户端 macOS 版

> Claude Code 的桌面终端封装。玻璃态高级 UI，开箱即用。

<p align="center">
  <img src="assets/icon.png" width="128" alt="CC罐子客户端">
</p>

## 怎么用？超简单

### 方式 1：下载安装包（推荐，无需任何电脑知识）

1. 去 [GitHub Releases](https://github.com/你的用户名/cc-jar-client/releases) 页面
2. 下载最新的 **`CC罐子客户端-x.x.x-arm64.dmg`** (M芯片) 或 `CC罐子客户端-x.x.x-x64.dmg` (Intel芯片)
3. 双击打开 DMG 文件
4. 把「CC罐子客户端」拖进「Applications」文件夹
5. 从启动台打开，搞定

> **不知道自己的 Mac 是什么芯片？** 点左上角  →「关于本机」→ 看「芯片」那一行。是 Apple M 开头的就下 arm64，是 Intel 的就下 x64。

### 方式 2：从源码构建（给开发者）

```bash
./build.sh
```

一条命令打完 DMG。脚本会自动检测并安装缺失的东西。

---

## 功能亮点

| 功能 | 说明 |
|------|------|
| 🤖 Agent 一键安装 | 内置 Claude Code CLI 一键安装，不用开终端敲命令 |
| 🎨 玻璃态 UI | visionOS 风格，毛玻璃材质 + 动态光效 |
| 🌙 双皮肤 | 深色模式 + 棕色模式，菜单栏一键切 |
| 🌐 中文支持 | 界面中英文切换 + Claude Code 汉化资源包 |
| ⚡ 命令面板 | `Ctrl+K` 搜索全部 Claude Code 命令 |
| 📦 Mod 扩展 | 插件系统，可扩展功能和 UI |
| 🔄 自动更新 | 检测新版本，一键下载安装 |

## 系统要求

- macOS 12 (Monterey) 或更新
- Apple Silicon (M1/M2/M3/M4) 或 Intel Mac

## 常见问题

**Q: 打开时提示「无法验证开发者」怎么办？**

去「系统设置 → 隐私与安全性」→ 找到「CC罐子客户端」→ 点「仍要打开」

**Q: 需要提前装 Claude Code 吗？**

不需要。应用内自带一键安装功能，点侧边栏的 📦 按钮就能装。

**Q: Mac 上怎么安装 Claude Code CLI？**

点左侧边栏的「Agent 安装」按钮 → 点 Claude Code 旁边的「安装」→ 自动装好，不用敲任何命令。

## 开源许可

MIT License · 猫又大总管
