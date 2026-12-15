const { writeFileSync, mkdirSync } = require('fs');
const { execSync } = require('child_process');
const path = require('path');

const channelArg =
  process.argv
    .find((arg) => arg.startsWith('--channel='))
    ?.replace('--channel=', '') || 'stable';
const refArg =
  process.argv.find((arg) => arg.startsWith('--ref='))?.replace('--ref=', '') ||
  null;
const commitArg =
  process.argv
    .find((arg) => arg.startsWith('--commit='))
    ?.replace('--commit=', '') || null;

const isDev = channelArg === 'dev';

// Get the version from package.json
let { version, description } = require('../package.json');

// Paladin's own version, not git's tags: those are AIOStreams' releases.
const tag = isDev && refArg ? refArg : `v${version}`;

// Get the current Git commit hash
let commitHash;
if (commitArg) {
  // Use at most 8 chars to match short hash length from git
  commitHash = commitArg.substring(0, 8);
} else {
  try {
    commitHash = execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    commitHash = 'unknown';
  }
}
const commitTime = execSync('git log -1 --format=%cd --date=iso')
  .toString()
  .trim();

// Create the version info object
const versionInfo = {
  version,
  description,
  tag,
  channel: channelArg,
  commitHash,
  buildTime: new Date().toISOString(),
  commitTime: new Date(commitTime).toISOString(),
};

// Write the version info to a file
const outputPath = path.resolve(__dirname, '../resources/metadata.json');
const outputDir = path.dirname(outputPath);
// Ensure the output directory exists
mkdirSync(outputDir, { recursive: true });
// Write the version info to a JSON file
const jsonContent = JSON.stringify(versionInfo, null, 2);
writeFileSync(outputPath, jsonContent, 'utf8');
// Write the version info to a TypeScript file
console.log('Version info generated:', versionInfo);
