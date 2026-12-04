import type { Locale } from "@/lib/i18n/config";
import type { ProofKind } from "@/lib/client/proof";

export interface ProofContent {
  title: string; hint: string; clock: string; empty: string; unavailable: string; share: string; remove: string; saved: string;
  add: Record<ProofKind, string>; kind: Record<ProofKind, string>;
}

export const PROOF: Record<Locale, ProofContent> = {
  de: {
    title: "Beweisfotos",
    hint: "Foto vom Schild, Ticket oder Automaten. Bleibt nur auf diesem Handy, wird nach 30 Tagen gelöscht und mit Datum und Uhrzeit versehen.",
    clock: "Die Uhrzeit kommt von der Uhr deines Handys. Eine Gedächtnisstütze, falls du ein Knöllchen anfechten willst, kein amtlicher Nachweis.",
    empty: "Noch keine Fotos.",
    unavailable: "Fotos können in diesem Browser nicht gespeichert werden.",
    share: "Teilen",
    remove: "Löschen",
    saved: "Gespeichert",
    add: { sign: "Schild fotografieren", ticket: "Ticket fotografieren", machine: "Automaten fotografieren", car: "Auto fotografieren" },
    kind: { sign: "Schild", ticket: "Ticket", machine: "Automat", car: "Auto" },
  },
  en: {
    title: "Proof photos",
    hint: "A photo of the sign, ticket or machine. Stays only on this phone, is deleted after 30 days and gets a date and time on it.",
    clock: "The time comes from your phone's clock. A memory aid if you want to contest a fine, not an official record.",
    empty: "No photos yet.",
    unavailable: "This browser cannot store photos.",
    share: "Share",
    remove: "Delete",
    saved: "Saved",
    add: { sign: "Photo of the sign", ticket: "Photo of the ticket", machine: "Photo of the machine", car: "Photo of the car" },
    kind: { sign: "Sign", ticket: "Ticket", machine: "Machine", car: "Car" },
  },
};
