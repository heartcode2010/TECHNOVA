import React from 'react';

export interface BrandLogoProps {
  variant?: 'combined' | 'symbol' | 'wordmark';
  tone?: 'auto' | 'light' | 'dark' | 'mono-dark' | 'mono-light';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: { icon: 22, text: 'text-xs tracking-[0.16em]', gap: 'gap-2' },
  sm: { icon: 28, text: 'text-sm tracking-[0.16em]', gap: 'gap-2.5' },
  md: { icon: 34, text: 'text-base tracking-[0.18em]', gap: 'gap-2.5' },
  lg: { icon: 42, text: 'text-xl tracking-[0.18em]', gap: 'gap-3' },
  xl: { icon: 56, text: 'text-2xl tracking-[0.2em]', gap: 'gap-3.5' },
};

/**
 * TECHNOVA Brand Symbol:
 * Architectural chamfered keystone arch + rising asymmetric inner core.
 * Designed for high-contrast geometric clarity from 16px favicons up to hero lockups.
 */
export const TechnovaMark: React.FC<{
  size?: number;
  tone?: 'auto' | 'light' | 'dark' | 'mono-dark' | 'mono-light';
  className?: string;
}> = ({ size = 32, tone = 'auto', className = '' }) => {
  const isMonoDark = tone === 'mono-dark';
  const isMonoLight = tone === 'mono-light';

  const outerClass =
    isMonoDark
      ? 'fill-[#111315]'
      : isMonoLight
      ? 'fill-[#FFFFFF]'
      : tone === 'dark'
      ? 'fill-[#10B981]'
      : tone === 'light'
      ? 'fill-[#047857]'
      : 'fill-[#047857] dark:fill-[#10B981]';

  const coreClass =
    isMonoDark
      ? 'fill-[#111315]'
      : isMonoLight
      ? 'fill-[#FFFFFF]'
      : tone === 'dark'
      ? 'fill-[#F1F5F3]'
      : tone === 'light'
      ? 'fill-[#111315]'
      : 'fill-[#111315] dark:fill-[#F1F5F3]';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="TECHNOVA mark"
      className={className}
    >
      {/* Left ascending protective wing */}
      <path
        d="M10 48V24L26 10L31 15L18 27V48H10Z"
        className={outerClass}
      />
      {/* Right keystone pillar */}
      <path
        d="M36 10L54 25.5V48H46V29L33 18L36 10Z"
        className={outerClass}
      />
      {/* Central anchored rising prism */}
      <path
        d="M25 32L32 25L39 32V52H25V32Z"
        className={coreClass}
      />
    </svg>
  );
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'combined',
  tone = 'auto',
  size = 'sm',
  className = '',
}) => {
  const dims = SIZE_MAP[size];

  const textColor =
    tone === 'mono-light' || tone === 'dark'
      ? 'text-white'
      : tone === 'mono-dark' || tone === 'light'
      ? 'text-[#111315]'
      : 'text-[#111315] dark:text-[#F1F5F3]';

  if (variant === 'symbol') {
    return <TechnovaMark size={dims.icon} tone={tone} className={className} />;
  }

  if (variant === 'wordmark') {
    return (
      <span className={`font-heading font-extrabold uppercase whitespace-nowrap ${dims.text} ${textColor} ${className}`}>
        TECHNOVA
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center ${dims.gap} ${className}`}>
      <TechnovaMark size={dims.icon} tone={tone} className="shrink-0" />
      <span className={`font-heading font-extrabold uppercase whitespace-nowrap ${dims.text} ${textColor}`}>
        TECHNOVA
      </span>
    </span>
  );
};

export default BrandLogo;
