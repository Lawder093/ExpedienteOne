import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Los comandos del repositorio y Vercel se ejecutan desde esta carpeta.
  // Evita que otros package-lock del equipo amplíen el escaneo a todo el usuario.
  outputFileTracingRoot: process.cwd(),
  turbopack: { root: process.cwd() },
};

export default nextConfig;
