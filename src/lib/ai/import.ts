import { isoToday } from '@/lib/db/dates'
import { parseEventsArgs, proposeEventsCapability } from '@/lib/capabilities/core/proposals'
import { resolveProvider, type ToolCallRequest } from '@/lib/ai'
import { useSettingsStore } from '@/stores/settingsStore'
import type { ProposedGrowthEvent } from '@/types'

/**
 * 独立的一次性解析（导入弹窗用）：只让模型调 propose_events，不走聊天历史。
 *
 * 和聊天走同一条通道（`resolveProvider`）。以前这里自己 new 一个 OpenAI 客户端、
 * 先查 apiKey，用免费额度的人一点就是「请先填写 API Key」——那条通道根本不要 Key。
 * 没登录时报的是 `resolveProvider` 自己那句「要先登录」。
 */
export async function parseImportText(text: string): Promise<ProposedGrowthEvent[]> {
  const { modelConfig } = useSettingsStore.getState()
  if (modelConfig.tier === 'custom' && !modelConfig.apiKey) throw new Error('请先在设置中填写 API Key')

  const provider = resolveProvider(modelConfig, 'chat')
  const tool = proposeEventsCapability.schema

  // 注：思考模式模型（如 deepseek 推理系列）不支持强制 tool_choice，只能靠强指令
  const stream = provider.streamChat(
    [
      {
        role: 'system',
        content: `你是日程解析器。今天是 ${isoToday()}。从用户粘贴的通知/邮件/安排文字中提取事项：考试、截止日期、需要做的行动项都是短期事项（kind="short"），会持续一段时间的活动/项目是长期事项（kind="long"）。必须调用 propose_events 工具返回结果，不要用文字回答。相对日期（如"下周五"）按今天推算为 YYYY-MM-DD。没有明确日期的条目不要编造日期，直接省略。`,
      },
      { role: 'user', content: text },
    ],
    { tools: [tool] },
  )

  const calls: ToolCallRequest[] = []
  for await (const event of stream) {
    if (event.type === 'tool_calls') calls.push(...event.calls)
  }

  const call = calls.find((c) => c.name === tool.name)
  if (!call) throw new Error('解析失败：模型未返回结构化结果，请重试')
  return parseEventsArgs(call.arguments)
}
