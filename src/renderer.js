const { ipcRenderer, clipboard } = require('electron');

// ==================== DOM 加载 ====================

// ===== WorkBuddy 式主题持久化 =====
// localStorage 由 Electron 自动持久化到磁盘（SQLite），100% 可靠

// ===== Mod API 内联初始化（不依赖 mod-api.js）=====
(function initClaudeModAPI() {
  function createModAPI(modConfig) {
    const modId = modConfig.name;
    const permissions = modConfig.permissions || [];
    function hasPerm(p) { return permissions.includes('*') || permissions.includes(p); }
    const api = {};
    if (hasPerm('terminal')) {
      api.terminal = {
        write(data) { if (window.terminal) window.terminal.write(data); },
        sendInput(data) { ipcRenderer.send('terminal-input', data); },
        clear() { if (window.terminal) window.terminal.clear(); },
        getSize() { return window.terminal ? { cols: window.terminal.cols, rows: window.terminal.rows } : { cols: 0, rows: 0 }; },
        onData(cb) { const h = (e, d) => cb(d); ipcRenderer.on('terminal-data', h); return () => ipcRenderer.removeListener('terminal-data', h); },
        getSelection() { return (window.terminal && window.terminal.hasSelection()) ? window.terminal.getSelection() : ''; }
      };
    }
    if (hasPerm('menu')) {
      api.menu = {
        addItem(label, opts) { ipcRenderer.send('mod-menu-add', { modId, label, accelerator: (opts||{}).accelerator||null, action: (opts||{}).action||null }); },
        removeAll() { ipcRenderer.send('mod-menu-remove-all', { modId }); }
      };
    }
    if (hasPerm('theme')) {
      api.theme = {
        getCurrent() { return window.currentTheme || 'paper'; },
        switchTo(t) { if (typeof window.switchTheme === 'function') window.switchTheme(t); },
        register(name, cfg) { ipcRenderer.send('mod-theme-register', { modId, name, themeConfig: cfg }); }
      };
    }
    if (hasPerm('clipboard')) {
      api.clipboard = { readText() { return clipboard.readText(); }, writeText(t) { clipboard.writeText(t); } };
    }
    if (hasPerm('storage')) {
      api.storage = {
        get(key) { try { const r = localStorage.getItem('mod_'+modId+'_'+key); return r ? JSON.parse(r) : null; } catch(e) { return null; } },
        set(key, val) { try { localStorage.setItem('mod_'+modId+'_'+key, JSON.stringify(val)); } catch(e) {} },
        remove(key) { localStorage.removeItem('mod_'+modId+'_'+key); },
        clear() { for (let i=localStorage.length-1; i>=0; i--) { const k = localStorage.key(i); if (k && k.startsWith('mod_'+modId+'_')) localStorage.removeItem(k); } }
      };
    }
    if (hasPerm('notification')) {
      api.notification = {
        show(title, body, opts) { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(title, Object.assign({ body }, opts||{})); },
        requestPermission() { return typeof Notification !== 'undefined' ? Notification.requestPermission() : 'denied'; }
      };
    }
    if (hasPerm('ui')) {
      api.ui = {
        /** 获取应用主容器 */
        getContainer(id) {
          var el = document.getElementById(id);
          return el || null;
        },
        /** 创建元素并插入到指定容器 */
        create(tag, attrs, parent) {
          var el = document.createElement(tag);
          if (attrs) {
            if (attrs.id) el.id = attrs.id;
            if (attrs.className) el.className = attrs.className;
            if (attrs.text) el.textContent = attrs.text;
            if (attrs.html) el.innerHTML = attrs.html;
            if (attrs.style) Object.assign(el.style, attrs.style);
            if (attrs.on) {
              Object.keys(attrs.on).forEach(function(ev) { el.addEventListener(ev, attrs.on[ev]); });
            }
          }
          if (parent) parent.appendChild(el);
          return el;
        },
        /** 快捷插入: 指定父容器选择器 */
        insert(parentSelector, tag, attrs) {
          var p = document.querySelector(parentSelector);
          if (!p) return null;
          return api.ui.create(tag, attrs, p);
        },
        /** 移除元素 */
        remove(el) { if (el && el.parentNode) el.parentNode.removeChild(el); },
        /** 为已存在的元素绑定点击等 */
        bind(selector, event, handler) {
          var el = document.querySelector(selector);
          if (el) el.addEventListener(event, handler);
        },
        /** 创建样式表 */
        addCSS(cssText) {
          var style = document.createElement('style');
          style.textContent = cssText;
          document.head.appendChild(style);
          return style;
        }
      };
    }
    if (hasPerm('ipc')) {
      api.ipc = {
        send(ch, ...args) { ipcRenderer.send('mod:'+modId+':'+ch, ...args); },
        sendSync(ch, ...args) { return ipcRenderer.sendSync('mod:'+modId+':'+ch, ...args); },
        on(ch, cb) { const full = 'mod:'+modId+':'+ch; const h = (e, ...a) => cb(...a); ipcRenderer.on(full, h); return () => ipcRenderer.removeListener(full, h); },
        invoke(ch, ...args) { return ipcRenderer.invoke(ch, ...args); }
      };
    }
    api.meta = { modId, modName: modConfig.name, modVersion: modConfig.version, appVersion: '1.0.0' };
    return api;
  }
  window.ClaudeModAPI = { createModAPI: createModAPI, getRegisteredMods: function() { return window.__loadedMods || []; } };
  console.log('[Renderer] ClaudeModAPI initialized inline');
})();

document.addEventListener('DOMContentLoaded', () => {
  // 从 localStorage 读取皮肤偏好
  // Electron 自动将 localStorage 持久化到 userData/Local Storage/ ，不需要手写文件
  const savedTheme = localStorage.getItem('claude-desktop-theme') || 'dark';
  if (savedTheme === 'paper') {
    document.documentElement.setAttribute('data-theme', 'paper');
  }
  currentTheme = savedTheme;
  console.log('[Renderer] Loaded theme from localStorage:', savedTheme);
  
  // 更新语言按钮文字
  const currentLang = localStorage.getItem('claude-desktop-lang') || 'zh';
  const langText = document.getElementById('langText');
  if (langText) langText.textContent = currentLang === 'zh' ? 'English' : '中文';

  initTerminal();

  // 启动后同步菜单勾选状态（先默认 paper，等此消息到达后修正）
  // 延迟发送确保 main 进程已就绪
  setTimeout(() => {
    ipcRenderer.send('theme-sync-on-start', savedTheme);
    console.log('[Renderer] Sent theme-sync-on-start:', savedTheme);
  }, 500);
  bindWindowControls();

  ipcRenderer.on('request-terminal-resize', (event, { cols, rows }) => {
    if (window.terminal) {
      try {
        // 记录 PTY 的期望尺寸，防止 ResizeObserver 干扰
        window._ptyCols = cols;
        window._ptyRows = rows;
        // 延迟一点再 resize，确保 PTY 先准备好
        setTimeout(() => {
          if (window.terminal) {
            window.terminal.resize(cols, rows);
            ipcRenderer.send('terminal-resize', { cols, rows });
          }
        }, 50);
      } catch (err) {}
    }
  });

  ipcRenderer.on('window-focused', () => {
    setTimeout(() => { if (window.terminal) window.terminal.focus(); }, 100);
  });

  // 主题切换监听
  ipcRenderer.on('switch-theme', (event, theme) => {
    switchTheme(theme);
  });

  // 全选监听
  ipcRenderer.on('terminal-select-all', () => {
    if (window.terminal) {
      window.terminal.selectAll();
    }
  });

  // 加载动画
  let loadingHidden = false;
  function hideLoadingOverlay() {
    if (loadingHidden) return;
    loadingHidden = true;
    // 隐藏终端内嵌的加载提示
    const el = document.getElementById('terminalLoading');
    if (el) el.classList.add('hidden');
    fitTerminal(window.terminal);
    checkAndShowGuide();
  }

  setTimeout(hideLoadingOverlay, 12000);
  ipcRenderer.on('claude-start-failed', hideLoadingOverlay);
  ipcRenderer.on('claude-start-timeout', hideLoadingOverlay);

  let dataReceived = false;
  let userScrolled = false; // 标记用户是否手动滚动
  
  ipcRenderer.on('terminal-data', (event, data) => {
    if (!window.terminal) return;
    // 过滤 OSC 序列（防止 ]2;xxx 之类的乱码显示）
    // OSC 序列格式: ESC + ] + 命令ID(数字) + ; + 参数 + BEL(\x07) 或 ESC \ 或 ST(\x9c)
    let filtered = data;
    try {
      // 过滤完整的 OSC 序列: ESC ] 开头，BEL 或 ST 结尾
      // 支持两种终止符: \x07 (BEL) 或 \x1b\\ (ESC \) 或 \x9c (ST)
      filtered = filtered.replace(/\x1b\][0-9]+;[^\x07\x1b]*/g, '');
      // 过滤可能残留的 OSC 片段: 单独的 ]2;xxx 样式（没有 ESC 前缀）
      // 这种是 OSC 被 xterm.js 部分解析后残留的文本
      // 只匹配行首或换行符后的 ]数字; 模式
      filtered = filtered.replace(/(\r?\n)(\]?\d+;[^\x07\x1b\r\n]*)/g, '$1');
      // 过滤行首的 ]数字; 残留（无前导换行）
      filtered = filtered.replace(/^(\]?\d+;[^\x07\x1b\r\n]*)/g, '');
    } catch (e) {}
    if (filtered) {
      window.terminal.write(filtered);
      // 自动滚动到光标位置（保持输入行始终可见）
      // 只有当用户没有手动滚动时才自动跟随
      if (!userScrolled) {
        setTimeout(() => {
          if (window.terminal) window.terminal.scrollToBottom();
        }, 5);
      }
    }
    if (!dataReceived && data && data.length > 10) {
      dataReceived = true;
      setTimeout(hideLoadingOverlay, 500);
    }
  });
});

// ==================== 终端初始化 ====================

// Apple Spatial UI 深色终端主题
const darkTheme = {
  background: '#0a0a0f',
  foreground: '#f5f5f7',
  cursor: '#22c55e',
  cursorAccent: '#0a0a0f',
  selection: 'rgba(34, 197, 94, 0.20)',
  black: '#0a0a0f',
  red: '#f87171',
  green: '#4ade80',
  yellow: '#fbbf24',
  blue: '#60a5fa',
  magenta: '#a78bfa',
  cyan: '#22d3ee',
  white: '#f5f5f7',
  brightBlack: '#484852',
  brightRed: '#fca5a5',
  brightGreen: '#86efac',
  brightYellow: '#fde68a',
  brightBlue: '#93c5fd',
  brightMagenta: '#c4b5fd',
  brightCyan: '#67e8f9',
  brightWhite: '#ffffff'
};

// Apple Spatial UI 棕色终端主题
const paperTheme = {
  background: '#0c0a08',
  foreground: '#f5f5f0',
  cursor: '#f59e0b',
  cursorAccent: '#0c0a08',
  selection: 'rgba(245, 158, 11, 0.20)',
  black: '#0c0a08',
  red: '#f87171',
  green: '#4ade80',
  yellow: '#fbbf24',
  blue: '#60a5fa',
  magenta: '#a78bfa',
  cyan: '#22d3ee',
  white: '#f5f5f0',
  brightBlack: '#787870',
  brightRed: '#fca5a5',
  brightGreen: '#86efac',
  brightYellow: '#fde68a',
  brightBlue: '#93c5fd',
  brightMagenta: '#c4b5fd',
  brightCyan: '#67e8f9',
  brightWhite: '#ffffff'
};
let currentTheme = 'dark';

function initTerminal() {
  const terminal = new Terminal({
    cursorBlink: true,
    cursorStyle: 'block',
    scrollback: 100000,
    fontSize: 14,
    fontFamily: 'Consolas, "Cascadia Mono", "Courier New", monospace',
    lineHeight: 1.2,
    theme: currentTheme === 'paper' ? paperTheme : darkTheme,
    allowTransparency: false,
    convertEol: true,
    tabStopWidth: 4,
    // 启用鼠标事件以支持框选和右键菜单
    mouseEvents: true
  });

  const container = document.getElementById('terminal');
  terminal.open(container);
  container.setAttribute('tabindex', '0');
  container.style.outline = 'none';

  // ===== 关键修复：阻止 OSC 序列（防止乱码）=====
  // OSC 0/1/2 是设置终端标题的序列，会导致 ⏎ 乱码
  // 返回 true 阻止默认处理
  terminal.parser.registerOscHandler(0, () => true);
  terminal.parser.registerOscHandler(1, () => true);
  terminal.parser.registerOscHandler(2, () => true);

  // 移除旧的 filterOSC 函数（已不需要）
  let resizeObserver = null;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      fitTerminal(terminal);
      // ResizeObserver 监听容器尺寸变化，但只在窗口真正改变时同步
      resizeObserver = new ResizeObserver(() => fitTerminal(terminal));
      resizeObserver.observe(container);
    });
  });

  // 输入转发
  terminal.onData(data => ipcRenderer.send('terminal-input', data));

  // 自动聚焦
  terminal.focus();
  container.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    terminal.focus();
  });

  const header = document.querySelector('.terminal-header');
  if (header) {
    header.addEventListener('click', (e) => {
      if (!e.target.closest('button')) terminal.focus();
    });
  }
  setTimeout(() => terminal.focus(), 100);

  // PTY 尺寸同步
  terminal.onResize(size => {
    ipcRenderer.send('terminal-resize', { cols: size.cols, rows: size.rows });
  });

  window.addEventListener('focus', () => setTimeout(() => terminal.focus(), 50));
  window.terminal = terminal;

  // ===== 检测用户手动滚动 =====
  terminal.onScroll(() => {
    const buffer = terminal.buffer.active;
    const viewportY = buffer.viewportY;
    const maxY = buffer.length - buffer.viewportHeight;
    // 如果滚动到缓冲区底部附近（3行内），认为用户想看最新内容
    userScrolled = (viewportY < maxY - 3);
  });

  // 注意：不再在选择时自动复制，改为右键菜单手动复制
  // 用户可以用 Ctrl+C 或右键菜单复制选中的内容

  terminal.attachCustomKeyEventHandler((event) => {
    if (event.ctrlKey && event.key === 'c' && event.type === 'keydown') {
      if (terminal.hasSelection()) {
        clipboard.writeText(terminal.getSelection());
        terminal.clearSelection();
        return false;
      }
      return true;
    }
    if (event.ctrlKey && event.key === 'v' && event.type === 'keydown') {
      const t = clipboard.readText();
      if (t) ipcRenderer.send('terminal-input', t);
      return false;
    }
    if (event.ctrlKey && event.shiftKey && event.key === 'C' && event.type === 'keydown') {
      if (terminal.hasSelection()) {
        clipboard.writeText(terminal.getSelection());
        terminal.clearSelection();
      }
      return false;
    }
    if (event.ctrlKey && event.shiftKey && event.key === 'V' && event.type === 'keydown') {
      const t = clipboard.readText();
      if (t) ipcRenderer.send('terminal-input', t);
      return false;
    }
    // Ctrl+A 全选
    if (event.ctrlKey && event.key === 'a' && event.type === 'keydown') {
      if (!terminal.hasSelection()) {
        terminal.selectAll();
      }
      return false;
    }
    // Backspace 键：有选中内容时，发送退格信号删除选中区域
    if (event.key === 'Backspace' && event.type === 'keydown') {
      if (terminal.hasSelection()) {
        // 发送退格键信号给 PTY，删除光标前的字符
        ipcRenderer.send('terminal-input', '\x7f');
        terminal.clearSelection();
        return false;
      }
      return true;
    }
    return true;
  });

  // 右键菜单
  container.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const hasSelection = terminal.hasSelection();
    const selectedText = hasSelection ? terminal.getSelection() : '';

    // 创建上下文菜单
    const menu = document.createElement('div');
    menu.style.cssText = `
      position: fixed;
      left: ${e.clientX}px;
      top: ${e.clientY}px;
      background: var(--bg-secondary, #1A1A1A);
      border: 1px solid var(--border, #333);
      border-radius: 6px;
      padding: 4px 0;
      z-index: 10000;
      min-width: 120px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    `;

    const menuItems = [
      { label: '复制', shortcut: 'Ctrl+C', action: () => {
        if (hasSelection) {
          clipboard.writeText(selectedText);
          terminal.clearSelection();
        }
      }},
      { label: '粘贴', shortcut: 'Ctrl+V', action: () => {
        const t = clipboard.readText();
        if (t) ipcRenderer.send('terminal-input', t);
      }},
      { label: '全选', shortcut: 'Ctrl+A', action: () => terminal.selectAll() },
      { type: 'separator' },
      { label: '清除终端', shortcut: '', action: () => {
        terminal.clear();
        ipcRenderer.send('terminal-input', 'clear\r');
      }}
    ];

    menuItems.forEach(item => {
      if (item.type === 'separator') {
        const sep = document.createElement('div');
        sep.style.cssText = 'height: 1px; background: var(--border, #333); margin: 4px 0;';
        menu.appendChild(sep);
        return;
      }

      const menuItem = document.createElement('div');
      menuItem.style.cssText = `
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px 16px;
        cursor: pointer;
        font-size: 13px;
        color: var(--text, #E5E5E5);
      `;
      menuItem.innerHTML = `<span>${item.label}</span><span style="color: var(--text-secondary, #A3A3A3); font-size: 11px;">${item.shortcut}</span>`;

      menuItem.addEventListener('mouseenter', () => {
        menuItem.style.background = 'var(--bg-tertiary, #262626)';
      });
      menuItem.addEventListener('mouseleave', () => {
        menuItem.style.background = 'transparent';
      });
      menuItem.addEventListener('click', () => {
        item.action();
        document.body.removeChild(menu);
      });

      menu.appendChild(menuItem);
    });

    // 移除旧菜单
    const oldMenu = document.querySelector('.context-menu');
    if (oldMenu) document.body.removeChild(oldMenu);
    menu.classList.add('context-menu');
    document.body.appendChild(menu);

    // 点击其他地方关闭菜单
    const closeMenu = (evt) => {
      if (!menu.contains(evt.target)) {
        if (menu.parentNode) document.body.removeChild(menu);
        document.removeEventListener('click', closeMenu);
      }
    };
    setTimeout(() => document.addEventListener('click', closeMenu), 0);
  });

  // ===== 拖放 =====
  container.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
    container.style.border = '2px dashed var(--orange, #D97757)';
  });
  container.addEventListener('dragleave', (e) => {
    e.preventDefault();
    e.stopPropagation();
    container.style.border = '';
  });
  container.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    container.style.border = '';
    const files = e.dataTransfer.files;
    for (let i = 0; i < files.length; i++) {
      const p = files[i].path;
      if (p) ipcRenderer.send('terminal-input', (p.includes(' ') ? '"' + p + '"' : p) + ' ');
    }
  });

  // ===== 快捷键 =====
  document.addEventListener('keydown', (event) => {
    if (!container.contains(document.activeElement)) return;
    if (event.ctrlKey && event.key === 'l') {
      event.preventDefault();
      terminal.clear();
      return;
    }
    if (event.ctrlKey && (event.key === '=' || event.key === '+')) {
      event.preventDefault();
      terminal.options.fontSize = (terminal.options.fontSize || 14) + 1;
      fitTerminal(terminal);
      return;
    }
    if (event.ctrlKey && event.key === '-') {
      event.preventDefault();
      const s = terminal.options.fontSize || 14;
      if (s > 8) {
        terminal.options.fontSize = s - 1;
        fitTerminal(terminal);
      }
      return;
    }
    if (event.ctrlKey && event.key === '0') {
      event.preventDefault();
      terminal.options.fontSize = 14;
      fitTerminal(terminal);
      return;
    }
  });
}

// ==================== 终端大小适配 ====================

function fitTerminal(terminal, forceSync = false) {
  const container = document.getElementById('terminal');
  if (!container || !terminal) return;

  const rect = container.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  // 如果有 PTY 期望的尺寸，优先使用它（防止 ResizeObserver 干扰）
  if (!forceSync && window._ptyCols && window._ptyRows) {
    // 检查当前尺寸是否已经正确
    const currentCols = terminal.cols;
    const currentRows = terminal.rows;
    if (currentCols === window._ptyCols && currentRows === window._ptyRows) {
      return; // 尺寸已经正确，不需要调整
    }
  }

  // 优先用 xterm 内部已计算的单元格尺寸（比手动测量更准）
  let cw = 0, ch = 0;
  const core = terminal._core;
  if (core && core._renderService && core._renderService.dimensions) {
    const d = core._renderService.dimensions;
    cw = d.css.cell.width;
    ch = d.css.cell.height;
  }

  // fallback：手动测量
  if (!cw || !ch) {
    const test = document.createElement('span');
    test.style.cssText = 'font-family:' + terminal.options.fontFamily + ';font-size:' + terminal.options.fontSize + 'px;position:absolute;visibility:hidden;white-space:pre;';
    test.textContent = 'MMMMMMMMMM';
    document.body.appendChild(test);
    cw = test.offsetWidth / 10;
    ch = test.offsetHeight;
    document.body.removeChild(test);
  }

  if (!cw || !ch) return;

  // 使用 PTY 尺寸（如果存在）或计算尺寸
  let cols, rows;
  if (window._ptyCols && window._ptyRows) {
    cols = window._ptyCols;
    rows = window._ptyRows;
  } else {
    cols = Math.max(80, Math.floor((rect.width - 4) / cw));
    rows = Math.max(24, Math.floor((rect.height - 4) / ch));
  }

  try {
    terminal.resize(cols, rows);
    ipcRenderer.send('terminal-resize', { cols, rows });
  } catch (err) {}
}

// ==================== 窗口控制 ====================

function bindWindowControls() {}

// ==================== 面板管理 ====================

function closeAllPanels() {
  document.getElementById('overlay')?.classList.remove('show');
  document.getElementById('agentPanel')?.classList.remove('show');
  document.getElementById('commandPanel')?.classList.remove('show');
  document.getElementById('localePanel')?.classList.remove('show');
  document.getElementById('guidePanel')?.classList.remove('show');
  document.getElementById('quickPanel')?.classList.remove('show');
  document.getElementById('aboutPanel')?.classList.remove('show');
}

function showPanel(panelName) {
  // 更新导航按钮状态
  document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
  event?.currentTarget?.classList.add('active');
  
  if (panelName === 'terminal') {
    focusTerminal();
  }
}

// ==================== 快捷操作 ====================

function sendQuickAction(action) {
  ipcRenderer.send('quick-action', action);
  const panel = document.getElementById('quickPanel');
  if (panel) panel.classList.remove('show');
  if (window.terminal) setTimeout(() => window.terminal.focus(), 100);
}

function toggleQuickPanel() {
  const panel = document.getElementById('quickPanel');
  if (panel) panel.classList.toggle('show');
}

document.addEventListener('click', (event) => {
  const panel = document.getElementById('quickPanel');
  if (panel && !event.target.closest('.quick-panel') && !event.target.closest('.toolbar-btn')) {
    panel.classList.remove('show');
  }
  if (window.terminal && !event.target.closest('button') && !event.target.closest('input') && !event.target.closest('.xterm') && !event.target.closest('.nav-btn')) {
    setTimeout(() => window.terminal.focus(), 10);
  }
});

window.sendQuickAction = sendQuickAction;
window.toggleQuickPanel = toggleQuickPanel;
window.showPanel = showPanel;
window.closeAllPanels = closeAllPanels;
window.focusTerminal = function() { if (window.terminal) window.terminal.focus(); };

// ==================== 新手指引 ====================

function checkAndShowGuide() {
  if (!localStorage.getItem('claudeDesktopGuideShown')) showGuide();
}

function showGuide() {
  const el = document.getElementById('guidePanel');
  if (el) {
    el.classList.add('show');
    document.getElementById('overlay')?.classList.add('show');
  }
}

function hideGuide() {
  const el = document.getElementById('guidePanel');
  if (el) {
    el.classList.remove('show');
    document.getElementById('overlay')?.classList.remove('show');
  }
  // 只有勾选了「下次不再提醒」才持久化
  const dontShow = document.getElementById('guideDontShowAgain');
  if (dontShow && dontShow.checked) {
    localStorage.setItem('claudeDesktopGuideShown', 'true');
  }
}

function closeGuide() {
  hideGuide();
}

function saveGuidePreference() {
  localStorage.setItem('claudeDesktopGuideShown', 'true');
}

function showGuideDetail() {
  ipcRenderer.send('open-cc-switch-guide');
  hideGuide();
}

window.showGuide = showGuide;
window.hideGuide = hideGuide;
window.closeGuide = closeGuide;
window.saveGuidePreference = saveGuidePreference;
window.showGuideDetail = showGuideDetail;

// ==================== 关于面板 ====================

function toggleAboutPanel() {
  const panel = document.getElementById('aboutPanel');
  const overlay = document.getElementById('overlay');
  if (!panel) return;

  const isOpen = panel.classList.contains('show');
  if (isOpen) {
    panel.classList.remove('show');
    overlay?.classList.remove('show');
  } else {
    closeAllPanels();
    panel.classList.add('show');
    overlay?.classList.add('show');
  }
}

function openExternal(url) {
  ipcRenderer.send('open-external', url);
}

window.toggleAboutPanel = toggleAboutPanel;
window.openExternal = openExternal;

// ==================== Agent 一键安装 ====================

// 判断平台
const isRendererWin = process.platform === 'win32';
const isRendererMac = process.platform === 'darwin';

const AGENT_CONFIG = {
  'claude-code': {
    name: 'Claude Code CLI',
    check: isRendererWin
      ? 'claude --version 2>nul || where claude 2>nul'
      : 'command -v claude >/dev/null 2>&1 && claude --version || false',
    install: isRendererWin
      ? 'npm install --prefix "%USERPROFILE%\.cc-jar-agents" @anthropic-ai/claude-code@latest --registry=https://registry.npmmirror.com'
      : 'npm install --prefix ~/.cc-jar-agents @anthropic-ai/claude-code@latest --registry=https://registry.npmmirror.com',
    icon: '🤖',
    desc: 'Anthropic 官方终端 AI 编程助手',
    helpText: isRendererMac
      ? '安装到 ~/.cc-jar-agents/ (无需管理员权限)'
      : '安装到 %USERPROFILE%\\.cc-jar-agents\\ (无需管理员权限)'
  },
  'hermes': {
    name: 'Hermes Agent',
    check: isRendererWin
      ? 'hermes --version 2>nul || where hermes 2>nul'
      : 'command -v hermes >/dev/null 2>&1 && hermes --version || false',
    install: isRendererWin
      ? 'powershell -Command "irm https://res1.hermesagent.org.cn/install.ps1 | iex"'
      : 'curl -fsSL https://res1.hermesagent.org.cn/install.sh | bash',
    icon: '🐴',
    desc: 'Nous Research 开源自主 AI 智能体（国内镜像加速版）'
  }
};

function buildAgentList() {
  const list = document.getElementById('agentList');
  if (!list || list.children.length > 0) return;
  list.innerHTML = '';
  Object.keys(AGENT_CONFIG).forEach(function(id) {
    var cfg = AGENT_CONFIG[id];
    var card = document.createElement('div');
    card.className = 'agent-card';
    card.innerHTML = '<div class="agent-icon">' + cfg.icon + '</div>' +
      '<div class="agent-info">' +
        '<div class="agent-name">' + cfg.name + '</div>' +
        '<div class="agent-desc">' + cfg.desc + '</div>' +
      '</div>' +
      '<button class="agent-card-btn" id="agentBtn_' + id + '" onclick="installAgent(\'' + id + '\')">安装</button>';
    list.appendChild(card);
  });
}

function toggleAgentPanel() {
  const panel = document.getElementById('agentPanel');
  const overlay = document.getElementById('overlay');
  if (!panel) return;

  const isOpen = panel.classList.contains('show');
  if (isOpen) {
    panel.classList.remove('show');
    overlay?.classList.remove('show');
  } else {
    closeAllPanels();
    buildAgentList();
    panel.classList.add('show');
    overlay?.classList.add('show');
    checkAllAgentStatus();
  }
}

function setAgentBtn(id, text, cls) {
  const btn = document.getElementById('agentBtn_' + id);
  const icon = document.getElementById('agentIcon_' + id);
  if (btn) { btn.textContent = text; btn.className = 'agent-card-btn ' + (cls || ''); }
  if (icon && cls === 'installed') icon.classList.add('installed');
  else if (icon) icon.classList.remove('installed');
}

async function checkAgent(id) {
  const cfg = AGENT_CONFIG[id];
  if (!cfg) return false;
  // 通过 IPC 请求主进程检查命令是否存在
  return new Promise((resolve) => {
    const timeout = setTimeout(() => { ipcRenderer.removeAllListeners('agent-check-result'); resolve(false); }, 3000);
    const handler = (_evt, result) => {
      clearTimeout(timeout);
      ipcRenderer.removeListener('agent-check-result', handler);
      resolve(result.success);
    };
    ipcRenderer.on('agent-check-result', handler);
    ipcRenderer.send('agent-check', { id, cmd: cfg.check });
  });
}

async function checkAllAgentStatus() {
  const ids = Object.keys(AGENT_CONFIG);
  for (const id of ids) {
    setAgentBtn(id, '检测中...', 'installing');
    const installed = await checkAgent(id);
    if (installed) {
      setAgentBtn(id, '已安装 ✓', 'installed');
    } else {
      setAgentBtn(id, '安装', '');
    }
  }
}

async function installAgent(id) {
  const cfg = AGENT_CONFIG[id];
  if (!cfg) return;
  const btn = document.getElementById('agentBtn_' + id);
  if (!btn || btn.classList.contains('installed') || btn.classList.contains('installing')) return;

  // 一键安装：无需选择目录，直接安装到内置路径
  btn.textContent = '安装中...';
  btn.className = 'agent-card-btn installing';

  const installCmd = cfg.install;

  // 发送安装命令到终端
  const header = isRendererWin
    ? `echo "\\n📦 正在一键安装 ${cfg.name}...\\n" && echo "${cfg.helpText || ''}\\n"`
    : `echo "\\n📦 正在一键安装 ${cfg.name}...\\n" && echo "${cfg.helpText || ''}\\n"`;
  ipcRenderer.send('terminal-input', `${header} && ${installCmd}\r`);

  // 安装完成后提醒
  setTimeout(() => {
    ipcRenderer.send('terminal-input', `echo "\\n✅ ${cfg.name} 安装完成！\\n"\r`);
  }, 500);

  // 延迟重新检测状态
  setTimeout(() => checkAllAgentStatus(), 8000);
}

window.toggleAgentPanel = toggleAgentPanel;
window.installAgent = installAgent;

// ==================== 语言切换 ====================

function switchLanguage() {
  const currentLang = localStorage.getItem('claude-desktop-lang') || 'zh';
  const newLang = currentLang === 'zh' ? 'en' : 'zh';
  localStorage.setItem('claude-desktop-lang', newLang);
  
  // 更新按钮文字
  const langText = document.getElementById('langText');
  if (langText) langText.textContent = newLang === 'zh' ? 'English' : '中文';
  
  // 发送消息到终端
  ipcRenderer.send('terminal-input', newLang === 'zh' ? 
    '\r\n\x1b[36m[CC 罐子] 界面语言已切换为中文\x1b[0m\r\n' : 
    '\r\n\x1b[36m[CC 罐子] UI language switched to English\x1b[0m\r\n'
  );
}

window.switchLanguage = switchLanguage;
window.selectLocale = selectLocale;

window.addEventListener('load', () => { if (window.i18n) window.i18n.init(); });

async function switchAppLanguage() {
  switchLanguage();
  const lang = window.i18n ? window.i18n.currentLang : 'zh';
  ipcRenderer.send('terminal-input', lang === 'zh' ? '\r\n\x1b[36m[CC 罐子] \xe7\x95\x8c\xe9\x9d\xa2\xe8\xaf\xad\xe8\xa8\x80\xe5\xb7\xb2\xe5\x88\x87\xe6\x8d\xa2\xe4\xb8\xba\xe4\xb8\xad\xe6\x96\x87\x1b[0m\r\n' : '\r\n\x1b[36m[CC 罐子] UI language switched to English\x1b[0m\r\n');
}

window.switchAppLanguage = switchAppLanguage;

// ==================== Claude 汉化资源包 ====================

let claudeLocalePack = {
  enabled: localStorage.getItem('claudeLocalePackEnabled') !== 'false',
  currentPack: localStorage.getItem('claudeLocalePack') || 'zh'
};

function toggleLocalePack() {
  const panel = document.getElementById('localePanel');
  if (panel) {
    panel.classList.toggle('show');
  }
}

function selectLocale(lang) {
  claudeLocalePack.currentPack = lang;
  claudeLocalePack.enabled = true;
  localStorage.setItem('claudeLocalePack', lang);
  localStorage.setItem('claudeLocalePackEnabled', 'true');
  updateLocalePackButton();
  
  // 更新 UI
  document.querySelectorAll('.locale-item').forEach(item => item.classList.remove('active'));
  event.currentTarget.classList.add('active');
  
  // 关闭面板
  document.getElementById('localePanel')?.classList.remove('show');
  
  // 发送给主进程
  ipcRenderer.send('set-locale-pack', lang);
  ipcRenderer.send('set-locale-pack', claudeLocalePack.currentPack);
}

function updateLocalePackButton() {
  const btn = document.getElementById('localePackBtn');
  if (btn) {
    const span = btn.querySelector('span');
    if (span) span.textContent = claudeLocalePack.currentPack === 'zh' ? '中文' : 'EN';
  }
}

window.toggleLocalePack = toggleLocalePack;

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    const lang = ipcRenderer.sendSync('get-claude-language');
    claudeLocalePack.currentPack = lang;
    localStorage.setItem('claudeLocalePack', lang);
    updateLocalePackButton();
  }, 100);
});

// ==================== Claude 汉化 ====================

async function initClaudeLocale() {
  if (window.LocaleRenderer) {
    window.claudeLocale = new window.LocaleRenderer();
    await window.claudeLocale.init();
  }
}

async function switchClaudeLocale() {
  if (window.claudeLocale) {
    const ok = await window.claudeLocale.switchLocale();
    if (ok) ipcRenderer.send('set-locale', window.claudeLocale.currentLocale);
  }
}

window.switchClaudeLocale = switchClaudeLocale;
window.initClaudeLocale = initClaudeLocale;

ipcRenderer.on('locale-changed', (event, code) => {
  if (window.claudeLocale && window.claudeLocale.currentLocale !== code) {
    window.claudeLocale.loadLocale(code);
  }
});

document.addEventListener('DOMContentLoaded', () => setTimeout(initClaudeLocale, 500));

// ==================== 自动更新事件处理 ====================

let updateStatus = {
  checking: false,
  available: false,
  downloaded: false,
  version: null,
  progress: 0
};

// 监听主进程发送的更新状态
ipcRenderer.on('update-status', (event, data) => {
  console.log('[Renderer] Update status:', data.status, data);
  updateStatus.status = data.status;

  switch (data.status) {
    case 'checking':
      updateStatus.checking = true;
      showUpdateNotification('正在检查更新...', 'info');
      break;

    case 'available':
      updateStatus.available = true;
      updateStatus.version = data.version;
      showUpdateNotification(`发现新版本 v${data.version}，点击下载`, 'available', data);
      break;

    case 'not-available':
      updateStatus.checking = false;
      hideUpdateNotification();
      break;

    case 'downloading':
      updateStatus.progress = data.progress || 0;
      showUpdateNotification(`正在下载更新... ${Math.round(updateStatus.progress)}%`, 'downloading', data);
      break;

    case 'downloaded':
      updateStatus.downloaded = true;
      showUpdateNotification(`更新 v${data.version} 已下载，点击安装并重启`, 'downloaded', data);
      break;

    case 'error':
      updateStatus.checking = false;
      showUpdateNotification(`更新检查失败: ${data.error}`, 'error');
      break;
  }
});

/**
 * 显示更新通知
 * @param {string} message - 通知消息
 * @param {string} type - 类型: info, available, downloading, downloaded, error
 * @param {object} data - 额外数据
 */
function showUpdateNotification(message, type, data = null) {
  let notification = document.getElementById('updateNotification');
  
  if (!notification) {
    notification = document.createElement('div');
    notification.id = 'updateNotification';
    notification.style.cssText = `
      position: fixed;
      top: 60px;
      right: 20px;
      background: var(--bg-secondary, #1e1e1e);
      color: var(--text-primary, #e5e5e5);
      padding: 12px 16px;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      z-index: 10000;
      cursor: pointer;
      font-size: 13px;
      max-width: 300px;
      border: 1px solid var(--border-color, #333);
      transition: all 0.3s ease;
    `;
    document.body.appendChild(notification);
  }

  let bgColor = 'var(--bg-secondary, #1e1e1e)';
  let borderColor = 'var(--border-color, #333)';
  
  if (type === 'available') {
    bgColor = '#1a3a1a';
    borderColor = '#4ade80';
  } else if (type === 'downloaded') {
    bgColor = '#1a2a3a';
    borderColor = '#60a5fa';
  } else if (type === 'error') {
    bgColor = '#3a1a1a';
    borderColor = '#f87171';
  }

  notification.style.background = bgColor;
  notification.style.borderColor = borderColor;
  notification.textContent = message;
  notification.style.display = 'block';

  // 点击事件
  notification.onclick = () => {
    if (type === 'available') {
      ipcRenderer.send('download-update');
      notification.textContent = '正在下载更新...';
      notification.onclick = null;
    } else if (type === 'downloaded') {
      if (confirm(`更新 v${updateStatus.version} 已下载，是否立即重启并安装？`)) {
        ipcRenderer.send('install-update');
      }
    }
  };

  // 自动隐藏（仅 info 和 error 类型）
  if (type === 'info' || type === 'error') {
    setTimeout(() => {
      if (notification) notification.style.display = 'none';
    }, 3000);
  }
}

function hideUpdateNotification() {
  const notification = document.getElementById('updateNotification');
  if (notification) notification.style.display = 'none';
}

// 暴露到全局，供 Hub 面板按钮调用
window.toggleHubPanel = function() {
  console.log('[Hub] Mod not loaded yet');
};

window.checkForUpdates = function() {
  ipcRenderer.send('check-for-updates');
};

window.downloadUpdate = function() {
  ipcRenderer.send('download-update');
};

window.installUpdate = function() {
  if (confirm(`更新 v${updateStatus.version} 已下载，是否立即重启并安装？`)) {
    ipcRenderer.send('install-update');
  }
};

// ==================== 皮肤切换 ====================

// WorkBuddy 式：localStorage 驱动，Electron 自动持久化，IPC 仅同步菜单
function switchTheme(theme) {
  currentTheme = theme;
  localStorage.setItem('claude-desktop-theme', theme);

  if (theme === 'paper') {
    document.documentElement.setAttribute('data-theme', 'paper');
    if (window.terminal) { window.terminal.options.theme = paperTheme; window.terminal.refresh(); }
  } else {
    document.documentElement.removeAttribute('data-theme');
    if (window.terminal) { window.terminal.options.theme = darkTheme; window.terminal.refresh(); }
  }

  // 通知主进程更新菜单勾选
  ipcRenderer.send('theme-changed', theme);

  // 重新适配终端尺寸
  setTimeout(() => {
    if (window.terminal) fitTerminal(window.terminal);
  }, 50);
}

// 暴露到全局，供菜单调用
window.switchTheme = switchTheme;

// ==================== Mod 系统 ====================

window.__loadedMods = [];
window.__modInstances = new Map();

// 监听主进程的 Mod 加载指令
ipcRenderer.on('mod-load-all', (event, modConfigs) => {
  console.log('[Renderer] Loading', modConfigs.length, 'mod(s)');
  
  let loadedCount = 0;
  let failedCount = 0;
  const loadedNames = [];
  
  modConfigs.forEach(modConfig => {
    if (!modConfig.enabled) return;
    const ok = loadMod(modConfig);
    if (ok) { loadedCount++; loadedNames.push(modConfig.id); }
    else failedCount++;
  });
  
  // 全部加载完成后输出一行总结
  if (window.terminal) {
    if (loadedCount > 0) {
      window.terminal.write('\r\n\x1b[90m' + loadedCount + ' mods loaded (' + loadedNames.join(', ') + ')\x1b[0m\r\n');
    }
  }
  
  // 更新状态栏 mod 数量
  const modInfo = document.getElementById('modInfo');
  if (modInfo) modInfo.textContent = 'Mods: ' + loadedCount;
});

// 监听 Mod 卸载指令
ipcRenderer.on('mod-unload', (event, modId) => {
  console.log('[Renderer] Unloading mod:', modId);
  unloadMod(modId);
});

// 监听菜单更新
ipcRenderer.on('mod-menu-updated', (event, modMenus) => {
  // Mod 菜单更新时，mod 可以监听此事件更新自己的 UI
  window.dispatchEvent(new CustomEvent('mod-menu-updated', { detail: modMenus }));
});

/**
 * 加载单个 Mod
 */
function loadMod(modConfig) {
  try {
    // 通过 IPC 同步获取 Mod 源码（主进程读取文件）
    const source = ipcRenderer.sendSync('mod-get-source', modConfig.id);
    if (!source) {
      console.error('[Renderer] Failed to get source for mod:', modConfig.id);
      return false;
    }

    // 创建 API 实例
    const modAPI = window.ClaudeModAPI.createModAPI({
      name: modConfig.id,
      version: modConfig.version,
      description: modConfig.description,
      permissions: modConfig.permissions
    });

    // 在沙箱中执行 Mod 代码
    const modModule = { exports: {} };
    
    const modFn = new Function('require', 'module', 'exports', 'ClaudeModAPI', 'console', source);
    modFn(
      (name) => {
        // Mod 的 require 只允许加载部分内置模块
        const allowedModules = ['path', 'url', 'util', 'fs', 'os', 'crypto', 'events', 'stream', 'buffer', 'child_process',
          'codemirror', '@codemirror/state', '@codemirror/view', '@codemirror/commands',
          '@codemirror/language', '@codemirror/lang-javascript', '@codemirror/lang-python',
          '@codemirror/lang-html', '@codemirror/lang-css', '@codemirror/lang-json',
          '@codemirror/theme-one-dark', '@codemirror/search', '@lezer/common', '@lezer/highlight',
          '@lezer/lr', '@lezer/javascript', '@lezer/python', '@lezer/html', '@lezer/css', '@lezer/json'];
        if (allowedModules.includes(name)) {
          return require(name);
        }
        throw new Error(`Mod "${modConfig.id}" cannot require "${name}"`);
      },
      modModule,
      modModule.exports,
      modAPI,
      console
    );

    // 使用 modModule.exports（CommonJS 标准：module.exports 替代了 exports 引用）
    const exports = modModule.exports;

    // 调用 Mod 的激活函数（如果存在）
    if (typeof exports.activate === 'function') {
      exports.activate(modAPI);
    }

    // 记录已加载的 Mod
    window.__loadedMods.push(modConfig);
    window.__modInstances.set(modConfig.id, {
      config: modConfig,
      exports: exports,
      api: modAPI
    });

    console.log('[Renderer] Mod loaded:', modConfig.id);
    return true;
  } catch (err) {
    console.error('[Renderer] Failed to load mod', modConfig.id, ':', err.message);
    return false;
  }
}

/**
 * 卸载 Mod
 */
function unloadMod(modId) {
  const instance = window.__modInstances.get(modId);
  if (!instance) return;

  // 调用停用函数
  if (typeof instance.exports.deactivate === 'function') {
    try {
      instance.exports.deactivate(instance.api);
    } catch (err) {
      console.error('[Renderer] Mod deactivate error:', err);
    }
  }

  // 清理存储
  if (instance.api.storage) {
    instance.api.storage.clear();
  }

  window.__modInstances.delete(modId);
  window.__loadedMods = window.__loadedMods.filter(m => m.id !== modId);
  
  console.log('[Renderer] Mod unloaded:', modId);
}

console.log('[Renderer] Mod system ready');

// ==================== 命令面板 ====================

// Claude Code CLI 全部命令
var CLAUDE_COMMANDS = [
  // === 常用 ===
  { cmd: '/help', desc: '帮助', cat: '常用' },
  { cmd: '/clear', desc: '清空对话', cat: '常用' },
  { cmd: '/compact', desc: '压缩上下文', cat: '常用' },
  { cmd: '/exit', desc: '退出', cat: '常用' },
  { cmd: '/model', desc: '切换模型', cat: '常用' },
  { cmd: '/cost', desc: '会话费用', cat: '常用' },
  { cmd: '/config', desc: '设置界面', cat: '常用' },
  { cmd: '/status', desc: '系统状态', cat: '常用' },
  { cmd: '/init', desc: '初始化项目', cat: '常用' },
  { cmd: '/resume', desc: '恢复会话', cat: '常用' },
  { cmd: '/rename', desc: '重命名会话', cat: '常用' },
  { cmd: '/skills', desc: '技能列表', cat: '常用' },
  { cmd: '/diff', desc: '差异对比', cat: '常用' },
  { cmd: '/doctor', desc: '诊断安装', cat: '常用' },
  // === 会话 ===
  { cmd: '/branch', desc: '分支对话', cat: '会话' },
  { cmd: '/btw', desc: '旁路提问', cat: '会话' },
  { cmd: '/context', desc: '上下文可视化', cat: '会话' },
  { cmd: '/copy', desc: '复制回复', cat: '会话' },
  { cmd: '/export', desc: '导出对话', cat: '会话' },
  { cmd: '/recap', desc: '会话摘要', cat: '会话' },
  { cmd: '/rewind', desc: '回退检查点', cat: '会话' },
  { cmd: '/focus', desc: '专注模式', cat: '会话' },
  // === 项目 ===
  { cmd: '/add-dir', desc: '添加目录', cat: '项目' },
  { cmd: '/memory', desc: '记忆管理', cat: '项目' },
  { cmd: '/review', desc: 'PR 审查', cat: '项目' },
  { cmd: '/security-review', desc: '安全审查', cat: '项目' },
  { cmd: '/hooks', desc: '钩子配置', cat: '项目' },
  { cmd: '/permissions', desc: '权限管理', cat: '项目' },
  // === 工作流 ===
  { cmd: '/plan', desc: '计划模式', cat: '工作流' },
  { cmd: '/effort', desc: '努力级别', cat: '工作流' },
  { cmd: '/fast', desc: '快速模式', cat: '工作流' },
  { cmd: '/debug', desc: '调试日志', cat: '工作流' },
  { cmd: '/batch', desc: '批量任务', cat: '工作流' },
  { cmd: '/loop', desc: '循环任务', cat: '工作流' },
  { cmd: '/schedule', desc: '定时任务', cat: '工作流' },
  // === 系统 ===
  { cmd: '/plugin', desc: '插件管理', cat: '系统' },
  { cmd: '/reload-plugins', desc: '重载插件', cat: '系统' },
  { cmd: '/mcp', desc: 'MCP 管理', cat: '系统' },
  { cmd: '/sandbox', desc: '沙箱模式', cat: '系统' },
  { cmd: '/login', desc: '登录', cat: '系统' },
  { cmd: '/logout', desc: '登出', cat: '系统' },
  { cmd: '/feedback', desc: '反馈', cat: '系统' },
  { cmd: '/upgrade', desc: '升级计划', cat: '系统' },
  // === 显示 ===
  { cmd: '/theme', desc: '切换主题', cat: '显示' },
  { cmd: '/color', desc: '提示栏颜色', cat: '显示' },
  { cmd: '/tui', desc: '终端UI', cat: '显示' },
  { cmd: '/statusline', desc: '状态行', cat: '显示' },
  // === 集成 ===
  { cmd: '/ide', desc: 'IDE集成', cat: '集成' },
  { cmd: '/desktop', desc: '桌面应用', cat: '集成' },
  { cmd: '/remote-control', desc: '远程控制', cat: '集成' },
  { cmd: '/teleport', desc: '远程传送', cat: '集成' },
  { cmd: '/team-onboarding', desc: '团队入门指南', cat: '集成' },
  // === 高级 ===
  { cmd: '/ultraplan', desc: '超级计划', cat: '高级' },
  { cmd: '/ultrareview', desc: '超级审查', cat: '高级' },
  { cmd: '/insights', desc: '使用分析', cat: '高级' },
  { cmd: '/powerup', desc: '功能发现', cat: '高级' },
  { cmd: '/agents', desc: '智能体管理', cat: '高级' },
  { cmd: '/keybindings', desc: '快捷键', cat: '高级' },
  { cmd: '/tasks', desc: '后台任务', cat: '高级' },
  { cmd: '/stickers', desc: '贴纸', cat: '高级' },
  { cmd: '/voice', desc: '语音输入', cat: '高级' },
  { cmd: '/release-notes', desc: '更新日志', cat: '高级' },
  // === 快捷键 ===
  { cmd: 'Ctrl+C', desc: '取消当前操作', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+D', desc: '退出 / 发送 EOF', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+L', desc: '清屏', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+R', desc: '搜索命令历史', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+A', desc: '光标移到行首', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+E', desc: '光标移到行尾', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+K', desc: '剪切光标到行尾', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+U', desc: '剪切光标到行首', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+W', desc: '删除前一个词', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+Y', desc: '粘贴剪切内容', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+Z', desc: '撤销 / 挂起', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Tab', desc: '自动补全', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Esc', desc: '退出当前模式', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+Shift+Enter', desc: '多行输入模式', cat: '快捷键', type: 'shortcut' },
  { cmd: '↑/↓', desc: '浏览命令历史', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+Shift+C', desc: '复制选中文本', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+Shift+V', desc: '粘贴文本', cat: '快捷键', type: 'shortcut' },
  { cmd: 'Ctrl+/', desc: '查看所有快捷键', cat: '快捷键', type: 'shortcut' },
  { cmd: 'PageUp/PageDown', desc: '终端翻页', cat: '快捷键', type: 'shortcut' }
];

// 获取唯一分类列表
function getCmdCategories() {
  var seen = {};
  return CLAUDE_COMMANDS.map(function(c) { return c.cat; }).filter(function(c) {
    if (seen[c]) return false;
    seen[c] = true;
    return true;
  });
}

// 构建命令面板
function buildCommandsPanel(filter) {
  var list = document.getElementById('cmdCategoryList');
  if (!list) return;
  list.innerHTML = '';
  
  var filtered = CLAUDE_COMMANDS;
  if (filter) {
    var q = filter.toLowerCase();
    filtered = CLAUDE_COMMANDS.filter(function(c) {
      return c.cmd.toLowerCase().indexOf(q) !== -1 || c.desc.indexOf(q) !== -1;
    });
  }
  
  if (filtered.length === 0) {
    list.innerHTML = '<div class="cmd-no-results">未找到匹配的命令</div>';
    return;
  }
  
  if (filter) {
    var grid = document.createElement('div');
    grid.className = 'cmd-grid';
    filtered.forEach(function(c) { grid.appendChild(createCmdBtn(c)); });
    list.appendChild(grid);
  } else {
    getCmdCategories().forEach(function(cat) {
      var cmds = filtered.filter(function(c) { return c.cat === cat; });
      if (cmds.length === 0) return;
      
      var label = document.createElement('div');
      label.className = 'cmd-category';
      label.textContent = cat;
      list.appendChild(label);
      
      var grid = document.createElement('div');
      grid.className = 'cmd-grid';
      cmds.forEach(function(c) { grid.appendChild(createCmdBtn(c)); });
      list.appendChild(grid);
    });
  }
}

function createCmdBtn(cmd) {
  var btn = document.createElement('button');
  var isShortcut = cmd.type === 'shortcut';
  btn.className = 'cmd-btn' + (isShortcut ? ' cmd-btn-shortcut' : '');
  if (isShortcut) btn.setAttribute('data-shortcut', cmd.cmd);
  btn.innerHTML = '<span class="cmd-btn-name">' + cmd.cmd + '</span><span class="cmd-btn-desc">' + cmd.desc + '</span>';
  btn.onclick = function() {
    if (isShortcut) {
      // 快捷键按钮：显示提示信息
      if (window.terminal) {
        window.terminal.write('\r\n\x1b[33m[快捷键] ' + cmd.cmd + ': ' + cmd.desc + '\x1b[0m\r\n');
      }
      toggleCommands(true);
    } else {
      sendCommand(cmd.cmd);
    }
  };
  return btn;
}

function sendCommand(cmd) {
  if (window.terminal) {
    window.terminal.write('\r\n\x1b[36m> ' + cmd + '\x1b[0m\r\n');
  }
  ipcRenderer.send('terminal-input', cmd + '\r');
  toggleCommands(true);
}

function filterCommands() {
  var input = document.getElementById('cmdSearchInput');
  var val = input ? input.value.trim() : '';
  buildCommandsPanel(val || null);
}

// 构建新命令面板
function buildCommandList(filter) {
  var list = document.getElementById('commandList');
  if (!list) return;
  list.innerHTML = '';
  
  var filtered = CLAUDE_COMMANDS;
  if (filter) {
    var q = filter.toLowerCase();
    filtered = CLAUDE_COMMANDS.filter(function(c) {
      return c.cmd.toLowerCase().indexOf(q) !== -1 || c.desc.indexOf(q) !== -1;
    });
  }
  
  if (filtered.length === 0) {
    list.innerHTML = '<div class="command-item" style="justify-content:center;color:var(--text-muted)">未找到匹配的命令</div>';
    return;
  }
  
  filtered.forEach(function(cmd, idx) {
    var item = document.createElement('div');
    item.className = 'command-item' + (idx === 0 ? ' selected' : '');
    item.innerHTML = '<span class="command-key">' + cmd.cmd + '</span><span class="command-desc">' + cmd.desc + '</span>';
    item.onclick = function() {
      sendCommand(cmd.cmd);
    };
    list.appendChild(item);
  });
}

var commandsOpen = false;
function toggleCommands(forceClose) {
  var panel = document.getElementById('commandPanel');
  var overlay = document.getElementById('overlay');
  if (!panel) return;

  if (forceClose) {
    commandsOpen = false;
    panel.classList.remove('show');
    overlay?.classList.remove('show');
    return;
  }
  
  commandsOpen = !commandsOpen;
  if (commandsOpen) {
    closeAllPanels();
    panel.classList.add('show');
    overlay?.classList.add('show');
    buildCommandList(null);
    setTimeout(function() {
      var inp = document.getElementById('commandInput');
      if (inp) {
        inp.value = '';
        inp.focus();
      }
    }, 100);
  } else {
    panel.classList.remove('show');
    overlay?.classList.remove('show');
  }
}

// 命令输入框事件
document.addEventListener('DOMContentLoaded', function() {
  var input = document.getElementById('commandInput');
  if (input) {
    input.addEventListener('input', function() {
      buildCommandList(this.value);
    });
    input.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        var selected = document.querySelector('.command-item.selected');
        if (selected) selected.click();
      } else if (e.key === 'Escape') {
        toggleCommands(true);
      }
    });
  }
});

document.addEventListener('click', function(e) {
  var panel = document.getElementById('commandPanel');
  if (panel && commandsOpen && !e.target.closest('#commandPanel') && !e.target.closest('.header-btn')) {
    toggleCommands(true);
  }
});

window.toggleCommands = toggleCommands;
window.buildCommandList = buildCommandList;

// 监听主进程"关于"事件
ipcRenderer.on('show-about', function() {
  toggleAboutPanel();
});
