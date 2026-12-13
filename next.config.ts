import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O pacote `pg` usa módulos nativos opcionais; fica fora do bundle do servidor.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
