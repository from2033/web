# 5656AI 网站开发

生产域名：`https://web.5656ai.com`

客户支付 9.9 元需求体验费，提交网站或系统想法。付款确认后，桌面 Codex 制作一个隔离的核心页面原型，并交付需求理解、页面与功能规划、技术路线、预计工时和初步报价。客户认可后，再逐步选择 29 元人工初评、99 元详细方案或正式项目合作。

## 本地运行

需要 Node.js 22 或更高版本。

```bash
npm install
npm run dev
```

订单数据使用 PostgreSQL，客户需求附件、页面原型和源码交付使用阿里云香港 OSS。没有配置支付中心时，订单页会显示本地预览模式，不会发生真实扣款。

## 服务结构

- 香港网站服务：页面、订单、客户资料、原型和方案。
- Windows 支付中心：支付宝流水采集与原子认领。
- 桌面 Codex：付款后领取订单，制作页面原型和开发方案。
- 真实技术人员：审核正式需求、工时、报价，负责开发、部署与售后。

## 自建部署

生产容器使用 Wrangler 本地运行时承载动态 Worker。PostgreSQL 使用独立持久卷，文件使用 OSS 私有对象；运行时密钥放在服务器 `/etc/web-5656ai/runtime.env` 和 `/etc/web-5656ai/postgres.env`，不进入仓库或镜像。

```bash
docker build -f deploy/Dockerfile -t web-5656ai-app:<release> .
deploy/switch-blue-green.sh web-5656ai-app:<release>
```

发布采用蓝绿切换：先启动非活动槽位，待 `/api/health` 同时确认 PostgreSQL 与 OSS 正常后，由内部 Nginx 原子切换流量；旧容器等待现有请求排空后再停止。需要回退时运行 `deploy/rollback-blue-green.sh`。

每次发布前会运行 `deploy/backup-postgres.sh`，生成经过校验的 PostgreSQL 压缩备份并同步到 OSS；生产服务器另设每日定时备份。本地备份仅保留 14 天，OSS 备份用于异机恢复。

数据库变更必须使用向后兼容的 expand/contract 迁移：先新增结构并兼容新旧版本，完成切换后再在后续版本清理旧结构。

队列操作规范见 `docs/codex-queue-automation.md`。真实密钥、队列令牌、客户文件和服务器密码不得提交到仓库。
