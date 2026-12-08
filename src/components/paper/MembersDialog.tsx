import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Copy, Link2, LoaderCircle, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmButton } from '@/components/ui/confirm-button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ApiError, type ContactView, type PaperPerson, type PaperView } from '@/lib/api'
import { paperApi } from '@/lib/api/papers'
import { capabilitiesOf } from '@/lib/paper/access'
import { useAccountStore } from '@/stores/accountStore'
import { usePaperStore } from '@/stores/paperStore'

type MemberRole = 'editor' | 'viewer'

const MEMBER_ROLE_LABEL: Record<MemberRole, string> = { editor: '可编辑', viewer: '只读' }

/** 名单上怎么称呼一个人：有名字用名字，没有用邮箱 */
const nameOf = (p: { name: string | null; email: string }) => p.name ?? p.email

/** 发出去的链接。落点在 lib/route.ts：/s/:token 只读查看，/j/:token 加入 */
const linkOf = (kind: 's' | 'j', token: string) => `${location.origin}/${kind}/${token}`

/**
 * 一篇论文有谁、怎么把人拉进来（S17d，接 M7b 的成员与链接）。
 *
 * - 挂队伍的论文：成员就是队员，这里只列名单，调整去 modeling 空间的「组队」
 * - 免费论文：只有主人一个人写；能发只读的分享链接
 * - 兑换码开的全权限论文：主人从联系人里加人、改权限、移出，或者发一个加入链接，最多 4 人（含主人）；成员可以自己退出
 *
 * 分享链接是只读的：拿到链接、登录了的人能看正文和 PDF，编译、批注、历史一样都没有。
 * 重置或关掉之后，凭旧链接打开过的人当场就看不了了——这句话写在界面上，主人才知道「收回」是真的收回
 */
export function MembersDialog({
  paper,
  open,
  onOpenChange,
  onLeft,
}: {
  paper: PaperView
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 自己退出之后：这篇论文打不开了，回论文首页 */
  onLeft: () => void
}) {
  const me = useAccountStore((s) => s.me)
  const members = usePaperStore((s) => s.members)
  const loadMembers = usePaperStore((s) => s.loadMembers)
  const caps = capabilitiesOf(paper)
  const [busy, setBusy] = useState(false)
  const [contacts, setContacts] = useState<ContactView[] | null>(null)

  // 打开时重取一次：别人可能刚凭加入链接进来
  useEffect(() => {
    if (!open) return
    if (caps.seeMembers) void loadMembers()
    if (caps.manageMembers) {
      paperApi
        .contacts()
        .then(({ contacts }) => setContacts(contacts))
        .catch(() => setContacts([]))
    }
  }, [open, caps.seeMembers, caps.manageMembers, loadMembers])

  const run = async (action: () => Promise<unknown>, done?: string) => {
    setBusy(true)
    try {
      await action()
      await loadMembers()
      if (done) toast.success(done)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '没成功')
      await loadMembers()
    } finally {
      setBusy(false)
    }
  }

  const leave = async () => {
    if (!me) return
    setBusy(true)
    try {
      await paperApi.removeMember(paper.id, me.id)
      toast.success('已退出这篇论文')
      onOpenChange(false)
      onLeft()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '没退出成')
    } finally {
      setBusy(false)
    }
  }

  const people = members?.people ?? []
  const links = members?.links ?? null
  const full = members ? people.length >= members.limit : false

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{caps.share || caps.manageMembers ? '成员与分享' : '成员'}</DialogTitle>
          <DialogDescription>
            {paper.teamId
              ? `这是队伍「${paper.teamName}」的论文：成员就是队员，在 modeling 空间的「组队」里调整。`
              : paper.tier === 'free'
                ? '免费论文只有主人一个人写，不能加人。用兑换码开一篇全权限论文，就能拉人一起写。'
                : members
                  ? `最多 ${members.limit} 人，含主人。`
                  : null}
          </DialogDescription>
        </DialogHeader>

        {caps.seeMembers && (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-medium text-muted-foreground">
              成员{members ? ` ${people.length}/${members.limit}` : ''}
            </h3>
            {!members ? (
              <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
            ) : (
              <ul className="divide-y rounded-md border">
                {people.map((person) => (
                  <PersonRow
                    key={person.id}
                    person={person}
                    self={person.id === me?.id}
                    manage={caps.manageMembers && person.role !== 'owner'}
                    leave={caps.leave && person.id === me?.id}
                    busy={busy}
                    onRole={(role) => void run(() => paperApi.setMemberRole(paper.id, person.id, role))}
                    onRemove={() => void run(() => paperApi.removeMember(paper.id, person.id), `已移出${nameOf(person)}`)}
                    onLeave={() => void leave()}
                  />
                ))}
              </ul>
            )}
          </section>
        )}

        {caps.manageMembers && members && (
          <AddFromContacts
            contacts={(contacts ?? []).filter((c) => !people.some((p) => p.id === c.id))}
            loading={contacts === null}
            full={full}
            busy={busy}
            onAdd={(userId, role) => void run(() => paperApi.addMember(paper.id, userId, role), '已加进来')}
          />
        )}

        {caps.manageMembers && members && (
          <LinkSection
            kind="join"
            hint={`点开就成了成员，权限是下面选的那一种。人满（${members.limit} 人）之后再点开的人进不来。`}
            url={links?.join ? linkOf('j', links.join) : null}
            busy={busy}
            role={links?.joinRole ?? null}
            onOpen={(role) => void run(() => paperApi.openJoinLink(paper.id, role ?? 'editor'))}
            onClose={() => void run(() => paperApi.closeJoinLink(paper.id), '加入链接已关掉')}
          />
        )}

        {caps.share && members && (
          <LinkSection
            kind="share"
            hint="登录了的人凭这个链接能看正文和 PDF，不能编译、批注、修改。重置或关掉之后，凭旧链接打开过的人当场就看不了了。"
            url={links?.share ? linkOf('s', links.share) : null}
            busy={busy}
            role={null}
            onOpen={() => void run(() => paperApi.openShareLink(paper.id))}
            onClose={() => void run(() => paperApi.closeShareLink(paper.id), '只读链接已关掉')}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function PersonRow({
  person,
  self,
  manage,
  leave,
  busy,
  onRole,
  onRemove,
  onLeave,
}: {
  person: PaperPerson
  self: boolean
  /** 主人看别人：能改权限、能移出 */
  manage: boolean
  /** 成员看自己：能退出 */
  leave: boolean
  busy: boolean
  onRole: (role: MemberRole) => void
  onRemove: () => void
  onLeave: () => void
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <span className="font-medium">{nameOf(person)}</span>
        {self && <span className="ml-1.5 text-xs text-muted-foreground">（你）</span>}
        <span className="ml-2 text-xs text-muted-foreground">
          {[person.className, person.name ? person.email : null].filter(Boolean).join(' · ')}
        </span>
      </div>
      {manage && person.role !== 'owner' ? (
        <Select value={person.role} disabled={busy} onValueChange={(v) => onRole(v as MemberRole)}>
          <SelectTrigger size="sm" className="w-24 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(MEMBER_ROLE_LABEL) as MemberRole[]).map((role) => (
              <SelectItem key={role} value={role}>
                {MEMBER_ROLE_LABEL[role]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <span className="text-xs text-muted-foreground">
          {person.role === 'owner' ? '主人' : MEMBER_ROLE_LABEL[person.role]}
        </span>
      )}
      {manage && (
        <ConfirmButton confirmLabel="确定移出？" disabled={busy} onConfirm={onRemove}>
          移出
        </ConfirmButton>
      )}
      {leave && (
        <ConfirmButton confirmLabel="确定退出？" disabled={busy} onConfirm={onLeave}>
          退出
        </ConfirmButton>
      )}
    </li>
  )
}

function AddFromContacts({
  contacts,
  loading,
  full,
  busy,
  onAdd,
}: {
  contacts: ContactView[]
  loading: boolean
  full: boolean
  busy: boolean
  onAdd: (userId: string, role: MemberRole) => void
}) {
  const [userId, setUserId] = useState('')
  const [role, setRole] = useState<MemberRole>('editor')
  const picked = contacts.some((c) => c.id === userId) ? userId : ''
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-medium text-muted-foreground">从联系人里加</h3>
      {loading ? (
        <LoaderCircle className="size-4 animate-spin text-muted-foreground" />
      ) : contacts.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          联系人是一起写过论文、在过同一支队的人。还没有的话，发下面的加入链接给他。
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Select value={picked} disabled={busy || full} onValueChange={setUserId}>
            <SelectTrigger size="sm" className="min-w-0 flex-1 text-xs">
              <SelectValue placeholder={full ? '人满了' : '选一个人'} />
            </SelectTrigger>
            <SelectContent>
              {contacts.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {nameOf(c)}
                  {c.className ? ` · ${c.className}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={role} disabled={busy || full} onValueChange={(v) => setRole(v as MemberRole)}>
            <SelectTrigger size="sm" className="w-24 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(MEMBER_ROLE_LABEL) as MemberRole[]).map((r) => (
                <SelectItem key={r} value={r}>
                  {MEMBER_ROLE_LABEL[r]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            className="h-8"
            disabled={busy || full || !picked}
            onClick={() => {
              onAdd(picked, role)
              setUserId('')
            }}
          >
            加进来
          </Button>
        </div>
      )}
    </section>
  )
}

function LinkSection({
  kind,
  hint,
  url,
  role,
  busy,
  onOpen,
  onClose,
}: {
  /** join：加入链接，点开就成了成员；share：只读链接 */
  kind: 'join' | 'share'
  hint: string
  url: string | null
  /** 加入链接带权限；只读链接是 null */
  role: MemberRole | null
  busy: boolean
  onOpen: (role: MemberRole | null) => void
  onClose: () => void
}) {
  const joinLink = kind === 'join'
  const title = joinLink ? '加入链接' : '只读链接'
  const Icon = joinLink ? UserPlus : Link2
  const [pickedRole, setPickedRole] = useState<MemberRole>(role ?? 'editor')
  const copy = () => {
    if (!url) return
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success('链接已复制'))
      .catch(() => toast.error('没复制成，手动选中链接复制'))
  }
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5" />
        {title}
        {url && role && <span>· 加入后{MEMBER_ROLE_LABEL[role]}</span>}
      </h3>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {url ? (
        <div className="flex flex-wrap items-center gap-2">
          <input
            readOnly
            value={url}
            aria-label={title}
            onFocus={(e) => e.target.select()}
            className="h-8 min-w-0 flex-1 rounded-md border bg-muted/40 px-2 font-mono text-xs"
          />
          <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={copy}>
            <Copy className="size-3.5" />
            复制
          </Button>
          <ConfirmButton
            confirmLabel="旧链接作废？"
            disabled={busy}
            onConfirm={() => onOpen(joinLink ? (role ?? pickedRole) : null)}
          >
            重置
          </ConfirmButton>
          <ConfirmButton confirmLabel="确定关掉？" disabled={busy} onConfirm={onClose}>
            关掉
          </ConfirmButton>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {joinLink && (
            <Select value={pickedRole} disabled={busy} onValueChange={(v) => setPickedRole(v as MemberRole)}>
              <SelectTrigger size="sm" className="w-32 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(MEMBER_ROLE_LABEL) as MemberRole[]).map((r) => (
                  <SelectItem key={r} value={r}>
                    加入后{MEMBER_ROLE_LABEL[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button size="sm" variant="outline" className="h-8" disabled={busy} onClick={() => onOpen(joinLink ? pickedRole : null)}>
            发一个{title}
          </Button>
        </div>
      )}
    </section>
  )
}
