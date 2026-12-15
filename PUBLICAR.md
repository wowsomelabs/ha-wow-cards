# Cómo publicar WOW Cards (guía para ti)

Casi todo es una receta. Con Claude Code abierto en esta carpeta puedes decirlo en palabras
(«pon en marcha el repo», «saca una beta», «pasa a producción», «cómo está todo») y lo hace con las skills de `.claude/skills/`.

## Una sola vez (≈10 min)

```bash
make doctor          # qué te falta (Node, gh, Docker o uv)
make install
gh auth login        # si aún no tienes sesión en GitHub CLI
# El repo lo crea OpenTofu: wowsome-infra → make plan → make apply (comunidad.tf)
git remote add origin https://github.com/wowsomelabs/ha-wow-cards.git && git push -u origin main
make github-setup    # comprueba que todo está bien y activa los avisos privados de vulnerabilidades
```

A mano solo quedan: activar **GitHub Sponsors** (pide datos bancarios; Ko-fi ya está hecho) y grabar los GIF (`docs/images/README.md`).

## El día a día

| Quieres | Receta |
|---|---|
| Comprobar un cambio como lo hará la CI | `make check` |
| Ver las tarjetas en un Home Assistant real | `make test-ha` → http://localhost:8123/wow-test/wow (wow / wowcards) |
| Probarlo en tu casa antes que nadie | `make deploy HA=root@homeassistant.local` |
| Mandar el cambio | `make pr MSG="fix: la puerta no cierra en modo fila"` |
| Tarjeta nueva | `make new-card NAME=plant` |
| Beta para los testers | `make beta` |
| Producción | `make release` |
| Ver cómo está todo | `make status` |
| Entrar en el catálogo oficial | `make catalog-pr` (una vez, con la versión estable unas semanas en marcha) |

## Cómo sale una versión, sin tocar nada

1. Fusionas PR con `feat:` o `fix:`.
2. release-please abre o actualiza la PR **«release X.Y.Z»** con el CHANGELOG; la pipeline compila `dist/`, pasa todas las pruebas y lanza la CI sobre ella.
3. `make beta` cuando quieras que la prueben los testers (les llega a quienes activan «Pre-release»).
4. `make release` fusiona esa PR: versión publicada, firmada y con zip. En unas horas sale en Ajustes → Actualizaciones de todo el mundo.

La primera será la `1.0.0` (fijada con `release-as`); `make release` te recuerda quitar esa línea después.

## Si algo falla

- `make status` dice qué y con enlace. `gh run view <id> --log-failed` da el detalle.
- Nada se publica si una prueba falla: beta y producción repiten la batería completa.
- Cada noche, las tarjetas se prueban en Home Assistant estable y beta; si falla, GitHub te manda un correo.
