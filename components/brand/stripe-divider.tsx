export function StripeDivider({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`stripe-divider ${className}`}><i /><i /><i /><i /><i /><i /><i /></div>;
}
