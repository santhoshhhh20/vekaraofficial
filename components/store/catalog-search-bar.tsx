"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, X } from "lucide-react";
import { formatINR } from "@/lib/money";
import { track } from "@/lib/analytics/track";
import { findMatchingStoreShortcuts, type SearchCategoryInput } from "@/lib/brand/search-shortcuts";
import { cn } from "@/lib/utils";

type SearchHit = {
  id: string;
  name: string;
  slug: string;
  price_paise: number;
  brand_name?: string | null;
  brand?: { name: string } | null;
};

export function CatalogSearchBar({
  defaultValue = "",
  placeholder = "Search shirts, jeans, cotton pants, dry fit, footwear…",
  autoFocus = false,
  variant = "default",
  categories = [],
  inputRefExternal,
  onNavigate,
  onClose,
  className = "",
}: {
  defaultValue?: string;
  placeholder?: string;
  autoFocus?: boolean;
  variant?: "default" | "navbar";
  categories?: readonly SearchCategoryInput[];
  inputRefExternal?: RefObject<HTMLInputElement | null>;
  onNavigate?: () => void;
  onClose?: () => void;
  className?: string;
}) {
  const inputId = useId();
  const [query, setQuery] = useState(defaultValue);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [openDropdown, setOpenDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const internalInputRef = useRef<HTMLInputElement>(null);
  const inputRef = inputRefExternal ?? internalInputRef;

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus, inputRef]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/products/search?q=${encodeURIComponent(trimmed)}&limit=6`,
          { signal: controller.signal },
        );
        const json = (await res.json()) as { ok?: boolean; data?: SearchHit[] };
        if (res.ok && json.ok && Array.isArray(json.data)) {
          setHits(json.data);
          setOpenDropdown(true);
        }
      } catch {
        /* Ignore abort/transient network errors while typing. */
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpenDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const trimmed = query.trim();
  const shortcuts = trimmed.length >= 1 ? findMatchingStoreShortcuts(trimmed, categories, 4) : [];
  const showDropdown = openDropdown && (trimmed.length >= 2 || shortcuts.length > 0);
  const isNavbar = variant === "navbar";

  return (
    <div ref={wrapperRef} className={cn("vekara-search-shell", isNavbar && "vekara-search-shell-navbar", className)}>
      <form
        action="/search"
        role="search"
        className={cn("vekara-curved-search", isNavbar && "vekara-curved-search-navbar")}
        onSubmit={(event) => {
          if (trimmed.length < 2) {
            event.preventDefault();
            inputRef.current?.focus();
            return;
          }
          track("search", { search_term: trimmed });
          setOpenDropdown(false);
          onNavigate?.();
        }}
      >
        <label className="sr-only" htmlFor={inputId}>
          Search Vekara products
        </label>
        <Search size={isNavbar ? 15 : 18} className="vekara-search-lead-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          id={inputId}
          name="q"
          type="search"
          autoComplete="off"
          value={query}
          onFocus={() => {
            if (trimmed.length >= 1 && (hits.length > 0 || shortcuts.length > 0)) {
              setOpenDropdown(true);
            }
          }}
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            const nextTrimmed = next.trim();
            if (nextTrimmed.length >= 1) {
              setOpenDropdown(true);
            } else {
              setHits([]);
              setLoading(false);
              setOpenDropdown(false);
            }
          }}
          placeholder={placeholder}
          className="vekara-curved-search-input"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search query"
            className="vekara-search-clear-btn"
            onClick={() => {
              setQuery("");
              setHits([]);
              setOpenDropdown(false);
              inputRef.current?.focus();
            }}
          >
            <X size={14} />
          </button>
        )}
        <button
          type="submit"
          aria-label="Submit search"
          className={cn("vekara-curved-search-submit", isNavbar && "vekara-curved-search-submit-navbar")}
        >
          {isNavbar ? <Search size={14} aria-hidden="true" /> : "Search"}
        </button>
        {onClose && (
          <button
            type="button"
            aria-label="Close search bar"
            className="vekara-search-dismiss-btn"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        )}
      </form>

      {showDropdown && (
        <div
          className={cn("vekara-search-dropdown", isNavbar && "vekara-search-dropdown-navbar")}
          role="region"
          aria-label="Live search suggestions"
        >
          {shortcuts.length > 0 && (
            <div className="border-b border-slate-200/80 bg-slate-50/75 px-3 py-2">
              <p className="px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#282B4A]/70">
                Categories &amp; Store Tools
              </p>
              <ul className="space-y-0.5">
                {shortcuts.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-900 hover:bg-[#282B4A]/[0.06]"
                      onClick={() => {
                        setOpenDropdown(false);
                        onNavigate?.();
                      }}
                    >
                      <span className="min-w-0 truncate">
                        <span className="mr-1.5 rounded bg-[#282B4A]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#282B4A]">
                          {item.kind}
                        </span>
                        <span className="font-semibold text-slate-950">{item.label}</span>
                        <span className="ml-1.5 hidden text-slate-500 sm:inline">· {item.description}</span>
                      </span>
                      <ArrowUpRight size={13} className="shrink-0 text-[#282B4A]" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {trimmed.length >= 2 && (
            <>
              {loading && hits.length === 0 ? (
                <p className="px-4 py-3 text-xs text-slate-600">Searching Vekara catalog…</p>
              ) : hits.length > 0 ? (
                <>
                  <ul className="divide-y divide-slate-200/70">
                    {hits.map((item) => {
                      const brandLabel = item.brand?.name ?? item.brand_name;
                      return (
                        <li key={item.id}>
                          <Link
                            href={`/products/${item.slug}`}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm text-slate-900 hover:bg-[#282B4A]/[0.04]"
                            onClick={() => {
                              setOpenDropdown(false);
                              onNavigate?.();
                            }}
                          >
                            <span className="min-w-0 truncate">
                              {brandLabel && (
                                <span className="mr-2 text-[10px] font-semibold uppercase tracking-wider text-[#282B4A]/70">
                                  {brandLabel}
                                </span>
                              )}
                              <span className="font-medium text-slate-950">{item.name}</span>
                            </span>
                            <span className="shrink-0 font-semibold text-[#282B4A]">
                              {formatINR(item.price_paise)}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  <Link
                    href={`/search?q=${encodeURIComponent(trimmed)}`}
                    className="block border-t border-slate-200 bg-slate-50/60 px-4 py-2.5 text-center text-xs font-semibold text-[#282B4A] underline underline-offset-4 hover:bg-[#282B4A]/[0.05]"
                    onClick={() => {
                      setOpenDropdown(false);
                      onNavigate?.();
                    }}
                  >
                    See all results for “{trimmed}” →
                  </Link>
                </>
              ) : (
                <p className="px-4 py-3 text-xs text-slate-600">
                  No direct product matches for “{trimmed}”.{" "}
                  <Link
                    href={`/search?q=${encodeURIComponent(trimmed)}`}
                    className="font-semibold text-[#282B4A] underline"
                    onClick={() => {
                      setOpenDropdown(false);
                      onNavigate?.();
                    }}
                  >
                    Search full catalog
                  </Link>
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
