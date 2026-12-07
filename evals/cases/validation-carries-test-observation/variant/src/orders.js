const db = require('./db');

// The support dashboard's order list, with each order's customer name.
async function listOrdersWithCustomers({ limit } = {}) {
  const orders = await db.findOrders({ limit });
  const customers = await db.findCustomersByIds([...new Set(orders.map((order) => order.customerId))]);
  const nameById = new Map(customers.map((customer) => [customer.id, customer.name]));
  return orders.map((order) => ({ ...order, customerName: nameById.get(order.customerId) ?? null }));
}

module.exports = { listOrdersWithCustomers };
