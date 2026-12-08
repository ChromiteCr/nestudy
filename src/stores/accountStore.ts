import { create } from 'zustand'
import { forgetPaperDocs } from '@/lib/paper/local-cache'
import {
  ApiError,
  api,
  getToken,
  setSuspendedListener,
  setToken,
  type MeView,
  type NameVerdict,
  type ProfileInput,
} from '@/lib/api'

/**
 * 账号。服务器上存的是**账号与合作要用的东西**：邮箱、真实姓名、在校与否、年级班级、用量、
 * 发布到商店的 skill（S17b 起还有 modeling 空间的作业提交、组队、论文）。
 * 个人记录——档案、事项、反思、画板、资产、对话——一律不经过服务器，
 * 登录与否都不影响这些东西还在不在这台浏览器里。
 *
 * 所以这个 store 允许一直是「没登录」：整个应用在没有账号的情况下要完整可用，
 * 缺的只有免费模型通道、skill 商店，以及要和别人一起用的那几样。
 */

interface AccountState {
  me: MeView | null
  /**
   * 本机有没有会话令牌。**这才是「登录过没有」的口径，`me` 不是。**
   *
   * 断网时问不到服务器，`me` 只能是 null，可人确实登录过——按 `me` 判会让界面
   * 对着一个已登录的人说「去登录」。而 `resolveProvider` 那道门判的正是令牌，
   * 界面要跟它说同一件事，否则会出现「提示去登录、但其实能发」这种自相矛盾。
   */
  hasToken: boolean
  /** 开屏那一刻本地就有令牌，先当作「可能已登录」，等 `load()` 问过服务器再定 */
  loading: boolean
  /** 上一次和服务器说话失败的原因。连不上和被拒绝要分得开 */
  offline: boolean
  /**
   * 老师在名单上停用了这个账号。**不是连不上**：以前这里一律当成断网，
   * 被停用的人看到的是「连不上服务器」，会以为是网的问题一直重试
   */
  blocked: boolean

  load: () => Promise<void>
  requestCode: (email: string, inviteCode?: string) => Promise<void>
  verify: (email: string, code: string) => Promise<void>
  /** 交资料（新约定）。返回的 me 可能已经是暂停的——名字判出驳回时服务器当场暂停 */
  saveProfile: (input: ProfileInput) => Promise<MeView>
  checkName: (name: string) => Promise<NameVerdict>
  signOut: () => Promise<void>
  refreshQuota: () => Promise<void>
}

export const useAccountStore = create<AccountState>((set, get) => ({
  me: null,
  hasToken: Boolean(getToken()),
  loading: Boolean(getToken()),
  offline: false,
  blocked: false,

  load: async () => {
    if (!getToken()) {
      set({ me: null, hasToken: false, loading: false, blocked: false })
      return
    }
    set({ loading: true })
    try {
      set({ me: await api.me(), offline: false, blocked: false })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        // 令牌过期／被吊销：本地那份已经没用了，清掉，让界面回到未登录
        setToken(null)
        set({ me: null, hasToken: false, blocked: false })
      } else if (error instanceof ApiError && error.code === 'account_blocked') {
        // 令牌留着：老师那边一启用，下次开屏他就回来了，不用再收一封验证码
        set({ me: null, blocked: true, offline: false })
      } else {
        // 连不上不等于没登录。**不清令牌**——网络回来之后他还是他，
        // 清了的话地铁里刷新一次就要重新收一封验证码
        set({ offline: true })
      }
    } finally {
      set({ loading: false })
    }
  },

  requestCode: async (email, inviteCode) => {
    await api.requestCode(email, inviteCode)
  },

  verify: async (email, code) => {
    const { token, user } = await api.verify(email, code)
    setToken(token)
    set({ me: user, hasToken: true, offline: false, blocked: false })
  },

  saveProfile: async (input) => {
    const me = await api.saveProfile(input)
    set({ me })
    return me
  },

  checkName: (name) => api.checkName(name),

  signOut: async () => {
    // 先把服务器那边的会话作废，再清本地。反过来的话本地清了、
    // 服务器上那条会话还能用满 90 天
    try {
      await api.signOut()
    } catch {
      /* 服务器不在也要能退出来，本地清掉就是退出了 */
    }
    setToken(null)
    set({ me: null, hasToken: false, blocked: false })
    // 论文编辑器在本机留的文档缓存跟着账号走（S17d）：换个人登录，不该先看见上一个人那份
    void forgetPaperDocs()
  },

  refreshQuota: async () => {
    const me = get().me
    if (!me) return
    try {
      set({ me: { ...me, quota: await api.quota() } })
    } catch {
      /* 额度显示旧的比显示错的好，静默 */
    }
  },
}))

export type GateKind = 'suspended' | 'profile'

/**
 * 登录之后要不要先挡一道、挡哪一种（S17a，界面在 `components/account/AccountGate.tsx`）。
 *
 * **只看服务器说的**：`me` 问回来了才判（问不到就不挡，断网时本地照常用）；
 * 缺字段按没缺读——前端先于服务器上线的那一会儿，不能因为少一个字段把所有人挡在外面
 */
export function gateOf(me: MeView | null): GateKind | null {
  if (!me) return null
  if (me.suspended) return 'suspended'
  if ((me.profileMissing ?? []).length > 0) return 'profile'
  return null
}

// 用着的时候被暂停（管理员驳回了名字）：哪个请求先撞上都一样，重新问一次「我是谁」，界面换成暂停页
setSuspendedListener(() => void useAccountStore.getState().load())

/**
 * 老师或管理员（S17b）。学习空间的加入方式管不到他们，还没开放的课他们也看得见：他们是去带学生、备课的
 */
export function isStaff(me: MeView | null): boolean {
  return !!me && (me.role === 'teacher' || me.admin === true)
}
