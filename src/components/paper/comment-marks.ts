import { StateEffect, StateField, type Extension } from '@codemirror/state'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'

/**
 * 正文里被批注过的那几段的底色（M6f）。
 *
 * 位置不是这里算的：批注存的是 Yjs 相对位置，解开要协同文档，PaperEditor 每隔一会儿解一遍、
 * 用 setCommentMarks 把绝对位置送进来。两次之间照样跟着改动走（decorations.map），
 * 不然打一个字，高亮就和文字错开半行，要等下一轮才对上。
 */

export interface CommentRange {
  id: string
  from: number
  to: number
  resolved: boolean
}

export const setCommentMarks = StateEffect.define<CommentRange[]>()

const pending = (id: string) => Decoration.mark({ class: 'cm-comment', attributes: { 'data-comment': id } })
const resolved = (id: string) =>
  Decoration.mark({ class: 'cm-comment cm-comment-done', attributes: { 'data-comment': id } })

const field = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (decorations, tr) => {
    let next = decorations.map(tr.changes)
    for (const effect of tr.effects) {
      if (!effect.is(setCommentMarks)) continue
      next = Decoration.set(
        effect.value
          .filter((range) => range.to > range.from)
          .map((range) => (range.resolved ? resolved(range.id) : pending(range.id)).range(range.from, range.to)),
        true,
      )
    }
    return next
  },
  provide: (f) => EditorView.decorations.from(f),
})

/** 点正文里被批注的那一段，批注栏跳到那一条。不拦这一下：光标照常落下去 */
export function commentMarks(onPick: (id: string) => void): Extension {
  return [
    field,
    EditorView.domEventHandlers({
      mousedown: (event) => {
        const target = event.target as HTMLElement | null
        const hit = target?.closest?.('[data-comment]') as HTMLElement | null
        const id = hit?.dataset.comment
        if (id) onPick(id)
        return false
      },
    }),
    commentTheme,
  ]
}

// 已解决的只留一道虚线：它还在，但不该再抢注意力
const commentTheme = EditorView.baseTheme({
  '.cm-comment': {
    backgroundColor: 'rgb(251 191 36 / 0.22)',
    borderBottom: '1.5px solid rgb(245 158 11 / 0.8)',
    cursor: 'pointer',
  },
  '.cm-comment-done': {
    backgroundColor: 'transparent',
    borderBottom: '1px dashed rgb(148 163 184 / 0.8)',
  },
})
