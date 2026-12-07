import { create } from 'zustand'
import { api, type SpaceView } from '@/lib/api'
import { useAccountStore } from '@/stores/accountStore'

/**
 * 学习空间（S17b）：有哪些空间、我在不在里面、是不是在等老师批。现取不缓存，跟资料一样在服务器上。
 *
 * 报名、退出之后顺手重拉一次 `me`：额度按「在不在 modeling 里」算（0.5 倍 / 0.1 倍），
 * 设置页的额度条和说明读的是 `me`，不重拉就还是报名前那个数。
 */
interface SpaceState {
  spaces: SpaceView[] | null
  loading: boolean
  error: string | null
  load: () => Promise<void>
  join: (id: string, code?: string) => Promise<SpaceView>
  leave: (id: string) => Promise<SpaceView>
}

function replace(list: SpaceView[] | null, next: SpaceView): SpaceView[] | null {
  return list ? list.map((s) => (s.id === next.id ? next : s)) : list
}

export const useSpaceStore = create<SpaceState>((set) => ({
  spaces: null,
  loading: false,
  error: null,

  load: async () => {
    set({ loading: true, error: null })
    try {
      const { spaces } = await api.spaces()
      set({ spaces, loading: false })
    } catch (error) {
      set({ loading: false, error: error instanceof Error ? error.message : String(error) })
    }
  },

  join: async (id, code) => {
    const { space } = await api.joinSpace(id, code)
    set((s) => ({ spaces: replace(s.spaces, space) }))
    void useAccountStore.getState().load()
    return space
  },

  leave: async (id) => {
    const { space } = await api.leaveSpace(id)
    set((s) => ({ spaces: replace(s.spaces, space) }))
    void useAccountStore.getState().load()
    return space
  },
}))
