import { createHash, randomBytes } from "node:crypto";
import type { GestorTokensRenovacion } from "../aplicacion/ports.ts";

export class GestorTokensRenovacionSeguro implements GestorTokensRenovacion {
  async crear(): Promise<{ token: string; hash: string }> {
    const token = randomBytes(48).toString("base64url");
    return { token, hash: await this.hash(token) };
  }
  async hash(token: string): Promise<string> { return createHash("sha256").update(token, "utf8").digest("hex"); }
}
