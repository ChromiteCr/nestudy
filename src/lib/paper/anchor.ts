import * as Y from 'yjs'

/**
 * 选区怎么钉在协同文档里，以及替换前的那道闸门（M6d）。
 *
 * 学生点按钮到点「替换」之间可能隔了几分钟，这期间队友一直在打字。用下标记位置，前面多一个字就错一位，
 * 替换会落到别人刚写的句子上。所以记 Yjs 的相对位置：起点贴着选区的第一个字（assoc ≥ 0），
 * 终点贴着最后一个字（assoc < 0）。紧挨着选区前后插进来的字因此落在选区外面，只有改到选区里面的字才会让它对不上。
 *
 * **替换前逐字比对**：解出来的这一段必须和登记时一模一样。改了这一段（哪怕一个字）就不替换：
 * AI 是照着改之前的样子写的，盖上去等于悄悄抹掉那次改动。改了别处不影响。
 */

type RelativePosition = ReturnType<typeof Y.createRelativePositionFromTypeIndex>
type AbsolutePosition = ReturnType<typeof Y.createAbsolutePositionFromRelativePosition>

/** 钉住的一段：两头各一个 Yjs 相对位置，base64。随消息存进本机，刷新之后照样解得出 */
export interface AnchoredRange {
  /** 起点，贴着选区的第一个字 */
  from: string
  /** 终点，贴着选区的最后一个字 */
  to: string
}

export function anchorRange(ytext: Y.Text, from: number, to: number): AnchoredRange {
  return {
    from: encode(Y.createRelativePositionFromTypeIndex(ytext, from, 0)),
    to: encode(Y.createRelativePositionFromTypeIndex(ytext, to, -1)),
  }
}

/** missing：那几个字这份文档里没有（全删了、还没同步过来、不是同一份文档）；changed：还在，但被改过 */
export type ResolvedRange = { ok: true; from: number; to: number } | { ok: false; reason: 'missing' | 'changed' }

export function resolveRange(ytext: Y.Text, range: AnchoredRange, expected: string): ResolvedRange {
  const doc = ytext.doc
  if (!doc) return { ok: false, reason: 'missing' }
  let from: AbsolutePosition
  let to: AbsolutePosition
  try {
    from = Y.createAbsolutePositionFromRelativePosition(decode(range.from), doc)
    to = Y.createAbsolutePositionFromRelativePosition(decode(range.to), doc)
  } catch {
    return { ok: false, reason: 'missing' }
  }
  if (!from || !to || from.type !== ytext || to.type !== ytext) return { ok: false, reason: 'missing' }
  // 两头挨到一起了：选中的字全被删了
  if (to.index <= from.index) return { ok: false, reason: 'missing' }
  const current = ytext.toString().slice(from.index, to.index)
  return current === expected ? { ok: true, from: from.index, to: to.index } : { ok: false, reason: 'changed' }
}

/**
 * 解出这一段现在在哪儿，**不比对原文**（M6f，批注用）。
 *
 * 和 resolveRange 的分别就在这里：改写卡要求这一段和登记时逐字相同，改过一个字就不替换——它要盖掉这段。
 * 批注不盖任何东西，它只是钉在这段话上；队友把这段改了，批注照样该跟着这段走（Word 的批注也是这样）。
 * 只有两头解不出来、或者缩到一起（这段被删光了），才算这条批注没有依附了。
 */
export function locateRange(ytext: Y.Text, range: AnchoredRange): { from: number; to: number } | null {
  const doc = ytext.doc
  if (!doc) return null
  try {
    const from = Y.createAbsolutePositionFromRelativePosition(decode(range.from), doc)
    const to = Y.createAbsolutePositionFromRelativePosition(decode(range.to), doc)
    if (!from || !to || from.type !== ytext || to.type !== ytext) return null
    return to.index <= from.index ? null : { from: from.index, to: to.index }
  } catch {
    return null
  }
}

const isHigh = (code: number) => code >= 0xd800 && code <= 0xdbff
const isLow = (code: number) => code >= 0xdc00 && code <= 0xdfff

/**
 * 把 [from, to) 换成 next，返回新文字所在的区间。
 *
 * 只动公共前缀和公共后缀之间的那一截：润色往往只改了几个词，停在这一段里的光标不跳。
 * 边界不落在代理对中间：Yjs 拆开一个代理对会把两半换成 U+FFFD（和服务端 paper-doc.ts 的 replaceText 同一个坑）。
 * 事务不带 origin：编辑器的撤销管理器认 null，学生按 Ctrl+Z 就能撤回这一次替换
 */
export function replaceRange(ytext: Y.Text, from: number, to: number, next: string): { from: number; to: number } {
  const current = ytext.toString().slice(from, to)
  const shorter = Math.min(current.length, next.length)
  let start = 0
  while (start < shorter && current.charCodeAt(start) === next.charCodeAt(start)) start++
  if (start > 0 && isHigh(current.charCodeAt(start - 1))) start--
  let end = 0
  while (
    end < shorter - start &&
    current.charCodeAt(current.length - 1 - end) === next.charCodeAt(next.length - 1 - end)
  ) {
    end++
  }
  if (end > 0 && isLow(current.charCodeAt(current.length - end))) end--
  const removed = current.length - start - end
  const inserted = next.slice(start, next.length - end)
  const apply = () => {
    if (removed > 0) ytext.delete(from + start, removed)
    if (inserted) ytext.insert(from + start, inserted)
  }
  if (ytext.doc) ytext.doc.transact(apply)
  else apply()
  return { from, to: from + next.length }
}

function encode(position: RelativePosition): string {
  let binary = ''
  for (const byte of Y.encodeRelativePosition(position)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function decode(text: string): RelativePosition {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return Y.decodeRelativePosition(bytes)
}
