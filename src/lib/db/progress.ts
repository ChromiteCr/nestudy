import { db } from './index'
import type { LessonProgress, LessonState } from '@/types'

/**
 * modeling 空间的课程进度（S17b，从 nes modeling 搬来）。课程内容本身在 `src/content/modeling` 的 JSON 里，
 * 这里只存学生这一侧的痕迹。
 *
 * 两者分开是有意的：内容会随老师更新而整体替换，进度不能跟着丢。
 * 主键用 lessonId 而不是自增 id——同一节课只有一条进度，用内容侧的 id 当键，
 * 就不会出现同一节课两条记录这种事。
 */

export async function listProgress(): Promise<LessonProgress[]> {
  return db.lessonProgress.toArray()
}

export async function setLessonState(lessonId: string, courseId: string, state: LessonState): Promise<LessonProgress> {
  const existing = await db.lessonProgress.get(lessonId)
  const next: LessonProgress = {
    ...(existing ?? { lessonId, courseId, state }),
    courseId,
    state,
    // 只有真的复习完才记时间：把「打开看了一眼」记成复习，下次就不知道该复习什么了
    lastReviewedAt: state === 'reviewed' ? Date.now() : existing?.lastReviewedAt,
  }
  await db.lessonProgress.put(next)
  return next
}

/** 自检题勾选。全部勾上不自动置为已复习——是否学会由学生自己认，不由计数器认 */
export async function setCheckpoint(
  lessonId: string,
  courseId: string,
  checkpointId: string,
  passed: boolean,
): Promise<LessonProgress> {
  const existing = await db.lessonProgress.get(lessonId)
  const next: LessonProgress = {
    ...(existing ?? { lessonId, courseId, state: 'learning' as LessonState }),
    courseId,
    // 动过自检题就至少是「在学」
    state: existing?.state === 'reviewed' ? 'reviewed' : 'learning',
    checkpoints: { ...(existing?.checkpoints ?? {}), [checkpointId]: passed },
  }
  await db.lessonProgress.put(next)
  return next
}

/** 整批写回（从旧版带进度用：合并在 `bundle.ts` 的 `mergeProgress` 里算好） */
export async function putProgress(rows: LessonProgress[]): Promise<void> {
  await db.lessonProgress.bulkPut(rows)
}
