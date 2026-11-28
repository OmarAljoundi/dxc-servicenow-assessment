// Demo data: check | reset | seed | fresh (reset, then seed).
import {createInterface} from 'node:readline/promises';
import {ServiceNow} from '../src/sn.ts';
import {describeReset, planReset, runReset} from './reset.ts';
import {ensureBaseline, seedRequests} from './seed.ts';

const COMMANDS = ['check', 'reset', 'seed', 'fresh'];

const {SN_INSTANCE, SN_USER, SN_PASSWORD} = process.env;
if (!SN_INSTANCE || !SN_USER || !SN_PASSWORD) {
  console.error('Set SN_INSTANCE, SN_USER and SN_PASSWORD in e2e/.env (see e2e/.env.example).');
  process.exit(2);
}
const command = process.argv[2] ?? '';
const yes = process.argv.includes('--yes');
if (!COMMANDS.includes(command)) {
  console.error(`Usage: tsx demo/run.ts <${COMMANDS.join('|')}> [--yes]`);
  process.exit(2);
}

const sn = new ServiceNow(SN_INSTANCE.replace(/\/$/, ''));
await sn.login(SN_USER, SN_PASSWORD);
console.log(`Signed in to ${SN_INSTANCE} as ${SN_USER}\n`);

async function confirm(question: string): Promise<boolean> {
  if (yes) return true;
  const rl = createInterface({input: process.stdin, output: process.stdout});
  const answer = await rl.question(`${question} Type "yes" to go on: `);
  rl.close();
  return answer.trim().toLowerCase() === 'yes';
}

if (command === 'check' || command === 'reset' || command === 'fresh') {
  console.log('▶ Reset plan (users, groups and roles are kept)');
  const plan = await planReset(sn);
  console.log(describeReset(plan) + '\n');
  if (command !== 'check') {
    if (!(await confirm('This deletes the records above.'))) {
      console.log('Stopped. Nothing was changed.');
      process.exit(1);
    }
    console.log('▶ Reset');
    await runReset(sn, plan);
    console.log('');
  }
}

if (command === 'seed' || command === 'fresh') {
  console.log('▶ Baseline (users, groups, roles, managers)');
  const created = await ensureBaseline(sn);
  console.log(created.length ? created.map(c => `   + ${c}`).join('\n') : '   ✔ All present, nothing to create');
  console.log('\n▶ Demo requests');
  await seedRequests(sn);
  console.log('');
}

console.log('Done.');
