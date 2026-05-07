import * as vscode from 'vscode'
import { getBoundedOffset } from './getBoundedOffset'

// 记录当前 editor 对应的基准状态。
type EditorState = {
  // 记录当前 editor 的文档 uri，切文件时要失效。
  readonly uri: string
  // 记录初始 selections，后续所有上下扩展都从这里推导。
  readonly baseSelections: readonly vscode.Selection[]
  // 记录相对初始光标的有符号偏移量。
  readonly offset: number
  // 记录这次状态理论上应该渲染出的 selections。
  readonly renderedSelections: readonly vscode.Selection[]
}

// 保存一次会话内的状态。
let editorState: EditorState | undefined

// 向下扩展一个层级。
export function addCursorBelow(): void {
  // 统一走偏移更新逻辑。
  updateSelections(1)
}

// 向上扩展一个层级。
export function addCursorAbove(): void {
  // 统一走偏移更新逻辑。
  updateSelections(-1)
}

// 主动重置基准光标。
export function resetIdeaStyleMultiCursor(): void {
  // 清空缓存状态。
  editorState = undefined
}

// 按 delta 更新当前 editor 的多光标。
function updateSelections(delta: number): void {
  // 没有活动 editor 时直接退出。
  const editor = vscode.window.activeTextEditor

  // 无法编辑时不给任何副作用。
  if (!editor) {
    return
  }

  // 若当前 selections 与缓存不一致，则从当前状态重新建 base。
  const state = getOrCreateState(editor)
  // 新 offset 要先按文档边界裁剪，避免到底/到顶后继续累计。
  const nextOffset = getBoundedOffset(editor.document.lineCount, state.baseSelections, state.offset + delta)
  // 用新 offset 推导完整 selections。
  const nextSelections = buildSelections(editor.document, state.baseSelections, nextOffset)
  // 若渲染结果没变，保留旧 offset，避免在边界偷偷累计一步。
  const appliedOffset = areSelectionsEqual(nextSelections, state.renderedSelections)
    ? state.offset
    : nextOffset

  // 写回 editor selections。
  editor.selections = nextSelections
  // 刷新缓存状态。
  editorState = {
    uri: editor.document.uri.toString(),
    baseSelections: state.baseSelections,
    offset: appliedOffset,
    renderedSelections: nextSelections
  }
}

// 读取可复用状态；若上下文已变化则重建。
function getOrCreateState(editor: vscode.TextEditor): EditorState {
  // 当前 editor 的基础信息。
  const currentUri = editor.document.uri.toString()
  const currentSelections = editor.selections

  // 同一文档且 selections 未被外部改动时，沿用现有状态。
  if (
    editorState &&
    editorState.uri === currentUri &&
    areSelectionsEqual(editorState.renderedSelections, currentSelections)
  ) {
    return editorState
  }

  // 否则以当前 selections 作为新的 base。
  const nextState: EditorState = {
    uri: currentUri,
    baseSelections: currentSelections.map(cloneSelection),
    offset: 0,
    renderedSelections: currentSelections.map(cloneSelection)
  }

  // 缓存新状态。
  editorState = nextState

  return nextState
}

// 基于 baseSelections 与 offset 生成最终多光标集合。
function buildSelections(
  document: vscode.TextDocument,
  baseSelections: readonly vscode.Selection[],
  offset: number
): vscode.Selection[] {
  // 用 map 存去重后的 selection。
  const selectionMap = new Map<string, vscode.Selection>()
  // 从 0 走到 offset，保证“向上/向下”都包含 base 本身。
  const stepCount = Math.abs(offset)
  // 根据 offset 符号决定方向。
  const direction = Math.sign(offset)

  // 每个 base selection 都复制一列。
  for (const baseSelection of baseSelections) {
    // 第 0 步就是原始光标。
    for (let step = 0; step <= stepCount; step += 1) {
      // 当前副本相对 base 的行偏移。
      const lineDelta = step * direction
      // 生成平移后的 selection。
      const nextSelection = translateSelection(document, baseSelection, lineDelta)
      // 生成稳定 key 供去重。
      const key = serializeSelection(nextSelection)

      // 重复时只保留一份。
      selectionMap.set(key, nextSelection)
    }
  }

  // VS Code 期望 selections 按文档顺序排列，便于显示稳定。
  return [...selectionMap.values()].sort(compareSelections)
}

// 平移 selection 的起止行，列号按目标行长度裁剪。
function translateSelection(
  document: vscode.TextDocument,
  selection: vscode.Selection,
  lineDelta: number
): vscode.Selection {
  // 先平移 anchor。
  const nextAnchor = translatePosition(document, selection.anchor, lineDelta)
  // 再平移 active。
  const nextActive = translatePosition(document, selection.active, lineDelta)

  // 保持原 selection 的方向。
  return new vscode.Selection(nextAnchor, nextActive)
}

// 平移 position 的行号。
function translatePosition(
  document: vscode.TextDocument,
  position: vscode.Position,
  lineDelta: number
): vscode.Position {
  // 行号要限制在文档范围内。
  const nextLine = clamp(position.line + lineDelta, 0, document.lineCount - 1)
  // 列号要限制在目标行长度内。
  const nextCharacter = clamp(position.character, 0, document.lineAt(nextLine).text.length)

  // 返回新位置。
  return new vscode.Position(nextLine, nextCharacter)
}

// 比较两组 selections 是否完全一致。
function areSelectionsEqual(
  left: readonly vscode.Selection[],
  right: readonly vscode.Selection[]
): boolean {
  // 长度先比。
  if (left.length !== right.length) {
    return false
  }

  // 逐个比较。
  return left.every((selection, index) => selection.isEqual(right[index]))
}

// 复制 selection，避免直接复用可变数组引用。
function cloneSelection(selection: vscode.Selection): vscode.Selection {
  // 用新实例复制值。
  return new vscode.Selection(selection.anchor, selection.active)
}

// 把 selection 转成稳定字符串。
function serializeSelection(selection: vscode.Selection): string {
  // 同时编码 anchor 与 active，兼容非空 selection。
  return [
    selection.anchor.line,
    selection.anchor.character,
    selection.active.line,
    selection.active.character
  ].join(':')
}

// 排序规则：先按起点，再按终点。
function compareSelections(left: vscode.Selection, right: vscode.Selection): number {
  // 先比 start line。
  if (left.start.line !== right.start.line) {
    return left.start.line - right.start.line
  }

  // 再比 start character。
  if (left.start.character !== right.start.character) {
    return left.start.character - right.start.character
  }

  // 再比 end line。
  if (left.end.line !== right.end.line) {
    return left.end.line - right.end.line
  }

  // 最后比 end character。
  return left.end.character - right.end.character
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
