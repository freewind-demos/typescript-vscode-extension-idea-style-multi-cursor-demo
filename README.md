# TypeScript VS Code Extension IDEA Style Multi Cursor Demo

这个 Demo 用一个最小 VS Code Extension 验证一件事：

把 VS Code 原生“向上/向下添加光标”改成 IntelliJ IDEA 风格。

目标行为：

- 初始 1 个光标
- 按一次“向下” -> 变 2 个光标
- 紧接着按一次“向上” -> 回到 1 个光标
- 继续按一次“向上” -> 变成“基准光标 + 上方 1 个光标”

也就是：

上下不是在“当前最后一个光标”基础上继续叠加。

而是始终围绕“第一次开始扩展时的基准光标”计算，彼此可抵消。

## 快速开始

### 环境要求

- Node.js 18+
- pnpm
- VS Code

### 安装依赖

```bash
cd /Volumes/SN550-2T/freewind-demos/typescript-vscode-extension-idea-style-multi-cursor-demo
pnpm install
```

### 编译

```bash
pnpm run build
```

### 调试运行

直接用该插件启动一个vscode

```
code --new-window $(pwd) --extensionDevelopmentPath=$(pwd)
```

或者

1. 用 VS Code 打开这个 Demo 目录
2. 按 `F5`
3. 会弹出一个新的 `Extension Development Host`
4. 在新窗口里打开任意文本文件
5. 从命令面板执行：
   - `IDEA Style Multi Cursor: Add Cursor Below`
   - `IDEA Style Multi Cursor: Add Cursor Above`

## 绑定成你习惯的快捷键

这个 Demo 现在已内置：

- `Ctrl+Shift+Option+Down` -> `IDEA Style Multi Cursor: Add Cursor Below`
- `Ctrl+Shift+Option+Up` -> `IDEA Style Multi Cursor: Add Cursor Above`

如果你本机还有别的规则抢这两个键，用户 `keybindings.json` 优先级更高，可再手动加：

```json
[
  {
    "key": "ctrl+shift+alt+down",
    "command": "-editor.action.insertCursorBelow"
  },
  {
    "key": "ctrl+shift+alt+up",
    "command": "-editor.action.insertCursorAbove"
  },
  {
    "key": "ctrl+shift+alt+down",
    "command": "ideaStyleMultiCursor.addCursorBelow",
    "when": "editorTextFocus"
  },
  {
    "key": "ctrl+shift+alt+up",
    "command": "ideaStyleMultiCursor.addCursorAbove",
    "when": "editorTextFocus"
  }
]
```

macOS 下这里的 `Option` 就是 `Alt`。

## 原理

核心不是“再添一个光标”。

核心是维护两个状态：

1. `baseSelections`

第一次开始这轮多光标扩展时的原始光标集合。

2. `offset`

相对 `baseSelections` 的有符号位移：

- `0` -> 只保留基准光标
- `1` -> 基准 + 下方 1 行
- `2` -> 基准 + 下方 1 行 + 下方 2 行
- `-1` -> 基准 + 上方 1 行

于是：

- `down` -> `offset + 1`
- `up` -> `offset - 1`

所以 `down` 后马上 `up`，自然回到 `0`，也就只剩基准光标。

## 边界与取舍

这个 Demo 故意只做最小实现，取舍如下：

- 支持多个初始光标：会把每个初始光标都按同样 offset 复制
- 支持普通 selection：会整体平移 anchor / active
- 到达文件顶部或底部时会裁剪，不会越界
- 如果你手动点鼠标、切文件、或自己改了 selections，下次执行命令会自动把“当前状态”当成新的 base

## 关键代码

- `src/IdeaStyleMultiCursor.ts`
  - 状态机
  - selection 平移
  - 抵消逻辑
- `src/extension.ts`
  - VS Code 命令注册入口

## 结论

这个行为可以通过 VS Code Extension 实现。

不需要魔改 VS Code 内核。

本质就是：

不要调用内置“继续堆叠光标”的命令。

而是自己维护“基准光标 + 偏移量”，然后直接回写 `editor.selections`。
