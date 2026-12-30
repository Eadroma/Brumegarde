import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)
const checked = new Set<string>()
for (const config of [
  'tsconfig.json',
  'tsconfig.node.json',
  'tsconfig.tools.json',
  'tsconfig.worker.json',
  'tsconfig.engine.json',
]) {
  const project = ts.getParsedCommandLineOfConfigFile(
    config,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic(d) {
        throw Error(String(d.messageText))
      },
    },
  )
  assert.ok(project?.options.strict && project.options.noEmitOnError, config)
  for (const path of project.fileNames) checked.add(resolve(path))
}
for (const path of tracked) {
  assert.doesNotMatch(path, /\.[cm]?jsx?$|^[^/]+\.html$/i)
  if (path.endsWith('.sh'))
    assert.doesNotMatch(
      readFileSync(path, 'utf8'),
      /(?:node|node_bin["}]*)\s+(?:-[ep]|--eval|--print|<<)/,
    )
  if (path.endsWith('.html'))
    assert.doesNotMatch(
      readFileSync(path, 'utf8'),
      /<script\b(?![^>]*\bsrc=)|\son\w+\s*=/i,
    )
  if (!/\.[cm]?tsx?$/.test(path)) continue
  assert.ok(checked.has(resolve(path)), path + ' hors contrôle')
  const source = readFileSync(path, 'utf8')
  assert.doesNotMatch(source, /@ts-(?:ignore|nocheck|expect-error)/)
  function visit(node: ts.Node) {
    assert.notEqual(node.kind, ts.SyntaxKind.AnyKeyword, path)
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(path, source, ts.ScriptTarget.Latest))
}
// Détecter aussi les accès à une valeur non typée provenant d’une bibliothèque.
const unsafe = new Set<string>()
for (const config of [
  'tsconfig.json',
  'tsconfig.tools.json',
  'tsconfig.node.json',
]) {
  const project = ts.getParsedCommandLineOfConfigFile(
    config,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic() {
        throw Error(config)
      },
    },
  )
  assert.ok(project)
  const program = ts.createProgram(project.fileNames, project.options)
  const checker = program.getTypeChecker()
  for (const source of program.getSourceFiles()) {
    if (!checked.has(resolve(source.fileName))) continue
    function inspect(node: ts.Node) {
      if (
        (ts.isPropertyAccessExpression(node) ||
          ts.isElementAccessExpression(node)) &&
        checker.getTypeAtLocation(node.expression).flags & ts.TypeFlags.Any
      ) {
        const line =
          source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
        unsafe.add(
          source.fileName +
            ':' +
            line +
            ' ' +
            node.getText(source).slice(0, 55),
        )
      }
      ts.forEachChild(node, inspect)
    }
    inspect(source)
  }
}
assert.equal(unsafe.size, 0, [...unsafe].join('\n'))
