import { Pipe, PipeTransform } from '@angular/core';
import { Customer } from '../data/customer-data';
 
@Pipe({ name: 'customerFilter' })
export class CustomerFilterPipe implements PipeTransform {
  transform(customers: readonly Customer[], text: string): readonly Customer[] {
    const query = text.trim().toLowerCase();
    return query
      ? customers.filter((customer) =>
        `${customer.firstName} ${customer.lastName} ${customer.email} ${customer.address} ${customer.city} ${customer.state}`
          .toLowerCase().includes(query))
      : customers;
  }
}
 