/**
 * CC Switch 数据库服务 v8
 * 数据库路径：~/.cc-switch/cc-switch.db
 */

(function() {
  'use strict';

  const { ipcRenderer } = require('electron');

  window.CCSwitchService = {
    SQL: null,
    db: null,
    isInitialized: false,
    pollingInterval: null,
    lastUpdate: null,
    sessionStart: null, // 会话开始时间
    cache: {
      providers: [],
      usageSummary: null, // 本月累计
      sessionSummary: null, // 本次会话
      dailyRollups: [],
      proxyConfig: null,
      currentProvider: null,
      currentProviderId: null,
      accountBalance: null, // 账户余额
      balanceCurrency: 'CNY' // 余额货币
    },

    async init() {
      if (this.isInitialized) return;
      console.log('[CCSwitch] Initializing v9...');
      try {
        // 记录会话开始时间
        this.sessionStart = Math.floor(Date.now() / 1000);
        console.log('[CCSwitch] Session started at:', new Date(this.sessionStart * 1000).toLocaleString());
        
        await this._loadSQL();
        await this._loadDatabaseViaIPC();
        this.isInitialized = true;
        await this.refreshData();
        this.startPolling();
      } catch (error) {
        console.error('[CCSwitch] Init failed:', error);
      }
    },

    _loadSQL() {
      return new Promise((resolve, reject) => {
        if (window.initSqlJs) {
          window.initSqlJs({
            locateFile: file => `../node_modules/sql.js/dist/${file}`
          }).then(SQL => { this.SQL = SQL; resolve(); }).catch(reject);
          return;
        }
        const script = document.createElement('script');
        script.src = '../node_modules/sql.js/dist/sql-wasm.js';
        script.onload = () => {
          window.initSqlJs({
            locateFile: file => `../node_modules/sql.js/dist/${file}`
          }).then(SQL => { this.SQL = SQL; resolve(); }).catch(reject);
        };
        script.onerror = reject;
        document.head.appendChild(script);
      });
    },

    async _loadDatabaseViaIPC() {
      try {
        const cfg = await ipcRenderer.invoke('ccswitch-get-proxy-config');
        if (!cfg.error && cfg.config) this.cache.proxyConfig = cfg.config;

        const result = await ipcRenderer.invoke('ccswitch-get-usage');
        if (result.error) { console.warn('[CCSwitch] IPC error:', result.error); return; }
        if (result.dbBase64) await this._parseDatabase(result.dbBase64);

        console.log('[CCSwitch] Database loaded via IPC');
      } catch (error) {
        console.warn('[CCSwitch] IPC load failed:', error);
      }
    },

    async _parseDatabase(dbBase64) {
      if (!this.SQL) return;
      try {
        const binaryString = atob(dbBase64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
        this.db = new this.SQL.Database(bytes);
        console.log('[CCSwitch] Database parsed');

        this._queryProviders();
        this._queryUsageData();
      } catch (error) {
        console.error('[CCSwitch] Parse failed:', error);
      }
    },

    _queryProviders() {
      if (!this.db) return;
      try {
        const result = this.db.exec('SELECT id, name, settings_config, is_current FROM providers ORDER BY sort_index');
        if (result.length > 0 && result[0].values) {
          this.cache.providers = result[0].values.map(row => {
            let settings = {};
            try { settings = JSON.parse(row[2]); } catch(e) {}
            return { id: row[0], name: row[1], is_current: row[3] === 1, settings };
          });
          // 优先用 is_current，否则用第一个
          const current = this.cache.providers.find(p => p.is_current) || this.cache.providers[0];
          if (current) {
            this.cache.currentProvider = current;
            console.log('[CCSwitch] Current provider (from DB):', current.name);
          }
        }
      } catch (e) { console.error('[CCSwitch] Query providers failed:', e); }
    },

    _queryUsageData() {
      if (!this.db) return;
      try {
        let totalRequests = 0;
        let totalInputTokens = 0;
        let totalOutputTokens = 0;
        let totalCost = 0;
        let topModel = '';
        let topProviderId = '';

        // 1. 从 proxy_request_logs 读取实时数据（主要数据源）
        // 修复：明确使用时间戳过滤本月数据
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthStartTs = Math.floor(monthStart.getTime() / 1000);
        const logsSQL = 'SELECT provider_id, model, input_tokens, output_tokens, total_cost_usd, created_at FROM proxy_request_logs WHERE created_at >= ' + monthStartTs;
        const logsResult = this.db.exec(logsSQL);

        if (logsResult.length > 0 && logsResult[0].values && logsResult[0].values.length > 0) {
          const logs = logsResult[0].values;
          totalRequests = logs.length;
          totalInputTokens = 0;
          totalOutputTokens = 0;
          totalCost = 0;
          const modelCount = {};
          const providerCount = {};

          logs.forEach(row => {
            totalInputTokens += row[2] || 0;
            totalOutputTokens += row[3] || 0;
            const cost = parseFloat(row[4]) || 0;
            totalCost += cost;
            const m = row[1] || '';
            const pid = row[0] || '';
            if (m) modelCount[m] = (modelCount[m] || 0) + 1;
            if (pid) providerCount[pid] = (providerCount[pid] || 0) + 1;
          });

          // 找使用最多的模型和提供商
          let maxModelCount = 0, maxProviderCount = 0;
          for (const [model, count] of Object.entries(modelCount)) {
            if (count > maxModelCount) { maxModelCount = count; topModel = model; }
          }
          for (const [pid, count] of Object.entries(providerCount)) {
            if (count > maxProviderCount) { maxProviderCount = count; topProviderId = pid; }
          }

          console.log('[CCSwitch] From logs:', { topModel, topProviderId, totalRequests, totalCost });
        } else {
          // 2. 如果 logs 没有数据，尝试从 usage_daily_rollups 读取
          const rollupResult = this.db.exec("SELECT date, provider_id, model, request_count, input_tokens, output_tokens, total_cost_usd FROM usage_daily_rollups WHERE date >= date('now', 'start of month')");
          if (rollupResult.length > 0 && rollupResult[0].values && rollupResult[0].values.length > 0) {
            const modelCount = {};
            rollupResult[0].values.forEach(row => {
              totalRequests += row[3] || 0;
              totalInputTokens += row[4] || 0;
              totalOutputTokens += row[5] || 0;
              totalCost += parseFloat(row[6]) || 0;
              const m = row[2] || '';
              if (m) modelCount[m] = (modelCount[m] || 0) + 1;
              const pid = row[1] || '';
              if (pid) topProviderId = pid; // 取最后一个
            });
            let maxCount = 0;
            for (const [model, count] of Object.entries(modelCount)) {
              if (count > maxCount) { maxCount = count; topModel = model; }
            }
            console.log('[CCSwitch] From rollups:', { topModel, topProviderId, totalCost });
          }
        }

        // 2. 查询本次会话数据
        this._querySessionData();

        // 更新 current provider（如果和 DB 里的不一致，以实际使用的为准）
        if (topProviderId && this.cache.providers.length > 0) {
          const matchedProvider = this.cache.providers.find(p => p.id === topProviderId);
          if (matchedProvider) {
            this.cache.currentProvider = matchedProvider;
            this.cache.currentProviderId = topProviderId;
            console.log('[CCSwitch] Updated current provider to:', matchedProvider.name);
          }
        }

        // 更新当前模型
        if (topModel && this.cache.currentProvider) {
          this.cache.currentProvider.model = topModel;
        }

        this.cache.usageSummary = { totalRequests, totalInputTokens, totalOutputTokens, totalCost, avgLatency: 0 };
        console.log('[CCSwitch] Usage summary:', this.cache.usageSummary);

      } catch (error) {
        console.error('[CCSwitch] Query usage data failed:', error);
      }
    },

    /**
     * 查询账户余额
     */
    async _queryAccountBalance() {
      try {
        const result = await ipcRenderer.invoke('ccswitch-get-balance');
        if (!result.error && result.balance !== null) {
          this.cache.accountBalance = result.balance;
          this.cache.balanceCurrency = result.currency || 'CNY';
          console.log('[CCSwitch] Account balance:', this.cache.accountBalance, this.cache.balanceCurrency);
        }
      } catch (error) {
        console.error('[CCSwitch] Query account balance failed:', error);
      }
    },

    /**
     * 获取余额显示文本
     */
    getBalanceDisplay() {
      if (this.cache.accountBalance === null || this.cache.accountBalance === undefined) {
        return null;
      }
      return {
        value: this.cache.accountBalance,
        currency: this.cache.balanceCurrency
      };
    },

    /**
     * 查询本次会话数据（从软件启动开始）
     */
    _querySessionData() {
      if (!this.db || !this.sessionStart) return;

      try {
        const sessionStartTs = this.sessionStart;
        const logsSQL = 'SELECT provider_id, model, input_tokens, output_tokens, total_cost_usd, created_at FROM proxy_request_logs WHERE created_at >= ' + sessionStartTs;
        const logsResult = this.db.exec(logsSQL);

        let sessionRequests = 0;
        let sessionInputTokens = 0;
        let sessionOutputTokens = 0;
        let sessionCost = 0;

        if (logsResult.length > 0 && logsResult[0].values && logsResult[0].values.length > 0) {
          logsResult[0].values.forEach(row => {
            sessionRequests++;
            sessionInputTokens += row[2] || 0;
            sessionOutputTokens += row[3] || 0;
            sessionCost += parseFloat(row[4]) || 0;
          });

          console.log('[CCSwitch] Session data:', { sessionRequests, sessionCost, sessionTokens: sessionInputTokens + sessionOutputTokens });
        }

        this.cache.sessionSummary = {
          totalRequests: sessionRequests,
          totalInputTokens: sessionInputTokens,
          totalOutputTokens: sessionOutputTokens,
          totalCost: sessionCost
        };

      } catch (error) {
        console.error('[CCSwitch] Query session data failed:', error);
      }
    },

    async refreshData() {
      console.log('[CCSwitch] Refreshing...');
      try {
        const result = await ipcRenderer.invoke('ccswitch-get-usage');
        if (result.error) { console.warn('[CCSwitch] Refresh IPC error:', result.error); return false; }

        const cfg = await ipcRenderer.invoke('ccswitch-get-proxy-config');
        if (!cfg.error && cfg.config) this.cache.proxyConfig = cfg.config;

        if (result.dbBase64) await this._parseDatabase(result.dbBase64);

        // 查询余额
        await this._queryAccountBalance();

        this.lastUpdate = new Date();
        this._updateHubPanel();
        console.log('[CCSwitch] Refreshed');
        return true;
      } catch (error) {
        console.error('[CCSwitch] Refresh failed:', error);
        return false;
      }
    },

    getCurrentProvider() {
      if (this.cache.currentProvider) {
        const p = this.cache.currentProvider;
        const s = p.settings || {};
        return { id: p.id || '', name: p.name || 'Unknown', model: p.model || s.model || 'Unknown' };
      }
      if (this.cache.proxyConfig && this.cache.proxyConfig.providers) {
        const ps = this.cache.proxyConfig.providers;
        const c = ps.find(p => p.is_current) || ps[0];
        if (c) return { id: c.id || '', name: c.name || 'Unknown', model: c.model || c.settings?.model || 'Unknown' };
      }
      return { name: 'Unknown', model: 'Unknown' };
    },

    getUsageSummary() {
      return this.cache.usageSummary || { totalRequests: 0, totalInputTokens: 0, totalOutputTokens: 0, totalCost: 0, avgLatency: 0 };
    },

    getTotalTokens() {
      const s = this.getUsageSummary();
      return s.totalInputTokens + s.totalOutputTokens;
    },

    getTotalCost() {
      return this.getUsageSummary().totalCost;
    },

    getCurrentModel() {
      return this.getCurrentProvider().model || 'Unknown';
    },

    getCurrentProviderName() {
      return this.getCurrentProvider().name || 'Unknown';
    },

  /**
   * 模型上下文窗口映射表 (tokens)
   * 数据来源：各模型官方文档 + 2026年最新模型评测
   * 最后更新：2026-05-05
   * 如果模型不在表中，默认返回 200000 (200K)
   */
  MODEL_CONTEXT_MAP: {
    // ============ 2026 年旗舰模型 ============
    'gpt-5': 1000000,           // GPT-5 全系列：1M
    'gpt-5.4': 1000000,
    'gpt-5.5': 1000000,
    'gpt-4.1': 1000000,        // GPT-4.1 系列：1M
    'claude-opus-4': 200000,    // Claude Opus 4 全系列：200K
    'claude-opus-4.6': 200000,
    'claude-sonnet-4': 200000,  // Claude Sonnet 4 全系列：200K
    'claude-sonnet-4.6': 200000,
    'claude-haiku-4': 200000,   // Claude Haiku 4 全系列：200K
    'claude-haiku-4.5': 200000,
    'gemini-3.1-pro': 2000000, // Gemini 3.1 Pro：2M（行业最大）
    'gemini-3.1-flash': 1000000,
    'gemini-3.1-flash-lite': 1000000,
    'gemini-2.5-pro': 1000000,  // Gemini 2.5 系列：1M
    'gemini-2.5-flash': 1000000,

    // ============ DeepSeek 系列 ============
    'deepseek-v4': 1000000,     // DeepSeek V4：1M
    'deepseek-v3': 128000,      // DeepSeek V3：128K
    'deepseek-chat': 64000,
    'deepseek-coder': 64000,

    // ============ OpenAI 系列（旧版）============
    'gpt-4o': 128000,
    'gpt-4o-mini': 128000,
    'gpt-4-turbo': 128000,
    'gpt-4': 8192,
    'gpt-3.5-turbo': 16385,
    'o1-preview': 128000,
    'o1-mini': 128000,
    'gpt-5.4-mini': 1000000,   // GPT-5.4 Mini：1M
    'gpt-5.4-nano': 1000000,   // GPT-5.4 Nano：1M

    // ============ Anthropic Claude 系列（旧版）============
    'claude-3.5-sonnet': 200000,
    'claude-3.5-haiku': 200000,
    'claude-3-opus': 200000,
    'claude-3-sonnet': 200000,
    'claude-3-haiku': 200000,
    'claude-2.1': 200000,
    'claude-2': 100000,

    // ============ Google Gemini 系列（旧版）============
    'gemini-2.0-pro': 1000000,
    'gemini-2.0-flash': 1000000,
    'gemini-1.5-pro': 1000000,
    'gemini-1.5-flash': 1000000,
    'gemini-pro': 30720,

    // ============ Meta Llama 4 系列 ============
    'llama-4-maverick': 1000000, // Llama 4 Maverick：1M
    'llama-4-scout': 1000000,

    // ============ Kimi (Moonshot) 系列 ============
    'moonshot-v1': 128000,
    'kimi-k1.5': 128000,
    'kimi-k2': 128000,
    'kimi-k2.5': 128000,       // Kimi K2.5：128K

    // ============ 智谱 GLM 系列 ============
    'glm-4': 128000,
    'glm-4-plus': 128000,
    'glm-4-air': 128000,
    'glm-3-turbo': 128000,
    'glm-5': 128000,            // GLM-5 系列：128K
    'glm-5.1': 128000,

    // ============ MiniMax 系列 ============
    'minimax-text': 128000,
    'minimax-chat': 128000,
    'minimax-m2.5': 128000,    // MiniMax M2.5：128K
    'minimax-m2.7': 128000,    // MiniMax M2.7：128K

    // ============ 通义千问 Qwen 系列 ============
    'qwen-max': 128000,
    'qwen-plus': 128000,
    'qwen-turbo': 128000,
    'qwen2.5-72b': 128000,
    'qwen3-235b': 128000,      // Qwen3 系列：128K

    // ============ 文心一言 ERNIE 系列 ============
    'ernie-4.0': 128000,
    'ernie-3.5': 128000,

    // ============ Llama 系列（旧版）============
    'llama-3.3': 128000,
    'llama-3.2': 128000,
    'llama-3.1': 128000,
    'llama-2': 4096,

    // ============ Mistral 系列 ============
    'mistral-large': 128000,
    'mistral-medium': 32000,
    'mistral-small': 32000,

    // ============ 其他国产模型 ============
    'doubao-pro': 128000,
    'doubao-lite': 128000,
    'yi-34b': 32000,
    'yi-1.5-34b': 32000,
    'aquila-7b': 8192
  },

  getContextWindow() {
    const model = this.getCurrentModel().toLowerCase().trim();

    // 1. 精确匹配
    if (this.MODEL_CONTEXT_MAP[model]) {
      return this.MODEL_CONTEXT_MAP[model];
    }

    // 2. 模糊匹配（包含关键词）
    for (const [key, value] of Object.entries(this.MODEL_CONTEXT_MAP)) {
      if (model.includes(key) || key.includes(model)) {
        console.log('[CCSwitch] Context matched (fuzzy):', model, '->', key, '=', value);
        return value;
      }
    }

    // 3. 品牌关键词推断
    if (model.includes('deepseek-v4') || model.includes('deepseek-v3')) return 1000000;
    if (model.includes('deepseek')) return 64000;
    if (model.includes('gpt-4') || model.includes('gpt-3.5')) return 128000;
    if (model.includes('claude-3.5') || model.includes('claude-3')) return 200000;
    if (model.includes('gemini-1.5') || model.includes('gemini-2')) return 1000000;
    if (model.includes('gemini')) return 30720;
    if (model.includes('kimi') || model.includes('moonshot')) return 128000;
    if (model.includes('glm-4') || model.includes('glm-3')) return 128000;
    if (model.includes('minimax')) return 128000;
    if (model.includes('qwen')) return 128000;
    if (model.includes('ernie')) return 128000;
    if (model.includes('llama-3')) return 128000;
    if (model.includes('llama-2')) return 4096;
    if (model.includes('doubao')) return 128000;

    // 4. 默认返回 200K (Claude 标准)
    console.warn('[CCSwitch] Unknown model, using default context:', model);
    return 200000;
  },

  /**
   * 模型最新消息表
   * 数据来源：各模型官方公告 + 2026年最新动态
   * 最后更新：2026-05-05
   */
  MODEL_NEWS_MAP: {
    'deepseek-v4': '🔥 DeepSeek V4 已发布！\n支持 1M 上下文窗口，\n性能全面超越 GPT-4.1',
    'deepseek-v3': '✨ DeepSeek V3 更新\n128K 上下文窗口，\n性价比之王',
    'deepseek-chat': '💬 DeepSeek Chat\n适合日常对话和任务',
    'gpt-5': '🚀 GPT-5 震撼发布！\n1M 上下文窗口，\n支持多模态',
    'gpt-4.1': '⭐ GPT-4.1 上线\n1M 超长上下文，\n编程能力大幅提升',
    'claude-opus-4': '🧠 Claude Opus 4\nAnthropic 最强旗舰\n200K 上下文',
    'claude-sonnet-4': '⚡ Claude Sonnet 4\n平衡性能与成本\n200K 上下文',
    'claude-haiku-4': '🎯 Claude Haiku 4\n极速响应\n200K 上下文',
    'gemini-3.1-pro': '🌟 Gemini 3.1 Pro\n2M 行业最大上下文',
    'gemini-2.5-pro': '✨ Gemini 2.5 Pro\n1M 上下文',
    'kimi-k2': '💎 Kimi K2 发布\n128K 超长上下文',
    'glm-5': '🔮 GLM-5 上线\n128K 上下文窗口',
    'qwen3-235b': '💫 Qwen3-235B\n超大规模语言模型',
  },

  /**
   * 获取模型最新消息
   */
  getModelNews() {
    const model = this.getCurrentModel().toLowerCase().trim();

    // 1. 精确匹配
    if (this.MODEL_NEWS_MAP[model]) {
      return this.MODEL_NEWS_MAP[model];
    }

    // 2. 模糊匹配
    for (const [key, news] of Object.entries(this.MODEL_NEWS_MAP)) {
      if (model.includes(key) || key.includes(model)) {
        return news;
      }
    }

    // 3. 品牌关键词匹配
    if (model.includes('deepseek')) return '🔍 DeepSeek 系列模型\n性价比极高的选择';
    if (model.includes('gpt-5')) return '🚀 GPT-5 已发布\n1M 上下文窗口';
    if (model.includes('gpt-4')) return '⭐ GPT-4 系列\n强大的推理能力';
    if (model.includes('claude')) return '🧠 Claude 系列\n安全可靠的 AI 助手';
    if (model.includes('gemini')) return '🌟 Gemini 系列\nGoogle 最强模型';
    if (model.includes('kimi')) return '💎 Kimi 系列\n支持超长上下文';
    if (model.includes('glm')) return '🔮 GLM 系列\n智谱 AI 模型';
    if (model.includes('qwen')) return '💫 Qwen 系列\n通义千问大模型';

    return '📢 模型消息加载中...\n请检查更新';
  },

    _updateHubPanel() {
      const provider = this.getCurrentProvider();
      const model = this.getCurrentModel();
      const contextWindow = this.getContextWindow();

      // 获取本月累计数据
      const monthlySummary = this.cache.usageSummary || { totalRequests: 0, totalInputTokens: 0, totalOutputTokens: 0, totalCost: 0 };
      const monthlyTokens = monthlySummary.totalInputTokens + monthlySummary.totalOutputTokens;
      const monthlyCost = monthlySummary.totalCost;

      // 获取本次会话数据
      const sessionSummary = this.cache.sessionSummary || { totalRequests: 0, totalInputTokens: 0, totalOutputTokens: 0, totalCost: 0 };
      const sessionTokens = sessionSummary.totalInputTokens + sessionSummary.totalOutputTokens;
      const sessionCost = sessionSummary.totalCost;

      // 更新模型信息
      const modelEl = document.getElementById('hubModelName');
      if (modelEl) modelEl.textContent = model !== 'Unknown' ? model : (provider.name || 'Unknown');

      const badgeEl = document.getElementById('hubModelBadge');
      if (badgeEl) badgeEl.textContent = (contextWindow / 1000) + 'K';

      // 更新模型消息按钮
      const newsBtn = document.getElementById('hubModelNewsBtn');
      if (newsBtn) newsBtn.setAttribute('data-news', this.getModelNews());

      // 更新上下文条
      if (typeof window.updateContextBar === 'function') window.updateContextBar(sessionTokens, contextWindow);

      // ===== 更新本次会话数据 =====
      const sessionTokensEl = document.getElementById('hubSessionTokens');
      const sessionCostEl = document.getElementById('hubSessionCost');
      if (sessionTokensEl) sessionTokensEl.textContent = sessionTokens.toLocaleString();
      if (sessionCostEl) sessionCostEl.textContent = '¥' + sessionCost.toFixed(2);  // 使用人民币符号

      // ===== 更新本月累计数据 =====
      const monthlyTokensEl = document.getElementById('hubMonthlyTokens');
      const monthlyCostEl = document.getElementById('hubMonthlyCost');
      if (monthlyTokensEl) monthlyTokensEl.textContent = monthlyTokens.toLocaleString();
      if (monthlyCostEl) monthlyCostEl.textContent = '¥' + monthlyCost.toFixed(2);

      // ===== 更新余额显示 =====
      const balanceEl = document.getElementById('hubBalanceVal');
      const balanceRowEl = document.getElementById('hubBalanceRow');
      if (balanceEl) {
        const balance = this.cache.accountBalance;
        if (balance !== null && balance !== undefined) {
          const currency = this.cache.balanceCurrency || 'CNY';
          const currencySymbol = currency === 'USD' ? '$' : '¥';
          balanceEl.textContent = currencySymbol + balance.toFixed(2);
          if (balanceRowEl) balanceRowEl.style.display = 'flex';
        } else {
          balanceEl.textContent = '未设置';
          if (balanceRowEl) balanceRowEl.style.display = 'flex';
        }
      }

      this._updateLastRefreshTime();
    },

    _updateLastRefreshTime() {
      const el = document.getElementById('hubLastRefresh');
      if (el && this.lastUpdate) {
        el.textContent = '更新于 ' + this.lastUpdate.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      }
    },

    _updateCostBar(cost, budget) {
      const fill = document.getElementById('hubCostFill');
      if (!fill || budget <= 0) return;
      const pct = Math.min(cost / budget * 100, 100);
      fill.style.width = pct + '%';
      fill.className = 'hub-progress-fill ' + (pct < 50 ? 'green' : pct < 80 ? 'yellow' : pct < 100 ? 'orange' : 'red');
    },

    startPolling(intervalMs = 15000) {
      if (this.pollingInterval) clearInterval(this.pollingInterval);
      this.pollingInterval = setInterval(() => this.refreshData(), intervalMs);
      console.log('[CCSwitch] Polling started');
    },

    stopPolling() {
      if (this.pollingInterval) { clearInterval(this.pollingInterval); this.pollingInterval = null; }
    },

    getStatus() {
      console.log('[CCSwitch] Status check:', {
        isInitialized: this.isInitialized,
        hasSQL: !!this.SQL,
        hasDB: !!this.db,
        lastUpdate: this.lastUpdate,
        provider: this.getCurrentProviderName(),
        model: this.getCurrentModel(),
        totalTokens: this.getTotalTokens(),
        totalCost: this.getTotalCost(),
        cache: this.cache
      });
      return {
        initialized: this.isInitialized,
        hasSQL: !!this.SQL,
        hasDB: !!this.db,
        lastUpdate: this.lastUpdate,
        provider: this.getCurrentProviderName(),
        model: this.getCurrentModel(),
        totalTokens: this.getTotalTokens(),
        totalCost: this.getTotalCost()
      };
    }
  };

  // 初始化
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      console.log('[CCSwitch] DOM ready, starting init...');
      window.CCSwitchService.init();
    }, 2000);
  });

})();
