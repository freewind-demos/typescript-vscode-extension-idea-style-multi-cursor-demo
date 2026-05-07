import { strict as assert } from 'node:assert'
import { getBoundedOffset } from './getBoundedOffset'

// 造一个最小 selection 形状，足够覆盖算法。
function createSelection(line: number) {
  // 空 selection 的 anchor / active 在同一行。
  return {
    anchor: { line },
    active: { line }
  }
}

// 复现：到底后继续按下，不应继续累计 offset。
assert.equal(getBoundedOffset(3, [createSelection(1)], 1), 1)
assert.equal(getBoundedOffset(3, [createSelection(1)], 2), 1)
assert.equal(getBoundedOffset(3, [createSelection(1)], 999), 1)

// 复现：到底后往上一次，应立即抵消一步。
assert.equal(getBoundedOffset(3, [createSelection(1)], 0), 0)

// 对称验证：到顶后继续按上，不应继续累计 offset。
assert.equal(getBoundedOffset(3, [createSelection(1)], -1), -1)
assert.equal(getBoundedOffset(3, [createSelection(1)], -2), -1)
assert.equal(getBoundedOffset(3, [createSelection(1)], -999), -1)

// 多光标时，只要还有一个初始光标能继续扩展，就允许继续。
assert.equal(getBoundedOffset(5, [createSelection(4), createSelection(1)], 3), 3)
assert.equal(getBoundedOffset(5, [createSelection(4), createSelection(1)], 4), 3)

// 走到这里说明断言都通过。
console.log('getBoundedOffset.test passed')
