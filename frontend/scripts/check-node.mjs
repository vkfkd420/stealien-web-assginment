import { readFileSync } from 'node:fs';

const { engines } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

if (process.versions.node !== engines.node) {
  console.error(`Node.js ${engines.node} is required; current version is ${process.versions.node}. Switch Node.js versions before running this command.`);
  process.exit(1);
}
