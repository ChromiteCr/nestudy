import { create } from 'zustand'

/**
 * 谁正开着这个文件（M6f）。
 *
 * 数据来自 Yjs 的 awareness——协同那一层本来就在互相广播每个人的光标位置和颜色，
 * 远端光标早就画在编辑器里了（y-codemirror.next 干的）。这里只是把同一份东西拿出来，
 * 在标题栏上列成名字，并且让人点名字跳到他那儿。
 *
 * **按文件算，不是按论文。** 每个文件一份协同文档、一份 awareness，所以这里只看得到
 * 和你开着同一个文件的人；队友在别的文件里，这份名单上没有他。
 *
 * 名字是各人的客户端自己报的（和光标上那个名字同一个来源），服务端不核——
 * 它知道每条连接是谁，但没有把这件事播出来。要防冒名得让服务端来报，那是另一件事。
 */
export interface Peer {
  /** Yjs 的 clientID。同一个人开两个标签页就是两条 */
  clientId: number
  name: string
  /** 和他光标同一个颜色：名单上认得出是哪一支 */
  color: string
}

interface PresenceState {
  peers: Peer[]
  /** 点了名字：编辑器看着它跳过去。tick 让连点同一个人也能再跳一次 */
  request: { clientId: number; tick: number } | null
  setPeers: (peers: Peer[]) => void
  jumpTo: (clientId: number) => void
  clearRequest: () => void
}

export const usePresenceStore = create<PresenceState>((set, get) => ({
  peers: [],
  request: null,
  setPeers: (peers) => set({ peers }),
  jumpTo: (clientId) => set({ request: { clientId, tick: (get().request?.tick ?? 0) + 1 } }),
  clearRequest: () => set({ request: null }),
}))
