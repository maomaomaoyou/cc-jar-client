# 滚动条修复进度

## 2026-05-05 第四次修复：完全重写 UI (13:19)

### 架构重新设计

```
#app (flex column, 100vh)
├── .titlebar (40px, flex-shrink:0)
├── .main (flex:1, min-height:0)
│   ├── .sidebar (60px, flex-shrink:0)
│   └── .terminal-wrapper (flex:1, min-height:0)
│       ├── .terminal-header (36px, flex-shrink:0)
│       └── #terminal (flex:1, min-height:0)
│           └── xterm (scrollbar: enabled)
└── .statusbar (28px, flex-shrink:0)
```

### 关键设计原则
1. **高度链**：100vh → app → main → terminal-wrapper → #terminal，每层都用了 flex:1 + min-height:0
2. **固定元素**：titlebar/sidebar/header/statusbar 全加 flex-shrink:0
3. **终端容器**：NO padding, NO overflow, NO CSS 滚动条样式 — 完全交给 xterm
4. **xterm 配置**：scrollbar: { enabled: true }, scrollback: 10000, font: 14px
5. **禁止 CSS 干扰**：没有任何 ::-webkit-scrollbar、overflow 覆盖

### 保留的功能
- 语言切换 (i18n)
- Claude 汉化资源包
- 新手指引
- 快捷面板
- 复制粘贴 / 拖放 / 快捷键
- 窗口聚焦
- PTY resize