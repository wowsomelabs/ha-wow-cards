# WOW Cards · recetas
#
#   make            lista de recetas
#   make check      lo mismo que la CI (antes de cada PR)
#   make beta       publica una beta
#   make release    pasa a producción
#   make status     cómo está todo (CI, versiones, alertas, issues)
#
# Las que hablan con GitHub usan `gh` con tu sesión (gh auth login).

SHELL := /bin/bash
.DEFAULT_GOAL := help
OPS := scripts/ops

##@ Primeros pasos
help: ## Esta ayuda
	@awk 'BEGIN{FS=":.*##"} /^##@/{printf "\n\033[1m%s\033[0m\n",substr($$0,5)} /^[a-z][a-z0-9-]*:.*##/{printf "  \033[36m%-15s\033[0m %s\n",$$1,$$2}' $(MAKEFILE_LIST)
	@echo

doctor: ## Comprueba que tienes todo lo necesario (node, gh, navegador, docker)
	@$(OPS)/doctor.sh

install: ## Instala dependencias y el navegador de pruebas
	npm ci
	npx playwright install chromium

init: ## Pone tu usuario de GitHub, nombre y Ko-fi en todo el repo (KOFI=usuario opcional)
	@$(OPS)/init.sh "$(KOFI)"

github-setup: ## Crea y configura el repo en GitHub (permisos, protección de main, seguridad, etiquetas)
	@$(OPS)/github-setup.sh

##@ Desarrollo
build: ## Compila dist/
	@npm run --silent build

check: ## Todo lo que mira la CI: compilación, estilo, seguridad, peso y pruebas
	@npm run --silent build && npm run --silent lint && npm run --silent size && npx playwright test --project=loader --project=render --project=security
	@echo -e "\n\033[32m✓ Listo para PR\033[0m  (la CPU se mide aparte: make test-perf)"

lint: ## Estilo y trinquete de seguridad
	@npm run --silent lint

test: build ## Todas las pruebas de navegador (incluida la CPU, ~7 min)
	npx playwright test

test-security: build ## Solo los ataques de inyección
	npx playwright test --project=security

test-perf: build ## Solo la CPU en reposo y en tormenta
	npx playwright test --project=performance

test-ha: build ## Arranca un Home Assistant real, carga las 19 tarjetas y lo deja abierto en :8123 (STOP=1 para cerrarlo al acabar)
	@$(OPS)/ha-local.sh

serve: ## Banco de pruebas en el navegador: http://localhost:8767/tests/harness/index.html?c=door-wow-card
	@npm run --silent serve

new-card: ## Crea una tarjeta nueva con todo registrado: make new-card NAME=plant
	@test -n "$(NAME)" || { echo "Uso: make new-card NAME=plant"; exit 1; }
	@node $(OPS)/new-card.mjs "$(NAME)"

baselines: ## Tras mejorar seguridad o peso a propósito: actualiza los topes
	node scripts/security-ratchet.mjs --update
	npm run --silent build && node scripts/check-size.mjs --update

deploy: build ## Prueba la versión en desarrollo en TU Home Assistant: make deploy HA=root@homeassistant.local
	@$(OPS)/deploy.sh "$(HA)"

##@ Publicar
pr: ## Rama + commit + PR del cambio actual: make pr MSG="fix: la puerta no cierra"
	@$(OPS)/pr.sh "$(MSG)"

beta: ## Publica una beta (versión automática, o V=1.2.0-beta.1)
	@$(OPS)/beta.sh "$(V)"

release: ## Pasa a producción: fusiona la PR de versión cuando está en verde (YES=1 sin preguntar)
	@$(OPS)/release.sh

catalog-pr: ## Pide la entrada en el catálogo oficial (fork + PR en hacs/default)
	@$(OPS)/catalog-pr.sh

##@ Vigilar
status: ## CI, nightly, versiones, PR de versión, alertas de seguridad, issues
	@$(OPS)/status.sh

watch: ## Sigue en directo la última ejecución de GitHub Actions
	@gh run watch --exit-status "$$(gh run list --limit 1 --json databaseId -q '.[0].databaseId')"

.PHONY: help doctor install init github-setup build check lint test test-security test-perf test-ha serve new-card baselines deploy pr beta release catalog-pr status watch
