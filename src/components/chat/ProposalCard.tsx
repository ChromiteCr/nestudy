import { useState } from 'react'
import {
  Archive,
  CalendarClock,
  Check,
  ChevronRight,
  GraduationCap,
  History,
  Network,
  Puzzle,
  Send,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { TextField } from '@/components/ui/text-field'
import { Mono } from '@/components/ui/mono'
import { useChatStore } from '@/stores/chatStore'
import { usePlanningStore } from '@/stores/planningStore'
import { cn } from '@/lib/utils'
import { ARTIFACT_KIND_LABEL } from '@/lib/artifact-labels'
import { ProposedEventRow } from './ProposedEventRow'
import { WidgetProposalCard } from './WidgetProposalCard'
import {
  APPLICATION_TRACK_LABEL,
  MATERIAL_KIND_LABEL,
  isLegacyProposal,
  type LegacyProposalKind,
  type Message,
  type Proposal,
  type ProposedApplication,
  type Artifact,
  type ProposedArtifact,
  type ProposedCanvasEdge,
  type ProposedGrowthEvent,
  type ProposedNodeNote,
  type ProposedSkill,
} from '@/types'
import { resolveDeadline, type ResolvedDeadline } from '@/lib/capabilities/application'

interface ProposalCardProps {
  message: Message
}

/** AI 提案确认卡：pending 可编辑/确认/忽略；confirmed/dismissed 显示结果态 */
export function ProposalCard({ message }: ProposalCardProps) {
  const proposal = message.proposal!
  if (isLegacyProposal(proposal)) return <LegacyProposalCard message={message} proposal={proposal} />
  if (proposal.kind === 'events') return <EventsProposalCard message={message} proposal={proposal} />
  if (proposal.kind === 'canvas') return <CanvasProposalCard message={message} proposal={proposal} />
  if (proposal.kind === 'artifact') return <ArtifactProposalCard message={message} proposal={proposal} />
  if (proposal.kind === 'application') return <ApplicationProposalCard message={message} proposal={proposal} />
  if (proposal.kind === 'skill') return <SkillProposalCard message={message} proposal={proposal} />
  if (proposal.kind === 'widget')
    return <WidgetProposalCard message={message} proposal={proposal} CardShell={CardShell} />
  return <ProfileProposalCard message={message} proposal={proposal} />
}

function CardShell({
  icon,
  title,
  status,
  resultNote,
  children,
  onConfirm,
  onDismiss,
  confirmLabel = '确认',
}: {
  icon: React.ReactNode
  title: string
  status: Proposal['status']
  resultNote?: string
  children: React.ReactNode
  onConfirm?: () => void
  onDismiss: () => void
  confirmLabel?: string
}) {
  return (
    <div
      className={cn(
        'w-full max-w-[85%] rounded-xl border bg-card p-3 shadow-xs',
        status === 'dismissed' && 'opacity-60',
      )}
    >
      <div className="mb-2 flex items-center gap-2 font-medium">
        {icon}
        <Mono>{title}</Mono>
        {status === 'confirmed' && (
          <Badge className="ml-auto gap-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" variant="outline">
            <Check className="size-3" />
            {resultNote ?? '已确认'}
          </Badge>
        )}
        {status === 'dismissed' && (
          <Badge variant="outline" className="ml-auto text-muted-foreground">
            已忽略
          </Badge>
        )}
      </div>
      {children}
      {status === 'pending' && (
        <div className="mt-3 flex gap-2">
          {onConfirm && (
            <Button size="sm" className="gap-1.5" onClick={onConfirm}>
              <Check className="size-3.5" />
              {confirmLabel}
            </Button>
          )}
          <Button size="sm" variant="outline" className="gap-1.5" onClick={onDismiss}>
            <X className="size-3.5" />
            忽略
          </Button>
        </div>
      )}
    </div>
  )
}

function EventsProposalCard({
  message,
  proposal,
}: {
  message: Message
  proposal: Extract<Proposal, { kind: 'events' }>
}) {
  const confirmProposal = useChatStore((s) => s.confirmProposal)
  const dismissProposal = useChatStore((s) => s.dismissProposal)
  const [events, setEvents] = useState<ProposedGrowthEvent[]>(proposal.events)
  const editable = proposal.status === 'pending'

  const patch = (i: number, next: Partial<ProposedGrowthEvent>) =>
    setEvents((prev) => prev.map((e, idx) => (idx === i ? { ...e, ...next } : e)))

  return (
    <CardShell
      icon={<CalendarClock className="size-4 text-muted-foreground" />}
      title={`事项提案 ${events.length}`}
      status={proposal.status}
      resultNote={proposal.resultNote}
      onConfirm={() => void confirmProposal(message.id, { ...proposal, events })}
      onDismiss={() => void dismissProposal(message.id)}
    >
      <div className="flex flex-col gap-2.5">
        {events.map((e, i) => (
          <ProposedEventRow key={i} event={e} editable={editable} onChange={(next) => patch(i, next)} />
        ))}
      </div>
    </CardShell>
  )
}

function ProfileProposalCard({
  message,
  proposal,
}: {
  message: Message
  proposal: Extract<Proposal, { kind: 'profile' }>
}) {
  const confirmProposal = useChatStore((s) => s.confirmProposal)
  const dismissProposal = useChatStore((s) => s.dismissProposal)
  const { patch } = proposal

  return (
    <CardShell
      icon={<GraduationCap className="size-4 text-muted-foreground" />}
      title="档案更新提案"
      status={proposal.status}
      resultNote={proposal.resultNote}
      onConfirm={() => void confirmProposal(message.id)}
      onDismiss={() => void dismissProposal(message.id)}
    >
      <div className="flex flex-col gap-1">
        {patch.name !== undefined && (
          <p>
            名字：<span className="font-medium">{patch.name}</span>
          </p>
        )}
        {patch.grade !== undefined && (
          <p>
            年级：<span className="font-medium">{patch.grade} 年级</span>
          </p>
        )}
        {patch.curriculum !== undefined && (
          <p>
            课程体系：<span className="font-medium">{patch.curriculum}</span>
          </p>
        )}
        {patch.courses && patch.courses.length > 0 && (
          <div>
            <p className="text-muted-foreground">课程（{patch.courses.length} 门）：</p>
            <ul className="ml-4 list-disc">
              {patch.courses.map((c, i) => (
                <li key={i}>
                  {c.name}（{c.level}
                  {c.currentGrade && ` · 当前 ${c.currentGrade}`}
                  {c.targetGrade && ` → 目标 ${c.targetGrade}`}）
                </li>
              ))}
            </ul>
          </div>
        )}
        {patch.targetSchools && patch.targetSchools.length > 0 && (
          <div>
            <p className="text-muted-foreground">目标学校（{patch.targetSchools.length} 所）：</p>
            <ul className="ml-4 list-disc">
              {patch.targetSchools.map((s, i) => (
                <li key={i}>
                  {s.name}
                  {s.major && ` · ${s.major}`}
                  {s.round && s.round !== 'Other' && ` · ${s.round}`}
                  {s.deadline && ` · ${s.deadline}`}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </CardShell>
  )
}

function CanvasProposalCard({
  message,
  proposal,
}: {
  message: Message
  proposal: Extract<Proposal, { kind: 'canvas' }>
}) {
  const confirmProposal = useChatStore((s) => s.confirmProposal)
  const dismissProposal = useChatStore((s) => s.dismissProposal)
  const [edges, setEdges] = useState<ProposedCanvasEdge[]>(proposal.edges)
  const [notes, setNotes] = useState<ProposedNodeNote[]>(proposal.notes)
  const editable = proposal.status === 'pending'

  const toggleEdge = (i: number, include: boolean) =>
    setEdges((prev) => prev.map((e, idx) => (idx === i ? { ...e, include } : e)))
  const toggleNote = (i: number, include: boolean) =>
    setNotes((prev) => prev.map((n, idx) => (idx === i ? { ...n, include } : n)))

  const count = edges.length + notes.length

  return (
    <CardShell
      icon={<Network className="size-4 text-muted-foreground" />}
      title={`画板提案 ${count}`}
      status={proposal.status}
      resultNote={proposal.resultNote}
      onConfirm={() => void confirmProposal(message.id, { ...proposal, edges, notes })}
      onDismiss={() => void dismissProposal(message.id)}
    >
      <div className="flex flex-col gap-1.5">
        {edges.map((e, i) => (
          <div key={`e${i}`} className="flex items-start gap-2">
            {editable && (
              <Checkbox
                className="mt-1"
                checked={e.include && e.resolved}
                disabled={!e.resolved}
                onCheckedChange={(v) => toggleEdge(i, v === true)}
              />
            )}
            <div className={cn('flex min-w-0 flex-1 flex-col', (!e.include || !e.resolved) && 'opacity-50')}>
              <p>
                <span className="font-medium">{e.sourceLabel}</span>
                <span className="mx-1 text-muted-foreground">→</span>
                <span className="font-medium">{e.targetLabel}</span>
                {!e.resolved && <span className="ml-1 text-sm text-destructive">（节点不存在，无法连接）</span>}
              </p>
              {e.reason && <p className="text-sm text-muted-foreground">{e.reason}</p>}
            </div>
          </div>
        ))}
        {notes.map((n, i) => (
          <div key={`n${i}`} className="flex items-start gap-2">
            {editable && (
              <Checkbox
                className="mt-1"
                checked={n.include && n.resolved}
                disabled={!n.resolved}
                onCheckedChange={(v) => toggleNote(i, v === true)}
              />
            )}
            <div className={cn('flex min-w-0 flex-1 flex-col', (!n.include || !n.resolved) && 'opacity-50')}>
              <p>
                <span className="font-medium">{n.label}</span>
                <span className="ml-1 text-muted-foreground">注解：{n.blurb}</span>
                {!n.resolved && <span className="ml-1 text-sm text-destructive">（节点不存在）</span>}
              </p>
            </div>
          </div>
        ))}
      </div>
    </CardShell>
  )
}

function ArtifactProposalCard({
  message,
  proposal,
}: {
  message: Message
  proposal: Extract<Proposal, { kind: 'artifact' }>
}) {
  const confirmProposal = useChatStore((s) => s.confirmProposal)
  const dismissProposal = useChatStore((s) => s.dismissProposal)
  const saved = usePlanningStore((s) => s.artifacts)
  const [artifacts, setArtifacts] = useState<ProposedArtifact[]>(proposal.artifacts)
  const editable = proposal.status === 'pending'

  const patch = (i: number, next: Partial<ProposedArtifact>) =>
    setArtifacts((prev) => prev.map((a, idx) => (idx === i ? { ...a, ...next } : a)))

  // 追加的目标记录。取不到说明模型给了个不存在的 id——和画板里连不上的边、
  // 写坏时区的申请同一处理：**摊开给用户看，但不让它进库**。
  // 尤其不能悄悄退化成新建，那正是这一项要修的毛病
  const target = (a: ProposedArtifact): Artifact | null =>
    a.artifactId ? (saved.find((x) => x.id === a.artifactId) ?? null) : null
  const broken = (a: ProposedArtifact) => Boolean(a.artifactId) && target(a) === null

  return (
    <CardShell
      icon={<Archive className="size-4 text-muted-foreground" />}
      title={`资产提案 ${artifacts.length}`}
      status={proposal.status}
      resultNote={proposal.resultNote}
      onConfirm={() =>
        void confirmProposal(message.id, {
          ...proposal,
          artifacts: artifacts.map((a) => (broken(a) ? { ...a, include: false } : a)),
        })
      }
      onDismiss={() => void dismissProposal(message.id)}
      confirmLabel="保存"
    >
      <div className="flex flex-col gap-2">
        {artifacts.map((a, i) => {
          const onto = target(a)
          const isAppend = Boolean(a.artifactId)
          const lost = broken(a)
          return (
            <div
              key={i}
              className={cn(
                'flex items-start gap-2 rounded-lg border bg-background/50 p-2',
                lost && 'border-destructive/40',
              )}
            >
              {editable && (
                <Checkbox
                  className="mt-1.5"
                  checked={a.include && !lost}
                  disabled={lost}
                  onCheckedChange={(v) => patch(i, { include: v === true })}
                />
              )}
              <div className={cn('flex min-w-0 flex-1 flex-col gap-1', (!a.include || lost) && 'opacity-50')}>
                <div className="flex items-center gap-1.5">
                  <Badge variant="secondary" className="shrink-0">
                    {ARTIFACT_KIND_LABEL[onto?.kind ?? a.kind]}
                  </Badge>
                  {/*
                    追加时标题不给改：改标题不是「补充」，而且这张卡上改了名，
                    学生会以为自己在编辑那份记录本身。追加就只是往上加东西
                  */}
                  {isAppend ? (
                    <>
                      <Badge variant="outline" className="shrink-0">
                        追加
                      </Badge>
                      <span className="min-w-0 flex-1 truncate font-medium">{onto?.title ?? '（找不到的记录）'}</span>
                    </>
                  ) : editable ? (
                    <TextField
                      label="标题"
                      size="sm"
                      wrapClassName="min-w-0 flex-1"
                      className="font-medium"
                      value={a.title}
                      onChange={(e) => patch(i, { title: e.target.value })}
                    />
                  ) : (
                    <span className="min-w-0 flex-1 truncate font-medium">{a.title}</span>
                  )}
                </div>

                {lost && (
                  <p className="text-sm leading-snug text-destructive">
                    找不到要追加的那份记录，这条不会保存。让学栖重新查一遍再来。
                  </p>
                )}

                {onto && <OriginalDisclosure artifact={onto} />}

                {a.content && (
                  <p className="line-clamp-6 whitespace-pre-wrap text-sm text-muted-foreground">
                    {isAppend && <Mono className="mr-1.5 text-foreground">新增</Mono>}
                    {a.content}
                  </p>
                )}
                {/*
                  「下次会怎么做」单独摆出来，因为它是这段经历里唯一会被将来用上的一句。
                  可改也可以整句删掉——**如果这句话不是他说的，删掉比留着好**
                */}
                {/* 追加不上的那条已经不会进库了，就别再给它可编辑的输入框——
                    能改却存不下，比不给改更让人困惑 */}
                {editable && !lost ? (
                  <TextField
                    label={isAppend ? '下次会怎么做（留空则保留原来那句）' : '下次会怎么做（你的话，可留空）'}
                    size="sm"
                    value={a.takeaway ?? ''}
                    onChange={(e) => patch(i, { takeaway: e.target.value || undefined })}
                  />
                ) : (
                  a.takeaway && (
                    <p className="border-l-2 pl-2.5 text-sm leading-relaxed whitespace-pre-wrap">
                      <Mono className="mr-1.5 text-muted-foreground">下次</Mono>
                      {a.takeaway}
                    </p>
                  )
                )}
                <div className="flex flex-wrap items-center gap-1.5">
                  {a.qa && a.qa.length > 0 && <QaDisclosure qa={a.qa} isAppend={isAppend} />}
                  {a.tags.map((t) => (
                    <Badge key={t} variant="outline">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </CardShell>
  )
}

/**
 * 追加时，把**要加到哪儿去**摊开给他看。
 *
 * 追加最容易出的问题不是写错，是学生**不知道自己在往哪份记录上加**——
 * 卡上只有一段新文字的话，「在原有记录上追加」就成了一句需要他信任的话。
 * 所以原文可展开，并且在收起状态下就写明**它不会被改动**：
 * 追加只增不改这条边界，得让他在按保存之前就看见，而不是写在文档里。
 */
function OriginalDisclosure({ artifact }: { artifact: Artifact }) {
  const [open, setOpen] = useState(false)
  const qaCount = artifact.qa?.length ?? 0
  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-left transition-colors hover:text-foreground"
      >
        <ChevronRight className={cn('size-3 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
        <Mono className="text-muted-foreground">
          {open ? '收起原有记录' : `原有记录${qaCount > 0 ? ` ${qaCount} 组原话` : ''}，不会被改动`}
        </Mono>
      </button>
      {open && (
        <div className="mt-1.5 flex flex-col gap-1.5 border-l-2 pl-2.5">
          <p className="line-clamp-[12] text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
            {artifact.content}
          </p>
          {artifact.takeaway && (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              <Mono className="mr-1.5 text-muted-foreground">原来的「下次」</Mono>
              {artifact.takeaway}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * 访谈原话，可展开。
 *
 * 在此之前这里只有一个「N 组问答」的计数，而**这张卡是学生唯一一次能纠正原话的机会**——
 * 一旦确认，`qa` 就只剩模型和检索读得到，界面上再也看不见（直到 `ReflectionReader`）。
 * 让他在按「保存」之前能核对一遍自己到底说了什么，这是「记录」这件事的底线。
 *
 * 默认收着：多数时候他想看的是整理稿；但收着不等于藏起来，标题上写着有几组。
 */
function QaDisclosure({ qa, isAppend }: { qa: NonNullable<ProposedArtifact['qa']>; isAppend?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-left transition-colors hover:text-foreground"
      >
        <ChevronRight className={cn('size-3 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
        <Mono className="text-muted-foreground">
          {open ? '收起原话' : `${qa.length} 组${isAppend ? '新问答' : '问答'}（你的原话）`}
        </Mono>
      </button>
      {open && (
        <div className="mt-1.5 flex flex-col gap-2 border-l-2 pl-2.5">
          {qa.map((pair, i) => (
            <div key={i} className="flex flex-col gap-0.5">
              <p className="text-xs leading-relaxed text-muted-foreground">{pair.question}</p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{pair.answer}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const MATERIAL_STATUS_LABEL = { todo: '未开始', draft: '草稿中', done: '已完成' } as const

function ApplicationProposalCard({
  message,
  proposal,
}: {
  message: Message
  proposal: Extract<Proposal, { kind: 'application' }>
}) {
  const confirmProposal = useChatStore((s) => s.confirmProposal)
  const dismissProposal = useChatStore((s) => s.dismissProposal)
  const [applications, setApplications] = useState<ProposedApplication[]>(proposal.applications)
  const editable = proposal.status === 'pending'

  const patch = (i: number, next: Partial<ProposedApplication>) =>
    setApplications((prev) => prev.map((a, idx) => (idx === i ? { ...a, ...next } : a)))

  // 卡片上直接给北京时间：截止写的是学校当地时间，学生要的是"我这边几点"。
  // 换算不出来的（时区写坏了）就不可勾选——跟画板提案里连不上的边同一处理：
  // 让用户看见模型写了什么、错在哪，但不让这种记录进库
  const resolved = applications.map((a) =>
    resolveDeadline({ date: a.deadline, time: a.deadlineTime, timeZone: a.deadlineTimeZone }),
  )
  const usable = (i: number) => !('error' in resolved[i])

  return (
    <CardShell
      icon={<Send className="size-4 text-muted-foreground" />}
      title={`申请提案 ${applications.length}`}
      status={proposal.status}
      resultNote={proposal.resultNote}
      onConfirm={() =>
        void confirmProposal(message.id, {
          ...proposal,
          applications: applications.map((a, i) => ({ ...a, include: a.include && usable(i) })),
        })
      }
      onDismiss={() => void dismissProposal(message.id)}
    >
      <div className="flex flex-col gap-2">
        {applications.map((a, i) => {
          const included = a.include && usable(i)
          return (
            <div key={i} className="flex items-start gap-2 rounded-lg border bg-background/50 p-2">
              {editable && (
                <Checkbox
                  className="mt-1.5"
                  checked={included}
                  disabled={!usable(i)}
                  onCheckedChange={(v) => patch(i, { include: v === true })}
                />
              )}
              <div className={cn('flex min-w-0 flex-1 flex-col gap-1', !included && 'opacity-50')}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{a.schoolName}</span>
                  <Badge variant="secondary">{APPLICATION_TRACK_LABEL[a.track]}</Badge>
                  {a.id && <Badge variant="outline">更新已有记录</Badge>}
                </div>
                <Mono className="text-muted-foreground">
                  {a.deadline} {a.deadlineTime} {a.deadlineTimeZone}
                  {'error' in resolved[i] ? (
                    <span className="ml-1 text-destructive">
                      （{(resolved[i] as { error: string }).error}无法记录这一条）
                    </span>
                  ) : (
                    <>
                      {' '}
                      · 北京时间 {(resolved[i] as ResolvedDeadline).beijing} ·{' '}
                      {(resolved[i] as ResolvedDeadline).countdown}
                    </>
                  )}
                </Mono>
                {a.materials.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {a.materials.map((m, mi) => (
                      <Badge key={mi} variant="outline" className="font-normal">
                        {m.label || MATERIAL_KIND_LABEL[m.kind]} · {MATERIAL_STATUS_LABEL[m.status]}
                      </Badge>
                    ))}
                  </div>
                )}
                {a.notes && <p className="text-sm text-muted-foreground">{a.notes}</p>}
              </div>
            </div>
          )
        })}
      </div>
    </CardShell>
  )
}

function SkillProposalCard({
  message,
  proposal,
}: {
  message: Message
  proposal: Extract<Proposal, { kind: 'skill' }>
}) {
  const confirmProposal = useChatStore((s) => s.confirmProposal)
  const dismissProposal = useChatStore((s) => s.dismissProposal)
  const [skills, setSkills] = useState<ProposedSkill[]>(proposal.skills)
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const editable = proposal.status === 'pending'

  const patch = (i: number, next: Partial<ProposedSkill>) =>
    setSkills((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...next } : s)))

  return (
    <CardShell
      icon={<Puzzle className="size-4 text-muted-foreground" />}
      title={`技能提案 ${skills.length}`}
      status={proposal.status}
      resultNote={proposal.resultNote}
      onConfirm={() => void confirmProposal(message.id, { ...proposal, skills })}
      onDismiss={() => void dismissProposal(message.id)}
      confirmLabel="存进技能库"
    >
      <div className="flex flex-col gap-2">
        {skills.map((s, i) => {
          const usable = s.errors.length === 0 && s.manifest !== null
          return (
            <div key={i} className="flex items-start gap-2 rounded-lg border bg-background/50 p-2">
              {editable && (
                <Checkbox
                  className="mt-1.5"
                  checked={s.include && usable}
                  disabled={!usable}
                  onCheckedChange={(v) => patch(i, { include: v === true })}
                />
              )}
              <div className={cn('flex min-w-0 flex-1 flex-col gap-1', (!s.include || !usable) && 'opacity-60')}>
                {s.manifest ? (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-medium">{s.manifest.displayName}</span>
                      <Mono className="text-muted-foreground">{s.manifest.name}</Mono>
                      {s.replacesId && <Badge variant="outline">覆盖同名技能</Badge>}
                    </div>
                    <p className="text-2xs text-muted-foreground">{s.manifest.description}</p>
                    {/* 授权范围要在确认之前看得见——这是白名单机制唯一能被用户验证的时刻 */}
                    <Mono className="break-all text-muted-foreground">
                      {s.manifest.readOnly
                        ? '未声明能力，按只读运行'
                        : `能力：${s.manifest.capabilities.join(' · ')}`}
                    </Mono>
                  </>
                ) : (
                  <span className="font-medium text-destructive">这份 SKILL.md 解析不通过</span>
                )}

                {s.errors.length > 0 && (
                  <ul className="flex flex-col gap-0.5">
                    {s.errors.map((e, ei) => (
                      <li key={ei} className="text-sm text-destructive">
                        {e}
                      </li>
                    ))}
                  </ul>
                )}

                <button
                  type="button"
                  className="self-start text-sm text-muted-foreground underline-offset-2 hover:underline"
                  onClick={() => setOpenIndex(openIndex === i ? null : i)}
                >
                  {openIndex === i ? '收起原文' : '看 SKILL.md 原文'}
                </button>
                {openIndex === i && (
                  <pre className="max-h-72 overflow-auto rounded-sm border bg-muted/40 p-2 text-2xs whitespace-pre-wrap">
                    {s.text}
                  </pre>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </CardShell>
  )
}

const LEGACY_TITLE: Record<LegacyProposalKind, string> = {
  import: '导入提案',
  activities: '活动提案',
  narrative: '叙事线提案',
}

/**
 * S7 及以前的提案，**只渲染不执行**。
 *
 * 这些卡片躺在用户的历史会话里，删掉类型等于让那段历史崩掉；但它们指向的是
 * 已经不存在的数据形状，再让人点「确认」只会写出错的东西。折中就是：
 * 已确认的照常显示结果，还挂着 pending 的说明白已失效，只留「忽略」。
 */
function LegacyProposalCard({
  message,
  proposal,
}: {
  message: Message
  proposal: Extract<Proposal, { kind: LegacyProposalKind }>
}) {
  const dismissProposal = useChatStore((s) => s.dismissProposal)
  const lines =
    proposal.kind === 'import'
      ? [...proposal.events.map((e) => `${e.title} · ${e.date}`), ...proposal.tasks.map((t) => `${t.title} · ${t.dueDate}`)]
      : proposal.kind === 'activities'
        ? proposal.activities.map((a) => a.title)
        : proposal.edges.map((e) => `${e.sourceLabel} → ${e.targetLabel}`)

  return (
    <CardShell
      icon={<History className="size-4 text-muted-foreground" />}
      title={LEGACY_TITLE[proposal.kind]}
      status={proposal.status}
      resultNote={proposal.resultNote}
      onDismiss={() => void dismissProposal(message.id)}
    >
      <div className="flex flex-col gap-0.5 text-muted-foreground">
        {lines.map((line, i) => (
          <p key={i} className="truncate">
            {line}
          </p>
        ))}
        {proposal.status === 'pending' && (
          <p className="mt-1.5 text-sm">这张卡片来自旧版本的数据格式，已无法确认。需要的话把内容重新说一遍即可。</p>
        )}
      </div>
    </CardShell>
  )
}
