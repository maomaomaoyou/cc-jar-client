# CC Switch 配置指南

## 什么是 CC Switch？

CC Switch (Claude Code Switch) 是一个帮助 Claude Code CLI 在中国大陆使用的工具。它可以自动切换 API 提供商，让你无需修改 Claude Code 配置就能使用国内可用的 API 服务。

## 为什么需要 CC Switch？

Claude Code 默认使用 Anthropic 的官方 API，但该 API 在中国大陆访问受限。CC Switch 通过以下方式解决这个问题：

1. **API 代理** - 将请求转发到国内可用的 API 服务
2. **自动切换** - 支持多个 API 提供商，自动选择可用节点
3. **零配置** - 无需修改 Claude Code 的任何配置

## 支持的 API 提供商

- **硅基流动 (SiliconFlow)** - 推荐，国内访问速度快
- **DeepSeek** - 国产大模型，API 兼容 OpenAI
- **OpenRouter** - 支持多种模型
- **自定义 API** - 支持任何兼容 OpenAI API 格式的服务

## 安装步骤

### 1. 下载 CC Switch

访问 GitHub Releases 页面下载：

```
https://github.com/AliBahaari/Claude-Code-Switch/releases
```

下载适用于 Windows 的最新版本。

### 2. 安装 CC Switch

解压下载的文件到任意目录，例如：

```
C:\Users\你的用户名\cc-switch\
```

### 3. 配置 API 密钥

#### 方案 A: 硅基流动 (推荐)

1. 访问 https://siliconflow.cn/ 注册账号
2. 在控制台获取 API Key
3. 运行 CC Switch，选择"硅基流动"
4. 输入 API Key

#### 方案 B: DeepSeek

1. 访问 https://platform.deepseek.com/ 注册账号
2. 在 API Keys 页面创建新密钥
3. 运行 CC Switch，选择"DeepSeek"
4. 输入 API Key

### 4. 安装 Claude Code

配置好 CC Switch 后，打开命令提示符或 PowerShell：

```bash
# 通过 CC Switch 安装 Claude Code
cc-switch install

# 或者手动安装
npm install -g @anthropic-ai/claude-code
```

### 5. 验证安装

```bash
claude --version
```

如果显示版本号，说明安装成功。

## 使用 CC Switch

### 启动 Claude Code

```bash
# 使用 CC Switch 启动（推荐）
cc-switch run

# 或者直接运行 Claude Code
claude
```

### 切换 API 提供商

```bash
cc-switch config
```

然后按提示选择要使用的 API 提供商。

### 查看当前配置

```bash
cc-switch status
```

## 常见问题

### Q: CC Switch 和 Claude Desktop 的关系？

A: 
- **CC Switch** - 解决 Claude Code CLI 的 API 访问问题
- **Claude Desktop** - 为 Claude Code 提供图形界面

两者配合使用：CC Switch 让 Claude Code 能在中国使用，Claude Desktop 让使用体验更好。

### Q: 不使用 CC Switch 可以吗？

A: 如果你有以下条件，可以不使用 CC Switch：
- 有稳定的国际网络连接
- 能直接访问 Anthropic API
- 有有效的 Anthropic API Key

否则，建议使用 CC Switch。

### Q: API 费用如何？

A: 
- **硅基流动** - 新用户有免费额度，后续按量付费
- **DeepSeek** - 价格相对较低，有免费试用额度
- **OpenRouter** - 取决于选择的模型

### Q: 模型质量有差异吗？

A: 
- 硅基流动和 DeepSeek 提供的模型与官方 Claude 可能有差异
- 具体取决于你选择的模型版本
- 建议对比测试后选择最适合的

## 配置示例

### 硅基流动配置

```json
{
  "provider": "siliconflow",
  "apiKey": "sk-your-api-key",
  "baseUrl": "https://api.siliconflow.cn/v1",
  "model": "claude-3-5-sonnet-20241022"
}
```

### DeepSeek 配置

```json
{
  "provider": "deepseek",
  "apiKey": "sk-your-api-key",
  "baseUrl": "https://api.deepseek.com",
  "model": "deepseek-chat"
}
```

## 相关链接

- CC Switch GitHub: https://github.com/AliBahaari/Claude-Code-Switch
- 硅基流动: https://siliconflow.cn/
- DeepSeek: https://platform.deepseek.com/
- Claude Code 文档: https://code.claude.com/docs

## 获取帮助

如果在配置过程中遇到问题：

1. 查看 CC Switch 的 GitHub Issues
2. 检查 API 提供商的文档
3. 确认 API Key 是否正确
4. 检查网络连接是否正常
