export class ErrorDeDominio extends Error {
  constructor(mensaje: string) { super(mensaje); this.name = "ErrorDeDominio"; }
}
export class ErrorDeAutorizacion extends Error {
  constructor(mensaje: string) { super(mensaje); this.name = "ErrorDeAutorizacion"; }
}
export class ReporteNoEncontrado extends Error {
  constructor(id: string) { super(`No existe el reporte ${id}`); this.name = "ReporteNoEncontrado"; }
}
