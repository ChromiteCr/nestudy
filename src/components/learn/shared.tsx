import { Check, CircleDashed, CircleDot } from 'lucide-react'
import { Mono } from '@/components/ui/mono'
import { LESSON_KIND_LABEL, type Lesson } from '@/lib/content'
import type { LessonState } from '@/types'
import { cn } from '@/lib/utils'

const STATE_ICON: Record<LessonState, typeof Check> = {
  untouched: CircleDashed,
  learning: CircleDot,
  reviewed: Check,
}

export function LessonStateIcon({ state, className }: { state: LessonState; className?: string }) {
  const Icon = STATE_ICON[state]
  return (
    <Icon
      aria-hidden
      className={cn(
        'shrink-0',
        state === 'reviewed' ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground',
        className,
      )}
    />
  )
}

/**
 * 大课 / 小课 + 时长。
 *
 * 两者一起出现：光说「小课」学生不知道是十分钟还是二十分钟，
 * 光说「10 分钟」又看不出它在这次课里是主菜还是收口。
 */
export function LessonMeta({ lesson, className }: { lesson: Lesson; className?: string }) {
  return (
    <Mono className={cn('shrink-0 text-muted-foreground', className)}>
      {LESSON_KIND_LABEL[lesson.kind]} · {lesson.durationMinutes} 分钟
    </Mono>
  )
}

/** 复习进度条。一节都没复习时不画：空着的槽和一条分割线长得一样 */
export function ProgressBar({ done, total, className }: { done: number; total: number; className?: string }) {
  if (total === 0 || done === 0) return null
  return (
    <div className={cn('h-1 overflow-hidden rounded-full bg-muted', className)}>
      <div
        className="h-full rounded-full bg-emerald-500/80 transition-[width] duration-300 ease-fluid"
        style={{ width: `${(done / total) * 100}%` }}
      />
    </div>
  )
}
