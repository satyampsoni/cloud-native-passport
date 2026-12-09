import type { MetadataRoute } from "next";

/** Lets attendees add the registration page to their home screen; it then opens full-screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cloud Native Passport · New Delhi",
    short_name: "Passport",
    description: "Get your Cloud Native Community Passport.",
    start_url: "/register",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
