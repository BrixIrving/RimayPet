import argon2 from "argon2";
import type { Hasheador } from "../aplicacion/ports.ts";

export class HasheadorArgon2id implements Hasheador {
  crear(valor: string): Promise<string> { return argon2.hash(valor, { type: argon2.argon2id }); }
  verificar(hash: string, valor: string): Promise<boolean> { return argon2.verify(hash, valor); }
}
