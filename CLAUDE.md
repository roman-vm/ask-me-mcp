# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AskMeMCP is an Nx monorepo containing an Angular frontend (`askme-ui`) and Fastify backend (`askme-server`), with corresponding e2e test projects.

## Essential Commands

All commands use Nx and follow the pattern `npx nx <target> <project>`

### Development
```bash
# Serve applications (with hot reload)
npx nx serve askme-ui      # Frontend on http://localhost:4200
npx nx serve askme-server  # Backend on http://localhost:3000

# Build for production
npx nx build askme-ui
npx nx build askme-server
```

### Testing
```bash
# Unit tests
npx nx test askme-ui
npx nx test askme-server

# E2E tests
npx nx e2e askme-ui-e2e    # Playwright tests
npx nx e2e askme-server-e2e # Jest integration tests

# Run a single test file
npx nx test askme-ui --testFile=app.spec.ts
npx nx test askme-server --testFile=app.spec.ts
```

### Code Quality
```bash
# Lint
npx nx lint askme-ui
npx nx lint askme-server

# Format code
npx nx format
```

### Nx-specific
```bash
# View project dependency graph
npx nx graph

# Run commands only on affected projects
npx nx affected:test
npx nx affected:lint
```

## Architecture

### Frontend (askme-ui)
- **Framework**: Angular 20 with standalone components
- **Entry**: `askme-ui/src/main.ts`
- **Routing**: Configured in `askme-ui/src/app/app.routes.ts`
- **Styling**: SCSS preprocessor
- **Key files**:
  - `app.config.ts` - Application configuration (providers, routing)
  - `app.routes.ts` - Route definitions
  - `app.ts` - Root component

### Backend (askme-server)
- **Framework**: Fastify 5.x
- **Entry**: `askme-server/src/main.ts`
- **Structure**:
  - `app/app.ts` - Main Fastify instance configuration
  - `app/plugins/` - Fastify plugins
  - `app/routes/` - API route handlers
- **Default port**: 3000

### Shared Configuration
- **TypeScript**: Base config in `tsconfig.base.json`
- **Testing**: Jest configured via `jest.preset.js`
- **Linting**: ESLint via `eslint.config.mjs`
- **Formatting**: Prettier with single quotes (`.prettierrc`)

### Nx Workspace Features
- **Caching**: Build outputs are cached automatically
- **Task Pipeline**: Dependencies between projects are managed by Nx
- **Affected Commands**: Only rebuild/retest what changed
- **Plugin Architecture**: Angular and Node plugins provide executors and generators