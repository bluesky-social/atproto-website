import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { posts } from '@/lib/posts'
import { SpacesBanner } from './SpacesBanner'

describe('SpacesBanner', () => {
  const html = renderToStaticMarkup(<SpacesBanner />)

  it('announces the spaces public beta', () => {
    expect(html).toContain('The atproto spaces public beta is now live')
  })

  it('links to the launch post', () => {
    expect(html).toMatch(
      /<a[^>]*href="\/blog\/the-spaces-public-beta-is-now-live"/,
    )
  })

  it('links to a post that exists', () => {
    const href = html.match(/href="\/blog\/([^"]+)"/)?.[1]
    expect(posts.map((post) => post.slug)).toContain(href)
  })

  // The dismissal CSS hides the banner by this attribute.
  it('carries the attribute the dismissal CSS targets', () => {
    expect(html).toMatch(/<a[^>]*data-spaces-banner/)
  })

  // Layout's sidebar offset assumes the banner is exactly this tall.
  it('takes its height from --banner-height', () => {
    expect(html).toContain('h-[var(--banner-height)]')
  })

  it('is blue on internal pages', () => {
    expect(html).toContain('bg-blue-100')
    expect(html).not.toContain('bg-yellow-400')
  })

  it('matches the home page yellow on the home page', () => {
    const home = renderToStaticMarkup(<SpacesBanner home />)
    expect(home).toContain('bg-yellow-400')
    expect(home).not.toContain('bg-blue-100')
  })
})
