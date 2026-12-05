# Evidencia P7: análisis de base de datos y caché

- Ejecutado: 2026-12-05T19:43:42.075Z
- Base: rimaypet
- Servidor: PostgreSQL 19.0 (Debian 19.0-2.pgdg13+1) on x86_64-pc-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
- PostGIS: POSTGIS="3.7.0 1fdbb1c" [EXTENSION] PGSQL="190" GEOS="3.15.1-CAPI-1.21.2" PROJ="9.9.0 NETWORK_ENABLED=OFF URL_ENDPOINT=https://cdn.proj.org USER_WRITABLE_DIRECTORY=/var/lib/postgresql/.local/share/proj DATABASE_PATH=/usr/share/proj/proj.db" (compiled against PROJ 9.9.0) LIBXML="2.9.14" LIBJSON="0.18" LIBPROTOBUF="1.5.1" WAGYU="0.5.0 (Internal)" TOPOLOGY
- Dataset creado por `scripts/seed-p7.ts` dentro de `benchmark_p7`; las tablas operativas no se modifican.

## Conteos sembrados

| Tabla | Filas reales |
|---|---:|
| propietarios | 10000 |
| mascotas | 20000 |
| seguimientos | 100000 |
| bandeja_salida | 100000 |
| publicaciones | 200000 |
| reportes_estado_publico | 200000 |

## Comparación EXPLAIN (ANALYZE, BUFFERS)

| Consulta | Sin índice (ms) | Con índice (ms) | Nodo sin índice | Nodo con índice | Buffers sin índice | Buffers con índice |
|---|---:|---:|---|---|---|---|
| alerta por radio | 14.757 | 0.175 | Seq Scan on propietarios  (cost=0.00..250284.00 rows=1 width=12) (actual time=9.175..14.722 rows=30.00 loops=1) | Bitmap Heap Scan on propietarios  (cost=4.49..341.90 rows=1 width=12) (actual time=0.092..0.139 rows=30.00 loops=1) | shared hit=350 | shared hit=19 |
| feed por cursor | 73.124 | 1.740 | ->  Hash Join  (cost=6156.04..8275.43 rows=1994 width=79) (actual time=55.851..72.196 rows=1000.00 loops=1) | ->  Index Scan using p7_idx_publicaciones_feed_cursor on publicaciones p  (cost=0.42..18244.51 rows=38143 width=79) (actual time=0.022..0.845 rows=1001.00 loops=1) | shared hit=3501 | shared hit=21 read=80 |
| feed con OFFSET | 96.091 | 8.526 | ->  Hash Join  (cost=9707.00..14517.41 rows=10360 width=79) (actual time=40.747..55.287 rows=10000.00 loops=1) | ->  Index Scan using p7_idx_publicaciones_feed_cursor on publicaciones p  (cost=0.42..19378.00 rows=200000 width=79) (actual time=0.004..3.207 rows=10001.00 loops=1) | shared hit=3501, temp read=1216 written=1216 | shared hit=10005 read=80 |
| lectura de bandeja (SKIP LOCKED) | 7.318 | 0.211 | ->  Seq Scan on bandeja_salida  (cost=0.00..3630.00 rows=123 width=115) (actual time=0.075..7.111 rows=100.00 loops=1) | ->  Index Scan using p7_idx_bandeja_disponibles on bandeja_salida  (cost=0.14..185.77 rows=103 width=115) (actual time=0.018..0.106 rows=100.00 loops=1) | shared hit=2080 | shared hit=300 read=1 |
| estado público | 80.966 | 0.043 | ->  Parallel Seq Scan on reportes  (cost=0.00..4243.67 rows=1 width=36) (actual time=23.295..45.510 rows=0.33 loops=3) | Index Scan using p7_idx_reportes_estado_id on reportes  (cost=0.42..8.44 rows=1 width=35) (actual time=0.033..0.033 rows=1.00 loops=1) | shared hit=3202 | shared hit=1 read=3 |

Los tiempos, nodos y buffers de la tabla se derivan de las salidas PostgreSQL completas pegadas debajo. El `OFFSET` mide una página profunda con 9 000 filas descartadas; la consulta por cursor usa la clave correspondiente a ese punto.

## Prueba corta de caché y pool

Se hicieron 20 lecturas frías concurrentes de distintos seguidores y 4 rondas calientes sobre las mismas claves. Se usó `CacheFeedMemoria` y un `pg.Pool` con máximo 20 conexiones.

| Métrica | Valor medido |
|---|---:|
| Peticiones de feed en la prueba corta | 100 |
| Aciertos de caché | 80 |
| Fallos de caché | 20 |
| Porcentaje de acierto | 80.00 % |
| Consultas SQL del feed por miss | 20 |
| Tiempo acumulado de consultas SQL del feed | 10043.868 ms |
| Pool configurado (max) | 20 |
| Pool tras el burst (total / inactivas / esperando) | 20 / 20 / 0 |

## Salida completa de PostgreSQL

### alerta por radio

#### Sin índice

```text
Seq Scan on propietarios  (cost=0.00..250284.00 rows=1 width=12) (actual time=9.175..14.722 rows=30.00 loops=1)
  Filter: (alertas_activas AND st_dwithin(ubicacion, '0101000020E610000083C0CAA1458E52C037894160E5502AC0'::geography, '350'::double precision, true) AND st_dwithin(ubicacion, '0101000020E610000083C0CAA1458E52C037894160E5502AC0'::geography, (LEAST('0.35'::double precision, radio_km) * '1000'::double precision), true))
  Rows Removed by Filter: 9970
  Buffers: shared hit=350
Planning:
  Buffers: shared hit=32
Planning Time: 0.247 ms
Execution Time: 14.757 ms
```

#### Con índice

```text
Bitmap Heap Scan on propietarios  (cost=4.49..341.90 rows=1 width=12) (actual time=0.092..0.139 rows=30.00 loops=1)
  Filter: (alertas_activas AND st_dwithin(ubicacion, '0101000020E610000083C0CAA1458E52C037894160E5502AC0'::geography, '350'::double precision, true) AND st_dwithin(ubicacion, '0101000020E610000083C0CAA1458E52C037894160E5502AC0'::geography, (LEAST('0.35'::double precision, radio_km) * '1000'::double precision), true))
  Rows Removed by Filter: 19
  Heap Blocks: exact=7
  Buffers: shared hit=19
  ->  Bitmap Index Scan on p7_idx_propietarios_ubicacion_gist  (cost=0.00..4.49 rows=12 width=0) (actual time=0.069..0.069 rows=49.00 loops=1)
        Index Cond: (ubicacion && _st_expand('0101000020E610000083C0CAA1458E52C037894160E5502AC0'::geography, '350'::double precision))
        Index Searches: 1
        Buffers: shared hit=12
Planning:
  Buffers: shared hit=51
Planning Time: 0.563 ms
Execution Time: 0.175 ms
```

### feed por cursor

#### Sin índice

```text
Limit  (cost=8341.67..8341.79 rows=50 width=79) (actual time=73.044..73.059 rows=50.00 loops=1)
  Buffers: shared hit=3501
  ->  Sort  (cost=8341.67..8346.65 rows=1994 width=79) (actual time=73.042..73.050 rows=50.00 loops=1)
        Sort Key: p.creado_en DESC, p.id DESC
        Sort Method: top-N heapsort  Memory: 31kB
        Buffers: shared hit=3501
        ->  Hash Join  (cost=6156.04..8275.43 rows=1994 width=79) (actual time=55.851..72.196 rows=1000.00 loops=1)
              Hash Cond: (s.id_mascota = p.id_mascota)
              Buffers: shared hit=3501
              ->  Seq Scan on seguimientos s  (cost=0.00..2084.00 rows=1030 width=10) (actual time=0.008..14.898 rows=1000.00 loops=1)
                    Filter: (id_seguidor = 'follower-00001'::text)
                    Rows Removed by Filter: 99000
                    Buffers: shared hit=834
              ->  Hash  (cost=5667.00..5667.00 rows=39123 width=79) (actual time=55.814..55.815 rows=39000.00 loops=1)
                    Buckets: 65536  Batches: 1  Memory Usage: 4778kB
                    Buffers: shared hit=2667
                    ->  Seq Scan on publicaciones p  (cost=0.00..5667.00 rows=39123 width=79) (actual time=8.473..49.508 rows=39000.00 loops=1)
                          Filter: (ROW(creado_en, id) < ROW('2025-12-30 03:16:40+00'::timestamp with time zone, 'post-161000'::text))
                          Rows Removed by Filter: 161000
                          Buffers: shared hit=2667
Planning:
  Buffers: shared hit=73
Planning Time: 0.223 ms
Execution Time: 73.124 ms
```

#### Con índice

```text
Limit  (cost=1237.18..1237.31 rows=50 width=79) (actual time=1.717..1.722 rows=50.00 loops=1)
  Buffers: shared hit=21 read=80
  ->  Sort  (cost=1237.18..1242.10 rows=1969 width=79) (actual time=1.716..1.718 rows=50.00 loops=1)
        Sort Key: p.creado_en DESC, p.id DESC
        Sort Method: top-N heapsort  Memory: 31kB
        Buffers: shared hit=21 read=80
        ->  Merge Join  (cost=0.84..1171.77 rows=1969 width=79) (actual time=0.069..1.508 rows=1000.00 loops=1)
              Merge Cond: (s.id_mascota = p.id_mascota)
              Buffers: shared hit=21 read=80
              ->  Index Only Scan using p7_idx_seguimientos_seguidor on seguimientos s  (cost=0.42..50.44 rows=1030 width=10) (actual time=0.043..0.164 rows=1000.00 loops=1)
                    Index Cond: (id_seguidor = 'follower-00001'::text)
                    Heap Fetches: 0
                    Index Searches: 1
                    Buffers: shared hit=1 read=9
              ->  Index Scan using p7_idx_publicaciones_feed_cursor on publicaciones p  (cost=0.42..18244.51 rows=38143 width=79) (actual time=0.022..0.845 rows=1001.00 loops=1)
                    Index Cond: (ROW(creado_en, id) < ROW('2025-12-30 03:16:40+00'::timestamp with time zone, 'post-161000'::text))
                    Index Searches: 1
                    Buffers: shared hit=20 read=71
Planning:
  Buffers: shared hit=51 read=5
Planning Time: 0.298 ms
Execution Time: 1.740 ms
```

### feed con OFFSET

#### Sin índice

```text
Limit  (cost=15230.86..15230.98 rows=50 width=79) (actual time=95.135..95.142 rows=50.00 loops=1)
  Buffers: shared hit=3501, temp read=1216 written=1216
  ->  Sort  (cost=15208.36..15234.26 rows=10360 width=79) (actual time=94.188..94.917 rows=9050.00 loops=1)
        Sort Key: p.creado_en DESC, p.id DESC
        Sort Method: quicksort  Memory: 1713kB
        Buffers: shared hit=3501, temp read=1216 written=1216
        ->  Hash Join  (cost=9707.00..14517.41 rows=10360 width=79) (actual time=40.747..55.287 rows=10000.00 loops=1)
              Hash Cond: (s.id_mascota = p.id_mascota)
              Buffers: shared hit=3501, temp read=1216 written=1216
              ->  Seq Scan on seguimientos s  (cost=0.00..2084.00 rows=1030 width=10) (actual time=0.008..5.716 rows=1000.00 loops=1)
                    Filter: (id_seguidor = 'follower-00001'::text)
                    Rows Removed by Filter: 99000
                    Buffers: shared hit=834
              ->  Hash  (cost=4667.00..4667.00 rows=200000 width=79) (actual time=40.614..40.615 rows=200000.00 loops=1)
                    Buckets: 262144  Batches: 2  Memory Usage: 13054kB
                    Buffers: shared hit=2667, temp written=1213
                    ->  Seq Scan on publicaciones p  (cost=0.00..4667.00 rows=200000 width=79) (actual time=0.005..9.404 rows=200000.00 loops=1)
                          Buffers: shared hit=2667
Planning:
  Buffers: shared hit=33
Planning Time: 0.157 ms
Execution Time: 96.091 ms
```

#### Con índice

```text
Limit  (cost=2053.75..2053.88 rows=50 width=79) (actual time=8.493..8.502 rows=50.00 loops=1)
  Buffers: shared hit=10005 read=80
  ->  Sort  (cost=2031.25..2056.94 rows=10273 width=79) (actual time=7.428..8.212 rows=9050.00 loops=1)
        Sort Key: p.creado_en DESC, p.id DESC
        Sort Method: quicksort  Memory: 1713kB
        Buffers: shared hit=10005 read=80
        ->  Merge Join  (cost=0.84..1346.74 rows=10273 width=79) (actual time=0.053..5.148 rows=10000.00 loops=1)
              Merge Cond: (s.id_mascota = p.id_mascota)
              Buffers: shared hit=10005 read=80
              ->  Index Only Scan using p7_idx_seguimientos_seguidor on seguimientos s  (cost=0.42..50.44 rows=1030 width=10) (actual time=0.045..0.229 rows=1000.00 loops=1)
                    Index Cond: (id_seguidor = 'follower-00001'::text)
                    Heap Fetches: 0
                    Index Searches: 1
                    Buffers: shared hit=1 read=9
              ->  Index Scan using p7_idx_publicaciones_feed_cursor on publicaciones p  (cost=0.42..19378.00 rows=200000 width=79) (actual time=0.004..3.207 rows=10001.00 loops=1)
                    Index Searches: 1
                    Buffers: shared hit=10004 read=71
Planning:
  Buffers: shared hit=50 read=5
Planning Time: 0.297 ms
Execution Time: 8.526 ms
```

### lectura de bandeja (SKIP LOCKED)

#### Sin índice

```text
Limit  (cost=3634.27..3635.52 rows=100 width=115) (actual time=7.199..7.297 rows=100.00 loops=1)
  Buffers: shared hit=2080
  ->  LockRows  (cost=3634.27..3635.81 rows=123 width=115) (actual time=7.198..7.290 rows=100.00 loops=1)
        Buffers: shared hit=2080
        ->  Sort  (cost=3634.27..3634.58 rows=123 width=115) (actual time=7.163..7.169 rows=100.00 loops=1)
              Sort Key: creado_en
              Sort Method: quicksort  Memory: 38kB
              Buffers: shared hit=1880
              ->  Seq Scan on bandeja_salida  (cost=0.00..3630.00 rows=123 width=115) (actual time=0.075..7.111 rows=100.00 loops=1)
                    Filter: ((estado = 'pendiente'::text) AND (disponible_en <= now()))
                    Rows Removed by Filter: 99900
                    Buffers: shared hit=1880
Planning:
  Buffers: shared hit=37
Planning Time: 0.114 ms
Execution Time: 7.318 ms
```

#### Con índice

```text
Limit  (cost=189.21..190.46 rows=100 width=115) (actual time=0.137..0.192 rows=100.00 loops=1)
  Buffers: shared hit=300 read=1
  ->  LockRows  (cost=189.21..190.50 rows=103 width=115) (actual time=0.137..0.186 rows=100.00 loops=1)
        Buffers: shared hit=300 read=1
        ->  Sort  (cost=189.21..189.47 rows=103 width=115) (actual time=0.130..0.135 rows=100.00 loops=1)
              Sort Key: creado_en
              Sort Method: quicksort  Memory: 38kB
              Buffers: shared hit=100 read=1
              ->  Index Scan using p7_idx_bandeja_disponibles on bandeja_salida  (cost=0.14..185.77 rows=103 width=115) (actual time=0.018..0.106 rows=100.00 loops=1)
                    Index Cond: (disponible_en <= now())
                    Filter: (estado = 'pendiente'::text)
                    Index Searches: 1
                    Buffers: shared hit=100 read=1
Planning:
  Buffers: shared hit=39 read=1
Planning Time: 0.201 ms
Execution Time: 0.211 ms
```

### estado público

#### Sin índice

```text
Gather  (cost=1000.00..5243.77 rows=1 width=36) (actual time=10.436..80.950 rows=1.00 loops=1)
  Workers Planned: 2
  Workers Launched: 2
  Buffers: shared hit=3202
  ->  Parallel Seq Scan on reportes  (cost=0.00..4243.67 rows=1 width=36) (actual time=23.295..45.510 rows=0.33 loops=3)
        Filter: (id = 'alert-100000'::text)
        Rows Removed by Filter: 66666
        Buffers: shared hit=3202
Planning:
  Buffers: shared hit=14
Planning Time: 0.096 ms
Execution Time: 80.966 ms
```

#### Con índice

```text
Index Scan using p7_idx_reportes_estado_id on reportes  (cost=0.42..8.44 rows=1 width=35) (actual time=0.033..0.033 rows=1.00 loops=1)
  Index Cond: (id = 'alert-100000'::text)
  Index Searches: 1
  Buffers: shared hit=1 read=3
Planning:
  Buffers: shared hit=12 read=1
Planning Time: 0.118 ms
Execution Time: 0.043 ms
```

## Lectura de los resultados

Los planes, tiempos y buffers anteriores son la salida real de esta ejecución. La comparación es de una prueba local y de un dataset sintético; no se extrapola como garantía de producción. Para cambiar conclusiones, repite con el mismo script, servidor y perfil de carga.
