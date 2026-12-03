import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Navigation } from './Navigation'

vi.mock('next/navigation', () => ({ usePathname: () => '/docs' }))

// The <a> element for one nav link, from its opening tag to its closing tag.
const linkTo = (html: string, href: string) =>
  html.match(new RegExp(`<a[^>]*href="${href}"[^>]*>.*?</a>`))?.[0] ?? ''

describe('Navigation NEW pill', () => {
  const html = renderToStaticMarkup(<Navigation />)

  it('marks the Spaces guide as new, in the home page yellow', () => {
    const spaces = linkTo(html, '/guides/spaces')
    expect(spaces).toContain('>New<')
    expect(spaces).toContain('bg-yellow-400')
  })

  it('shows the pill only once', () => {
    expect(html.match(/>New</g)).toHaveLength(1)
  })
})
