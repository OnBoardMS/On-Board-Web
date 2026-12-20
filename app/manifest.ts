// app/manifest.ts
// Manifiesto de la app del panel: permite agregarlo a la pantalla de inicio del celular
// (en iPhone es requisito para recibir notificaciones push). Solo abarca /panel/.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "On Board - Marketing Solutions",
    short_name: "On Board",
    description: "Panel interno de On Board Marketing Solutions",
    start_url: "/panel/dashboard",
    scope: "/panel/",
    display: "standalone",
    background_color: "#0b101b",
    theme_color: "#0b101b",
    icons: [
      { src: "/img/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/img/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/img/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
