# Repository Guidelines

## Project Structure

Expo Router screens live in `app/`, shared application code in `src/`, the Android microphone module in `modules/pcm/android/`, and spoken assets in `assets/audio/`. FastAPI starts at `backend/run.py`. The root README documents setup and the configuration template is `.env.example`.

## Build, Test, and Development Commands

From the root, install with `npm ci`, `uv venv .venv` and `uv pip install -r backend/requirements.txt`. Start the service with `.venv/bin/python -m backend.run` and the phone with `npm run android` or `npm start` after the native client is installed. Run `npm run check` for TypeScript and tests in `tests/`, and `.venv/bin/python -m pytest -q backend` for API tests. Run `npm run bundle` for the Android JS export in `dist/`. Verify the documented commands from a clean checkout before handoff.

## Coding Style and Testing

Use the language or framework's standard layout and naming conventions. Once a formatter or linter is configured, run it on changed files and use its configuration for indentation and formatting.

Place new tests where the selected runner discovers them. For a bug fix, cover the behavior that failed. For a new feature, cover the primary use case and any important failure cases. Record the test command and any coverage threshold once the project adopts them.

## Commits and Pull Requests

Use short, imperative commit subjects, such as `Document local setup`. In pull requests, explain the change and how you verified it. Link the relevant issue when one exists and include before-and-after screenshots for visible interface changes.
