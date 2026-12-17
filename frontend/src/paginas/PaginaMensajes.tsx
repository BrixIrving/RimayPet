import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ErrorApi } from "../api/tipos";
import type { Conversacion, Mensaje } from "../api/tipos";
import { AvatarUsuario } from "../componentes/AvatarUsuario";
import { usarSesion } from "../sesion/SesionContexto";

function combinarMensajes(anteriores: Mensaje[], nuevos: Mensaje[]): Mensaje[] {
  const unicos = new Map(anteriores.map((mensaje) => [mensaje.id, mensaje]));
  for (const mensaje of nuevos) unicos.set(mensaje.id, mensaje);
  return [...unicos.values()].sort((a, b) => a.creadoEn.localeCompare(b.creadoEn) || a.id.localeCompare(b.id));
}

export function PaginaMensajes() {
  const { cliente, cuenta } = usarSesion();
  const [parametros] = useSearchParams();
  const [conversaciones, setConversaciones] = useState<Conversacion[]>([]);
  const [seleccionada, setSeleccionada] = useState<string | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [cursorMensajes, setCursorMensajes] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [cargandoAnteriores, setCargandoAnteriores] = useState(false);
  const inicioSolicitado = useRef<string | null>(null);
  const conversacionActiva = conversaciones.find((conversacion) => conversacion.id === seleccionada) ?? null;

  useEffect(() => {
    let activa = true;
    void cliente.obtenerConversaciones()
      .then((lista) => {
        if (!activa) return;
        setConversaciones(lista);
        setSeleccionada((actual) => actual ?? lista[0]?.id ?? null);
      })
      .catch((err: unknown) => setError(err instanceof ErrorApi ? err.detail : "No se pudieron cargar tus conversaciones."))
      .finally(() => { if (activa) setCargando(false); });
    return () => { activa = false; };
  }, [cliente]);

  useEffect(() => {
    const destinatario = parametros.get("nuevo");
    if (!destinatario || destinatario === cuenta?.id || inicioSolicitado.current === destinatario) return;
    inicioSolicitado.current = destinatario;
    let activa = true;
    setError(null);
    void cliente.crearConversacion(destinatario)
      .then(async ({ id }) => {
        const lista = await cliente.obtenerConversaciones();
        if (!activa) return;
        setConversaciones(lista);
        setSeleccionada(id);
      })
      .catch((err: unknown) => {
        if (activa) setError(err instanceof ErrorApi ? err.detail : "No se pudo iniciar la conversación.");
      });
    return () => { activa = false; };
  }, [cliente, parametros, cuenta?.id]);

  useEffect(() => {
    if (!seleccionada) {
      setMensajes([]);
      setCursorMensajes(null);
      return;
    }
    let activa = true;
    setCursorMensajes(null);
    void cliente.obtenerMensajes(seleccionada)
      .then((pagina) => {
        if (!activa) return;
        setMensajes([...pagina.mensajes].reverse());
        setCursorMensajes(pagina.siguienteCursor);
      })
      .catch((err: unknown) => { if (activa) setError(err instanceof ErrorApi ? err.detail : "No se pudieron cargar los mensajes."); });
    return () => { activa = false; };
  }, [cliente, seleccionada]);

  useEffect(() => {
    if (!seleccionada) return;
    let activa = true;
    let conexion: WebSocket | undefined;
    let reintento: ReturnType<typeof setTimeout> | undefined;
    let renovarToken = false;
    const conectar = async () => {
      try {
        const token = await cliente.obtenerTokenAcceso(renovarToken);
        renovarToken = false;
        if (!activa) return;
        const protocolo = window.location.protocol === "https:" ? "wss:" : "ws:";
        const urlConfigurada = import.meta.env.VITE_WS_URL;
        const url = urlConfigurada || `${protocolo}//${window.location.host}/ws`;
        conexion = new WebSocket(url);
        conexion.onopen = () => conexion?.send(JSON.stringify({ tipo: "autenticar", accessToken: token }));
        conexion.onmessage = (evento) => {
          let datos: { tipo?: string; mensaje?: Mensaje };
          try {
            datos = JSON.parse(String(evento.data)) as { tipo?: string; mensaje?: Mensaje };
          } catch {
            return;
          }
          if (datos.tipo === "ping") {
            conexion?.send(JSON.stringify({ tipo: "pong" }));
          } else if (datos.tipo === "autenticado") {
            setError(null);
            void cliente.obtenerMensajes(seleccionada).then((pagina) => {
              if (!activa) return;
              setMensajes((actuales) => combinarMensajes(actuales, [...pagina.mensajes].reverse()));
              setCursorMensajes((actual) => actual ?? pagina.siguienteCursor);
            }).catch(() => setError("No se pudo actualizar el historial de mensajes."));
          } else if (datos.tipo === "mensaje_nuevo" && datos.mensaje?.idConversacion === seleccionada) {
            setMensajes((actuales) => actuales.some((mensaje) => mensaje.id === datos.mensaje!.id)
              ? actuales
              : [...actuales, datos.mensaje!]);
          }
        };
        conexion.onclose = (evento) => {
          if (!activa) return;
          renovarToken = evento.code === 4401;
          reintento = setTimeout(() => void conectar(), 2000);
        };
        conexion.onerror = () => setError("La conexión en tiempo real se interrumpió; intentando reconectar.");
      } catch (err) {
        if (!activa) return;
        if (err instanceof ErrorApi && err.status === 401) {
          setError(err.detail);
          return;
        }
        setError("La conexión en tiempo real no está disponible; intentando reconectar.");
        reintento = setTimeout(() => void conectar(), 3000);
      }
    };
    void conectar();
    return () => {
      activa = false;
      if (reintento) clearTimeout(reintento);
      conexion?.close(1000, "Conversación cambiada");
    };
  }, [cliente, seleccionada]);

  async function cargarAnteriores() {
    if (!seleccionada || !cursorMensajes) return;
    setCargandoAnteriores(true);
    setError(null);
    try {
      const pagina = await cliente.obtenerMensajes(seleccionada, cursorMensajes);
      setMensajes((actuales) => combinarMensajes([...pagina.mensajes].reverse(), actuales));
      setCursorMensajes(pagina.siguienteCursor);
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : "No se pudieron cargar mensajes anteriores.");
    } finally {
      setCargandoAnteriores(false);
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!seleccionada || !texto.trim()) return;
    setEnviando(true);
    setError(null);
    try {
      const mensaje = await cliente.enviarMensaje(seleccionada, texto.trim());
      setMensajes((actuales) => [...actuales, mensaje]);
      setTexto("");
      setConversaciones(await cliente.obtenerConversaciones());
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : "No se pudo enviar el mensaje.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="pagina-social">
      <header className="encabezado-pagina">
        <p className="sobretitulo">MENSAJERÍA</p>
        <h1>Tus conversaciones</h1>
        <p>Habla con otros dueños de mascotas de forma directa.</p>
      </header>
      {error && <div role="alert" className="aviso aviso-error">{error}</div>}
      <section className="tarjeta panel-mensajes" aria-label="Mensajes directos">
        <aside className="lista-conversaciones" aria-label="Conversaciones">
          <h2>Mensajes</h2>
          {cargando && <p role="status">Cargando...</p>}
          {!cargando && conversaciones.length === 0 && <p className="texto-ayuda">Aún no tienes conversaciones.</p>}
          {conversaciones.map((conversacion) => (
            <button
              type="button"
              key={conversacion.id}
              className={`elemento-conversacion${seleccionada === conversacion.id ? " seleccionado" : ""}`}
              onClick={() => setSeleccionada(conversacion.id)}
            >
              <AvatarUsuario nombre={conversacion.nombreParticipante} fotoUrl={conversacion.fotoParticipanteUrl ?? undefined} />
              <span>
                <strong>{conversacion.nombreParticipante}</strong>
                <small>{conversacion.ultimoMensaje?.contenido ?? "Inicia la conversación"}</small>
              </span>
            </button>
          ))}
          <Link className="enlace-sutil" to="/explorar">Encontrar personas</Link>
        </aside>
        <div className="hilo-mensajes">
          {conversacionActiva ? (
            <>
              <header className="hilo-cabecera">
                <AvatarUsuario nombre={conversacionActiva.nombreParticipante} fotoUrl={conversacionActiva.fotoParticipanteUrl ?? undefined} />
                <strong>{conversacionActiva.nombreParticipante}</strong>
              </header>
              <div className="lista-mensajes" aria-live="polite">
                {cursorMensajes && (
                  <button className="boton boton-secundario boton-anteriores" type="button" disabled={cargandoAnteriores} onClick={() => void cargarAnteriores()}>
                    {cargandoAnteriores ? "Cargando..." : "Cargar mensajes anteriores"}
                  </button>
                )}
                {mensajes.length === 0 && <p className="texto-ayuda">Saluda y comienza la conversación.</p>}
                {mensajes.map((mensaje) => (
                  <p className={`burbuja-mensaje${mensaje.idRemitente === cuenta?.id ? " propio" : ""}`} key={mensaje.id}>
                    {mensaje.contenido}
                    <time dateTime={mensaje.creadoEn}>{new Date(mensaje.creadoEn).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}</time>
                  </p>
                ))}
              </div>
              <form className="formulario-mensaje" onSubmit={(e) => void enviar(e)}>
                <label className="solo-lectores" htmlFor="mensaje-nuevo">Escribe un mensaje</label>
                <input id="mensaje-nuevo" maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe un mensaje..." />
                <button className="boton boton-primario" type="submit" disabled={enviando || !texto.trim()}>{enviando ? "Enviando..." : "Enviar"}</button>
              </form>
            </>
          ) : (
            <div className="estado-mensajes-vacio">
              <span aria-hidden="true">✉</span>
              <h2>Un mensaje puede ser el inicio</h2>
              <p>Elige una conversación o encuentra a alguien en la comunidad.</p>
              <Link to="/explorar" className="boton boton-primario">Explorar mascotas</Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
