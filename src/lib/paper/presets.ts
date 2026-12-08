/**
 * 建论文时能选的预设（M6g）。文件本身在服务端（server/src/paper-templates.ts），和原来的基础骨架一起：
 * 建论文、写文件、写文档状态在同一个事务里，要么整篇建好，要么什么都没有。
 *
 * 这里只有界面上要的名字和说明。名字清单和服务端的 PRESET_IDS 必须一致，presets.test.ts 读服务端的源文件核对
 */

export type PaperPreset = 'basic' | 'immc' | 'himcm'

export interface PresetOption {
  id: PaperPreset
  label: string
  /** 选中之后在新建框下面说一句：建出来是什么样 */
  hint: string
}

export const PAPER_PRESETS: readonly PresetOption[] = [
  {
    id: 'basic',
    label: '基础骨架',
    hint: '一个 main.tex：标题、摘要、引言，其余自己加。',
  },
  {
    id: 'immc',
    label: 'IMMC',
    hint: 'IMMC 英文论文（A4、12pt）：摘要页、目录、题目要求的信、引言到结论各节、参考文献、附录和 AI 使用报告，分在 8 个文件里，每页页眉带队号和页码。main.tex 开头写着国际赛和中华赛区的页数要求，建好先改那里的队号和题目。',
  },
  {
    id: 'himcm',
    label: 'HiMCM',
    hint: 'HiMCM 英文论文（A4、12pt）：照官方模板排的摘要页（选题、年份、队号）、目录、引言到结论各节、题目要求的信、参考文献、附录和 AI 使用报告，分在 8 个文件里，每页页眉带队号和页码。main.tex 开头写着 25 页的算法，建好先改那里的队号和选题。',
  },
]
