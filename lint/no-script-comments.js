import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = 'scripts'
const LANGUAGES = { '.py': 'python', '.R': 'r', '.r': 'r' }
const ALLOWED =
  /https?:\/\/|^#\s*(noqa|type:|pylint:|pragma|ruff:|mypy:|isort:|fmt:|nolint|nocov|styler:)|^#.*coding[:=]/i
const LICENSE = /licen[cs]e|copyright|spdx-/i
const PYTHON_STRING_PREFIX = /^[rbuf]{0,2}$/i

export function findComments(text, language) {
  const comments = []
  let lastCode
  let seenCode = false
  let i = 0

  const lineStart = (at) => text.lastIndexOf('\n', at - 1) + 1
  const lineEnd = (at) => {
    const end = text.indexOf('\n', at)
    return end === -1 ? text.length : end
  }

  while (i < text.length) {
    const char = text[i]

    if (char === '#') {
      const end = lineEnd(i)
      const value = text.slice(i, end)
      const shebang = i === 0 && value.startsWith('#!')
      const license = !seenCode && LICENSE.test(value)
      if (!shebang && !license && !ALLOWED.test(value))
        comments.push({ start: i, end, kind: 'comment' })
      i = end
      continue
    }

    if (char === '"' || char === "'") {
      const triple = language === 'python' && text.startsWith(char.repeat(3), i)
      const quote = triple ? char.repeat(3) : char
      let end = i + quote.length
      while (end < text.length && !text.startsWith(quote, end)) {
        end += text[end] === '\\' ? 2 : 1
      }
      end = Math.min(end + quote.length, text.length)

      const before = text.slice(lineStart(i), i).trim()
      const startsStatement =
        PYTHON_STRING_PREFIX.test(before) &&
        (lastCode === undefined || lastCode === ':')
      const endsStatement = text.slice(end, lineEnd(end)).trim() === ''
      if (language === 'python' && startsStatement && endsStatement) {
        comments.push({ start: i - before.length, end, kind: 'docstring' })
      }
      lastCode = char
      seenCode = true
      i = end
      continue
    }

    if (!/\s/.test(char)) {
      lastCode = char
      seenCode = true
    }
    i++
  }
  return comments
}

export function scriptFiles() {
  return readdirSync(ROOT, { recursive: true })
    .filter((file) => extname(file) in LANGUAGES)
    .map((file) => join(ROOT, file))
    .sort()
}

export const languageOf = (file) => LANGUAGES[extname(file)]

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const messages = {
    comment:
      'Remove this comment and make the code say it; setup and run notes belong in scripts/README.md.',
    docstring:
      'Remove this docstring and make the name say it; setup and run notes belong in scripts/README.md.',
  }
  let found = 0
  for (const file of scriptFiles()) {
    const text = readFileSync(file, 'utf8')
    for (const { start, kind } of findComments(text, languageOf(file))) {
      const before = text.slice(0, start).split('\n')
      console.error(
        `${file}:${before.length}:${before.at(-1).length + 1}: error no-script-comments: ${messages[kind]}`,
      )
      found++
    }
  }
  if (found > 0) {
    console.error(`\nFound ${found} script comment${found === 1 ? '' : 's'}.`)
    process.exit(1)
  }
}
