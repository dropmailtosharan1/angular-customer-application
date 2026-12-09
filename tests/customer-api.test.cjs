const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { mkdtemp, copyFile, readFile, writeFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
 
let server;
let directory;
let file;
let url;
let fixture;
let cookie;
 
const credentials = { username: 'customer123@gmail.com', password: 'Customer123@!' };
 
async function login() {
  const response = await fetch(url.replace('/customers', '/session'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials)
  });
  assert.equal(response.status, 200);
  const header = response.headers.get('set-cookie');
  assert.match(header, /HttpOnly/i);
  assert.match(header, /SameSite=Strict/i);
  cookie = header.split(';')[0];
}
 
const details = {
  firstName: 'Demo', lastName: 'Customer', email: 'demo@example.com',
  address: '24 Test Lane', city: 'Phoenix', state: 'Arizona',
  latitude: 33.45, longitude: -112.07
};
 
async function post(body, session = cookie) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(session ? { Cookie: session } : {}) },
    body: JSON.stringify(body)
  });
}
 
async function getCustomers(session = cookie) {
  return fetch(url, { headers: session ? { Cookie: session } : {} });
}
 
async function put(id, body, session = cookie) {
  return fetch(`${url}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...(session ? { Cookie: session } : {}) },
    body: JSON.stringify(body)
  });
}
 
before(async () => {
  directory = await mkdtemp(join(tmpdir(), 'contura-customer-api-'));
  file = join(directory, 'customers.json');
  await copyFile(resolve('data', 'customers.json'), file);
  fixture = await readFile(file, 'utf8');
  process.env.CUSTOMERS_DATA_FILE = file;
  const { reqHandler } = await import(pathToFileURL(resolve(
    'dist', 'customer-application', 'server', 'server.mjs'
  )).href);
  server = createServer(reqHandler);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  url = `http://127.0.0.1:${server.address().port}/api/customers`;
  await login();
});
 
test('requires a valid server session for reads and mutations and invalidates it on logout', async () => {
  const before = await readFile(file, 'utf8');
  assert.equal((await getCustomers(null)).status, 401);
  assert.equal((await getCustomers('contura_session=forged')).status, 401);
  assert.equal((await post(details, null)).status, 401);
  assert.equal((await put('C001', details, null)).status, 401);
  assert.equal((await fetch(`${url}/C001`, { method: 'DELETE' })).status, 401);
  assert.equal((await post(details, 'contura_session=forged')).status, 401);
  const sessionUrl = url.replace('/customers', '/session');
  const rejected = await fetch(sessionUrl, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...credentials, password: 'wrong' })
  });
  assert.equal(rejected.status, 401);
  assert.equal(rejected.headers.get('set-cookie'), null);
  assert.deepEqual(await (await fetch(sessionUrl)).json(), { authenticated: false });
  assert.deepEqual(await (await fetch(sessionUrl, { headers: { Cookie: cookie } })).json(),
    { authenticated: true });
  const crossOrigin = await fetch(`${url}/C001`, {
    method: 'DELETE', headers: { Cookie: cookie, Origin: 'https://other.example' }
  });
  assert.equal(crossOrigin.status, 403);
  assert.equal((await fetch(sessionUrl, { method: 'DELETE', headers: { Cookie: cookie } })).status, 204);
  assert.equal((await post(details)).status, 401);
  assert.equal((await getCustomers()).status, 401);
  assert.equal(await readFile(file, 'utf8'), before);
  await login();
});
 
after(async () => {
  if (server) {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
  if (directory) {
    await rm(directory, { recursive: true });
  }
});
 
test('reads the JSON file and rejects invalid additions without changing it', async () => {
  const response = await getCustomers();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), JSON.parse(fixture));
  const invalid = await post({ ...details, latitude: 100, email: 'invalid' });
  assert.equal(invalid.status, 400);
  assert.equal(await readFile(file, 'utf8'), fixture);
});
 
test('persists concurrent additions with unique IDs and reloads them from disk', async () => {
  const responses = await Promise.all([
    post(details), post({ ...details, firstName: 'Another' })
  ]);
  assert.deepEqual(responses.map((response) => response.status), [201, 201]);
  const created = await Promise.all(responses.map((response) => response.json()));
  assert.notEqual(created[0].id, created[1].id);
  assert.deepEqual(created[0].orders, []);
  const saved = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(saved.customers.length, JSON.parse(fixture).customers.length + 2);
  for (const customer of created) {
    assert.deepEqual(saved.customers.find((entry) => entry.id === customer.id), customer);
  }
  assert.deepEqual(await (await getCustomers()).json(), saved);
});
 
test('persists edits in place while preserving customer IDs, orders and other customers', async () => {
  const before = JSON.parse(await readFile(file, 'utf8'));
  const original = before.customers[0];
  const response = await put(original.id, {
    ...details, firstName: 'Edited',
    id: 'replacement-id', orders: []
  });
  assert.equal(response.status, 200);
  const edited = await response.json();
  assert.equal(edited.id, original.id);
  assert.equal(edited.firstName, 'Edited');
  assert.deepEqual(edited.orders, original.orders);
  const saved = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(saved.customers.length, before.customers.length);
  assert.deepEqual(saved.customers[0], edited);
  assert.deepEqual(saved.customers.slice(1), before.customers.slice(1));
  assert.deepEqual(await (await getCustomers()).json(), saved);
});
 
test('rejects invalid edits and unknown customer IDs without modifying the JSON', async () => {
  const before = await readFile(file, 'utf8');
  const id = JSON.parse(before).customers[0].id;
  assert.equal((await put(id, { ...details, firstName: '   ' })).status, 400);
  assert.equal((await put('not-found', details)).status, 404);
  assert.equal(await readFile(file, 'utf8'), before);
});
 
test('persists deletion of one customer and their nested orders without changing other records', async () => {
  const before = JSON.parse(await readFile(file, 'utf8'));
  const customer = before.customers[0];
  const response = await fetch(`${url}/${encodeURIComponent(customer.id)}`, {
    method: 'DELETE', headers: { Cookie: cookie }
  });
  assert.equal(response.status, 204);
  const expected = { customers: before.customers.slice(1) };
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), expected);
  assert.deepEqual(await (await getCustomers()).json(), expected);
  assert.equal((await fetch(`${url}/${encodeURIComponent(customer.id)}`, {
    method: 'DELETE', headers: { Cookie: cookie }
  })).status, 404);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), expected);
});
 
test('reports corrupt JSON and never overwrites it with a success-shaped fallback', async () => {
  await writeFile(file, '{invalid', 'utf8');
  try {
    assert.equal((await getCustomers()).status, 500);
    assert.equal((await post(details)).status, 500);
    assert.equal((await put('C001', details)).status, 500);
    assert.equal((await fetch(`${url}/C001`, {
      method: 'DELETE', headers: { Cookie: cookie }
    })).status, 500);
    assert.equal(await readFile(file, 'utf8'), '{invalid');
  } finally {
    await writeFile(file, fixture, 'utf8');
  }
});
 