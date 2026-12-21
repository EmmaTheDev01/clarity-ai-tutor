import type { ImgHTMLAttributes } from "react";

interface FestiveLogoProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src?: string;
  alt?: string;
  /** "wordmark" for /logo.png on desktop + /favicon.png on mobile; "icon" for always /favicon.png */
  variant?: "wordmark" | "icon";
  /** Keep full wordmark on mobile (e.g. footers where horizontal space isn't constrained) */
  mobileWordmark?: boolean;
  /** Optional classes applied to the outer wrapper */
  wrapperClassName?: string;
}

export function FestiveLogo({
  src,
  alt = "Purelearn.ai Logo",
  variant = "wordmark",
  mobileWordmark = false,
  className = "h-11 w-auto sm:h-12",
  wrapperClassName: _wrapperClassName,
  ...imgProps
}: FestiveLogoProps) {
  if (variant === "icon" || mobileWordmark || src) {
    const resolvedSrc = src ?? (variant === "icon" ? "/favicon.png" : "/logo.png");
    return <img src={resolvedSrc} alt={alt} className={className} {...imgProps} />;
  }

  // Preserve visual filters like `invert` or opacity classes on the mobile favicon too
  const filterClasses = className
    .split(/\s+/)
    .filter((cls) => /^(invert|dark:invert|opacity-|hover:opacity-|transition)/.test(cls))
    .join(" ");

  return (
    <>
      <img
        src="/favicon.png"
        alt={alt}
        className={`h-11 w-11 object-contain shrink-0 sm:hidden ${filterClasses}`.trim()}
        {...imgProps}
      />
      <img
        src="/logo.png"
        alt={alt}
        className={`hidden sm:block ${className}`.trim()}
        {...imgProps}
      />
    </>
  );
}
