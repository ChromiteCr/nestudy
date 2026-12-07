import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ChatProvider } from '@/lib/ai/provider'
import type { Message } from '@/types'
import { summarizeForCompaction } from './compaction'

/**
 * S16b4：第二次压缩丢掉第一次的摘要。
 *
 * 回放只认最近一次压缩，所以新摘要一生效，上一份就不再送给模型。
 * 生成新摘要时不把上一份交进去，第一次压缩记下的事就整个消失了——不报错，
 * 只是模型突然忘了学生早先说过的目标学校。
 */

const message = (patch: Partial<Message> & Pick<Message, 'id' | 'role'>): Message => ({
  conversationId: 'c1',
  content: '',
  createdAt: 1,
  ...patch,
})

/** 假模型：记下每次收到的 user 内容，回一句固定的摘要 */
function recordingProvider(seen: string[]): ChatProvider {
  return {
    async *streamChat(turns) {
      for (const turn of turns) if (turn.role === 'user') seen.push(turn.content)
      yield { type: 'text', text: '合并后的摘要' }
    },
  }
}

test('第二次压缩把上一次的摘要一并交给模型', async () => {
  const first = '学生的目标是 UCL 经济，雅思还差 0.5 分。'
  const messages: Message[] = [
    message({ id: 'u1', role: 'user', content: '我想申 UCL 经济' }),
    message({ id: 'a1', role: 'assistant', content: '好的，先看看你的成绩。' }),
    message({ id: 'u2', role: 'user', content: '雅思 6.5' }),
    message({ id: 'a2', role: 'assistant', content: '还差一点。' }),
    message({
      id: 's1',
      role: 'system',
      content: first,
      compaction: { firstKeptMessageId: 'u2', droppedCount: 2, beforeTokens: 40 },
    }),
    message({ id: 'u3', role: 'user', content: '再加 KCL' }),
    message({ id: 'a3', role: 'assistant', content: '两所学校的要求我逐条对一下。'.repeat(20) }),
    message({ id: 'u4', role: 'user', content: '好' }),
    message({ id: 'a4', role: 'assistant', content: '好的。' }),
  ]

  const seen: string[] = []
  const outcome = await summarizeForCompaction(recordingProvider(seen), messages, { keepRecentTokens: 50 })

  assert.equal(outcome?.plan.firstKeptMessageId, 'u4')
  assert.equal(seen.length, 1)
  const input = seen[0]
  // 上一份摘要在里面，而且排在这次要压掉的对话前面
  assert.ok(input.includes(first))
  assert.ok(input.includes('用户：再加 KCL'))
  assert.ok(input.indexOf(first) < input.indexOf('用户：再加 KCL'))
})
