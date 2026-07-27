.DEFAULT_GOAL := help
PYTHON ?= python3
VENV := .venv
BIN := $(VENV)/bin

.PHONY: help
help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

$(BIN)/python:
	$(PYTHON) -m venv $(VENV)
	$(BIN)/pip install --upgrade pip

.PHONY: install
install: $(BIN)/python ## Create the venv and install the package with dev extras
	$(BIN)/pip install -e ".[dev]"

.PHONY: data
data: ## Re-download the source datasets into data/raw
	$(BIN)/python -m risklens.data.download

.PHONY: train
train: ## Train all three models and write models/ artifacts
	$(BIN)/python -m risklens.modeling.train

.PHONY: cards
cards: ## Regenerate docs/MODEL_CARDS.md from the trained artifacts
	$(BIN)/python -m risklens.modeling.model_card

.PHONY: test
test: ## Run the test suite (skips the slow retraining test)
	$(BIN)/python -m pytest -m "not slow"

.PHONY: test-all
test-all: ## Run every test, including the slow reproducibility check
	$(BIN)/python -m pytest

.PHONY: coverage
coverage: ## Run tests with a coverage report
	$(BIN)/python -m pytest -m "not slow" --cov=risklens --cov-report=term-missing

.PHONY: lint
lint: ## Check formatting and lint rules
	$(BIN)/ruff check src tests
	$(BIN)/ruff format --check src tests

.PHONY: format
format: ## Apply formatting fixes
	$(BIN)/ruff check --fix src tests
	$(BIN)/ruff format src tests

.PHONY: serve
serve: ## Run the API with autoreload on http://localhost:8000
	$(BIN)/uvicorn risklens.api.main:app --reload --port 8000

.PHONY: check
check: lint test ## What CI runs
	$(BIN)/python -m risklens.modeling.model_card --check

.PHONY: all
all: install data train cards test ## Full rebuild from a fresh clone

.PHONY: docker-up
docker-up: ## Build and start the API in Docker on http://localhost:8000
	docker compose up --build

.PHONY: docker-down
docker-down: ## Stop and remove the Docker stack
	docker compose down

.PHONY: clean
clean: ## Remove build artifacts and caches
	rm -rf build dist *.egg-info .pytest_cache .ruff_cache .coverage htmlcov
	find . -name __pycache__ -type d -prune -exec rm -rf {} +
