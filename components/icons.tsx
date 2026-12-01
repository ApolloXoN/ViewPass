import type { SVGProps } from 'react'

// Small line icons drawn for this app. All inherit the text colour.

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Base({ size = 20, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  )
}

/** The road-sign arrow: "this way". */
export function ArrowSign(props: IconProps) {
  return (
    <Base strokeWidth={2.8} {...props}>
      <path d="M6 18 18 6" />
      <path d="M8.5 6H18v9.5" />
    </Base>
  )
}

export function Check(props: IconProps) {
  return (
    <Base strokeWidth={3} {...props}>
      <path d="m4.5 12.5 5 5 10-11" />
    </Base>
  )
}

export function Chat(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M20 11.5a8 8 0 0 1-11.9 7L4 19.5l1.1-3.9A8 8 0 1 1 20 11.5Z" />
    </Base>
  )
}

export function Phone(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5 4h3.5l1.7 4.3-2.1 1.4a11 11 0 0 0 6.2 6.2l1.4-2.1L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z" />
    </Base>
  )
}

export function Pin(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </Base>
  )
}

export function Calendar(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </Base>
  )
}

export function Copy(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" />
      <path d="M15.5 5.5v-.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h.5" />
    </Base>
  )
}

export function Plus(props: IconProps) {
  return (
    <Base strokeWidth={2.8} {...props}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  )
}

export function Eye(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.7" />
    </Base>
  )
}

export function Clock(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Base>
  )
}

export function Back(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </Base>
  )
}

export function Share(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" />
      <path d="M5 12.5V18a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-5.5" />
    </Base>
  )
}

export function Locate(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </Base>
  )
}

/** A parking sign. */
export function Parking(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <path d="M10 16.5v-9h2.8a2.7 2.7 0 0 1 0 5.4H10" />
    </Base>
  )
}

export function Key(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="8" cy="15.5" r="3.5" />
      <path d="m10.6 13 8.4-8.4M16 7.5l2.5 2.5M13.4 10.2l1.9 1.9" />
    </Base>
  )
}

export function IdCard(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <circle cx="8.6" cy="10.8" r="1.7" />
      <path d="M6 15.2c.5-1.1 1.4-1.7 2.6-1.7s2.1.6 2.6 1.7M14.2 10.2h3.8M14.2 13.7h3.8" />
    </Base>
  )
}

/** Directions: the arrowhead map apps use. */
export function Navigate(props: IconProps) {
  return (
    <Base {...props}>
      <path d="m20 4-6.8 16-2.3-6.9L4 10.8 20 4Z" />
    </Base>
  )
}

export function Pencil(props: IconProps) {
  return (
    <Base {...props}>
      <path d="m4 20 1-4.2L16.6 4.2a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.2 19 4 20Z" />
      <path d="m14.5 6.5 3 3" />
    </Base>
  )
}

export function Bell(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2Z" />
      <path d="M10 21h4" />
    </Base>
  )
}

export function Chevron(props: IconProps) {
  return (
    <Base {...props}>
      <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
    </Base>
  )
}

export function Note(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-6.5L8 20.5v-4H5A1.5 1.5 0 0 1 3.5 15V6A1.5 1.5 0 0 1 5 4.5Z" />
      <path d="M8 9h8M8 12.5h5" />
    </Base>
  )
}

/** The ViewPass mark: a small sign with the "this way" arrow. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" fill="#0a5fb4" />
      <rect x="3.5" y="3.5" width="25" height="25" rx="5" fill="none" stroke="#fff" strokeWidth="1.8" />
      <path d="M10.5 21.5 21.5 10.5M13 10.5h8.5V19" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
