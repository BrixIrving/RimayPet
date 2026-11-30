export class ErrorDePerfiles extends Error {
  constructor(mensaje: string) { super(mensaje); this.name = "ErrorDePerfiles"; }
}
