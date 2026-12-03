import Link from 'next/link'
import clsx from 'clsx'

// Site-wide launch announcement, rendered inside the fixed Header below the
// nav row. Its height is --banner-height (src/styles/tailwind.css); the
// sidebar, content, mobile nav and sticky elements offset by --header-height.
//
// To remove: delete this component and its use in Header, and set
// --banner-height to 0px.
export function SpacesBanner({ home = false }: { home?: boolean }) {
  return (
    <Link
      href="/blog/the-spaces-public-beta-is-now-live"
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
