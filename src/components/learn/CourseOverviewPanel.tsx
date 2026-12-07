import { ArrowLeft, ChevronRight, ClipboardList, Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/ui/math-markdown'
import { Mono } from '@/components/ui/mono'
import { groupSessions, type Course, type Lesson } from '@/lib/content'
import { formatVisibleAt } from '@/lib/content/schedule'
import { countReviewed } from '@/stores/learnStore'
import type { LessonProgress } from '@/types'
import { cn } from '@/lib/utils'
import { LessonMeta, LessonStateIcon, ProgressBar } from './shared'

/**
 * 课程总览：第二层，一次课一组，每节课把内容提纲摊开。
 *
 * 提纲**在这一层就展开**，不折起来：学生来这一页多半是为了想起「那节课讲了什么」，
 * 折起来就得一节一节点开找，而找的正是被折起来的那几行。
 */
export function CourseOverviewPanel({
  course,
  progress,
  onBack,
  onOpenLesson,
  lockedAt,
}: {
  course: Course
  progress: Record<string, LessonProgress>
  onBack: () => void
  onOpenLesson: (lessonId: string) => void
  /** 这一节还没开放就给出开放时刻，已开放给 null。老师那边永远是 null */
  lockedAt: (lesson: Lesson) => number | null
}) {
  const sessions = groupSessions(course.lessons)
  const done = countReviewed(course.lessons, progress)

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6">
      <header className="flex flex-col gap-2">
        <Button variant="ghost" size="sm" className="-ml-2 gap-1.5 self-start" onClick={onBack}>
          <ArrowLeft className="size-3.5" />
          课程
        </Button>
        <h1 className="text-2xl font-semibold">{course.title}</h1>
        {course.subtitle && <p className="text-muted-foreground">{course.subtitle}</p>}
        <p className="leading-relaxed text-muted-foreground">{course.description}</p>
        <ProgressBar done={done} total={course.lessons.length} className="mt-1" />
        <Mono className="text-muted-foreground">
          {sessions.length} 次课 · {course.lessons.length} 节{done > 0 && ` · 已复习 ${done}`} · 内容截至{' '}
          {course.updatedAt}
        </Mono>
      </header>

      {sessions.map(({ session, lessons }) => (
        <section key={session} className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Mono className="shrink-0 text-muted-foreground">
              第 {session} 次课
              {/* 日期跟着周次走。学生打开课程页最常问的一句就是「现在是第几周」 */}
              {lessons[0]?.dateRange && ` · ${lessons[0].dateRange}`}
            </Mono>
            <div className="h-px flex-1 bg-border" />
          </div>
          {lessons.map((lesson) => {
            const state = progress[lesson.id]?.state ?? 'untouched'
            const locked = lockedAt(lesson)
            // 未开放的那一节：**标题留着，提纲和作业角标都不给**。
            // 课程表本身不是秘密，「第 7 次课讲什么」提前知道没坏处；
            // 要挡的是提前把整节提纲读完，那会让那一周的课变成复述
            if (locked !== null) {
              return (
                <div
                  key={lesson.id}
                  className="flex flex-col gap-2 rounded-xl border border-dashed p-3.5 opacity-70"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                    <LessonMeta lesson={lesson} />
                    <div className="flex-1" />
                    <Mono className="shrink-0 text-muted-foreground">
                      {formatVisibleAt(locked)} 开放
                    </Mono>
                  </div>
                  <p className="font-medium text-muted-foreground">{lesson.title}</p>
                </div>
              )
            }
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => onOpenLesson(lesson.id)}
                className="press flex flex-col gap-2 rounded-xl border bg-card p-3.5 text-left hover:bg-accent/40"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <LessonStateIcon state={state} className="size-3.5" />
                  <LessonMeta lesson={lesson} />
                  {lesson.status === 'draft' && (
                    <Badge variant="outline" className="text-muted-foreground">
                      待补
                    </Badge>
                  )}
                  {lesson.assignment && (
                    <Badge variant="outline" className="gap-1">
                      <ClipboardList className="size-3" />
                      作业{lesson.assignment.due ? ` · ${lesson.assignment.due}` : ''}
                    </Badge>
                  )}
                  <div className="flex-1" />
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </div>
                <p className={cn('font-medium', state === 'reviewed' && 'text-muted-foreground')}>{lesson.title}</p>
                <ul className="flex flex-col gap-1">
                  {lesson.overview.outline.map((item, i) => (
                    <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                      <span className="mt-[0.55em] size-1 shrink-0 rounded-full bg-muted-foreground/50" />
                      <Markdown inline className="min-w-0">{item}</Markdown>
                    </li>
                  ))}
                </ul>
              </button>
            )
          })}
        </section>
      ))}
    </div>
  )
}
