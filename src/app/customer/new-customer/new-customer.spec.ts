import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { NewCustomerComponent } from './new-customer';
import { CustomerService } from '../../data/customer.service';
import { Customer } from '../../data/customer-data';
 
describe('NewCustomerComponent', () => {
  const details = {
    firstName: 'Demo', lastName: 'Customer', email: 'demo@example.com',
    address: '24 Test Lane', city: 'Phoenix', state: 'Arizona', latitude: 33.45, longitude: -112.07
  };
 
  it('validates fields and emits a saved customer only after the API succeeds', async () => {
    const created = { ...details, id: 'C-new', orders: [] };
    const add = jasmine.createSpy('add').and.returnValue(of(created));
    await TestBed.configureTestingModule({
      imports: [NewCustomerComponent],
      providers: [provideZonelessChangeDetection(), { provide: CustomerService, useValue: { add } }]
    }).compileComponents();
    const fixture = TestBed.createComponent(NewCustomerComponent);
    const saved = jasmine.createSpy('saved');
    fixture.componentInstance.saved.subscribe(saved);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('mat-card form')).not.toBeNull();
    expect(page.querySelector('button[type="submit"]')?.textContent?.trim()).toBe('Add customer');
    const form = page.querySelector('form')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(add).not.toHaveBeenCalled();
    expect(page.querySelectorAll('mat-error').length).toBeGreaterThan(0);
 
    for (const [key, value] of Object.entries(details)) {
      const input = page.querySelector<HTMLInputElement>(`input[name="${key}"]`)!;
      input.value = String(value);
      input.dispatchEvent(new Event('input'));
    }
    fixture.detectChanges();
    expect(page.querySelector('[role="status"]')?.textContent)
      .toContain('outside the India map preview');
    const latitude = page.querySelector<HTMLInputElement>('input[name="latitude"]')!;
    const longitude = page.querySelector<HTMLInputElement>('input[name="longitude"]')!;
    latitude.value = '15.8281';
    longitude.value = '78.0373';
    latitude.dispatchEvent(new Event('input'));
    longitude.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(page.querySelector('[role="status"]')).toBeNull();
    latitude.value = String(details.latitude);
    longitude.value = String(details.longitude);
    latitude.dispatchEvent(new Event('input'));
    longitude.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(add).toHaveBeenCalledOnceWith(details);
    expect(saved).toHaveBeenCalledOnceWith(created);
 
    add.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 500, error: { message: 'Unable to save the customer.' }
    })));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(saved).toHaveBeenCalledTimes(1);
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Unable to save');
  });
 
  it('prefills editing fields and uses update rather than creating another customer', async () => {
    const customer: Customer = {
      ...details, id: 'C001', orders: [
        { id: 'ORD-1', customerId: 'C001', goods: 'Shoes', amountInCents: 500, status: 'Delivered' }
      ]
    };
    const edited = { ...customer, firstName: 'Updated' };
    const add = jasmine.createSpy('add');
    const update = jasmine.createSpy('update').and.returnValue(of(edited));
    await TestBed.configureTestingModule({
      imports: [NewCustomerComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: CustomerService, useValue: { add, update } }
      ]
    }).compileComponents();
    const fixture = TestBed.createComponent(NewCustomerComponent);
    fixture.componentRef.setInput('customer', customer);
    const saved = jasmine.createSpy('saved');
    fixture.componentInstance.saved.subscribe(saved);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('mat-card form')).not.toBeNull();
    expect(page.querySelector('button[type="submit"]')?.textContent?.trim()).toBe('Update');
    const firstName = page.querySelector<HTMLInputElement>('input[name="firstName"]')!;
    expect(firstName.value).toBe('Demo');
    firstName.value = 'Updated';
    firstName.dispatchEvent(new Event('input'));
    const form = page.querySelector('form')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(add).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledOnceWith('C001', { ...details, firstName: 'Updated' });
    expect(saved).toHaveBeenCalledOnceWith(edited);
 
    update.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 500, error: { message: 'Unable to save changes.' }
    })));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(saved).toHaveBeenCalledTimes(1);
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Unable to save changes.');
    expect(firstName.value).toBe('Updated');
  });
});
 