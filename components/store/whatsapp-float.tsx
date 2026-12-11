"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";

export function WhatsAppFloat({ href }: { href: string | null }) {
  const pathname = usePathname();
  const [stickyCartVisible, setStickyCartVisible] = useState(false);
  useEffect(() => {
    const update = (event: Event) => setStickyCartVisible(Boolean((event as CustomEvent<{ visible?: boolean }>).detail?.visible));
    window.addEventListener("vekara:sticky-cart", update);
    return () => window.removeEventListener("vekara:sticky-cart", update);
  }, []);
  if (!href || pathname === "/checkout" || stickyCartVisible) return null;
  return <a className="whatsapp-float" href={href} target="_blank" rel="noopener noreferrer" aria-label="Chat with Vekara on WhatsApp" title="Chat with us"><MessageCircle size={21} /><span>Chat with us</span></a>;
}
