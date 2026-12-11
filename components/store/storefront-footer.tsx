import Link from "next/link";
import { Instagram, MessageCircle } from "lucide-react";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { ManageConsentButton } from "@/components/store/manage-consent-button";
import { telHref, type StoreDetails } from "@/lib/brand/store-details";

export function StorefrontFooter({
  details,
  whatsappUrl,
  instagramUrl,
}: {
  details: StoreDetails;
  whatsappUrl: string | null;
  instagramUrl: string | null;
}) {
  return (
    <footer className="store-footer">
      <div className="vekara-footer-shell mx-auto max-w-[1280px] px-5 pt-12 pb-8 sm:px-8 lg:px-10">
        <div className="vekara-footer-top-brand">
          <BrandLockup variant="color" className="footer-lockup" />
        </div>

        <div className="vekara-footer-columns">
          <div className="vekara-footer-col">
            <h2 className="vekara-footer-heading">Visit our Store</h2>
            <div className="vekara-footer-meta-list">
              <p>{details.hours || "Everyday: 10:00 AM – 9:30 PM IST"}</p>
              <p>{details.address || "RM Towers, Dhali Road, Udumalpet, Tamil Nadu 642126"}</p>
              {details.mapUrl && (
                <a className="vekara-footer-link-plain" href={details.mapUrl} target="_blank" rel="noopener noreferrer">
                  Get Location
                </a>
              )}
              {details.phonePrimary && telHref(details.phonePrimary) && (
                <a className="vekara-footer-link-plain" href={telHref(details.phonePrimary)!}>
                  {details.phonePrimary}
                </a>
              )}
              {details.email && (
                <a className="vekara-footer-link-plain" href={`mailto:${details.email}`}>
                  {details.email}
                </a>
              )}
            </div>
          </div>

          <nav aria-label="Quick Links" className="vekara-footer-col">
            <h2 className="vekara-footer-heading">Quick Links</h2>
            <ul className="vekara-footer-links">
              <li><Link href="/orders">Track Order</Link></li>
              <li><Link href="/size-finder">Size Analyser</Link></li>
              <li><Link href="/contact">Contact Us</Link></li>
              <li><Link href="/shop">Shop All</Link></li>
              <li><Link href="/account">My Account</Link></li>
            </ul>
          </nav>

          <nav aria-label="Policies" className="vekara-footer-col">
            <h2 className="vekara-footer-heading">Policies</h2>
            <ul className="vekara-footer-links">
              <li><Link href="/policies/privacy">Privacy Policy</Link></li>
              <li><Link href="/policies/shipping">Shipping Policy</Link></li>
              <li><Link href="/policies/terms">Terms of Service</Link></li>
              <li><Link href="/policies/returns">Return &amp; Refund Policy</Link></li>
            </ul>
          </nav>

          <nav aria-label="Categories" className="vekara-footer-col">
            <h2 className="vekara-footer-heading">Categories</h2>
            <ul className="vekara-footer-links">
              <li><Link href="/category/apparel">Apparel</Link></li>
              <li><Link href="/category/dry-fit">Dry Fit</Link></li>
              <li><Link href="/category/footwear">Footwear</Link></li>
              <li><Link href="/category/accessories">Accessories</Link></li>
              <li><Link href="/admin">Admin Portal</Link></li>
            </ul>
          </nav>
        </div>

        <div className="vekara-footer-bottom">
          <div className="vekara-footer-follow">
            <span className="vekara-footer-follow-label">Follow Us</span>
            <div className="vekara-footer-socials">
              {instagramUrl && (
                <a className="footer-social" href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Vekara on Instagram">
                  <Instagram size={18} />
                </a>
              )}
              {whatsappUrl && (
                <a className="footer-social" href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Vekara">
                  <MessageCircle size={18} />
                </a>
              )}
            </div>
          </div>

          <div className="vekara-footer-legal">
            <span>
              © {new Date().getFullYear()} {details.name} · ESTD {details.estdYear}. All Rights Reserved.
            </span>
            <span className="vekara-footer-trust-text">Cashfree Verified · GST Compliant</span>
            <ManageConsentButton />
          </div>
        </div>
      </div>
    </footer>
  );
}
