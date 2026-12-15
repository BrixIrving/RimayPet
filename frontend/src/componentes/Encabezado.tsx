import { Link, useNavigate } from "react-router-dom";
import { usarSesion } from "../sesion/SesionContexto";

export function Encabezado() {
  const { autenticado, cerrarSesion } = usarSesion();
  const navegar = useNavigate();

  async function manejarCierre() {
    await cerrarSesion();
    navegar("/login");
  }

  return (
    <header className="encabezado">
      <div className="encabezado-contenido">
        <Link to={autenticado ? "/mascotas" : "/login"} className="marca">
          <img src="/icons/RimayPet_logo_icono-192.png" alt="Logo RimayPet" />
          <span>RimayPet</span>
        </Link>
        <nav className="navegacion" aria-label="Navegación principal">
          {autenticado ? (
            <>
              <Link to="/mascotas" className="enlace-nav">
                Mis mascotas
              </Link>
              <Link to="/reportar" className="enlace-nav">
                Reportar pérdida
              </Link>
              <Link to="/estado" className="enlace-nav">
                Estado
              </Link>
              <button type="button" className="boton-nav" onClick={() => void manejarCierre()}>
                Cerrar sesión
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="enlace-nav">
                Iniciar sesión
              </Link>
              <Link to="/registro" className="enlace-nav">
                Crear cuenta
              </Link>
              <Link to="/estado" className="enlace-nav">
                Estado
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
