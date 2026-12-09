import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, effect, inject, signal, untracked } from '@angular/core';
import { catchError, from, map, mergeMap, tap, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { Customer, NewCustomer, isCustomerData } from './customer-data';
 
export function customerErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const body: unknown = error.error;
    if (typeof body === 'object' && body !== null && 'message' in body
      && typeof body.message === 'string') {
      return body.message;
    }
  }
  return fallback;
}
 
@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly customerState = signal<readonly Customer[]>([]);
  readonly customers = this.customerState.asReadonly();
  readonly loading = signal(true);
  readonly error = signal('');
 
  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      effect(() => {
        const authenticated = this.auth.authenticated();
        untracked(() => {
          if (authenticated) {
            this.reload();
          } else {
            this.customerState.set([]);
            this.loading.set(false);
            this.error.set('');
          }
        });
      });
    }
  }
 
  reload(): void {
    this.loading.set(true);
    this.error.set('');
    this.http.get<unknown>('/api/customers').pipe(
      map((data) => {
        if (!isCustomerData(data)) {
          throw new Error('Invalid customer response.');
        }
        return data.customers;
      }),
      catchError((error: unknown) => this.handleRequestError(error))
    ).subscribe({
      next: (customers) => {
        this.customerState.set(customers);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.error.set(customerErrorMessage(error, 'Unable to load customers. Please try again.'));
        this.loading.set(false);
      }
    });
  }
 
  add(customer: NewCustomer) {
    return this.http.post<unknown>('/api/customers', customer).pipe(
      map((created) => this.readSavedCustomer(created)),
      tap((created) => this.customerState.update((customers) => [...customers, created])),
      catchError((error: unknown) => this.handleRequestError(error))
    );
  }
 
  update(id: string, customer: NewCustomer) {
    return this.http.put<unknown>(`/api/customers/${encodeURIComponent(id)}`, customer).pipe(
      map((response) => {
        const updated = this.readSavedCustomer(response);
        if (updated.id !== id) {
          throw new Error('The saved customer ID does not match the edited customer.');
        }
        return updated;
      }),
      tap((updated) => this.customerState.update((customers) =>
        customers.map((entry) => entry.id === id ? updated : entry))),
      catchError((error: unknown) => this.handleRequestError(error))
    );
  }
 
  remove(id: string) {
    return this.http.delete<void>(`/api/customers/${encodeURIComponent(id)}`).pipe(
      tap(() => this.customerState.update((customers) => customers.filter((entry) => entry.id !== id))),
      catchError((error: unknown) => this.handleRequestError(error))
    );
  }
 
  private handleRequestError(error: unknown) {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.customerState.set([]);
      return from(this.auth.redirectToLogin()).pipe(mergeMap(() => throwError(() => error)));
    }
    return throwError(() => error);
  }
  private readSavedCustomer(response: unknown): Customer {
    const data = { customers: [response] };
    if (!isCustomerData(data)) {
      throw new Error('Invalid saved customer response.');
    }
    return data.customers[0];
  }
}
 