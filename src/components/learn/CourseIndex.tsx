import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Mono } from '@/components/ui/mono'
import { courseAccentVar, groupSessions, type Course } from '@/lib/content'
import { countReviewed } from '@/stores/learnStore'
import type { LessonProgress } from '@/types'
import { ProgressBar } from './shared'

/**
 * 课程库：学习板块的第一层。
 *
 * 眼下只有一门课，这一层看起来是多余的——但课程会按学期一门一门加上来，
 * 那时再补一层，学生已经记住的路径就变了。
 */
export function CourseIndex({
  courses,
  progress,
  onOpen,
  action,
}: {
  courses: Course[]
  progress: Record<string, LessonProgress>
  onOpen: (courseId: string) => void
  /** 标题右边的一个按钮（S17b：从旧版带进度） */
  action?: ReactNode
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 px-5 py-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">课程</h1>
        {action}
      </div>
      {courses.map((course) => {
        const sessions = groupSessions(course.lessons)
        const done = countReviewed(course.lessons, progress)
        return (
          <button
            key={course.id}
            type="button"
            onClick={() => onOpen(course.id)}
            className="press relative flex flex-col gap-2 overflow-hidden rounded-xl border bg-card p-4 pt-5 text-left hover:bg-accent/40"
          >
            {/* 课程色只此一条。学期一门一门加上来之后，一眼认出是哪门课靠的是它，
                不是标题——标题要读，颜色不用 */}
            <span
              aria-hidden
              className="absolute inset-x-0 top-0 h-1"
              style={{ background: courseAccentVar(course.accent) }}
            />
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold">{course.title}</h2>
                {course.subtitle && <p className="text-muted-foreground">{course.subtitle}</p>}
              </div>
              <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{course.description}</p>
            <ProgressBar done={done} total={course.lessons.length} className="mt-1" />
            <Mono className="text-muted-foreground">
              {sessions.length} 次课 · {course.lessons.length} 节{done > 0 && ` · 已复习 ${done}`} · 更新于{' '}
              {course.updatedAt}
            </Mono>
          </button>
        )
      })}
    </div>
  )
}
