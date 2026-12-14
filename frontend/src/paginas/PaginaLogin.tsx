import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ErrorApi } from "../api/tipos";
import { usarSesion } from "../sesion/SesionContexto";

export function PaginaLogin() {
  const { iniciarSesion } = usarSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const estadoNavegacion = ubicacion.state as { mensaje?: string; desde?: string } | null;

  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function manejarEnvio(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await iniciarSesion(correo.trim(), contrasena);
      navegar(estadoNavegacion?.desde ?? "/mascotas", { replace: true });
    } catch (err) {
      if (err instanceof ErrorApi) {
        if (err.status === 401) {
          setError("Correo o contraseña incorrectos.");
        } else if (err.status === 429) {
          setError("Demasiados intentos seguidos. Por favor, espera unos minutos antes de volver a intentarlo.");
        } else if (err.status === 422) {
          setError("Ingresa un correo electrónico válido y tu contraseña.");
        } else {
          setError(err.detail);
        }
      } else {
        setError("No se pudo conectar con el servidor. Inténtalo de nuevo.");
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-login">
      <h1 id="titulo-login">Iniciar sesión</h1>
      {estadoNavegacion?.mensaje && (
        <div role="status" className="aviso aviso-exito">
          {estadoNavegacion.mensaje}
        </div>
      )}
      {error && (
        <div role="alert" className="aviso aviso-error">
          {error}
        </div>
      )}
      <form onSubmit={(e) => void manejarEnvio(e)} noValidate>
        <div className="campo">
          <label htmlFor="login-correo">Correo electrónico</label>
          <input
            id="login-correo"
            type="email"
            autoComplete="email"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="ejemplo@correo.com"
          />
        </div>
        <div className="campo">
          <label htmlFor="login-contrasena">Contraseña</label>
          <input
            id="login-contrasena"
            type="password"
            autoComplete="current-password"
            required
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
        </div>
        <div className="acciones">
          <button type="submit" className="boton boton-primario" disabled={enviando}>
            {enviando ? "Ingresando..." : "Ingresar"}
          </button>
          <Link to="/registro" className="boton boton-secundario">
            Crear cuenta nueva
          </Link>
        </div>
      </form>
    </section>
  );
}
