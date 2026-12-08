import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PaperRole, PaperTier } from '../api/types'
import { capabilitiesOf, type PaperCapabilities } from './access'

/**
 * 论文里「这个按钮给不给」（S17d）。
 *
 * 钉住的是三件给错了界面上看不出来、要等别人点了才知道的事：
 * - 凭分享链接看的人只能看：编译、批注、历史、成员名单一样都不给——服务端对他一律 403，给了按钮就是一排点不动的东西
 * - 只读成员、审阅的老师能编译、批注、看历史，但不能改，也不能停手自动编译（服务端对 auto 另卡「能改」）
 * - 成员和链接只给不挂队伍的论文的主人；免费论文能发只读的分享链接，不能加人
 */

const paper = (role: PaperRole, options: { team?: boolean; tier?: PaperTier } = {}) => ({
  role,
  teamId: options.team ? 'team-1' : null,
  tier: options.tier ?? 'full',
})

/** 列出给了的那几样，比逐个断言读得清 */
const granted = (caps: PaperCapabilities) =>
  (Object.keys(caps) as (keyof PaperCapabilities)[]).filter((key) => caps[key]).sort()

test('五种身份：看、审、改、管一档压一档', () => {
  assert.deepEqual(granted(capabilitiesOf(paper('link'))), [])
  const review = ['comment', 'compile', 'history', 'seeMembers']
  assert.deepEqual(granted(capabilitiesOf(paper('teacher'))), review)
  assert.deepEqual(granted(capabilitiesOf(paper('viewer'))), [...review, 'leave'].sort())
  const write = [...review, 'autoCompile', 'edit', 'saveVersions']
  assert.deepEqual(granted(capabilitiesOf(paper('editor'))), [...write, 'leave'].sort())
  assert.deepEqual(
    granted(capabilitiesOf(paper('owner'))),
    [...write, 'deletePaper', 'manageMembers', 'share'].sort(),
  )
})

test('挂队伍的论文：成员和链接都在「组队」里调，主人照样能删论文，队员不能自己退出论文', () => {
  const owner = capabilitiesOf(paper('owner', { team: true }))
  assert.equal(owner.manageMembers, false)
  assert.equal(owner.share, false)
  assert.equal(owner.deletePaper, true)
  assert.equal(owner.seeMembers, true)
  assert.equal(capabilitiesOf(paper('editor', { team: true })).leave, false)
})

test('免费论文：只有主人一个人写，能发只读的分享链接，不能加人', () => {
  const owner = capabilitiesOf(paper('owner', { tier: 'free' }))
  assert.equal(owner.share, true)
  assert.equal(owner.manageMembers, false)
  assert.equal(owner.edit, true)
  assert.equal(owner.compile, true)
})
