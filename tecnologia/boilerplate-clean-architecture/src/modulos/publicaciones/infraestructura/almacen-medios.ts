import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AlmacenMedios } from "../aplicacion/ports.ts";

const DURACION = 300;

/** Adaptador de desarrollo que acepta una sola subida firmada y conserva el archivo en el directorio temporal. */
export class AlmacenLocal implements AlmacenMedios {
  #baseUrl: string; #directorio: string; #secreto: string; #ahora: () => number;
  constructor(baseUrl = "http://localhost:3000", secreto: string, directorio = join(tmpdir(), "rimaypet-media"), ahora: () => number = Date.now) {
    this.#baseUrl = baseUrl.replace(/\/$/, ""); this.#secreto = secreto; this.#directorio = directorio; this.#ahora = ahora;
  }
  async crearUrlSubida(tipo: string, tamanio: number) {
    const clave = randomUUID(); const vence = Math.floor(this.#ahora() / 1000) + DURACION;
    const firma = this.#firmar(clave, tipo, tamanio, vence);
    const params = new URLSearchParams({ tipo, tamanio: String(tamanio), vence: String(vence), firma });
    const url = `${this.#baseUrl}/api/v1/media/local/${clave}?${params.toString()}`;
    return { url, mediaUrl: `${this.#baseUrl}/api/v1/media/local/${clave}`, headers: { "content-type": tipo }, expiraEnSegundos: DURACION };
  }
  async guardarLocal(clave: string, tipo: string, tamanio: number, vence: number, firma: string, contenido: Uint8Array): Promise<boolean> {
    if (!/^[0-9a-f-]{36}$/i.test(clave) || vence <= Math.floor(this.#ahora() / 1000) || contenido.byteLength !== tamanio || !this.#igual(this.#firmar(clave, tipo, tamanio, vence), firma)) return false;
    await mkdir(this.#directorio, { recursive: true });
    try {
      await writeFile(join(this.#directorio, `${clave}.data`), contenido, { flag: "wx" });
      await writeFile(join(this.#directorio, `${clave}.type`), tipo, { flag: "wx" });
    } catch { return false; }
    return true;
  }
  async leerLocal(clave: string): Promise<{ tipo: string; contenido: Uint8Array } | null> {
    if (!/^[0-9a-f-]{36}$/i.test(clave)) return null;
    try {
      const [contenido, tipo] = await Promise.all([readFile(join(this.#directorio, `${clave}.data`)), readFile(join(this.#directorio, `${clave}.type`), "utf8")]);
      return { contenido, tipo };
    } catch { return null; }
  }
  #firmar(clave: string, tipo: string, tamanio: number, vence: number): string { return createHmac("sha256", this.#secreto).update(`${clave}\n${tipo}\n${tamanio}\n${vence}`).digest("base64url"); }
  #igual(a: string, b: string): boolean {
    const aa = Buffer.from(a); const bb = Buffer.from(b);
    return aa.length === bb.length && timingSafeEqual(aa, bb);
  }
}

interface OpcionesR2 { endpoint: string; bucket: string; accessKeyId: string; secretAccessKey: string; region?: string; publicBaseUrl?: string; ahora?: () => Date; }

/** Firma URL S3 SigV4 válida para Cloudflare R2 sin almacenar secretos en el módulo. */
export class AlmacenR2 implements AlmacenMedios {
  #o: OpcionesR2;
  constructor(o: OpcionesR2) { this.#o = o; }
  async crearUrlSubida(tipo: string, tamanio: number) {
    const fecha = (this.#o.ahora?.() ?? new Date()).toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dia = fecha.slice(0, 8); const region = this.#o.region ?? "auto";
    const origen = new URL(this.#o.endpoint);
    const clave = randomUUID(); const uri = `/${this.#segmento(this.#o.bucket)}/${this.#segmento(clave)}`;
    const scope = `${dia}/${region}/s3/aws4_request`;
    const parametros = new URLSearchParams({
      "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
      "X-Amz-Credential": `${this.#o.accessKeyId}/${scope}`,
      "X-Amz-Date": fecha,
      "X-Amz-Expires": String(DURACION),
      "X-Amz-SignedHeaders": "content-length;content-type;host",
    });
    const canonicalQuery = [...parametros.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${this.#segmento(k)}=${this.#segmento(v)}`).join("&");
    const headers = `content-length:${tamanio}\ncontent-type:${tipo}\nhost:${origen.host}\n`;
    const canonical = `PUT\n${uri}\n${canonicalQuery}\n${headers}content-length;content-type;host\nUNSIGNED-PAYLOAD`;
    const firmaSolicitud = `AWS4-HMAC-SHA256\n${fecha}\n${scope}\n${createHash("sha256").update(canonical).digest("hex")}`;
    const firma = createHmac("sha256", this.#claveFirma(dia, region)).update(firmaSolicitud).digest("hex");
    const base = this.#o.publicBaseUrl?.replace(/\/$/, "") ?? `${origen.origin}/${this.#segmento(this.#o.bucket)}`;
    return {
      url: `${origen.origin}${uri}?${canonicalQuery}&X-Amz-Signature=${firma}`,
      mediaUrl: `${base}/${this.#segmento(clave)}`,
      headers: { "content-type": tipo, "content-length": String(tamanio) },
      expiraEnSegundos: DURACION,
    };
  }
  #claveFirma(dia: string, region: string): Buffer {
    const kDia = createHmac("sha256", `AWS4${this.#o.secretAccessKey}`).update(dia).digest();
    const kRegion = createHmac("sha256", kDia).update(region).digest();
    const kServicio = createHmac("sha256", kRegion).update("s3").digest();
    return createHmac("sha256", kServicio).update("aws4_request").digest();
  }
  #segmento(valor: string): string { return encodeURIComponent(valor).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`); }
}
