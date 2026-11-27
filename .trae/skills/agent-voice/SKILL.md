---
name: "agent-voice"
description: "通过 TTS 语音播报 Agent 任务生命周期节点。在任务开始/完成/失败、需要用户交互、到达关键里程碑时调用 agent-voice MCP 的 speak 工具播报。"
---

# Agent Voice 语音播报

在以下 5 个场景调用 `agent-voice` MCP 服务的 `speak` 工具：

1. `task_start`：开始执行任务
   `speak(text="开始执行任务：<简短描述>", scene="task_start")`
2. `task_complete`：任务完成
   `speak(text="任务执行完成：<简短总结>", scene="task_complete")`
3. `task_error`：任务出错
   `speak(text="任务执行出错：<错误简述>", scene="task_error")`
4. `need_interaction`：需要用户确认
   `speak(text="需要你的确认：<问题简述>", scene="need_interaction")`
5. `milestone`：关键节点
   `speak(text="关键节点：<里程碑描述>", scene="milestone")`

## 注意事项
- 播报不阻塞，调用后立即返回
- 文本控制在 50 字以内
- 同一场景在一次对话中最多播报 1-2 次，避免高频重复
