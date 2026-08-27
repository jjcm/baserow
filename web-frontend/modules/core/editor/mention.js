import { mergeAttributes } from '@tiptap/core'
import { Mention as TiptapMention } from '@tiptap/extension-mention'

import {
  USER_ID_REGEXP,
  findMentionStart,
  parseMention,
} from '@baserow/modules/core/editor/mentionParser'

// Re-exported for backwards compatibility; the markdown-it plugin itself lives
// in `mentionParser.js` so it can be used without the TipTap editor stack.
export { parseMention }

export const createMention = ({
  users = [],
  loggedUserId = null,
  suggestion = undefined,
} = {}) => {
  const extension = TiptapMention.extend({
    markdownTokenName: 'mention',
    markdownTokenizer: {
      name: 'mention',
      level: 'inline',
      start(source) {
        return findMentionStart(source)
      },
      tokenize(source) {
        const mentionIndex = source.search(USER_ID_REGEXP)
        if (mentionIndex > 0 && findMentionStart(source) === 0) {
          const mention = source.slice(mentionIndex).match(USER_ID_REGEXP)
          return {
            type: 'mention',
            raw: source.slice(0, mentionIndex + mention[0].length),
          }
        }
        const match = source.match(/^@(\d+)/)
        if (!match) {
          return undefined
        }
        return {
          type: 'mention',
          raw: match[0],
          userId: match[1],
        }
      },
    },
    parseMarkdown(token, helpers) {
      const user = users.find(
        ({ user_id: userId }) => userId === parseInt(token.userId)
      )
      if (!user) {
        return helpers.createTextNode(token.raw)
      }
      return helpers.createNode('mention', {
        id: token.userId,
        label: user.name,
      })
    },
    renderMarkdown(node) {
      return node.attrs?.id ? `@${node.attrs.id}` : ''
    },
  })

  const options = {
    renderHTML: ({ options: mentionOptions, node }) => {
      const userId = parseInt(node.attrs.id)
      const user = users.find(({ user_id: id }) => id === userId)
      const label = node.attrs.label ?? user?.name ?? node.attrs.id
      const classes = ['rich-text-editor__mention']
      if (userId === loggedUserId) {
        classes.push('rich-text-editor__mention--current-user')
      } else if (!user) {
        classes.push('rich-text-editor__mention--user-gone')
      }
      return [
        'span',
        mergeAttributes(mentionOptions.HTMLAttributes, {
          class: classes.join(' '),
        }),
        `@${label}`,
      ]
    },
  }
  if (suggestion !== undefined) {
    options.suggestion = suggestion
  }

  return extension.configure(options)
}
