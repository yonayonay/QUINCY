// The policy uses these category names for data that may have a visible control.
const visible = [
  "name", "first name", "last name", "username", "email", "phone", "password", "birth date", "gender", "age",
  "postal address", "city", "country", "postal code", "organization", "government ID", "photos", "payment details",
] as const;

type Visible = typeof visible[number];
export type FormCategory = Visible | "email or phone" | "address" | "profile photo";
export type PolicyCategory = Visible | "contact information" | "health data" | "biometrics" | "precise location" |
  "location" | "contacts" | "connections" | "messages" | "IP address" | "device ID" | "advertising ID" |
  "device information" | "cookies" | "browsing history" | "usage activity" | "transaction history";
export type TrafficCategory = Visible | "street address" | "coordinates" | "user ID" | "client ID" | "visitor ID" |
  "device ID" | "session ID" | "ad click ID" | "authorization" | "access token" | "refresh token" | "API key";

export const formData: ReadonlySet<string> = new Set(visible);

// A single control can represent alternatives. Compare both options without
// treating the user's choice as two separately required fields.
export const policyAliases: ReadonlyMap<string, Visible[]> = new Map<FormCategory, Visible[]>([
  ["first name", ["name"]], ["last name", ["name"]], ["email or phone", ["email", "phone"]],
  ["address", ["postal address"]], ["profile photo", ["photos"]],
]);
