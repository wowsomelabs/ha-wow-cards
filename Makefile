# WOW Cards maintenance tasks. Run `make` for the list.
# Targets that talk to GitHub use the GitHub CLI session (gh auth login).

SHELL := /bin/bash
.DEFAULT_GOAL := help
OPS := scripts/ops

##@ Setup
help: ## Show this help
	@awk 'BEGIN{FS=":.*##"} /^##@/{printf "\n\033[1m%s\033[0m\n",substr($$0,5)} /^[a-z][a-z0-9-]*:.*##/{printf "  \033[36m%-15s\033[0m %s\n",$$1,$$2}' $(MAKEFILE_LIST)
	@echo

doctor: ## Check the local toolchain (Node.js, gh, test browser, Docker)
	@$(OPS)/doctor.sh

install: ## Install dependencies and the test browser
	npm ci
	npx playwright install chromium

github-setup: ## Verify the GitHub repository settings
	@$(OPS)/github-setup.sh

##@ Development
build: ## Build dist/
	@npm run --silent build

check: ## Everything CI checks except CPU budgets: build, lint, language, size and browser tests
	@npm run --silent build && npm run --silent lint && npm run --silent lang && npm run --silent size && npm run --silent bench && npx playwright test --project=loader --project=render --project=security
	@echo -e "\n\033[32m✓ Ready for a pull request\033[0m  (CPU budgets: make test-perf)"

lint: ## ESLint and the security ratchet
	@npm run --silent lint

bench: ## Migrator bench: every entity in Home Assistant Core's snapshots, scored against the baseline (V=1 lists the misses)
	@node tests/migrator-bench/bench.mjs $(if $(V),--verbose)

lang: ## Language check: English outside the UI translation tables
	@npm run --silent lang

i18n: build ## No Spanish in any card, fullscreen view or editor, in every UI language but Spanish
	@rc=0; for l in en ca de nl zh; do echo "· $$l"; I18N_LANG=$$l npx playwright test --project=render tests/i18n.spec.js --reporter=line || rc=1; done; exit $$rc

test: build ## All browser tests, including CPU budgets (~7 min)
	npx playwright test

test-security: build ## Injection tests only
	npx playwright test --project=security

test-perf: build ## Idle and update-storm CPU budgets only
	npx playwright test --project=performance

test-ha: build ## Start a real Home Assistant with every card on :8123 (STOP=1 stops it afterwards)
	@$(OPS)/ha-local.sh

serve: ## Test harness: http://localhost:8767/tests/harness/index.html?c=door-wow-card
	@npm run --silent serve

new-card: ## Scaffold a new card and register it everywhere: make new-card NAME=plant
	@test -n "$(NAME)" || { echo "Usage: make new-card NAME=plant"; exit 1; }
	@node $(OPS)/new-card.mjs "$(NAME)"

baselines: ## Lower the security and size baselines after an intentional improvement
	node scripts/security-ratchet.mjs --update
	npm run --silent build && node scripts/check-size.mjs --update

images: build ## Record the README animations into docs/images (needs ffmpeg): make images [ONLY="light hero"]
	@node scripts/ops/readme-images.mjs $(ONLY)

moments: build ## Record the README moments, the wave and going back in time (needs ffmpeg): make moments [ONLY="wave"]
	@node scripts/ops/readme-moments.mjs $(ONLY)

deploy: build ## Copy the development build to a Home Assistant instance: make deploy HA=root@homeassistant.local
	@$(OPS)/deploy.sh "$(HA)"

##@ Release
pr: ## Branch, commit and open a pull request: make pr MSG="fix(door): keep the row layout closed"
	@$(OPS)/pr.sh "$(MSG)"

beta: ## Publish a beta (automatic version, or V=1.2.0-beta.1)
	@$(OPS)/beta.sh "$(V)"

release: ## Merge the green release PR and publish it (YES=1 skips the prompt)
	@$(OPS)/release.sh

catalog-pr: ## Request inclusion in the default catalogue (fork and PR to hacs/default)
	@$(OPS)/catalog-pr.sh

##@ Monitoring
status: ## Pipelines, releases, pending release PR, security alerts and issues
	@$(OPS)/status.sh

watch: ## Follow the latest GitHub Actions run live
	@gh run watch --exit-status "$$(gh run list --limit 1 --json databaseId -q '.[0].databaseId')"

.PHONY: help doctor install github-setup build check bench lint lang i18n test test-security test-perf test-ha serve new-card baselines images deploy pr beta release catalog-pr status watch
