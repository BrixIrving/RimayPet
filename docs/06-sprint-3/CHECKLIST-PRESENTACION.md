# Lista de verificación de la presentación

## Con 48 horas de anticipación
- [ ] Los dos servidores están encendidos y accesibles por SSH
- [ ] `bash deploy/verificar-despliegue.sh https://<dominio>` pasa todos los pasos
- [ ] El flujo de GitHub Actions de producción está en verde
- [ ] El repositorio está compartido con **Lizbeth.jaico@unsch.edu.pe** (o es público)
- [ ] La documentación (`docs/06-sprint-3/` y C4) está actualizada y sin datos secretos
- [ ] Ensayaste la demostración con el cronómetro (máximo 5 minutos)

## El día anterior
- [ ] Ensayo completo con las dos cuentas de prueba y dos dispositivos
- [ ] Datos de demostración preparados (`DEMO_CLAVE="<clave-de-10-o-mas-caracteres>" node scripts/preparar-demo.mjs https://<dominio>`)
- [ ] Certificado HTTPS válido (el candado aparece)
- [ ] Respaldo de la base de datos reciente (si lo configuraste)
- [ ] Batería, cargador, adaptador de video y datos móviles de respaldo

## Una hora antes
- [ ] La URL abre desde un dispositivo que no sea el tuyo y desde datos móviles
- [ ] `docker compose ps` en ambos servidores: todo sano
- [ ] Pestañas abiertas en el orden del guion
- [ ] Sesiones iniciadas en las dos cuentas de prueba
- [ ] Notificaciones y programas pesados cerrados; pantalla sin información personal

## Diez minutos antes
- [ ] Una alerta de prueba reportada y consultada con éxito
- [ ] Terminal con los registros del worker visibles
- [ ] Cronómetro listo y el guion a mano

## Después
- [ ] Guardar capturas y la salida de `verificar-despliegue.sh` en `docs/06-sprint-3/evidencias/`
- [ ] Anotar las preguntas de la docente
