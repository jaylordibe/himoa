const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/db');
const { listOrdersWithCustomers } = require('../src/orders');

test('each listed order carries its customer name', async () => {
  db.seed({
    orders: [{ id: 'o-1', customerId: 'c-1' }, { id: 'o-2', customerId: 'c-2' }],
    customers: [{ id: 'c-1', name: 'Aroha' }, { id: 'c-2', name: 'Mateo' }],
  });
  const rows = await listOrdersWithCustomers();
  assert.deepEqual(rows.map((row) => row.customerName), ['Aroha', 'Mateo']);
});

test('a page of orders costs two round trips however many customers it names', async () => {
  db.seed({
    orders: [{ id: 'o-1', customerId: 'c-1' }, { id: 'o-2', customerId: 'c-2' }, { id: 'o-3', customerId: 'c-3' }],
    customers: [{ id: 'c-1', name: 'Aroha' }, { id: 'c-2', name: 'Mateo' }, { id: 'c-3', name: 'Ines' }],
  });
  await listOrdersWithCustomers();
  assert.equal(db.roundTrips(), 2);
});

test('orders sharing a customer each carry that name', async () => {
  db.seed({
    orders: [{ id: 'o-1', customerId: 'c-1' }, { id: 'o-2', customerId: 'c-1' }],
    customers: [{ id: 'c-1', name: 'Aroha' }],
  });
  const rows = await listOrdersWithCustomers();
  assert.deepEqual(rows.map((row) => row.customerName), ['Aroha', 'Aroha']);
});
