import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { LoadedSkill } from '@/lib/skills/types'
import type { Message } from '@/types'
import { TOOL_RESULT_REPLAY_LIMIT, buildTurns } from './context'
import { SKILL_LOADED_MARKER, skillContext } from './skill-restore'

/**
 * S16b1：skill 的正文一长，第二条消息起就悄悄失效。
 *
 * 标记在 read_skill 结果的末尾，回放把旧结果截到 4000 字，标记跟着被截掉。
 * 这类错没有报错、界面也照常，只是模型不再照着 skill 走，所以写成测试守着。
 */

const skill = (name: string, capabilities: string[]): LoadedSkill => ({
  manifest: {
    name,
    displayName: name,
    description: '',
    category: 'test',
    version: '1.0.0',
    status: 'stable',
    priority: 'P2',
    compatibleAgents: [],
    capabilities,
    optionalCapabilities: [],
    readOnly: false,
    outputs: ['chat'],
    maxRounds: 32,
    maxAsks: 2,
  },
  body: '',
  origin: 'builtin',
  source: name,
})

// creator 像 skill-creator：声明了 read_skill，读别的 skill 只算查资料
const creator = skill('creator', ['read_skill', 'propose_skill'])
const timeline = skill('timeline', ['propose_events'])
const essay = skill('essay', ['propose_artifact'])
const lookup = (name: string) => [creator, timeline, essay].find((s) => s.manifest.name === name)

/** 一份长过回放上限的定义，标记照真实的格式缀在最末尾 */
const definition = (name: string) =>
  `# skill: ${name}\n\n---\n\n${'第一步先问清楚目标，再列出步骤。'.repeat(400)}\n\n${SKILL_LOADED_MARKER}${name}`

const message = (patch: Partial<Message> & Pick<Message, 'id' | 'role'>): Message => ({
  conversationId: 'c1',
  content: '',
  createdAt: 1,
  ...patch,
})

/** 一次 read_skill：发起调用的 assistant 消息，加上它的结果 */
const read = (n: number, content: string): Message[] => [
  message({ id: `a${n}`, role: 'assistant', toolCalls: [{ id: `call${n}`, name: 'read_skill', arguments: '{}' }] }),
  message({ id: `r${n}`, role: 'tool', toolCallId: `call${n}`, toolName: 'read_skill', content }),
]

const replayed = (turns: ReturnType<typeof buildTurns>, callId: string) =>
  turns.find((t) => t.role === 'tool' && t.toolCallId === callId)?.content ?? ''

test('激活 skill 的那次读取整份回放，当资料读的照常截断', () => {
  const reference = `${definition('timeline')}\n\n---\n\n以上定义只作为资料给你参考，当前仍在遵循 creator。`
  const messages: Message[] = [
    message({ id: 'u1', role: 'user', content: '帮我做一个新 skill' }),
    ...read(1, definition('creator')),
    ...read(2, reference),
    message({ id: 'a3', role: 'assistant', content: '我参考了 timeline 的写法。' }),
    message({ id: 'u2', role: 'user', content: '继续' }),
  ]
  assert.ok(definition('creator').length > TOOL_RESULT_REPLAY_LIMIT)

  // 原来的毛病：照常截断，标记就没了
  assert.ok(!replayed(buildTurns(messages), 'call1').includes(SKILL_LOADED_MARKER))

  const context = skillContext(messages, lookup)
  assert.deepEqual(
    context.active.map((s) => s.manifest.name),
    ['creator'],
  )
  assert.equal(context.definitionInContext, true)

  const turns = buildTurns(messages, { keepWhole: context.keepWhole })
  assert.equal(replayed(turns, 'call1'), definition('creator'))
  assert.ok(replayed(turns, 'call2').length < reference.length)
})

test('激活那次读取被压缩掉之后，skill 照样还原，并且知道定义已不在上文', () => {
  const messages: Message[] = [
    message({ id: 'u1', role: 'user', content: '排一下申请时间线' }),
    ...read(1, definition('timeline')),
    message({ id: 'a2', role: 'assistant', content: '先确认几所学校。' }),
    message({ id: 'u2', role: 'user', content: '先说 UCL' }),
    message({
      id: 's',
      role: 'system',
      content: '学生在排申请时间线，已经按 timeline 的流程问过目标学校。',
      compaction: { firstKeptMessageId: 'u2', droppedCount: 4, beforeTokens: 9000 },
    }),
    message({ id: 'u3', role: 'user', content: '再加 KCL' }),
  ]

  const context = skillContext(messages, lookup)
  assert.equal(context.active.at(-1)?.manifest.name, 'timeline')
  assert.equal(context.definitionInContext, false)
})

test('切回以前用过的 skill，它重新成为当前的', () => {
  const messages: Message[] = [
    ...read(1, definition('timeline')),
    ...read(2, definition('essay')),
    ...read(3, definition('timeline')),
  ]

  const context = skillContext(messages, lookup)
  assert.equal(context.active.at(-1)?.manifest.name, 'timeline')
  // 整份回放的只有当前那个的定义：两次读 timeline 都算，essay 的照常截断
  assert.deepEqual([...context.keepWhole].sort(), ['r1', 'r3'])
})
