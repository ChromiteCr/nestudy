import { ArrowLeft, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatVisibleAt } from '@/lib/content/schedule'
import type { Lesson } from '@/lib/content'
import { LessonMeta } from './shared'

/**
 * 还没到开放时间的那一节。
 *
 * **标题留着，正文不给。** 学生知道第 7 次课叫什么没有坏处——课程表本身不是秘密，
 * 而看不到标题会让人以为课程内容缺了一块。挡住的是提纲、关键概念、自检题和作业，
 * 也就是这一节真正要讲的东西：提前一周把它们读完，那一周的课就变成了复述。
 *
 * 这是排程，不是保密。课程内容打包在这个页面的 bundle 里，真想提前看的人打开
 * devtools 就能拿到。这个组件拦的是顺手点开，不是拦一个决心要看的人。
 */
export function LockedLesson({
  lesson,
  visibleAt,
  onBack,
}: {
  lesson: Lesson
  visibleAt: number
  onBack: () => void
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-6">
      <Button variant="ghost" size="sm" className="-ml-2 gap-1.5 self-start" onClick={onBack}>
        <ArrowLeft className="size-3.5" />
        返回
      </Button>
      <LessonMeta lesson={lesson} />
      <h1 className="text-2xl font-semibold text-muted-foreground">{lesson.title}</h1>

      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-5 py-10 text-center">
        <Lock className="size-5 text-muted-foreground" />
        <p className="font-medium">{formatVisibleAt(visibleAt)} 开放</p>
        <p className="text-sm text-muted-foreground">提纲、关键概念和作业到时候放出来。</p>
      </div>
    </div>
  )
}
