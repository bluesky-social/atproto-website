'use client'

import { useEffect, useState } from 'react'
import clsx from 'clsx'

// The agent fetches the guidelines from the published page, so the prompt only
// has to say how to review and what to report.
const PROMPT = `Review this app against the AT Protocol (atproto) product guidelines at https://atproto.com/guides/product-guidelines. Fetch that page and treat each recommendation on it as a checklist item. If you can't fetch it, stop and tell me.

How to review:
1. Read the code first. Work out what the app does, which Lexicons it reads and writes, and which atproto features it uses.
2. Check the app against every guideline. Skip the ones that don't apply, and say why.
3. Base each finding on evidence, with file and line references. If you can't verify something from the code, such as a moderation process or how a screen looks, list it as a question for me. Don't guess.
4. The guidelines are opinions, not protocol requirements. If the app departs from one for a good reason, say so and don't count it as a problem.
5. Don't change any code yet.

Report:
1. A short summary: what the app does well, and the most important thing to improve.
2. Findings, most important to users first. For each one: the guideline, what the app does now with file and line references, and a specific suggested fix.
3. Questions for me about anything you couldn't verify.
4. Guidelines you skipped, with a short reason for each.

Then ask me which findings to fix.`

const LINES = PROMPT.split('\n')
const LINE_DELAY_MS = 70

function CopyButton() {
  let [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    let timeout = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timeout)
  }, [copied])

  return (
    <button
      type="button"
      className={clsx(
        'rounded-full px-3 py-1 text-2xs font-medium transition',
        copied
          ? 'bg-blue-400/10 text-blue-400 ring-1 ring-inset ring-blue-400/20'
          : 'bg-white/10 text-white hover:bg-white/15',
      )}
      onClick={() => {
        window.navigator.clipboard.writeText(PROMPT).then(() => setCopied(true))
      }}
    >
      {copied ? 'Copied!' : 'Copy prompt'}
    </button>
  )
}

export function ReviewPrompt() {
  // Only the first line (what the prompt asks for) shows until someone asks
  // to see the rest, which then prints in line by line.
  let [shown, setShown] = useState(1)
  let [printing, setPrinting] = useState(false)

  useEffect(() => {
    if (!printing) return
    if (shown >= LINES.length) {
      setPrinting(false)
      return
    }
    let timeout = setTimeout(() => setShown((n) => n + 1), LINE_DELAY_MS)
    return () => clearTimeout(timeout)
  }, [printing, shown])

  function print() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(LINES.length)
    } else {
      setPrinting(true)
    }
  }

  let done = shown >= LINES.length

  return (
    <div className="not-prose my-6 overflow-hidden rounded-2xl bg-slate-50 dark:bg-slate-900 dark:ring-1 dark:ring-white/10">
      <div className="flex min-h-[calc(theme(spacing.12)+1px)] items-center justify-between gap-4 border-b border-slate-700 bg-slate-800 px-4 dark:border-slate-800 dark:bg-transparent">
        <h3 className="text-xs font-semibold text-white">Review prompt</h3>
        <CopyButton />
      </div>
      <div className="p-4">
        <p className="sr-only">{PROMPT}</p>
        <pre
          aria-hidden="true"
          className="whitespace-pre-wrap font-mono text-xs font-medium leading-relaxed text-black dark:text-white"
        >
          {LINES.slice(0, shown).join('\n')}
          {printing && (
            <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse bg-current" />
          )}
        </pre>
        {!done && !printing && (
          <button
            type="button"
            onClick={print}
            className="mt-4 text-xs font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Show the full prompt ↓
          </button>
        )}
      </div>
    </div>
  )
}
