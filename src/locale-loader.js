/**
 * CC 罐子 汉化加载器
 * 负责加载和管理 Claude Code CLI 的汉化配置
 */

const fs = require('fs');
const path = require('path');

// 主进程使用的类
class LocaleLoader {
  constructor() {
    this.currentLocale = 'zh'; // 默认中文
    this.locales = new Map();
    this.localesPath = path.join(__dirname, 'locales');
  }

  // 加载所有语言包
  loadAllLocales() {
    try {
      const files = fs.readdirSync(this.localesPath);
      files.forEach(file => {
        if (file.endsWith('.json')) {
          const localeCode = path.basename(file, '.json');
          const filePath = path.join(this.localesPath, file);
          const content = JSON.parse(fs.readFileSync(filePath, 'utf8'));
          this.locales.set(localeCode, content);
          console.log(`[LocaleLoader] Loaded locale: ${localeCode}`);
        }
      });
    } catch (err) {
      console.error('[LocaleLoader] Failed to load locales:', err);
    }
  }

  // 获取当前语言
  getCurrentLocale() {
    return this.currentLocale;
  }

  // 切换语言
  setLocale(localeCode) {
    if (this.locales.has(localeCode)) {
      this.currentLocale = localeCode;
      console.log(`[LocaleLoader] Switched to locale: ${localeCode}`);
      return true;
    }
    console.error(`[LocaleLoader] Locale not found: ${localeCode}`);
    return false;
  }

  // 获取翻译文本
  translate(key, params = {}) {
    const locale = this.locales.get(this.currentLocale);
    if (!locale) return key;

    const keys = key.split('.');
    let value = locale;
    
    for (const k of keys) {
      if (value && value[k] !== undefined) {
        value = value[k];
      } else {
        // 回退到英文
        const enLocale = this.locales.get('en');
        if (enLocale) {
          let enValue = enLocale;
          for (const kk of keys) {
            if (enValue && enValue[kk] !== undefined) {
              enValue = enValue[kk];
            } else {
              return key;
            }
          }
          value = enValue;
        } else {
          return key;
        }
        break;
      }
    }

    // 替换参数
    if (typeof value === 'string') {
      return value.replace(/\{\{(\w+)\}\}/g, (match, key) => {
        return params[key] !== undefined ? params[key] : match;
      });
    }

    return value;
  }

  // 获取所有可用语言列表
  getAvailableLocales() {
    const list = [];
    this.locales.forEach((value, key) => {
      list.push({
        code: key,
        name: value.name || key
      });
    });
    return list;
  }

  // 生成 Claude Code 的环境变量配置
  getClaudeEnvConfig() {
    const locale = this.locales.get(this.currentLocale);
    if (!locale) return {};

    const isZh = this.currentLocale === 'zh';
    
    return {
      // 标准语言环境变量（POSIX 标准）
      LANG: isZh ? 'zh_CN.UTF-8' : 'en_US.UTF-8',
      LC_ALL: isZh ? 'zh_CN.UTF-8' : 'en_US.UTF-8',
      LC_MESSAGES: isZh ? 'zh_CN.UTF-8' : 'en_US.UTF-8',
      
      // Windows 特定的语言设置
      LANGUAGE: isZh ? 'zh_CN' : 'en_US',
      
      // 保留自定义变量供未来使用
      CLAUDE_LOCALE: this.currentLocale,
      CLAUDE_WELCOME_TITLE: this.translate('claude.welcome.title'),
      CLAUDE_WELCOME_SUBTITLE: this.translate('claude.welcome.subtitle'),
      CLAUDE_INPUT_PREFIX: this.translate('claude.input.prefix')
    };
  }
}

// 渲染进程使用的类（用于 UI 更新）
class LocaleRenderer {
  constructor() {
    this.currentLocale = localStorage.getItem('claudeLocale') || 'zh';
    this.localeData = null;
  }

  // 加载语言包
  async loadLocale(localeCode) {
    try {
      const response = await fetch(`./locales/${localeCode}.json`);
      this.localeData = await response.json();
      this.currentLocale = localeCode;
      localStorage.setItem('claudeLocale', localeCode);
      return true;
    } catch (err) {
      console.error('[LocaleRenderer] Failed to load locale:', err);
      return false;
    }
  }

  // 获取翻译
  t(key, params = {}) {
    if (!this.localeData) return key;

    const keys = key.split('.');
    let value = this.localeData;

    for (const k of keys) {
      if (value && value[k] !== undefined) {
        value = value[k];
      } else {
        return key;
      }
    }

    // 替换参数
    if (typeof value === 'string') {
      return value.replace(/\{\{(\w+)\}\}/g, (match, key) => {
        return params[key] !== undefined ? params[key] : match;
      });
    }

    return value;
  }

  // 切换语言
  async switchLocale() {
    const newLocale = this.currentLocale === 'zh' ? 'en' : 'zh';
    const success = await this.loadLocale(newLocale);
    if (success) {
      this.updateUI();
      // 通知主进程语言切换
      if (window.ipcRenderer) {
        window.ipcRenderer.send('locale-changed', newLocale);
      }
    }
    return success;
  }

  // 更新界面
  updateUI() {
    // 更新所有带有 data-i18n 属性的元素
    const elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      const translated = this.t(key);
      if (translated) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          el.placeholder = translated;
        } else {
          el.textContent = translated;
        }
      }
    });

    // 更新标题
    document.title = this.t('claude.welcome.title') || 'CC罐子客户端';

    console.log(`[LocaleRenderer] UI updated to ${this.currentLocale}`);
  }

  // 初始化
  async init() {
    await this.loadLocale(this.currentLocale);
    this.updateUI();
  }
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LocaleLoader, LocaleRenderer };
} else if (typeof window !== 'undefined') {
  window.LocaleRenderer = LocaleRenderer;
}
