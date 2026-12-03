// The spaces public beta banner hides itself, for a year, once a visitor has
// seen the launch post. A cookie records that; a class on <html> hides the
// banner and sets --banner-height to 0px (src/styles/tailwind.css).
//
// The cookie is read by `spacesBannerScript`, a blocking inline script in
// <head>, so a returning visitor never sees the banner flash before hydration.
// It is written by that script on a direct visit to the post, and by
// `dismissSpacesBanner` (called from Layout) on client-side navigation to it.
import i18nConfig from '../../i18nConfig'

export const SPACES_BANNER_COOKIE = 'spaces-beta-banner-seen'
export const DISMISSED_CLASS = 'spaces-banner-dismissed'
export const SPACES_POST_HREF = '/blog/the-spaces-public-beta-is-now-live'

const COOKIE = `${SPACES_BANNER_COOKIE}=1; path=/; max-age=31536000; SameSite=Lax`

const postPath = new RegExp(
  `^(?:/(?:${i18nConfig.locales.join('|')}))?${SPACES_POST_HREF}/?$`,
)

export function isSpacesPostPath(pathname: string) {
  return postPath.test(pathname)
}

export function dismissSpacesBanner(doc: Document = document) {
  doc.cookie = COOKIE
  doc.documentElement.classList.add(DISMISSED_CLASS)
}

export const spacesBannerScript = `(function(){
  var seen = /(?:^|; )${SPACES_BANNER_COOKIE}=1(?:;|$)/.test(document.cookie)
  if (${postPath}.test(location.pathname)) {
    document.cookie = ${JSON.stringify(COOKIE)}
    seen = true
  }
  if (seen) document.documentElement.classList.add(${JSON.stringify(DISMISSED_CLASS)})
})()`
