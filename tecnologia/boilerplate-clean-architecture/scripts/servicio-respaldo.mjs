import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { chmod, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { basename, join, resolve } from "node:path";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";

const TAMANO_PARTE = 16 * 1024 * 1024;
const MAX_PARTES_MULTIPART = 10_000;
const EXPRESION_ARCHIVO_RESPALDO = /^rimaypet-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-\d+\.dump$/;

function enteroPositivo(valor, nombre, predeterminado) {
  const numero = Number(valor ?? predeterminado);
  if (!Number.isSafeInteger(numero) || numero <= 0) {
    throw new Error(`${nombre} debe ser un entero positivo.`);
  }
  return numero;
}

export function leerConfiguracionRespaldo(entorno = process.env) {
  const modo = entorno.BACKUP_MODE ?? "oci";
  if (modo !== "oci" && modo !== "local") {
    throw new Error("BACKUP_MODE debe ser 'oci' o 'local'.");
  }
  if (!entorno.DATABASE_URL) {
    throw new Error("DATABASE_URL es obligatorio para ejecutar respaldos.");
  }

  const configuracion = {
    modo,
    databaseUrl: entorno.DATABASE_URL,
    directorio: resolve(entorno.BACKUP_DIR ?? "/backups"),
    intervaloHoras: enteroPositivo(entorno.BACKUP_INTERVAL_HOURS, "BACKUP_INTERVAL_HOURS", 23),
    reintentoMinutos: enteroPositivo(entorno.BACKUP_RETRY_INTERVAL_MINUTES, "BACKUP_RETRY_INTERVAL_MINUTES", 15),
    rpoHoras: enteroPositivo(entorno.RPO_MAX_HOURS, "RPO_MAX_HOURS", 24),
    retencionLocalDias: enteroPositivo(entorno.BACKUP_LOCAL_RETENTION_DAYS, "BACKUP_LOCAL_RETENTION_DAYS", 7),
  };

  if (modo === "oci") {
    const prefijo = (entorno.OCI_BACKUP_PREFIX ?? "rimaypet").replace(/^\/+|\/+$/g, "");
    if (!entorno.OCI_OBJECT_STORAGE_ENDPOINT || !entorno.OCI_BUCKET || !entorno.OCI_REGION
      || !entorno.OCI_ACCESS_KEY_ID || !entorno.OCI_SECRET_ACCESS_KEY) {
      throw new Error("El modo OCI requiere endpoint, bucket, región y credenciales OCI.");
    }
    if (!prefijo || prefijo.split("/").some((segmento) => segmento === "." || segmento === "..")) {
      throw new Error("OCI_BACKUP_PREFIX no es válido.");
    }
    try {
      new URL(entorno.OCI_OBJECT_STORAGE_ENDPOINT);
    } catch {
      throw new Error("OCI_OBJECT_STORAGE_ENDPOINT debe ser una URL válida.");
    }
    Object.assign(configuracion, {
      endpoint: entorno.OCI_OBJECT_STORAGE_ENDPOINT,
      bucket: entorno.OCI_BUCKET,
      region: entorno.OCI_REGION,
      accessKeyId: entorno.OCI_ACCESS_KEY_ID,
      secretAccessKey: entorno.OCI_SECRET_ACCESS_KEY,
      prefijo,
    });
  }

  return configuracion;
}

function crearClienteS3(configuracion) {
  return new S3Client({
    endpoint: configuracion.endpoint,
    region: configuracion.region,
    forcePathStyle: true,
    maxAttempts: 3,
    credentials: {
      accessKeyId: configuracion.accessKeyId,
      secretAccessKey: configuracion.secretAccessKey,
    },
  });
}

function entornoPg(databaseUrl) {
  let url;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error("DATABASE_URL no es una URL válida.");
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) {
    throw new Error("DATABASE_URL debe identificar una base PostgreSQL.");
  }

  const entorno = {
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
  };
  if (url.password) entorno.PGPASSWORD = decodeURIComponent(url.password);

  const variablesPg = {
    sslmode: "PGSSLMODE",
    sslrootcert: "PGSSLROOTCERT",
    sslcert: "PGSSLCERT",
    sslkey: "PGSSLKEY",
    connect_timeout: "PGCONNECT_TIMEOUT",
    application_name: "PGAPPNAME",
  };
  for (const [parametro, variable] of Object.entries(variablesPg)) {
    const valor = url.searchParams.get(parametro);
    if (valor) entorno[variable] = valor;
  }
  return entorno;
}

export function ejecutarPgDump(databaseUrl, rutaArchivo, lanzar = spawn) {
  const variables = { ...process.env, ...entornoPg(databaseUrl) };
  delete variables.DATABASE_URL;

  return new Promise((resolver, rechazar) => {
    const proceso = lanzar("pg_dump", [
      "--format=custom",
      "--no-owner",
      "--no-acl",
      "--file",
      rutaArchivo,
    ], { env: variables, stdio: ["ignore", "ignore", "pipe"] });
    let detalle = "";
    proceso.stderr.setEncoding("utf8");
    proceso.stderr.on("data", (fragmento) => {
      detalle = `${detalle}${fragmento}`.slice(-8000);
    });
    proceso.once("error", rechazar);
    proceso.once("close", (codigo) => {
      if (codigo === 0) resolver();
      else rechazar(new Error(`pg_dump terminó con código ${codigo}: ${detalle.trim() || "sin detalle"}`));
    });
  });
}

async function* partesDeArchivo(rutaArchivo) {
  let pendiente = Buffer.alloc(0);
  for await (const fragmento of createReadStream(rutaArchivo, { highWaterMark: TAMANO_PARTE })) {
    pendiente = pendiente.length === 0 ? fragmento : Buffer.concat([pendiente, fragmento]);
    while (pendiente.length >= TAMANO_PARTE) {
      yield pendiente.subarray(0, TAMANO_PARTE);
      pendiente = pendiente.subarray(TAMANO_PARTE);
    }
  }
  if (pendiente.length > 0) yield pendiente;
}

async function subirArchivoS3(cliente, configuracion, llave, rutaArchivo, tamano, logger) {
  const destino = { Bucket: configuracion.bucket, Key: llave };
  if (tamano <= TAMANO_PARTE) {
    await cliente.send(new PutObjectCommand({
      ...destino,
      Body: createReadStream(rutaArchivo),
      ContentLength: tamano,
      ContentType: "application/octet-stream",
    }));
    return;
  }

  const cantidadPartes = Math.ceil(tamano / TAMANO_PARTE);
  if (cantidadPartes > MAX_PARTES_MULTIPART) {
    throw new Error("El respaldo supera el tamaño máximo admitido por la carga multipart de OCI.");
  }

  const inicio = await cliente.send(new CreateMultipartUploadCommand({
    ...destino,
    ContentType: "application/octet-stream",
  }));
  if (!inicio.UploadId) throw new Error("OCI no devolvió un identificador de carga multipart.");

  const partes = [];
  try {
    for await (const cuerpo of partesDeArchivo(rutaArchivo)) {
      const numero = partes.length + 1;
      const respuesta = await cliente.send(new UploadPartCommand({
        ...destino,
        UploadId: inicio.UploadId,
        PartNumber: numero,
        Body: cuerpo,
        ContentLength: cuerpo.length,
      }));
      if (!respuesta.ETag) throw new Error(`OCI no devolvió el ETag de la parte ${numero}.`);
      partes.push({ PartNumber: numero, ETag: respuesta.ETag });
    }

    await cliente.send(new CompleteMultipartUploadCommand({
      ...destino,
      UploadId: inicio.UploadId,
      MultipartUpload: { Parts: partes },
    }));
  } catch (error) {
    try {
      await cliente.send(new AbortMultipartUploadCommand({ ...destino, UploadId: inicio.UploadId }));
    } catch (errorAbortar) {
      logger?.error({ err: errorAbortar, key: llave }, "No se pudo cancelar la carga multipart fallida.");
    }
    throw error;
  }
}

async function escribirJsonAtomico(ruta, contenido) {
  const temporal = `${ruta}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporal, `${JSON.stringify(contenido)}\n`, { mode: 0o600, flag: "wx" });
    await rename(temporal, ruta);
  } catch (error) {
    await rm(temporal, { force: true });
    throw error;
  }
}

async function limpiarRespaldosLocales(configuracion, conservar, ahora) {
  const limite = ahora.getTime() - configuracion.retencionLocalDias * 24 * 60 * 60 * 1000;
  for (const entrada of await readdir(configuracion.directorio, { withFileTypes: true })) {
    if (!entrada.isFile() || entrada.name === conservar || !EXPRESION_ARCHIVO_RESPALDO.test(entrada.name)) continue;
    const ruta = join(configuracion.directorio, entrada.name);
    if ((await stat(ruta)).mtimeMs < limite) await rm(ruta);
  }
}

export async function crearRespaldo(configuracion, dependencias = {}) {
  const logger = dependencias.logger;
  const ahora = dependencias.ahora ? dependencias.ahora() : new Date();
  const nombre = `rimaypet-${ahora.toISOString().replace(/[:.]/g, "-")}-${process.pid}.dump`;
  const rutaArchivo = join(configuracion.directorio, nombre);
  const cliente = configuracion.modo === "oci"
    ? dependencias.clienteS3 ?? crearClienteS3(configuracion)
    : undefined;
  const esPropio = configuracion.modo === "oci" && !dependencias.clienteS3;

  try {
    await mkdir(configuracion.directorio, { recursive: true, mode: 0o700 });
    await chmod(configuracion.directorio, 0o700);
    await (dependencias.ejecutarDump ?? ejecutarPgDump)(configuracion.databaseUrl, rutaArchivo);
    await chmod(rutaArchivo, 0o600);
    const archivo = await stat(rutaArchivo);
    if (!archivo.isFile() || archivo.size === 0) throw new Error("pg_dump terminó sin producir un respaldo válido.");

    const manifiesto = {
      version: 1,
      modo: configuracion.modo,
      creadoEn: ahora.toISOString(),
      tamanoBytes: archivo.size,
    };

    if (configuracion.modo === "oci") {
      const llave = `${configuracion.prefijo}/${nombre}`;
      await subirArchivoS3(cliente, configuracion, llave, rutaArchivo, archivo.size, logger);
      Object.assign(manifiesto, { llave });
      await cliente.send(new PutObjectCommand({
        Bucket: configuracion.bucket,
        Key: `${configuracion.prefijo}/latest.json`,
        Body: `${JSON.stringify(manifiesto)}\n`,
        ContentType: "application/json",
      }));
      await escribirJsonAtomico(join(configuracion.directorio, "latest.json"), manifiesto);
      await rm(rutaArchivo);
    } else {
      Object.assign(manifiesto, { archivo: nombre });
      await escribirJsonAtomico(join(configuracion.directorio, "latest.json"), manifiesto);
      try {
        await limpiarRespaldosLocales(configuracion, nombre, ahora);
      } catch (error) {
        logger?.error({ err: error }, "El respaldo se completó, pero no se pudo aplicar la retención local.");
      }
    }

    return manifiesto;
  } catch (error) {
    try {
      await rm(rutaArchivo, { force: true });
    } catch (errorLimpiar) {
      logger?.error({ err: errorLimpiar, ruta: rutaArchivo }, "No se pudo limpiar el respaldo incompleto.");
    }
    throw error;
  } finally {
    if (esPropio) cliente.destroy();
  }
}

async function leerCuerpoS3(cuerpo) {
  if (!cuerpo) throw new Error("OCI devolvió un manifiesto vacío.");
  if (typeof cuerpo.transformToByteArray === "function") {
    return Buffer.from(await cuerpo.transformToByteArray()).toString("utf8");
  }
  const fragmentos = [];
  for await (const fragmento of cuerpo) fragmentos.push(Buffer.from(fragmento));
  return Buffer.concat(fragmentos).toString("utf8");
}

function validarVigencia(manifiesto, configuracion, ahora) {
  if (!manifiesto || manifiesto.version !== 1 || manifiesto.modo !== configuracion.modo
    || !Number.isSafeInteger(manifiesto.tamanoBytes) || manifiesto.tamanoBytes <= 0) {
    throw new Error("El manifiesto del último respaldo no es válido.");
  }
  const creado = Date.parse(manifiesto.creadoEn);
  const antiguedad = ahora.getTime() - creado;
  if (!Number.isFinite(creado) || antiguedad < -5 * 60 * 1000) {
    throw new Error("La fecha del último respaldo no es válida.");
  }
  if (antiguedad > configuracion.rpoHoras * 60 * 60 * 1000) {
    throw new Error(`El último respaldo supera el RPO de ${configuracion.rpoHoras} horas.`);
  }
}

export async function verificarRpo(configuracion, dependencias = {}) {
  const ahora = dependencias.ahora ? dependencias.ahora() : new Date();
  let manifiesto;

  if (configuracion.modo === "local") {
    manifiesto = JSON.parse(await readFile(join(configuracion.directorio, "latest.json"), "utf8"));
    validarVigencia(manifiesto, configuracion, ahora);
    if (typeof manifiesto.archivo !== "string"
      || basename(manifiesto.archivo) !== manifiesto.archivo
      || !EXPRESION_ARCHIVO_RESPALDO.test(manifiesto.archivo)) {
      throw new Error("El manifiesto apunta a un archivo local no válido.");
    }
    const archivo = await stat(join(configuracion.directorio, manifiesto.archivo));
    if (!archivo.isFile() || archivo.size !== manifiesto.tamanoBytes) {
      throw new Error("El último archivo de respaldo local no coincide con su manifiesto.");
    }
    return manifiesto;
  }

  const cliente = dependencias.clienteS3 ?? crearClienteS3(configuracion);
  const esPropio = !dependencias.clienteS3;
  try {
    const respuesta = await cliente.send(new GetObjectCommand({
      Bucket: configuracion.bucket,
      Key: `${configuracion.prefijo}/latest.json`,
    }));
    try {
      manifiesto = JSON.parse(await leerCuerpoS3(respuesta.Body));
    } catch (error) {
      throw new Error("No se pudo leer el manifiesto remoto del respaldo.", { cause: error });
    }
    validarVigencia(manifiesto, configuracion, ahora);
    const prefijoLlave = `${configuracion.prefijo}/`;
    if (typeof manifiesto.llave !== "string"
      || !manifiesto.llave.startsWith(prefijoLlave)
      || manifiesto.llave.split("/").includes("..")
      || manifiesto.llave === `${configuracion.prefijo}/latest.json`) {
      throw new Error("El manifiesto apunta a una llave remota no válida.");
    }
    const objeto = await cliente.send(new HeadObjectCommand({
      Bucket: configuracion.bucket,
      Key: manifiesto.llave,
    }));
    if (objeto.ContentLength !== manifiesto.tamanoBytes) {
      throw new Error("El objeto remoto no coincide con el tamaño registrado en el manifiesto.");
    }
    return manifiesto;
  } finally {
    if (esPropio) cliente.destroy();
  }
}

export async function ejecutarServicioRespaldo(configuracion, logger) {
  const cliente = configuracion.modo === "oci" ? crearClienteS3(configuracion) : undefined;
  const intervalo = configuracion.intervaloHoras * 60 * 60 * 1000;
  const reintento = configuracion.reintentoMinutos * 60 * 1000;

  try {
    while (true) {
      try {
        const manifiesto = await crearRespaldo(configuracion, { clienteS3: cliente, logger });
        logger.info({ creadoEn: manifiesto.creadoEn, tamanoBytes: manifiesto.tamanoBytes }, "Respaldo completado.");
        await new Promise((resolver) => setTimeout(resolver, intervalo));
      } catch (error) {
        logger.error({ err: error }, `Falló el respaldo; se reintentará en ${configuracion.reintentoMinutos} minutos.`);
        await new Promise((resolver) => setTimeout(resolver, reintento));
      }
    }
  } finally {
    cliente?.destroy();
  }
}
