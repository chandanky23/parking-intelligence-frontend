import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Driver Intelligence · Parken Berlin",
    short_name: "Parken",
    description: "Parkschild scannen – sofort wissen, ob und bis wann du parken darfst.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F2EFE8",
    theme_color: "#F2EFE8",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
