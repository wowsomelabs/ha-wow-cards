# Cómo publicar WOW Cards (guía para ti, no se publica)

> Desde Home Assistant 2026.11, HACS es el **Marketplace** integrado en Ajustes. Para quien publica no cambia nada:
> mismo catálogo (`hacs/default`), mismo `hacs.json`. Un solo repositorio llega a los usuarios de HACS y del Marketplace.

## 1. Rellenar los marcadores (5 min)

Sustituye en todo el repositorio `YOUR_GITHUB_USER`, `YOUR_KOFI_USER` y `YOUR_NAME`:

```bash
grep -rl --exclude-dir=node_modules YOUR_GITHUB_USER . | xargs sed -i '' 's/YOUR_GITHUB_USER/tuusuario/g'   # en Linux: sed -i sin ''
```

## 2. Crear el repositorio

1. En GitHub: repositorio **público** `ha-wow-cards`.
2. Descripción: *19 animated, glowing dashboard cards for Home Assistant: energy, weather, climate, lights, covers, doors, alarm and more.*
3. Temas: `home-assistant`, `hacs`, `lovelace`, `lovelace-custom-card`, `dashboard`, `custom-card`, `energy`, `weather`.
4. Settings → General: activa **Issues** y **Discussions**.
5. Sube el código:
   ```bash
   cd ha-wow-cards
   npm ci && npm run build          # deja dist/ listo para la primera versión
   git add -A && git commit -m "feat: WOW Cards, primera versión"
   git remote add origin https://github.com/tuusuario/ha-wow-cards.git
   git push -u origin main
   ```

## 3. Ajustes de GitHub (una vez, 10 min)

| Dónde | Qué |
|---|---|
| Settings → Actions → General | *Workflow permissions*: **Read and write**, y marca **Allow GitHub Actions to create and approve pull requests** (release-please lo necesita) |
| Settings → Branches → Add rule (`main`) | **Require a pull request**, y **Require status checks**: `Compilación, estilo, seguridad y peso`, las 4 de `Pruebas en navegador`, `Validación HACS / Marketplace` y `analizar` (CodeQL) |
| Settings → Code security | Activa **Private vulnerability reporting**, **Dependabot alerts** y **Secret scanning** |
| Settings → Secrets → Actions | (Recomendado) `RELEASE_TOKEN`: un *fine-grained token* tuyo solo para este repositorio, con permisos *Contents* y *Pull requests* de lectura y escritura. Sin él, la PR de cada versión no lanza la CI y, con la rama protegida, tendrías que fusionarla como administrador |

## 4. Beta (lo primero)

1. Actions → **Beta** → *Run workflow* → `1.0.0-beta.1`.
2. Pasa todas las pruebas, crea la etiqueta con `dist/` y la *pre-release*.
3. Tus 10–20 *testers*: Ajustes → Marketplace → **Añadir desde enlace** → la URL del repositorio, y activan el interruptor **Pre-release** del repositorio (Ajustes → Dispositivos y servicios → Marketplace → WOW Cards; la entidad viene desactivada y hay que activarla antes).
4. Cada arreglo: otra beta (`1.0.0-beta.2`…). Les llega en Ajustes → Actualizaciones.

## 5. Versión estable

- Cada vez que fusionas en `main` algo con `feat:` o `fix:`, release-please abre o actualiza la PR **«chore(main): release X.Y.Z»** con el CHANGELOG.
- En esa PR, la pipeline compila `dist/`, pasa todas las pruebas y lo sube.
- **Fusionarla = publicar.** Se crea la versión, se adjunta el zip para instalación manual y se firma.
- La primera será `1.0.0` (está fijado con `release-as` en `release-please-config.json`). **Después de publicarla, borra esa línea**.

## 6. Catálogo oficial (cuando lleve unas semanas estable)

1. Comprueba que la acción *Validación HACS / Marketplace* está en verde **sin ignorar nada** y que hay al menos una versión completa.
2. Haz un fork de `hacs/default`, crea una rama desde `master` y añade `tuusuario/ha-wow-cards` al archivo `plugin` (lista JSON, en orden alfabético).
3. Abre la PR **desde tu cuenta personal** y rellena la plantilla entera (enlace a la última versión y a una ejecución de la acción en verde).
4. Paciencia: puede tardar meses. Mientras tanto, «Añadir desde enlace» funciona para todo el mundo.

## 7. El día a día

```
rama → cambio → PR "fix: …" → CI en verde → fusionar → (release-please) PR de versión → fusionar → publicada
```

- `npm run check` en local antes de abrir la PR: lo mismo que hará la CI.
- Si una tarjeta crece de peso a propósito: `node scripts/check-size.mjs --update` y explícalo en la PR.
- Si quitas `innerHTML` (¡bien!): `node scripts/security-ratchet.mjs --update`.
- Si arreglas algo de `tests/known-issues.json`: la prueba avisará de que «ya no falla»; quita la línea.
- Cada noche, *Nightly · Home Assistant real* prueba las 19 tarjetas en HA estable y beta. Si falla, te llega un correo de GitHub.

## 8. Difusión

1. Foro: community.home-assistant.io → *Dashboards & Frontend*, con vídeo y el botón de instalar.
2. Reddit r/homeassistant, con el vídeo directamente.
3. GIFs: ver `docs/images/README.md`.
