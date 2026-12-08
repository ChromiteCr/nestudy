import { usePaperStore } from '@/stores/paperStore'
import { capabilitiesOf } from './access'
import { CTEX_LINE, cjkInsertion } from './cjk'
import { liveEditor, type LiveEditor } from './live-editor'

/**
 * 编译面板上的「一键加中文」（S17d，从 nes modeling 的 assistStore 拆出来；那边是 M6k1）。
 *
 * 编译面板认出「汉字没排出来」时给这个按钮：往主文件 \documentclass 下面加一行 ctex。
 * 切到主文件、等协同同步完、在 Y.Text 上插一行——所以队友实时看得到，学生按 Ctrl+Z 也撤得掉。
 * 已经加载过中文宏包就不插：那说明缺字另有原因，再插一行只会撞上选项冲突。
 * 这一下不经过任何模型，是纯文本规则（cjk.ts）
 */
export interface ActionResult {
  ok: boolean
  note: string
}

export async function addChineseSupport(): Promise<ActionResult> {
  const detail = usePaperStore.getState().detail
  if (!detail) return { ok: false, note: '没有打开的论文。' }
  if (!capabilitiesOf(detail.paper).edit) return { ok: false, note: '这篇论文你现在只能看，不能改。' }
  const main = detail.files.find((f) => f.path === detail.paper.mainPath)
  if (!main) return { ok: false, note: `找不到主文件 ${detail.paper.mainPath}，请在导言区手动加入 ${CTEX_LINE}。` }
  const editor = await openEditor(main.id)
  if (!editor) return { ok: false, note: `${main.path} 没能打开（或者还没连上），请稍后再点一次。` }
  if (!editor.writable()) return { ok: false, note: '编辑器现在写不了（只读，或者连接被收回了）。' }

  const plan = cjkInsertion(editor.ytext.toString())
  if (plan.kind === 'already') {
    return {
      ok: false,
      note: `${main.path} 已经加载了中文宏包（${plan.found}），缺字另有原因，请查看「日志」里的 Missing character。`,
    }
  }
  if (plan.kind === 'no-documentclass') {
    return { ok: false, note: `${main.path} 里没有 \\documentclass，请把 ${CTEX_LINE} 加到导言区。` }
  }
  const write = () => editor.ytext.insert(plan.at, plan.text)
  const doc = editor.ytext.doc
  if (doc) doc.transact(write)
  else write()
  editor.reveal(plan.at + 1, plan.at + plan.text.length)
  return { ok: true, note: `已在 ${main.path} 的导言区加入 ${CTEX_LINE}，重新编译即可。` }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** 要插的文件没开着：切过去，等编辑器挂上、和服务端同步完 */
async function openEditor(fileId: string): Promise<LiveEditor | null> {
  const found = () => {
    const live = liveEditor()
    return live && live.fileId === fileId && live.ready() ? live : null
  }
  const now = found()
  if (now) return now
  if (usePaperStore.getState().selectedFileId !== fileId) usePaperStore.getState().select(fileId)
  const deadline = Date.now() + 8000
  while (Date.now() < deadline) {
    await sleep(100)
    const editor = found()
    if (editor) return editor
  }
  return null
}
