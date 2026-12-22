"use client";

import React from "react";

interface BrandLogoProps {
  variant?: "header" | "dark-header" | "card" | "footer";
  alt?: string;
  className?: string;
}

export default function BrandLogo({
  variant = "header",
  alt = "USA Vibes — Glow & Shop, Justo para ti",
  className = "",
}: BrandLogoProps) {
  if (variant === "dark-header") {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-xl bg-[#FDF6E6] px-2 sm:px-2.5 py-1 shadow-sm border border-[#F1A9A7]/40 ${className}`}
      >
        <img
          src="/brand/logo-cream.png"
          alt={alt}
          className="h-7 sm:h-9 w-auto max-w-[92px] sm:max-w-none object-contain"
        />
      </div>
    );
  }

  if (variant === "footer") {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-2xl bg-[#FDF6E6] px-3.5 py-2 shadow-sm border border-[#F1A9A7]/30 ${className}`}
      >
        <img
          src="/brand/logo-cream.png"
          alt={alt}
          className="h-10 sm:h-12 w-auto object-contain"
        />
      </div>
    );
  }

  if (variant === "card") {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-2xl bg-[#FDF6E6] px-4 sm:px-5 py-2.5 sm:py-3 shadow-sm border border-[#F1A9A7]/45 ${className}`}
      >
        <img
          src="/brand/logo-cream.png"
          alt={alt}
          className="h-12 sm:h-16 w-auto object-contain"
        />
      </div>
    );
  }

  // Default: "header" (tamaño equilibrado en 360px y pastilla crema limpia en modo oscuro)
  return (
    <div
      className={`inline-flex items-center justify-center transition-all dark:rounded-xl dark:bg-[#FDF6E6] dark:px-2 dark:py-1 dark:shadow-sm ${className}`}
    >
      <img
        src="/brand/logo-transparent.png"
        alt={alt}
        className="h-8 sm:h-11 w-auto max-w-[104px] sm:max-w-none object-contain dark:hidden"
      />
      <img
        src="/brand/logo-cream.png"
        alt={alt}
        className="hidden dark:block h-7 sm:h-9 w-auto max-w-[92px] sm:max-w-none object-contain"
      />
    </div>
  );
}
