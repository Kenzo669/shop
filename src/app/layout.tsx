import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Équipia",
  description: "Un bureau virtuel en 3D où des agents IA travaillent pour votre entreprise.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Applique le thème choisi avant l'affichage (sombre par défaut). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("equipia-theme");if(t==="light")document.documentElement.dataset.theme="light"}catch(e){}`,
          }}
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
