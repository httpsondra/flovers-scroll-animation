import type { ComponentPropsWithoutRef } from "react";

/* F[LÓVE]RS wordmark — brackets tinted via the .wordmark .brk CSS rule. */
export default function Wordmark({
  className,
  ...rest
}: ComponentPropsWithoutRef<"span">) {
  return (
    <span className={`wordmark ${className ?? ""}`} {...rest}>
      F<span className="brk">[</span>LÓVE<span className="brk">]</span>RS
    </span>
  );
}
