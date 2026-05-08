// 国际化配置
const i18n = {
  // 当前语言
  currentLang: localStorage.getItem('claudeDesktopLang') || 'zh',

  // 语言包
  messages: {
    zh: {
      // 标题栏
      appTitle: 'CC罐子客户端',
      lockBottom: '回到底部',
      unlockBottom: '回到底部',
      lockBottomTitle: '点击回到底部',
      minimize: '最小化',
      maximize: '最大化/还原',
      close: '关闭',

      // 侧边栏工具提示
      sidebar: {
        terminal: '终端 - 显示/隐藏终端面板',
        skills: 'Skills - 查看所有技能 (/skills)',
        reload: '重新加载 - 刷新所有技能 (/reload-plugins)',
        help: '帮助 - 显示帮助信息 (/help)',
        clear: '清除 - 开启新对话 (/clear)',
        restart: '重启 Claude - 重新启动 Claude Code',
        exit: '退出 - 退出会话 (/exit)',
        guide: '新手指引 - 查看使用说明'
      },

      // 终端区域
      terminal: {
        tabTitle: 'Claude Code',
        skillsBtn: 'Skills',
        helpBtn: 'Help',
        quickActions: '快捷操作',
        quickPanelTitle: '快捷操作',
        skillsAction: 'Skills 列表 (/skills)',
        reloadAction: '重新加载 (/reload-plugins)',
        helpAction: '帮助 (/help)',
        clearAction: '新对话 (/clear)',
        restartAction: '重启 Claude Code',
        exitAction: '退出 (/exit)'
      },

      // 状态栏
      statusbar: {
        running: 'CC 罐子 运行中',
        ready: '就绪',
        terminal: 'Terminal',
        xterm: 'xterm.js'
      },

      // 加载动画
      loading: {
        starting: '正在启动 CC 罐子',
        dots: '...'
      },

      // 新手指引
      guide: {
        title: '欢迎使用 CC 罐子',
        subtitle: '现代化的终端 AI Agent 桌面应用 — 猫又大总管出品，GitHub 开源~',
        sidebarTitle: '侧边栏功能',
        shortcutsTitle: '快捷操作',
        commandsTitle: '常用命令',
        terminalDesc: '显示/隐藏终端面板，这是与终端 Agent 交互的主要区域',
        skillsDesc: '快速执行 /skills 查看所有可用的技能列表',
        reloadDesc: '执行 /reload-plugins 重新加载所有技能',
        helpDesc: '执行 /help 查看终端 Agent 的帮助信息',
        clearDesc: '执行 /clear 开启新对话，清空上下文',
        exitDesc: '执行 /exit 退出终端 Agent 会话',
        toolbarDesc: '终端标签旁有 Skills、Help、快捷操作 按钮，可快速执行常用命令',
        ccSwitchDesc: '中国大陆用户需要使用 CC Switch 配置 API 代理才能正常使用',
        restartDesc: '如果 Agent 启动失败或出现乱码，点击侧边栏的「重启 Claude」按钮重新启动',
        skillsCmd: '查看所有可用的技能列表',
        reloadCmd: '重新加载所有技能',
        clearCmd: '开启新对话，清空上下文',
      dontShowAgain: '下次不再显示',
      ccSwitchBtn: '查看 CC Switch 配置',
      startBtn: '开始使用',
      closeBtn: '关闭',

      // 新增：详细教程
      guideDesc: '通过本教程快速了解 CC 罐子的所有功能',
      // 标题栏
      titlebarTitle: '标题栏',
      hubTitle: 'Hub 面板',
      hubDesc: '点击 Hub 按钮打开面板，查看当前模型、Token 使用量、会话花费、月度统计和账户余额。可设置预算上限。',
      langSwitchTitle: '界面语言切换',
      langSwitchDesc: '切换 CC 罐子界面的显示语言（中文/English），不影响终端 Agent 的回复语言。',
      localePackTitle: 'CC 汉化切换',
      localePackDesc: '切换 Claude Code 的回复语言（中文/English），通过修改 Agent 配置文件实现。',
      cmdsTitle: '命令面板',
      cmdsDesc: '点击打开命令面板，搜索和执行终端 Agent 的 / 命令，查看全部键盘快捷键。',
      modBtnTitle: 'Mod 管理器',
      modBtnDesc: '右下角齿轮按钮，管理已安装的 Mod：启用、禁用（PCL风格改名）、卸载。',
      // 侧边栏
      sidebarTitle2: '侧边栏功能',
      terminalBtnTitle: '终端',
      terminalBtnDesc: '切换到终端视图，这是与终端 Agent 交互的主要区域。',
      skillsBtnTitle: 'Skills 技能列表',
      skillsBtnDesc: '发送 /skills 命令，查看所有可用的 AI 技能扩展列表。',
      reloadBtnTitle: '重新加载',
      reloadBtnDesc: '发送 /reload-plugins 命令，重新加载所有技能和插件。',
      helpBtnTitle: '帮助',
      helpBtnDesc: '发送 /help 命令，显示终端 Agent 的帮助信息和所有可用命令。',
      clearBtnTitle: '清除 / 新对话',
      clearBtnDesc: '发送 /clear 命令，清空当前对话上下文，开始新对话。',
      restartBtnTitle: '重启 Agent',
      restartBtnDesc: '重新启动终端 Agent 进程。如果出现乱码、卡死或启动失败时使用。',
      exitBtnTitle: '退出',
      exitBtnDesc: '发送 /exit 命令，退出当前终端 Agent 会话。',
      agentInstallTitle: 'Agent 安装',
      agentInstallDesc: '打开 Agent 一键安装面板，自动检测并安装 Claude Code、Hermes 等终端 AI 编程助手。',
      guideBtnTitle: '新手指引',
      guideBtnDesc: '重新打开本教程。',
      // 终端区域
      terminalTitle2: '终端区域',
      terminalTabDesc: '终端标签显示已连接的 Agent 会话。点击标签可将焦点切换到终端输入。',
      toolbarSkillsDesc: '终端工具栏的 Skills 按钮，快速执行 /skills 查看技能列表。',
      toolbarHelpDesc: '终端工具栏的 Help 按钮，快速执行 /help 查看帮助。',
      quickPanelDesc: '点击「快捷」按钮打开快捷操作菜单，包含 Skills、重新加载、帮助、新对话、重启、退出等常用操作。',
      // 状态栏
      statusbarTitle: '状态栏',
      statusbarDesc: '底部状态栏显示 Agent 运行状态（绿色指示灯）、终端类型（Terminal + xterm.js）和版本信息。',
      // 键盘快捷键
      shortcutsTitle2: '键盘快捷键',
      shortcutsDesc: '以下快捷键在终端中直接使用（标准终端快捷键）',
      // CC Switch
      ccSwitchTitle2: 'CC Switch 配置',
      ccSwitchDesc2: 'CC Switch 是 CC 罐子的 API 密钥管理工具，用于配置模型代理和查询余额。如果你在中国大陆使用，需要先配置 CC Switch。',
      ccSwitchDetail1: '通过 CC Switch 管理多个 API 代理端点',
      ccSwitchDetail2: '查看各 Provider 的余额和用量统计',
      ccSwitchDetail3: '在 CC 罐子命令行中运行 cc-switch 进行配置'
    },

      // 语言切换
      language: {
        switch: 'English',
        title: '切换语言'
      },

      // 按钮提示
      tooltips: {
        hub: 'Hub - 查看模型、用量和余额',
        langSwitch: '切换界面语言为 English',
        localePack: '切换 Claude Code 回复语言',
        cmds: '命令面板 - 搜索和执行命令',
        lockBottom: '点击回到底部',
        skillsToolbar: 'Skills - 查看所有技能',
        helpToolbar: 'Help - 显示帮助信息',
        quickActions: '快捷操作',
        guideStart: '开始使用 CC 罐子',
        guideCCSwitch: '查看 CC Switch 配置说明'
      },

      // Mod 管理器
      modManager: {
        title: 'Mod 管理器',
        loaded: '已加载',
        notLoaded: '未加载',
        enable: '启用',
        disable: '禁用',
        uninstall: '卸载',
        version: '版本',
        author: '作者',
        permissions: '权限',
        noMods: '暂无 Mod',
        confirmUninstall: '确定要卸载此 Mod 吗？',
        reload: '重载 Mod',
        toggleHint: '点击启用/禁用它',
        uninstallHint: '点击卸载它'
      },

      // 关于
      about: {
        title: '关于 CC 罐子',
        version: '版本',
        author: '开发者',
        authorName: '猫又大总管',
        descLabel: '描述',
        description: '一个现代化的 Claude Code 桌面应用',
        tech: '技术栈',
        techDetail: 'Electron + xterm.js + node-pty',
        repo: '代码仓库',
        close: '关闭'
      }
    },

    en: {
      // Title bar
      appTitle: 'CC罐子客户端',
      lockBottom: 'Scroll to Bottom',
      unlockBottom: 'Scroll to Bottom',
      lockBottomTitle: 'Click to scroll to bottom',
      minimize: 'Minimize',
      maximize: 'Maximize/Restore',
      close: 'Close',

      // Sidebar tooltips
      sidebar: {
        terminal: 'Terminal - Show/Hide terminal panel',
        skills: 'Skills - View all skills (/skills)',
        reload: 'Reload - Refresh all skills (/reload-plugins)',
        help: 'Help - Show help info (/help)',
        clear: 'Clear - Start new conversation (/clear)',
        restart: 'Restart - Restart Claude Code',
        exit: 'Exit - Exit session (/exit)',
        guide: 'Guide - View usage instructions'
      },

      // Terminal area
      terminal: {
        tabTitle: 'Claude Code',
        skillsBtn: 'Skills',
        helpBtn: 'Help',
        quickActions: 'Quick Actions',
        quickPanelTitle: 'Quick Actions',
        skillsAction: 'Skills List (/skills)',
        reloadAction: 'Reload (/reload-plugins)',
        helpAction: 'Help (/help)',
        clearAction: 'New Chat (/clear)',
        restartAction: 'Restart Claude Code',
        exitAction: 'Exit (/exit)'
      },

      // Status bar
      statusbar: {
        running: 'Claude Code Running',
        ready: 'Ready',
        terminal: 'Terminal',
        xterm: 'xterm.js'
      },

      // Loading animation
      loading: {
        starting: 'Starting Claude Code',
        dots: '...'
      },

      // Guide
      guide: {
        title: 'Welcome to CC 罐子',
        subtitle: 'A modern terminal AI agent desktop app — by Cat Master (猫又大总管), open source on GitHub~',
        sidebarTitle: 'Sidebar Functions',
        shortcutsTitle: 'Quick Actions',
        commandsTitle: 'Common Commands',
        terminalDesc: 'Show/Hide terminal panel, the main area for interacting with terminal agents',
        skillsDesc: 'Quickly execute /skills to view all available skills',
        reloadDesc: 'Execute /reload-plugins to reload all skills',
        helpDesc: 'Execute /help to view terminal agent help information',
        clearDesc: 'Execute /clear to start a new conversation and clear context',
        exitDesc: 'Execute /exit to exit terminal agent session',
        toolbarDesc: 'Skills, Help, and Quick Action buttons next to terminal tab for quick access',
        ccSwitchDesc: 'Users in mainland China need to configure API proxy using CC Switch',
        restartDesc: 'If agent fails to start or shows garbled text, click "Restart Agent" button',
        skillsCmd: 'View all available skills',
        reloadCmd: 'Reload all skills',
        clearCmd: 'Start new conversation, clear context',
        dontShowAgain: 'Do not show again',
        ccSwitchBtn: 'View CC Switch Config',
        startBtn: 'Start Using',
      closeBtn: 'Close',

      // New: Detailed tutorial
      guideDesc: 'Learn all features of CC Jar through this guide',
      // Titlebar
      titlebarTitle: 'Title Bar',
      hubTitle: 'Hub Panel',
      hubDesc: 'Click the Hub button to view current model, token usage, session cost, monthly stats, and account balance. You can set a budget limit.',
      langSwitchTitle: 'UI Language Switch',
      langSwitchDesc: 'Switch CC Jar interface language (Chinese/English), does not affect terminal agent reply language.',
      localePackTitle: 'CC Localization Switch',
      localePackDesc: 'Switch Claude Code reply language (Chinese/English) by modifying agent config files.',
      cmdsTitle: 'Command Palette',
      cmdsDesc: 'Open the command palette to search and run terminal agent / commands and view all keyboard shortcuts.',
      modBtnTitle: 'Mod Manager',
      modBtnDesc: 'The gear button at bottom-right corner. Manage installed Mods: enable, disable (PCL style rename), uninstall.',
      // Sidebar
      sidebarTitle2: 'Sidebar Functions',
      terminalBtnTitle: 'Terminal',
      terminalBtnDesc: 'Switch to terminal view, the main area for interacting with terminal agents.',
      skillsBtnTitle: 'Skills List',
      skillsBtnDesc: 'Sends /skills command to view all available AI skill extensions.',
      reloadBtnTitle: 'Reload Plugins',
      reloadBtnDesc: 'Sends /reload-plugins command to reload all skills and plugins.',
      helpBtnTitle: 'Help',
      helpBtnDesc: 'Sends /help command to show terminal agent help info and all available commands.',
      clearBtnTitle: 'Clear / New Chat',
      clearBtnDesc: 'Sends /clear command to clear conversation context and start a new chat.',
      restartBtnTitle: 'Restart Agent',
      restartBtnDesc: 'Restarts the terminal agent process. Use when garbled text, freeze, or startup failure occurs.',
      exitBtnTitle: 'Exit',
      exitBtnDesc: 'Sends /exit command to exit the current terminal agent session.',
      agentInstallTitle: 'Agent Install',
      agentInstallDesc: 'Open the agent one-click install panel to auto-detect and install Claude Code, Hermes and other terminal AI coding assistants.',
      guideBtnTitle: 'User Guide',
      guideBtnDesc: 'Reopen this tutorial.',
      // Terminal Area
      terminalTitle2: 'Terminal Area',
      terminalTabDesc: 'The terminal tab shows the connected agent session. Click to focus on terminal input.',
      toolbarSkillsDesc: 'Skills button in terminal toolbar, quickly runs /skills to view skill list.',
      toolbarHelpDesc: 'Help button in terminal toolbar, quickly runs /help to view help info.',
      quickPanelDesc: 'Click Quick button to open quick actions menu with Skills, Reload, Help, New Chat, Restart, Exit operations.',
      // Status Bar
      statusbarTitle: 'Status Bar',
      statusbarDesc: 'The bottom status bar shows agent running status (green indicator), terminal type (Terminal + xterm.js), and version info.',
      // Keyboard Shortcuts
      shortcutsTitle2: 'Keyboard Shortcuts',
      shortcutsDesc: 'These shortcuts work directly in the terminal (standard terminal shortcuts)',
      // CC Switch
      ccSwitchTitle2: 'CC Switch Configuration',
      ccSwitchDesc2: 'CC Switch is the API key management tool for CC Jar, used to configure model proxies and query balances. If you are in mainland China, configure CC Switch first.',
      ccSwitchDetail1: 'Manage multiple API proxy endpoints through CC Switch',
      ccSwitchDetail2: 'View balance and usage statistics for each provider',
      ccSwitchDetail3: 'Run cc-switch in CC Jar CLI to configure'
    },

      // Language switch
      language: {
        switch: '中文',
        title: 'Switch Language'
      },

      // Tooltips
      tooltips: {
        hub: 'Hub - View model, usage and balance',
        langSwitch: 'Switch UI language to 中文',
        localePack: 'Switch Claude Code reply language',
        cmds: 'Command Palette - Search and run commands',
        lockBottom: 'Click to scroll to bottom',
        skillsToolbar: 'Skills - View all skills',
        helpToolbar: 'Help - Show help info',
        quickActions: 'Quick Actions',
        guideStart: 'Start using CC Jar',
        guideCCSwitch: 'View CC Switch configuration guide'
      },

      // Mod Manager
      modManager: {
        title: 'Mod Manager',
        loaded: 'Loaded',
        notLoaded: 'Not Loaded',
        enable: 'Enable',
        disable: 'Disable',
        uninstall: 'Uninstall',
        version: 'Version',
        author: 'Author',
        permissions: 'Permissions',
        noMods: 'No Mods',
        confirmUninstall: 'Are you sure you want to uninstall this Mod?',
        reload: 'Reload Mods',
        toggleHint: 'Click to enable/disable',
        uninstallHint: 'Click to uninstall'
      },

      // About
      about: {
        title: 'About CC Jar',
        version: 'Version',
        author: 'Developer',
        authorName: 'Cat Master (猫又大总管)',
        descLabel: 'Description',
        description: 'A modern terminal AI agent desktop application',
        tech: 'Tech Stack',
        techDetail: 'Electron + xterm.js + node-pty',
        repo: 'Repository',
        close: 'Close'
      }
    }
  },

  // 获取翻译
  t(key) {
    const keys = key.split('.');
    let value = this.messages[this.currentLang];
    for (const k of keys) {
      if (value && value[k] !== undefined) {
        value = value[k];
      } else {
        // 如果找不到，返回英文或 key 本身
        value = this.messages['en'];
        for (const kk of keys) {
          if (value && value[kk] !== undefined) {
            value = value[kk];
          } else {
            return key;
          }
        }
        return value;
      }
    }
    return value;
  },

  // 切换语言
  switchLanguage() {
    this.currentLang = this.currentLang === 'zh' ? 'en' : 'zh';
    localStorage.setItem('claudeDesktopLang', this.currentLang);
    this.updateUI();
    return this.currentLang;
  },

  // 更新界面
  updateUI() {
    // 更新回到底部按钮
    const lockBtn = document.getElementById('lockBottomBtn');
    if (lockBtn) {
      const span = lockBtn.querySelector('span[data-i18n="lockBottom"], span:not([data-i18n])');
      if (span) {
        span.setAttribute('data-i18n', 'lockBottom');
        span.textContent = this.t('lockBottom');
      }
      lockBtn.setAttribute('title', this.t('lockBottomTitle'));
    }

    // 更新窗口按钮
    const minimizeBtn = document.querySelector('.btn-minimize');
    const maximizeBtn = document.querySelector('.btn-maximize');
    const closeBtn = document.querySelector('.btn-close');
    if (minimizeBtn) minimizeBtn.title = this.t('minimize');
    if (maximizeBtn) maximizeBtn.title = this.t('maximize');
    if (closeBtn) closeBtn.title = this.t('close');

    // 更新界面语言切换按钮（只影响 UI 语言）
    const langBtn = document.getElementById('langSwitchBtn');
    if (langBtn) {
      const span = langBtn.querySelector('span');
      // 显示"点击后切换到的语言"，不是当前语言
      if (span) span.textContent = this.currentLang === 'zh' ? 'English' : '中文';
      langBtn.title = this.currentLang === 'zh' ? 'Switch to English' : '切换为中文';
    }

    // 更新侧边栏工具提示
    const sidebarBtns = document.querySelectorAll('.sidebar-btn');
    const sidebarKeys = ['terminal', 'skills', 'reload', 'help', 'clear', 'restart', 'exit', 'guide'];
    sidebarBtns.forEach((btn, index) => {
      if (sidebarKeys[index]) {
        btn.setAttribute('data-tooltip', this.t(`sidebar.${sidebarKeys[index]}`));
      }
    });

    // 更新终端标签
    const terminalTab = document.querySelector('.terminal-tab');
    if (terminalTab) {
      // 保留状态圆点，只更新文字
      const text = terminalTab.childNodes[terminalTab.childNodes.length - 1];
      if (text) text.textContent = this.t('terminal.tabTitle');
    }

    // 更新工具栏按钮
    const toolbarBtns = document.querySelectorAll('.toolbar-btn');
    if (toolbarBtns[0]) toolbarBtns[0].textContent = this.t('terminal.skillsBtn');
    if (toolbarBtns[1]) toolbarBtns[1].textContent = this.t('terminal.helpBtn');
    if (toolbarBtns[2]) toolbarBtns[2].textContent = this.t('terminal.quickActions');

    // 更新快捷面板
    const quickPanelTitle = document.querySelector('.quick-panel-title');
    if (quickPanelTitle) quickPanelTitle.textContent = this.t('terminal.quickPanelTitle');

    // 更新快捷操作项
    const quickActions = document.querySelectorAll('.quick-action');
    const actionKeys = ['skillsAction', 'reloadAction', 'helpAction', 'clearAction', 'restartAction', 'exitAction'];
    quickActions.forEach((action, index) => {
      if (actionKeys[index]) {
        const span = action.querySelector('span');
        if (span) span.textContent = this.t(`terminal.${actionKeys[index]}`);
      }
    });

    // 更新状态栏
    const statusItems = document.querySelectorAll('.status-item');
    if (statusItems[0]) {
      const text = statusItems[0].querySelector('span:last-child');
      if (text) text.textContent = this.t('statusbar.running');
    }
    if (statusItems[1]) statusItems[1].textContent = this.t('statusbar.ready');

    const statusbarRight = document.querySelectorAll('.statusbar-right span');
    if (statusbarRight[0]) statusbarRight[0].textContent = this.t('statusbar.terminal');
    if (statusbarRight[1]) statusbarRight[1].textContent = this.t('statusbar.xterm');

    // 更新加载动画
    const loadingText = document.querySelector('.loading-text');
    if (loadingText) {
      const baseText = this.t('loading.starting');
      loadingText.innerHTML = `${baseText}<span class="loading-dots"></span>`;
    }

    // 更新动态 tooltip
    this.updateTooltips();

    // 更新新手指引
    this.updateGuide();

    // 更新关于面板
    this.updateAbout();

    console.log(`Language switched to: ${this.currentLang}`);

    // 通知所有模块语言已切换
    window.dispatchEvent(new CustomEvent('i18n-update'));
  },

  // 更新新手指引
  updateGuide() {
    var t = this.t.bind(this);
    var setText = function(id, key) {
      var el = document.getElementById(id);
      if (el) el.textContent = t(key);
    };

    // 标题
    setText('guideMainTitle', 'guide.title');
    setText('guideMainSub', 'guide.subtitle');

    // 各节标题
    setText('guideSecTitlebar', 'guide.titlebarTitle');
    setText('guideSecSidebar', 'guide.sidebarTitle2');
    setText('guideSecTerminal', 'guide.terminalTitle2');
    setText('guideSecStatusbar', 'guide.statusbarTitle');
    setText('guideSecShortcuts', 'guide.shortcutsTitle2');
    setText('guideSecCCSwitch', 'guide.ccSwitchTitle2');

    // 标题栏各功能
    setText('guideHubTitle', 'guide.hubTitle');
    setText('guideHubDesc', 'guide.hubDesc');
    setText('guideLangTitle', 'guide.langSwitchTitle');
    setText('guideLangDesc', 'guide.langSwitchDesc');
    setText('guideLocaleTitle', 'guide.localePackTitle');
    setText('guideLocaleDesc', 'guide.localePackDesc');
    setText('guideCmdsTitle', 'guide.cmdsTitle');
    setText('guideCmdsDesc', 'guide.cmdsDesc');
    setText('guideModTitle', 'guide.modBtnTitle');
    setText('guideModDesc', 'guide.modBtnDesc');

    // 侧边栏各功能
    setText('guideTermBtnTitle', 'guide.terminalBtnTitle');
    setText('guideTermBtnDesc', 'guide.terminalBtnDesc');
    setText('guideSkillsBtnTitle', 'guide.skillsBtnTitle');
    setText('guideSkillsBtnDesc', 'guide.skillsBtnDesc');
    setText('guideReloadBtnTitle', 'guide.reloadBtnTitle');
    setText('guideReloadBtnDesc', 'guide.reloadBtnDesc');
    setText('guideHelpBtnTitle', 'guide.helpBtnTitle');
    setText('guideHelpBtnDesc', 'guide.helpBtnDesc');
    setText('guideClearBtnTitle', 'guide.clearBtnTitle');
    setText('guideClearBtnDesc', 'guide.clearBtnDesc');
    setText('guideRestartBtnTitle', 'guide.restartBtnTitle');
    setText('guideRestartBtnDesc', 'guide.restartBtnDesc');
    setText('guideExitBtnTitle', 'guide.exitBtnTitle');
    setText('guideExitBtnDesc', 'guide.exitBtnDesc');
    setText('guideAgentInstallTitle', 'guide.agentInstallTitle');
    setText('guideAgentInstallDesc', 'guide.agentInstallDesc');
    setText('guideGuideBtnTitle', 'guide.guideBtnTitle');
    setText('guideGuideBtnDesc', 'guide.guideBtnDesc');

    // 终端区域
    setText('guideTermTabTitle', 'guide.terminalBtnTitle');
    setText('guideTermTabDesc', 'guide.terminalTabDesc');
    setText('guideToolbarSkillsTitle', 'guide.skillsBtnTitle');
    setText('guideToolbarSkillsDesc', 'guide.toolbarSkillsDesc');
    setText('guideToolbarHelpTitle', 'guide.helpBtnTitle');
    setText('guideToolbarHelpDesc', 'guide.toolbarHelpDesc');
    setText('guideQuickPanelDesc', 'guide.quickPanelDesc');

    // 状态栏
    setText('guideStatusbarDesc', 'guide.statusbarDesc');

    // 快捷键
    setText('guideShortcutsDesc', 'guide.shortcutsDesc');

    // CC Switch
    setText('guideCCSwitchDesc', 'guide.ccSwitchDesc2');
    setText('guideCCSwitchDetail1', 'guide.ccSwitchDetail1');
    setText('guideCCSwitchDetail2', 'guide.ccSwitchDetail2');
    setText('guideCCSwitchDetail3', 'guide.ccSwitchDetail3');

    // 底部按钮
    setText('guideDontShow', 'guide.dontShowAgain');
    setText('guideCCSwitchBtn', 'guide.ccSwitchBtn');
    setText('guideStartBtn', 'guide.startBtn');
  },

  // 更新关于面板
  updateAbout() {
    var t = this.t.bind(this);
    var setText = function(id, key) {
      var el = document.getElementById(id);
      if (el) el.textContent = t(key);
    };
    setText('aboutTitle', 'about.title');
    setText('aboutDescLabel', 'about.descLabel');
    setText('aboutDesc', 'about.description');
    setText('aboutAuthorLabel', 'about.author');
    setText('aboutAuthor', 'about.authorName');
    setText('aboutTechLabel', 'about.tech');
    setText('aboutTech', 'about.techDetail');
    setText('aboutRepoLabel', 'about.repo');
    setText('aboutCloseBtn', 'about.close');
  },

  // 更新所有动态 tooltip
  updateTooltips() {
    // 遍历所有带 data-tooltip-key 的元素
    const els = document.querySelectorAll('[data-tooltip-key]');
    els.forEach(el => {
      const key = el.getAttribute('data-tooltip-key');
      if (key) {
        el.title = this.t('tooltips.' + key);
      }
    });
  },

  // 初始化
  init() {
    // 从 localStorage 读取保存的语言设置
    const savedLang = localStorage.getItem('claudeDesktopLang');
    if (savedLang && this.messages[savedLang]) {
      this.currentLang = savedLang;
    }
    
    // 页面加载完成后更新界面
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.updateUI());
    } else {
      this.updateUI();
    }
  }
};

// 导出
window.i18n = i18n;
