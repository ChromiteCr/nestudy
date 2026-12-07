import { readsSkillsAsData, type LoadedSkill } from '@/lib/skills/types'
import type { Message } from '@/types'
import { selectContextMessages } from './context'

/**
 * 会话的 skill 状态从历史里还原。
 *
 * 这个文件**只放纯逻辑**，查 skill 的 `lookup` 由调用方传进来：`@/lib/skills` 的入口
 * 在顶层读 `import.meta.env`，`@/lib/capabilities` 一路引到写库的模块，
 * 两者在 node 里一 import 就崩。拆出来，这套判定才能直接拿来测。
 */

/** read_skill 结果的尾行标记，执行器靠它认出「这一次读进来的是哪个 skill」 */
export const SKILL_LOADED_MARKER = '@@skill-loaded:'

/**
 * 标记后面的 skill 名。
 *
 * 当资料读的那种结果，标记后面还缀着一段说明，取出来的「名字」对不上任何 skill——
 * 这正是想要的：查资料不算换 skill，刷新之后也不该被当成换过。
 */
export function skillNameFromResult(result: string): string | undefined {
  const at = result.lastIndexOf(SKILL_LOADED_MARKER)
  if (at === -1) return undefined
  return result.slice(at + SKILL_LOADED_MARKER.length).trim() || undefined
}

export type SkillLookup = (name: string) => LoadedSkill | undefined

export interface RestoredSkills {
  /** 激活过、没被退出的 skill，按最近一次激活排序；最后一个是当前生效的 */
  active: LoadedSkill[]
  /** 每个激活过的 skill，带着它完整定义的那几条结果：激活时那一条，加上之后的重读 */
  definitions: Map<string, string[]>
}

/**
 * 从一串 read_skill 结果里认出激活过哪些 skill。
 *
 * 与执行器（`runAgentLoop`）逐条同一套判定，两处必须一致，否则刷新一次能力面就变了：
 * - 读的就是当前这个：重读定义（多半是压缩把它挤出了上下文），什么都不变
 * - 当前 skill 声明了 `read_skill`：这次读取算查资料，不算换 skill
 * - 其余：激活它；以前用过的，就是切回去，挪到最后
 *
 * `exited` 是用户手动退出的。退出之后它不再是「当前的」，此后的读取不按它判
 */
export function restoreSkills(
  results: { id: string; content: string }[],
  lookup: SkillLookup,
  exited: readonly string[] = [],
): RestoredSkills {
  const order: LoadedSkill[] = []
  const definitions = new Map<string, string[]>()
  const live = () => order.filter((s) => !exited.includes(s.manifest.name))

  for (const result of results) {
    const name = skillNameFromResult(result.content)
    const skill = name ? lookup(name) : undefined
    if (!skill) continue
    const key = skill.manifest.name
    const current = live().at(-1)

    if (current?.manifest.name === key) {
      definitions.get(key)?.push(result.id)
      continue
    }
    if (current && readsSkillsAsData(current.manifest)) continue

    const at = order.findIndex((s) => s.manifest.name === key)
    if (at !== -1) order.splice(at, 1)
    order.push(skill)
    definitions.set(key, [...(definitions.get(key) ?? []), result.id])
  }

  return { active: live(), definitions }
}

export interface SkillContext {
  /** 同 {@link RestoredSkills.active}：最后一个是当前的 */
  active: LoadedSkill[]
  /** 当前 skill 定义所在的那几条结果：回放时原样保留，不截断 */
  keepWhole: Set<string>
  /** 当前 skill 的定义还在不在要回放的那一段里。被压缩挤出去了，就得让模型重读 */
  definitionInContext: boolean
}

/**
 * 从**全部持久消息**算这次会话按哪个 skill 走，而不是从回放用的轮次算。
 *
 * 回放会把旧的工具结果截到 4000 字，而标记在 read_skill 结果的末尾：
 * 定义一长，标记就被截掉，skill 从第二条消息起悄悄失效。
 * 已被压缩掉的消息也算——压缩只改变每轮送给模型的那一份，不改变会话在按哪个 skill 走。
 */
export function skillContext(messages: Message[], lookup: SkillLookup, exited: string[] = []): SkillContext {
  const reads = messages
    .filter((m) => m.role === 'tool' && m.toolName === 'read_skill')
    .map((m) => ({ id: m.id, content: m.content }))
  const { active, definitions } = restoreSkills(reads, lookup, exited)

  // 只有当前那个的定义整份回放。别的 skill 的定义留着整份只是占地方，
  // 要切回去时系统提示会让模型再读一次
  const current = active.at(-1)
  const keepWhole = new Set(current ? (definitions.get(current.manifest.name) ?? []) : [])

  const kept = new Set(selectContextMessages(messages).kept.map((m) => m.id))
  const definitionInContext = !current || [...keepWhole].some((id) => kept.has(id))

  return { active, keepWhole, definitionInContext }
}
