# 问题日志 - Issue Log

> 记录开发过程中发现的问题、原因、解决方案和预防措施，避免重复犯错。

## 使用说明

- **每发现一个 bug/问题** → 立即记录到"待分析"区
- **分析出原因后** → 移动到"已分析"区，填写原因和解决方案
- **问题解决后** → 移动到"已解决"区，补充预防措施
- **后续开发时** → 先查阅此日志，避免重蹈覆辙

---

## 待分析问题

### #022 - 2025词库例句存在OCR缺陷，复核及素材可用标记未接入出题
**发现时间**: 2026-10-08
**问题类型**: 数据质量 / 用例实现遗漏
**严重程度**: 高（影响学习内容正确性）

**已确认现象**:
- 当前1,639条运行时词条中152条标记 `source2025.needs_review=true`。
- `actor` 标记需复核，但真实浏览器默认首套题仍抽到该词；QuestionFactory也可直接为其生成题目。
- `ability.sentence` 含 `takingaction`、`believingyou`、`toreach`，英文句尾 `goals.` 落入 `sentence_cn`。
- `able.sentence` 为 `Lookafterpets andbe abletobringthem towork!`，存在明显粘连。
- learning/js/quiz运行时没有读取 `needs_review`、`question_eligibility`；缺例句保护只检查非空。
- 当前严格校验与816个测试均通过，说明现有检查没有覆盖这些质量问题。

**本轮缓解**: 152条标记需复核的词及ability/able的句子素材禁用；新增134处sentence=false（其余已禁用），保留原文。题目工厂读取标记，填空回退简单题，复杂复核不拿简单回退充数；词义题与学习面板也不展示这些句子。未经源手册核对不猜写原文。

**剩余人工审校**:
1. 全量审计OCR例句、英中字段分界和目标词匹配，确认影响范围。
2. 明确按整词或按素材门禁的规则，将 `question_eligibility` 与复核状态接入默认选题。
3. 追溯文本规范化/运行时构建环节，不在未经源材料核对时批量猜测修正文案。

**建议预防措施**:
- 数据校验除数量和字段外，增加真实题目生成、目标词可挖空、题干无泄漏和例句质量检查。
- 集成测试用真实词库，验证标记确实影响选题，不能只验证元数据字段存在。
- 结构校验通过不等于内容人工审校完成。

**相关文件**: `data/words-shanghai-zhongkao.json`、`js/question-factory.js`、`learning/adaptive-selector.js`、`scripts/validate-wordsets.js`、`docs/use-case-vocabulary-2025.md`。

---

## 已分析问题

## 已解决问题

### #030 - 3D 加速过快，降低加速度时会被静止阈值清零
**发现时间**: 2026-10-24
**问题类型**: 赛车物理 / 参数设计
**严重程度**: 中

**原因**: Car3D 沿用 2D 的最高速度 4、加速度 0.08，60fps 下约 0.5 秒达到 100 km/h。WEIGHT_FACTOR 的加速帧数没有运行时调用。单独减小加速度会被 0.05 的静止阈值清零；持续油门摩擦还会抵消加速并让实际最高速度低于配置值。

**修复**: 为 3D 配置 300 km/h 上限与约 3 秒百公里加速。后续手测发现线性加速、松键强摩擦和直接穿越零速进入倒车不符合赛车体验，因此将 Car 的纵向和转向步骤提取为兼容钩子，由 Car3D 实现随速度衰减的驱动力、滚阻与空气阻力、平滑输入、高速转向衰减，以及“制动停稳—松开—再次按下”的倒车状态。AI 根据路径前瞻的转向负荷降低入弯目标速度。2D 默认物理不变。

**验证**: 多帧率真实 Car3D 测试覆盖约 3 秒破百、分段加速时间递增、300 上限、滑行惯性、制动与二次按键倒车、高速转向衰减、越野、氮气、临时奖励、重置和 2D 回归。真实 AIController 与 RaceSession3D 测试覆盖弯前制动、玩家与 AI 配置及完整跑圈。

**预防措施**:
- 加速度调优必须同时检查摩擦平衡与静止归零，不能只修改加速度数值。
- 速度上限测试必须检查持续油门后的实际速度，并覆盖不同帧率。
- 减慢起步后按新驾驶目标调整 AI 的观察时间，保留行进、速度与边界断言。
- 3D 赛车手感不能只按最高速度和百公里时间验收，还必须分别验证滑行、制动、倒车状态、高速转向和不同速度区间的加速时间。

**相关文件**: config/game-config.js、js/car.js、3d/core/car-3d.js、tests/3d/car-speed.test.js、tests/3d/race-session-3d.test.js、design/3d-track/speed-tuning.md。

---

### #028 - 每日目标与逐词奖励需按实际学习时长协调
**发现时间**: 2026-10-11
**问题类型**: 学习任务量 / 奖励配置
**严重程度**: 中

**现象**: 家长手测15词约5分钟完成，希望每日学习15–20分钟，完成45词后约100燃油支持10圈赛车。

**调整**: 默认目标45词，每轮最多10词，新词/旧词引入上限15/30。双向完成每词2燃油，实际完成45个不同词奖励10燃油，每日仅一次。练习、独立验证及混合路径的45词基础收入均为100；独立验证装备规则保留。历史资产与较高旧领取凭据保留，不回扣。UI从共享配置生成奖励文案。

**验证**: 全量63文件854测试通过；真实赛车调用两场5圈扣100至0。隔离浏览器走学习页面完成45词、5轮，显示与余额均100，刷新保持，无页面错误。完成44词88燃油，迟到事件、刷新及加练不重复领取目标奖；跨日可重新领取。

**预防措施**: 日目标变更须同步引入上限、逐词奖励、UI和设计验收；任务数不等于保证时长，不使用计时代替双向通过。目标奖励必须与领取凭据和余额共同保存。

**相关文件**: config/learning-route.js、learning/learning-route.js、views/learning-view.js、tests/adaptive-learning-route.test.js、docs/45-word-learning-verification-2026-10-11.md。

### #027 - 学习步骤、独立认证和奖励需要分离，旧页面结算不能用于逐词路线
**发现时间**: 2026-10-11
**问题类型**: 学习状态 / 数据流向 / 奖励幂等性
**严重程度**: 高

**原因**: 原长期状态绑定Basic/Advanced通过标记；新词直接被测试，已掌握词没有按日期巩固。旧QuizView在完成套题时加余额，不适用于按词结算；构造DailyManager时发事件违反初始化顺序。

**修复**: 运行时使用pending/learning/learned三个状态，任务步骤由LearningRoute调度。旧Tracker和旧QuizView仅保留历史接口兼容，生产入口使用LearningView。跨日独立双向验证、两词间隔、提示隔离、定期巩固和语境失败复核均接入。GameState将奖励凭据、进度和余额同一次保存；页面不加币。每日上限按词，继续加练不清除奖励账。构造函数静默，初始化后才发事件。

**验证**: 真实Controller/Game/页面集成测试覆盖105/135/150燃油、两场五圈实际扣费、重复事件与重入监听、刷新/跨日、多用户、归档和旧证据。隔离浏览器完成15个练习词获得105燃油，模拟次日独立验证获得150燃油和2装备并启动赛车，无页面错误。导入快照的1168记录（1039当前词、129归档）在内存副本迁移，资源保留且幂等，原文件未修改。

**预防措施**:
- 长期状态不表示题型或当前任务步骤；不把辅助练习计为独立通过。
- 发放奖励必须与领取凭据共同持久化；事件回调读取任务不得再次发币。
- 语境任务在词义巩固通过后安排；失败不撤销词义证据。
- 实际收入与页面显示、赛车真实扣费同时验收；仅验证奖励函数不够。

**相关文件**: design/adaptive-learning-route.md、learning/learning-route.js、core/game-state.js、views/learning-view.js、tests/adaptive-learning-route.test.js。

### #023 - 导入旧进度的wordId与2025词库不一致
**发现时间**: 2026-10-08
**问题类型**: 数据迁移 / 复习选词
**严重程度**: 高

**证据**: 导入旧词库备份时，部分wordId不能对应当前同名词。例如alarm的旧ID39当前指向accident；adult的旧ID18在当前词库中找不到。

**当前实现风险**: AdaptiveSelector.#findWordData只要有wordId便按ID返回，不验证word是否一致，也不回退词形查找。旧ID不存在会跳过复习/检查，ID指向别的词会出错词；本轮确认映射不一致和实现风险，尚未逐条跑完整复习流程衡量影响。

**修复与验证**: 按精确词形重绑定ID，缺失词条保留历史并排除选题；运行时与离线脚本共用幂等迁移。旧通过保存legacyEvidence并待复核。离线核验原键、日期、错误次数、资源、会话与成就保留。真实对象回归覆盖旧ID指错词、缺词及重复迁移。

**预防措施**: 已存word存在时绝不通过旧ID选择另一词；汇总掌握数必须由逐词独立证据计算。

### #025 - 答题结算页面遗漏正确率装备币奖励
**发现时间**: 2026-10-08
**问题类型**: UI结果展示 / 数据契约
**严重程度**: 中

**复现与证据**:
独立浏览器测试玩家完成10道简单题且全对。结果页显示 `Fuel Coins: +30`、`Gear Coins: +0`；真实GameState为30燃油币、8装备币、1套题。8装备币由正确率奖励3和首次满分成就5组成，实际到账正常。

**原因**:
QuizSessionManager的结果 `gearCoins` 只包含逐题奖励；LearningController另返回 `accuracyBonus` 并直接发放。QuizView显示 `results.gearCoins`，未合入正确率奖励。成就奖励是独立通知，应与套题收益明确区分。

**修复**: 结果页装备币合入accuracyBonus.gear，显示收益而不重复发放。正确率奖励和满分成就只使用独立正确计数；辅助完成另行标识，避免学习全对显示独立满分。

**预防措施**:
结果页必须验证“显示收益”和“实际到账”一致；派生展示数据不得重复触发奖励。

**相关文件**: `learning/quiz-session.js`、`learning/learning-controller.js`、`views/quiz-view.js`。


### #026 - 提示及旧题通过被当成独立掌握证据
**发现时间**: 2026-10-08
**问题类型**: 评估有效性 / 数据迁移
**严重程度**: 高

**修复**: 整卡答案泄漏检查、例句素材门禁、assisted在展示提示前持久化；同词当天看过帮助后的答题仍算辅助完成。Basic和Advanced各在两个不同本地日期独立通过才能稳定掌握；答错清除对应能力的跨日证据。旧历史通过保留为待复核，旧会话未经新版审核不用于认证。新增Auto及Verify Learned Words入口；空复核保留未完成套题。

**预防措施**: 奖励、满分及掌握基于独立证据；使用真实Controller、Session、Tracker、View验证全套辅助练习，并清理localStorage。题目转换后的实际能力决定奖励与认证。

**相关文件**: design/assessment-validity.md、learning/assessment-policy.js、tests/assessment-validity.test.js、tests/mastery-persistence.test.js。


### #024 - Basic模式填空题的辅助例句直接展示答案
**发现时间**: 2026-10-08
**问题类型**: UI渲染 / 答案泄露
**严重程度**: 高

**现象**: 题干为 `He scored and the crowd went ______!`，辅助例句却为 `He scored and the crowd went crazy!`，无需思考即可选择crazy。复习包装的填空题也受影响。

**原因**: QuizView在Basic模式默认显示辅助例句，RADIO_MSG把原始完整句子和挖空题干同时展示。词义→词的STRATEGY题目工厂已对例句挖空，本轮保留该行为。

**修复**: RADIO_MSG仅显示挖空题干与释义提示，不显示原始辅助例句。完整例句保留在主动请求学习的面板中。修复在渲染端生效，因此也保护恢复的旧会话。

**验证**: 新增7个真实QuestionFactory + VocabularyQuiz + QuizView回归用例，覆盖Basic/Challenge、复习、词义题兼容、残留例句清理和学习面板完整句。全量61文件、823测试通过。

**预防措施**: 对每种题型分别检查题干、提示、例句和选项的组合是否泄露答案；复习与存档恢复必须沿同一规则渲染。

**相关文件**: `views/quiz-view.js`、`tests/quiz-answer-leak.test.js`。

### 上海2D螺旋弯路面黏连与可抄近道
**发现时间**: 2026-09-15
**问题类型**: 赛道几何 / 碰撞

**原因与修复**:
50px 路面宽度虽然可避免一部分重叠，但螺旋弯的相邻车道间距不足，视觉上仍会黏连，赛车也可能跨越小弯。保留用户提供的70个原始点作为不可变来源；在独立的3000×1900世界坐标中派生70个控制点，恢复90px路宽。样条中心线无自交，非相邻路段最小间距超过117px。上海2D启用即时路面边界约束：赛车中心一旦驶出可行驶路面，立即停止该次位移；不依赖跑圈后校正进度。其他赛道和3D仍使用原有规则。

**预防措施**:
1. 赛道加宽或平滑后，应对最终渲染中心线而非只对原始控制点检查自交与路段间距。
2. 用真实 Track 和 Car 测试赛车不能跨越螺旋弯间隔，并锁定其他赛道行为。
3. 扩大世界尺寸时同时检查小地图映射、采样预算及启动性能。

**待人工验收**: 用桌面和触屏实际驾驶上海2D，重点验证螺旋弯不黏连、不抄近道、边界触感及完整跑圈。

**人工验证发现的补充问题（2026-09-15）**: 在螺旋弯入口外侧，赛车仍在可见路面却无法前进。碰撞用车身半宽预留17px安全带；车中心已在边缘带时，旧判定禁止任何未能一步跨回安全带的位移。碰撞将速度衰减至零，而转向系数也随之归零，形成“隐形墙”。修复为允许边缘带内逐帧向中心线靠近、阻止向外或跨车道运动；上海2D在静止时仍可转向。真实 Track + Car 测试覆盖撞边、原地转向和脱困。

**二次人工验证发现（2026-09-15）**: 上述修复仍会将“车头有部分指向赛道前方、部分指向边界”的位移整步回滚。修复为碰撞时分解位移，保留沿当前车道切线方向的运动，并将位置约束在可行驶边界内；几乎垂直向外的运动仍被挡住。增加真实对象测试，验证螺旋弯外侧刮边时仍能向前推进、不会跨车道。该修复仍待用户再次实际驾驶确认。

**三次人工验证补充（2026-09-15）**: 用户指出蓝色网格在赛车附近截止、赛道却继续延伸，且赛车出现在起跑线前约一段距离。新路线起点 `y≈1013`，旧视口高度为800；若 Track 误用视口作为世界尺寸，Car 首帧会被钳到 `y=780`，直接偏离起跑线约233px。上海2D的 Track 构造现在无条件取权威3000×1900世界尺寸，即使旧式三参数构造或误传1400×800也不再缩小世界。集成测试锁定 Game 初始化、比赛开始及首帧位置；渲染测试锁定背景范围和起跑线与 startPos 共坐标。本地预览服务器改为 `no-store`，避免模块缓存混用。浏览器实际驾驶仍待复核。

**驾驶验证通过后的视觉修正（2026-09-19）**: 用户确认起点、画布边界与完整驾驶通过，同时指出两处发卡弯内缘过尖。运行时控制点由70增至80，仅在两处加入采样圆弧；插值由均匀 Catmull-Rom 改为向心 Catmull-Rom，避免不等距控制点产生过冲和回钩。最终中心线1,920点、无自交，独立路段间距超过122px；驾驶与圆角外观均已获用户手动验收。

---

### #015 - 上海2D赛道存在重复坐标源和过度采样
**发现时间**: 2026-09-06
**问题类型**: 配置一致性 / 性能
**严重程度**: 中

**问题描述**:
上海2D赛道在 `track-registry.js` 和 `game-config.js` 中分别维护坐标，内容已经不一致；默认每个控制段生成200个样条采样点，新版70点赛道会生成14,000个中心点，使逐帧碰撞和进度查询承担不必要的线性扫描开销。

**解决方案**:
1. 新增上海2D权威坐标模块，注册表和默认构造入口共同引用。
2. 上海2D使用每段24个采样点，共1,680个中心点。
3. Track构造函数和TrackFactory支持按赛道传入采样密度。
4. 新增权威来源、点数、画布边界、采样预算及3D未变化回归测试。

**预防措施**:
1. ✅ 同一赛道的运行时几何只能有一个权威来源。
2. ✅ 新增长控制点赛道时必须设置并测试派生点预算。
3. ✅ 2D和3D分阶段改造时，必须用测试锁定未纳入阶段的版本。

**相关文件**:
- `config/tracks/shanghai-2d.js`
- `config/track-registry.js`
- `config/game-config.js`
- `js/track.js`
- `systems/track-factory.js`
- `tests/track-registry.test.js`
- `tests/track.test.js`

---

### #014 - 3D 赛车倒计时期间相机未对准起点
**发现时间**: 2026-06-10
**问题类型**: UX问题
**严重程度**: 高

**问题描述**:
在主界面点击 RACE 开始 3D 比赛时，倒计时期间只能看到绿色背景和倒计时数字，看不到赛道和赛车。倒计时结束后比赛才正常显示。

**原因分析**:
1. CameraController 使用 `lerp` 平滑跟随赛车，默认 lerp factor 为 0.1。
2. 相机初始位置不在起点，需要多帧才能移动到正确位置。
3. RaceSession3D 构造函数创建了 CameraController，但没有立即定位相机。
4. 倒计时只有 4 秒（240帧），相机还在移动过程中倒计时就结束了。

**解决方案**:
1. 在 CameraController 中添加 `snapTo()` 方法，直接将相机移动到目标位置（不使用 lerp）。
2. 在 RaceSession3D 构造函数中创建 CameraController 后立即调用 `snapTo()`。
3. 在 test-3d.html 的初始化和重置流程中也调用 `snapTo()`。

**预防措施**:
1. ✅ 所有需要立即定位相机的场景（初始化、重置、传送）必须使用 `snapTo()`，不能依赖 `update()` 的 lerp。
2. ✅ 测试倒计时/过场动画时，必须验证视觉效果是否符合预期，不能只验证逻辑状态。
3. ✅ 相机初始化测试应该包含初始位置验证，确保第一帧就能看到目标。

**相关文件**:
- `3d/controllers/camera-controller.js` - 添加 snapTo() 方法
- `3d/runtime/race-session-3d.js` - 构造函数中调用 snapTo()
- `test-3d.html` - 初始化和重置时调用 snapTo()
- `tests/3d/camera-controller.test.js` - 新增 snapTo() 测试

---

### #013 - 3D 闭环赛道起终点区域生成杂乱护栏/路缘块
**发现时间**: 2026-06-10
**问题类型**: UI/UX问题
**严重程度**: 中

**问题描述**:
3D 上海赛道起终点线附近出现一堆杂乱的白色方块，视觉上像起点生成错误。实际主要是闭环最后一段与起点交接时，护栏和路缘石采样点落入起终点区域。

**原因分析**:
1. `TrackBuilder.addBarriers()` 和 `addKerbs()` 沿完整闭环采样，没有为起终点线预留清场区域。
2. 闭环曲线最后一段回到 `centerPoints[0]`，靠近起点的采样点会在棋盘线前后继续生成 block。
3. 原测试只验证“生成了护栏/路缘”，没有验证真实赛道起终点区域是否保持干净。

**解决方案**:
1. 在护栏和路缘生成时跳过距离起点小于 `trackWidth` 的采样点。
2. 为真实 `shanghai-3d` 配置补充回归测试：起点 `trackWidth` 范围内不能有 `barrier` 或 `kerb` mesh。

**预防措施**:
1. ✅ 3D 几何测试不能只验证对象存在，还要验证关键区域没有不该出现的对象。
2. ✅ 闭环赛道必须单独测试起终点交接处，尤其是装饰物、护栏、路缘石等沿路径采样生成的对象。
3. ✅ 回归测试优先使用真实赛道配置，避免简单矩形测试漏掉真实曲线问题。

**相关文件**:
- `3d/rendering/track-builder.js`
- `tests/3d/track-builder.test.js`

---

### #012 - Event Listener 累积导致多次触发
**发现时间**: 2026-06-06
**问题类型**: 架构设计缺陷
**严重程度**: 高

**问题描述**:
用户在quiz状态下点击"我不认识"按钮，出现学习面板后，点击"我知道了"按钮，quiz意外结束。

**原因分析**:
1. BaseView.onClick() 使用 addEventListener 但不清理监听器
2. View 多次 mount/unmount 后监听器累积
3. 一次点击触发多个监听器 → 多次调用处理函数
4. 第二次调用时 getCurrentQuestion() 返回 null → 触发 showComplete()

**解决方案**:
1. BaseView 跟踪所有 DOM 监听器，unmount 时移除
2. LearningController.submitAnswer() 检查 question.answered 标志
3. QuizView.#handleAnswer() 添加 #isProcessingAnswer 防抖标志
4. 添加调试日志帮助排查

**预防措施**:
1. ✅ **DOM 事件监听器必须清理**：所有 View 在 unmount 时必须移除 DOM 监听器
2. ✅ **状态标志双重保护**：业务逻辑层和 UI层都要有防重复标志
3. ✅ **测试必须覆盖多次 mount/unmount**：所有 View 的测试都要验证监听器不累积
4. ✅ **快速点击场景必须测试**：UI 交互测试要包含连续点击场景

**相关文件**:
- `views/base-view.js`
- `views/quiz-view.js`
- `learning/learning-controller.js`

---

### #011 - 双重 EventBus 导致学习系统事件隔离
**发现时间**: 2026-06-02
**问题类型**: 架构设计缺陷
**严重程度**: 中

**问题描述**:
LearningController 自建独立 EventBus，导致学习系统的事件（ACHIEVEMENT_UNLOCKED、SESSION_START、QUIZ_COMPLETE）无法被其他模块监听。之前 LearningUI 发出 VIEW_CHANGE 事件没有响应，就是因为它在内部 EventBus 上。

**原因分析**:
1. LearningController 构造函数直接 `new EventBus()`，不接受外部注入
2. main-v2.js 后创建主 EventBus，两个总线完全隔离
3. 事件隔离导致模块间通信失败

**解决方案**:
1. LearningController 构造函数接受可选的 `eventBus` 参数：`constructor(eventBus = null)`
2. main-v2.js 调整初始化顺序：先创建 EventBus，再注入给 LearningController
3. 保持向后兼容：不传参数时仍自建 EventBus（测试环境继续工作）

**预防措施**:
1. ✅ 整个应用必须使用单一 EventBus，避免自建独立总线
2. ✅ 初始化顺序强制：EventBus → LearningController → Game → ViewManager
3. ✅ 构造函数不能发事件，避免未完全初始化时触发回调
4. ✅ 已更新 CLAUDE.md 架构原则，明确 EventBus 单一原则

**相关文件**:
- `learning/learning-controller.js`
- `js/main-v2.js`
- `CLAUDE.md`

---

### #010 - F5 后续答链路被旁路入口覆盖导致仍从 Q1 开始
**发现时间**: 2026-06-02
**问题类型**: 多入口竞争 / 导航事件错位
**严重程度**: 高

**问题描述**:
用户手测：答一道题后 F5 刷新 → 进入 Quiz → Continue Quiz → 仍然从 Q1 开始，而不是 Q2。

**原因分析**:
1. `LearningUI.showResumePrompt()` 发出的 `VIEW_CHANGE` 事件走的是学习系统内部 EventBus，和 `ViewManager` 的主 EventBus 不一致，导航不会被响应。
2. `ViewManager` 在 `QUIZ_START` 事件里调用 `game.startNewQuiz()`，这是一个旁路入口，会绕过 `LearningController.startNewQuiz()`，导致旧 session 被清空或状态不一致。
3. Continue/Restart 回调没有明确触发 `QuizView.showQuestion()`，而是依赖导航事件自动渲染。

**解决方案**:
1. 移除 `LearningUI` 里不必要发出的 `VIEW_CHANGE` 事件，续答弹窗只在 Quiz 页出现。
2. `ViewManager` 的 `QUIZ_START` 处理只做页面切换，不再调用 `game.startNewQuiz()`，答题入口统一走 `QuizView/LearningController`。
3. `QuizView.#initializeQuiz()` 在 Continue/Restart 回调里显式调用 `this.showQuestion()`，确保渲染恢复或新开的题目。
4. `LearningController.promptResumeQuiz()` 支持传递 `onRestart` 回调，保证重开也能触发 UI 渲染。

**预防措施**:
1. ✅ 单一入口：答题流程必须只有一个入口，避免旁路覆盖主状态。
2. ✅ UI 组件不在自己无法控制的 EventBus 上发导航事件，导航应由当前页面或 ViewManager 统一处理。
3. ✅ 续答/重开的回调链必须显式验证渲染，不能假设导航会自动触发渲染。

**相关文件**:
- `views/view-manager.js`
- `views/quiz-view.js`
- `learning/learning-controller.js`
- `ui/learning-ui.js`

---

### #009 - Continue Quiz 恢复数据后没有渲染题目
**发现时间**: 2026-06-01
**问题类型**: UI 回调链遗漏
**严重程度**: 高

**问题描述**:
用户答两题后刷新，进入 Quiz 点击 Continue Quiz，弹窗消失但页面没有自动显示第三题；继续点击 Retry Quiz 时可能看到空题目。

**原因分析**:
1. `LearningController.resumeSession()` 已经把题目恢复到内存，但调用方没有触发 `QuizView.showQuestion()`
2. `LearningUI.showResumePrompt()` 只负责关闭弹窗和发事件，不知道当前页面实例，也不能可靠渲染 QuizView
3. 之前测试只断言 controller 当前题索引和题目数据，没断言页面是否渲染了进度和选项

**解决方案**:
1. `LearningController.promptResumeQuiz()` 支持传入 `onContinue` 回调
2. `QuizView.#initializeQuiz()` 在 Continue 成功恢复后调用 `this.showQuestion()`
3. `resume-prompt-flow` 测试新增 UI 断言：Continue 后 `#quiz-progress` 显示恢复进度，`#quiz-options` 渲染选项按钮

**预防措施**:
1. ✅ 断点续答类测试必须同时验证数据状态和 UI 渲染状态
2. ✅ UI 入口触发业务恢复后，必须明确验证页面是否进入目标状态
3. ✅ 跨组件事件不能替代当前组件的显式回调，除非测试覆盖完整导航链

**相关文件**:
- `learning/learning-controller.js`
- `views/quiz-view.js`
- `ui/learning-ui.js`
- `tests/resume-prompt-flow.test.js`

---

### #008 - 断点续答只有入口，没有真实恢复
**发现时间**: 2026-06-01
**问题类型**: 假实现 / 持久化数据不完整
**严重程度**: 高

**问题描述**:
完整答完一套题后，刷新并进入 Quiz 仍出现 Continue Quiz 弹窗；中途退出后点击 Continue Quiz，并没有恢复到未答题，而是重新开了一套题。

**原因分析**:
1. `LearningController.resumeSession()` 调用 `resumeSession()` 后又清空 session 并 `startNewQuiz()`，方法名是 resume，行为实际是 restart
2. `QuizSessionManager.setQuestions()` 只保存 `wordId/word/meaning/mode`，丢失 `options/correctIndex/prompt/sentence` 等恢复渲染和判题所需字段
3. `QuizSessionManager.completeQuiz()` 设置 `completed = true` 后没有再次保存到 localStorage，刷新后可能仍被识别为未完成
4. 之前测试只验证弹窗出现，没有验证点击 Continue 后是否恢复到原题目

**解决方案**:
1. `setQuestions()` 改为保存完整可恢复题目字段
2. `hasUnfinishedSession()` 和 `resumeSession()` 只接受今天、未完成、题目完整且当前题可判题的 session
3. `completeQuiz()` 设置完成状态后立即保存
4. `LearningController.resumeSession()` 直接恢复 `session.questions`，不再重开新题

**预防措施**:
1. ✅ 凡是 `resume/restore/continue` 功能，测试必须验证恢复后的业务状态，不只验证 UI 入口
2. ✅ 持久化恢复类功能必须模拟刷新：新建真实 controller/manager 后恢复
3. ✅ 完成态写入必须有 localStorage 断言，防止内存状态和持久化状态不一致
4. ✅ 旧格式/不完整 session 必须作为不可恢复场景测试，避免半恢复导致错误答题

**相关文件**:
- `learning/quiz-session.js`
- `learning/learning-controller.js`
- `tests/quiz-session.test.js`
- `tests/learning-resume.test.js`
- `tests/resume-prompt-flow.test.js`

---

### #007 - LearningController 缺少 getAchievements() 方法
**发现时间**: 2026-06-01
**问题类型**: 集成遗漏
**严重程度**: 高

**问题描述**:
刷新页面时出现 JS 错误：`LearningController.getAchievements is not a function`，导致 AchievementPanel 初始化失败。

**原因分析**:
1. 设计文档（UC-04）明确定义 `learningController.getAchievements()` 方法
2. LearningController 内部已有 `#achievementManager`，但忘记暴露公开方法
3. 测试时使用 mock 对象，没有发现真实 LearningController 缺少该方法
4. 这是 ISSUE_LOG #005（集成遗漏）的典型场景：单元测试通过但集成时失败

**解决方案**:
```javascript
// learning/learning-controller.js
getAchievements() {
  return this.#achievementManager.getAllStatus();
}
```

**预防措施**:
1. ✅ **集成测试必须使用真实对象**：测试 AchievementPanel 时应该使用真实的 LearningController，而不是完全 mock
2. ✅ **对照设计文档检查公开方法**：每个 Use Case 提到的公开方法都要在实现中存在
3. ✅ **测试清单对照法**：UC-04 步骤3提到"调用 learningController.getAchievements()"，实现时应该逐项检查

**如何避免重复犯错（流程改进）**:
1. ✅ **强制查阅 ISSUE_LOG**：开发新功能前，必须先查阅相关 ISSUE_LOG 条目（已创建 `docs/dev-checklist.md`）
2. ✅ **代码注释提醒**：在关键文件头部添加 ISSUE_LOG 引用（已在 `learning-controller.js` 添加）
3. ✅ **集成测试策略改进**：
   - 单元测试可以用 mock
   - **集成测试禁止完全 mock**，必须使用真实对象
   - 必须验证"方法被调用"，不能只验证"方法存在"
4. ✅ **开发检查清单强制执行**：每次开发时逐项勾选 `docs/dev-checklist.md`

**根本原因**:
- ISSUE_LOG 存在但未被主动查阅
- 测试策略有缺陷：过度依赖 mock，没有验证真实集成
- 开发流程中缺少"对照 ISSUE_LOG 检查"这个强制步骤

**这次犯错的反思**:
虽然 ISSUE_LOG #005 已经记录了同类问题，但在实现 #007 时**没有主动查阅 ISSUE_LOG**，导致重复犯错。这说明：
- ISSUE_LOG 不能只是"记录"，必须有"强制查阅"的机制
- 预防措施不能只是"建议"，必须有"强制执行"的流程
- 测试策略必须明确区分"单元测试"和"集成测试"的 mock 使用规范

**相关文件**:
- `learning/learning-controller.js`
- `tests/achievement-panel.test.js`
- `design/赛道解锁系统详细设计.md` (UC-04)

---

### #006 - 赛道系统实现完整流程（Phase 3 总结）
**发现时间**: 2026-06-01
**问题类型**: 最佳实践记录
**严重程度**: N/A（成功案例）

**问题描述**:
完整实现赛道解锁系统（Phase 3.1a ~ 3.6），包括：
- GameState 单一数据源（fuelCoins/gearCoins/unlockedTracks/selectedTrackId）
- Game.selectTrack/startRace/getAvailableTracks
- ShopView 赛道标签页
- AchievementToast 通知组件
- AchievementPanel 成就面板

**成功经验总结**:

1. **TDD 严格实践**：
   - 先写测试（Red）→ 再实现（Green）→ 重构（Refactor）
   - 每个阶段都运行完整测试套件，确保无回归
   - 测试覆盖 Main Scenario + 所有 Alternative Scenarios

2. **ISSUE_LOG 经验复用**：
   - #003（测试隔离）：所有涉及 GameState 的测试都在 beforeEach 中清理 localStorage
   - #001（解锁≠免费）：测试正确区分"已解锁"和"可购买"状态
   - #005（集成遗漏）：每个 UI 组件都测试事件监听是否正确绑定

3. **单一数据源原则**：
   - Game 类通过 getter/setter 访问 GameState，保持数据一致性
   - LearningController 和 Game 共享同一个 GameState 实例
   - 所有状态变更都通过 GameState API，便于持久化和调试

4. **依赖注入与向后兼容**：
   - Game 构造函数支持可选的 gameState 参数，不破坏现有调用
   - Track 构造函数支持可选的 waypoints/trackWidth 参数，向后兼容

5. **UI 组件解耦**：
   - Toast/Panel 通过 EventBus 监听事件，不直接依赖 AchievementManager
   - ShopView 通过 Game API 访问数据，不直接操作 GameState

**预防措施**:
1. ✅ **TDD 是必须的，不是可选的**：所有新功能都必须先写测试
2. ✅ **每个 Phase 都要验证集成**：不仅要测单元，还要测集成
3. ✅ **Issue Log 要持续更新**：成功经验也要记录，不仅是失败教训

**相关文件**:
- `tests/game-gamestate-integration.test.js` (Phase 3.1a)
- `tests/game-track-selection.test.js` (Phase 3.2)
- `tests/shop-view-tracks.test.js` (Phase 3.4)
- `tests/achievement-toast.test.js` (Phase 3.3)
- `tests/achievement-panel.test.js` (Phase 3.5)
- `design/赛道解锁系统详细设计.md`

---

### #001 - 测试设计错误：期望免费赛道
**发现时间**: 2026-06-01
**问题类型**: 测试设计缺陷
**严重程度**: 低

**问题描述**:
测试用例期望有 cost=0 的免费赛道，但设计文档明确所有赛道都需要消耗金币。"默认解锁"不等于"免费"，解锁只是允许选择，选择后仍需付费。

**原因分析**:
1. 对"解锁"概念理解错误，混淆了"解锁（允许选择）"和"免费（无需付费）"
2. 未仔细阅读设计文档，设计文档中所有赛道都有 cost > 0
3. 测试用例编写时未与业务逻辑对齐

**解决方案**:
```javascript
// 错误的测试
it('cost 为 0 的赛道应该默认可用', () => {
  const freeTracks = Object.values(TRACK_REGISTRY).filter(t => t.cost === 0);
  expect(freeTracks.length).toBeGreaterThan(0);
});

// 修正后的测试
it('所有赛道都应该有成本', () => {
  const tracks = Object.values(TRACK_REGISTRY);
  tracks.forEach(track => {
    expect(track.cost).toBeGreaterThan(0);
  });
});
```

**预防措施**:
1. ✅ **测试用例编写前先理解业务逻辑**：仔细阅读设计文档，明确概念定义
2. ✅ **区分相似概念**：解锁 ≠ 免费，解锁是权限，免费是成本
3. ✅ **测试评审**：测试用例写完后，对照设计文档检查是否符合业务逻辑

**相关文件**:
- `tests/track-registry.test.js`
- `config/track-registry.js`
- `design/赛道解锁系统详细设计.md`

---

### #003 - 测试隔离问题：localStorage 持久化导致测试相互影响
**发现时间**: 2026-06-01
**问题类型**: 测试设计缺陷
**严重程度**: 中

**问题描述**:
成就管理器测试相互影响，前一个测试设置的 GameState 被持久化到 localStorage，导致后续测试的初始状态不正确。例如，测试期望 achievements 为空，但实际包含前一个测试解锁的成就。

**原因分析**:
1. GameState 自动持久化到 localStorage
2. 测试用例没有在 beforeEach/afterEach 中清理 localStorage
3. 测试之间共享了持久化状态

**解决方案**:
```javascript
// tests/achievement-manager.test.js
beforeEach(() => {
  localStorage.clear();  // 清理持久化状态
  eventBus = new EventBus();
  gameState = new GameState(eventBus);
  manager = new AchievementManager(eventBus, gameState);
});

afterEach(() => {
  localStorage.clear();  // 确保清理
});
```

**预防措施**:
1. ✅ **测试隔离强制要求**：所有涉及持久化的测试必须在 beforeEach/afterEach 中清理存储
2. ✅ **测试设计检查清单**：检查 localStorage、sessionStorage、全局变量等共享状态
3. ✅ **测试失败时检查持久化**：遇到"不该有数据但有数据"的错误，首先检查持久化清理

**相关文件**:
- `tests/achievement-manager.test.js`
- `core/game-state.js`

---

### #004 - null 值导致 achievement.check() 报错
**发现时间**: 2026-06-01
**问题类型**: 代码健壮性问题
**严重程度**: 中

**问题描述**:
当 state.learning 为 null 或 undefined 时，achievement.check() 函数访问 state.learning.totalQuizzes 会抛出 TypeError。

**原因分析**:
1. check 函数直接访问 state.learning.totalQuizzes，未考虑 null/undefined 情况
2. 测试用"应该在条件不满足时不解锁成就"设置了 totalQuizzes=0，但没设置 learning 对象
3. 错误处理虽然捕获了错误，但会导致该成就检查失败

**解决方案**:
```javascript
// 错误的写法
check: (state) => state.learning.totalQuizzes >= 1

// 修正的写法（使用可选链和默认值）
check: (state) => (state.learning?.totalQuizzes || 0) >= 1
```

**预防措施**:
1. ✅ **防御式编程**：访问嵌套对象属性时使用可选链（?.）和默认值
2. ✅ **边界条件测试**：测试 null、undefined、空对象等边界情况
3. ✅ **代码审查**：检查所有嵌套属性访问，确保健壮性

**相关文件**:
- `config/achievements.js`
- `tests/achievement-manager.test.js`

---

### #005 - 集成测试遗漏：成就检查未被调用
**发现时间**: 2026-06-01
**问题类型**: 测试设计缺陷
**严重程度**: 高

**问题描述**:
测试了 AchievementManager.checkAll() 能正确检查成就条件，但忘记测试 LearningController.completeQuiz() 会调用 checkAll()，导致集成时成就系统不工作。**手动测试时玩家完成一套题后 achievements 数组仍为空，没有任何成就解锁。**

**原因分析**:
1. 只关注单元测试，忽略了集成测试
2. AchievementManager 单独可工作，但 LearningController 从未实例化它、从未调用 checkAll()
3. learning.lastPerfectQuiz 字段也从未被更新（perfect-streak 永远不会触发）
4. 测试设计原则记忆不深刻："不仅要测功能存在，还要测功能被触发"

**解决方案**:
1. `LearningController` 构造函数实例化 `AchievementManager`
2. `LearningController.completeQuiz()` 中：
   - 设置 `learning.lastPerfectQuiz`（DailyManager 不负责此字段）
   - 调用 `#achievementManager.checkAll()`
3. 暴露 `gameState` 和 `achievementManager` 访问器
4. 新增 `tests/integration/achievement-flow.test.js`（12 个用例），覆盖：
   - 完成套题触发成就解锁与赛道解锁
   - perfect-streak 触发条件与 lastPerfectQuiz 重置
   - ACHIEVEMENT_UNLOCKED 事件发送
   - 重复解锁避免
   - 累计统计正确性

**特别注意 - 双重累加陷阱**：
DailyManager.completeQuiz() 内部已经调用了 `gameState.modify('learning.totalQuizzes', 1)` 等。
在 LearningController.completeQuiz() 中**不要再次累加**，否则会双倍递增。
（首次实现时踩了这个坑，集成测试立刻发现了。）

**预防措施**:
1. ✅ **测试清单对照法强制执行**：每个 Use Case 必须有测试清单，逐项勾选
2. ✅ **协调层测试强制要求**：Controller/Manager 类的入口方法必须测试，验证所有下游调用
3. ✅ **集成测试必须走完整调用链**：禁止绕过入口方法直接调用底层
4. ✅ **新增 GameState 字段时检查所有写入点**：避免多处重复累加同一字段

**相关文件**:
- `learning/learning-controller.js`
- `learning/daily-manager.js` (已在内部累加 totalQuizzes/totalQuestions/totalCorrect)
- `systems/achievement-manager.js`
- `tests/integration/achievement-flow.test.js`
- `design/赛道解锁系统详细设计.md` (测试设计原则章节)

**参考**:
- 记忆：`D:\cc\.claude\projects\D--cc-vibe-coding-word-racing\memory\testing-principles.md`

---

### #002 - GameState 扩展字段未迁移旧存档
**发现时间**: 2026-06-01
**问题类型**: 数据迁移缺陷
**严重程度**: 中

**问题描述**:
新增 `achievements`, `unlockedTracks`, `selectedTrackId` 字段后，旧存档加载失败或数据丢失。

**原因分析**:
1. GameState.#load() 直接合并旧数据，未填充默认值
2. 缺少版本检查和迁移逻辑
3. 未考虑向后兼容性

**解决方案**:
```javascript
#load() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);

      // 兼容旧版本：添加默认值
      if (!parsed.achievements) parsed.achievements = [];
      if (!parsed.unlockedTracks) parsed.unlockedTracks = ['shanghai-2d'];
      if (!parsed.selectedTrackId) parsed.selectedTrackId = 'shanghai-2d';

      this.#state = { ...this.#deepClone(DEFAULT_STATE), ...parsed };
    }
  } catch (e) {
    console.warn('Failed to load game state:', e);
  }
}
```

**预防措施**:
1. ✅ **GameState 扩展必须添加默认值**：在 #load() 中检查新字段，不存在则初始化
2. ✅ **版本号管理**：每次结构变更时更新 `state.version`，可按版本执行迁移逻辑
3. ✅ **测试旧存档兼容性**：在测试中模拟旧版本存档，验证迁移逻辑

**相关文件**:
- `core/game-state.js`
- `tests/game-state.test.js`

---

### #003 - 赛道选择时未验证金币是否足够
**发现时间**: 2026-06-01
**问题类型**: 业务逻辑缺陷
**严重程度**: 高

**问题描述**:
Game.selectTrack() 只检查了赛道是否解锁，忘记检查金币是否足够，导致玩家可以免费玩付费赛道。

**原因分析**:
1. 详细设计文档写了检查金币，但实现时遗漏
2. 单元测试未覆盖"金币不足"场景
3. Use Case 的 Alternative Scenario 未完整测试

**解决方案**:
```javascript
selectTrack(trackId) {
  const track = TRACK_REGISTRY[trackId];
  if (!track) throw new Error('Unknown track');

  // 检查是否解锁
  const unlocked = this.#gameState.get('unlockedTracks') || [];
  if (!unlocked.includes(trackId)) {
    throw new Error('Track not unlocked');
  }

  // 检查金币（补充）
  const fuelCoins = this.#gameState.get('fuelCoins');
  if (fuelCoins < track.cost) {
    throw new Error('Insufficient fuel coins');
  }

  this.selectedTrackId = trackId;
  this.#gameState.set('selectedTrackId', trackId);
}
```

**预防措施**:
1. ✅ **Alternative Scenario 必须测试**：每个 Use Case 的异常场景都要有测试用例
2. ✅ **业务规则检查清单**：关键业务规则（如金币扣除）必须列出检查项
3. ✅ **代码审查对照设计文档**：实现完成后，对照设计文档逐项检查

**相关文件**:
- `js/game.js`
- `tests/game-track-selection.test.js`
- `design/赛道解锁系统详细设计.md` (UC-02)

---

### #015 - 中考词库重复 ID 导致选题去重误判
**发现时间**: 2026-09-04
**问题类型**: 数据质量缺陷
**严重程度**: 中

**问题描述**:
上海中考词库共有 1,982 条记录，但只有 1,808 个唯一 ID。选题逻辑使用 ID 去重，因此不同单词可能被误认为同一条记录。

**原因分析**:
历史词库分批补充时复用了已有 ID，原校验只检查词数，没有检查 ID 唯一性和必要字段。

**解决方案**:
1. 保留每个旧 ID 第一次出现的记录，后续 174 个冲突项按原数组顺序分配 1809–1982。
2. 数据校验增加固定词数、ID 唯一和必要字段检查。
3. 增加真实词库契约测试，防止后续批处理重新引入重复 ID。

**预防措施**:
1. ✅ 所有词库导入或批量更新后必须运行 `npm run validate:data:strict`。
2. ✅ CI 必须同时校验词数、唯一 ID 和必要字段。
3. ✅ 批处理脚本不得自行从 1 重新编号；新增记录必须从当前最大 ID 之后分配。

**相关文件**:
- `data/words-shanghai-zhongkao.json`
- `scripts/validate-wordsets.js`
- `tests/wordset-data.test.js`

---

### #016 - QuizView 强制简单模式导致 mastered 长期为 0
**发现时间**: 2026-09-04
**问题类型**: 业务逻辑与状态一致性缺陷
**严重程度**: 高

**问题描述**:
真实用户完成约 100 套题后，首页 mastered words 仍为 0。

**原因分析**:
1. `LearningController` 默认题型偏好是 `auto`，但 `QuizView.#syncModeButtons()` 在首次挂载时把它改成 `simple`。
2. mastered 要求同一单词同时通过简单和复杂题；长期仅出简单题时该状态不可达。
3. 首页读取 `GameState.learning.totalWordsMastered`，报告读取 `ProgressTracker`；累加式汇总可能与持久化逐词状态漂移，遗忘时也不会回减。

**解决方案**:
1. UI 初始化只同步视觉状态，不再改写 `auto` 业务偏好。
2. 掌握分类与默认出题集合分离；QUALIFYING 属于复杂能力，但默认自适应复杂题仍只使用 RADIO_MSG。
3. LAP_REVIEW 按 `originalMode` 更新掌握状态。
4. Controller 初始化和每次答题后，根据 ProgressTracker 当前 mastered 数校准 GameState 汇总。
5. 增加真实 Controller + QuizView + localStorage 刷新恢复集成测试。

**预防措施**:
1. ✅ UI 的默认选中样式不得反向覆盖业务层默认配置。
2. ✅ 状态机测试必须证明目标状态在真实 UI 调用链中可达。
3. ✅ 持久化测试必须重建真实对象模拟刷新，并核对派生汇总。
4. ✅ 掌握能力分类和默认出题比例必须使用不同配置。

**相关文件**:
- `views/quiz-view.js`
- `learning/learning-controller.js`
- `learning/progress-tracker.js`
- `learning/adaptive-selector.js`
- `config/reward-policy.js`
- `tests/mastery-persistence.test.js`

---

### #017 - 重复答题事件可能被记到下一题
**发现时间**: 2026-09-04
**问题类型**: 幂等性缺陷
**严重程度**: 高

**问题描述**:
Controller 保存一题答案后立即通过答案数量推进当前索引。迟到或重复的 UI 事件如果再次调用相同接口，可能被当作下一题答案并再次发币。

**原因分析**:
业务接口只接收选项索引，无法确认事件对应的是哪一道已展示题目；SessionManager 也未拒绝重复或乱序的 `questionIndex`。

**解决方案**:
1. UI 提交时携带实际渲染的题目对象，Controller 拒绝与当前题不一致的迟到事件。
2. SessionManager 仅接受预期顺序且尚未保存的 questionIndex。
3. 保留 Controller 旧单参数调用，避免破坏既有非 UI 调用方。

**预防措施**:
1. ✅ 会引发资源变化的 UI 事件必须携带稳定业务上下文，不能只携带按钮索引。
2. ✅ 幂等保护同时放在 UI、Controller 和持久化会话边界。
3. ✅ 测试必须核对重复提交后的答案数量和奖励余额，而不只检查返回值。

**相关文件**:
- `views/quiz-view.js`
- `learning/learning-controller.js`
- `learning/quiz-session.js`
- `tests/mastery-persistence.test.js`

---

### #018 - 单文件追加式 OCR 会在中断续跑时产生跨页串写
**发现时间**: 2026-09-05
**问题类型**: 数据处理缺陷
**严重程度**: 高

**问题描述**:
长时间 OCR 分批续跑时，多次向同一个文本文件追加，造成重复页和个别页面混入其他页文本，词条顺序和归属随之错误。

**原因分析**:
中间结果以整份文档为写入单位，没有页面级原子边界；中断后只能按最后日志猜测续跑位置，也无法可靠区分重复页和串页。

**解决方案**:
1. 每页 OCR 独立写入 `page-NNN.txt`，已存在页面自动跳过。
2. 合并脚本强制校验 359 页连续、非空且无 `OCR_ERROR`。
3. 解析器仅消费按页码确定性重建的完整主文件。

**预防措施**:
1. ✅ 长文档 OCR 必须以页面为最小可恢复单元。
2. ✅ 合并前必须校验缺页、空页、错误页和重复页。
3. ✅ 词条解析应保留来源页码并执行字母顺序审计。

**相关文件**:
- `scripts/ocr-2025-handbook.py`
- `scripts/merge-2025-handbook-ocr.py`
- `scripts/parse-2025-handbook-ocr.py`

---

### #019 - OCR 词组英文粘连且部分词条缺英文释义
**发现时间**: 2026-09-05
**问题类型**: 数据处理缺陷
**严重程度**: 高

**问题描述**:
人工抽样发现部分词组搭配丢失英文空格（例如 `getstuckin`），并有 175 个运行时词条缺少英文释义。

**原因分析**:
OCR 规范化阶段只压缩了已有空白，没有恢复被 OCR 吞掉的词边界；运行时构建器只继承旧词库英文释义，对新增词没有补充来源。

**解决方案**:
1. 使用 PDF 文本层和确定性词元分割恢复词组英文空格。
2. 新增独立、可审计的英文释义补充表，并在构建时填充缺失释义。
3. 严格校验英文释义非空，并对典型粘连模式增加回归测试。

**预防措施**:
1. ✅ 词组数据生成后必须扫描可完整分词的连续英文串。
2. ✅ 运行时词库必须校验 `meaning_en` 非空。
3. ✅ 数据问题应修复生成管线，禁止只手改最终 JSON。

**相关文件**:
- `scripts/normalize-2025-handbook-data.py`
- `scripts/build-2025-runtime-wordset.py`
- `data/sources/2025-handbook-english-definitions.json`
- `tests/wordset-data.test.js`

---

### #020 - 3D赛道渲染与碰撞几何不一致
**发现时间**: 2026-09-19
**问题类型**: 业务逻辑缺陷 | 性能问题 | UI/UX问题
**严重程度**: 高

**问题描述**:
上海3D赛道使用独立旧路线和插值算法，固定长度护栏在弯道突出、断裂或重叠；碰撞仍按另一套中心线计算，因此可穿过可见护栏。撞边逻辑还会把车头旋转180度并暂时锁定操控。

**原因分析**:
1. 2D、3D渲染和3D碰撞各自维护路线或曲线算法。
2. 每个采样点创建独立固定尺寸护栏，弯道无法连续贴合边缘且产生大量绘制对象。
3. 碰撞反馈使用反向速度和车头翻转，而不是分解移动向量。

**解决方案**:
1. 上海2D/3D共享80点路线、90px宽度、3000×1900世界尺寸和向心Catmull-Rom中心线。
2. 护栏按相邻边缘点实际长度生成，并合并为左右各一个实例化批次。
3. 碰撞仅移除越界方向分量，保留沿赛道滑行、方向盘输入和正向速度。
4. 旧20点路线归档，便于审计和回退。

**预防措施**:
1. ✅ 可见路面、护栏、碰撞、进度和AI必须共享同一几何来源。
2. ✅ 弯道护栏必须按边缘线段生成，不得使用固定长度方块近似。
3. ✅ 碰撞测试必须验证车身净空、擦边不掉头和起跑阵列不越界。
4. ✅ 高密度重复模型必须限制绘制批次数量。

**相关文件**:
- `config/track-registry.js`
- `3d/rendering/track-builder.js`
- `3d/core/track-3d.js`
- `3d/core/car-3d.js`
- `tests/3d/`

---

### #021 - 3D内侧护栏自交与圈速误判
**发现时间**: 2026-09-19
**问题类型**: 业务逻辑缺陷 | UI/UX问题
**严重程度**: 高

**问题描述**:
上海3D急弯的内侧偏移边界会折返或与另一侧边界交叉，生成横跨路面的护栏。3D圈速同时由基础Car和RaceSession两套逻辑更新，邻近赛道路段还可能让进度跳变，产生约1毫秒的错误最佳圈速。

**原因分析**:
1. 当弯道半径小于半条路宽时，固定法线偏移曲线会出现几何自交。
2. 护栏生成器未过滤折返、过长及非相邻边界交叉线段。
3. 3D模式沿用了基础Car的起终点判断，同时又由RaceSession累计圈数，存在双重权威数据源。

**解决方案**:
1. 使用空间分区检测护栏边界交叉，过滤交叉点及邻近过渡线段。
2. RaceSession成为3D圈数和圈速的唯一权威来源，并拒绝不合理的单帧进度跳跃。
3. 3D HUD显示当前圈数、已完成各圈圈速及有效最佳圈速。

**预防措施**:
1. ✅ 宽赛道急弯必须验证偏移边界自交，不能只验证中心线。
2. ✅ 圈数和圈速只能由一个系统更新。
3. ✅ 小于1秒及由大幅进度跳跃产生的圈速不得进入最佳成绩。

**相关文件**:
- `3d/rendering/track-builder.js`
- `3d/runtime/race-session-3d.js`
- `ui/hud-3d/top-bar.js`
- `tests/3d/track-builder.test.js`
- `tests/3d/race-session-3d.test.js`

---

### #029 - 发音自动播放可能泄露反向题答案并在重复渲染时叠音
**发现时间**: 2026-10-24
**问题类型**: 业务逻辑缺陷 | UI/UX问题
**严重程度**: 高

**问题描述**:
为单词增加自动发音时，如果只按“当前词”统一处理，中文选英文和语境填空会在作答前读出答案；页面因答题反馈或状态事件重复渲染时，也可能反复播放同一音频。

**原因分析**:
1. 发音资格取决于题目方向和展示阶段，不能仅取决于词条是否有音频。
2. 浏览器音频播放是界面副作用，必须与任务的稳定标识绑定并管理生命周期。

**解决方案**:
1. 只在新词介绍、学习卡和英文选中文题展示音标及发音入口；反向题和语境题作答前完全隐藏。
2. 使用 `任务ID:展示场景` 作为自动播放去重键，手动点击不去重。
3. 使用单一 `PronunciationPlayer` 管理当前音频，切题和卸载学习页时停止播放。
4. 播放错误只记录，不参与答题、奖励或学习状态判断。

**预防措施**:
1. ✅ 新增任何提示信息前，逐题型检查是否直接或间接泄露答案。
2. ✅ 自动播放等界面副作用必须具有稳定去重键和明确的停止时机。
3. ✅ 发音集成测试必须覆盖正向、反向、语境、重复渲染和 unmount。

**相关文件**:
- `design/pronunciation-audio.md`
- `audio/pronunciation-player.js`
- `views/learning-view.js`
- `tests/pronunciation-learning-flow.test.js`

---

### #031 - 提高每日词数时引入上限仍会把任务截断在旧目标
**发现时间**: 2026-11-15
**问题类型**: 业务规则一致性
**严重程度**: 中

**问题描述**:
每日目标从45提高到100时，如果只修改 `DAILY_WORDS`，新词15加旧词30的引入上限会让多数普通日期仍在45词后无任务，页面显示100词目标但学习者无法完成。

**原因分析**:
每日总量、新词上限和旧词上限是共同决定调度容量的配置，旧配置三者正好为45，不能只调整其中一个值。

**解决方案**:
每日上限改为100，每轮仍为10词；新词和旧词引入上限按原约1:2结构调整为30和70。奖励单价、完成奖励、装备币规则及存档结构保持不变。

**预防措施**:
1. ✅ 调整每日目标时同时验证各候选来源上限之和不少于目标。
2. ✅ 使用真实控制器完成整日任务，验证轮次数、来源构成和奖励账本。
3. ✅ 完成奖励边界同时覆盖目标前一词和目标词。

**相关文件**:
- `config/learning-route.js`
- `design/adaptive-learning-route.md`
- `tests/daily-limit-100.test.js`
- `tests/adaptive-learning-route.test.js`

---

## 统计数据

**总问题数**: 31
**待分析**: 1
**已分析**: 0
**已解决**: 30

**问题类型分布**:
- 测试设计缺陷: 3 (43%)
- 集成遗漏: 2 (29%)
- 数据迁移缺陷: 1 (14%)
- 业务逻辑缺陷: 1 (14%)

**严重程度分布**:
- 高: 3 (43%)
- 中: 2 (29%)
- 低: 1 (14%)
- N/A: 1 (14%)

---

## 问题预防检查清单

每次开发新功能时，先查阅此清单：

### 测试设计
- [ ] 测试清单对照法是否执行？
- [ ] 入口方法是否测试？
- [ ] 是否走了完整调用链？
- [ ] Alternative Scenario 是否测试？
- [ ] 所有下游调用是否验证？

### 数据迁移
- [ ] GameState 扩展是否添加默认值？
- [ ] 旧存档兼容性是否测试？
- [ ] 版本号是否更新？

### 业务逻辑
- [ ] 业务规则检查清单是否列出？
- [ ] 边界条件是否测试？
- [ ] 错误处理是否完整？

---

## 模板：新增问题

```markdown
### #NNN - 问题标题
**发现时间**: YYYY-MM-DD
**问题类型**: 测试设计缺陷 | 数据迁移缺陷 | 业务逻辑缺陷 | 性能问题 | UI/UX问题
**严重程度**: 高 | 中 | 低

**问题描述**:
（简明扼要描述问题现象）

**原因分析**:
1. （根本原因1）
2. （根本原因2）

**解决方案**:
（代码片段或步骤）

**预防措施**:
1. ✅ （具体措施1）
2. ✅ （具体措施2）

**相关文件**:
- `path/to/file.js`
- `tests/file.test.js`

**参考**:
- 相关设计文档链接
- 相关记忆文件链接
```
