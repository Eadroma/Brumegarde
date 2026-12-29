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
