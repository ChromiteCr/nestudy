import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  Lightbulb,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Markdown } from '@/components/ui/math-markdown'
import { Mono } from '@/components/ui/mono'
import { useLearnStore } from '@/stores/learnStore'
import { STAGE_LABEL, type Course, type Lesson } from '@/lib/content'
import { cn } from '@/lib/utils'
import { LessonSubmitPanel } from './LessonSubmitPanel'
import { LessonMeta } from './shared'
import { TeacherVisibilityControl } from './TeacherVisibilityControl'

interface LessonOverviewPanelProps {
  course: Course
  lesson: Lesson
  /** 退回课程总览 */
  onBack: () => void
  onSelectLesson: (lessonId: string) => void
  /** 老师：摆出开放时间控制条。改开放时间的接口只认老师，管理员不算 */
  teacher?: boolean
}

/**
 * 课的详情——学习板块的第三层，也是最里面一层（S17b 从 nes modeling 搬来，去掉了「复习这节」
 * 「找 AI 聊聊」「开始这次作业」三个开对话的按钮：modeling 的 AI 不并进学栖）。
 * S17c 接上交文件的作业和老师的开放时间控制条。
 *
 * 排布顺序不是随手定的，是按**学生复习时的实际动线**来的：
 * 先看这节讲了什么（outline）与它解决的困惑（hook），再看作业还欠不欠，
 * 然后是自己会不会（objectives）、概念与它旁边那条「常见误解」，最后拿自检题验一下。
 * 「常见误解」和「常见的坑」给了独立的视觉重量：它们是这一页里最有信息量的部分，
 * 一节课学生能记住的东西有限，该记住的是自己会在哪儿摔。
 */
export function LessonOverviewPanel({
  course,
  lesson,
  onBack,
  onSelectLesson,
  teacher = false,
}: LessonOverviewPanelProps) {
  const progress = useLearnStore((s) => s.progress[lesson.id])
  const markState = useLearnStore((s) => s.markState)
  const toggleCheckpoint = useLearnStore((s) => s.toggleCheckpoint)
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({})

  const { overview, assignment } = lesson
  const reviewed = progress?.state === 'reviewed'
  const ordered = [...course.lessons].sort((a, b) => a.order - b.order)
  const at = ordered.findIndex((l) => l.id === lesson.id)
  const prev = at > 0 ? ordered[at - 1] : undefined
  const next = at >= 0 && at < ordered.length - 1 ? ordered[at + 1] : undefined

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-7 px-5 py-6">
      <header className="flex flex-col gap-3">
        <Button variant="ghost" size="sm" className="-ml-2 gap-1.5 self-start" onClick={onBack}>
          <ArrowLeft className="size-3.5" />
          {course.title}
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {lesson.session !== undefined && (
            <Mono className="text-muted-foreground">
              第 {lesson.session} 次课{lesson.dateRange && ` · ${lesson.dateRange}`}
            </Mono>
          )}
          <LessonMeta lesson={lesson} />
          {lesson.status === 'draft' && (
            <Badge variant="outline" className="text-muted-foreground">
              正文待补充
            </Badge>
          )}
          {reviewed && (
            <Badge variant="outline" className="gap-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Check className="size-3" />
              已复习
            </Badge>
          )}
        </div>
        <h1 className="text-2xl font-semibold">{lesson.title}</h1>
        {overview.hook && (
          <Markdown inline className="block leading-relaxed text-muted-foreground">
            {overview.hook}
          </Markdown>
        )}
        {overview.stages.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {overview.stages.map((s) => (
              <Badge key={s} variant="secondary">
                {STAGE_LABEL[s]}
              </Badge>
            ))}
          </div>
        )}
        <div className="mt-1 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={reviewed ? 'outline' : 'default'}
            onClick={() => void markState(lesson.id, course.id, reviewed ? 'learning' : 'reviewed')}
          >
            {reviewed ? '取消已复习' : '标记为已复习'}
          </Button>
        </div>
      </header>

      {/* 老师才看得到：这一节学生什么时候能打开，以及改它 */}
      {teacher && <TeacherVisibilityControl course={course} lesson={lesson} />}

      {overview.prerequisites.length > 0 && (
        <Section title="先修">
          <div className="flex flex-wrap gap-1.5">
            {overview.prerequisites.map((id) => {
              const pre = course.lessons.find((l) => l.id === id)
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectLesson(id)}
                  className="press flex items-center gap-1 rounded-sm border px-2 py-1 text-sm hover:bg-accent"
                >
                  {pre?.title ?? id}
                  <ChevronRight className="size-3 text-muted-foreground" />
                </button>
              )
            })}
          </div>
        </Section>
      )}

      <Section title="本节内容">
        <ul className="flex flex-col gap-1.5">
          {overview.outline.map((item, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
              <Markdown inline className="min-w-0">{item}</Markdown>
            </li>
          ))}
        </ul>
      </Section>

      {assignment && (
        <section className="flex flex-col gap-2 rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ClipboardList className="size-4 shrink-0 text-muted-foreground" />
            <h2 className="font-medium">作业</h2>
            {assignment.due && <Mono className="text-muted-foreground">{assignment.due}交</Mono>}
          </div>
          <p className="leading-relaxed">{assignment.text}</p>
          {assignment.deliverables && (
            <div className="flex flex-col gap-1">
              <Mono className="text-muted-foreground">交这些</Mono>
              <ul className="flex flex-col gap-1">
                {assignment.deliverables.map((d, i) => (
                  <li key={i} className="flex gap-2 text-sm">
                    <span className="mt-[0.55em] size-1 shrink-0 rounded-full bg-muted-foreground/50" />
                    <span className="min-w-0">{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {/* **交法由课程内容说了算。** 交文件的作业直接在这里交，和旧站是同一个服务器上的同一份记录。
              五阶段工作台那一类不并进学栖，这里只显示题目 */}
          {assignment.submit === 'files' && <LessonSubmitPanel lesson={lesson} />}
        </section>
      )}

      {overview.objectives.length > 0 && (
        <Section title="学完能做什么">
          <ul className="flex flex-col gap-1.5">
            {overview.objectives.map((o, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                <Markdown inline className="min-w-0">{o}</Markdown>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {overview.keyIdeas.length > 0 && (
        <Section title="核心概念">
          <div className="flex flex-col gap-3">
            {overview.keyIdeas.map((idea, i) => (
              <div key={i} className="rounded-lg border bg-card p-3">
                <p className="font-medium">{idea.name}</p>
                <Markdown inline className="mt-0.5 block text-muted-foreground">{idea.oneLine}</Markdown>
                {idea.latex && <Markdown className="mt-1">{`$$${idea.latex}$$`}</Markdown>}
                {idea.misconception && (
                  <div className="mt-2 flex gap-2 rounded-sm bg-muted/60 p-2">
                    <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <Mono className="text-muted-foreground">常见误解</Mono>
                      <Markdown inline className="block text-sm">{idea.misconception}</Markdown>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      {overview.checkpoints.length > 0 && (
        <Section title="自检" hint="说给自己听，会了就勾上">
          <div className="flex flex-col gap-2">
            {overview.checkpoints.map((cp) => {
              const passed = progress?.checkpoints?.[cp.id] === true
              const hintOpen = openHints[cp.id] === true
              return (
                <div key={cp.id} className="rounded-lg border bg-card p-3">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={passed}
                      aria-label={passed ? '取消标记会了' : '标记我会了'}
                      onClick={() => void toggleCheckpoint(lesson.id, course.id, cp.id, !passed)}
                      className={cn(
                        'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[3px] border transition-colors',
                        passed ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50',
                      )}
                    >
                      {passed && <Check className="size-3" />}
                    </button>
                    <Markdown inline className={cn('min-w-0 flex-1', passed && 'text-muted-foreground')}>
                      {cp.question}
                    </Markdown>
                  </div>
                  {cp.hint && (
                    <div className="mt-1.5 pl-6">
                      <button
                        type="button"
                        className="text-sm text-muted-foreground underline-offset-2 hover:underline"
                        onClick={() => setOpenHints((prev) => ({ ...prev, [cp.id]: !hintOpen }))}
                      >
                        {hintOpen ? '收起提示' : '看提示'}
                      </button>
                      {hintOpen && (
                        <Markdown inline className="mt-1 block text-sm text-muted-foreground">
                          {cp.hint}
                        </Markdown>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </Section>
      )}

      {overview.pitfalls.length > 0 && (
        <Section title="常见的坑">
          <ul className="flex flex-col gap-2">
            {overview.pitfalls.map((p, i) => (
              <li key={i} className="flex gap-2">
                <AlertTriangle className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
                <Markdown inline className="min-w-0">{p}</Markdown>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {overview.resources && overview.resources.length > 0 && (
        <Section title="延伸">
          <div className="flex flex-col gap-1">
            {overview.resources.map((r, i) => (
              <a
                key={i}
                href={r.url}
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center gap-1.5 text-sm underline-offset-2 hover:underline"
              >
                {r.label}
                <ExternalLink className="size-3 text-muted-foreground" />
              </a>
            ))}
          </div>
        </Section>
      )}

      {lesson.status === 'draft' && (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          这一节只有提纲，正文还没写完。
        </p>
      )}

      {(prev || next) && (
        <nav className="flex gap-2 border-t pt-4">
          {prev && <StepLink lesson={prev} direction="prev" onClick={() => onSelectLesson(prev.id)} />}
          {next && <StepLink lesson={next} direction="next" onClick={() => onSelectLesson(next.id)} />}
        </nav>
      )}
    </div>
  )
}

/** 上/下一节。标题写全，只有「下一节 →」的按钮等于让人点开才知道去哪 */
function StepLink({
  lesson,
  direction,
  onClick,
}: {
  lesson: Lesson
  direction: 'prev' | 'next'
  onClick: () => void
}) {
  const isNext = direction === 'next'
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'press flex min-w-0 flex-1 flex-col gap-0.5 rounded-lg border p-3 hover:bg-accent/40',
        isNext ? 'items-end text-right' : 'items-start text-left',
      )}
    >
      <Mono className="flex items-center gap-1 text-muted-foreground">
        {!isNext && <ArrowLeft className="size-3" />}
        {isNext ? '下一节' : '上一节'}
        {isNext && <ArrowRight className="size-3" />}
      </Mono>
      <span className="w-full truncate text-sm">{lesson.title}</span>
    </button>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-2 border-b pb-1.5">
        <h2 className="font-medium">{title}</h2>
        {hint && <Mono className="text-muted-foreground">{hint}</Mono>}
      </div>
      {children}
    </section>
  )
}
