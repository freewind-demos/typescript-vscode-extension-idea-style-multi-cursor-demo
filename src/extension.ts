import * as vscode from 'vscode'
import {
  addCursorAbove,
  addCursorBelow,
  resetIdeaStyleMultiCursor
} from './IdeaStyleMultiCursor'

// 扩展激活入口。
export function activate(context: vscode.ExtensionContext): void {
  // 注册“向下添加光标”命令。
  const addBelowDisposable = vscode.commands.registerCommand(
    'ideaStyleMultiCursor.addCursorBelow',
    addCursorBelow
  )
  // 注册“向上添加光标”命令。
  const addAboveDisposable = vscode.commands.registerCommand(
    'ideaStyleMultiCursor.addCursorAbove',
    addCursorAbove
  )
  // 注册“重置基准光标”命令。
  const resetDisposable = vscode.commands.registerCommand(
    'ideaStyleMultiCursor.reset',
    resetIdeaStyleMultiCursor
  )

  // 统一交给 VS Code 管理释放。
  context.subscriptions.push(addBelowDisposable, addAboveDisposable, resetDisposable)
}

// 扩展停用钩子。
export function deactivate(): void {
  // 当前 demo 无需额外清理。
}
