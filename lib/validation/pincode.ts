export type PincodeLookupResult = {
  pincode: string;
  state: string;
  cityHint: string | null;
  zone: "tamil-nadu" | "south-india" | "rest-of-india";
};

const EXACT_PREFIX_CITIES: Record<string, string> = {
  "600": "Chennai",
  "601": "Tiruvallur",
  "602": "Tiruvallur",
  "603": "Chengalpattu",
  "604": "Villupuram",
  "605": "Puducherry",
  "606": "Tiruvannamalai",
  "607": "Cuddalore",
  "608": "Chidambaram",
  "609": "Mayiladuthurai",
  "610": "Tiruvarur",
  "611": "Nagapattinam",
  "612": "Kumbakonam",
  "613": "Thanjavur",
  "614": "Thanjavur",
  "620": "Tiruchirappalli",
  "621": "Tiruchirappalli",
  "622": "Pudukkottai",
  "623": "Ramanathapuram",
  "624": "Dindigul",
  "625": "Madurai",
  "626": "Virudhunagar",
  "627": "Tirunelveli",
  "628": "Thoothukudi",
  "629": "Nagercoil",
  "630": "Sivaganga",
  "631": "Kanchipuram",
  "632": "Vellore",
  "635": "Krishnagiri",
  "636": "Salem",
  "637": "Namakkal",
  "638": "Erode",
  "639": "Karur",
  "641": "Coimbatore",
  "642": "Udumalpet",
  "643": "Ooty",
  "560": "Bengaluru",
  "500": "Hyderabad",
  "400": "Mumbai",
  "411": "Pune",
  "110": "New Delhi",
  "700": "Kolkata",
  "682": "Kochi",
  "695": "Thiruvananthapuram",
};

function resolveStateFromPrefix2(prefix2: number): { state: string; zone: PincodeLookupResult["zone"] } | null {
  if (prefix2 === 11) return { state: "Delhi", zone: "rest-of-india" };
  if (prefix2 >= 12 && prefix2 <= 13) return { state: "Haryana", zone: "rest-of-india" };
  if (prefix2 >= 14 && prefix2 <= 16) return { state: "Punjab", zone: "rest-of-india" };
  if (prefix2 === 17) return { state: "Himachal Pradesh", zone: "rest-of-india" };
  if (prefix2 >= 18 && prefix2 <= 19) return { state: "Jammu & Kashmir", zone: "rest-of-india" };
  if (prefix2 >= 20 && prefix2 <= 28) return { state: "Uttar Pradesh", zone: "rest-of-india" };
  if (prefix2 >= 30 && prefix2 <= 34) return { state: "Rajasthan", zone: "rest-of-india" };
  if (prefix2 >= 36 && prefix2 <= 39) return { state: "Gujarat", zone: "rest-of-india" };
  if (prefix2 >= 40 && prefix2 <= 44) return { state: "Maharashtra", zone: "rest-of-india" };
  if (prefix2 >= 45 && prefix2 <= 48) return { state: "Madhya Pradesh", zone: "rest-of-india" };
  if (prefix2 === 49) return { state: "Chhattisgarh", zone: "rest-of-india" };
  if (prefix2 >= 50 && prefix2 <= 50) return { state: "Telangana", zone: "south-india" };
  if (prefix2 >= 51 && prefix2 <= 53) return { state: "Andhra Pradesh", zone: "south-india" };
  if (prefix2 >= 56 && prefix2 <= 59) return { state: "Karnataka", zone: "south-india" };
  if (prefix2 >= 60 && prefix2 <= 64) return { state: "Tamil Nadu", zone: "tamil-nadu" };
  if (prefix2 >= 67 && prefix2 <= 69) return { state: "Kerala", zone: "south-india" };
  if (prefix2 >= 70 && prefix2 <= 74) return { state: "West Bengal", zone: "rest-of-india" };
  if (prefix2 >= 75 && prefix2 <= 77) return { state: "Odisha", zone: "rest-of-india" };
  if (prefix2 === 78) return { state: "Assam", zone: "rest-of-india" };
  if (prefix2 === 79) return { state: "North East India", zone: "rest-of-india" };
  if (prefix2 >= 80 && prefix2 <= 85) return { state: "Bihar", zone: "rest-of-india" };
  return null;
}

/**
 * Resolves state, optional city hint, and shipping zone from a valid 6-digit Indian PIN code.
 * Returns null for invalid PIN formats without network latency or third-party dependencies.
 */
export function lookupIndianPincode(rawPincode: string): PincodeLookupResult | null {
  const pincode = rawPincode.trim();
  if (!/^[1-9]\d{5}$/.test(pincode)) return null;
  const prefix2 = Number(pincode.slice(0, 2));
  const resolved = resolveStateFromPrefix2(prefix2);
  if (!resolved) return null;
  return {
    pincode,
    state: resolved.state,
    cityHint: EXACT_PREFIX_CITIES[pincode.slice(0, 3)] ?? null,
    zone: resolved.zone,
  };
}
