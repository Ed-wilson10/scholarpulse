import Image from "next/image";

/** Cropped from the supplied ScholarPulse cap/book/pulse artwork. */
export function LogoMark({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <Image
      src="/brand/scholarpulse-mark.png"
      width={size}
      height={size}
      alt=""
      unoptimized
      className={`object-contain ${className}`}
      aria-hidden="true"
    />
  );
}

export default function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <Image
      src={inverted ? "/brand/scholarpulse-logo-light.png" : "/brand/scholarpulse-logo.png"}
      alt="ScholarPulse"
      width={1154}
      height={262}
      priority={!inverted}
      unoptimized
      className="h-auto w-[175px] shrink-0 sm:w-[190px]"
    />
  );
}
