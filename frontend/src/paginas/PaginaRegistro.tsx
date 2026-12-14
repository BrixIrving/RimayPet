import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ErrorApi } from "../api/tipos";
import { usarSesion } from "../sesion/SesionContexto";

export function PaginaRegistro() {
  const { cliente } = usarSesion();
  const navegar = useNavigate();
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function manejarEnvio(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (contrasena.length < 10) {
      setError("La contraseña debe tener al menos 10 caracteres.");
      return;
    }

    setEnviando(true);
    try {
      await cliente.registrar(correo.trim(), contrasena);
      navegar("/login", {
        state: { mensaje: "Cuenta creada correctamente. Ahora puedes iniciar sesión." },
      });
    } catch (err) {
      if (err instanceof ErrorApi) {
        if (err.status === 409) {
          setError("Ya existe una cuenta registrada con ese correo electrónico.");
        } else if (err.status === 422) {
          setError("Datos no válidos: verifica el correo y que la contraseña tenga al menos 10 caracteres.");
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
    <section className="tarjeta" aria-labelledby="titulo-registro">
      <h1 id="titulo-registro">Crear cuenta</h1>
      <p className="texto-ayuda">Regístrate para administrar tus mascotas y emitir alertas en Ayacucho.</p>
      {error && (
        <div role="alert" className="aviso aviso-error">
          {error}
        </div>
      )}
      <form onSubmit={(e) => void manejarEnvio(e)} noValidate>
        <div className="campo">
          <label htmlFor="registro-correo">Correo electrónico</label>
          <input
            id="registro-correo"
            type="email"
            autoComplete="email"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="ejemplo@correo.com"
          />
        </div>
        <div className="campo">
          <label htmlFor="registro-contrasena">Contraseña (mínimo 10 caracteres)</label>
          <input
            id="registro-contrasena"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
        </div>
        <div className="acciones">
          <button type="submit" className="boton boton-primario" disabled={enviando}>
            {enviando ? "Creando cuenta..." : "Crear cuenta"}
          </button>
          <Link to="/login" className="boton boton-secundario">
            Ya tengo cuenta
          </Link>
        </div>
      </form>
    </section>
  );
}
