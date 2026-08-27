import Markdown from 'markdown-it'
import taskLists from 'markdown-it-task-lists'

import { parseMention } from '@baserow/modules/core/editor/mentionParser'

// The empty-paragraph normalization below needs the TipTap markdown manager,
// which transitively pulls in the whole TipTap/ProseMirror editor stack. This
// module is imported by grid and card cell previews that are on the entry
// bundle of every page, so the manager is loaded lazily in the background the
// first time a value actually needs it instead of being bundled at boot.
let previewMarkdownManager = null
let previewMarkdownManagerPromise = null
let prepareMarkdownDocumentForSerialization = null

export const loadPreviewMarkdownManager = () => {
  if (previewMarkdownManagerPromise === null) {
    previewMarkdownManagerPromise = Promise.all([
      import('@tiptap/markdown'),
      import('@baserow/modules/core/editor/markdownCompatibility'),
      import('@baserow/modules/core/editor/richTextExtensions'),
    ]).then(
      ([
        { MarkdownManager },
        markdownCompatibility,
        {
          createMarkedInstance,
          createRichTextContentExtensions,
          MARKDOWN_OPTIONS,
        },
      ]) => {
        const { configureMarkdownSerializerCompatibility } =
          markdownCompatibility
        prepareMarkdownDocumentForSerialization =
          markdownCompatibility.prepareMarkdownDocumentForSerialization
        const manager = new MarkdownManager({
          extensions: createRichTextContentExtensions({ enableImages: true }),
          marked: createMarkedInstance(),
          markedOptions: MARKDOWN_OPTIONS,
        })
        configureMarkdownSerializerCompatibility(manager)
        previewMarkdownManager = manager
        return manager
      }
    )
  }
  return previewMarkdownManagerPromise
}

const makeEmptyParagraphsVisible = (node) => {
  if (node.type === 'paragraph' && !node.content?.length) {
    node.content = [{ type: 'text', text: '\u00a0' }]
    return true
  }

  return (
    node.content?.reduce(
      (found, child) => makeEmptyParagraphsVisible(child) || found,
      false
    ) ?? false
  )
}

// Only sentinels and blank-line runs can produce empty paragraphs on parse.
const EMPTY_PARAGRAPH_HINT_REGEXP = /&nbsp;|\u00a0|\n[ \t\r]*\n[ \t\r]*\n/

const prepareMarkdownForPreview = (value) => {
  // Parsing every value is too costly for grid cell previews, so gate it.
  if (!EMPTY_PARAGRAPH_HINT_REGEXP.test(value)) {
    return value
  }
  if (previewMarkdownManager === null) {
    // The TipTap-based manager has not been loaded yet. Kick off the load in
    // the background and render the raw value in the meantime; the
    // normalization only makes empty paragraphs visible, so the un-normalized
    // value is a faithful preview until the manager arrives.
    loadPreviewMarkdownManager()
    return value
  }
  const document = previewMarkdownManager.parse(value)
  return makeEmptyParagraphsVisible(document)
    ? previewMarkdownManager.serialize(
        prepareMarkdownDocumentForSerialization(document)
      )
    : value
}

export const parseMarkdown = (
  value,
  {
    openLinkOnClick = false,
    enableImages = false,
    workspaceUsers = null,
    loggedUserId = null,
  } = {}
) => {
  const md = new Markdown({ html: false })

  // task lists
  md.use(taskLists, { label: true, enabled: true })

  // link
  if (!openLinkOnClick) {
    // Remove the href attribute from the link to avoid the user clicking on it.
    md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
      const hrefIndex = tokens[idx].attrIndex('href')
      if (hrefIndex >= 0) {
        tokens[idx].attrs.splice(hrefIndex, 1)
      }
      return self.renderToken(tokens, idx, options)
    }
  } else {
    // Add target="_blank" and rel="noopener noreferrer nofollow" to all links.
    md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
      const targetIndex = tokens[idx].attrIndex('target')
      if (targetIndex < 0) {
        tokens[idx].attrPush(['target', '_blank'])
      }
      const relIndex = tokens[idx].attrIndex('rel')
      if (relIndex < 0) {
        tokens[idx].attrPush(['rel', 'noopener noreferrer nofollow'])
      }

      // Prevent container handlers from being called when clicking on a link.
      const onClickIndex = tokens[idx].attrIndex('onmousedown')
      if (onClickIndex < 0) {
        tokens[idx].attrPush([
          'onmousedown',
          '(function(event) { event.stopImmediatePropagation(); })(event)',
        ])
      }
      return self.renderToken(tokens, idx, options)
    }
  }

  if (enableImages) {
    md.renderer.rules.image = function (tokens, idx, options, env, self) {
      // Show only the first image in the preview.
      const style = tokens[idx].attrIndex('style')
      if (style < 0) {
        tokens[idx].attrPush(['style', 'display: block;'])
      }
      return self.renderToken(tokens, idx, options)
    }
  } else {
    md.disable('image')
  }

  // mentions
  md.use(parseMention(workspaceUsers || [], loggedUserId))

  return md.render(prepareMarkdownForPreview(value || ''))
}

// Pre-warm the manager in the browser so the window in which previews render
// without the empty-paragraph normalization is as small as possible, without
// putting the editor stack back on the render-blocking boot path.
if (import.meta.client) {
  loadPreviewMarkdownManager()
}
