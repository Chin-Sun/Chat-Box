# AGENTS.md

本仓库的硬性规约。与代码冲突时先改代码；要改规约先写 ADR。

## 根目录白名单

`README.md`、`AGENTS.md`、`docs/`、`apps/`、`scripts/`、`build/`、`artifacts/`、`.gitignore`。
禁止：根级临时 md、日志、截图、一次性脚本、根级 `package.json`。

## 构建与门禁

- 入口：`scripts/verify-app.sh`（格式 → 架构守卫自检 → 架构与行数 → 构建 → 测试）。任何阶段失败即退出 1，没有跳过开关。
- 覆盖率：`cd apps/web && bun run coverage`，输出到 `artifacts/coverage-web`。
- 应用层依赖和 lockfile 留在 `apps/web`。

## 文件与代码

- 文件目标 ≤400 行，硬上限 1000 行。函数 >60 行考虑拆，嵌套 ≤3 层。
- 每个源文件顶部写：负责什么、不负责什么、关键导出、必要的 why。
- 时间和尺寸变量带单位后缀（`_ms`、`_px`）。注释语言统一英文，界面文案中文。
- 跨模块失败用 `Result`，不用异常。

## 架构边界

- 依赖只向下，见 README 层表，由 `scripts/gates/check-architecture.mjs` 强制。
- 浏览器 I/O（fetch、localStorage 等）只允许出现在 `adapters/` 和 `app/compose.ts`。
- 具体实现只在 `app/compose.ts` 装配。
- `react-markdown`、`remark-gfm` 只在 `ui/design-system`。
- 页面不写业务规则；所有用户动作经 `ChatController` 命令。
- 配置缺失即拒绝并给出明确提示（fail-closed），不猜默认智能体。
- 令牌只放服务端环境变量，不进浏览器代码、不进仓库。

## 测试

- 每个模块有测试；契约字段变更必须让测试变红。
- 核心逻辑用 fake 端口驱动，不依赖真实后端。
- 每个守卫在 `scripts/gates/selftest.mjs` 里有会变红的坏夹具。

## 提交

Conventional Commits；显式路径提交，禁止 `git add -A`；提交说明写验证命令。

## 禁止事项速查

- 把 `COZE_API_TOKEN` 写进前端代码或 `VITE_` 变量
- 在 UI 或 domain 层直接 `fetch`
- 用 `dangerouslySetInnerHTML`、`eval`
- 跳过或弱化门禁后宣称通过
- 未写 ADR 就改分层或依赖方向
