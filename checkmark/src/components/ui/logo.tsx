interface LogoProps {
  size?: number
  className?: string
}

export function Logo({ size = 36, className }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M 64,35 A 30,30 0 1 0 64,65"
        stroke="#EC4899"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M 64,35 L 71,48 L 93,26"
        stroke="#22C55E"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
