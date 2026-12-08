import { create } from 'zustand'
import { api, type SpaceView } from '@/lib/api'
import { useAccountStore } from '@/stores/accountStore'

/**
 * 学习空间（S17b）：有哪些空间、我在不在里面、是不是在等老师批。现取不缓存，跟资料一样在服务器上。
 *
 * 报名、退出之后顺手重拉一次 `me`：额度按「在不在 modeling 里」算（0.5 倍 / 0.1 倍），
 * 设置页的额度条和说明读的是 `me`，不重拉就还是报名前那个数。
 *
 * **跟着账号走**（S17c）：同一台电脑上换一个人登录，上一个人的「已加入」不能在他那里闪一下。
 * 换账号就清空；换之前发出去、换之后才回来的那一份也不收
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

function currentUser(): string | null {
  return useAccountStore.getState().me?.id ?? null
}

export const useSpaceStore = create<SpaceState>((set) => ({
  spaces: null,
  loading: false,
  error: null,

  load: async () => {
    const forUser = currentUser()
    set({ loading: true, error: null })
    try {
      const { spaces } = await api.spaces()
      if (currentUser() !== forUser) return
      set({ spaces, loading: false })
    } catch (error) {
      if (currentUser() !== forUser) return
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

useAccountStore.subscribe((state, prev) => {
  if (state.me?.id !== prev.me?.id) useSpaceStore.setState({ spaces: null, loading: false, error: null })
})
