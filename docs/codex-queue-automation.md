# 5656AI 网站原型队列

在 Codex App 中建立返回同一聊天的 heartbeat 自动任务，每分钟唤醒一次，工作目录选择 `/Users/dcw/Desktop/projects/web`。主聊天只负责轮询和分派；有订单时优先创建独立任务窗口制作，避免不同客户订单上下文混在一起。

任务提示词使用：

> 这是 5656AI 网站原型订单的常驻拉单主聊天。进入 /Users/dcw/Desktop/projects/web，第一步直接运行 node scripts/codex-queue.mjs watch 10 50，不要先读取任何文件、附件或自动任务记忆；输出 NO_JOB 就立即结束本轮。只有领取到订单后，才读取 docs/codex-queue-automation.md、job.json 和 input/，并优先创建一个独立任务窗口处理该订单；若当前客户端不支持创建任务窗口，则在本聊天中继续处理。严格按文档执行且每次最多一单；禁止读取、输出或写入任何 API Key、令牌和密码。

桌面 Codex 自动任务每次最多领取一单。第一项操作必须是运行：

```bash
node scripts/codex-queue.mjs watch 10 50
```

返回 `NO_JOB` 就结束。领取成功后，读取对应目录的 `job.json` 和 `input/`，严格执行：

1. 运行 `node scripts/codex-queue.mjs heartbeat <jobId> UNDERSTANDING`，用客户原话整理目标、用户、场景、约束和未知项。不得编造客户数据、资质、案例、价格或联系方式。
2. 运行 `heartbeat <jobId> PROTOTYPING`，制作一个自包含的 `output/preview.html`。它是用于确认方向的成品首页或核心工作台，不是完整系统，也不是诊断报告、线框图或概念卡。HTML 不得访问网络、提交真实表单、读取本机文件或包含外部字体、脚本、图片；必要图片使用 CSS 或 data URL。桌面和手机宽度均需可用。
3. 运行 `heartbeat <jobId> PLANNING`，创建 `output/proposal.json`，结构必须为：

```json
{
  "summary": "对项目的一句话理解",
  "audience": "目标用户与核心场景",
  "pages": ["建议页面"],
  "features": ["核心功能"],
  "techPlan": "建议技术路线及原因",
  "milestones": [{ "name": "阶段名称", "hours": "8–12小时" }],
  "hours": { "min": 32, "max": 46 },
  "price": { "min": 3200, "max": 4600 },
  "assumptions": ["报价成立的前提与暂未包含项"],
  "qa": ["已经完成的检查"]
}
```

4. 工时必须按需求真实拆分并给区间。价格仅为待真实技术人员审核的初步估算，不得承诺固定完工日、第三方服务能力或未经确认的功能。
5. 运行 `heartbeat <jobId> VALIDATING`，必须在浏览器中逐套检查桌面端和手机端，真实点击方案切换以及每一个按钮。检查需求事实、中文文字、页面完整性、不同方案的结构差异、所有点击反馈、无外部请求、无客户隐私泄漏，并确认方案中的页面、功能、阶段、总工时和价格相互一致。把检查结果逐项写入 `proposal.json` 的 `qa`，至少 6 项。
6. 运行 `node scripts/codex-queue.mjs upload <jobId>`。失败时运行 `fail <jobId> "内部原因"`；确认无法自动处理时加 `--final` 转人工。

禁止读取或输出 Keychain 中的令牌，禁止把令牌、内部提示词、其他客户资料或本机路径写入交付结果。

## 首页方案制作标准

`TASTER`、`STANDARD`、`EXPERIENCE` 必须执行同一套成品质量标准，区别只能是交付 1、2、3 套方案，不能因为价格低而降低单套完整度。

- 每套方案必须是可独立浏览的完整首页；系统类需求则是完整核心工作台。每套至少包含 5 个有真实内容层级的区块，包括首屏或核心工作区、价值/业务内容、信任信息、行动入口和页脚。
- 每套根节点必须有 `data-home-variant`、唯一的 `data-design-direction` 和唯一的 `data-layout-signature`。每个主要区块使用 `data-page-section` 标记。
- 多方案必须先分别写清信息策略、版式骨架和视觉语言，再逐套制作。禁止复制第一套后只换颜色、图片、文案、圆角或卡片顺序。
- 所有 `<button>` 必须使用 `data-demo-action` 或 `data-variant-switch`。每套至少有 2 个 `data-demo-action`。
- 页面必须有带 `data-demo-feedback` 和 `aria-live` 的可见反馈区。点击演示元素后，在反馈区说明该动作在正式开发时会完成什么；不得点击无反应，也不得使用浏览器 `alert`。
- 方案切换必须真实工作；当前方案、键盘焦点和移动端触控状态必须清楚。
- 单/双/三方案的 `preview.html` 至少分别达到 12000 / 19000 / 26000 个字符，但字符数只是最低门槛，不能用重复代码或隐藏文字凑数。
- 禁止外部请求、占位文案、空白卡片、大面积无信息渐变色块，以及默认使用大面积黑色或深蓝背景。
- `proposal.json.qa` 必须记录：需求事实检查、每套完整度、方案差异、桌面端、手机端、方案切换、逐个点击反馈、外部请求和源码打包检查。

上传接口会再次执行上述结构化质量门槛。任何一项失败都必须继续修改，不能为了尽快交付绕过检查。
