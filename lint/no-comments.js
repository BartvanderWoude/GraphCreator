const TOOL_DIRECTIVE =
  /^[\s*]*(prettier-ignore|oxlint-(disable|enable)|eslint-(disable|enable)|eslint\s|globals?\s|v8 ignore|c8 ignore|istanbul ignore|@vitest-environment|@jsx|@vite-ignore|[#@]__(PURE|NO_SIDE_EFFECTS)__)/
const TRIPLE_SLASH_DIRECTIVE = /^\/\s*<(reference|amd-module|amd-dependency)\s/
const TS_SUPPRESSION = /^[\s*]*@ts-(ignore|expect-error|nocheck)\b/
const LICENSE = /licen[cs]e|copyright|spdx-|©|\(c\)/i
const LINK = /https?:\/\/\S+|\bRFC[ -]?\d+/i

const rule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow comments, doc comments included. Only licence headers, tool directives and comments that link an external source are allowed.',
    },
    schema: [],
    messages: {
      comment:
        'Remove this comment and fix what it explains: put a unit or role in the name, a constraint in a type or a test. Do not reword it or move it elsewhere. Only licence headers, tool directives and comments linking an external source (issue, RFC, paper, vendor docs) are allowed.',
      suppression:
        'Remove this TypeScript suppression and fix the type error it hides.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode

    return {
      'Program:exit'(program) {
        const firstCode =
          program.body.length > 0
            ? program.body[0].range[0]
            : sourceCode.text.length

        for (const comment of sourceCode.getAllComments()) {
          if (comment.type !== 'Line' && comment.type !== 'Block') continue
          const value = comment.value
          if (TS_SUPPRESSION.test(value)) {
            context.report({ loc: comment.loc, messageId: 'suppression' })
            continue
          }
          if (TOOL_DIRECTIVE.test(value)) continue
          if (comment.type === 'Line' && TRIPLE_SLASH_DIRECTIVE.test(value))
            continue
          if (comment.range[1] <= firstCode && LICENSE.test(value)) continue
          if (LINK.test(value)) continue
          context.report({ loc: comment.loc, messageId: 'comment' })
        }
      },
    }
  },
}

export default {
  meta: { name: 'graphcreator' },
  rules: { 'no-comments': rule },
}
