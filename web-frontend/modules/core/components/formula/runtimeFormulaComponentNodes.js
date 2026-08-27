import { Node, VueNodeViewRenderer } from '@tiptap/vue-3'
import { mergeAttributes } from '@tiptap/core'
import GetFormulaComponent from '@baserow/modules/core/components/formula/GetFormulaComponent'

/**
 * TipTap node factories for runtime formula functions, keyed by their
 * `formulaComponentType`.
 *
 * These factories live next to the formula editor components instead of in
 * `runtimeFormulaTypes.js` on purpose: the runtime formula types are
 * registered at boot by the core plugin, and defining the TipTap nodes there
 * would statically pull the entire TipTap/ProseMirror editor stack into the
 * entry bundle of every page. The formula editor is the only consumer of
 * these nodes, so they are created here, on demand, when the editor loads.
 */
const nodeFactories = {
  'get-formula-component': (formulaComponentType) =>
    Node.create({
      name: formulaComponentType,
      group: 'inline',
      inline: true,
      selectable: false,
      atom: true,
      addNodeView() {
        return VueNodeViewRenderer(GetFormulaComponent)
      },
      addAttributes() {
        return {
          path: {
            default: '',
          },
          isSelected: {
            default: false,
          },
        }
      },
      parseHTML() {
        return [
          {
            tag: formulaComponentType,
          },
        ]
      },
      renderHTML({ HTMLAttributes }) {
        return [formulaComponentType, mergeAttributes(HTMLAttributes)]
      },
    }),
}

/**
 * Returns the TipTap node for the given runtime formula function type, or
 * `null` when the type has no formula component. Falls back to the type's own
 * `formulaComponent` getter so plugins that define their nodes inline keep
 * working.
 */
export function getRuntimeFormulaComponentNode(runtimeFormulaFunction) {
  const factory = nodeFactories[runtimeFormulaFunction.formulaComponentType]
  if (factory) {
    return factory(runtimeFormulaFunction.formulaComponentType)
  }
  return runtimeFormulaFunction.formulaComponent
}
