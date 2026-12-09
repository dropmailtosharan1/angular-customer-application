import { CurrencyPipe, SlicePipe } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect,
  computed, inject, signal, viewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatCardModule } from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { CustomerService, customerErrorMessage } from '../data/customer.service';
import { AuthService } from '../data/auth.service';
import { finalize } from 'rxjs';
import { NewCustomerComponent } from './new-customer/new-customer';
import { CustomerFilterPipe } from './customer-filter.pipe';
import { Customer, orderTotalInCents } from '../data/customer-data';
import { mapPosition } from './india-map';
 
@Component({
  selector: 'app-customer',
  imports: [
    CurrencyPipe, SlicePipe, MatButtonModule, MatCardModule, MatFormFieldModule, MatInputModule,
    MatPaginatorModule, MatTableModule, RouterLink, CustomerFilterPipe, NewCustomerComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './customer.html',
  styleUrl: './customer.scss'
})
export class CustomerComponent {
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly customerFilter = new CustomerFilterPipe();
  private readonly deleteConfirmation = viewChild(
    'deleteConfirmation', { read: ElementRef<HTMLElement> }
  );
  protected readonly store = inject(CustomerService);
  protected readonly columns = [
    'avatar', 'firstName', 'lastName', 'address', 'city', 'state', 'total', 'view', 'actions'
  ];
  protected readonly pageSize = 5;
  protected readonly pageIndex = signal(0);
  protected readonly filter = signal('');
  protected readonly view = signal<'card' | 'list' | 'map'>('card');
  protected readonly editor = signal<{ readonly customer: Customer | null } | null>(null);
  protected readonly message = signal('');
  protected readonly actionError = signal('');
  protected readonly checkingAccess = signal(false);
  protected readonly pendingDelete = signal<Customer | null>(null);
  protected readonly deleting = signal(false);
  protected readonly pageStart = computed(() => this.pageIndex() * this.pageSize);
  protected readonly pageEnd = computed(() => this.pageStart() + this.pageSize);
  protected readonly orderTotalInCents = orderTotalInCents;
  protected readonly mapPosition = mapPosition;
 
  constructor() {
    afterRenderEffect(() => this.deleteConfirmation()?.nativeElement.focus());
  }
 
  protected selectView(view: 'card' | 'list' | 'map'): void {
    this.editor.set(null);
    this.pendingDelete.set(null);
    this.view.set(view);
  }
 
  protected toggleNewCustomer(): void {
    this.withAuthentication(() => {
      this.pendingDelete.set(null);
      this.editor.set(this.editor()?.customer === null ? null : { customer: null });
      this.message.set('');
    });
  }
 
  protected editCustomer(customer: Customer): void {
    this.withAuthentication(() => {
      this.pendingDelete.set(null);
      this.editor.set({ customer });
      this.message.set('');
    });
  }
 
  protected requestDelete(customer: Customer): void {
    this.withAuthentication(() => {
      this.editor.set(null);
      this.pendingDelete.set(customer);
      this.message.set('');
    });
  }
 
  protected deleteCustomer(): void {
    const customer = this.pendingDelete();
    if (!customer || this.deleting()) {
      return;
    }
    this.deleting.set(true);
    this.actionError.set('');
    this.store.remove(customer.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.deleting.set(false))
    ).subscribe({
      next: () => {
        this.pendingDelete.set(null);
        const count = this.customerFilter.transform(this.store.customers(), this.filter()).length;
        this.pageIndex.update((page) => Math.min(page, Math.max(0, Math.ceil(count / this.pageSize) - 1)));
        this.message.set(`${customer.firstName} ${customer.lastName} was deleted from the customer JSON file.`);
      },
      error: (error: unknown) => this.actionError.set(
        customerErrorMessage(error, 'Unable to delete the customer. Please try again.')
      )
    });
  }
 
  private withAuthentication(action: () => void): void {
    if (this.checkingAccess() || this.deleting()) {
      return;
    }
    this.checkingAccess.set(true);
    this.actionError.set('');
    this.auth.checkSession().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.checkingAccess.set(false))
    ).subscribe({
      next: (authenticated) => {
        if (authenticated) {
          action();
        } else {
          void this.auth.redirectToLogin().catch((error: unknown) => {
            console.error('Unable to redirect to login:', error);
            this.actionError.set('Unable to open the login page. Please try again.');
          });
        }
      },
      error: (error: unknown) => this.actionError.set(
        customerErrorMessage(error, 'Unable to check your session. Please try again.')
      )
    });
  }
 
  protected applyFilter(value: string): void {
    this.filter.set(value);
    this.changePage(0);
  }
 
  protected changePage(index: number): void {
    this.pageIndex.set(index);
  }
 
  protected customerSaved(customer: Customer): void {
    const edited = !!this.editor()?.customer;
    this.editor.set(null);
    this.filter.set('');
    const index = this.store.customers().findIndex((entry) => entry.id === customer.id);
    this.pageIndex.set(Math.floor(index / this.pageSize));
    this.message.set(
      `${customer.firstName} ${customer.lastName} was ${edited ? 'updated in' : 'saved to'} the customer JSON file.`
    );
  }
}
 