#!/bin/bash

# CI-friendly E2E test runner
# This script ensures proper startup/shutdown for CI environments

set -e

echo "🚀 Starting CI-friendly E2E test run..."

# Build server first
echo "📦 Building askme-server..."
npx nx build askme-server

# Build UI for CI 
echo "📦 Building askme-ui..."
npx nx build askme-ui

# Start UI server in background for CI
echo "🌐 Starting UI server..."
npx nx serve askme-ui --port 4200 &
UI_SERVER_PID=$!

# Wait for UI server to be ready
echo "⏳ Waiting for UI server to be ready..."
timeout 120 sh -c 'until curl -s http://localhost:4200 > /dev/null; do sleep 1; done'

# Run E2E tests in CI mode
echo "🧪 Running E2E tests in CI mode..."
CI=true npx nx e2e askme-ui-e2e --verbose

# Cleanup
echo "🧹 Cleaning up..."
kill $UI_SERVER_PID 2>/dev/null || true

echo "✅ E2E tests completed!"