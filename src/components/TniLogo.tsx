"use client";

import React from "react";

interface TniLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "w-9 h-9",
  md: "w-11 h-11",
  lg: "w-20 h-20",
};

export default function TniLogo({ size = "md", className = "" }: TniLogoProps) {
  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-tni.svg"
        alt="Logo Tentara Nasional Indonesia"
        className="w-full h-full object-contain drop-shadow-md"
      />
    </div>
  );
}
