import type { ImgHTMLAttributes } from "react";

interface FestiveLogoProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src?: string;
  alt?: string;
  /** "wordmark" for /logo.png (default), "icon" for square /favicon.png */
  variant?: "wordmark" | "icon";
  /** Optional classes applied to the outer wrapper */
  wrapperClassName?: string;
}

export function FestiveLogo({
  src,
  alt = "Purelearn.ai Logo",
  variant = "wordmark",
  className = "h-11 w-auto sm:h-12",
  wrapperClassName: _wrapperClassName,
  ...imgProps
}: FestiveLogoProps) {
  const resolvedSrc = src ?? (variant === "icon" ? "/favicon.png" : "/logo.png");
  return <img src={resolvedSrc} alt={alt} className={className} {...imgProps} />;
}
