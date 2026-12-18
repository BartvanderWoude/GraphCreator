const TOOL_DIRECTIVE =
  /^[\s*]*(prettier-ignore|oxlint-(disable|enable)|eslint-(disable|enable)|eslint\s|globals?\s|v8 ignore|c8 ignore|istanbul ignore|@vitest-environment|@jsx|@vite-ignore|[#@]__(PURE|NO_SIDE_EFFECTS)__)/
const TRIPLE_SLASH_DIRECTIVE = /^\/\s*<(reference|amd-module|amd-dependency)\s/
const TS_SUPPRESSION = /^[\s*]*@ts-(ignore|expect-error|nocheck)\b/
const LICENSE = /licen[cs]e|copyright|spdx-|©|\(c\)/i
const LINK = /https?:\/\/\S+|\bRFC[ -]?\d+/i
const CONTRACT_BODIES = new Set([
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration',
  'TSEnumDeclaration',
  'ClassDeclaration',
])

const isDocComment = (comment) =>
  comment.type === 'Block' && comment.value.startsWith('*')

const rule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow comments, except licence headers, tool directives, doc comments on exported API, and comments that link an issue or RFC.',
    },
    schema: [],
    messages: {
      comment:
        'Remove this comment and make the code say it (rename, extract or type it). Kept only: licence headers, tool directives, doc comments on exports, and comments linking an issue or RFC.',
      suppression:
        'Remove this TypeScript suppression and fix the type error it hides.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode
    const text = sourceCode.text
    const exported = []

    const collect = (node) => exported.push(node)

    return {
      ExportNamedDeclaration: collect,
      ExportDefaultDeclaration: collect,
      'Program:exit'(program) {
        const comments = sourceCode.getAllComments()
        if (comments.length === 0) return

        const contract = new Set()
        for (const node of exported) {
          const [start] = node.range
          const lead = comments.findLast((comment) => comment.range[1] <= start)
          if (
            lead &&
            isDocComment(lead) &&
            text.slice(lead.range[1], start).trim() === ''
          ) {
            contract.add(lead)
          }
          const declaration = node.declaration
          if (declaration && CONTRACT_BODIES.has(declaration.type)) {
            const [from, to] = declaration.range
            for (const comment of comments) {
              if (
                isDocComment(comment) &&
                comment.range[0] >= from &&
                comment.range[1] <= to
              ) {
                contract.add(comment)
              }
            }
          }
        }

        const firstCode =
          program.body.length > 0 ? program.body[0].range[0] : text.length

        for (const comment of comments) {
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
          if (contract.has(comment)) continue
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
