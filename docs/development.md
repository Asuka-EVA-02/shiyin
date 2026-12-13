# 构建与测试

[返回项目首页](../README.md) · [使用指南](guide.md)

直接打开仓库根目录的 `index.html` 就能使用拾音。修改源码时，需要 Node.js 20 或更高版本。构建过程只使用 Node.js 内置模块。

## 目录

| 文件 | 职责 |
| --- | --- |
| `src/app.html`、`src/style.css` | 界面结构、页面元数据和响应式布局 |
| `src/sleeve.svg`、`src/icons.svg` | 唱片封面和图标 |
| `src/core.js`、`src/library.js` | 本地存储、数据校验、搜索和歌曲列表 |
| `src/dialogs.js`、`src/events.js` | 版本绑定、弹窗、粘贴与快捷键 |
| `src/imports.js`、`src/backups.js` | 歌单去重、导入预览、备份和恢复 |
| `build.mjs` | 组装单文件页面，核对公开版的空快照 |
| `tests/library.test.cjs` | 使用 Playwright 验证浏览器中的操作流程 |

## 生成单文件

在仓库根目录运行以下命令。

```bash
node build.mjs
node build.mjs --check
```

构建脚本只读取列出的模板、样式、图标与脚本。它会把这些内容内联到 `index.html`。第二条命令检查产物是否与源文件一致，不改写文件。更改源码后，请一并提交重新生成的页面。

## 运行浏览器测试

```bash
npm install
npx playwright install chromium
npm test
```

已有 Chrome 或 Chromium 时，也可以把环境变量 `SHIYIN_CHROMIUM` 设为浏览器可执行文件的完整路径，跳过第二条命令。

每项测试都使用隔离的浏览器上下文，默认离线并拦截外部请求。测试会核对窄屏显示、搜索词与版本区分、CSV 合并、异常输入、链接绑定、移除示例，以及 JSON 和便携 HTML 恢复。它们不会验证第三方页面上的实际播放。

## 提交前检查

- 首次访问应显示空歌单。示例曲目只在用户确认导入后出现。
- 用虚构条目验证导入和备份。截图前清除个人数据，或用隔离的浏览器载入示例歌单。
- 不要把个人导出的便携 HTML 覆盖到 `index.html`。该文件可能带有歌单、私人链接和访问记录。
- GitHub Pages 直接提供 `main` 根目录下的页面。修改公开页面后，确认线上界面与本地构建一致。
