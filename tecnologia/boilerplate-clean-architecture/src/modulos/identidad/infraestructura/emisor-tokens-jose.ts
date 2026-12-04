import { importPKCS8, importSPKI, SignJWT, jwtVerify } from "jose";
import type { EmisorTokens } from "../aplicacion/ports.ts";
import type { Usuario } from "../dominio/usuario.ts";

function normalizarPem(valor: string): string { return valor.replace(/\\n/g, "\n").trim(); }

/** Emite y verifica JWT RS256; nunca devuelve ni registra claves. */
export class EmisorTokensJose implements EmisorTokens {
  #privada: Promise<CryptoKey>;
  #publica: Promise<CryptoKey>;
  constructor(clavePrivadaPem: string, clavePublicaPem: string) {
    this.#privada = importPKCS8(normalizarPem(clavePrivadaPem), "RS256");
    this.#publica = importSPKI(normalizarPem(clavePublicaPem), "RS256");
  }
  async emitir(usuario: Usuario): Promise<string> {
    return new SignJWT({ rol: usuario.rol })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .setSubject(usuario.id)
      .setIssuer("rimaypet")
      .setAudience("rimaypet-api")
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(await this.#privada);
  }
  async verificar(token: string): Promise<{ usuarioId: string; rol: Usuario["rol"] }> {
    const { payload } = await jwtVerify(token, await this.#publica, { algorithms: ["RS256"], issuer: "rimaypet", audience: "rimaypet-api" });
    if (typeof payload.sub !== "string" || !["usuario", "moderador", "administrador"].includes(String(payload.rol))) throw new Error("Token no válido.");
    return { usuarioId: payload.sub, rol: payload.rol as Usuario["rol"] };
  }
}
