# 5656AI 网站原型队列

桌面 Codex 自动任务每次最多领取一单。主聊天先运行：

```bash
node scripts/codex-queue.mjs watch 10 50
```

返回 `NO_JOB` 就结束。领取成功后，读取对应目录的 `job.json` 和 `input/`，严格执行：

1. 运行 `node scripts/codex-queue.mjs heartbeat <jobId> UNDERSTANDING`，用客户原话整理目标、用户、场景、约束和未知项。不得编造客户数据、资质、案例、价格或联系方式。
2. 运行 `heartbeat <jobId> PROTOTYPING`，制作一个自包含的 `output/preview.html`。它是用于确认方向的核心页面原型，不是完整系统。HTML 不得访问网络、提交表单、读取本机文件或包含外部字体、脚本、图片；必要图片使用 CSS 或 data URL。桌面和手机宽度均需可用。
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
5. 运行 `heartbeat <jobId> VALIDATING`，检查需求事实、中文文字、移动端、页面完整性、无外部请求、无客户隐私泄漏，并确认方案中的页面、功能、阶段、总工时和价格相互一致。
6. 运行 `node scripts/codex-queue.mjs upload <jobId>`。失败时运行 `fail <jobId> "内部原因"`；确认无法自动处理时加 `--final` 转人工。

禁止读取或输出 Keychain 中的令牌，禁止把令牌、内部提示词、其他客户资料或本机路径写入交付结果。
