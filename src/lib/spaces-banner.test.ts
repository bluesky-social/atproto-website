import { describe, expect, it } from 'vitest'
import {
  DISMISSED_CLASS,
  SPACES_BANNER_COOKIE,
  SPACES_POST_HREF,
  dismissSpacesBanner,
  isSpacesPostPath,
  spacesBannerScript,
} from './spaces-banner'

// A stand-in for `document`: records the cookie written and the classes on
// <html>. Reading `cookie` returns what the browser would send back.
function fakeDocument(cookie = '') {
  const classes = new Set<string>()
  let written = ''
  return {
    get cookie() {
      return cookie
    },
    set cookie(value: string) {
      written = value
    },
    written: () => written,
    documentElement: { classList: { add: (c: string) => classes.add(c) } },
    classes,
  }
}

const runScript = (doc: ReturnType<typeof fakeDocument>, pathname: string) =>
  new Function('document', 'location', spacesBannerScript)(doc, { pathname })

describe('isSpacesPostPath', () => {
  it.each([
    SPACES_POST_HREF,
    `${SPACES_POST_HREF}/`,
    `/ja${SPACES_POST_HREF}`,
    `/pt${SPACES_POST_HREF}`,
  ])('matches %s', (path) => expect(isSpacesPostPath(path)).toBe(true))

  it.each([
    '/',
    '/blog',
    '/blog/getting-ready-for-the-spaces-public-beta',
    `/xx${SPACES_POST_HREF}`,
    `${SPACES_POST_HREF}-draft`,
  ])('does not match %s', (path) => expect(isSpacesPostPath(path)).toBe(false))
})

describe('dismissSpacesBanner', () => {
  it('sets a year-long site-wide cookie and hides the banner', () => {
    const doc = fakeDocument()
    dismissSpacesBanner(doc as unknown as Document)
    expect(doc.written()).toMatch(new RegExp(`^${SPACES_BANNER_COOKIE}=1;`))
    expect(doc.written()).toContain('path=/')
    expect(doc.written()).toContain('max-age=31536000')
    expect(doc.classes).toContain(DISMISSED_CLASS)
  })
})

describe('spacesBannerScript (runs in <head> before first paint)', () => {
  it('leaves the banner alone for a new visitor', () => {
    const doc = fakeDocument()
    runScript(doc, '/docs')
    expect(doc.classes.size).toBe(0)
    expect(doc.written()).toBe('')
  })

  it('hides the banner when the cookie is set', () => {
    const doc = fakeDocument(`other=x; ${SPACES_BANNER_COOKIE}=1`)
    runScript(doc, '/docs')
    expect(doc.classes).toContain(DISMISSED_CLASS)
  })

  it('does not match a cookie whose name only ends the same way', () => {
    const doc = fakeDocument(`not-${SPACES_BANNER_COOKIE}=1`)
    runScript(doc, '/docs')
    expect(doc.classes.size).toBe(0)
  })

  it('sets the cookie and hides the banner on a direct visit to the post', () => {
    const doc = fakeDocument()
    runScript(doc, `/ja${SPACES_POST_HREF}`)
    expect(doc.written()).toMatch(new RegExp(`^${SPACES_BANNER_COOKIE}=1;`))
    expect(doc.classes).toContain(DISMISSED_CLASS)
  })
})
