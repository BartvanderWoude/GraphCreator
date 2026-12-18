import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Lexer } from 'yaml'

const ROOT = 'src'
const ALLOWED = /https?:\/\/|licen[cs]e|copyright|yaml-language-server/i

const yamlFiles = readdirSync(ROOT, { recursive: true })
  .filter((file) => /\.ya?ml$/.test(file))
  .map((file) => join(ROOT, file))
  .sort()

let found = 0
for (const file of yamlFiles) {
  let offset = 0
  const text = readFileSync(file, 'utf8')
  for (const token of new Lexer().lex(text)) {
    const start = text.indexOf(token, offset)
    if (start !== -1) offset = start + token.length
    if (!token.startsWith('#') || ALLOWED.test(token)) continue
    const before = text.slice(0, start).split('\n')
    console.error(
      `${file}:${before.length}:${before.at(-1).length + 1}: error no-yaml-comments: Remove this comment; say it in the test that reads the fixture.`,
    )
    found++
  }
}

if (found > 0) {
  console.error(`\nFound ${found} YAML comment${found === 1 ? '' : 's'}.`)
  process.exit(1)
}
