import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O pacote `pg` usa módulos nativos opcionais; fica fora do bundle do servidor.
  serverExternalPackages: ["pg"],
  experimental: {
    // Habilita `forbidden()` (resposta 403 renderizada por `src/app/forbidden.tsx`).
    authInterrupts: true,
  },
};

export default nextConfig;
