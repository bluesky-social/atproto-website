import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Code, Pre } from './Code'

const render = (props: Record<string, unknown> = {}) => {
  const Block = Pre as React.ComponentType<any>
  return renderToStaticMarkup(
    <Block code="hello" {...props}>
      <Code>hello</Code>
    </Block>,
  )
}
const button = (html: string) => html.match(/<button[\s\S]*<\/button>/)![0]

describe('code block copy button', () => {
  it('says "Copy" and appears on hover by default', () => {
    expect(button(render())).toMatch(/<\/svg>Copy<\/span>/)
    expect(button(render())).toContain('group-hover:opacity-100')
  })

  it('shows a custom label without needing hover', () => {
    const html = button(render({ copyLabel: 'Copy Prompt' }))
    expect(html).toMatch(/<\/svg>Copy Prompt<\/span>/)
    expect(html).not.toContain('group-hover:opacity-100')
  })
})
