import {mkdirSync, writeFileSync} from 'node:fs';
import {REQUIREMENTS} from './requirements.ts';

export type Status = 'PASS' | 'FAIL' | 'MANUAL';

interface Result {
  name: string;
  ids: string[];
  status: Status;
  seconds: number;
  checks: string[];
  error?: string;
}

export class Check {
  readonly lines: string[] = [];

  ok(condition: unknown, message: string): void {
    if (!condition) throw new Error(message);
    this.lines.push(`✔ ${message}`);
  }

  note(message: string): void {
    this.lines.push(`• ${message}`);
  }
}

export class Suite {
  readonly results: Result[] = [];

  async test(name: string, ids: string[], body: (c: Check) => Promise<void>): Promise<void> {
    const check = new Check();
    const started = Date.now();
    process.stdout.write(`\n▶ ${name} [${ids.join(', ')}]\n`);
    let status: Status = 'PASS';
    let error: string | undefined;
    try {
      await body(check);
    } catch (e) {
      status = 'FAIL';
      error = e instanceof Error ? e.message : String(e);
    }
    const seconds = Math.round((Date.now() - started) / 1000);
    check.lines.forEach(l => process.stdout.write(`   ${l}\n`));
    process.stdout.write(status === 'PASS' ? `   PASS (${seconds}s)\n` : `   ✘ FAIL: ${error}\n`);
    this.results.push({name, ids, status, seconds, checks: check.lines, error});
  }

  manual(name: string, ids: string[], steps: string[]): void {
    process.stdout.write(`\n▷ ${name} [${ids.join(', ')}]  MANUAL\n`);
    steps.forEach(s => process.stdout.write(`   - ${s}\n`));
    this.results.push({name, ids, status: 'MANUAL', seconds: 0, checks: steps});
  }

  statusOf(id: string): Status | 'NOT RUN' {
    const mine = this.results.filter(r => r.ids.includes(id));
    if (!mine.length) return 'NOT RUN';
    if (mine.some(r => r.status === 'FAIL')) return 'FAIL';
    if (mine.some(r => r.status === 'PASS')) return 'PASS';
    return 'MANUAL';
  }

  report(file: string): {failed: number} {
    const ids = Object.keys(REQUIREMENTS);
    const lines = [
      '# E2E report',
      '',
      `Run: ${new Date().toISOString()}`,
      '',
      '| ID | Requirement | Status | Covered by |',
      '|---|---|---|---|'
    ];
    for (const id of ids) {
      const by = this.results.filter(r => r.ids.includes(id)).map(r => r.name).join('; ');
      lines.push(`| ${id} | ${REQUIREMENTS[id]} | ${this.statusOf(id)} | ${by} |`);
    }
    lines.push('', '## Tests', '');
    for (const r of this.results) {
      lines.push(`### ${r.status} · ${r.name} (${r.ids.join(', ')}) · ${r.seconds}s`, '');
      r.checks.forEach(c => lines.push(`- ${c}`));
      if (r.error) lines.push(`- ✘ ${r.error}`);
      lines.push('');
    }
    mkdirSync(file.replace(/\/[^/]+$/, ''), {recursive: true});
    writeFileSync(file, lines.join('\n'));

    const count = (s: Status | 'NOT RUN') => ids.filter(id => this.statusOf(id) === s).length;
    process.stdout.write(
      `\n==== Requirements: ${count('PASS')} pass · ${count('FAIL')} fail · ${count('MANUAL')} manual · ${count('NOT RUN')} not run ====\n`
    );
    ids.filter(id => this.statusOf(id) === 'FAIL').forEach(id => process.stdout.write(`   FAIL ${id} ${REQUIREMENTS[id]}\n`));
    process.stdout.write(`Report: ${file}\n`);
    return {failed: this.results.filter(r => r.status === 'FAIL').length};
  }
}
