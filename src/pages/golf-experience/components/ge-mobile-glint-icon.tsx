import { m, useReducedMotion } from 'framer-motion'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../../../lib/utils'

/** Outer gold→forest jewel bezel — premium header chrome. */
const chromeOuter =
  'group relative inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 rounded-full p-[2px] sm:h-12 sm:w-12 ' +
  'bg-gradient-to-br from-[#f4dfa6] via-[#d4a843] to-[#0b4d3b] ' +
  'shadow-[0_4px_16px_rgba(19,96,71,0.38),0_0_0_1px_rgba(212,168,67,0.45),inset_0_1px_0_rgba(255,255,255,0.85)] ' +
  'transition-[transform,box-shadow,filter] duration-200 ' +
  'hover:shadow-[0_6px_22px_rgba(19,96,71,0.5),0_0_0_1px_rgba(244,223,166,0.85)] hover:brightness-[1.04] ' +
  'active:scale-[0.96] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a843] focus-visible:ring-offset-2 focus-visible:ring-offset-white'

/** Inner glass / pearl face. */
const chromeInner =
  'relative flex h-full w-full items-center justify-center overflow-hidden rounded-full ' +
  'bg-gradient-to-b from-white via-[#f7faf4] to-[#e8f3df] ' +
  'ring-1 ring-inset ring-[#0b4d3b]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]'

function GlintShimmerLayers({ pulseRing = false }: { readonly pulseRing?: boolean }) {
  const reduceMotion = useReducedMotion()
  return (
    <>
      {!reduceMotion ? (
        <m.span
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
          style={{ mixBlendMode: 'soft-light' }}
        >
          <m.span
            className="absolute inset-y-0 w-[70%] -skew-x-[19deg] bg-gradient-to-r from-transparent via-white to-transparent opacity-80"
            animate={{ x: ['-150%', '170%'] }}
            transition={{ duration: 2.35, repeat: Infinity, repeatDelay: 2.8, ease: 'easeInOut' }}
          />
        </m.span>
      ) : null}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 28% 22%, rgba(255,255,255,0.92) 0%, transparent 50%), radial-gradient(ellipse 70% 55% at 78% 88%, rgba(11,77,59,0.35) 0%, transparent 52%)',
          mixBlendMode: 'overlay',
          opacity: 0.55
        }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-[3px] rounded-full border border-[#d4a843]/45"
      />
      {pulseRing && !reduceMotion ? (
        <span aria-hidden className="pointer-events-none absolute -inset-[2px] rounded-full gsol-call-ring-pulse" />
      ) : null}
    </>
  )
}

function GlintFace({ children, pulseRing = false }: { readonly children: ReactNode; readonly pulseRing?: boolean }) {
  return (
    <span className={chromeInner}>
      <GlintShimmerLayers pulseRing={pulseRing} />
      <span className="relative z-10 flex items-center justify-center text-[#0b4d3b] transition-colors duration-200 group-hover:text-[#062016]">
        {children}
      </span>
    </span>
  )
}

export function GeMobileGlintIconLink({
  children,
  className,
  pulseRing = false,
  ...rest
}: ComponentProps<'a'> & { readonly pulseRing?: boolean }) {
  return (
    <a className={cx(chromeOuter, pulseRing && 'gsol-call-ring-pulse', className)} {...rest}>
      <GlintFace pulseRing={false}>{children}</GlintFace>
    </a>
  )
}

export function GeMobileGlintIconButton({
  children,
  className,
  ...rest
}: ComponentProps<'button'>) {
  return (
    <button type="button" className={cx(chromeOuter, className)} {...rest}>
      <GlintFace>{children}</GlintFace>
    </button>
  )
}

/** Animated burger → X for the mobile nav toggle. */
export function GeMobileMenuToggleIcon({ open }: { readonly open: boolean }) {
  const reduceMotion = useReducedMotion()
  const transition = reduceMotion ? { duration: 0 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const }

  return (
    <span className="relative block h-[1.15rem] w-[1.25rem] text-[#0b4d3b]" aria-hidden data-keep-color>
      <m.span
        className="absolute left-0 top-[2px] h-[2.5px] w-full rounded-full"
        style={{ backgroundColor: '#0b4d3b' }}
        animate={open ? { rotate: 45, y: 7, width: '100%' } : { rotate: 0, y: 0, width: '100%' }}
        transition={transition}
      />
      <m.span
        className="absolute left-0 top-[9px] h-[2.5px] w-full rounded-full"
        style={{ backgroundColor: '#0b4d3b' }}
        animate={open ? { opacity: 0, scaleX: 0.4 } : { opacity: 1, scaleX: 1 }}
        transition={transition}
      />
      <m.span
        className="absolute left-0 top-[16px] h-[2.5px] w-full rounded-full"
        style={{ backgroundColor: '#0b4d3b' }}
        animate={open ? { rotate: -45, y: -7, width: '100%' } : { rotate: 0, y: 0, width: '100%' }}
        transition={transition}
      />
    </span>
  )
}
