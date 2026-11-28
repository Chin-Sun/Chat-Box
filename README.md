# 智能体对话前端

一个简洁的网页界面，用来调用部署在 Coze Studio 的智能体。支持流式回复、Markdown 渲染、多会话历史（保存在浏览器本地）和多智能体切换，适配深色模式和手机。

## 快速开始

```bash
cd apps/web
bun install
cp .env.example .env.local   # 填 COZE_BASE_URL 和 COZE_API_TOKEN
# 编辑 public/agents.json，填入你的 Bot ID
bun run dev                  # http://localhost:5173
```

- `COZE_BASE_URL`：Coze Studio 后端地址，例如 `http://localhost:8888`。
- `COZE_API_TOKEN`：在 Coze Studio 创建的个人访问令牌（PAT）。只在 Vite 服务端读取，不会进入浏览器代码。
- `public/agents.json`：可选智能体列表。`botId` 是 Coze 里已发布智能体的数字 ID。改完刷新页面即可，无需重新构建。

## 验证

```bash
scripts/verify-app.sh        # 格式 → 架构守卫（含自检）→ 构建 → 测试，缺一不可
cd apps/web && bun run coverage
```

## 范围与非目标

范围：浏览器端对话界面；通过同源代理调用 Coze OpenAPI（`/v1/conversation/create`、`/v3/chat` SSE）。

不做（第一版）：账号体系、服务端存历史、文件和图片上传、工作流中断后的工具结果回传（`required_action`）、遥测。

## 目录与层归属

| 路径 | 职责 | 可依赖 |
| --- | --- | --- |
| `apps/web/src/contracts` | 纯数据类型、Result、视图模型接口 | 无 |
| `apps/web/src/ports` | 网关、目录、存储三个接口 | contracts |
| `apps/web/src/domain` | 会话状态转换、一轮对话流程（纯逻辑） | contracts, ports |
| `apps/web/src/adapters` | Coze 网关与 SSE、agents.json 目录、localStorage | contracts, ports |
| `apps/web/src/ui/design-system` | 令牌、按钮、Markdown 等通用组件 | 无 |
| `apps/web/src/ui/chat` | 对话业务组件（props 驱动） | contracts, design-system |
| `apps/web/src/pages` | 薄页面：组合组件、转发命令 | contracts, ui |
| `apps/web/src/app` | 组合根与控制器 | 全部 |
| `scripts/gates` | 架构与行数守卫及其自检 | 无 |
| `docs/adr` | 架构决策记录 | 无 |

`build/` 和 `artifacts/` 是产物出口，已加入 `.gitignore`。
