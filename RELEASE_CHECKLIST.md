# 发布检查清单

## 版本发布前检查

### 代码检查

- [ ] 所有功能正常工作
- [ ] 没有明显的 bug
- [ ] 代码已通过测试
- [ ] 版本号已更新

### 文档检查

- [ ] README.md 已更新
- [ ] CHANGELOG.md 已更新
- [ ] 版本号一致

### 构建检查

- [ ] 能成功构建
- [ ] 安装程序正常工作
- [ ] 应用能正常启动
- [ ] 快捷方式创建正常

### GitHub 发布

- [ ] 创建 Git tag
- [ ] 创建 Release
- [ ] 上传构建产物
- [ ] 填写 Release Notes

## 发布步骤

### 1. 更新版本号

编辑 `package.json`：

```json
{
  "version": "1.0.0"
}
```

### 2. 更新 CHANGELOG.md

```markdown
## [1.0.0] - 2026-05-04

### 新增
- 初始版本发布
- 基本终端功能
- 快捷操作按钮

### 修复
- 无
```

### 3. 提交代码

```bash
git add .
git commit -m "Release v1.0.0"
git tag v1.0.0
git push origin main --tags
```

### 4. 构建发布包

```bash
build.bat
```

### 5. 创建 GitHub Release

1. 访问 https://github.com/yourusername/claude-desktop/releases
2. 点击 "Draft a new release"
3. 选择 tag: v1.0.0
4. 填写标题: Claude Desktop v1.0.0
5. 填写 Release Notes
6. 上传构建产物 (dist 目录中的文件)
7. 点击 "Publish release"

## 发布后检查

- [ ] Release 页面正常显示
- [ ] 下载链接可用
- [ ] 安装程序能正常工作
- [ ] 应用能正常启动
