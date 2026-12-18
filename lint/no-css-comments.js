import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'src'
const ALLOWED = /licen[cs]e|copyright|https?:\/\/|prettier-ignore|stylelint-/i

const cssFiles = readdirSync(ROOT, { recursive: true })
  .filter((file) => file.endsWith('.css'))
  .map((file) => join(ROOT, file))
  .sort()

const blankStrings = (css) =>
  css.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (text) =>
    ' '.repeat(text.length),
  )

let found = 0
for (const file of cssFiles) {
  const css = readFileSync(file, 'utf8')
  for (const match of blankStrings(css).matchAll(/\/\*[\s\S]*?\*\//g)) {
    if (ALLOWED.test(css.slice(match.index, match.index + match[0].length)))
      continue
    const before = css.slice(0, match.index).split('\n')
    console.error(
      `${file}:${before.length}:${before.at(-1).length + 1}: error no-css-comments: Remove this comment and let the selector and custom property names say it.`,
    )
    found++
  }
}

if (found > 0) {
  console.error(`\nFound ${found} CSS comment${found === 1 ? '' : 's'}.`)
  process.exit(1)
}
