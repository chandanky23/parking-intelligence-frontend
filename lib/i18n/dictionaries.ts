import "server-only";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import type { Dict } from "./de";

const dictionaries: Record<Locale, () => Promise<Dict>> = {
  de: () => import("./de").then((m) => m.default),
  en: () => import("./en").then((m) => m.default),
};

export async function getDictionary(lang: string): Promise<Dict> {
  if (!isLocale(lang)) notFound();
  return dictionaries[lang]();
}

export type { Dict };
