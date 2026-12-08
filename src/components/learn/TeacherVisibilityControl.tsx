import { useState } from 'react'
import { toast } from 'sonner'
import { CalendarClock, Eye, Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import type { Course, Lesson } from '@/lib/content'
import { effectiveVisibleAt, formatVisibleAt, scheduledVisibleAt } from '@/lib/content/schedule'
import { serverNow, useScheduleStore } from '@/stores/scheduleStore'

/**
 * 老师这一侧的开放时间控制条（S17c，从 nes modeling 搬来）。**只给老师摆出来**：
 * 改开放时间的接口只认老师，管理员不是老师也改不了。
 *
 * 三个动作对应三种状态：「立刻开放」写一个 null，「按计划」删掉那一行，「改时间」写一个具体时刻。
 * 中间那个删除动作是唯一能让这一节跟着课程表一起变的选项——写死一个时刻之后，以后改了开课日期，这一节不会跟着动
 */
export function TeacherVisibilityControl({ course, lesson }: { course: Course; lesson: Lesson }) {
  const overrides = useScheduleStore((s) => s.overrides)
  const setVisibility = useScheduleStore((s) => s.setVisibility)
  const clearVisibility = useScheduleStore((s) => s.clearVisibility)
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)

  const overridden = lesson.id in overrides
  const at = effectiveVisibleAt(course, lesson, overrides)
  const scheduled = scheduledVisibleAt(course, lesson)
  const open = at === null || at <= serverNow()

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true)
    try {
      await action()
      setPicking(false)
      toast.success(done)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '没改成')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed px-3 py-2">
      <Mono className="text-muted-foreground">
        {busy && <Loader2 className="mr-1 inline size-3 animate-spin" />}
        学生那边：{open ? '已开放' : `${formatVisibleAt(at!)} 开放`}
        {overridden && ' · 改过'}
      </Mono>
      <div className="flex-1" />

      {picking ? (
        <input
          autoFocus
          type="datetime-local"
          disabled={busy}
          onBlur={() => setPicking(false)}
          onChange={(e) => {
            const ms = new Date(e.target.value).getTime()
            if (Number.isFinite(ms)) void run(() => setVisibility(lesson.id, ms), `${formatVisibleAt(ms)} 开放`)
          }}
          className="rounded border bg-background px-2 py-1 text-xs"
        />
      ) : (
        <>
          {!open && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5"
              disabled={busy}
              onClick={() => void run(() => setVisibility(lesson.id, null), '已开放')}
            >
              <Eye className="size-3.5" />
              立刻开放
            </Button>
          )}
          <Button size="sm" variant="ghost" className="gap-1.5" disabled={busy} onClick={() => setPicking(true)}>
            <CalendarClock className="size-3.5" />
            改时间
          </Button>
          {overridden && (
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5"
              disabled={busy}
              onClick={() =>
                void run(
                  () => clearVisibility(lesson.id),
                  scheduled ? `按计划 ${formatVisibleAt(scheduled)} 开放` : '按计划，立即可见',
                )
              }
            >
              <RotateCcw className="size-3.5" />
              按计划
            </Button>
          )}
        </>
      )}
    </div>
  )
}
