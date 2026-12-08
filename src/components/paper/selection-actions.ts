import { createElement, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { StateEffect, StateField, type EditorState, type Extension } from '@codemirror/state'
import { Decoration, EditorView, showTooltip, type DecorationSet, type Tooltip, type TooltipView } from '@codemirror/view'
import { MessageSquareQuote } from 'lucide-react'

/**
 * 编辑器里两样跟选区有关的东西。
 *
 * 一、选中一段之后浮在上面的「写批注」按钮。nes modeling 这里还有一排 AI 的按钮（加入对话、改写、翻译……），
 * 学栖不带论文 AI（S17d），只留批注：**只读的成员和审阅的老师也有**——给稿子写意见正是他们要做的事。
 * 按钮用 React 画，图标和应用里其余地方是同一套；挂在 CodeMirror 的浮层里，跟着选区走、滚动时跟着挪。
 *
 * 二、跳过去之后把那一段闪两秒（点了在线名单里的人、点了一条批注、一键加了中文）：可能落在屏幕外面、
 * 落在刚切过去的文件里，不闪一下，人不知道是哪儿。
 */

function CommentButton({ onComment }: { onComment: () => void }) {
  // 按下时不交给编辑器：否则点按钮的那一下会先把选区点没
  const keep = (event: MouseEvent) => event.preventDefault()
  return createElement(
    'button',
    {
      type: 'button',
      title: '写批注',
      'aria-label': '写批注',
      onMouseDown: keep,
      onClick: onComment,
      className:
        'grid h-7 shrink-0 place-items-center rounded-lg border bg-popover px-1.5 text-amber-600 shadow-md hover:bg-accent dark:text-amber-400',
    },
    createElement(MessageSquareQuote, { className: 'size-3.5' }),
  )
}

export function commentAction(onComment: () => void): Extension {
  // create 只造一次：CodeMirror 按 create 认「还是不是同一个浮层」，选区每动一下都换一个函数的话，按钮会跟着闪
  const create = (): TooltipView => {
    const dom = document.createElement('div')
    dom.className = 'cm-selection-actions'
    const root = createRoot(dom)
    // 同步画完再交给 CodeMirror：它量浮层的尺寸来定位置，量到一个还空着的 div 会把按钮摆歪
    flushSync(() => root.render(createElement(CommentButton, { onComment })))
    return {
      dom,
      // 浮层可能在 React 提交的过程中被拆（编辑器跟着组件卸载）：那时同步卸载会被 React 拒绝，挪到下一个微任务
      destroy: () => queueMicrotask(() => root.unmount()),
    }
  }
  const tooltipsFor = (state: EditorState): readonly Tooltip[] => {
    const range = state.selection.main
    return range.empty ? [] : [{ pos: range.from, above: true, arrow: false, create }]
  }
  const field = StateField.define<readonly Tooltip[]>({
    create: tooltipsFor,
    update: (tooltips, tr) => (tr.docChanged || tr.selection ? tooltipsFor(tr.state) : tooltips),
    provide: (f) => showTooltip.computeN([f], (state) => state.field(f)),
  })
  return [field, actionsTheme]
}

const flash = StateEffect.define<{ from: number; to: number } | null>()
const revealedMark = Decoration.mark({ class: 'cm-revealed' })

const flashField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (decorations, tr) => {
    let next = decorations.map(tr.changes)
    for (const effect of tr.effects) {
      if (!effect.is(flash)) continue
      const range = effect.value
      next = range && range.to > range.from ? Decoration.set([revealedMark.range(range.from, range.to)]) : Decoration.none
    }
    return next
  },
  provide: (f) => EditorView.decorations.from(f),
})

/** 闪的那一段的底色。只读的编辑器也挂着：闪一下不改文档 */
export const replacedFlash: Extension = [
  flashField,
  EditorView.baseTheme({ '.cm-revealed': { backgroundColor: 'rgb(250 204 21 / 0.35)' } }),
]

/** 光标放到那一段开头、滚过去、闪两秒。光标一放下选区就没了，上面的按钮也跟着收起 */
export function revealReplaced(view: EditorView, from: number, to: number): void {
  const end = Math.min(to, view.state.doc.length)
  view.dispatch({
    selection: { anchor: Math.min(from, end) },
    effects: [flash.of({ from, to: end }), EditorView.scrollIntoView(from, { y: 'center' })],
  })
  setTimeout(() => {
    // 两秒里编辑器可能已经关了（切了文件）：关掉的就不管了
    if (view.dom.isConnected) view.dispatch({ effects: flash.of(null) })
  }, 2000)
}

// 浮层本身不画边框和底色：按钮自己有，外面再套一层框就不是那个形状了
const actionsTheme = EditorView.baseTheme({
  '.cm-tooltip.cm-selection-actions': {
    border: 'none',
    backgroundColor: 'transparent',
    padding: '2px',
  },
})
