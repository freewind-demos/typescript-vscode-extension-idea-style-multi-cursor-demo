import { strict as assert } from 'node:assert'
import Module = require('node:module')

type PositionLike = {
  readonly line: number
  readonly character: number
}

type ModuleWithLoad = typeof Module & {
  _load(request: string, parent: NodeModule | null, isMain: boolean): unknown
}

class Position {
  readonly line: number
  readonly character: number

  constructor(line: number, character: number) {
    this.line = line
    this.character = character
  }
}

class Selection {
  readonly anchor: Position
  readonly active: Position

  constructor(anchor: PositionLike, active: PositionLike) {
    this.anchor = new Position(anchor.line, anchor.character)
    this.active = new Position(active.line, active.character)
  }

  get start(): Position {
    return comparePosition(this.anchor, this.active) <= 0 ? this.anchor : this.active
  }

  get end(): Position {
    return comparePosition(this.anchor, this.active) <= 0 ? this.active : this.anchor
  }

  isEqual(other: Selection): boolean {
    return (
      this.anchor.line === other.anchor.line &&
      this.anchor.character === other.anchor.character &&
      this.active.line === other.active.line &&
      this.active.character === other.active.character
    )
  }
}

function comparePosition(left: PositionLike, right: PositionLike): number {
  if (left.line !== right.line) {
    return left.line - right.line
  }

  return left.character - right.character
}

function createSelection(line: number): Selection {
  return new Selection(new Position(line, 0), new Position(line, 0))
}

const activeTextEditor = {
  document: {
    lineCount: 10,
    uri: {
      toString() {
        return 'file:///demo.ts'
      }
    },
    lineAt(line: number) {
      return {
        text: `line-${line}`
      }
    }
  },
  selections: [createSelection(4)]
}

const vscodeStub = {
  Position,
  Selection,
  window: {
    activeTextEditor
  }
}

const moduleWithLoad = Module as ModuleWithLoad
const originalLoad = moduleWithLoad._load

moduleWithLoad._load = function patchedLoad(request: string, parent: NodeModule | null, isMain: boolean) {
  if (request === 'vscode') {
    return vscodeStub
  }

  return originalLoad.call(this, request, parent, isMain)
}

const { addCursorAbove, addCursorBelow, resetIdeaStyleMultiCursor } = require('./IdeaStyleMultiCursor')

try {
  resetIdeaStyleMultiCursor()

  addCursorBelow()
  assert.deepEqual(
    activeTextEditor.selections.map((selection: Selection) => selection.active.line),
    [4, 5]
  )

  activeTextEditor.selections = [createSelection(7), createSelection(8)]
  resetIdeaStyleMultiCursor()

  addCursorBelow()
  assert.deepEqual(
    activeTextEditor.selections.map((selection: Selection) => selection.active.line),
    [7, 8, 9]
  )

  addCursorBelow()
  assert.deepEqual(
    activeTextEditor.selections.map((selection: Selection) => selection.active.line),
    [7, 8, 9]
  )

  addCursorAbove()
  assert.deepEqual(
    activeTextEditor.selections.map((selection: Selection) => selection.active.line),
    [7, 8]
  )

  console.log('IdeaStyleMultiCursor.test passed')
} finally {
  moduleWithLoad._load = originalLoad
}
