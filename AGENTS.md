# Repository Guidelines

## Project Structure

The workspace starts without source files, tests, assets, or build configuration. When adding the first component, document its purpose and entry point in a root `README.md`. Follow the chosen framework's directory conventions and give tests and assets predictable locations. Record the actual paths in this guide once they exist.

## Build, Test, and Development Commands

The first runnable contribution should document the prerequisites and the commands to install dependencies, start the project locally, and run its checks from the repository root. If the project requires a build, include the build command and output location. Verify the documented commands from a clean checkout before handing off the change.

## Coding Style and Testing

Use the language or framework's standard layout and naming conventions. Once a formatter or linter is configured, run it on changed files and use its configuration for indentation and formatting.

Place new tests where the selected runner discovers them. For a bug fix, cover the behavior that failed. For a new feature, cover the primary use case and any important failure cases. Record the test command and any coverage threshold once the project adopts them.

## Commits and Pull Requests

Use short, imperative commit subjects, such as `Document local setup`. In pull requests, explain the change and how you verified it. Link the relevant issue when one exists and include before-and-after screenshots for visible interface changes.
