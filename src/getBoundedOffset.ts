// 只关心行号，避免测试时依赖真实 VS Code 运行时。
type PositionLike = {
  readonly line: number
}

// 只抽取本算法需要的最小 selection 形状。
type SelectionLike = {
  readonly anchor: PositionLike
  readonly active: PositionLike
}

// 计算目标 offset 在当前文档边界内的有效值。
export function getBoundedOffset(
  lineCount: number,
  baseSelections: readonly SelectionLike[],
  targetOffset: number
): number {
  // 空文档或空 selection 时，直接回到 0。
  if (lineCount <= 0 || baseSelections.length === 0) {
    return 0
  }

  // 向下最多能扩多少步。
  const maxOffsetDown = Math.max(...baseSelections.map((selection) => getMaxOffsetDown(lineCount, selection)))
  // 向上最多能扩多少步。
  const maxOffsetUp = Math.max(...baseSelections.map(getMaxOffsetUp))

  // 把目标 offset 限制在可达范围内。
  return clamp(targetOffset, -maxOffsetUp, maxOffsetDown)
}

// 计算一个 selection 向下最多还能移动多少步。
function getMaxOffsetDown(lineCount: number, selection: SelectionLike): number {
  // 只要 anchor / active 有一个还能继续向下，selection 就还会变化。
  return Math.max(lineCount - 1 - selection.anchor.line, lineCount - 1 - selection.active.line)
}

// 计算一个 selection 向上最多还能移动多少步。
function getMaxOffsetUp(selection: SelectionLike): number {
  // 只要 anchor / active 有一个还能继续向上，selection 就还会变化。
  return Math.max(selection.anchor.line, selection.active.line)
}

// 普通数值裁剪。
function clamp(value: number, min: number, max: number): number {
  // 小于下限时取下限。
  if (value < min) {
    return min
  }

  // 大于上限时取上限。
  if (value > max) {
    return max
  }

  // 其余原样返回。
  return value
}
