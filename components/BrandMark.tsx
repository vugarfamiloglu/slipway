// Slipway mark: a hull on a launch ramp, sliding toward the water line.

interface Props {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 32, className = "" }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="30" height="30" rx="7" className="mark-bg" />
      <path d="M6 23 L26 11" className="mark-ramp" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M13.5 11.5 L23 6 L24.5 12.5 Q19.5 15.5 15 14.5 Z"
        className="mark-hull"
      />
      <path d="M5 26 Q9 24.5 13 26 T21 26 T29 26" className="mark-wave" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
