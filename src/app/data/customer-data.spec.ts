import CUSTOMER_DATA from '../../../data/customers.json';
import { isCustomerData } from './customer-data';
 
describe('Customer-order relationships', () => {
  it('validates the JSON file and rejects malformed persisted data', () => {
    expect(isCustomerData(CUSTOMER_DATA)).toBeTrue();
    const customer = CUSTOMER_DATA.customers[0];
    expect(isCustomerData({ customers: [{ ...customer, latitude: 200 }] })).toBeFalse();
    expect(isCustomerData({ customers: [{ ...customer, orders: [
      { ...customer.orders[0], customerId: 'another-customer' }
    ] }] })).toBeFalse();
  });
  it('gives every nested order a unique ID and the ID of its owning customer', () => {
    const orders = CUSTOMER_DATA.customers.flatMap((customer) => {
      for (const order of customer.orders) {
        expect(order.customerId).toBe(customer.id);
      }
      return customer.orders;
    });
 
    expect(new Set(orders.map((order) => order.id)).size).toBe(orders.length);
  });
});
