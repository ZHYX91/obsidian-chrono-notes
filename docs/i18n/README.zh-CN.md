# Chrono Notes

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru-RU.md) · [Tiếng Việt](README.vi-VN.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [עברית](README.he.md) · [አማርኛ](README.am.md) · [हिन्दी](README.hi.md)

Chrono Notes 是一个 Obsidian 日历插件，帮你按日期整理日记、周记等周期笔记，并在同一处查看任务、节假日、统计和跨多天的笔记。

> **版本对应指南。** 本页说明 **0.11.0 源码版本**。如果安装的是 **0.10.2 已发布版**，请使用 [0.10.2 使用指南](https://github.com/ZHYX91/obsidian-chrono-notes/blob/0.10.2/docs/i18n/README.zh-CN.md)。0.10.2 的日记首次配置在**周期笔记 → 日记**中，**点击链接时创建缺失的周期笔记**默认开启。0.11.0 源码在月历下方增加了**设置日记**入口，并将链接自动补建放在**常规 → Obsidian 点击操作**中，新 Vault 默认关闭；升级保留已保存的选择。

**写第一篇日记** · [安装](#安装)

1. 打开 Chrono Notes 日历，在月视图选中日期，然后在网格下方选择**设置日记**。可以使用建议的 `[Daily]/YYYY-MM-DD`，也可以填写已有日记的路径格式。核对预览中的路径后选择**保存日记设置**。
2. 选择**创建日记**时先核对保存位置。已有日记可以直接选择**打开日记**。

## 功能特性

同一日历在宽侧栏和窄侧栏中的预览。

![Chrono Notes · 840 px](../assets/chrono-notes-calendar-wide-en.png)

![Chrono Notes · 340 px](../assets/chrono-notes-calendar-narrow-en.png)

- 按周、月、年或世纪浏览日历，打开对应的日记、周记、月记、季记、年记、年代或世纪笔记。各类笔记都可以使用模板。
- 在日期旁查看任务，勾选完成或更改截止日期，改动会写回原笔记。用热力图查看一段时间内的活动。
- 拖选日期，为旅行或项目创建跨多天的区间笔记，也可以在日历上查看本地 ICS 文件中的日程。
- 显示农历等传统历法和节日，也可以从 [22 套地区假期表](../holiday-data.zh-CN.md)中最多选择三个地区。部分历法只覆盖特定年份。[查看支持的日期范围](../calendar-boundaries.zh-CN.md#5-历法扩展的日期支持)。
- 调整 Obsidian 日期属性的显示格式，保留原来存储的值，也可以从日期属性打开当天的日记。

## 使用要求与兼容性

- 支持桌面端和移动端的 Obsidian 1.12.7 或更高版本；
- 笔记库内的本地 ICS 文件可在受支持平台使用；笔记库外的本地文件路径仅支持电脑端；
- 日本年号等部分历法使用 Obsidian 运行环境提供的历法数据。

## 安装

### 社区插件（推荐）

在 Obsidian 中打开**设置 → 第三方插件 → 浏览**，搜索 **Chrono Notes**，点击**安装**并**启用**。也可以先打开 [Chrono Notes 社区插件页面](https://obsidian.md/plugins?id=chrono-notes)。通过社区插件市场安装，无需自己解压 ZIP。

### 手动安装

从[最新版本](https://github.com/ZHYX91/obsidian-chrono-notes/releases/latest)下载 `chrono-notes-<version>.zip`，解压到 `Vault/.obsidian/plugins/`。压缩包包含 `chrono-notes/` 目录及其中的 `main.js`、`manifest.json` 和 `styles.css`。重新加载 Obsidian 后，在第三方插件中启用 Chrono Notes。

### 升级

如果存在 `Vault/.obsidian/plugins/chrono-notes/data.json`，请先备份并保留。只替换 `main.js`、`manifest.json` 和 `styles.css`；只有在明确希望重置全部插件偏好时才删除 `data.json`。

## 使用

在尚未保存过 Chrono Notes 设置的库中，初始选项取决于 Obsidian 界面语言。日语会开启日本旧历和日本节假日。中文、韩语和越南语会分别开启对应的农历。当前环境支持相应历法时，波斯语、希伯来语和阿姆哈拉语会分别开启波斯历、希伯来历和埃塞俄比亚历。英语界面会把建议地区排在设置列表前面，需手动开启。其他语言的地区或历法建议也可手动开启。之后切换语言会保留已有选择，包括手动关闭的选项。

**打开第一篇笔记**

点击侧边栏的日历图标，或在命令面板运行“打开日历”。单击日期只会选择；双击或按 Enter 打开或创建对应周期笔记。右键打开日期菜单；当天存在 ICS 事件时，可通过“查看日历事件”查看完整列表。手机上长按日期可打开菜单；如果没有弹出菜单，松手后会直接打开或创建日记。长按周、月等周期入口则直接打开对应笔记。

主日历、月份选择器和日期弹窗始终使用公历。切换界面语言会改变月份名称和数字的显示方式，不会切换历法；需要其他历法信息时，请单独选择历法扩展。

要直接定位到某一天，在命令面板中运行“跳转到日期”，然后输入公历日期，例如 `2026-07-19`。

**添加 ICS 来源之前**　Chrono Notes 显示本地日历文件中的单次日程。重复日程（`RRULE` 和 `RDATE`）及其例外（`RECURRENCE-ID`）会跳过，设置页会显示跳过数。笔记库外的来源路径仅支持电脑端。

在「扩展与集成」中打开「显示 ICS 事件」，在「本地 ICS 来源」中每行填一个文件路径，例如 `Calendars/team.ics`，然后点「立即刷新」。

在月视图中选中日期，可在网格下方查看笔记状态、历法信息、节假日和包含来源的完整 ICS 事件列表。启用创建确认时，弹窗会列出目标路径，以及将创建或保留的更大周期笔记。

### 让任务显示在日历中

在笔记中添加复选框任务，并写上日期标记：

```markdown
- [ ] 提交周报 📅 2026-10-20
- [ ] 准备资料 🛫 2026-10-18 ⏳ 2026-10-19 📅 2026-10-20
```

`🛫` 表示开始日期，`⏳` 表示计划日期，`📅` 表示截止日期。日期使用 `YYYY-MM-DD` 格式。周视图显示开始、计划或截止日期落在本周的任务。同一任务在不同日期会分别显示，同一天的多个日期标记合并显示。没有日期的任务仍计入所属笔记的任务进度。

在周视图中，可以通过截止日期下拉框把任务改到本周另一天；电脑端也可将截止日期任务拖到目标日期。这些操作会修改原笔记中已有的截止日期。

在周视图勾选任务，会修改源笔记中的完成状态。更新期间，该任务的复选框、截止日期控件和拖动操作会暂时禁用；失败或保存警告显示在任务旁。结果不确定时，请先检查源笔记再重试。超过 100 项时通过“上一页任务”和“下一页任务”翻页，总数保持完整。

### 年代与世纪笔记

进入世纪视图时会定位到所选年份。点击**当前世纪**可回到今天所在的年代。

在设置中启用两类笔记后，右栏切换到“世纪”，通过左侧年代格访问年代笔记，已启用的世纪笔记也有对应入口。视图标签保留“周、月、年、世纪”。周期格与年视图共用笔记圆点、任务进度、选中和预览：单击选择，双击或 Enter 打开或创建笔记，Ctrl/Cmd 单击或中键在新标签打开，触屏支持长按。通过视图切换按钮浏览所选周期。年代默认为 `[diary]/DEC[s]`（2020s），世纪默认为 `[diary]/[C]CEN`（C21）。

年代按 2020–2029 划分，第 21 世纪为 2001–2100。`DEC` 与 `CEN` 是 Chrono Notes 扩展，固定输出数字。建议选择世纪或年代作为目录分组：2000s 跨越 C20/C21，年代笔记本身按首年 2000 归入 C20。现有笔记不会自动移动。

模板沿用相同格式：`{{date:DEC[s]}}`、`{{date:[C]CEN}}`、`{{start:YYYY}}–{{end:YYYY}}`。所有周期模板均支持起止日期与包含首尾的 `{{days}}`；周期笔记与区间笔记设置页分别列出适用占位符、含义、示例及 Templater 对应写法；“常规 → 模板设置”说明通用语法与默认格式。

### 区间笔记

区间笔记默认保存在 `Calendar/Range Notes`，可以在**设置 → Chrono Notes → 区间笔记**更改目录。电脑端可在月历上从开始日期拖到另一个结束日期，创建区间笔记。右键单击日期，选“创建区间笔记”。使用命令面板时，先选“打开区间笔记列表”，再点“创建区间笔记”。新建区间至少跨两个日期；开始日期晚于结束日期时，会自动交换两者。

要让已有笔记显示为区间，请在 Markdown 文件顶部添加以下属性：

```yaml
---
chrono-notes: interval
start: 2026-10-18
end: 2026-10-20
---
```

日期使用完整的 `YYYY-MM-DD` 格式，开始日期不能晚于结束日期，显示范围包含首尾两天。已有笔记也支持至少包含小时和分钟的完整 ISO 日期时间，以及同一天内的区间。

区间笔记必须包含有效的 `start` 和 `end` 属性。Chrono Notes 新建的区间笔记还会写入
`chrono-notes: interval`，并在整个笔记库中识别。未设置 `chrono-notes` 属性的笔记仅在设置的
未标记区间笔记识别范围内识别；该属性为其他值时不识别。插件不会自动修改现有笔记。

## 设置

在「常规」的「使用指南」一行点「查看」。如需反馈问题，点「报告问题」。

设置覆盖周期笔记路径和模板、历法与节假日扩展、任务与统计显示、本地 ICS 来源、区间笔记，以及 Obsidian 日期与日期时间属性的显示方式。插件设置保存在 `data.json` 中；笔记内容和属性仍保留在笔记库内。

在 **Chrono Notes → 常规 → Obsidian 点击操作** 中，可以开启「点击日期链接创建缺失的周期笔记」。新笔记库默认关闭，升级保留原来的行为。在阅读视图或实时预览中按 Obsidian 的正常手势打开链接。编辑链接文字不会创建笔记。如果 Folder Nodes 也接管缺失链接，匹配的周期笔记优先由 Chrono Notes 处理。已有文件照常打开。目标文件不存在时，只有文件名或连续的完整路径末段能唯一匹配某个已启用的周期格式，才会创建笔记。链接别名保留原样。已关闭的周期类型、不完整或有歧义的路径以及显式相对路径仍按 Obsidian 的常规方式打开。

例如，日记路径设为 `[Journal]/YYYY-MM-DD/YYYY-MM-DD` 时，`[[2026-11-19|今天]]` 和 `[[2026-11-19/2026-11-19]]` 都可以创建当天的日记，`[[Meetings/2026-11-19]]` 仍是普通链接。`[[2026-11-19#Plan]]` 和 `[[2026-11-19#^todo]]` 会先创建匹配的日记，再由 Obsidian 定位标题或块；`[[#Plan]]` 只指向当前笔记内的标题。

## 限制

- ICS 来源是本地只读文件。默认每次刷新最多读取 32 个已配置来源，并报告省略的来源数量。重复日程及其例外、时区定义无效或不受支持的日程都会跳过并计数。[ICS 日程和时区支持](../calendar-boundaries.zh-CN.md)
- 月视图和周视图在节假日资料不完整时提示年份和地区。已经收录的假期与补班仍会显示。
- 切换历法只改变日历显示；笔记命名、日期导航和任务日期仍按公历计算，Obsidian 运行环境不支持的历法扩展会隐藏；
- 不同手机、平板、Obsidian 版本和输入方式的操作体验与布局可能略有差异。

## 隐私与安全

Chrono Notes 会获取 Markdown 文件列表并读取相关笔记，用于显示笔记状态、日历、任务、统计和路径建议，也会读取你选定的本地 ICS 文件。它不上传笔记、任务、日历或 ICS 数据，也不要求账号。笔记索引保存在本机 IndexedDB 中，可以从笔记重新生成，不参与笔记库同步。只有你选择“复制日期”后，插件才会把格式化日期写入系统剪贴板；它从不读取剪贴板。

## 开发

开发环境严格要求 Node.js 24.19.0 和 npm 11.17.0。

```bash
npm ci
npm run check
npm exec playwright -- install chromium
npm run test:browser
```

开发者参考文档：

- [产品需求](../product-requirements.zh-CN.md)
- [交互规范](../ux-spec.zh-CN.md)
- [架构说明](../architecture.zh-CN.md)
- [测试策略](../testing-strategy.zh-CN.md)
- [变更日志](../../CHANGELOG.md)
- [贡献指南](../../CONTRIBUTING.md)
- [安全策略](../../SECURITY.md)

## 支持

- [Q&A](https://github.com/ZHYX91/obsidian-chrono-notes/discussions/categories/q-a)：使用和配置问题。
- [Ideas](https://github.com/ZHYX91/obsidian-chrono-notes/discussions/categories/ideas)：尚待讨论的功能与工作流想法。
- [Show and tell](https://github.com/ZHYX91/obsidian-chrono-notes/discussions/categories/show-and-tell)：技巧、工作流和参考实现。
- 可复现缺陷和明确的功能建议请使用结构化的 [GitHub Issue 表单](https://github.com/ZHYX91/obsidian-chrono-notes/issues/new/choose)；
- 安全漏洞只能通过 GitHub 的[私人漏洞报告](https://github.com/ZHYX91/obsidian-chrono-notes/security/advisories/new)提交，详细要求见[安全策略](https://github.com/ZHYX91/obsidian-chrono-notes/security/policy)。

不要在公开页面发布真实的 Vault 路径、笔记或任务内容、日历或 ICS 数据、源地址、凭据及个人信息。

## 许可证

[MIT](../../LICENSE) © ZhengYX

## 致谢

Chrono Notes 受到以下项目的启发：

- Liam Cain：[Calendar](https://github.com/liamcain/obsidian-calendar-plugin)
- 纳米级尘埃（a-nano-dust）：[Dust Calendar](https://github.com/a-nano-dust/dust-obsidian-calendar)
