/**
 * Global Test Teardown
 * 
 * Cleans up after MCP server E2E tests complete.
 */

/* eslint-disable */

module.exports = async function () {
  // Access the teardown message set in global setup
  if (globalThis.__TEARDOWN_MESSAGE__) {
    console.log(globalThis.__TEARDOWN_MESSAGE__);
  }

  // Perform any necessary cleanup
  console.log('🧹 Test environment cleaned up');

  // Give processes time to clean up
  await new Promise(resolve => setTimeout(resolve, 1000));
};