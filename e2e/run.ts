import {ServiceNow} from './src/sn.ts';
import {Suite} from './src/harness.ts';
import {prepareLegal, legalTests} from './src/legal.ts';
import {prepareHardware, hardwareTests, stockTests} from './src/hardware.ts';

const {SN_INSTANCE, SN_USER, SN_PASSWORD} = process.env;
if (!SN_INSTANCE || !SN_USER || !SN_PASSWORD) {
  console.error('Set SN_INSTANCE, SN_USER and SN_PASSWORD in e2e/.env (see e2e/.env.example).');
  process.exit(2);
}

const args = process.argv.slice(2);
const interactive = args.includes('--interactive');
const picked = args.filter(a => !a.startsWith('--'));
const want = (name: string) => !picked.length || picked.includes(name);

const sn = new ServiceNow(SN_INSTANCE.replace(/\/$/, ''));
const suite = new Suite();
await sn.login(SN_USER, SN_PASSWORD);
console.log(`Signed in to ${SN_INSTANCE} as ${SN_USER}`);

if (want('stock') || want('hardware')) await prepareHardware(sn);
if (want('legal')) await prepareLegal(sn);
if (want('stock')) await stockTests(suite, sn);
if (want('legal')) await legalTests(suite, sn, interactive);
if (want('hardware')) await hardwareTests(suite, sn);

const file = new URL(`./reports/e2e-${new Date().toISOString().replace(/[:.]/g, '-')}.md`, import.meta.url).pathname;
const {failed} = suite.report(file);
process.exit(failed ? 1 : 0);
