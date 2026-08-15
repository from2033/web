# Web SEO 每日发布

本任务使用 Codex/ChatGPT 桌面应用内置的 **Scheduled**，不再安装 macOS
LaunchAgent。任务配置位于
`~/.codex/automations/web-5656ai-seo-guide-daily/automation.toml`。

- 名称：`Web SEO 每日发布`
- 状态：`ACTIVE`
- 项目：`/Users/dcw/Desktop/projects/web`
- 运行方式：本地任务，返回当前主聊天
- 频率：每天 09:30（Asia/Shanghai）
- Skill：`$generate-5656ai-seo-article`
- Node：显式使用 `/Users/dcw/.nvm/versions/node/v22.23.1/bin`

电脑在执行时间需要处于开机状态，并保持 ChatGPT/Codex 桌面应用运行。

任务采用以下约束：

> 这是 Web 项目 SEO 的每日生产任务。进入 `/Users/dcw/Desktop/projects/web`，显式启用 Node 22 后领取一个 pending 选题；输出 `NO_TOPIC` 就立即结束。领取后必须使用 `$generate-5656ai-seo-article`，完成事实核验、文章验证、全库审核、完整测试和生产构建。全部通过后才按共享香港服务器规范创建不可变版本并部署，验证公开页面、canonical、结构化数据、sitemap 和首页订单入口，最后只向百度提交本次一个新 URL。任何质量或工程检查失败都回滚为 `needs_review` 并停止，禁止读取或输出任何令牌、密码或客户资料。

## 执行边界

1. 每次最多领取一个 `pending` 选题。
2. 必须使用 `.codex/skills/generate-5656ai-seo-article`。
3. 不得跳过事实检查、文章验证、全库审核、测试或构建。
4. 评分低于 85、重复、事实不确定或 QA 不完整时，停止发布并把选题状态改为 `needs_review`。
5. 不为了满足每日频率降低标准；没有合格文章时当天不发布。
6. 首页不增加文章入口，首页按钮和案例继续进入订单流程。
7. 部署采用不可变版本并保留上一版本用于回滚。
8. 百度提交只发生在公开页面验证成功之后；Token 不存在时保留 sitemap 自然发现方式。

## 首期观察

前十篇记录生成结果和失败原因。每周复查百度抓取、收录、展现查询和点击数据，再调整选题，不以文章数量作为唯一目标。
