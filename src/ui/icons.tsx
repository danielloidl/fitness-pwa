import type { SVGProps } from 'react'

/** Inline-SVG-Icons (kein Icon-Paket). Größe 24, Farbe = currentColor. Dekorativ (aria-hidden). */
function Svg(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    />
  )
}

export const DumbbellIcon = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <path d="M6.5 6.5v11M17.5 17.5v-11M3.5 9v6M20.5 15V9M6.5 12h11" />
  </Svg>
)
export const ForkKnifeIcon = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <path d="M7 3v7a2 2 0 0 0 2 2M11 3v7a2 2 0 0 1-2 2M9 3v18M17 21V3c-2 1-3 4-3 8 0 2 1 3 3 3" />
  </Svg>
)
export const ScaleIcon = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path d="M8 9.5a5.5 5.5 0 0 1 8 0M12 12l2-2" />
  </Svg>
)
export const GearIcon = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
  </Svg>
)
export const PlusIcon = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
)
export const ChartIcon = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6" />
  </Svg>
)
export const AlertIcon = (p: SVGProps<SVGSVGElement>) => (
  <Svg {...p}>
    <path d="M12 4 2.8 19h18.4L12 4zM12 10v4M12 17h.01" />
  </Svg>
)
