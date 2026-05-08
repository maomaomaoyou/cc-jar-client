# Claude Desktop 汉化系统

## 概述

Claude Desktop 现在支持完整的中英文切换功能，包括：

1. **界面汉化** - 应用界面的所有文本（按钮、标签、提示等）
2. **Claude CLI 汉化配置** - 为 Claude Code CLI 提供汉化环境变量

## 文件结构

```
src/
├── locales/
│   ├── zh.json       # 中文语言包
│   └── en.json       # 英文语言包
├── locale-loader.js  # 汉化加载器（主进程 + 渲染进程）
├── i18n.js           # 界面国际化配置
├── renderer.js       # 渲染进程逻辑
└── main.js           # 主进程逻辑
```

## 使用方法

### 1. 切换语言

点击标题栏的 **🌐 English/中文** 按钮，即可在中文和英文之间切换。

切换内容包括：
- ✅ 应用界面所有文本
- ✅ Claude Code CLI 的环境变量配置
- ✅ 新手指引弹窗
- ✅ 所有工具提示

### 2. 语言偏好保存

语言选择会自动保存到 `localStorage`，下次启动应用时会自动恢复上次选择的语言。

### 3. 对 Claude Code CLI 的影响

切换语言后，Claude Code CLI 会收到以下环境变量：

```bash
CLAUDE_LOCALE=zh              # 当前语言代码
CLAUDE_WELCOME_TITLE=...      # 欢迎标题
CLAUDE_WELCOME_SUBTITLE=...   # 欢迎副标题
CLAUDE_INPUT_PREFIX=›         # 输入提示符
LANG=zh_CN.UTF-8              # 系统语言环境
```

**注意**：Claude Code CLI 本身是否显示中文取决于 Anthropic 官方是否支持。这些环境变量可以被社区汉化补丁使用。

## 自定义汉化

### 添加新的语言

1. 在 `src/locales/` 目录下创建新的语言文件，如 `jp.json`：

```json
{
  "name": "日本語",
  "code": "jp",
  "claude": {
    "welcome": {
      "title": "🎉 Claude Code へようこそ",
      ...
    }
  }
}
```

2. 重启应用即可在语言列表中看到新语言

### 修改现有翻译

直接编辑 `src/locales/zh.json` 或 `src/locales/en.json` 文件即可。

## 语言包格式

### 结构说明

```json
{
  "name": "显示名称",
  "code": "语言代码",
  "claude": {
    "welcome": {          // 欢迎信息
      "title": "...",
      "subtitle": "...",
      "description": "...",
      "features": [...],  // 功能列表
      "tip": "..."
    },
    "input": {            // 输入相关
      "prefix": "提示符",
      "placeholder": "占位文本",
      "loading": "加载中提示"
    },
    "commands": {         // 命令相关
      "help": { ... },
      "skills": { ... },
      ...
    },
    "messages": {         // 通用消息
      "thinking": "...",
      "error": "...",
      ...
    },
    "editor": { ... },    // 编辑器操作
    "shell": { ... },     // 命令行操作
    "file": { ... },      // 文件操作
    "tips": { ... },      // 使用技巧
    "errors": { ... }     // 错误信息
  },
  "ui": {                 // 界面文本
    "menu": { ... },
    "buttons": { ... }
  }
}
```

### 参数替换

支持 `{{参数名}}` 格式的参数替换：

```json
{
  "installed": "已安装 {{count}} 个技能"
}
```

代码中使用：
```javascript
localeLoader.translate('claude.commands.skills.installed', { count: 5 });
// 输出: "已安装 5 个技能"
```

## API 参考

### 主进程 (main.js)

```javascript
const { LocaleLoader } = require('./locale-loader');
const localeLoader = new LocaleLoader();

// 加载所有语言包
localeLoader.loadAllLocales();

// 获取当前语言
localeLoader.getCurrentLocale();  // 'zh'

// 切换语言
localeLoader.setLocale('en');  // true/false

// 获取翻译
localeLoader.translate('claude.welcome.title');
localeLoader.translate('claude.commands.skills.installed', { count: 5 });

// 获取可用语言列表
localeLoader.getAvailableLocales();
// [{ code: 'zh', name: '简体中文' }, { code: 'en', name: 'English' }]

// 获取 Claude Code 环境变量配置
localeLoader.getClaudeEnvConfig();
```

### 渲染进程 (renderer.js)

```javascript
// 初始化
const localeRenderer = new LocaleRenderer();
await localeRenderer.init();

// 获取翻译
localeRenderer.t('claude.welcome.title');
localeRenderer.t('claude.commands.skills.installed', { count: 5 });

// 切换语言
await localeRenderer.switchLocale();

// 更新界面
localeRenderer.updateUI();
```

## 注意事项

1. **Claude Code CLI 官方支持**：目前 Anthropic 官方 Claude Code CLI 只有英文版本。本汉化系统提供的是环境变量和界面汉化，实际的 CLI 输出仍由 Anthropic 控制。

2. **社区汉化**：如果社区开发了 Claude Code CLI 的汉化补丁，可以通过读取 `CLAUDE_LOCALE` 环境变量来实现自动切换。

3. **重启生效**：切换语言后，新启动的 Claude Code 会话会使用新的语言环境变量。

## 故障排除

### 语言切换不生效

1. 检查浏览器控制台是否有错误
2. 确认 `src/locales/` 目录下有对应的 `.json` 文件
3. 检查 JSON 文件格式是否正确

### 翻译文本显示为 key

说明对应的翻译 key 在语言包中不存在，检查语言包文件是否完整。

## 贡献

欢迎提交新的语言包或改进现有翻译！请确保：

1. 语言文件格式正确（有效的 JSON）
2. 包含所有必需的 key
3. 遵循现有的命名规范
