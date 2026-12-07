import { useState } from 'react'
import { toast } from 'sonner'
import { ArrowRight, Loader2, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ApiError, GRADES, NetworkError, type ProfileInput, type SchoolStatus } from '@/lib/api'
import { useAccountStore } from '@/stores/accountStore'
import { cn } from '@/lib/utils'

/**
 * 账号资料（S17a）：真实姓名、在校与否、年级班级、学校码。资料门和设置里用的是同一张表。
 *
 * 这些存在服务器上，老师名单上认人靠它——和上面那份只在本机的「档案」是两回事。
 *
 * 几条规矩都是服务器定的，这里只是照着画：
 * - 交的永远是**新约定**（带 schoolStatus）。只交名字服务器回 400；
 *   交旧站那种「姓名 + 班级」的话，名字可疑只排审核、不暂停，和下面那句提醒就对不上了
 * - **名字改了才试判**。一个早就在校的学生只是补个年级，不该被提醒「会被暂停」
 * - **从别的状态转成在校才要学校码**；已经在校的改资料不用再输
 * - 老师只要名字
 */

/** 和服务器比「名字变没变」用同一个口径：首尾空白去掉，中间连着的空白并成一个 */
function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

interface AccountProfileFormProps {
  /** gate：资料门，填完才放行；settings：设置里改资料，可以取消 */
  mode: 'gate' | 'settings'
  /** 存好了。资料门不用它：资料齐了门自己就消失了 */
  onDone?: () => void
  onCancel?: () => void
}

export function AccountProfileForm({ mode, onDone, onCancel }: AccountProfileFormProps) {
  const me = useAccountStore((s) => s.me)!
  const saveProfile = useAccountStore((s) => s.saveProfile)
  const checkName = useAccountStore((s) => s.checkName)
  const teacher = me.role === 'teacher'

  const [name, setName] = useState(me.name ?? '')
  const [status, setStatus] = useState<SchoolStatus | null>(me.schoolStatus ?? null)
  const [grade, setGrade] = useState(me.grade ?? '')
  const [className, setClassName] = useState(me.className ?? '')
  const [schoolCode, setSchoolCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  /** 名字判出驳回时的原因。有它就先提醒，不直接交 */
  const [nameWarning, setNameWarning] = useState<string | null>(null)
  /** 设置里从在校改成校外：免费通道当场就停，改回来要学校码，所以先确认一次 */
  const [confirmingOut, setConfirmingOut] = useState(false)
  const [busy, setBusy] = useState(false)

  const needsCode = !teacher && status === 'in_school' && me.schoolStatus !== 'in_school'
  const leavingSchool = mode === 'settings' && !teacher && me.schoolStatus === 'in_school' && status === 'out_of_school'
  const complete =
    !!name.trim() &&
    (teacher ||
      status === 'out_of_school' ||
      (status === 'in_school' && !!grade && !!className.trim() && (!needsCode || !!schoolCode.trim())))

  const input = (): ProfileInput => {
    const trimmedName = normalizeName(name)
    if (teacher) return { name: trimmedName, schoolStatus: me.schoolStatus ?? 'in_school' }
    if (status === 'out_of_school') return { name: trimmedName, schoolStatus: 'out_of_school' }
    return {
      name: trimmedName,
      schoolStatus: 'in_school',
      grade,
      className: className.trim(),
      ...(needsCode ? { schoolCode: schoolCode.trim() } : {}),
    }
  }

  /**
   * 交之前过两道：名字像不像名字（改了才问）、是不是要离校（设置里才问）。
   * `skip` 记下已经被确认过的那几道，「仍然提交」之后不再拦同一道
   */
  const submit = async (skip: { name?: boolean; leaving?: boolean } = {}) => {
    if (!complete || busy) return
    setBusy(true)
    setCodeError(null)
    try {
      const trimmedName = normalizeName(name)
      if (!skip.name && trimmedName !== normalizeName(me.name ?? '')) {
        const verdict = await checkName(trimmedName)
        if (verdict.verdict === 'reject') {
          setNameWarning(verdict.reason)
          return
        }
      }
      if (!skip.leaving && leavingSchool) {
        setConfirmingOut(true)
        return
      }
      const next = await saveProfile(input())
      setNameWarning(null)
      setConfirmingOut(false)
      // 暂停了就什么都不说：整个界面马上换成暂停页，那一页会讲清楚
      if (next.suspended) return
      if (mode === 'settings') toast.success('资料已保存')
      onDone?.()
    } catch (error) {
      if (error instanceof ApiError && error.code === 'school_code_invalid') {
        setCodeError(error.message)
      } else if (error instanceof NetworkError) {
        toast.error('连不上服务器，过一会儿再试')
      } else {
        toast.error(error instanceof Error ? error.message : '保存失败')
      }
    } finally {
      setBusy(false)
    }
  }

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') void submit()
  }

  return (
    <div className="flex flex-col gap-4">
      <TextField
        label="真实姓名"
        value={name}
        maxLength={40}
        autoFocus={mode === 'gate'}
        hint="老师的名单上靠它认人。"
        onChange={(e) => {
          setName(e.target.value)
          setNameWarning(null)
        }}
        onKeyDown={onEnter}
      />

      {nameWarning && (
        <Notice tone="warn">
          <p>
            「{normalizeName(name)}」看起来不像真实姓名：{nameWarning}。
            <strong className="font-medium">照这样提交，账号会被暂停</strong>，等管理员看过再定。
          </p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setNameWarning(null)}>
              回去改
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void submit({ name: true })}>
              仍然提交
            </Button>
          </div>
        </Notice>
      )}

      {!teacher && (
        <>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="在校还是校外">
            <Choice
              selected={status === 'in_school'}
              title="在校"
              detail="凭学校码开免费通道"
              onClick={() => {
                setStatus('in_school')
                setConfirmingOut(false)
              }}
            />
            <Choice
              selected={status === 'out_of_school'}
              title="不在校"
              detail="免费通道要管理员开通"
              onClick={() => setStatus('out_of_school')}
            />
          </div>

          {status === 'in_school' && (
            <>
              {/* 两格底边对齐：年级的标签在框外、班级的在框上，提示放到整行下面，不然班级会被顶高一截 */}
              <div className="flex flex-col gap-1.5">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-medium">年级</span>
                    <Select value={grade} onValueChange={setGrade}>
                      <SelectTrigger className="w-full data-[size=default]:h-13">
                        <SelectValue placeholder="选一个" />
                      </SelectTrigger>
                      <SelectContent>
                        {GRADES.map((g) => (
                          <SelectItem key={g} value={g}>
                            {g}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                  <TextField
                    label="班级"
                    wrapClassName="self-end"
                    value={className}
                    maxLength={20}
                    onChange={(e) => setClassName(e.target.value)}
                    onKeyDown={onEnter}
                  />
                </div>
                <span className="text-xs text-muted-foreground">班级照学校的叫法写，例：高二3班。</span>
              </div>

              {needsCode && (
                <TextField
                  label="学校码"
                  value={schoolCode}
                  maxLength={64}
                  autoComplete="off"
                  className="font-mono tracking-wider uppercase"
                  hint={
                    codeError ? (
                      <span className="text-destructive">{codeError}</span>
                    ) : (
                      '找老师要。没有学校码就先选「不在校」，拿到码再到 设置 → 档案 里改。'
                    )
                  }
                  onChange={(e) => {
                    setSchoolCode(e.target.value)
                    setCodeError(null)
                  }}
                  onKeyDown={onEnter}
                />
              )}
            </>
          )}

          {status === 'out_of_school' && (
            <p className="text-xs text-muted-foreground">
              不在校的账号用不了免费通道，自带 API Key 照常能用；需要免费通道的话请管理员开通。
            </p>
          )}
        </>
      )}

      {confirmingOut && (
        <Notice tone="warn">
          <p>
            改成不在校之后，<strong className="font-medium">免费通道立刻停用</strong>（自带 Key 照常）；以后改回在校，要重新输学校码。
          </p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void submit({ name: true, leaving: true })}>
              确定改成不在校
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirmingOut(false)}>
              算了
            </Button>
          </div>
        </Notice>
      )}

      {!nameWarning && !confirmingOut && (
        <div className="flex gap-2">
          <Button className="gap-1.5" disabled={!complete || busy} onClick={() => void submit()}>
            {busy ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              mode === 'gate' && <ArrowRight className="size-3.5" />
            )}
            {mode === 'gate' ? '进去' : '保存'}
          </Button>
          {onCancel && (
            <Button variant="ghost" disabled={busy} onClick={onCancel}>
              取消
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function Choice({
  selected,
  title,
  detail,
  onClick,
}: {
  selected: boolean
  title: string
  detail: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'flex flex-col items-start gap-0.5 rounded-md border px-3 py-2 text-left transition-colors',
        selected ? 'border-foreground/60 bg-accent' : 'hover:bg-accent/50',
      )}
    >
      <span className="text-sm font-medium">{title}</span>
      <span className="text-xs text-muted-foreground">{detail}</span>
    </button>
  )
}

function Notice({ tone, children }: { tone: 'warn'; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'flex gap-2 rounded-md border px-3 py-2.5 text-sm',
        tone === 'warn' && 'border-amber-500/40 bg-amber-500/5',
      )}
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
