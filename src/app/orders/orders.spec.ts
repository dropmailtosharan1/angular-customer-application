import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { OrdersComponent } from './orders';
import { routes } from '../app.routes';
import { CustomerService } from '../data/customer.service';
import CUSTOMER_DATA from '../../../data/customers.json';
import { AuthService } from '../data/auth.service';
import { of } from 'rxjs';
 
const firstCustomer = CUSTOMER_DATA.customers[0];
const firstCustomerName = `${firstCustomer.firstName} ${firstCustomer.lastName}`;
 
describe('OrdersComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: AuthService,
          useValue: { authenticated: signal(true), checkSession: () => of(true) }
        },
        {
          provide: CustomerService,
          useValue: {
            customers: signal(CUSTOMER_DATA.customers),
            loading: signal(false),
            error: signal('')
          }
        },
        provideRouter(routes, withComponentInputBinding())
      ]
    }).compileComponents();
  });
 
  it('groups items and calculated totals under each customer name', () => {
    const fixture = TestBed.createComponent(OrdersComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const groups = page.querySelectorAll('.customer-orders');
    expect(groups[0].querySelector('h2')?.textContent).toBe(firstCustomerName);
    expect(groups[0].querySelector('tbody')?.textContent).toContain('Basketball');
    expect(groups[0].querySelector('tbody')?.textContent).toContain('\u20b97.99');
    expect(groups[0].querySelector('tbody')?.textContent).toContain('Shoes');
    expect(groups[0].querySelector('tfoot')?.textContent).toContain('\u20b9207.98');
    expect(groups[1].querySelector('h2')?.textContent).toBe('Michelle Thompson');
    expect(groups[1].querySelector('tbody')?.textContent).toContain('Frisbee');
    expect(groups[1].querySelector('tbody')?.textContent).toContain('Hat');
    expect(groups[1].querySelector('tfoot')?.textContent).toContain('\u20b932.98');
  });
 
  it('restores customer selection from the URL and clears it on the all-orders route', async () => {
    const harness = await RouterTestingHarness.create('/orders?customerId=C002');
    expect(harness.routeNativeElement?.querySelectorAll('.customer-orders').length).toBe(1);
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent).toBe('Michelle Thompson');
    expect(harness.routeNativeElement?.textContent).not.toContain(firstCustomerName);
 
    await harness.navigateByUrl('/orders?customerId=C001');
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent).toBe(firstCustomerName);
 
    await harness.navigateByUrl('/orders');
    expect(harness.routeNativeElement?.textContent).toContain(firstCustomerName);
    expect(harness.routeNativeElement?.textContent).toContain('Michelle Thompson');
  });
 
  it('shows explicit messages for customers without orders and unknown IDs', async () => {
    const harness = await RouterTestingHarness.create('/orders?customerId=C012');
    expect(harness.routeNativeElement?.textContent).toContain('Morgan Hall');
    expect(harness.routeNativeElement?.textContent).toContain('No orders for this customer.');
 
    await harness.navigateByUrl('/orders?customerId=unknown');
    expect(harness.routeNativeElement?.textContent).toContain('Customer not found.');
    expect(harness.routeNativeElement?.querySelector('table')).toBeNull();
  });
});
 