# 香港 ACR 构建与蓝绿部署

生产服务器只拉取已经构建好的镜像并切换蓝绿环境。`npm ci`、内容审计和应用构建都在本机或 CI 完成。

香港区个人版 ACR 使用命名空间 `5656ai` 和私有仓库 `web-5656ai`、`web-5656ai-mail`、`web-5656ai-asr`。固定密码保存在 macOS Keychain：service `acr-personal-5656ai`、account `sniper_2020`。发布脚本让服务器临时登录，部署结束后自动退出。

发布：

```bash
./deploy/build-and-deploy.sh
```

只发布邮件与语音辅助服务：

```bash
./deploy/build-support-and-deploy.sh
```

发布全部 Web 服务（辅助服务通过候选容器验证后替换，主站蓝绿切换）：

```bash
./deploy/build-all-and-deploy.sh
```

回滚：

```bash
ssh -i ~/.ssh/briefings_deploy root@8.217.244.181 \
  /opt/web-5656ai/deploy-blue-green/rollback-blue-green.sh
```
