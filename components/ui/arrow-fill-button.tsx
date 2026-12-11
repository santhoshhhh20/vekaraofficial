"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const COMPACT_LAYOUT_BREAKPOINT = 1280;
const ANIMATION_DURATION_MS = 450;

export type ArrowFillVariant = "primary" | "secondary" | "destructive";

export interface ArrowFillButtonOwnProps {
  btnText?: string;
  href?: string;
  as?: "link" | "button";
  variant?: ArrowFillVariant;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  fullWidth?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  bgColor?: string;
  textColor?: string;
  fillBgColor?: string;
  fillTextColor?: string;
  hoverFillBgColor?: string;
  hoverFillTextColor?: string;
  arrowColor?: string;
  hoverArrowColor?: string;
  target?: string;
  rel?: string;
  ariaLabel?: string;
  onClick?: () => void;
}

const subscribeMediaQuery = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mediaQuery = window.matchMedia(`(max-width: ${COMPACT_LAYOUT_BREAKPOINT - 1}px)`);
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
};

const getCompactSnapshot = () => {
  if (typeof window === "undefined") return false;
  return window.matchMedia(`(max-width: ${COMPACT_LAYOUT_BREAKPOINT - 1}px)`).matches;
};

const getCompactServerSnapshot = () => false;

const sizeTokens = {
  sm: "min-h-[44px] h-11 px-5 pr-[52px] text-sm [--icon-circle:34px] [--icon-right:5px]",
  md: "min-h-[48px] h-12 px-6 pr-[58px] text-sm [--icon-circle:38px] [--icon-right:5px]",
  lg: "min-h-[48px] h-[52px] px-7 pr-[62px] text-base [--icon-circle:42px] [--icon-right:5px]",
} as const;

const overlayPadTokens = {
  sm: "px-5 pr-[52px]",
  md: "px-6 pr-[58px]",
  lg: "px-7 pr-[62px]",
} as const;

const arrowSizeTokens = {
  sm: "size-3.5",
  md: "size-4",
  lg: "size-[18px]",
} as const;

const variantDefaults: Record<
  ArrowFillVariant,
  {
    bg: string;
    text: string;
    border: string;
    fillBg: string;
    fillText: string;
    arrow: string;
    hoverArrow: string;
  }
> = {
  primary: {
    bg: "var(--brand-navy)",
    text: "var(--brand-white)",
    border: "var(--brand-navy)",
    fillBg: "var(--brand-white)",
    fillText: "var(--brand-navy)",
    arrow: "var(--brand-navy)",
    hoverArrow: "var(--brand-navy)",
  },
  secondary: {
    bg: "var(--brand-white)",
    text: "var(--brand-navy)",
    border: "var(--brand-navy)",
    fillBg: "var(--brand-navy)",
    fillText: "var(--brand-white)",
    arrow: "var(--brand-white)",
    hoverArrow: "var(--brand-white)",
  },
  destructive: {
    bg: "var(--brand-white)",
    text: "var(--brand-red)",
    border: "var(--brand-red)",
    fillBg: "var(--brand-red)",
    fillText: "var(--brand-white)",
    arrow: "var(--brand-white)",
    hoverArrow: "var(--brand-white)",
  },
};

export function ArrowFillButton({
  btnText = "Explore",
  href,
  as,
  variant = "primary",
  type = "button",
  disabled = false,
  fullWidth = false,
  size = "md",
  className = "",
  bgColor,
  textColor,
  fillBgColor,
  fillTextColor,
  hoverFillBgColor,
  hoverFillTextColor,
  arrowColor,
  hoverArrowColor,
  target,
  rel,
  ariaLabel,
  onClick,
}: ArrowFillButtonOwnProps) {
  const palette = variantDefaults[variant];
  const resolvedBg = bgColor ?? palette.bg;
  const resolvedText = textColor ?? palette.text;
  const resolvedFillBg = fillBgColor ?? palette.fillBg;
  const resolvedFillText = fillTextColor ?? palette.fillText;
  const resolvedHoverFillBg = hoverFillBgColor ?? resolvedFillBg;
  const resolvedHoverFillText = hoverFillTextColor ?? resolvedFillText;
  const resolvedArrow = arrowColor ?? palette.arrow;
  const resolvedHoverArrow = hoverArrowColor ?? palette.hoverArrow;

  const isCompactLayout = useSyncExternalStore(subscribeMediaQuery, getCompactSnapshot, getCompactServerSnapshot);
  const [isPressed, setIsPressed] = useState(false);
  const releaseTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (releaseTimeoutRef.current) {
        window.clearTimeout(releaseTimeoutRef.current);
      }
    };
  }, []);

  const clearPressedState = () => {
    if (releaseTimeoutRef.current) {
      window.clearTimeout(releaseTimeoutRef.current);
    }
    releaseTimeoutRef.current = window.setTimeout(() => {
      setIsPressed(false);
      releaseTimeoutRef.current = null;
    }, ANIMATION_DURATION_MS);
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    if (!isCompactLayout || event.pointerType === "mouse" || disabled) return;
    if (releaseTimeoutRef.current) {
      window.clearTimeout(releaseTimeoutRef.current);
      releaseTimeoutRef.current = null;
    }
    setIsPressed(true);
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    if (!isCompactLayout || event.pointerType === "mouse") return;
    clearPressedState();
  };

  const handlePointerCancel = (event: PointerEvent<HTMLElement>) => {
    if (!isCompactLayout || event.pointerType === "mouse") return;
    clearPressedState();
  };

  const sharedClass = cn(
    "group relative inline-flex max-w-full shrink-0 items-center justify-center overflow-hidden rounded-full border border-(--btn-border) whitespace-nowrap font-semibold leading-none no-underline [text-rendering:geometricPrecision] [--circle-inset-y:calc((100%-var(--icon-circle))/2)] transition-opacity",
    "bg-(--btn-bg) text-(--btn-text)",
    sizeTokens[size],
    fullWidth ? "w-full" : "w-fit min-w-fit",
    disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer",
    className,
  );

  const sharedStyle = {
    "--btn-bg": resolvedBg,
    "--btn-border": palette.border,
    "--btn-text": resolvedText,
    "--btn-fill-bg": resolvedFillBg,
    "--btn-fill-text": resolvedFillText,
    "--btn-fill-bg-hover": resolvedHoverFillBg,
    "--btn-fill-text-hover": resolvedHoverFillText,
    "--btn-arrow": resolvedArrow,
    "--btn-arrow-hover": resolvedHoverArrow,
    color: resolvedText,
  } as CSSProperties & Record<string, string | number>;

  const innerContent = (
    <>
      <span className="relative z-10 pb-px" style={{ color: "var(--btn-text)" }}>
        {btnText}
      </span>

      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-full bg-(--btn-fill-bg) text-(--btn-fill-text) [clip-path:inset(var(--circle-inset-y)_var(--icon-right)_var(--circle-inset-y)_calc(100%-var(--icon-right)-var(--icon-circle))_round_9999px)] transition-all duration-[450ms] ease-[cubic-bezier(0.785,0.135,0.15,0.86)] motion-reduce:transition-none group-hover:bg-(--btn-fill-bg-hover) group-hover:text-(--btn-fill-text-hover) group-hover:[clip-path:inset(0_0_0_0_round_9999px)] group-data-[pressed=true]:bg-(--btn-fill-bg-hover) group-data-[pressed=true]:text-(--btn-fill-text-hover) group-data-[pressed=true]:[clip-path:inset(0_0_0_0_round_9999px)]",
          overlayPadTokens[size],
        )}
      >
        <span className="relative z-10 pb-px whitespace-nowrap">{btnText}</span>
      </div>

      <span
        className="pointer-events-none absolute right-[var(--icon-right)] top-1/2 z-30 inline-flex h-[var(--icon-circle)] w-[var(--icon-circle)] shrink-0 -translate-y-1/2 items-center justify-center overflow-hidden rounded-full border border-(--btn-border)/20 bg-(--btn-fill-bg) text-(--btn-arrow) transition-colors duration-[450ms] ease-[cubic-bezier(0.785,0.135,0.15,0.86)] motion-reduce:transition-none group-hover:bg-(--btn-fill-bg-hover) group-hover:text-(--btn-arrow-hover) group-data-[pressed=true]:bg-(--btn-fill-bg-hover) group-data-[pressed=true]:text-(--btn-arrow-hover)"
        style={{
          WebkitMaskImage: "-webkit-radial-gradient(white, black)",
          maskImage: "radial-gradient(white, black)",
        }}
        aria-hidden="true"
      >
        <ArrowRight
          className={cn(
            "absolute left-1/2 top-1/2 translate-x-[-170%] -translate-y-1/2 origin-center scale-0 text-current transition-transform duration-[450ms] ease-[cubic-bezier(0.785,0.135,0.15,0.86)] motion-reduce:transition-none group-hover:-translate-x-1/2 group-hover:-translate-y-1/2 group-hover:scale-100 group-data-[pressed=true]:-translate-x-1/2 group-data-[pressed=true]:-translate-y-1/2 group-data-[pressed=true]:scale-100",
            arrowSizeTokens[size],
          )}
          strokeWidth={2}
        />

        <ArrowRight
          className={cn(
            "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 origin-center text-current transition-transform duration-[450ms] ease-[cubic-bezier(0.785,0.135,0.15,0.86)] motion-reduce:transition-none group-hover:translate-x-[70%] group-hover:-translate-y-1/2 group-hover:scale-0 group-data-[pressed=true]:translate-x-[70%] group-data-[pressed=true]:-translate-y-1/2 group-data-[pressed=true]:scale-0",
            arrowSizeTokens[size],
          )}
          strokeWidth={2}
        />
      </span>
    </>
  );

  const renderAsButton = as === "button" || !href;

  if (renderAsButton) {
    return (
      <button
        type={type}
        disabled={disabled}
        aria-label={ariaLabel}
        data-pressed={isPressed ? "true" : "false"}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onClick={onClick}
        className={sharedClass}
        style={sharedStyle}
      >
        {innerContent}
      </button>
    );
  }

  const isExternal = href.startsWith("http://") || href.startsWith("https://");

  if (isExternal) {
    return (
      <a
        href={href}
        target={target}
        rel={rel}
        aria-label={ariaLabel}
        data-pressed={isPressed ? "true" : "false"}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onClick={onClick}
        className={sharedClass}
        style={sharedStyle}
      >
        {innerContent}
      </a>
    );
  }

  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      data-pressed={isPressed ? "true" : "false"}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClick={onClick}
      className={sharedClass}
      style={sharedStyle}
    >
      {innerContent}
    </Link>
  );
}

export default ArrowFillButton;
