import { create } from 'zustand'
import { modelingApi } from '@/lib/api/modeling'
import type { VisibilityOverrides } from '@/lib/content/schedule'

/**
 * 课程排程（S17b，从 nes modeling 搬来）：哪些课老师提前放了或推迟了，以及服务器现在几点。
 *
 * **`skewMs` 是这个 store 存在的一半理由。** 开放时间如果直接拿 `Date.now()` 判，
 * 一个系统时间往后调了一天的人就能提前看到下一周。拉一次拿到服务器的 now，存下差值，
 * 之后一律用 `serverNow()`。
 *
 * 按账号记拉过没有：先看公开指南、再登录进课程的人，登录前那次拉不到（401），
 * 登录后要再拉一次。拉不到就按课程表算——后果应该是「看到的比预期多」，不是「一节课都打不开」。
 *
 * 老师改开放时间（S17c）之后**就地改 `overrides`**：`load` 对同一个账号只拉一次，重拉是拉不到新值的
 */
interface ScheduleState {
  overrides: VisibilityOverrides
  /** 服务器时间减本机时间。没拉到就是 0，也就是相信本机 */
  skewMs: number
  /** 给哪个账号拉过。换了账号、或者上次没拉到，就再拉 */
  loadedFor: string | null
  load: (userId: string) => Promise<void>
  /** 老师用：写一个开放时刻，null 是「立刻开放」 */
  setVisibility: (lessonId: string, visibleAt: number | null) => Promise<void>
  /** 老师用：回到按课程表算 */
  clearVisibility: (lessonId: string) => Promise<void>
}

export const useScheduleStore = create<ScheduleState>((set, get) => ({
  overrides: {},
  skewMs: 0,
  loadedFor: null,

  load: async (userId) => {
    if (get().loadedFor === userId) return
    try {
      const data = await modelingApi.lessonVisibility()
      const overrides: VisibilityOverrides = {}
      for (const row of data.overrides) overrides[row.lessonId] = row.visibleAt
      set({ overrides, skewMs: data.now - Date.now(), loadedFor: userId })
    } catch {
      // 不记 loadedFor：下次打开再试
    }
  },

  setVisibility: async (lessonId, visibleAt) => {
    await modelingApi.setLessonVisibility(lessonId, visibleAt)
    set((s) => ({ overrides: { ...s.overrides, [lessonId]: visibleAt } }))
  },

  clearVisibility: async (lessonId) => {
    await modelingApi.clearLessonVisibility(lessonId)
    set((s) => {
      // 删键，不是设成 null：null 是「立刻可见」，没有这个键才是「按课程表算」
      const next = { ...s.overrides }
      delete next[lessonId]
      return { overrides: next }
    })
  },
}))

/** 校准过的当前时刻。判开放时间一律用它，别直接用 `Date.now()` */
export function serverNow(): number {
  return Date.now() + useScheduleStore.getState().skewMs
}
