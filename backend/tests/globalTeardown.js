module.exports = async function globalTeardown() {
  // The test database is intentionally left in place so a failing run can be
  // inspected. The next run drops and recreates it in globalSetup.
};
