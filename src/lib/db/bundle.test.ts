import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bundleKind } from './bundle'

test('nes modeling 的备份认得出来，哪怕它的版本号和学栖 v1 一样、也带对话', () => {
  // 取自 nes modeling 导出的形状：版本 1，带 conversations、messages，外加作业
  const modeling = { version: 1, exportedAt: 0, conversations: [], messages: [], assignments: [], settings: {} }
  assert.equal(bundleKind(modeling), 'modeling')

  assert.equal(bundleKind({ version: 1, exportedAt: 0, conversations: [], messages: [], settings: {} }), 'nestudy')
  assert.equal(bundleKind({ version: 10, conversations: [], messages: [], boards: [], widgets: [] }), 'nestudy')

  for (const junk of [null, [], 'text', { version: '1', conversations: [], messages: [] }, { conversations: [] }]) {
    assert.equal(bundleKind(junk), 'unknown', JSON.stringify(junk))
  }
})
