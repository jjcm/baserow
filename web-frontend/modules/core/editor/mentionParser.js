import { escapeHtml } from '@baserow/modules/core/utils/string'

export const USER_ID_REGEXP = /@(\d+)/
export const MENTION_PREFIX_CHARACTER_REGEXP = /[\w.%+-]/

export const findMentionStart = (source) => {
  const mentionIndex = source.search(USER_ID_REGEXP)
  if (mentionIndex < 0) {
    return -1
  }

  let prefixIndex = mentionIndex
  while (
    prefixIndex > 0 &&
    MENTION_PREFIX_CHARACTER_REGEXP.test(source[prefixIndex - 1])
  ) {
    prefixIndex--
  }
  return prefixIndex
}

/**
 * A markdown-it plugin that renders `@<user id>` mentions. It lives in its own
 * module, separate from the TipTap mention extension, so markdown previews do
 * not pull the TipTap editor stack into the entry bundle.
 */
export const parseMention =
  (users, loggedUserId = null) =>
  (markdownIt) => {
    const ruleName = 'baserow-mention'

    markdownIt.inline.ruler.push(ruleName, (state, silent) => {
      if (state.src.charCodeAt(state.pos) !== 0x40) {
        return false
      }

      const match = state.src.slice(state.pos).match(/^@(\d+)/)
      if (!match) {
        return false
      }

      state.pos += match[0].length
      if (silent) {
        return true
      }

      const token = state.push(ruleName, '', 0)
      token.meta = { match }
      return true
    })

    markdownIt.renderer.rules[ruleName] = (tokens, index) => {
      const { match } = tokens[index].meta
      const user = users.find((user) => user.user_id === parseInt(match[1]))
      if (user) {
        let className = 'rich-text-editor__mention'
        if (user.user_id === loggedUserId) {
          className += ' rich-text-editor__mention--current-user'
        }
        const name = escapeHtml(user.name)
        // NOTE: Keep this in sync with the @tiptap/extension-mention
        // https://github.com/ueberdosis/tiptap/blob/main/packages/extension-mention/src/mention.ts
        return `<span class="${className}" data-id="${user.user_id}" data-label="${name}" data-type="mention">@${name}</span>`
      } else {
        return `@${match[1]}`
      }
    }
  }
