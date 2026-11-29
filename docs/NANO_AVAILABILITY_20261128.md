# Gemini Nano 本机可用性检查

检查时间：2026-11-28 16:31（北京时间）。Chrome 158.0.8127.37；物理内存 18 GiB，系统卷当时剩余约 22 GiB。数值是检查时快照。

在 `http://127.0.0.1` 的临时页面执行 Chrome `LanguageModel.availability()`，仅检查可用性，不读取账户信息或使用真实数据：安全上下文为 true，`LanguageModel` 存在；英语文本输入/输出为 `downloadable`，英语文本加图片输入为 `downloadable`。这意味着模型尚不能直接使用，不能将接口存在视为推理成功。没有调用 `create()`、下载模型、登录、同意条款或部署；因此尚无端侧推理结果。临时本地服务已停止。

本次检查针对 Chrome 内置 Prompt API，并非 Firebase AI Logic 集成验收。即使以后 Chrome 返回 `available` 并成功推理，仍需另行核验 Firebase 项目、Web SDK、App Check 和 Firebase 端侧调用；不能据此声称比赛要求已达成。

如需继续，先确认设备磁盘空间与下载意愿；参照官方文档完成 Chrome 所需模型安装，再重新检查对应输入类型是否为 `available`，用合成样本执行最小推理。随后在已获授权的 Firebase 项目中配置 Firebase AI Logic 和 App Check，独立验证 Firebase SDK 的端侧链路及失败时表现。涉及登录或条款时由用户处理；不得将配置值或凭据写入记录。官方文档的系统条件会变，应重新核对。

参考：[Chrome Language Model API](https://developer.chrome.com/docs/modern-web-guidance/guides/built-in-ai/language-model)、[Firebase AI Logic hybrid inference for web](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)。

## 下载条件复核

同日再次检查系统卷可用空间约 21 GiB（`df -g /`，取整显示）。[Chrome 官方说明](https://developer.chrome.com/docs/ai/get-started)要求 Chrome 配置文件所在卷至少有 22 GB 空闲，并说明模型具体大小随版本变化，需在 Chrome 的设备内部页面查看；该页面的浏览器访问被安全策略阻止，未尝试绕过。因此无法确认当前机型实际下载量，也无法证明下载后还能保留至少 15 GiB；考虑用户此前提出磁盘紧张，本次不触发下载或推理。系统卷读数不单独证明浏览器配置文件卷位置，单位 GB 与 GiB 也不可混同。官方另指出模型更新可能需要完整下载，关闭触发下载的标签页也不一定停止后台下载（[模型管理](https://developer.chrome.com/docs/ai/understand-built-in-model-management)）。
