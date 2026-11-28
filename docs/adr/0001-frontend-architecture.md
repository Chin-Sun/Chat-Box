# ADR 0001：前端架构与 Coze 接入方式

状态：accepted（决策已接受；实现状态见下方"落地情况"）

## 背景

需要一个简洁的网页界面调用 Coze Studio 中的智能体。用户尚未确定后端地址和鉴权方式。

## 决策

1. **协议：Coze OpenAPI v3。** 创建会话 `POST /v1/conversation/create`；对话 `POST /v3/chat?conversation_id=…`，`stream: true`，响应为 SSE。理由：Coze Studio 开源 IDL 中 `ChatV3Request` 即此接口；原生支持流式、多轮上下文和按 `bot_id` 选择智能体，是调用已发布智能体的标准方式。
2. **鉴权：同源代理注入令牌。** 浏览器请求 `/coze/*`，由 Vite dev/preview 代理（生产用 nginx/Caddy 等价配置）转发并添加 `Authorization: Bearer`。理由：令牌不进浏览器，也不需要后端开 CORS。
3. **智能体列表：`public/agents.json`。** 改配置不用重新构建；格式非法时拒绝并提示（fail-closed）。
4. **历史：浏览器 localStorage。** 版本化 key；读不出来时不覆盖，并备份原文。
5. **分层：** contracts → ports → domain / adapters → ui → pages → app（组合根）。守卫脚本强制。
6. **一个会话绑定一个智能体。** 有消息后不可更换，避免后端上下文与界面显示不一致。

## 被否决的方案

- 浏览器直连并让用户填 Key：令牌暴露在浏览器，且要求后端配置 CORS。
- OpenAI 兼容接口：Coze Studio 的开源接口未见该协议，需要额外网关。

## 落地情况与未验证项

- 事件名取自 coze-studio `agentrun/entity/const.go`；`conversation.message.delta` 的 JSON 字段（`role`、`type`、`content`）和 `/v1/conversation/create` 的响应 `data.id` 依据官方文档与 IDL 推断，**尚未对真实后端联调**。
- `required_action`（工具结果回传）当前显示为明确错误，不支持。
- 历史与令牌都不跨设备同步。
