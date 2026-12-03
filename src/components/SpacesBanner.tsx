import Link from 'next/link'
import clsx from 'clsx'
import { SPACES_POST_HREF } from '@/lib/spaces-banner'

// Site-wide launch announcement, rendered by Layout in the page flow below the
// fixed nav. Its height is --banner-height (src/styles/tailwind.css), which
// Layout uses to keep the fixed sidebar below it. Visitors who have seen the
// post never see it: see src/lib/spaces-banner.ts.
//
// To remove: delete this component, its use in Layout, src/lib/spaces-banner.ts
// and its <head> script, and the banner rules in tailwind.css.
export function SpacesBanner({ home = false }: { home?: boolean }) {
  return (
    <Link
      href={SPACES_POST_HREF}
      data-spaces-banner
      className={clsx(
        'flex h-[var(--banner-height)] items-center justify-center truncate whitespace-nowrap px-4 text-sm font-medium hover:underline sm:px-6 lg:px-8',
        home
          ? 'bg-yellow-400 text-zinc-950'
          : 'bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100',
      )}
    >
      The atproto spaces public beta is now live&nbsp;
      <span aria-hidden="true">&rarr;</span>
    </Link>
  )
}
