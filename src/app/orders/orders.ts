import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { orderTotalInCents } from '../data/customer-data';
import { CustomerService } from '../data/customer.service';
 
@Component({
  selector: 'app-orders',
  imports: [CurrencyPipe, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './orders.html',
  styleUrl: './orders.scss'
})
export class OrdersComponent {
  protected readonly store = inject(CustomerService);
  readonly customerId = input<string>();
  protected readonly customers = computed(() => {
    const id = this.customerId();
    return id === undefined
      ? this.store.customers()
      : this.store.customers().filter((customer) => customer.id === id);
  });
  protected readonly orderTotalInCents = orderTotalInCents;
}
 