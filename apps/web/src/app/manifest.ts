import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MusicKH AI – AI Music Creation & Khmer Voice Studio",
    short_name: "MusicKH AI",
    description:
      "Create original music with AI, generate Khmer songs, transform vocals with authorized voice models, and separate vocals and instrumentals.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090B",
    theme_color: "#EC168C",
    icons: [
      {
        src: "/logo.png?v=2",
        sizes: "any",
        type: "image/png",
      },
    ],
  };
}
