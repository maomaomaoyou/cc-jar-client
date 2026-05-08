# 更新日志

所有 notable 的更改都将记录在此文件中。

格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.0.0/)，
并且本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### 计划中
- [ ] macOS 支持
- [ ] Linux 支持
- [ ] 多标签页终端
- [ ] 主题切换（亮色/暗色）
- [ ] 会话历史记录
- [ ] 快捷键自定义

## [3.0.0] - 2026-05-08

### 全新设计
- 玻璃拟态 (Glassmorphism) 设计语言
- 深空星云动态背景 (多层径向渐变 + 动画)
- 全局 backdrop-filter 毛玻璃效果
- 旋转渐变 Logo 光环动画
- conic-gradient 加载动画
- 重新设计的侧边栏、标题栏、状态栏
- 全新配色方案：深空黑底 + 青色/紫色渐变强调
- 所有面板均采用玻璃拟态风格
- 类纸主题同步适配

### 改进
- 更流畅的 CSS transition/animation
- cubic-bezier 缓动曲线替代默认 ease
- 统一的 backdrop-filter saturate 处理
- 减小侧边栏宽度 (64px -> 68px，但视觉更轻盈)
- 优化焦点样式和选中文本样式

## [1.0.0] - 2026-05-04

### 新增
- 初始版本发布
- 基于 Electron 的桌面应用框架
- 集成 xterm.js 终端
- Claude 品牌风格 UI 设计
- 快捷操作按钮（Skills、Help、Clear、Exit 等）
- 像素风格 Claude 图标
- 一键安装程序（setup.bat）
- CC Switch 配置支持
- Windows 平台支持

### 功能
- 自动检测并启动 Claude Code CLI
- 终端字体缩放（Ctrl++ / Ctrl+- / Ctrl+0）
- 清屏快捷键（Ctrl+L）
- 开发者工具（F12）
- 窗口控制（最小化/最大化/关闭）
- 状态栏显示运行状态

### 文档
- 完整的 README.md
- CC Switch 配置指南
- 贡献指南
- MIT 许可证

## [0.1.0] - 2026-05-04

### 新增
- 项目初始化
- 基础 Electron 应用结构
- 终端集成原型
