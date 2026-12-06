# 三状态自适应学习路线

## 用户故事
孩子无需选择Basic/Advanced：系统安排待确认、学习中、已学习词汇的任务。家长能区分接触、辅助练习和独立通过。

## 用例
UC1 今日上限100个不同词，每轮最多10词（充足任务时共10轮）。到期巩固、到期验证、旧词确认、新词顺序；每日默认最多30新词、70旧词，主动加练可突破引入上限。不按计时强制判定完成；材料不足时缩短计划。
UC2 旧词双向词义验证，反向题前至少经历两个其他词的任务；不够则次日继续。单方向证据有效7天。失败自动补学。
UC3 新词先提供未揭示答案的入口，可选择认识先验证；学习卡揭示后进入学习中，双向练习最终通过才完成当天任务。同日辅助答案不用于认证。
UC4 次日双向独立通过进入已学习；巩固间隔1/3/7/14/30天，30天循环。提示保留已学习，次日复核；词义失败进入学习中。
UC5 至少完成一次延期巩固后加入不超过30%的语境任务。语境失败不降级，次日词义复核。缺少合格素材不处罚。

## 奖励
学习卡+双向练习通过、双向独立验证/巩固通过均奖励2燃油。同词每日最多2，不叠加。当天实际完成100个不同词，额外奖励10燃油，每个本地日期仅领取一次；这是完成目标奖励，未完成不补足。完成100词共获得210燃油。独立通过每5不同词1装备，每日最多2。赛车10燃油/圈，不变。
只看卡、点击不会、单方向通过均不发币；不设每日补足、正确率奖励或新的全对奖励。已有资产、成就和旧7/10燃油领取记录保留，不回扣，不重领；调整当天若包含旧奖励，实际收入可能超过100。额外加练的不同词仍可领取逐词奖励，不重复发放目标奖励。100词成就等一次性奖励另计。

## 数据和公开接口
GameState.adaptive.version=1 为新路线版本边界，progress为唯一运行时逐词数据源，包含status(pending/learning/learned)、available、seen、verification、lastAssistedDate、practice、reviewStep、nextDueDate。旧ProgressTracker记录仅作迁移和历史兼容。reward日账、余额、任务会话一起写入GameState。
LearningController.startLearning({extra})、getLearningTask()、chooseKnown(taskId)、revealLearning(taskId)、continueLearning(taskId)、answerLearning(index,taskId)、getLearningProgress()、getLearningWordStats()、getLearningWords()。
所有操作使用稳定taskId拒绝迟到事件。跨日结束旧任务，保留逐词有效证据，重新调度。旧会话存为历史后清理活动入口；迁移不发奖励。

## 验收
真实Controller/GameState/EventBus/题目工厂及页面走完整链路；覆盖重复、跨日、迁移、归档、多用户、无效素材、三状态路径和奖励。100词210燃油；99词198燃油，不提前发目标奖；刷新、重复事件、加练不重复领10燃油。完整Vitest及浏览器学习流程。
