type Props = { className?: string; title?: string };

const stripes = [
  "0,167 8,153 16,167 16,273 0,273",
  "30,109 38,95 46,109 46,273 30,273",
  "60,50 68,36 76,50 76,273 60,273",
  "91,14 99,0 107,14 107,273 91,273",
  "122,50 130,36 138,50 138,273 122,273",
  "151,109 159,95 167,109 167,273 151,273",
  "181,167 189,153 197,167 197,273 181,273",
];

export function BrandMarkOutline({ className, title = "Vekara seven-stripe outline" }: Props) {
  return <svg viewBox="0 0 197 371" className={className} role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg">
    {stripes.map((points, index) => <polygon key={index} points={points} pathLength="1" />)}
    <rect x="0" y="286" width="196" height="85" pathLength="1" />
  </svg>;
}
