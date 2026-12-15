import { slugifyWithCounter } from '@sindresorhus/slugify'
import * as acorn from 'acorn'
import { toString } from 'mdast-util-to-string'
import { mdxAnnotations } from 'mdx-annotations'
import shiki from 'shiki'
import { visit } from 'unist-util-visit'

// Parses a line-highlight range from a code fence's meta string, e.g.
// ```ts {2,5-7} highlights lines 2, 5, 6, and 7 (1-indexed).
export function parseHighlightLines(meta) {
  let match = meta?.match(/(?:^|\s)\{([\d,\s-]+)\}(?:\s|$)/)
  if (!match) return new Set()

  let lines = new Set()
  for (let part of match[1].split(',')) {
    let [start, end = start] = part.trim().split('-').map(Number)
    for (let line = start; line <= end; line++) lines.add(line)
  }
  return lines
}

function rehypeParseCodeBlocks() {
  return (tree) => {
    visit(tree, 'element', (node, _nodeIndex, parentNode) => {
      if (node.tagName === 'code' && node.properties.className) {
        parentNode.properties.language = node.properties.className[0]?.replace(
          /^language-/,
          '',
        )
        parentNode.properties.highlightLines = parseHighlightLines(
          node.data?.meta,
        )
      }
    })
  }
}

let highlighter

function rehypeShiki() {
  return async (tree) => {
    highlighter =
      highlighter ?? (await shiki.getHighlighter({ theme: 'css-variables' }))

    visit(tree, 'element', (node) => {
      if (node.tagName === 'pre' && node.children[0]?.tagName === 'code') {
        let codeNode = node.children[0]
        let textNode = codeNode.children[0]

        node.properties.code = textNode.value

        let highlightLines = node.properties.highlightLines
        delete node.properties.highlightLines

        if (node.properties.language) {
          let tokens = highlighter.codeToThemedTokens(
            textNode.value,
            node.properties.language,
          )

          textNode.value = shiki.renderToHtml(tokens, {
            elements: {
              pre: ({ children }) => children,
              code: ({ children }) => children,
              line: ({ children, index }) =>
                highlightLines?.has(index + 1)
                  ? `<span class="code-line-highlight">${children}</span>`
                  : `<span>${children}</span>`,
            },
          })
        }
      }
    })
  }
}

// Marks list items that open with a bold "DO ..." or "DO NOT ..." so that
// tailwind.css can swap their bullets for a green check or a red x.
function rehypeGuidelineItems() {
  let firstChild = (node) =>
    node?.children?.find((c) => c.type !== 'text' || c.value.trim())

  return (tree) => {
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'li') return

      let lead = firstChild(node)
      if (lead?.tagName === 'p') lead = firstChild(lead)
      if (lead?.tagName !== 'strong') return

      let match = toString(lead).match(/^DO( NOT)?\s/)
      if (match) node.properties.dataGuideline = match[1] ? 'do-not' : 'do'
    })
  }
}

function rehypeSlugify() {
  return (tree) => {
    let slugify = slugifyWithCounter()
    visit(tree, 'element', (node) => {
      if (
        (node.tagName === 'h2' || node.tagName === 'h3') &&
        !node.properties.id
      ) {
        node.properties.id = slugify(toString(node))
      }
    })
  }
}

function rehypeAddMDXExports(getExports) {
  return (tree) => {
    let exports = Object.entries(getExports(tree))

    for (let [name, value] of exports) {
      for (let node of tree.children) {
        if (
          node.type === 'mdxjsEsm' &&
          new RegExp(`export\\s+const\\s+${name}\\s*=`).test(node.value)
        ) {
          return
        }
      }

      let exportStr = `export const ${name} = ${value}`

      tree.children.push({
        type: 'mdxjsEsm',
        value: exportStr,
        data: {
          estree: acorn.parse(exportStr, {
            sourceType: 'module',
            ecmaVersion: 'latest',
          }),
        },
      })
    }
  }
}

function getJsxAttr(node, name) {
  let attr = node.attributes?.find((a) => a.name === name)
  if (!attr) return undefined
  // Expression attributes like level={2} have an object value with .value as string
  if (typeof attr.value === 'object' && attr.value?.value != null) {
    return attr.value.value
  }
  // String attributes like id="foo" have a plain string value
  return attr.value
}

function isJsxHeading(node, level) {
  return (
    node.type === 'mdxJsxFlowElement' &&
    node.name === 'Heading' &&
    getJsxAttr(node, 'level') === String(level)
  )
}

function getSections(node) {
  let sections = []

  for (let child of node.children ?? []) {
    if (child.type === 'element' && child.tagName === 'h2') {
      sections.push(`{
        title: ${JSON.stringify(toString(child))},
        id: ${JSON.stringify(child.properties.id)},
        ...${child.properties.annotation}
      }`)
    } else if (isJsxHeading(child, 2)) {
      sections.push(`{
        title: ${JSON.stringify(toString(child))},
        id: ${JSON.stringify(getJsxAttr(child, 'id'))},
      }`)
    } else if (child.children) {
      sections.push(...getSections(child))
    }
  }

  return sections
}

export const rehypePlugins = [
  mdxAnnotations.rehype,
  rehypeParseCodeBlocks,
  rehypeShiki,
  rehypeSlugify,
  rehypeGuidelineItems,
  [
    rehypeAddMDXExports,
    (tree) => ({
      sections: `[${getSections(tree).join()}]`,
    }),
  ],
]
