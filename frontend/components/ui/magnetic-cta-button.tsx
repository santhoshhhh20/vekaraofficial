"use client";

import Link from "next/link";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { computeMagneticOffset } from "@/lib/brand/community-links";
import { cn } from "@/lib/utils";

export type MagneticCtaTone = "blue-to-white" | "white-to-blue";

export interface MagneticCtaButtonProps {
  href: string;
  label: string;
  ariaLabel?: string;
  icon?: ReactNode;
  showArrow?: boolean;
  tone?: MagneticCtaTone;
  maxPullPx?: number;
  className?: string;
  external?: boolean;
  onClick?: () => void;
}

const SPRING_CONFIG = { stiffness: 320, damping: 22, mass: 0.45 };
const MotionLink = motion.create(Link);

export function MagneticCtaButton({
  href,
  label,
  ariaLabel,
  icon,
  showArrow = true,
  tone = "blue-to-white",
  maxPullPx = 10,
  className,
  external = true,
  onClick,
}: MagneticCtaButtonProps) {
  const anchorRef = useRef<HTMLAnchorElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const innerRawX = useMotionValue(0);
  const innerRawY = useMotionValue(0);

  const x = useSpring(rawX, SPRING_CONFIG);
  const y = useSpring(rawY, SPRING_CONFIG);
  const innerX = useSpring(innerRawX, SPRING_CONFIG);
  const innerY = useSpring(innerRawY, SPRING_CONFIG);

  const handlePointerMove = (event: PointerEvent<HTMLAnchorElement>) => {
    if (prefersReducedMotion || event.pointerType !== "mouse") return;
    const node = anchorRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const offset = computeMagneticOffset({
      clientX: event.clientX,
      clientY: event.clientY,
      rect,
      maxPullPx,
    });
    rawX.set(offset.x);
    rawY.set(offset.y);
    innerRawX.set(Math.round(offset.x * 0.35 * 100) / 100);
    innerRawY.set(Math.round(offset.y * 0.35 * 100) / 100);
  };

  const resetPosition = () => {
    setIsHovered(false);
    rawX.set(0);
    rawY.set(0);
    innerRawX.set(0);
    innerRawY.set(0);
  };

  const isBlueBase = tone === "blue-to-white";

  const sharedClass = cn(
    "group relative inline-flex min-h-[46px] shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[#282B4A] px-6 py-2.5 text-sm font-semibold tracking-[0.01em] no-underline shadow-[0_6px_20px_-6px_rgba(40,43,74,0.32)] outline-none transition-shadow duration-300 hover:shadow-[0_12px_28px_-6px_rgba(40,43,74,0.42)] focus-visible:ring-2 focus-visible:ring-[#282B4A] focus-visible:ring-offset-2 focus-visible:ring-offset-white motion-reduce:transition-none",
    isBlueBase
      ? "bg-[#282B4A] text-white hover:text-[#282B4A] focus-visible:text-[#282B4A]"
      : "bg-white text-[#282B4A] hover:text-white focus-visible:text-white",
    className,
  );

  const innerContent = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 rounded-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          isBlueBase ? "bg-white" : "bg-[#282B4A]",
          isHovered
            ? "translate-y-0 scale-100"
            : "translate-y-[105%] scale-95 group-hover:translate-y-0 group-hover:scale-100 group-focus-visible:translate-y-0 group-focus-visible:scale-100",
        )}
      />

      <motion.span
        style={prefersReducedMotion ? undefined : { x: innerX, y: innerY }}
        className="relative z-10 inline-flex items-center gap-2 whitespace-nowrap"
      >
        {icon && (
          <span
            className="inline-flex shrink-0 items-center justify-center transition-transform duration-300 group-hover:scale-110 motion-reduce:transition-none"
            aria-hidden="true"
          >
            {icon}
          </span>
        )}
        <span>{label}</span>
        {showArrow && (
          <ArrowUpRight
            size={15}
            strokeWidth={2.2}
            aria-hidden="true"
            className="shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
          />
        )}
      </motion.span>
    </>
  );

  const sharedMotionProps = {
    ref: anchorRef,
    "aria-label": ariaLabel ?? label,
    "data-magnetic-cta": tone,
    onPointerEnter: (event: PointerEvent<HTMLAnchorElement>) => {
      if (event.pointerType === "mouse") setIsHovered(true);
    },
    onPointerMove: handlePointerMove,
    onPointerLeave: resetPosition,
    onPointerCancel: resetPosition,
    onBlur: resetPosition,
    onClick,
    style: prefersReducedMotion ? undefined : { x, y },
    whileTap: prefersReducedMotion ? undefined : { scale: 0.97 },
    className: sharedClass,
  };

  if (external) {
    return (
      <motion.a href={href} target="_blank" rel="noopener noreferrer" {...sharedMotionProps}>
        {innerContent}
      </motion.a>
    );
  }

  return (
    <MotionLink href={href} {...sharedMotionProps}>
      {innerContent}
    </MotionLink>
  );
}

export default MagneticCtaButton;
