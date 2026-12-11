"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type CtaVariant = "primary" | "secondary" | "tertiary" | "destructive";
export type CtaSize = "sm" | "md" | "lg";

const variantClasses: Record<CtaVariant, string> = {
  primary:
    "bg-brand-navy text-brand-white border border-brand-navy hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy",
  secondary:
    "bg-brand-white text-brand-navy border border-brand-navy hover:bg-brand-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy",
  tertiary:
    "bg-transparent text-brand-navy border border-transparent underline underline-offset-4 hover:opacity-80 px-2",
  destructive:
    "bg-brand-white text-brand-red border border-brand-red hover:bg-brand-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red",
};

const sizeClasses: Record<CtaSize, string> = {
  sm: "min-h-[44px] px-4 text-sm",
  md: "min-h-[48px] px-5 text-sm",
  lg: "min-h-[48px] px-7 text-base",
};

const baseClasses =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold leading-none tracking-[0.02em] transition-transform duration-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none";

type CommonProps = {
  variant?: CtaVariant;
  size?: CtaSize;
  fullWidth?: boolean;
  children: ReactNode;
  className?: string;
};

export function CtaButton({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  children,
  type = "button",
  ...props
}: CommonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps>) {
  return (
    <button
      type={type}
      className={cn(baseClasses, variantClasses[variant], sizeClasses[size], fullWidth && "w-full", className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function CtaLink({
  href,
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  children,
  ...props
}: CommonProps & { href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof CommonProps | "href">) {
  const classes = cn(baseClasses, variantClasses[variant], sizeClasses[size], fullWidth && "w-full", className);
  const external = href.startsWith("http://") || href.startsWith("https://") || href.startsWith("mailto:") || href.startsWith("tel:");
  if (external) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes} {...props}>
      {children}
    </Link>
  );
}
