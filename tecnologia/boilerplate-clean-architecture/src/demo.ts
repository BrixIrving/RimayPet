import { crearAplicacion } from "./composicion.ts";

const app = crearAplicacion();
const p = app.perfiles;
await p.crearPropietario("ana", "Ana"); await p.crearPropietario("luis", "Luis"); await p.crearPropietario("rosa", "Rosa");
await p.fijarUbicacionYRadio("ana", -13.1588, -74.2232, 3);
await p.fijarUbicacionYRadio("luis", -13.1600, -74.2250, 5);
await p.fijarUbicacionYRadio("rosa", -13.30, -74.40, 5); // lejos
const { id: idMascota } = await p.registrarMascota("ana", "Canela", "perro");
const r = await app.alertas.controlador.postAlerta("ana", { idMascota, descripcion: "Perra mestiza, collar rojo", latitud: -13.1588, longitud: -74.2232, radioKm: 3 });
console.log("POST /alerts ->", r);
console.log("Eventos pendientes:", app.bandeja.pendientes(10).length);
await app.despachador.despacharPendientes();
console.log("Push enviados a:", app.push.enviados.map((e) => e.idUsuario));

