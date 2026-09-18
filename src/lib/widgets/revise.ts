import type { BoardWidget } from '@/types'

/**
 * 「按批注修改」带进聊天的那句话。批注里带上位置与原文摘录，
 * 模型才对得上是哪一块——光说「把标题改小」它只能猜。
 */
export function revisionPrompt(widget: BoardWidget): string {
  const notes = widget.notes ?? []
  const lines = [`帮我改看板上的小组件「${widget.title}」（widgetId: ${widget.id}）。`]
  if (notes.length) {
    lines.push('我在上面留了这些批注：')
    notes.forEach((note, i) => {
      const where = note.excerpt ? `${note.target}（「${note.excerpt}」那里）` : note.target
      lines.push(`${i + 1}. 位置：${where}\n   意见：${note.text}`)
    })
  }
  return lines.join('\n')
}
