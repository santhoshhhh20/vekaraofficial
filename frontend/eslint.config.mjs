import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { globalIgnores } from "eslint/config";

const config = [globalIgnores([".cloudflare/", ".vinext/"]), ...nextVitals, ...nextTs];
export default config;
