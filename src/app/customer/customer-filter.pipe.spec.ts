import { isCustomerData } from '../data/customer-data';
import data from '../../../data/customers.json';
import { CustomerFilterPipe } from './customer-filter.pipe';
 
describe('CustomerFilterPipe', () => {
  it('matches trimmed text across customer details without changing the source', () => {
    if (!isCustomerData(data)) {
      throw new Error('Invalid customer fixture.');
    }
    const pipe = new CustomerFilterPipe();
    const originalCount = data.customers.length;
    expect(pipe.transform(data.customers, '  TED  ').map((customer) => customer.id)).toEqual(['C001']);
    expect(pipe.transform(data.customers, 'maharashtra').length).toBe(1);
    expect(pipe.transform(data.customers, 'no matching customer')).toEqual([]);
    expect(pipe.transform(data.customers, '   ')).toBe(data.customers);
    expect(data.customers.length).toBe(originalCount);
  });
});
 