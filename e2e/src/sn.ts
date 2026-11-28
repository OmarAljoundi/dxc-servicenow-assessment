// Thin ServiceNow client: one browser-like session (admin), switched between
// demo users through impersonation, so every call runs with that user's ACLs.

type Json = Record<string, any>;

export interface ApiResult {
  status: number;
  ok: boolean;
  json: Json;
}

const TOKEN_PAGE = '/sys_user_list.do?sysparm_query=user_name%3Dadmin';
const TOKEN_PATTERN = /var g_ck = '([^']+)'/;
const PAGE_SIZE = 500;

export class ServiceNow {
  private cookies = new Map<string, string>();
  private token = '';
  private userIds = new Map<string, string>();
  private uiActionIds = new Map<string, string>();
  current = '';

  constructor(readonly base: string) {}

  private cookieHeader(): string {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  private keepCookies(res: Response): void {
    for (const line of res.headers.getSetCookie()) {
      const pair = line.split(';')[0];
      const at = pair.indexOf('=');
      const name = pair.slice(0, at).trim();
      const value = pair.slice(at + 1);
      if (!value || /max-age=0/i.test(line)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async raw(path: string, init: RequestInit = {}, follow = false): Promise<Response> {
    let url = this.base + path;
    for (let hop = 0; hop < 6; hop++) {
      const res = await fetch(url, {
        ...init,
        redirect: 'manual',
        headers: {Cookie: this.cookieHeader(), ...(init.headers as Json)}
      });
      this.keepCookies(res);
      const location = res.headers.get('location');
      if (!follow || res.status < 300 || res.status >= 400 || !location) return res;
      url = new URL(location, url).toString();
      init = {method: 'GET'};
    }
    throw new Error(`Too many redirects for ${path}`);
  }

  private async refreshToken(): Promise<void> {
    const page = await (await this.raw(TOKEN_PAGE, {}, true)).text();
    this.token = TOKEN_PATTERN.exec(page)?.[1] ?? '';
    if (!this.token) throw new Error('No session token. Check the admin user and password in e2e/.env.');
  }

  async login(user: string, password: string): Promise<void> {
    await this.raw('/login.do', {}, true);
    const body = new URLSearchParams({user_name: user, user_password: password, sys_action: 'sysverb_login'});
    await this.raw('/login.do', {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body
    }, true);
    await this.refreshToken();
    this.current = user;
    const me = await this.query('sys_user', `user_name=${user}`, ['sys_id']);
    this.userIds.set(user, me[0].sys_id);
  }

  async api(method: string, path: string, body?: unknown): Promise<ApiResult> {
    const res = await this.raw(path, {
      method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-UserToken': this.token
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await res.text();
    let json: Json;
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = {raw: text.slice(0, 300)};
    }
    return {status: res.status, ok: res.ok, json};
  }

  async loadUsers(userNames: string[]): Promise<void> {
    const rows = await this.query('sys_user', `user_nameIN${userNames.join(',')}`, ['sys_id', 'user_name']);
    rows.forEach(r => this.userIds.set(r.user_name, r.sys_id));
    const missing = userNames.filter(u => !this.userIds.has(u));
    if (missing.length) throw new Error(`Demo users missing: ${missing.join(', ')}`);
  }

  userId(userName: string): string {
    const id = this.userIds.get(userName);
    if (!id) throw new Error(`Unknown user ${userName}`);
    return id;
  }

  async loadUiAction(table: string, actionName: string): Promise<void> {
    const rows = await this.query('sys_ui_action', `table=${table}^action_name=${actionName}`, ['sys_id']);
    if (!rows.length) throw new Error(`UI action ${actionName} not found on ${table}`);
    this.uiActionIds.set(`${table}.${actionName}`, rows[0].sys_id);
  }

  async impersonate(userName: string): Promise<void> {
    if (this.current === userName) return;
    const res = await this.api('POST', `/api/now/ui/impersonate/${this.userId(userName)}`, {});
    if (!res.ok) throw new Error(`Impersonate ${userName} failed (${res.status})`);
    await this.refreshToken();
    this.current = userName;
  }

  async as<T>(userName: string, work: () => Promise<T>): Promise<T> {
    const before = this.current;
    await this.impersonate(userName);
    try {
      return await work();
    } finally {
      await this.impersonate(before);
    }
  }

  async query(table: string, query: string, fields: string[] = [], display = false, limit = 100): Promise<Json[]> {
    const params = new URLSearchParams({
      sysparm_query: query,
      sysparm_limit: String(limit),
      sysparm_display_value: display ? 'true' : 'false',
      sysparm_exclude_reference_link: 'true'
    });
    if (fields.length) params.set('sysparm_fields', fields.join(','));
    const res = await this.api('GET', `/api/now/table/${table}?${params}`);
    return Array.isArray(res.json.result) ? res.json.result : [];
  }

  async queryAll(table: string, query: string, fields: string[] = ['sys_id']): Promise<Json[]> {
    const all: Json[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const params = new URLSearchParams({
        sysparm_query: query,
        sysparm_fields: fields.join(','),
        sysparm_limit: String(PAGE_SIZE),
        sysparm_offset: String(offset),
        sysparm_exclude_reference_link: 'true'
      });
      const rows = (await this.api('GET', `/api/now/table/${table}?${params}`)).json.result ?? [];
      all.push(...rows);
      if (rows.length < PAGE_SIZE) return all;
    }
  }

  async get(table: string, sysId: string, fields: string[] = [], display = false): Promise<Json | null> {
    const rows = await this.query(table, `sys_id=${sysId}`, fields, display, 1);
    return rows[0] ?? null;
  }

  async insert(table: string, data: Json): Promise<ApiResult> {
    return this.api('POST', `/api/now/table/${table}`, data);
  }

  async patch(table: string, sysId: string, data: Json): Promise<ApiResult> {
    return this.api('PATCH', `/api/now/table/${table}/${sysId}`, data);
  }

  async remove(table: string, sysId: string): Promise<boolean> {
    const res = await this.api('DELETE', `/api/now/table/${table}/${sysId}`);
    return res.ok || res.status === 404;
  }

  async attach(table: string, sysId: string, fileName: string, content = `E2E test file ${fileName}`): Promise<ApiResult> {
    const params = new URLSearchParams({table_name: table, table_sys_id: sysId, file_name: fileName});
    const res = await this.raw(`/api/now/attachment/file?${params}`, {
      method: 'POST',
      headers: {Accept: 'application/json', 'Content-Type': 'text/plain', 'X-UserToken': this.token},
      body: content
    });
    return {status: res.status, ok: res.ok, json: await res.json().catch(() => ({}))};
  }

  async formHasUiAction(table: string, sysId: string, actionName: string): Promise<boolean> {
    const page = await (await this.raw(`/${table}.do?sys_id=${sysId}`, {}, true)).text();
    return page.includes(this.uiActionIds.get(`${table}.${actionName}`) ?? '-');
  }

  // Runs a form UI action exactly like the button does (server script + journal fields).
  async uiAction(table: string, sysId: string, actionName: string, fields: Json = {}): Promise<number> {
    const actionId = this.uiActionIds.get(`${table}.${actionName}`);
    if (!actionId) throw new Error(`UI action ${actionName} not loaded`);
    const page = await (await this.raw(`/${table}.do?sys_id=${sysId}`, {}, true)).text();
    const formToken = TOKEN_PATTERN.exec(page)?.[1] ?? this.token;
    const body = new URLSearchParams({
      sys_action: actionId,
      sys_uniqueValue: sysId,
      sys_target: table,
      sysparm_ck: formToken
    });
    for (const [field, value] of Object.entries(fields)) body.set(`${table}.${field}`, String(value));
    const res = await this.raw(`/${table}.do`, {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body
    });
    return res.status;
  }
}

export async function waitFor<T>(
  label: string,
  probe: () => Promise<T | null | undefined | false>,
  timeoutMs = 90_000,
  everyMs = 3_000
): Promise<T> {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const value = await probe();
    if (value) return value as T;
    if (Date.now() > end) throw new Error(`Timed out waiting for: ${label}`);
    await new Promise(r => setTimeout(r, everyMs));
  }
}

export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
