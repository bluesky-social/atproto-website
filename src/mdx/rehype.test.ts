import { compile } from '@mdx-js/mdx'
import { describe, expect, it } from 'vitest'
import { parseHighlightLines, rehypePlugins } from './rehype.mjs'
import { remarkPlugins } from './remark.mjs'

describe('parseHighlightLines', () => {
  it('parses single lines and ranges', () => {
    expect([...parseHighlightLines('{2,5-7}')]).toEqual([2, 5, 6, 7])
  })

  it('tolerates whitespace and surrounding meta', () => {
    expect([...parseHighlightLines('title {1, 3 - 4} other')]).toEqual([
      1, 3, 4,
    ])
  })

  it('returns an empty set without a range', () => {
    expect(parseHighlightLines(undefined).size).toBe(0)
    expect(parseHighlightLines('').size).toBe(0)
    expect(parseHighlightLines('{{ title: "x" }}').size).toBe(0)
  })
})

describe('rehypeShiki line highlighting', () => {
  async function render(src: string) {
    return String(
      await compile(src, { remarkPlugins, rehypePlugins, jsx: true }),
    )
  }

  it('marks only the requested lines', async () => {
    const out = await render('```ts {2}\nconst a = 1\nconst b = 2\n```\n')
    expect(out.match(/code-line-highlight/g)).toHaveLength(1)
    expect(out).toMatch(/code-line-highlight[^\n]*?b/)
  })

  it('leaves unmarked fences alone', async () => {
    const out = await render('```ts\nconst a = 1\n```\n')
    expect(out).not.toContain('code-line-highlight')
  })
})

describe('do / do not list items', () => {
  async function render(src: string) {
    return String(
      await compile(src, { remarkPlugins, rehypePlugins, jsx: true }),
    )
  }

  it('marks items whose bold lead starts with DO or DO NOT', async () => {
    const out = await render(
      '- **DO use [OAuth](/guides/auth)**. Yes.\n- **DO NOT ask for app passwords**. No.\n',
    )
    expect(out.match(/data-guideline="[^"]+"/g)).toEqual([
      'data-guideline="do"',
      'data-guideline="do-not"',
    ])
  })

  // A blank line anywhere in a list makes Markdown wrap every item in a <p>.
  it('marks items in a loose list', async () => {
    const out = await render('- **DO this**. Yes.\n\n- **DO NOT that**. No.\n')
    expect(out.match(/data-guideline=/g)).toHaveLength(2)
  })

  it('leaves other items alone', async () => {
    const out = await render(
      '- **Do this.** Lowercase.\n- DO without bold\n- **DOCUMENT it.**\n- Text, then **DO this**\n',
    )
    expect(out).not.toContain('data-guideline')
  })
})
