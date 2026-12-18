import { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Formly — Автозаполнение форм",
    short_name: "Formly",
    start_url: "/",
    display: "standalone",
    lang: "ru",
    background_color: "#f6f9f8",
    theme_color: "#f6f9f8",
    icons: [192, 512].map((size) => ({
      src: `/icon${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  };
}
