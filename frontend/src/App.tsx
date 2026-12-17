import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Encabezado } from "./componentes/Encabezado";
import { RutaProtegida } from "./componentes/RutaProtegida";
import { PaginaAlertaPublica } from "./paginas/PaginaAlertaPublica";
import { PaginaEstado } from "./paginas/PaginaEstado";
import { PaginaLogin } from "./paginas/PaginaLogin";
import { PaginaExplorar } from "./paginas/PaginaExplorar";
import { PaginaInicio } from "./paginas/PaginaInicio";
import { PaginaMensajes } from "./paginas/PaginaMensajes";
import { PaginaMascotas } from "./paginas/PaginaMascotas";
import { PaginaPerfil } from "./paginas/PaginaPerfil";
import { PaginaRegistro } from "./paginas/PaginaRegistro";
import { PaginaReportar } from "./paginas/PaginaReportar";
import { ProveedorSesion } from "./sesion/SesionContexto";

export function RutasAplicacion() {
  return (
    <>
      <Encabezado />
      <main className="contenedor">
        <Routes>
          <Route path="/" element={<RutaProtegida><PaginaInicio /></RutaProtegida>} />
          <Route path="/inicio" element={<Navigate to="/" replace />} />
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
          <Route
            path="/perfil"
            element={
              <RutaProtegida>
                <PaginaPerfil />
              </RutaProtegida>
            }
          />
          <Route
            path="/explorar"
            element={
              <RutaProtegida>
                <PaginaExplorar />
              </RutaProtegida>
            }
          />
          <Route
            path="/mensajes"
            element={
              <RutaProtegida>
                <PaginaMensajes />
              </RutaProtegida>
            }
          />
          <Route path="/alerta/:id" element={<PaginaAlertaPublica />} />
          <Route path="/estado" element={<PaginaEstado />} />
          <Route path="*" element={<Navigate to="/" replace />} />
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
