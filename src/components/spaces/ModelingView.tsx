import { useCallback, useEffect } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Mono } from '@/components/ui/mono'
import { CourseIndex } from '@/components/learn/CourseIndex'
import { CourseOverviewPanel } from '@/components/learn/CourseOverviewPanel'
import { GuideIndex } from '@/components/learn/GuideIndex'
import { GuidePanel } from '@/components/learn/GuidePanel'
import { LessonOverviewPanel } from '@/components/learn/LessonOverviewPanel'
import { LockedLesson } from '@/components/learn/LockedLesson'
import { TutorialIndex } from '@/components/tutorial/TutorialIndex'
import { TutorialView } from '@/components/tutorial/TutorialView'
import { MODELING_SPACE, type MeView, type SpaceView } from '@/lib/api'
import {
  getCourse,
  getGuide,
  getLesson,
  listContentIssues,
  listCourses,
  listGuides,
  type Course,
  type Lesson,
} from '@/lib/content'
import { effectiveVisibleAt, isVisible } from '@/lib/content/schedule'
import { formatRoute, type ModelingPage, type Route } from '@/lib/route'
import { getTutorial, listTutorials } from '@/lib/tutorial'
import { isStaff, useAccountStore } from '@/stores/accountStore'
import { useLearnStore } from '@/stores/learnStore'
import { serverNow, useScheduleStore } from '@/stores/scheduleStore'
import { useSpaceStore } from '@/stores/spaceStore'
import { ImportOldProgress } from './ImportOldProgress'
import { LeaveSpace, SpaceAccess } from './SpaceAccess'

type Navigate = (route: Route, options?: { replace?: boolean }) => void

/**
 * modeling 空间（S17b）：nes modeling 的课程、指南、教程搬进学栖之后住的地方。
 *
 * **谁能看什么**：
 * - 指南、教程谁都能看，不用登录——它们本来就是发链接给人看的；在线编译练习框要登录
 * - 课程只给空间成员看（老师、管理员不受限：他们要备课）。没登录、没加入的，课程那一页就地换成门口
 * - 还没到开放时间的课只给标题（老师和管理员例外），开放时间用服务器的钟判
 *
 * 这一整块（连同课程内容的 JSON、KaTeX）是懒加载的：不进 modeling 的人一个字节都不下载。
 * 组队与老师页签在 S17c，那之前那两个地址先落在首页
 */
export function ModelingView({ page, navigate }: { page: ModelingPage; navigate: Navigate }) {
  const me = useAccountStore((s) => s.me)
  const accountLoading = useAccountStore((s) => s.loading)
  const spaces = useSpaceStore((s) => s.spaces)
  const spaceError = useSpaceStore((s) => s.error)
  const loadSpaces = useSpaceStore((s) => s.load)
  const progress = useLearnStore((s) => s.progress)
  const loadProgress = useLearnStore((s) => s.load)
  const overrides = useScheduleStore((s) => s.overrides)
  const loadSchedule = useScheduleStore((s) => s.load)

  const meId = me?.id ?? null
  const space = meId ? spaces?.find((s) => s.id === MODELING_SPACE) : undefined
  const staff = isStaff(me)
  // 刚点完报名时空间列表先变、`me` 晚一拍才重拉回来：以空间列表为准
  const member = space ? space.member : !!me?.spaces?.includes(MODELING_SPACE)
  const canSeeCourses = staff || (member && space?.status !== 'closed')

  useEffect(() => {
    void loadProgress()
  }, [loadProgress])

  useEffect(() => {
    if (meId) void loadSpaces()
  }, [meId, loadSpaces])

  useEffect(() => {
    if (meId && canSeeCourses) void loadSchedule(meId)
  }, [meId, canSeeCourses, loadSchedule])

  const go = useCallback((next: ModelingPage) => navigate({ view: 'modeling', page: next }), [navigate])
  const home = () => go({ kind: 'home' })

  /**
   * 这一节还没开放就返回开放时刻，已开放是 null。**老师和管理员一律 null**：他们要备课。
   * 时刻取 `serverNow()`：系统时间设错的人不该因此提前看到内容
   */
  const lockedAt = (course: Course, lesson: Lesson): number | null => {
    if (staff) return null
    const at = effectiveVisibleAt(course, lesson, overrides)
    return isVisible(at, serverNow()) ? null : at
  }

  // 公开的两页：指南和教程。它们自己管滚动
  if (page.kind === 'guide') {
    const guide = getGuide(page.id)
    return (
      <main className="flex min-h-0 min-w-0 flex-1">
        {guide ? <GuidePanel guide={guide} onBack={home} /> : <Missing what="这篇指南" onBack={home} />}
      </main>
    )
  }
  if (page.kind === 'tutorial') {
    const series = getTutorial(page.series)
    return (
      <main className="flex min-h-0 min-w-0 flex-1">
        {series ? (
          <TutorialView
            series={series}
            partId={page.part}
            onSelectPart={(part) => go({ kind: 'tutorial', series: series.id, part })}
            onBack={home}
            signedIn={!!me}
          />
        ) : (
          <Missing what="这套教程" onBack={home} />
        )}
      </main>
    )
  }

  // 已经知道在里面（`me` 带着）就不用等空间列表：不然每次进来门口都先闪一下「正在读取」
  const access = me && member && !space && !spaceError ? null : (
    <SpaceAccess
      me={me}
      space={space}
      loadError={spaceError}
      onRetry={() => void loadSpaces()}
      onEditProfile={() => navigate({ view: 'settings', section: 'profile' })}
    />
  )

  let body: React.ReactNode
  if (page.kind === 'course' || page.kind === 'lesson') {
    const found =
      page.kind === 'course'
        ? (() => {
            const course = getCourse(page.id)
            return course ? { course, lesson: undefined } : undefined
          })()
        : getLesson(page.id)
    if (!found) {
      body = <Missing what={page.kind === 'course' ? '这门课程' : '这一节课'} onBack={home} />
    } else if (!canSeeCourses) {
      // 别人发来的课程链接：门口就地摆在这里，进去了这一页直接变成那节课，不用再找一遍
      body = accountLoading ? null : <CoursesGate access={access} onBack={home} />
    } else if (!found.lesson) {
      const course = found.course
      body = (
        <CourseOverviewPanel
          course={course}
          progress={progress}
          onBack={home}
          onOpenLesson={(id) => go({ kind: 'lesson', id })}
          lockedAt={(lesson) => lockedAt(course, lesson)}
        />
      )
    } else {
      const { course, lesson } = found
      const locked = lockedAt(course, lesson)
      const toCourse = () => go({ kind: 'course', id: course.id })
      body =
        locked !== null ? (
          <LockedLesson lesson={lesson} visibleAt={locked} onBack={toCourse} />
        ) : (
          <LessonOverviewPanel
            course={course}
            lesson={lesson}
            onBack={toCourse}
            onSelectLesson={(id) => go({ kind: 'lesson', id })}
          />
        )
    }
  } else {
    body = (
      <Home
        me={me}
        space={space}
        member={member}
        canSeeCourses={canSeeCourses}
        access={access}
        progress={progress}
        go={go}
      />
    )
  }

  // key 跟着页面走：换一节课就是新的一页，滚动回到顶上
  return (
    <main key={formatRoute({ view: 'modeling', page })} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
      {body}
    </main>
  )
}

function Home({
  me,
  space,
  member,
  canSeeCourses,
  access,
  progress,
  go,
}: {
  me: MeView | null
  space: SpaceView | undefined
  member: boolean
  canSeeCourses: boolean
  access: React.ReactNode
  progress: ReturnType<typeof useLearnStore.getState>['progress']
  go: (page: ModelingPage) => void
}) {
  const issues = listContentIssues()
  return (
    <>
      <header className="mx-auto flex max-w-2xl flex-col gap-3 px-5 pt-6">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold">modeling</h1>
          {me && member && <Badge variant="outline">已加入</Badge>}
          <div className="flex-1" />
          {me && member && space && <LeaveSpace space={space} />}
        </div>
        <p className="text-muted-foreground">数学建模训练营的课程、指南和教程。</p>
        {access}
      </header>

      {canSeeCourses && (
        <CourseIndex
          courses={listCourses()}
          progress={progress}
          onOpen={(id) => go({ kind: 'course', id })}
          action={<ImportOldProgress />}
        />
      )}
      <div className={canSeeCourses ? undefined : 'pt-6'}>
        <TutorialIndex series={listTutorials()} onOpen={(id) => go({ kind: 'tutorial', series: id, part: null })} />
        <GuideIndex guides={listGuides()} onOpen={(id) => go({ kind: 'guide', id })} />
      </div>

      {import.meta.env.DEV && issues.errors.length > 0 && (
        <div className="mx-auto mb-6 max-w-2xl rounded-lg border border-destructive/30 bg-destructive/5 p-3">
          <Mono className="text-destructive">{issues.errors.length} 处课程内容格式错误（npm run content:check）</Mono>
          <ul className="mt-1 flex flex-col gap-0.5">
            {issues.errors.slice(0, 5).map((e, i) => (
              <li key={i} className="text-sm text-destructive">
                {e.source} · {e.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

function CoursesGate({ access, onBack }: { access: React.ReactNode; onBack: () => void }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 px-5 py-6">
      <Button variant="ghost" size="sm" className="-ml-2 gap-1.5 self-start" onClick={onBack}>
        <ArrowLeft className="size-3.5" />
        modeling
      </Button>
      <h1 className="text-xl font-semibold">课程只给 modeling 空间里的人看</h1>
      {access}
    </div>
  )
}

function Missing({ what, onBack }: { what: string; onBack: () => void }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-1 flex-col gap-3 px-5 py-6">
      <Button variant="ghost" size="sm" className="-ml-2 gap-1.5 self-start" onClick={onBack}>
        <ArrowLeft className="size-3.5" />
        modeling
      </Button>
      <p>找不到{what}。可能是链接抄错了，或者内容改过名字。</p>
    </div>
  )
}
