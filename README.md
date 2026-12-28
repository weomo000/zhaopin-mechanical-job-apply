# zhaopin-mechanical-job-apply

一个面向 DeepSeek Harness 的个人求职技能：通过已登录的 Microsoft Edge + CUA，在智联招聘按“地区优先级 → 岗位匹配度”批量投递机械相关岗位，达到平台当日上限即停，并维护累计 Excel/CSV 与去重清单。

## 内容

- `SKILL.md` — 供 agent 加载的完整操作规范、筛选口径和收尾要求。
- `scripts/zhaopin_runner.mjs` — 经实测的 ESM 辅助函数：卡片解析、详情抽取、匹配打分、去重、投递与即时落盘。
- `references/runbook.md` — 可直接复制的 CUA 切换地区、刷新、循环与校验示例。

## 安装

将本目录复制到用户 skills 目录，例如：

```powershell
Copy-Item -Recurse . "$env:USERPROFILE\.dsh\skills\zhaopin-mechanical-job-apply"
```

重新加载/新开会话后，技能目录会出现在可用 skill 列表中。也可以直接从本仓库引用 `SKILL.md`。

## 使用前准备

- Windows 版 DeepSeek Harness 已开启 CUA。
- 已登录的 Edge 里有智联招聘账号；默认简历和默认招呼语已经设置。
- 设置环境变量 `ZHAOPIN_WORKSPACE` 指向放置累计表格、CSV 和 `智联招聘_下次跳过清单.csv` 的目录。
- 在对话中明确要求“继续投递/继续执行”，平台每日上限和用户的最新口径优先。

## 注意

这是个人效率辅助，不包含账号密码、验证码、简历内容或 GitHub token。仅操作你本人已登录且已授权的账号。平台规则、筛选项、页面结构变化时需更新脚本和 `SKILL.md`。
