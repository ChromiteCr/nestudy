import type * as Y from 'yjs'

/**
 * 正开着的那个编辑器（S17d，从 nes modeling 的 assistStore 拆出来）。
 *
 * 那边登记它是给论文 AI 改稿用的；学栖不带论文 AI，留下的用处只有「一键加中文」（actions.ts）：
 * 它要在协同文档上插一行，和学生自己打字走同一条路，队友实时看得到，Ctrl+Z 也撤得掉。
 * 和 syncStore 那份登记分开：那边只要行号，这边要协同文档本身
 */
export interface LiveEditor {
  paperId: string
  fileId: string
  /** 编辑器开着时文件可能被改名：取的时候再读 */
  path: () => string
  ytext: Y.Text
  /** 和服务端同步过没有。没同步过的文档里还没有队友写的字，插的位置会对不上 */
  ready: () => boolean
  /** 可写：不是只读，连接也没被收回 */
  writable: () => boolean
  /** 插完之后：光标放过去、滚过去、闪一下 */
  reveal: (from: number, to: number) => void
}

let live: LiveEditor | null = null

export function registerLiveEditor(handle: LiveEditor): () => void {
  live = handle
  return () => {
    if (live === handle) live = null
  }
}

export function liveEditor(): LiveEditor | null {
  return live
}
