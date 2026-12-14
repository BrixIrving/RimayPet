import { useEffect, useState } from "react";
import type { EstadoSalud } from "../api/tipos";
import { usarSesion } from "../sesion/SesionContexto";

export function PaginaEstado() {
  const { cliente } = usarSesion();
  const [salud, setSalud] = useState<EstadoSalud | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function comprobar() {
    setError(null);
    try {
      const res = await cliente.consultarSalud();
      setSalud(res);
    } catch {
      setError("La API no respondió como disponible.");
      setSalud(null);
    }
  }

  useEffect(() => {
    void comprobar();
  }, []);

  return (
    <section className="tarjeta" aria-labelledby="titulo-estado">
      <h1 id="titulo-estado">Estado del servicio</h1>
      {error && (
        <div role="alert" className="aviso aviso-error">
          {error}
        </div>
      )}
      {salud && (
        <div className="aviso aviso-exito">
          <p style={{ margin: "0 0 0.5rem" }}>
            Estado de la API: <strong>{salud.estado}</strong>
          </p>
          <p style={{ margin: 0 }}>
            Réplica que respondió (<code>X-Replica-Id</code>):{" "}
            <strong>{salud.replicaId ?? "No informado"}</strong>
          </p>
        </div>
      )}
      <button type="button" className="boton boton-secundario" onClick={() => void comprobar()}>
        Volver a comprobar
      </button>
    </section>
  );
}
