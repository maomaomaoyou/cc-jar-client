/**
 * CC 罐子 Mod API
 * 
 * 暴露给 Mod 的能力接口，Mod 通过 window.ClaudeModAPI 访问
 * 
 * 设计原则：
 * 1. 每个 Mod 获得的 API 实例受其 mod.json 中声明的 permissions 限制
 * 2. API 在渲染进程中运行，通过 IPC 与主进程通信
 * 3. 所有异步操作返回 Promise
 */

const { ipcRenderer, clipboard } = require('electron');
const path = require('path');

/**
 * 为指定 Mod 创建受限的 API 实例
 * @param {object} modConfig - mod.json 的内容
 * @returns {object} 受限的 API 对象
 */
function createModAPI(modConfig) {
  const modId = modConfig.name;
  const permissions = modConfig.permissions || [];

  function hasPerm(perm) {
    if (permissions.includes('*')) return true;
    return permissions.includes(perm);
  }

  const api = {};

  // ==================== 终端操作 ====================
  if (hasPerm('terminal')) {
    api.terminal = {
      /** 向终端写入数据 */
      write(data) {
        if (window.terminal) {
          window.terminal.write(data);
        }
      },

      /** 向 PTY 发送输入（等同于用户键盘输入） */
      sendInput(data) {
        ipcRenderer.send('terminal-input', data);
      },

      /** 清除终端 */
      clear() {
        if (window.terminal) {
          window.terminal.clear();
        }
      },

      /** 获取终端当前尺寸 {cols, rows} */
      getSize() {
        if (window.terminal) {
          return { cols: window.terminal.cols, rows: window.terminal.rows };
        }
        return { cols: 0, rows: 0 };
      },

      /** 监听终端输出 */
      onData(callback) {
        const handler = (event, data) => callback(data);
        ipcRenderer.on('terminal-data', handler);
        return () => ipcRenderer.removeListener('terminal-data', handler);
      },

      /** 获取选中文本 */
      getSelection() {
        if (window.terminal && window.terminal.hasSelection()) {
          return window.terminal.getSelection();
        }
        return '';
      }
    };
  }

  // ==================== 菜单扩展 ====================
  if (hasPerm('menu')) {
    api.menu = {
      /** 添加菜单项 */
      addItem(label, options = {}) {
        ipcRenderer.send('mod-menu-add', {
          modId,
          label,
          accelerator: options.accelerator || null,
          action: options.action || null  // action 名称，由 mod 处理
        });
      },

      /** 移除 Mod 添加的所有菜单项 */
      removeAll() {
        ipcRenderer.send('mod-menu-remove-all', { modId });
      }
    };
  }

  // ==================== 主题 ====================
  if (hasPerm('theme')) {
    api.theme = {
      /** 获取当前主题 */
      getCurrent() {
        return window.currentTheme || 'paper';
      },

      /** 切换主题 */
      switchTo(theme) {
        if (typeof window.switchTheme === 'function') {
          window.switchTheme(theme);
        }
      },

      /** 注册自定义主题 */
      register(name, themeConfig) {
        ipcRenderer.send('mod-theme-register', { modId, name, themeConfig });
      }
    };
  }

  // ==================== 剪贴板 ====================
  if (hasPerm('clipboard')) {
    api.clipboard = {
      /** 读取剪贴板 */
      readText() {
        return clipboard.readText();
      },

      /** 写入剪贴板 */
      writeText(text) {
        clipboard.writeText(text);
      }
    };
  }

  // ==================== Mod 专用存储 ====================
  if (hasPerm('storage')) {
    api.storage = {
      /** 读取数据 */
      get(key) {
        try {
          const raw = localStorage.getItem(`mod_${modId}_${key}`);
          return raw ? JSON.parse(raw) : null;
        } catch (e) {
          return null;
        }
      },

      /** 写入数据 */
      set(key, value) {
        try {
          localStorage.setItem(`mod_${modId}_${key}`, JSON.stringify(value));
        } catch (e) {
          console.error(`[ModAPI] storage.set failed for ${modId}:`, e);
        }
      },

      /** 删除数据 */
      remove(key) {
        localStorage.removeItem(`mod_${modId}_${key}`);
      },

      /** 清空该 Mod 的所有数据 */
      clear() {
        const prefix = `mod_${modId}_`;
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(prefix)) keys.push(k);
        }
        keys.forEach(k => localStorage.removeItem(k));
      }
    };
  }

  // ==================== 通知 ====================
  if (hasPerm('notification')) {
    api.notification = {
      /** 发送系统通知 */
      show(title, body, options = {}) {
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification(title, { body, ...options });
        }
      },

      /** 请求通知权限 */
      async requestPermission() {
        if (typeof Notification !== 'undefined') {
          return Notification.requestPermission();
        }
        return 'denied';
      }
    };
  }

  // ==================== IPC 通信 ====================
  if (hasPerm('ipc')) {
    api.ipc = {
      /** 发送消息到主进程 */
      send(channel, ...args) {
        // 为 mod 的 IPC 添加前缀，避免冲突
        ipcRenderer.send(`mod:${modId}:${channel}`, ...args);
      },

      /** 同步发送并获取返回值 */
      sendSync(channel, ...args) {
        return ipcRenderer.sendSync(`mod:${modId}:${channel}`, ...args);
      },

      /** 监听来自主进程的消息 */
      on(channel, callback) {
        const fullChannel = `mod:${modId}:${channel}`;
        const handler = (event, ...args) => callback(...args);
        ipcRenderer.on(fullChannel, handler);
        return () => ipcRenderer.removeListener(fullChannel, handler);
      }
    };
  }

  // ==================== 元信息 ====================
  api.meta = {
    modId: modId,
    modName: modConfig.name,
    modVersion: modConfig.version,
    appVersion: '1.0.0'
  };

  return api;
}

/**
 * 获取所有已注册 Mod 的列表
 */
function getRegisteredMods() {
  return window.__loadedMods || [];
}

// 暴露到全局 — 尽早设置，避免依赖关系导致 undefined
try {
  window.ClaudeModAPI = {
    createModAPI,
    getRegisteredMods
  };
  console.log('[ModAPI] Mod API initialized');
  // 终端可见确认
  if (window.terminal) {
    window.terminal.write('\x1b[35m[ModAPI] API 已初始化（window.ClaudeModAPI 已就绪）\x1b[0m\r\n');
  }
} catch (e) {
  console.error('[ModAPI] Failed to initialize:', e);
}
