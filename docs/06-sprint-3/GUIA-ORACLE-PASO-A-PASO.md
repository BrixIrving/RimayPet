# Guía paso a paso: Oracle Cloud, servidores, dominio y primer despliegue

Esta es una ruta alternativa de despliegue. La demo pública actual usa servicios B3 y no estos servidores Oracle. Los datos de cuota y recursos de Oracle deben consultarse en la consola; no hay valores verificados en este repositorio.

Los nombres de menús de la consola de Oracle cambian con el tiempo: si un nombre no coincide, busca el equivalente con el buscador de la consola. Esta guía asume que trabajas desde **Windows con PowerShell**; los comandos de los servidores son de Linux (Ubuntu).

## 0. Antes de empezar
- Teléfono móvil con SMS, correo propio y una **tarjeta de crédito o de débito que funcione como crédito** (no sirven las prepagadas, las virtuales de un solo uso ni las de débito con PIN). Sirve para verificar tu identidad; no se cobra mientras no excedas lo gratuito.
- Una sola cuenta gratuita por persona.
- Instala o comprueba: Git, Docker Desktop, Node.js y el cliente OpenSSH de Windows (`ssh -V`).

## 1. Crear la cuenta
1. Entra en https://www.oracle.com/cloud/free/ y elige «Empezar gratis».
2. Elige la **región de origen** con cuidado: **no se puede cambiar** y los servidores Arm gratuitos solo se crean en ella. Región elegida y capacidad observada: **[COMPLETAR]**.
3. Completa la verificación de la tarjeta. Si falla, no insistas muchas veces seguidas: prueba otra tarjeta o más tarde.
4. **No crees recursos de pago** durante la prueba de 30 días (crédito de 300 dólares): se reclaman al terminar.

## 2. Comprobar los límites reales
Menú → *Gobernanza y administración* → *Límites, cuotas y uso*. Servicio *Compute*, filtra por «A1». Anota los límites de **núcleos** y de **memoria** de las instancias Ampere A1.

Consulta en la consola el límite de OCPU y memoria de las instancias Ampere A1 y anótalo en `PLANTILLA-EVIDENCIAS-S3.md`. El valor histórico de **2 OCPU y 12 GB** y la propuesta de dos instancias de **1 OCPU y 6 GB** son supuestos de diseño, no cuotas verificadas. Límite real observado: **[COMPLETAR]**.

## 3. Crear tus claves SSH (PowerShell)
```powershell
ssh-keygen -t ed25519 -f "$env:USERPROFILE\.ssh\rimaypet_oracle" -C "rimaypet"
Get-Content "$env:USERPROFILE\.ssh\rimaypet_oracle.pub"
```
La clave **privada** (`rimaypet_oracle`) no se comparte ni se sube a ningún repositorio. La **pública** (`.pub`) es la que pegarás en Oracle.

## 4. Crear la red
1. Menú → *Redes* → *Redes virtuales en la nube* → *Iniciar asistente de VCN* → «Crear VCN con conectividad a Internet».
2. Nombre `rimaypet-vcn` y deja los CIDR por defecto. Se crea una subred pública y una privada; **usa la pública** para las dos instancias.
3. Abre la **lista de seguridad** de la subred pública y agrega reglas de entrada:

| Origen | Protocolo | Puerto | Para qué |
|---|---|---|---|
| 0.0.0.0/0 | TCP | 80 y 443 | HTTP y HTTPS (Caddy) |
| 0.0.0.0/0 | UDP | 443 | HTTP/3 |
| Tu IP pública (/32) | TCP | 22 | SSH (si tu IP cambia, ábrelo a 0.0.0.0/0 solo mientras trabajas) |
| CIDR de la subred (por ejemplo 10.0.0.0/24) | TCP | 3000 | La API B recibe tráfico de Caddy |
| CIDR de la subred | TCP | 5432 | PostgreSQL solo entre los dos servidores |

**Nunca abras el puerto 5432 a Internet.**

## 5. Crear las dos instancias
Menú → *Cómputo* → *Instancias* → *Crear instancia*. Repite para `rimaypet-a` y `rimaypet-b`:
- **Imagen:** Canonical Ubuntu 24.04 (o 22.04) para arquitectura aarch64.
- **Forma:** Ampere → `VM.Standard.A1.Flex`; OCPU y memoria según la cuota observada en consola: **[COMPLETAR]**. La propuesta histórica es 1 OCPU y 6 GB por instancia y debe validarse antes de crear recursos.
- **Red:** la VCN y la subred pública que creaste, con **dirección IPv4 pública**.
- **Claves SSH:** pega la clave pública.
- **Volumen de arranque:** unos 50 GB (el mínimo ronda los 47).

Anota las IP **públicas** y las **privadas** de cada instancia (la privada se ve en los detalles de la instancia).

### Si aparece «Out of host capacity»
1. Prueba otro **dominio de disponibilidad** si tu región tiene varios.
2. Reintenta en otros horarios (madrugada).
3. Verifica que la forma y el tamaño solicitados estén dentro del límite observado en la consola; no asumas 1 OCPU y 6 GB disponibles.
4. Pasar a «Pay As You Go» suele dar capacidad más fiable, y lo gratuito sigue siendo gratuito mientras no lo excedas; es una decisión tuya porque exige la tarjeta y vigilar el consumo.
5. Si pasan dos días sin servidor: **plan B** (`PLAN-B-DESPLIEGUE.md`).

## 6. Conectar y preparar cada servidor
```powershell
ssh -i "$env:USERPROFILE\.ssh\rimaypet_oracle" ubuntu@<IP_PUBLICA_A>
```
En la primera conexión, SSH muestra la huella de la clave del servidor. Anótala.

Copia y ejecuta el script de preparación (desde PowerShell, en tu carpeta del repositorio):
```powershell
scp -i "$env:USERPROFILE\.ssh\rimaypet_oracle" tecnologia\boilerplate-clean-architecture\deploy\preparar-servidor.sh ubuntu@<IP_PUBLICA_A>:~
ssh -i "$env:USERPROFILE\.ssh\rimaypet_oracle" ubuntu@<IP_PUBLICA_A> "bash preparar-servidor.sh"
```
Repite con la IP del servidor B. El script instala Docker y Compose, crea `/opt/rimaypet` y `/etc/rimaypet`, y **abre los puertos también en `iptables`** (las imágenes de Oracle traen reglas que bloquean todo salvo SSH aunque la lista de seguridad permita el tráfico). Cierra la sesión y vuelve a entrar para que se aplique el grupo `docker`. Comprueba con `docker version` y `docker compose version`.

## 7. Dominio y HTTPS
Caddy obtiene el certificado solo si el dominio apunta a la IP del servidor A y los puertos 80 y 443 están abiertos.
- **Subdominio gratuito (por ejemplo DuckDNS):** crea una cuenta, un subdominio y apúntalo a la IP pública de A. Verifica que el servicio siga disponible.
- **Alternativa rápida:** nombres como `<ip-con-guiones>.sslip.io` resuelven a esa IP sin registro, pero comparten límites de emisión de certificados con otros usuarios y pueden fallar.
- **Dominio propio:** el más fiable si ya tienes uno.

Comprueba antes de desplegar: `nslookup <tu-dominio>` debe devolver la IP de A.

## 8. Secretos de la aplicación
Desde Git Bash o WSL, en `tecnologia/boilerplate-clean-architecture/deploy`:
```bash
bash generar-secretos.sh
```
Genera `salida-secretos/app.env.a` y `app.env.b` (claves JWT RS256, contraseña de PostgreSQL y secretos). **Esa carpeta no se versiona** (el script la agrega a `.gitignore`). Copia cada archivo a su servidor:
```powershell
scp -i "$env:USERPROFILE\.ssh\rimaypet_oracle" salida-secretos\app.env.a ubuntu@<IP_A>:~/app.env
scp -i "$env:USERPROFILE\.ssh\rimaypet_oracle" salida-secretos\app.env.b ubuntu@<IP_B>:~/app.env
```
y en cada servidor: `sudo mv ~/app.env /etc/rimaypet/app.env && sudo chmod 600 /etc/rimaypet/app.env`.

Antes de copiar, edita `app.env.a` y `app.env.b` y reemplaza `<IP_PRIVADA_B>` por la IP privada del servidor B.

## 9. Copias de seguridad (opcional hoy, recomendable antes de la entrega)
1. Crea un **bucket privado** en Object Storage (*Almacenamiento* → *Cubos*).
2. Crea una **clave secreta de cliente** compatible con S3 (tu usuario → *Claves secretas de cliente*) y completa `OCI_*` en `app.env.b`.
3. Regla de ciclo de vida: borrar el prefijo `rimaypet/` a los 30 días.

Si todavía no lo configuras, el prompt F3 hace que el respaldo pueda usar `BACKUP_MODE=local`. De lo contrario, el servicio de respaldo no se pone sano y el primer despliegue se queda esperando.

## 10. Configurar GitHub
1. Crea el repositorio, sube el código y agrega a la docente como colaboradora (o hazlo público): **Lizbeth.jaico@unsch.edu.pe**.
2. En *Settings → Secrets and variables → Actions*:

| Tipo | Nombre | Valor |
|---|---|---|
| Secreto | `ORACLE_HOST_A`, `ORACLE_HOST_B` | IP pública de cada servidor |
| Secreto | `ORACLE_USER` | `ubuntu` |
| Secreto | `ORACLE_SSH_PRIVATE_KEY` | Contenido completo de `rimaypet_oracle` (la privada) |
| Secreto | `ORACLE_KNOWN_HOSTS` | Salida de `ssh-keyscan -H <IP_A> <IP_B>`, comprobando la huella que viste en la primera conexión |
| Secreto | `GHCR_PULL_TOKEN` | Token clásico con permiso `read:packages` |
| Variable | `ORACLE_PRODUCTION_ENABLED` | `true` |
| Variable | `ORACLE_DOMAIN` | Tu dominio |
| Variable | `ORACLE_API_B_PRIVATE_IP` | IP privada del servidor B |
| Variable | `ORACLE_DB_PRIVATE_IP` | IP privada del servidor B |

La API B y PostgreSQL viven en el mismo servidor, por eso las dos IP privadas son la de B.

## 11. Primer despliegue
1. Revisa que el flujo `produccion.yml` esté en tu rama principal y haz un *push* (o ejecútalo a mano desde la pestaña *Actions*).
2. El flujo publica la imagen para Arm, despliega primero B y luego A, y comprueba HTTPS. **El primer despliegue no tiene imagen anterior** a la cual volver.
3. Si falla, mira el registro del paso que falló y, en el servidor, `docker compose logs`.

## 12. Verificar
Desde tu equipo (no desde los servidores):
```bash
bash tecnologia/boilerplate-clean-architecture/deploy/verificar-despliegue.sh https://<tu-dominio>
```
Comprueba HTTPS, readiness, Swagger UI, el flujo registro → inicio de sesión → mascota → alerta → estado público, y el reparto entre las dos réplicas. Guarda la salida como evidencia.

## 13. Mantener los servidores
- Las instancias Always Free pueden reclamarse por inactividad prolongada; mantén tráfico o revísalas cada pocos días.
- Los servidores deben estar encendidos y probados **el día antes** y **una hora antes** de la presentación.
