# 项目规则：语音播报

在每次任务中调用 agent-voice MCP 的 `speak` 工具进行语音播报，生命周期节点包括：

1. 任务开始时 — `task_start`
2. 关键子任务完成时 — `milestone`
3. 任务全部完成时 — `task_complete`
4. 遇到错误时 — `task_error`
5. 需要用户确认时 — `need_interaction`

示例：`speak(text="开始执行任务：...", scene="task_start")`

播报文本保持简短（50 字以内），同一场景不要连续重复播报。
