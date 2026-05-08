const { app, BrowserWindow, ipcMain, Menu, shell, dialog } = require('electron');
const path = require('path');
const os = require('os');
const fs = require('fs');
const pty = require('node-pty');

// 引入 autoUpdater - 延迟加载避免启动错误
let autoUpdater = null;
try {
  const { autoUpdater: au } = require('electron-updater');
  autoUpdater = au;
} catch (e) {
  console.log('[Main] electron-updater not available:', e.message);
}

// 引入汉化加载器
const { LocaleLoader } = require('./locale-loader');

// 引入 Mod 加载器
const modLoader = require('./mod-loader');

// 初始化汉化加载器
const localeLoader = new LocaleLoader();
localeLoader.loadAllLocales();

// 保持窗口对象的全局引用，防止被垃圾回收
let mainWindow;
let ptyProcess;

function createWindow() {
  // 创建浏览器窗口 - 增大尺寸以容纳 Claude Code 的界面
  mainWindow = new BrowserWindow({
    width: 1800,
    height: 1100,
    minWidth: 1400,
    minHeight: 900,
    title: 'CC罐子客户端',
    icon: path.join(__dirname, '../assets/icon.png'),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true
    },
    titleBarStyle: 'hiddenInset', // macOS 风格标题栏
    show: false // 先不显示，等加载完成再显示
  });

  // 加载应用页面
  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  // 开发工具 - 调试时启用
  // mainWindow.webContents.openDevTools();

  // 窗口加载完成后显示
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    
    // 加载 Mod（静默）
    setTimeout(() => {
      modLoader.loadAllMods();
    }, 3000);
    
    // 延迟启动 Claude Code，等待前端终端初始化完成
    setTimeout(() => {
      syncClaudeLanguage();
      startClaudeCode();
    }, 2000);
  });

  // 窗口关闭事件
  mainWindow.on('closed', () => {
    mainWindow = null;
    if (ptyProcess) {
      ptyProcess.kill();
      ptyProcess = null;
    }
  });

  // 创建菜单
  createMenu();

  // 初始化 Mod 加载器
  modLoader.init(mainWindow);
  }

// ==================== App 设置管理 ====================
const appSettingsPath = path.join(app.getPath('userData'), 'app-settings.json');

function loadAppSettings() {
  try {
    if (fs.existsSync(appSettingsPath)) {
      return JSON.parse(fs.readFileSync(appSettingsPath, 'utf8'));
    }
  } catch(e) { console.error('[AppSettings] Load failed:', e.message); }
  return {};
}

function saveAppSettings(settings) {
  try {
    fs.writeFileSync(appSettingsPath, JSON.stringify(settings, null, 2), 'utf8');
    return true;
  } catch(e) { console.error('[AppSettings] Save failed:', e.message); return false; }
}

// ==================== Agent 路径查找 ====================
// 获取平台特定的 agent 可执行文件路径
function getPlatformAgentPaths(agentName) {
  const isWin = process.platform === 'win32';
  const isMac = process.platform === 'darwin';
  const isLinux = process.platform === 'linux';

  if (agentName === 'claude') {
    const paths = [];
    if (isMac || isLinux) {
      paths.push(
        // Homebrew (Apple Silicon / Intel)
        '/opt/homebrew/bin/claude',
        '/usr/local/bin/claude',
        // npm global
        path.join(os.homedir(), '.npm-global', 'bin', 'claude'),
        // CC 罐子一键安装路径
        path.join(os.homedir(), '.cc-jar-agents', 'node_modules', '.bin', 'claude'),
        // 开发环境
        path.join(os.homedir(), 'node_modules', '.bin', 'claude'),
        '/usr/local/lib/node_modules/@anthropic-ai/claude-code/bin/claude.js',
        // nvm
        path.join(os.homedir(), '.nvm', 'versions', 'node'),
      );
    }
    // Windows also supports local cc-jar-agents
    if (isWin) {
      paths.push(
        path.join(os.homedir(), '.cc-jar-agents', 'node_modules', '.bin', 'claude.cmd'),
        path.join(os.homedir(), '.cc-jar-agents', 'node_modules', '.bin', 'claude'),
      );
    }
    // Windows paths (keep for compatibility)
    paths.push(
      path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'),
      path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'claude.exe'),
      path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'claude.cmd'),
      path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'claude'),
      'C:\\Program Files\\nodejs\\claude.exe',
      'C:\\Program Files\\nodejs\\claude.cmd',
    );
    return paths;
  }

  if (agentName === 'hermes') {
    const paths = [];
    if (isMac || isLinux) {
      paths.push(
        '/opt/homebrew/bin/hermes',
        '/usr/local/bin/hermes',
        path.join(os.homedir(), '.npm-global', 'bin', 'hermes'),
      );
    }
    paths.push(
      path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'hermes.cmd'),
      path.join(os.homedir(), 'AppData', 'Roaming', 'npm', 'hermes'),
      'C:\\Program Files\\nodejs\\hermes.cmd',
    );
    return paths;
  }

  return [];
}

const AGENT_CONFIGS = {
  claude: {
    name: 'Claude Code',
    get possiblePaths() { return getPlatformAgentPaths('claude'); }
  },
  hermes: {
    name: 'Hermes Agent',
    get possiblePaths() { return getPlatformAgentPaths('hermes'); }
  }
};

function findAgentPath(agentId) {
  const cfg = AGENT_CONFIGS[agentId];
  if (!cfg) return null;
  for (const p of cfg.possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  // Try which/where as fallback
  try {
    const { execSync } = require('child_process');
    const whichCmd = process.platform === 'win32' ? 'where' : 'which';
    const lookupName = agentId === 'claude' ? 'claude' : agentId;
    const result = execSync(`${whichCmd} ${lookupName} 2>/dev/null || true`, { encoding: 'utf8', timeout: 5000 }).trim();
    if (result) {
      const firstLine = result.split('\n')[0].trim();
      if (firstLine && fs.existsSync(firstLine)) return firstLine;
    }
  } catch (e) {}
  // Fallback: assume it's on PATH
  return agentId === 'claude' ? 'claude' : (agentId === 'hermes' ? 'hermes' : null);
}

function detectInstalledAgents() {
  const installed = [];
  for (const [id, cfg] of Object.entries(AGENT_CONFIGS)) {
    const p = findAgentPath(id);
    if (p) {
      installed.push({ id, name: cfg.name, path: p });
    }
  }
  // Claude 兜底：即使路径查找失败也认为已安装（可能在 PATH 中）
  if (!installed.find(a => a.id === 'claude')) {
    installed.push({ id: 'claude', name: 'Claude Code', path: 'claude' });
  }
  return installed;
}

// ==================== 启动 Agent ====================
async function startAgent(agentOverride) {
  const installed = detectInstalledAgents();
  
  // 决定是否自动启动
  let targetAgent = null;
  
  if (agentOverride) {
    // 明确指定 → 启动
    targetAgent = installed.find(a => a.id === agentOverride);
  } else if (installed.length === 1) {
    // 只有一个 → 自动启动
    targetAgent = installed[0];
  }
  // 多个 + 无指定 → targetAgent 为 null，不自动启动

  if (installed.length === 0) {
    mainWindow.webContents.send('terminal-data', '\r\n\x1b[31m╔══════════════════════════════════════════════════════════════╗\x1b[0m\r\n');
    mainWindow.webContents.send('terminal-data', '\x1b[31m║     错误: 未找到任何可用的 Agent                             ║\x1b[0m\r\n');
    mainWindow.webContents.send('terminal-data', '\x1b[31m╚══════════════════════════════════════════════════════════════╝\x1b[0m\r\n\r\n');
    mainWindow.webContents.send('claude-start-failed');
    return;
  }

  // 创建 PTY
  const shell = process.platform === 'win32' ? 'powershell.exe' : 'bash';
  mainWindow.webContents.send('terminal-data', '\x1b[36m[CC 罐子] 正在启动终端...\x1b[0m\r\n');

  const defaultCols = 100;
  const defaultRows = 60;
  const localeEnv = localeLoader.getClaudeEnvConfig();

  // 将 CC 罐子一键安装路径加入 PATH（Agent 安装后可直接使用）
  const ccJarBin = process.platform === 'win32'
    ? path.join(os.homedir(), '.cc-jar-agents', 'node_modules', '.bin')
    : path.join(os.homedir(), '.cc-jar-agents', 'node_modules', '.bin');
  const extraPath = process.platform === 'win32'
    ? `${ccJarBin};${process.env.PATH || ''}`
    : `${ccJarBin}:${process.env.PATH || ''}`;

  try {
    ptyProcess = pty.spawn(shell, [], {
      name: 'xterm-256color',
      cols: defaultCols,
      rows: defaultRows,
      cwd: os.homedir(),
      env: {
        ...process.env,
        PATH: extraPath,
        TERM: 'xterm-256color',
        COLORTERM: 'truecolor',
        ...localeEnv
      }
    });
  } catch (err) {
    console.error('Failed to spawn PTY:', err);
    mainWindow.webContents.send('terminal-data', `\r\n\x1b[31m[CC 罐子] 启动终端失败: ${err.message}\x1b[0m\r\n`);
    mainWindow.webContents.send('claude-start-failed');
    return;
  }

  // PTY 输出转发到渲染进程
  ptyProcess.onData((data) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      try { mainWindow.webContents.send('terminal-data', data); } catch (err) { }
    }
  });

  ptyProcess.onExit((code) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      const currentName = targetAgent ? targetAgent.name : 'Agent';
      mainWindow.webContents.send('terminal-data', `\r\n\x1b[31m[CC 罐子] ${currentName} 已退出 (代码: ${code.exitCode})\x1b[0m\r\n`);
    }
  });

  if (targetAgent) {
    // 自动启动
    sendAgentCommand(targetAgent.path, targetAgent.name, defaultCols, defaultRows);
  } else {
    // 多个 agent：只提示，不启动
    mainWindow.webContents.send('terminal-data', '\r\n\x1b[36m[CC 罐子] 检测到多个 Agent，请通过下方按钮选择启动\x1b[0m\r\n');
  }

  // 通知前端所有 agent 信息
  mainWindow.webContents.send('agents-detected', {
    agents: installed.map(a => ({ id: a.id, name: a.name })),
    current: targetAgent ? targetAgent.id : null
  });
}

// 发送 agent 启动命令到 PTY (跨平台)
function sendAgentCommand(agentPath, agentName, cols, rows) {
  if (!ptyProcess) {
    mainWindow.webContents.send('terminal-data', '\r\n\x1b[31m[CC 罐子] 错误: PTY 未就绪\x1b[0m\r\n');
    return;
  }

  mainWindow.webContents.send('terminal-data', `\r\n\x1b[36m[CC 罐子] 正在启动 ${agentName}...\x1b[0m\r\n`);

  const isWin = process.platform === 'win32';

  // 跨平台命令构建
  let commands;
  if (isWin) {
    commands = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      '[Console]::InputEncoding  = [System.Text.Encoding]::UTF8',
      `& "${agentPath}"`
    ];
  } else {
    // macOS/Linux: set locale then run agent directly
    commands = [
      `export LANG=${localeLoader.getClaudeEnvConfig().LANG || 'zh_CN.UTF-8'}`,
      `export LC_ALL=${localeLoader.getClaudeEnvConfig().LC_ALL || 'zh_CN.UTF-8'}`,
      `"${agentPath}"`
    ];
  }

  commands.forEach((cmd, index) => {
    setTimeout(() => {
      if (ptyProcess) {
        ptyProcess.write(cmd + '\r');
      }
    }, index * 300);
  });

  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('terminal-data', '\r\n\x1b[33m[CC 罐子] 提示: 如果长时间无响应，请检查网络连接或 CC Switch 配置\x1b[0m\r\n');
      mainWindow.webContents.send('claude-start-timeout');
    }
  }, 15000);
}

// ==================== 重启 Agent (跨平台) ====================
function restartAgent() {
  const agentPath = findAgentPath('claude') || findAgentPath('hermes');
  if (!agentPath) {
    mainWindow.webContents.send('terminal-data', '\r\n\x1b[31m[CC 罐子] 错误: 找不到任何 Agent CLI\x1b[0m\r\n');
    return;
  }

  const localeEnv = localeLoader.getClaudeEnvConfig();
  const isWin = process.platform === 'win32';

  if (ptyProcess) {
    mainWindow.webContents.send('terminal-data', '\r\n\x1b[36m[CC 罐子] 正在重新启动 Agent...\x1b[0m\r\n');

    ptyProcess.write('\x03'); // Ctrl+C
    setTimeout(() => {
      if (isWin) {
        ptyProcess.write("[Console]::OutputEncoding = [System.Text.Encoding]::UTF8\r[Console]::InputEncoding = [System.Text.Encoding]::UTF8\r\r");
        ptyProcess.write("Clear-Host\r");
      } else {
        ptyProcess.write("clear\r");
      }

      setTimeout(() => {
        let setLangCmd;
        if (isWin) {
          setLangCmd = `$env:LANG = "${localeEnv.LANG || 'zh_CN.UTF-8'}"\r$env:LC_ALL = "${localeEnv.LC_ALL || 'zh_CN.UTF-8'}"\r`;
        } else {
          setLangCmd = `export LANG="${localeEnv.LANG || 'zh_CN.UTF-8'}"\rexport LC_ALL="${localeEnv.LC_ALL || 'zh_CN.UTF-8'}"\r`;
        }
        ptyProcess.write(setLangCmd);

        setTimeout(() => {
          const startCmd = isWin ? `& "${agentPath}"\r` : `"${agentPath}"\r`;
          ptyProcess.write(startCmd);
        }, 300);
      }, 500);
    }, 500);
  }
}

// 兼容旧调用
function findClaudePath() { return findAgentPath('claude'); }
async function startClaudeCode() { await startAgent(); }
function restartClaudeCode() { restartAgent(); }

// 同步 Claude settings.json 中的语言设置
function syncClaudeLanguage() {
  try {
    var settings = {};
    if (fs.existsSync(claudeSettingsPath)) {
      settings = JSON.parse(fs.readFileSync(claudeSettingsPath, 'utf8'));
    }
    var currentLocale = localeLoader.getCurrentLocale();
    if (currentLocale === 'zh') {
      if (settings.language !== 'Chinese') {
        settings.language = 'Chinese';
        fs.writeFileSync(claudeSettingsPath, JSON.stringify(settings, null, 2), 'utf8');
        console.log('[Main] Synced Claude language to Chinese');
      }
    } else {
      if (settings.language === 'Chinese') {
        delete settings.language;
        fs.writeFileSync(claudeSettingsPath, JSON.stringify(settings, null, 2), 'utf8');
        console.log('[Main] Removed Claude language setting (English)');
      }
    }
  } catch (err) {
    console.error('[Main] Failed to sync Claude language:', err);
  }
}

// IPC 通信
ipcMain.on('terminal-input', (event, data) => {
  // console.log('Received terminal input:', JSON.stringify(data));
  if (ptyProcess) {
    try {
      ptyProcess.write(data);
    } catch (err) {
      // 忽略 PTY 写入错误（可能终端已关闭）
      // console.error('Error writing to PTY:', err);
    }
  }
});

ipcMain.on('terminal-resize', (event, { cols, rows }) => {
  // console.log(`Resizing PTY to: ${cols}x${rows}`);
  if (ptyProcess) {
    try {
      ptyProcess.resize(cols, rows);
    } catch (err) {
      // 忽略 PTY resize 错误
      // console.error('Error resizing PTY:', err);
    }
  }
});

// ===== WorkBuddy 式主题同步 =====
// 核心思路：localStorage 由 Electron 自动持久化，不需要手写文件

// 渲染进程启动后发送当前主题来同步菜单勾选状态
ipcMain.on('theme-sync-on-start', (event, theme) => {
  console.log('[Main] theme-sync-on-start:', theme);
  try {
    updateThemeMenu(theme);
  } catch (err) {
    console.error('[Main] Failed to sync theme menu on start:', err);
  }
});

// 皮肤切换时更新菜单
ipcMain.on('theme-changed', (event, theme) => {
  console.log('[Main] theme-changed:', theme);
  try {
    updateThemeMenu(theme);
  } catch (err) {
    console.error('[Main] Failed to update theme menu:', err);
  }
});

// 窗口控制
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

// 快捷功能
ipcMain.on('quick-action', (event, action) => {
  if (!ptyProcess) return;
  
  switch (action) {
    case 'skills':
      ptyProcess.write('/skills\r');
      break;
    case 'clear':
      ptyProcess.write('/clear\r');
      break;
    case 'exit':
      ptyProcess.write('/exit\r');
      break;
    case 'help':
      ptyProcess.write('/help\r');
      break;
    case 'reload':
      ptyProcess.write('/reload-plugins\r');
      break;
    case 'restart':
      restartClaudeCode();
      break;
  }
});

// 打开 CC Switch 指南
ipcMain.on('open-cc-switch-guide', () => {
  const guidePath = path.join(__dirname, '..', 'CC_SWITCH_GUIDE.md');
  if (fs.existsSync(guidePath)) {
    // 在终端中显示指南内容 (跨平台: cat 用于 Unix, type 用于 Windows)
    if (ptyProcess) {
      const isWin = process.platform === 'win32';
      ptyProcess.write(isWin ? `type "${guidePath}"\r` : `cat "${guidePath}"\r`);
    }
  } else {
    // 如果文件不存在，打开 GitHub 链接
    shell.openExternal('https://github.com/AliBahaari/Claude-Code-Switch');
  }
});

ipcMain.on('open-external', (event, url) => {
  if (url) shell.openExternal(url);
});

// Agent 状态检测 (跨平台) —— 优先用文件系统检测，不依赖 shell PATH
ipcMain.on('agent-check', async (event, { id, cmd }) => {
  // 1. 先用文件系统检查已知路径
  const foundPath = findAgentPath(id);
  if (foundPath && fs.existsSync(foundPath)) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('agent-check-result', { id, success: true });
    }
    return;
  }

  // 2. 回退到 shell 命令检查
  try {
    const { exec } = require('child_process');
    const options = { timeout: 8000 };
    if (process.platform === 'win32') options.windowsHide = true;
    exec(cmd, options, (error, stdout) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('agent-check-result', {
          id,
          success: !error && stdout.length > 0
        });
      }
    });
  } catch (e) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('agent-check-result', { id, success: false });
    }
  }
});

// 检测已安装 Agent
ipcMain.handle('detect-agents', async () => {
  const installed = detectInstalledAgents();
  return {
    agents: installed.map(a => ({ id: a.id, name: a.name })),
    count: installed.length
  };
});

// 用户选择 Agent 后，直接发送启动命令到终端
ipcMain.on('start-specific-agent', (event, agentId) => {
  const agentPath = findAgentPath(agentId);
  const cfg = AGENT_CONFIGS[agentId];
  const agentName = cfg ? cfg.name : agentId;
  
  if (!agentPath) {
    mainWindow.webContents.send('terminal-data', `\r\n\x1b[31m[CC 罐子] 错误: 找不到 ${agentName} CLI\x1b[0m\r\n`);
    return;
  }

  if (!ptyProcess) {
    mainWindow.webContents.send('terminal-data', '\r\n\x1b[31m[CC 罐子] 错误: 终端未就绪\x1b[0m\r\n');
    return;
  }

  // 通知前端
  mainWindow.webContents.send('agent-started', { id: agentId, name: agentName });

  // 直接写入命令到 PTY (跨平台)
  mainWindow.webContents.send('terminal-data', `\r\n\x1b[36m[CC 罐子] 正在启动 ${agentName}...\x1b[0m\r\n`);

  const isWin = process.platform === 'win32';
  const localeEnv = localeLoader.getClaudeEnvConfig();

  let cmds;
  if (isWin) {
    cmds = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      '[Console]::InputEncoding  = [System.Text.Encoding]::UTF8',
      `& "${agentPath}"`
    ];
  } else {
    cmds = [
      `export LANG="${localeEnv.LANG || 'zh_CN.UTF-8'}"`,
      `export LC_ALL="${localeEnv.LC_ALL || 'zh_CN.UTF-8'}"`,
      `"${agentPath}"`
    ];
  }

  cmds.forEach((cmd, i) => {
    setTimeout(() => {
      if (!ptyProcess) return;
      ptyProcess.write(cmd + '\r');
      mainWindow.webContents.send('terminal-data', `\x1b[90m[debug] 已发送命令 ${i+1}/${cmds.length}\x1b[0m\r\n`);
    }, i * 400);
  });
});

// 文件夹选择对话框（用于 Agent 安装路径选择）
ipcMain.handle('select-folder', async () => {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '选择 Agent 安装目录',
    properties: ['openDirectory', 'createDirectory'],
    message: 'Agent 将安装到此目录下的 node_modules 中'
  });
  return result.canceled ? null : result.filePaths[0];
});

// 更新皮肤菜单的选中状态
let currentThemeForMenu = 'paper'; // 保存当前主题用于构建菜单

function updateThemeMenu(theme) {
  currentThemeForMenu = theme;
  const menu = Menu.getApplicationMenu();
  if (!menu) return;

  // 查找视图菜单下的皮肤子菜单
  const viewMenu = menu.items.find(item => item.label === '视图');
  if (!viewMenu || !viewMenu.submenu) return;

  const skinMenu = viewMenu.submenu.items.find(item => item.label === '皮肤');
  if (!skinMenu || !skinMenu.submenu) return;

  // 更新 radio 选中状态
  skinMenu.submenu.items.forEach(item => {
    if (item.type === 'radio') {
      if (item.label === '深色模式') {
        item.checked = (theme === 'dark');
      } else if (item.label === '棕色模式') {
        item.checked = (theme === 'paper');
      }
    }
  });

  // Electron 的 Menu 是只读的，必须重新构建整个菜单才能更新 checked 状态
  // 使用 menu.items 构建新的模板
  const newTemplate = rebuildMenuTemplate(menu, theme);
  const newMenu = Menu.buildFromTemplate(newTemplate);
  Menu.setApplicationMenu(newMenu);
}

// 从现有菜单构建模板（用于更新 checked 状态）
function rebuildMenuTemplate(menu, theme) {
  // 递归转换菜单项为模板格式
  function convertItem(item) {
    if (item.type === 'separator') {
      return { type: 'separator' };
    }
    if (item.type === 'submenu') {
      return {
        label: item.label,
        submenu: item.submenu.items.map(subItem => convertItem(subItem))
      };
    }
    // 普通菜单项或 radio 项
    const templateItem = {
      label: item.label,
      type: item.type
    };
    if (item.type === 'radio') {
      // 更新 checked 状态
      if (item.label === '深色模式') {
        templateItem.checked = (theme === 'dark');
      } else if (item.label === '棕色模式') {
        templateItem.checked = (theme === 'paper');
      }
      // 保留 click handler 的引用（如果存在）
      templateItem.click = item.click;
    } else if (item.click) {
      templateItem.click = item.click;
    }
    if (item.role) {
      templateItem.role = item.role;
    }
    if (item.accelerator) {
      templateItem.accelerator = item.accelerator;
    }
    return templateItem;
  }

  return menu.items.map(item => convertItem(item));
}

// 创建菜单
function createMenu() {
  // 菜单初始使用默认 paper 主题
  // 渲染进程加载后会通过 'theme-sync-on-start' IPC 同步实际主题
  // 这是 WorkBuddy 的做法：不读文件，等 renderer 就绪后同步
  let savedTheme = 'paper';

  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '新建窗口',
          accelerator: 'CmdOrCtrl+N',
          click: () => createWindow()
        },
        { type: 'separator' },
        {
          label: '退出',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => app.quit()
        }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { type: 'separator' },
        {
          label: '全选',
          accelerator: 'CmdOrCtrl+A',
          click: () => {
            if (mainWindow) mainWindow.webContents.send('terminal-select-all');
          }
        },
        {
          label: '清除终端',
          click: () => {
            if (ptyProcess) ptyProcess.write('clear\r');
          }
        },
        { role: 'selectall', label: '全选(原始)' }
      ]
    },
    {
      label: '视图',
      submenu: [
        {
          label: '重新加载',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            if (mainWindow) mainWindow.reload();
          }
        },
        { type: 'separator' },
        {
          label: '皮肤',
          submenu: [
            {
              label: '深色模式',
              type: 'radio',
              checked: (savedTheme === 'dark'),
              click: () => {
                if (mainWindow) mainWindow.webContents.send('switch-theme', 'dark');
              }
            },
            {
              label: '棕色模式',
              type: 'radio',
              checked: (savedTheme === 'paper'),
              click: () => {
                if (mainWindow) mainWindow.webContents.send('switch-theme', 'paper');
              }
            }
          ]
        },
        { type: 'separator' },
        { role: 'resetzoom', label: '重置缩放' },
        { role: 'zoomin', label: '放大' },
        { role: 'zoomout', label: '缩小' }
      ]
    },
    {
      label: 'Claude',
      submenu: [
        {
          label: '重启 Agent',
          click: () => restartAgent()
        },
        { type: 'separator' },
        {
          label: 'Skills 列表',
          click: () => {
            if (ptyProcess) ptyProcess.write('/skills\r');
          }
        },
        {
          label: '重新加载 Skills',
          click: () => {
            if (ptyProcess) ptyProcess.write('/reload-plugins\r');
          }
        },
        { type: 'separator' },
        {
          label: '帮助',
          click: () => {
            if (ptyProcess) ptyProcess.write('/help\r');
          }
        },
        {
          label: '退出 Claude',
          click: () => {
            if (ptyProcess) ptyProcess.write('/exit\r');
          }
        }
      ]
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '新手指引',
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.executeJavaScript('showGuide()');
            }
          }
        },
        {
          label: 'CC Switch 配置说明',
          click: () => {
            const guidePath = path.join(__dirname, '..', 'CC_SWITCH_GUIDE.md');
            if (fs.existsSync(guidePath) && ptyProcess) {
              const isWin2 = process.platform === 'win32';
              ptyProcess.write(isWin2 ? `type "${guidePath}"\r` : `cat "${guidePath}"\r`);
            } else {
              shell.openExternal('https://github.com/AliBahaari/Claude-Code-Switch');
            }
          }
        },
        { type: 'separator' },
        {
          label: '开发者工具',
          accelerator: 'F12',
          click: () => {
            if (mainWindow) mainWindow.webContents.toggleDevTools();
          }
        },
        {
          label: 'Claude Code 文档',
          click: () => shell.openExternal('https://code.claude.com/docs')
        },
        {
          label: '关于',
          click: () => {
            if (mainWindow) mainWindow.webContents.send('show-about');
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// ==================== 自动更新系统 ====================

let updateAvailable = false;
let updateDownloaded = false;
let updateInfo = null;

/**
 * 配置自动更新
 * 使用电子更新器 (electron-updater)
 * 支持 GitHub Releases 或自定义服务器
 */
function setupAutoUpdater() {
  if (!autoUpdater) {
    console.log('[AutoUpdate] autoUpdater not available, skipping');
    return;
  }
  
  // 监听更新事件
  autoUpdater.on('checking-for-update', () => {
    console.log('[AutoUpdate] 正在检查更新...');
    if (mainWindow) {
      mainWindow.webContents.send('update-status', { status: 'checking' });
    }
  });

  autoUpdater.on('update-available', (info) => {
    console.log('[AutoUpdate] 发现新版本:', info.version);
    updateAvailable = true;
    updateInfo = info;
    if (mainWindow) {
      mainWindow.webContents.send('update-status', {
        status: 'available',
        version: info.version,
        releaseNotes: info.releaseNotes
      });
    }
  });

  autoUpdater.on('update-not-available', (info) => {
    console.log('[AutoUpdate] 当前已是最新版本');
    if (mainWindow) {
      mainWindow.webContents.send('update-status', { status: 'not-available' });
    }
  });

  autoUpdater.on('error', (err) => {
    console.error('[AutoUpdate] 更新错误:', err);
    if (mainWindow) {
      mainWindow.webContents.send('update-status', { status: 'error', error: err.message });
    }
  });

  autoUpdater.on('download-progress', (progress) => {
    console.log(`[AutoUpdate] 下载进度: ${Math.round(progress.percent)}%`);
    if (mainWindow) {
      mainWindow.webContents.send('update-status', {
        status: 'downloading',
        progress: progress.percent,
        bytesPerSecond: progress.bytesPerSecond,
        totalBytes: progress.totalBytes,
        transferredBytes: progress.transferredBytes
      });
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    console.log('[AutoUpdate] 更新已下载，准备安装:', info.version);
    updateDownloaded = true;
    updateInfo = info;
    if (mainWindow) {
      mainWindow.webContents.send('update-status', {
        status: 'downloaded',
        version: info.version,
        releaseNotes: info.releaseNotes
      });
    }
  });
}

/**
 * 检查更新
 */
function checkForUpdates() {
  console.log('[AutoUpdate] 开始检查更新...');
  autoUpdater.checkForUpdates().catch(err => {
    console.error('[AutoUpdate] 检查更新失败:', err);
  });
}

/**
 * 下载更新
 */
function downloadUpdate() {
  console.log('[AutoUpdate] 开始下载更新...');
  autoUpdater.downloadUpdate().catch(err => {
    console.error('[AutoUpdate] 下载更新失败:', err);
  });
}

/**
 * 安装更新
 */
function installUpdate() {
  console.log('[AutoUpdate] 准备安装更新，应用将在 5 秒后重启...');
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: '安装更新',
    message: '更新已下载完成，应用将在 5 秒后重启以安装更新。',
    buttons: ['立即重启', '稍后重启'],
    defaultId: 0
  }).then(result => {
    if (result.response === 0) {
      autoUpdater.quitAndInstall();
    }
  });
}

// IPC: 渲染进程请求检查更新
ipcMain.on('check-for-updates', () => {
  checkForUpdates();
});

// IPC: 渲染进程请求下载更新
ipcMain.on('download-update', () => {
  downloadUpdate();
});

// IPC: 渲染进程请求安装更新
ipcMain.on('install-update', () => {
  installUpdate();
});

// 应用事件
app.whenReady().then(() => {
  createWindow();
  
  // 延迟启动自动更新检查（等待窗口创建完成）
  setTimeout(() => {
    setupAutoUpdater();
    
    // 检查更新（可配置为启动时检查或定时检查）
    checkForUpdates();
    
    // 或者：每小时检查一次更新
    // setInterval(checkForUpdates, 60 * 60 * 1000);
  }, 3000);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  } else if (mainWindow) {
    // 窗口激活时通知前端聚焦终端
    mainWindow.webContents.send('window-focused');
  }
});

// 防止多个实例
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      // 通知前端聚焦终端
      mainWindow.webContents.send('window-focused');
    }
  });
}

// ==================== 汉化系统 IPC 处理 ====================

// 获取当前语言
ipcMain.on('get-locale', (event) => {
  event.returnValue = localeLoader.getCurrentLocale();
});

// 切换界面语言（仅影响 UI，不影响 Claude 汉化）
ipcMain.on('set-locale', (event, localeCode) => {
  const success = localeLoader.setLocale(localeCode);
  if (success && mainWindow) {
    // 通知渲染进程语言已切换
    mainWindow.webContents.send('locale-changed', localeCode);
  }
  event.returnValue = success;
});

// Claude Code 设置文件路径
const claudeSettingsPath = path.join(os.homedir(), '.claude', 'settings.json');
const claudeSettingsBackupPath = path.join(os.homedir(), '.claude', 'settings.json.zh-cn-backup.20260504131823');
const claudeSettingsZhBackupPath = path.join(os.homedir(), '.claude', 'settings.json.zh-backup');

// 存储中文设置的缓存
let zhSettingsCache = null;

// 切换 Claude 汉化资源包
ipcMain.on('set-locale-pack', async (event, packCode) => {
  // 设置语言（影响环境变量）
  localeLoader.setLocale(packCode);
  // 同步 Claude settings.json
  syncClaudeLanguage();
  
  const packName = packCode === 'zh' ? '中文' : 'English';
  
  if (mainWindow) {
    mainWindow.webContents.send('terminal-data', `\r\n\x1b[36m[CC 罐子] 正在切换 Claude 语言为 ${packName}...\x1b[0m\r\n`);
  }
  
  try {
    // 读取当前设置
    let settings = {};
    if (fs.existsSync(claudeSettingsPath)) {
      settings = JSON.parse(fs.readFileSync(claudeSettingsPath, 'utf8'));
    }
    
    if (packCode === 'zh') {
      // 切换到中文：从缓存或备份中恢复中文设置
      if (zhSettingsCache) {
        // 使用缓存的中文设置
        settings.language = zhSettingsCache.language;
        settings.spinnerVerbs = zhSettingsCache.spinnerVerbs;
        settings.spinnerTipsOverride = zhSettingsCache.spinnerTipsOverride;
        settings.spinnerTipsEnabled = zhSettingsCache.spinnerTipsEnabled;
      } else if (fs.existsSync(claudeSettingsZhBackupPath)) {
        // 从备份文件读取中文设置
        const zhSettings = JSON.parse(fs.readFileSync(claudeSettingsZhBackupPath, 'utf8'));
        settings.language = zhSettings.language;
        settings.spinnerVerbs = zhSettings.spinnerVerbs;
        settings.spinnerTipsOverride = zhSettings.spinnerTipsOverride;
        settings.spinnerTipsEnabled = zhSettings.spinnerTipsEnabled;
      } else {
        // 没有备份，设置基本的中文支持
        settings.language = 'Chinese';
      }
      
      if (mainWindow) {
        mainWindow.webContents.send('terminal-data', '\x1b[32m[CC 罐子] 已设置语言为中文\x1b[0m\r\n');
      }
    } else {
      // 切换到英文：备份中文设置，然后移除中文字段
      if (settings.language === 'Chinese') {
        // 缓存中文设置
        zhSettingsCache = {
          language: settings.language,
          spinnerVerbs: settings.spinnerVerbs,
          spinnerTipsOverride: settings.spinnerTipsOverride,
          spinnerTipsEnabled: settings.spinnerTipsEnabled
        };
        // 写入备份文件
        fs.writeFileSync(claudeSettingsZhBackupPath, JSON.stringify(zhSettingsCache, null, 2), 'utf8');
        
        // 移除中文相关字段
        delete settings.language;
        delete settings.spinnerVerbs;
        delete settings.spinnerTipsOverride;
        delete settings.spinnerTipsEnabled;
      }
      
      if (mainWindow) {
        mainWindow.webContents.send('terminal-data', '\x1b[32m[CC 罐子] 已设置语言为英文\x1b[0m\r\n');
      }
    }
    
    // 保存设置
    fs.writeFileSync(claudeSettingsPath, JSON.stringify(settings, null, 2), 'utf8');
    
    if (mainWindow) {
      mainWindow.webContents.send('terminal-data', `\x1b[36m[CC 罐子] 语言已切换为 ${packName}，正在重启 Claude Code...\x1b[0m\r\n`);
    }
    
    // 延迟后重启 Claude Code 以应用新的语言设置
    setTimeout(() => {
      restartClaudeCode();
    }, 1500);
    
    event.returnValue = true;
  } catch (err) {
    console.error('[Main] Failed to switch locale:', err);
    if (mainWindow) {
      mainWindow.webContents.send('terminal-data', `\r\n\x1b[31m[CC 罐子] 切换语言失败: ${err.message}\x1b[0m\r\n`);
    }
    event.returnValue = false;
  }
});

// 获取当前 Claude Code 语言设置
ipcMain.on('get-claude-language', (event) => {
  try {
    if (fs.existsSync(claudeSettingsPath)) {
      const settings = JSON.parse(fs.readFileSync(claudeSettingsPath, 'utf8'));
      // 如果 language 是 Chinese，返回 zh，否则返回 en
      event.returnValue = settings.language === 'Chinese' ? 'zh' : 'en';
    } else {
      event.returnValue = 'en'; // 默认英文
    }
  } catch (err) {
    console.error('[Main] Failed to get Claude language:', err);
    event.returnValue = 'en';
  }
});

// 获取可用语言列表
ipcMain.on('get-available-locales', (event) => {
  event.returnValue = localeLoader.getAvailableLocales();
});

// 获取翻译文本
ipcMain.on('translate', (event, key, params) => {
  event.returnValue = localeLoader.translate(key, params);
});

// ==================== CC Switch 数据库 IPC 处理 ====================

const ccSwitchDb = {
  db: null,
  SQL: null,
  
  // 获取数据库路径
  getDbPath() {
    return path.join(os.homedir(), '.cc-switch', 'cc-switch.db');
  },
  
  // 初始化数据库连接
  async init() {
    if (this.db) return true;
    
    try {
      // 检查数据库文件是否存在
      const dbPath = this.getDbPath();
      if (!fs.existsSync(dbPath)) {
        console.log('[CCSwitch] Database not found:', dbPath);
        return false;
      }
      
      // 使用 better-sqlite3 读取数据库
      // 由于 sql.js 需要 wasm，我们直接读取文件并返回给渲染进程
      const buffer = fs.readFileSync(dbPath);
      event.returnValue = buffer.toString('base64');
      return true;
      
    } catch (err) {
      console.error('[CCSwitch] Failed to init DB:', err);
      return false;
    }
  }
};

// IPC: 获取 CC Switch 数据库数据
ipcMain.handle('ccswitch-get-usage', async (event) => {
  try {
    const dbPath = ccSwitchDb.getDbPath();
    
    if (!fs.existsSync(dbPath)) {
      return { error: 'CC Switch database not found', data: null };
    }
    
    // 读取数据库文件（base64 编码）
    const buffer = fs.readFileSync(dbPath);
    
    // 获取文件修改时间
    const stats = fs.statSync(dbPath);
    
    // 返回数据库数据
    return {
      dbBase64: buffer.toString('base64'),
      dbPath: dbPath,
      lastModified: stats.mtime.toISOString(),
      fileSize: buffer.length
    };
    
  } catch (err) {
    console.error('[CCSwitch] Failed to get usage data:', err);
    return { error: err.message, data: null };
  }
});

// IPC: 获取 CC Switch 提供商信息
ipcMain.handle('ccswitch-get-providers', async (event) => {
  try {
    const dbPath = ccSwitchDb.getDbPath();
    
    if (!fs.existsSync(dbPath)) {
      return { error: 'CC Switch database not found', providers: [] };
    }
    
    // 直接用 Node.js 读取 SQLite（使用 sqlite3 或简单解析）
    // 这里我们返回数据库路径，让渲染进程自己读取
    return {
      dbPath: dbPath,
      exists: true
    };
    
  } catch (err) {
    console.error('[CCSwitch] Failed to get providers:', err);
    return { error: err.message, providers: [] };
  }
});

// IPC: 获取 CC Switch 数据库中继配置
ipcMain.handle('ccswitch-get-proxy-config', async (event) => {
  try {
    const ccSwitchConfigPath = path.join(os.homedir(), '.cc-switch', 'settings.json');
    
    if (!fs.existsSync(ccSwitchConfigPath)) {
      return { error: 'CC Switch config not found', config: null };
    }
    
    const config = JSON.parse(fs.readFileSync(ccSwitchConfigPath, 'utf8'));
    return { config: config };
    
  } catch (err) {
    console.error('[CCSwitch] Failed to get proxy config:', err);
    return { error: err.message, config: null };
  }
});

// IPC: 获取账户余额（从 CC Switch 数据库读取当前 provider 并查询 API）
ipcMain.handle('ccswitch-get-balance', async (event) => {
  try {
    const dbPath = path.join(os.homedir(), '.cc-switch', 'cc-switch.db');
    
    if (!fs.existsSync(dbPath)) {
      return { error: 'CC Switch database not found', balance: null };
    }
    
    const dbData = fs.readFileSync(dbPath);
    
    // 使用 sql.js 读取数据库
    const initSqlJs = require(path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.js'));
    const SQL = await initSqlJs();
    const db = new SQL.Database(dbData);
    
    // 获取当前 provider 的配置
    const result = db.exec("SELECT settings_config FROM providers WHERE is_current = 1 ORDER BY sort_index LIMIT 1");
    
    if (!result.length || !result[0].values.length) {
      db.close();
      return { error: 'No current provider', balance: null };
    }
    
    const settingsConfig = JSON.parse(result[0].values[0][0]);
    const apiKey = settingsConfig.env?.ANTHROPIC_AUTH_TOKEN;
    const baseUrl = settingsConfig.env?.ANTHROPIC_BASE_URL || 'https://api.deepseek.com';
    const providerName = settingsConfig.env?.ANTHROPIC_MODEL?.split('-')[0] || 'unknown';
    
    db.close();
    
    if (!apiKey) {
      return { error: 'No API key found', balance: null };
    }
    
    // 根据 provider 类型调用不同的余额 API
    let balance = null;
    let currency = 'CNY';
    
    if (providerName.includes('deepseek') || baseUrl.includes('deepseek')) {
      // DeepSeek API: GET /v1/user/balance
      try {
        const response = await fetch('https://api.deepseek.com/v1/user/balance', {
          headers: { 
            'Authorization': 'Bearer ' + apiKey,
            'Content-Type': 'application/json'
          }
        });
        
        if (response.ok) {
          const data = await response.json();
          console.log('[CCSwitch] DeepSeek balance response:', JSON.stringify(data));
          
          // 解析 DeepSeek 的余额响应结构
          if (data.balance_infos && data.balance_infos.length > 0) {
            const balanceInfo = data.balance_infos[0];
            balance = parseFloat(balanceInfo.total_balance);
            currency = balanceInfo.currency || 'CNY';
          } else if (data.total_balance !== undefined) {
            // 备用字段
            balance = parseFloat(data.total_balance);
            currency = data.currency || 'CNY';
          }
        } else {
          console.error('[CCSwitch] DeepSeek balance API error:', response.status, await response.text());
        }
      } catch (e) {
        console.error('[CCSwitch] DeepSeek balance API error:', e);
      }
    }
    
    // 如果 API 调用失败，尝试从配置文件中读取缓存的余额
    if (balance === null) {
      const ccSwitchConfigPath = path.join(os.homedir(), '.cc-switch', 'settings.json');
      if (fs.existsSync(ccSwitchConfigPath)) {
        const config = JSON.parse(fs.readFileSync(ccSwitchConfigPath, 'utf8'));
        if (config.balance !== undefined) {
          balance = config.balance;
          currency = config.currency || 'CNY';
        }
      }
    }
    
    return { balance: balance, currency: currency };
    
  } catch (err) {
    console.error('[CCSwitch] Failed to get balance:', err);
    return { error: err.message, balance: null };
  }
});
