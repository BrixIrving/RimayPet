import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Encabezado } from "./componentes/Encabezado";
import { RutaProtegida } from "./componentes/RutaProtegida";
import { PaginaAlertaPublica } from "./paginas/PaginaAlertaPublica";
import { PaginaEstado } from "./paginas/PaginaEstado";
import { PaginaLogin } from "./paginas/PaginaLogin";
import { PaginaMascotas } from "./paginas/PaginaMascotas";
import { PaginaRegistro } from "./paginas/PaginaRegistro";
import { PaginaReportar } from "./paginas/PaginaReportar";
import { ProveedorSesion } from "./sesion/SesionContexto";

export function RutasAplicacion() {
  return (
    <>
      <Encabezado />
      <main className="contenedor">
        <Routes>
          <Route path="/" element={<Navigate to="/mascotas" replace />} />
          <Route path="/registro" element={<PaginaRegistro />} />
          <Route path="/login" element={<PaginaLogin />} />
          <Route
            path="/mascotas"
            element={
              <RutaProtegida>
                <PaginaMascotas />
              </RutaProtegida>
            }
          />
          <Route
            path="/reportar"
            element={
              <RutaProtegida>
                <PaginaReportar />
              </RutaProtegida>
            }
          />
          <Route path="/alerta/:id" element={<PaginaAlertaPublica />} />
          <Route path="/estado" element={<PaginaEstado />} />
          <Route path="*" element={<Navigate to="/mascotas" replace />} />
        </Routes>
      </main>
    </>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ProveedorSesion>
        <RutasAplicacion />
      </ProveedorSesion>
    </BrowserRouter>
  );
}
