import { useEffect, useRef } from 'react'
import { Compartment, EditorState } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { oneDark } from '@codemirror/theme-one-dark'
import { HocuspocusProvider } from '@hocuspocus/provider'
import { basicSetup, EditorView } from 'codemirror'
import { latex } from 'codemirror-lang-latex'
import { toast } from 'sonner'
import { yCollab, yUndoManagerKeymap } from 'y-codemirror.next'
import { IndexeddbPersistence } from 'y-indexeddb'
import * as Y from 'yjs'
import { getToken } from '@/lib/api'
import { REVOKED_REASON } from '@/lib/paper/access'
import { anchorRange, locateRange } from '@/lib/paper/anchor'
import { blameRuns, type BlameRun } from '@/lib/paper/blame'
import { collabUrl, docName, TEXT_KEY } from '@/lib/paper/collab'
import { userColor } from '@/lib/paper/colors'
import { findInsertLine } from '@/lib/paper/insert'
import { registerLiveEditor } from '@/lib/paper/live-editor'
import { rememberPaperDoc } from '@/lib/paper/local-cache'
import { useBuildStore } from '@/stores/buildStore'
import { MAX_QUOTE_CHARS, useCommentStore } from '@/stores/commentStore'
import { registerOutlineSource } from '@/stores/outlineStore'
import { usePaperStore } from '@/stores/paperStore'
import { usePresenceStore, type Peer } from '@/stores/presenceStore'
import { useSyncStore } from '@/stores/syncStore'
import { blameGutter, type BlameSource } from './blame-gutter'
import { commentMarks, setCommentMarks, type CommentRange } from './comment-marks'
import { commentAction, replacedFlash, revealReplaced } from './selection-actions'

export interface CollabState {
  /** revoked：服务端收回了这条连接（没权限了、登录过期、文件被删）。编辑器已锁住，不再重连 */
  status: 'connecting' | 'connected' | 'disconnected' | 'revoked'
  /** 本机改了、服务端还没确认的次数 */
  unsynced: number
}

/**
 * 一个文本文件的协同编辑器。
 *
 * 三层东西叠在一起：CodeMirror 负责编辑，Yjs 负责合并多人的改动，Hocuspocus provider
 * 负责和服务端同步。**本机再存一份（IndexedDB）**：断网、刷新、浏览器崩溃时，还没同步出去
 * 的字不会丢，连回来之后 Yjs 自己合并，不会出现「谁覆盖了谁」。
 *
 * 只读（只读成员、审阅的老师、凭分享链接看的人）在两处生效：这里让编辑器不可编辑，服务端在同一条连接上
 * 丢掉他发来的任何改动。前面这一层只是体验，真正挡住的是后面那一层。
 *
 * 连接被服务端收回（被移出、链接被关掉、登录过期……）时编辑器锁住，并报告 revoked。收回不断开 WebSocket，
 * provider 自己察觉不到：不锁的话，人会对着「已连接」一直打字，而字一个也存不上。
 *
 * 选中一段，上面浮出「写批注」（能批注的人才有）。nes modeling 这里还有论文 AI 的几个按钮，学栖不带（S17d）。
 * 编辑器把协同文档登记给 live-editor：「一键加中文」在这份文档里插一行（Ctrl+Z 撤得回来），插完闪一下。
 */
export function PaperEditor({
  paperId,
  fileId,
  path,
  readOnly,
  canComment,
  user,
  onState,
}: {
  paperId: string
  fileId: string
  path: string
  readOnly: boolean
  /** 能写批注：只读成员和审阅的老师也能，凭分享链接看的人不能 */
  canComment: boolean
  user: { id: string; name: string }
  onState: (state: CollabState) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const onStateRef = useRef(onState)
  onStateRef.current = onState
  const pathRef = useRef(path)
  pathRef.current = path
  /** 批注那两个 effect 要够得着这一份文档和编辑器（M6f）。编辑器拆了就置空 */
  const liveRef = useRef<{
    view: EditorView
    ytext: Y.Text
    ready: () => boolean
    writable: () => boolean
  } | null>(null)

  useEffect(() => {
    const parent = host.current
    if (!parent) return
    const name = docName(paperId, fileId)
    const doc = new Y.Doc()
    // 本机这份缓存退出登录时要删：先记下它叫什么（见 lib/paper/local-cache.ts）
    rememberPaperDoc(name)
    const local = new IndexeddbPersistence(name, doc)
    let status: CollabState['status'] = 'connecting'
    const lock = new Compartment()
    const editable = (on: boolean) => [EditorState.readOnly.of(!on), EditorView.editable.of(on)]
    let lockEditor = () => {}
    // 跳到某一行（点了问题清单里的一条）要等内容到了才跳得准：刚挂上时编辑器里还是空的
    let hasContent = false
    let destroyed = false
    let jumpNow = () => {}
    // 和服务端同步过没有（M6d）：替换卡要在同步过的文档上解选区，只有本机那一份的话，队友写的字还没到
    let synced = false
    // 字变了告诉文件栏的「结构」（M6h）。编辑器建好之后才接上
    let notifyOutline = () => {}

    const provider = new HocuspocusProvider({
      url: collabUrl(),
      name,
      document: doc,
      token: () => getToken() ?? '',
      onStatus: ({ status: next }) => {
        // 收回之后自己断开，socket 还会再报一次 disconnected：别把「不能编辑」盖成「离线，改动存在本机」
        if (status === 'revoked') return
        status = next as CollabState['status']
        report()
      },
      onUnsyncedChanges: () => report(),
      onSynced: () => {
        hasContent = true
        synced = true
        jumpNow()
        // 同步完才以编辑器里的字为准（M6h）：之前那份是本机 IndexedDB 里的，可能是好几天前的
        notifyOutline()
      },
      onAuthenticationFailed: () => revoke(),
      // 服务端复查后在协议里关掉这个文档：WebSocket 不断、provider 不重连，状态一直是「已连接」。
      // 只能按理由认；服务端重启时的关闭理由不同，那种紧接着会断线重连
      onClose: ({ event }) => {
        if (event.reason === REVOKED_REASON) revoke()
      },
    })

    function revoke() {
      if (status === 'revoked') return
      status = 'revoked'
      lockEditor()
      provider.disconnect()
      report()
    }

    const awareness = provider.awareness!
    /**
     * 这篇论文的成员名单（名字、颜色都从这里取）。打开论文时去取，可能比编辑器晚到一点；
     * 凭分享链接看的人取不到，一律按「协作者」
     */
    const people = () => usePaperStore.getState().members?.people ?? null
    const peopleIds = () => people()?.map((p) => p.id) ?? []
    // 按成员名单分色：同一篇论文里不重色，别人那边算出来的也是这个颜色
    awareness.setLocalStateField('user', { name: user.name, ...userColor(user.id, peopleIds()) })

    /**
     * 连接状态给上面那个组件，在线的人进 presenceStore（M6f）。
     * 颜色留着：名单上那个点要和他光标同一个颜色，不然「谁是谁」还得靠猜
     */
    function report() {
      const peers: Peer[] = []
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === awareness.clientID) return
        const peer = (state as { user?: { name?: string; color?: string } }).user
        if (peer?.name) peers.push({ clientId, name: peer.name, color: peer.color ?? 'currentColor' })
      })
      usePresenceStore.getState().setPeers(peers)
      onStateRef.current({ status, unsynced: provider.unsyncedChanges })
    }
    awareness.on('change', report)

    /** 点了在线名单里的一个人：跳到他光标所在的那一行，闪一下。返回要提示的话；跳到了是 null */
    const revealPeer = (clientId: number): string | null => {
      const head = (awareness.getStates().get(clientId) as { cursor?: { head?: unknown } } | undefined)?.cursor?.head
      // 他没把光标放在这个文件里（刚切走、或者没聚焦）：awareness 里就没有这一项
      if (!head) return '他这会儿没把光标放在这个文件里。'
      let index: number | null = null
      try {
        const at = Y.createAbsolutePositionFromRelativePosition(Y.createRelativePositionFromJSON(head), doc)
        index = at && at.type === ytext ? at.index : null
      } catch {
        index = null
      }
      if (index === null) return '找不到他的光标在哪儿，他可能刚离开。'
      // 整行闪一下：光标本身是没有宽度的，闪不出来
      const line = view.state.doc.lineAt(Math.min(index, view.state.doc.length))
      revealReplaced(view, line.from, line.to)
      return null
    }

    const ytext = doc.getText(TEXT_KEY)
    const undoManager = new Y.UndoManager(ytext)
    const theme = new Compartment()
    const selectionBar = new Compartment()
    const blameBar = new Compartment()

    /**
     * 逐行作者（M6f）：往文档里那张对照表写一条「我这个客户端号是谁」（Yjs 的 PermanentUserData）。
     * 只读的人不写——服务端本来也会丢掉他的写入。存的是 user id 不是名字：名字会改，id 不会
     */
    const users = new Y.PermanentUserData(doc)
    if (!readOnly) users.setUserMapping(doc, doc.clientID, user.id)

    let blameCache: BlameRun[] = []
    let blameAt = 0
    const blameSource: BlameSource = {
      // 每一行都重算要走一遍整份文档：200 毫秒内复用同一份，看不出来
      runs: () => {
        const now = performance.now()
        if (now - blameAt > 200) {
          blameCache = blameRuns(ytext, users)
          blameAt = now
        }
        return blameCache
      },
      nameOf: (id: string) => {
        const list = people()
        const person = list?.find((p) => p.id === id)
        if (person) return person.name ?? person.email.split('@')[0] ?? person.email
        // 名单读到了却没有他：写过字、后来退出或被移出的人（一律写「协作者」，看着像是现在的成员）
        return list ? '已不在这篇论文里的人' : '协作者'
      },
      colorOf: (id: string) => userColor(id, peopleIds()).color,
      self: user.id,
    }
    const isDark = () => document.documentElement.classList.contains('dark')
    const openComments = () => {
      const build = useBuildStore.getState()
      build.setPane(true)
      build.setTab('comments')
    }
    /**
     * 写批注：把选中的这一段钉在协同文档上（两头各一个 Yjs 相对位置，别人在前面打字它跟着走），
     * 内容到右边那一栏去写。只读成员和审阅的老师走的也是这条路——批注不经协同连接，服务端按会话认人
     */
    const onComment = () => {
      const range = view.state.selection.main
      if (range.empty) return
      const text = view.state.sliceDoc(range.from, range.to)
      // 编辑器和 Yjs 文档在同一个事务里同步，这里对不上说明改动还在路上：这一下不钉
      if (ytext.toString().slice(range.from, range.to) !== text) {
        toast.warning('这一下没取准，再选一次。')
        return
      }
      // 没同步完就钉，位置是钉在本机那一份上的，队友那边解不开
      if (!synced) {
        toast.warning('还没和服务器同步完，等一下再批注。')
        return
      }
      const at = anchorRange(ytext, range.from, range.to)
      useCommentStore.getState().startDraft({
        fileId,
        path: pathRef.current,
        anchorFrom: at.from,
        anchorTo: at.to,
        quote: text.slice(0, MAX_QUOTE_CHARS),
      })
      openComments()
    }
    const pickComment = (id: string) => {
      useCommentStore.getState().focus(id)
      openComments()
    }

    const view = new EditorView({
      parent,
      state: EditorState.create({
        doc: ytext.toString(),
        extensions: [
          // 撤销走 Yjs 的 UndoManager，而且要排在 basicSetup 前面：两份撤销历史同时生效时，
          // Ctrl+Z 会撤掉协作者刚打的字
          keymap.of(yUndoManagerKeymap),
          basicSetup,
          latex({ enableLinting: false }),
          EditorView.lineWrapping,
          yCollab(ytext, awareness, { undoManager }),
          lock.of(editable(!readOnly)),
          // 只读的人也有这个浮层：能批注就给（凭分享链接看的人不能）
          selectionBar.of(canComment ? commentAction(onComment) : []),
          commentMarks(pickComment),
          blameBar.of(usePaperStore.getState().blame ? blameGutter(blameSource) : []),
          replacedFlash,
          EditorView.updateListener.of((update) => {
            if (update.docChanged) notifyOutline()
          }),
          theme.of(isDark() ? oneDark : []),
          baseTheme,
        ],
      }),
    })
    lockEditor = () => view.dispatch({ effects: [lock.reconfigure(editable(false)), selectionBar.reconfigure([])] })
    liveRef.current = {
      view,
      ytext,
      ready: () => synced && !destroyed,
      writable: () => !readOnly && status !== 'revoked',
    }

    jumpNow = () => {
      const jump = usePaperStore.getState().pendingJump
      if (destroyed || !hasContent || !jump || jump.fileId !== fileId) return
      const text = view.state.doc
      let line = jump.line
      // 点论文结构跳过来的（M6h）：行号来自服务器上读的那份，可能差几行，按那一行的原文在附近再对一次。
      // 对不上又还没同步完：本机那份多半是旧的，等同步完再跳
      if (jump.text !== undefined) {
        const found = findInsertLine(text.toString(), jump.line, jump.text)
        if (found === null && !synced) return
        if (found !== null) line = found
      }
      const target = text.line(Math.min(Math.max(1, line), text.lines))
      view.dispatch({
        selection: { anchor: target.from },
        effects: EditorView.scrollIntoView(
          target.from,
          jump.align === 'start' ? { y: 'start', yMargin: 32 } : { y: 'center' },
        ),
      })
      view.focus()
      usePaperStore.getState().clearJump()
    }
    // 本机 IndexedDB 里有这份文件时，它往往比服务端先到，有内容就能跳；第一次打开的文件本机是空的，得等服务端
    void local.whenSynced.then(() => {
      if (ytext.length === 0) return
      hasContent = true
      jumpNow()
    })
    // 文件栏的「结构」要这个文件现在的字（M6h）。登记取字的函数，字变了只通知一声
    const outline = registerOutlineSource({
      fileId,
      text: () => view.state.doc.toString(),
      ready: () => synced && !destroyed,
    })
    notifyOutline = outline.changed

    // 「→」要知道光标在哪个文件的哪一行（M6c1）。登记取值的函数：光标每动一下不必通知谁
    const unregisterSync = useSyncStore.getState().registerEditor({
      fileId,
      path: () => pathRef.current,
      line: () => view.state.doc.lineAt(view.state.selection.main.head).number,
    })
    // 「一键加中文」要的是文档本身：在这里插一行
    const unregisterLive = registerLiveEditor({
      paperId,
      fileId,
      path: () => pathRef.current,
      ytext,
      ready: () => synced && !destroyed,
      writable: () => !readOnly && status !== 'revoked',
      reveal: (from, to) => {
        if (destroyed) return
        revealReplaced(view, from, to)
        view.focus()
      },
    })

    // 文件本来就开着时点问题，编辑器不会重建，靠订阅接住这次跳转
    const unsubscribe = usePaperStore.subscribe((state, prev) => {
      if (state.pendingJump && state.pendingJump !== prev.pendingJump) jumpNow()
      // 成员名单比编辑器晚到（或者有人进出了）：颜色按新名单重排，「谁写的」那道竖条上的名字跟着换
      if (state.members !== prev.members) {
        awareness.setLocalStateField('user', { name: user.name, ...userColor(user.id, peopleIds()) })
      }
      if (state.blame !== prev.blame || (state.blame && state.members !== prev.members)) {
        view.dispatch({ effects: blameBar.reconfigure(state.blame ? blameGutter(blameSource) : []) })
      }
    })

    // 在线名单里点了谁（M6f）
    const unsubscribePresence = usePresenceStore.subscribe((state, prev) => {
      if (!state.request || state.request === prev.request) return
      const problem = revealPeer(state.request.clientId)
      usePresenceStore.getState().clearRequest()
      if (problem) toast.info(problem)
    })

    // 应用在深浅色之间切换时，编辑器跟着换：默认高亮是按浅色底配的，放在深色底上看不清
    const observer = new MutationObserver(() => {
      view.dispatch({ effects: theme.reconfigure(isDark() ? oneDark : []) })
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    return () => {
      // 先放手再拆：放手时结构还要取这个文件最后的字
      outline.release()
      notifyOutline = () => {}
      destroyed = true
      liveRef.current = null
      unregisterSync()
      unregisterLive()
      unsubscribe()
      unsubscribePresence()
      // 换文件就换一拨人：旧的那一拨不能留在名单上
      usePresenceStore.getState().setPeers([])
      observer.disconnect()
      awareness.off('change', report)
      view.destroy()
      provider.destroy()
      undoManager.destroy()
      void local.destroy()
      doc.destroy()
    }
  }, [paperId, fileId, readOnly, canComment, user.id, user.name])

  /**
   * 批注钉在哪儿（M6f）。服务端只存两头的 Yjs 相对位置，解开要这份协同文档，所以只能在这里解：
   * 解得开的画上底色，解不开的报上去（连着两次、而且过了保护期才真删，见 commentStore）。
   *
   * 隔一会儿重解一遍，而不是只在清单变化时解：队友删字、恢复版本都会挪动位置，
   * 那些改动不经过这个组件，只在协同文档里发生
   */
  const comments = useCommentStore((s) => s.comments)
  useEffect(() => {
    const sweep = () => {
      const live = liveRef.current
      if (!live || !live.ready()) return
      const store = useCommentStore.getState()
      const ranges: CommentRange[] = []
      for (const comment of comments) {
        if (comment.fileId !== fileId) continue
        const at = locateRange(live.ytext, { from: comment.anchorFrom, to: comment.anchorTo })
        if (at) {
          ranges.push({ id: comment.id, from: at.from, to: at.to, resolved: comment.resolvedAt !== null })
          store.reportAlive(comment.id)
        } else if (live.writable()) {
          // 只读的人不报：他那边解不开多半是他这条连接的事，不该由他删掉全队的批注
          store.reportGone(comment.id)
        }
      }
      live.view.dispatch({ effects: setCommentMarks.of(ranges) })
    }
    sweep()
    const timer = setInterval(sweep, 1500)
    return () => clearInterval(timer)
  }, [comments, fileId])

  /**
   * 批注栏里点了一条：滚过去、闪一下（借的是替换卡那个闪，两处都是「看这儿」）。
   * 点的那一条在别的文件里时，是先切文件、这个组件刚挂上，得等它和服务端同步完才跳得准
   */
  const focused = useCommentStore((s) => s.focused)
  useEffect(() => {
    if (!focused) return
    let cancelled = false
    let tries = 0
    const go = () => {
      const live = liveRef.current
      if (cancelled || !live) return
      if (!live.ready()) {
        if (tries++ < 60) setTimeout(go, 100)
        return
      }
      const comment = useCommentStore.getState().comments.find((c) => c.id === focused)
      if (!comment || comment.fileId !== fileId) return
      const at = locateRange(live.ytext, { from: comment.anchorFrom, to: comment.anchorTo })
      if (at) revealReplaced(live.view, at.from, at.to)
    }
    go()
    return () => {
      cancelled = true
    }
  }, [focused, fileId])

  return <div ref={host} className="h-full min-h-0" aria-label={path} />
}

const baseTheme = EditorView.theme({
  '&': { height: '100%', fontSize: '14px' },
  '.cm-scroller': { fontFamily: 'var(--font-mono, ui-monospace, monospace)', lineHeight: '1.6' },
  '&.cm-focused': { outline: 'none' },
})
