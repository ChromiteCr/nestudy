import { create } from 'zustand'
import { toast } from 'sonner'
import type { TeammatesView } from '@/lib/api'
import { modelingApi } from '@/lib/api/modeling'
import { useAccountStore } from '@/stores/accountStore'

/**
 * 组队页的状态（S17c，从 nes modeling 搬来）。
 *
 * 每个动作做完都整页重拉，而不是在本地改：入队牵动的东西多（队长、人数、名片墙、
 * 别人那边的待处理请求），本地推一遍很容易和服务器对不上，而这一页只有几十张名片，重拉比推导便宜。
 *
 * 跟着账号走：换一个人登录就清空，换之前发出去、换之后才回来的那一份也不收
 */
interface TeammateState {
  view: TeammatesView | null
  loading: boolean
  load: () => Promise<void>
  /** 包一层：失败时把服务器那句人话弹出来，成功时重拉。返回做成了没有 */
  act: (run: () => Promise<unknown>, done?: string) => Promise<boolean>
}

function currentUser(): string | null {
  return useAccountStore.getState().me?.id ?? null
}

export const useTeammateStore = create<TeammateState>((set, get) => ({
  view: null,
  loading: false,

  load: async () => {
    const forUser = currentUser()
    set({ loading: true })
    try {
      const view = await modelingApi.teammates()
      if (currentUser() === forUser) set({ view })
    } catch {
      // 拉不到时保留上一次的；第一次就失败，页面上会显示重试
    } finally {
      if (currentUser() === forUser) set({ loading: false })
    }
  },

  act: async (run, done) => {
    try {
      await run()
      if (done) toast.success(done)
      await get().load()
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '没做成，稍后再试。')
      await get().load()
      return false
    }
  },
}))

useAccountStore.subscribe((state, prev) => {
  if (state.me?.id !== prev.me?.id) useTeammateStore.setState({ view: null, loading: false })
})
