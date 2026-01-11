/**
 * Git Gandalf Doctor Command
 *
 * Runs diagnostic checks on configuration, provider, and git setup.
 */

const { runDoctor } = require('../../lib/doctor');

async function doctor() {
  const exitCode = await runDoctor();
  process.exit(exitCode);
}

module.exports = doctor;
