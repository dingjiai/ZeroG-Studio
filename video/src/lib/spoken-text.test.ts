import assert from 'node:assert/strict'
import test from 'node:test'
import { spokenText } from '../../scripts/spoken-text'

test('software tutorial polyphones are pinned without altering character length', () => {
  assert.equal(spokenText('重跑一行命令并微调参数'), '虫跑一航命令并微条参数')
  assert.equal(spokenText('在当前弹窗中把配置当成模板载入'), '在当前坛窗中把配置荡成模板在入')
  assert.equal(spokenText('色调和强调色保持不变'), '色调和强调色保持不变')
})

test('numeric dimensions and ranges expand cleanly for TTS', () => {
  assert.equal(spokenText('输出「2560×1440」约 3~5 秒'), '输出2560乘1440约 3到5 秒')
})
