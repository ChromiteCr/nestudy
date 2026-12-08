/**
 * 字节 → 文本。
 *
 * UTF-8 解不开就退回 GB18030：中文 Windows 上的 Excel 导出 csv、记事本存的 txt、老编辑器存的 tex，
 * 默认都不是 UTF-8。不做这一步的话，学生传上来的东西是一片乱码，而他多半会以为是自己的文件坏了。
 * 作业附件的摘要和导入 Overleaf 项目都走这里。
 */
export function decodeText(input: ArrayBuffer | Uint8Array): { text: string; note?: string } {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return { text: new TextDecoder('utf-8').decode(bytes.subarray(3)) }
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  } catch {
    try {
      return {
        text: new TextDecoder('gb18030').decode(bytes),
        note: '文件不是 UTF-8，按 GB18030 读的；若有乱码，另存为 UTF-8 再传',
      }
    } catch {
      return { text: new TextDecoder('utf-8').decode(bytes), note: '文件编码无法识别，读出来可能有乱码' }
    }
  }
}
