import type { Extension } from '@codemirror/state'
import { EditorView, gutter, GutterMarker, showPanel, type Panel, type ViewUpdate } from '@codemirror/view'
import { lineAuthor, lineCounts, type BlameRun } from '@/lib/paper/blame'

/**
 * 逐行作者画成什么样。
 *
 * M6f 只有一道细竖条，颜色就是写下这一行的人（和他光标、在线名单上的颜色是同一个），名字要鼠标停上去才看得到——
 * 条是清楚的，可「这个颜色是谁」得靠猜。M6g 补了两样：
 * - **一段的第一行写上名字。** 连着几行是同一个人的，只在第一行写，和 IDE 里的 blame 一个样子；竖条照旧每行都画
 * - **编辑器顶上一条图例**：颜色、名字、各算几行，一眼对上号
 *
 * 一行算谁的按字数（lib/paper/blame.ts 的 lineAuthor）。字最多的是查不到人的老字、但有人改过的，画一道淡的竖条。
 * 一个字都查不到人的行不画——留着空位，不要写「未知」：这个功能上线前的论文整篇都查不到，满屏的「未知」只是噪音；
 * 图例里用一句话交代这些行
 */

export interface BlameSource {
  runs: () => BlameRun[]
  nameOf: (userId: string) => string
  colorOf: (userId: string) => string
  /** 自己的 id：图例里标一个「（你）」 */
  self: string
}

class BlameMarker extends GutterMarker {
  readonly user: string | null
  /** 这一段的第一行才写名字 */
  readonly name: string | null
  readonly color: string
  readonly faint: boolean
  readonly label: string

  constructor(user: string | null, name: string | null, color: string, faint: boolean, label: string) {
    super()
    this.user = user
    this.name = name
    this.color = color
    this.faint = faint
    this.label = label
  }

  // 长得一样就不重画：滚动时不会每帧新建一堆 DOM
  eq(other: BlameMarker): boolean {
    return (
      other.user === this.user &&
      other.name === this.name &&
      other.color === this.color &&
      other.faint === this.faint &&
      other.label === this.label
    )
  }

  toDOM(): HTMLElement {
    const row = document.createElement('span')
    row.className = 'cm-blame-row'
    row.title = this.label
    const name = document.createElement('span')
    name.className = 'cm-blame-name'
    if (this.name) {
      name.textContent = this.name
      name.style.color = this.color
    }
    const bar = document.createElement('span')
    bar.className = this.faint ? 'cm-blame-bar cm-blame-faint' : 'cm-blame-bar'
    bar.style.backgroundColor = this.color
    row.append(name, bar)
    return row
  }
}

const NOBODY = '没有记录是谁写的（模板自带、导入的，或者这个功能上线前就在了）'

/** 这一行画成什么样，和「上一行算谁的」比较决定写不写名字 */
function markerFor(source: BlameSource, view: EditorView, from: number, to: number): BlameMarker {
  const runs = source.runs()
  const { user, others } = lineAuthor(runs, from, to)
  const doc = view.state.doc
  const number = doc.lineAt(from).number
  const prev = number > 1 ? doc.line(number - 1) : null
  const first = !prev || lineAuthor(runs, prev.from, prev.to).user !== user
  const also = others.map(source.nameOf).join('、')

  if (user) {
    const name = source.nameOf(user)
    return new BlameMarker(user, first ? name : null, source.colorOf(user), false, also ? `${name}写的，${also}也改过` : `${name}写的`)
  }
  if (others.length > 0) {
    // 老字为主、有人改过：淡淡一道，颜色随改得最多的那个人
    return new BlameMarker(null, null, source.colorOf(others[0]!), true, `大部分是原来就有的字，${also}改过`)
  }
  return new BlameMarker(null, null, 'transparent', false, NOBODY)
}

export function blameGutter(source: BlameSource): Extension {
  return [
    gutter({
      class: 'cm-blame',
      lineMarker: (view, line) => markerFor(source, view, line.from, line.to),
      // 内容变了、对照表里多了一个人，都会换样子。真正省事的是上面那个 eq
      lineMarkerChange: () => true,
    }),
    showPanel.of((view) => legendPanel(view, source)),
    blameTheme,
  ]
}

/** 顶上那条图例。改一次字不必立刻重数：停 300 毫秒再数，一份几千行的论文数一遍也就几毫秒 */
function legendPanel(view: EditorView, source: BlameSource): Panel {
  const dom = document.createElement('div')
  dom.className = 'cm-blame-legend'
  let timer: ReturnType<typeof setTimeout> | null = null

  const render = () => {
    timer = null
    const doc = view.state.doc
    const lines = (function* () {
      for (let n = 1; n <= doc.lines; n++) yield doc.line(n)
    })()
    const counts = lineCounts(source.runs(), lines)
    const unknown = counts.get(null) ?? 0
    counts.delete(null)
    const people = [...counts].sort((a, b) => b[1] - a[1])

    const title = document.createElement('span')
    title.className = 'cm-blame-legend-title'
    title.textContent = '谁写的'
    const items: HTMLElement[] = people.map(([id, n]) => {
      const item = document.createElement('span')
      item.className = 'cm-blame-legend-item'
      const dot = document.createElement('span')
      dot.className = 'cm-blame-legend-dot'
      dot.style.backgroundColor = source.colorOf(id!)
      const name = document.createElement('span')
      name.textContent = `${source.nameOf(id!)}${id === source.self ? '（你）' : ''}`
      const count = document.createElement('span')
      count.className = 'cm-blame-legend-count'
      count.textContent = `${n} 行`
      item.append(dot, name, count)
      return item
    })
    if (people.length === 0) {
      const none = document.createElement('span')
      none.className = 'cm-blame-legend-count'
      none.textContent = '这个文件里还没有记下作者的字：功能上线之后写的字才认得出是谁写的'
      items.push(none)
    } else if (unknown > 0) {
      const rest = document.createElement('span')
      rest.className = 'cm-blame-legend-count'
      rest.textContent = `另有 ${unknown} 行没有记录（模板自带、导入的，或者这个功能上线前写的）`
      items.push(rest)
    }
    dom.replaceChildren(title, ...items)
  }

  render()
  return {
    dom,
    top: true,
    update: (update: ViewUpdate) => {
      if (!update.docChanged || timer) return
      timer = setTimeout(render, 300)
    },
    destroy: () => {
      if (timer) clearTimeout(timer)
    },
  }
}

const blameTheme = EditorView.baseTheme({
  // 定宽：名字长短不一，按内容撑开的话，翻到另一屏整个正文会左右跳
  '.cm-blame': { width: '5.5em', padding: '0' },
  '.cm-blame .cm-gutterElement': { display: 'flex' },
  '.cm-blame-row': { display: 'flex', width: '100%' },
  '.cm-blame-name': {
    // 折行的长段落，名字对着第一行
    alignSelf: 'flex-start',
    lineHeight: 'inherit',
    flex: '1',
    minWidth: '0',
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    textOverflow: 'ellipsis',
    fontSize: '11px',
    fontWeight: '500',
    textAlign: 'right',
    padding: '0 5px 0 4px',
  },
  '&dark .cm-blame-name': { filter: 'brightness(1.5)' },
  '.cm-blame-bar': { display: 'block', flex: 'none', width: '3px', marginRight: '3px', borderRadius: '9999px' },
  '.cm-blame-faint': { opacity: '0.35' },
  '.cm-blame-legend': {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '4px 14px',
    padding: '4px 10px',
    fontSize: '12px',
  },
  '.cm-blame-legend-title': { fontWeight: '600' },
  '.cm-blame-legend-item': { display: 'inline-flex', alignItems: 'center', gap: '5px' },
  '.cm-blame-legend-dot': { width: '9px', height: '9px', borderRadius: '9999px', flex: 'none' },
  '.cm-blame-legend-count': { opacity: '0.6' },
})
