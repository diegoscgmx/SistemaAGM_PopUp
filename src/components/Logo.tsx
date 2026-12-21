import Image from "next/image";

/** `blanco` lo pinta blanco con un filtro: el PNG oficial solo existe en color. */
export function Logo({ blanco = false, className = "" }: { blanco?: boolean; className?: string }) {
  return (
    <Image
      src="/marca/logo.png"
      alt="AguaMarina"
      width={1200}
      height={302}
      priority
      className={`h-auto select-none ${blanco ? "brightness-0 invert" : ""} ${className}`}
      draggable={false}
    />
  );
}
