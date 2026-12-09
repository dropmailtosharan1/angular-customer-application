import { Component, inject, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CustomerService } from './customer.service';
import data from '../../../data/customers.json';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
 
@Component({ template: '' })
class CustomerStoreHost {
  readonly store = inject(CustomerService);
}
 
describe('CustomerService', () => {
  let store: CustomerService;
  let http: HttpTestingController;
  const authenticated = signal(true);
 
  beforeEach(() => {
    authenticated.set(true);
    TestBed.configureTestingModule({
      imports: [CustomerStoreHost],
      providers: [
        provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            authenticated,
            redirectToLogin: () => {
              authenticated.set(false);
              return TestBed.inject(Router).navigate(['/login'], {
                queryParams: { returnUrl: '/customers' }
              });
            }
          }
        }
      ]
    });
    const fixture = TestBed.createComponent(CustomerStoreHost);
    store = fixture.componentInstance.store;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });
 
  afterEach(() => http.verify());
 
  it('loads the JSON-backed API and updates shared state only after saving succeeds', () => {
    http.expectOne('/api/customers').flush(data);
    expect(store.customers().length).toBe(data.customers.length);
    const created = { ...data.customers[0], id: 'C-new', orders: [] };
    store.add(created).subscribe();
    expect(store.customers().length).toBe(data.customers.length);
    const request = http.expectOne('/api/customers');
    expect(request.request.method).toBe('POST');
    request.flush(created);
    expect(store.customers().at(-1)?.id).toBe('C-new');
  });
 
  it('surfaces load errors and supports retrying without substituting mock data', () => {
    http.expectOne('/api/customers').flush(
      { message: 'Data file unavailable.' }, { status: 500, statusText: 'Server Error' }
    );
    expect(store.error()).toBe('Data file unavailable.');
    expect(store.loading()).toBeFalse();
    store.reload();
    http.expectOne('/api/customers').flush(data);
    expect(store.error()).toBe('');
    expect(store.customers().length).toBe(data.customers.length);
  });
 
  it('replaces an edited customer in place only after the update succeeds', () => {
    http.expectOne('/api/customers').flush(data);
    const original = store.customers()[0];
    const edited = { ...original, firstName: 'Updated' };
    store.update(edited.id, edited).subscribe();
    expect(store.customers()[0].firstName).toBe(original.firstName);
    const request = http.expectOne(`/api/customers/${edited.id}`);
    expect(request.request.method).toBe('PUT');
    request.flush(edited);
    expect(store.customers().length).toBe(data.customers.length);
    expect(store.customers()[0].firstName).toBe('Updated');
    expect(store.customers()[0].orders).toEqual(original.orders);
 
    const failed = jasmine.createSpy('failed');
    store.update(edited.id, { ...edited, firstName: 'Not saved' }).subscribe({ error: failed });
    http.expectOne(`/api/customers/${edited.id}`).flush(
      { message: 'Unable to save changes.' }, { status: 500, statusText: 'Server Error' }
    );
    expect(failed).toHaveBeenCalled();
    expect(store.customers()[0].firstName).toBe('Updated');
  });
 
  it('removes a customer only after the delete succeeds and retains state on failure', () => {
    http.expectOne('/api/customers').flush(data);
    const first = store.customers()[0];
    const failed = jasmine.createSpy('failed');
    store.remove(first.id).subscribe({ error: failed });
    const failure = http.expectOne(`/api/customers/${first.id}`);
    expect(failure.request.method).toBe('DELETE');
    failure.flush({ message: 'Unable to delete.' }, { status: 500, statusText: 'Server Error' });
    expect(failed).toHaveBeenCalled();
    expect(store.customers().length).toBe(data.customers.length);
    store.remove(first.id).subscribe();
    expect(store.customers()[0].id).toBe(first.id);
    http.expectOne(`/api/customers/${first.id}`).flush(null, { status: 204, statusText: 'No Content' });
    expect(store.customers().map((entry) => entry.id)).toEqual(data.customers.slice(1).map((entry) => entry.id));
  });
 
  it('redirects an expired write session to login and clears private cached customers', async () => {
    http.expectOne('/api/customers').flush(data);
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    const failed = jasmine.createSpy('failed');
    store.remove('C001').subscribe({ error: failed });
    http.expectOne('/api/customers/C001').flush(
      { message: 'Please log in to manage customers.' }, { status: 401, statusText: 'Unauthorized' }
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/customers' } });
    expect(failed).toHaveBeenCalled();
    expect(store.customers().length).toBe(0);
  });
 
  it('clears cached customers on sign-out and reloads them after signing in again', () => {
    http.expectOne('/api/customers').flush(data);
    authenticated.set(false);
    TestBed.tick();
    expect(store.customers()).toEqual([]);
    authenticated.set(true);
    TestBed.tick();
    http.expectOne('/api/customers').flush(data);
    expect(store.customers().length).toBe(data.customers.length);
  });
 
  it('redirects unauthorized reads to login instead of retaining cached data', async () => {
    http.expectOne('/api/customers').flush(data);
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    store.reload();
    http.expectOne('/api/customers').flush(
      { message: 'Please log in to manage customers.' }, { status: 401, statusText: 'Unauthorized' }
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(store.customers()).toEqual([]);
    expect(navigate).toHaveBeenCalled();
  });
});
 