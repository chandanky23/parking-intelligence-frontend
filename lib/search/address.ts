/** The search text and its three editable parts (Berlin only, so there is no city or state field). */
export interface AddressParts { street: string; number: string; postcode: string }

export const EMPTY_PARTS: AddressParts = { street: "", number: "", postcode: "" };

export function composeAddress({ street, number, postcode }: AddressParts): string {
  const line = [street.trim(), number.trim()].filter(Boolean).join(" ");
  return [line, postcode.trim()].filter(Boolean).join(", ");
}

/** Read typed or composed text back into parts. */
export function splitAddress(text: string): AddressParts {
  let rest = text;
  const postcode = /(?:^|[\s,])(1[0-4]\d{3})(?=$|[\s,])/.exec(rest)?.[1] ?? "";
  if (postcode) rest = rest.replace(postcode, "");
  rest = rest.replace(/[\s,]*\bBerlin\s*$/i, "").replace(/[\s,]+$/, "").trim();
  const m = /^(.*\D)\s+(\d{1,4}\s?[a-zA-Z]?(?:\s?[-/]\s?\d{1,4}[a-zA-Z]?)?)$/.exec(rest);
  return m ? { street: m[1].replace(/[\s,]+$/, ""), number: m[2], postcode } : { street: rest, number: "", postcode };
}

/** Results with the typed house number first, then those in the typed postcode; the order is otherwise kept. */
export function rankResults<T extends { number?: string; postcode?: string }>(list: T[], { number, postcode }: AddressParts): T[] {
  const score = (r: T) => (number && r.number?.toLowerCase() === number.trim().toLowerCase() ? 2 : 0) + (postcode && r.postcode === postcode.trim() ? 1 : 0);
  return [...list].sort((a, b) => score(b) - score(a));
}

/** The text to search again with when the postcode hides the house number (the number may be in another postcode). */
export function retryWithoutPostcode(text: string, list: { number?: string }[]): string | null {
  const p = splitAddress(text);
  if (!p.number || !p.postcode || list.some((r) => r.number?.toLowerCase() === p.number.toLowerCase())) return null;
  return composeAddress({ ...p, postcode: "" });
}
