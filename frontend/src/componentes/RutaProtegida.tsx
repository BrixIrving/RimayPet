import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { usarSesion } from "../sesion/SesionContexto";

export function RutaProtegida({ children }: { children: ReactNode }) {
  const { autenticado } = usarSesion();
  const ubicacion = useLocation();

  if (!autenticado) {
    return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  }

  return <>{children}</>;
}
