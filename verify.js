// Independent verifier: node verify.js proof.json
import { readFile } from 'node:fs/promises';
import { verify } from './public/core.js';

const proof = JSON.parse(await readFile(process.argv[2], 'utf8'));
const checks = await verify(proof);
for (const c of checks) console.log(c.ok ? 'PASS' : 'FAIL', c.label);
process.exit(checks.every(c => c.ok) ? 0 : 1);
