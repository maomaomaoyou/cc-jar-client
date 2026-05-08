/**
 * CC 罐子 Mod Loader（主进程）
 * 
 * 职责：
 * 1. 扫描 mods/ 文件夹，发现已安装的 Mod
 * 2. 验证 mod.json 的合法性
 * 3. 将 Mod 信息发送给渲染进程加载
 * 4. 管理 Mod 菜单/主题注册
 * 5. 处理 Mod 生命周期
 */

const path = require('path');
const fs = require('fs');
const { ipcMain, Menu } = require('electron');

class ModLoader {
  constructor() {
    /** @type {Map<string, object>} Mod 注册表 */
    this.registry = new Map();

    /** @type {object|null} 主窗口引用 */
    this.mainWindow = null;

    /** @type {string} Mod 文件夹路径 */
    this.modsDir = path.join(__dirname, '..', 'mods');

    /** @type {Map<string, object>} Mod 添加的菜单项 */
    this.modMenus = new Map();

    /** @type {Map<string, object>} 自定义主题 */
    this.customThemes = new Map();
  }

  /**
   * 初始化加载器
   * @param {BrowserWindow} mainWindow
   */
  init(mainWindow) {
    this.mainWindow = mainWindow;
    this.registerIPC();
    console.log('[ModLoader] Initialized');
  }

  /**
   * 扫描 mods/ 文件夹
   * @returns {Array} 扫描到的 Mod 配置列表
   */
  scanMods() {
    const mods = [];

    if (!fs.existsSync(this.modsDir)) {
      console.log('[ModLoader] mods/ directory not found, creating...');
      this._log('Mods 目录不存在: ' + this.modsDir);
      fs.mkdirSync(this.modsDir, { recursive: true });
      return mods;
    }

    this._log('Mods 目录: ' + this.modsDir);
    const entries = fs.readdirSync(this.modsDir, { withFileTypes: true });
    this._log('扫描到 ' + entries.length + ' 个条目');
    
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        this._log('跳过非目录: ' + entry.name);
        continue;
      }

      const modPath = path.join(this.modsDir, entry.name);
      const configPath = path.join(modPath, 'mod.json');
      this._log('检查目录: ' + entry.name);

      if (!fs.existsSync(configPath)) {
        console.log(`[ModLoader] Skipping ${entry.name}: no mod.json`);
        this._log('跳过 ' + entry.name + ': 无 mod.json');
        continue;
      }

      try {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        this._log(entry.name + '/mod.json 解析成功, name=' + config.name);
        
        // 验证必填字段
        if (!config.name) {
          console.log(`[ModLoader] Skipping ${entry.name}: missing "name"`);
          this._log('跳过 ' + entry.name + ': 缺少 name 字段');
          continue;
        }
        if (!config.main) {
          console.log(`[ModLoader] Skipping ${entry.name}: missing "main"`);
          this._log('跳过 ' + entry.name + ': 缺少 main 字段');
          continue;
        }

        const mainFile = path.join(modPath, config.main);
        if (!fs.existsSync(mainFile)) {
          console.log(`[ModLoader] Skipping ${entry.name}: main file not found (${config.main})`);
          this._log('跳过 ' + entry.name + ': main 文件不存在 (' + config.main + ')');
          continue;
        }

        // 验证版本兼容性
        if (config.minAppVersion) {
          const appVer = '1.0.0'; // TODO: 从 package.json 读取
          if (this.compareVersion(appVer, config.minAppVersion) < 0) {
            console.log(`[ModLoader] Skipping ${config.name}: requires app >= ${config.minAppVersion}`);
            this._log('跳过 ' + config.name + ': 需要 app >= ' + config.minAppVersion);
            continue;
          }
        }

        const modInfo = {
          id: config.name,
          name: config.name,
          version: config.version || '0.0.0',
          description: config.description || '',
          author: config.author || 'Unknown',
          permissions: config.permissions || [],
          minAppVersion: config.minAppVersion || null,
          maxAppVersion: config.maxAppVersion || null,
          path: modPath,
          mainFile: mainFile,
          configPath: configPath,
          enabled: true,
          status: 'registered' // registered | enabled | disabled | error
        };

        this.registry.set(modInfo.id, modInfo);
        mods.push(modInfo);

        console.log(`[ModLoader] Registered: ${modInfo.name} v${modInfo.version}`);
        this._log('已注册: ' + modInfo.name + ' v' + modInfo.version);
      } catch (err) {
        console.error(`[ModLoader] Failed to load ${entry.name}:`, err.message);
        this._log('加载失败 ' + entry.name + ': ' + err.message);
      }
    }

    this._log('扫描完成，共注册 ' + mods.length + ' 个 Mod');
    return mods;
  }

  /**
   * 发送终端可见日志 — 静默模式，只输出到 console
   */
  _log(msg) {
    console.log('[ModLoader:Scan] ' + msg);
  }

  /**
   * 加载所有已注册的 Mod（发送到渲染进程执行）
   */
  loadAllMods() {
    const mods = this.scanMods();
    
    if (mods.length === 0) {
      console.log('[ModLoader] No mods found');
      return;
    }

    // 发送 Mod 列表到渲染进程
    const modConfigs = mods.map(m => ({
      id: m.id,
      name: m.name,
      version: m.version,
      description: m.description,
      author: m.author,
      permissions: m.permissions,
      mainFile: m.mainFile.replace(/\\/g, '/'),
      enabled: m.enabled
    }));

    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('mod-load-all', modConfigs);
      console.log(`[ModLoader] Sent ${modConfigs.length} mod(s) to renderer`);
    }
  }

  /**
   * 获取 Mod 的主文件内容
   * @param {string} modId
   * @returns {string|null}
   */
  getModSource(modId) {
    const mod = this.registry.get(modId);
    if (!mod) return null;
    try {
      return fs.readFileSync(mod.mainFile, 'utf8');
    } catch (err) {
      console.error(`[ModLoader] Failed to read source for ${modId}:`, err);
      return null;
    }
  }

  /**
   * 启用 Mod
   * @param {string} modId
   */
  enableMod(modId) {
    const mod = this.registry.get(modId);
    if (!mod) return false;
    mod.enabled = true;
    mod.status = 'enabled';
    
    // 重新发送加载消息
    this.loadAllMods();
    return true;
  }

  /**
   * 禁用 Mod
   * @param {string} modId
   */
  disableMod(modId) {
    const mod = this.registry.get(modId);
    if (!mod) return false;
    mod.enabled = false;
    mod.status = 'disabled';
    
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('mod-unload', modId);
    }
    return true;
  }

  /**
   * 重载 Mod
   * @param {string} modId
   */
  reloadMod(modId) {
    this.disableMod(modId);
    setTimeout(() => this.enableMod(modId), 100);
  }

  // ==================== IPC 注册 ====================

  registerIPC() {
    // 渲染进程请求 Mod 源代码
    ipcMain.on('mod-get-source', (event, modId) => {
      event.returnValue = this.getModSource(modId);
    });

    // Mod 菜单注册
    ipcMain.on('mod-menu-add', (event, { modId, label, accelerator, action }) => {
      console.log(`[ModLoader] Menu add from ${modId}: ${label}`);
      if (!this.modMenus.has(modId)) {
        this.modMenus.set(modId, []);
      }
      this.modMenus.get(modId).push({ label, accelerator, action });
      
      // 触发菜单重建
      this.rebuildMenu();
    });

    // Mod 菜单移除
    ipcMain.on('mod-menu-remove-all', (event, { modId }) => {
      this.modMenus.delete(modId);
      this.rebuildMenu();
    });

    // Mod 主题注册
    ipcMain.on('mod-theme-register', (event, { modId, name, themeConfig }) => {
      console.log(`[ModLoader] Theme register from ${modId}: ${name}`);
      this.customThemes.set(name, { modId, config: themeConfig });
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send('mod-theme-registered', { name, themeConfig });
      }
    });

    // 获取 Mod 列表
    ipcMain.on('mod-get-list', (event) => {
      const list = Array.from(this.registry.values()).map(m => ({
        id: m.id,
        name: m.name,
        version: m.version,
        description: m.description,
        author: m.author,
        permissions: m.permissions,
        enabled: m.enabled,
        status: m.status
      }));
      event.returnValue = list;
    });

    // 获取自定义主题列表
    ipcMain.on('mod-theme-get-all', (event) => {
      event.returnValue = Object.fromEntries(this.customThemes);
    });

    // === Mod 管理器 IPC ===

    // 获取所有 Mod 状态（含启用/禁用）
    var modsDirRef = this.modsDir;
    ipcMain.on('mod:mod-manager:mod-manager-list', function(event) {
      var result = [];
      if (fs.existsSync(modsDirRef)) {
        var entries = fs.readdirSync(modsDirRef, { withFileTypes: true });
        for (var i = 0; i < entries.length; i++) {
          var entry = entries[i];
          if (!entry.isDirectory()) continue;
          var modPath = path.join(modsDirRef, entry.name);
          var configPath = path.join(modPath, 'mod.json');
          if (!fs.existsSync(configPath)) continue;
          try {
            var config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
            if (!config.name || !config.main) continue;
            var mainFile = path.join(modPath, config.main);
            var disabledFile = mainFile + '.disabled';
            result.push({
              id: config.name, name: config.name,
              version: config.version || '0.0.0',
              description: config.description || '',
              author: config.author || '',
              permissions: config.permissions || [],
              enabled: fs.existsSync(mainFile),
              disabled: fs.existsSync(disabledFile),
              path: modPath
            });
          } catch(e) {}
        }
      }
      event.returnValue = result;
    });

    // 启用/禁用 Mod（PCL 风格：改名）
    var mDir2 = this.modsDir;
    ipcMain.on('mod:mod-manager:mod-manager-toggle', function(event, modId) {
      var modPath = path.join(mDir2, modId);
      var configPath = path.join(modPath, 'mod.json');
      if (!fs.existsSync(configPath)) { event.returnValue = 'not_found'; return; }
      var config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      var mainFile = path.join(modPath, config.main);
      var disabledFile = mainFile + '.disabled';
      if (fs.existsSync(mainFile)) {
        fs.renameSync(mainFile, disabledFile);
        event.returnValue = 'disabled';
      } else if (fs.existsSync(disabledFile)) {
        fs.renameSync(disabledFile, mainFile);
        event.returnValue = 'enabled';
      } else {
        event.returnValue = 'no_file';
      }
    });

    // 卸载 Mod
    var mDir3 = this.modsDir;
    ipcMain.on('mod:mod-manager:mod-manager-delete', function(event, modId) {
      var modPath = path.join(mDir3, modId);
      if (fs.existsSync(modPath)) {
        try {
          fs.rmSync(modPath, { recursive: true, force: true });
          event.returnValue = 'deleted';
        } catch(e) {
          event.returnValue = 'error: ' + e.message;
        }
      } else {
        event.returnValue = 'not_found';
      }
    });

    // 重载所有 Mod
    ipcMain.on('mod:mod-manager:mod-manager-reload', function(event) {
      this.loadAllMods();
      event.returnValue = 'reloaded';
    }.bind(this));
  }

  /**
   * 重建应用菜单（包含 Mod 添加的菜单项）
   */
  rebuildMenu() {
    try {
      const menu = Menu.getApplicationMenu();
      if (!menu) return;

      // 查找或创建 "Mods" 菜单
      let modsMenu = menu.items.find(item => item.label === 'Mods');
      
      if (this.modMenus.size > 0 && !modsMenu) {
        // 需要重建整个菜单来添加 Mods 菜单
        // 这里比较复杂，简化处理：通过 IPC 通知渲染进程更新菜单
        this.notifyMenuUpdated();
      } else if (this.modMenus.size === 0 && modsMenu) {
        this.notifyMenuUpdated();
      }
    } catch (err) {
      console.error('[ModLoader] Failed to rebuild menu:', err);
    }
  }

  notifyMenuUpdated() {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('mod-menu-updated', 
        Array.from(this.modMenus.entries()).map(([modId, items]) => ({ modId, items }))
      );
    }
  }

  /**
   * 简单版本比较
   * @returns {number} -1, 0, 1
   */
  compareVersion(a, b) {
    const pa = a.split('.').map(Number);
    const pb = b.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const na = pa[i] || 0;
      const nb = pb[i] || 0;
      if (na < nb) return -1;
      if (na > nb) return 1;
    }
    return 0;
  }
}

// 单例
module.exports = new ModLoader();
