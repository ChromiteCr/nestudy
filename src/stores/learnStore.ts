import { create } from 'zustand'
import { listProgress, putProgress, setCheckpoint, setLessonState } from '@/lib/db/progress'
import type { Lesson } from '@/lib/content'
import type { LessonProgress, LessonState } from '@/types'

interface LearnState {
  /** lessonId → 进度 */
  progress: Record<string, LessonProgress>
  loaded: boolean
  load: () => Promise<void>
  markState: (lessonId: string, courseId: string, state: LessonState) => Promise<void>
  toggleCheckpoint: (lessonId: string, courseId: string, checkpointId: string, passed: boolean) => Promise<void>
  /** 从旧版带进度：合好的整份写回本机，再刷新 */
  replaceAll: (rows: LessonProgress[]) => Promise<void>
}

/**
 * modeling 空间的课程进度（S17b，从 nes modeling 搬来）。只在本机，跟学栖别的记录一样。
 *
 * 只管进度，不管内容（内容是构建期定下的静态 JSON，`lib/content` 同步可读），
 * 也不管打开在哪一层：那一层在地址栏里（`lib/route.ts`），刷新、后退、发链接都靠它。
 */
export const useLearnStore = create<LearnState>((set) => ({
  progress: {},
  loaded: false,

  load: async () => {
    const rows = await listProgress()
    set({ progress: Object.fromEntries(rows.map((r) => [r.lessonId, r])), loaded: true })
  },

  markState: async (lessonId, courseId, state) => {
    const next = await setLessonState(lessonId, courseId, state)
    set((s) => ({ progress: { ...s.progress, [lessonId]: next } }))
  },

  toggleCheckpoint: async (lessonId, courseId, checkpointId, passed) => {
    const next = await setCheckpoint(lessonId, courseId, checkpointId, passed)
    set((s) => ({ progress: { ...s.progress, [lessonId]: next } }))
  },

  replaceAll: async (rows) => {
    await putProgress(rows)
    const all = await listProgress()
    set({ progress: Object.fromEntries(all.map((r) => [r.lessonId, r])), loaded: true })
  },
}))

/** 一门课复习了几节。课程库与课程总览都要用它，算法只该有一处 */
export function countReviewed(lessons: Lesson[], progress: Record<string, LessonProgress>): number {
  return lessons.filter((l) => progress[l.id]?.state === 'reviewed').length
}
