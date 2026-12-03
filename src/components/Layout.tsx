'use client'

import { useEffect } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { usePathname } from 'next/navigation'
import clsx from 'clsx'

import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { Navigation } from '@/components/Navigation'
import { SpacesBanner } from '@/components/SpacesBanner'
import { dismissSpacesBanner, isSpacesPostPath } from '@/lib/spaces-banner'
import { SectionProvider } from './SectionProvider'
import { SyncedTabs } from '@/components/mdx'

const localeHomePaths = ['/', '/pt', '/ja', '/ko']

export function Layout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isHome = localeHomePaths.includes(pathname)

  // Seeing the launch post retires the banner. The <head> script covers a
  // full page load of the post; this covers client-side navigation to it.
  useEffect(() => {
    if (isSpacesPostPath(pathname)) dismissSpacesBanner()
  }, [pathname])

  // The fixed sidebar starts below the nav (3.5rem) plus whatever part of the
  // banner is still on screen, so it rises with the banner as it scrolls away.
  // Only applies at lg; below that the header is display: contents.
  const { scrollY } = useScroll()
  const sidebarTop = useTransform(
    scrollY,
    (y) => `calc(3.5rem + max(0px, var(--banner-height) - ${y}px))`,
  )

  return (
    <SectionProvider sections={[]} /* fallback to be overridden */>
      <div className="h-full">
        <motion.header
          layoutScroll
          style={{ top: sidebarTop }}
          className="contents lg:pointer-events-none lg:fixed lg:inset-0 lg:z-40 lg:flex"
        >
          <div
            className={clsx(
              'contents lg:pointer-events-auto lg:block',
              !isHome &&
                'lg:w-72 lg:overflow-y-auto lg:border-r lg:border-zinc-900/10 lg:px-5 lg:pb-8 lg:pt-4 xl:w-72 lg:dark:border-white/10',
            )}
          >
            <Header minimal={isHome} />
            {!isHome && <Navigation className="hidden lg:block" />}
          </div>
        </motion.header>
        <div className="relative flex h-full flex-col pt-14">
          <SpacesBanner home={isHome} />
          <div
            className={clsx(
              'flex flex-auto flex-col',
              !isHome && 'lg:ml-72 xl:ml-72',
            )}
          >
            <main className="flex-auto">
              <SyncedTabs>{children}</SyncedTabs>
            </main>
            <Footer minimal={isHome} />
          </div>
        </div>
      </div>
    </SectionProvider>
  )
}
