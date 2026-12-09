import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerComponent } from './customer';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { CustomerService } from '../data/customer.service';
import CUSTOMER_DATA from '../../../data/customers.json';
import { AuthService } from '../data/auth.service';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { NewCustomer } from '../data/customer-data';
 
const firstCustomer = CUSTOMER_DATA.customers[0];
const firstCustomerName = `${firstCustomer.firstName} ${firstCustomer.lastName}`;
 
describe('CustomerComponent', () => {
  let fixture: ComponentFixture<CustomerComponent>;
  let page: HTMLElement;
  const checkSession = jasmine.createSpy('checkSession');
 
  beforeEach(async () => {
    checkSession.and.returnValue(of(true));
    await TestBed.configureTestingModule({
      imports: [CustomerComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: AuthService,
          useValue: {
            checkSession,
            redirectToLogin: () => TestBed.inject(Router).navigate(
              ['/login'], { queryParams: { returnUrl: '/customers' } }
            )
          }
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
    fixture = TestBed.createComponent(CustomerComponent);
    fixture.detectChanges();
    page = fixture.nativeElement;
    page.querySelectorAll<HTMLButtonElement>('.view-controls button')[1].click();
    fixture.detectChanges();
  });
 
  it('separates order links from edit and delete under the View and Action headers', () => {
    const headers = Array.from(page.querySelectorAll('th'), (header) => header.textContent?.trim());
    expect(headers.slice(-3)).toEqual(['Order Total', 'View', 'Action']);
    const row = page.querySelector('tbody tr')!;
    const view = row.querySelector('.mat-column-view')!;
    const actions = row.querySelector('.mat-column-actions')!;
    expect(view.querySelector('a')?.getAttribute('href')).toBe(`/orders?customerId=${firstCustomer.id}`);
    expect(view.querySelector('button')).toBeNull();
    expect(Array.from(actions.querySelectorAll('button'), (button) => button.textContent?.trim()))
      .toEqual(['Edit', 'Delete']);
    expect(actions.querySelector('a')).toBeNull();
  });
 
  for (const address of [
    '123 Long Address Road '.repeat(8),
    'LongAddressWithoutSpaces'.repeat(8)
  ]) {
    it('wraps long addresses without overflowing the list at desktop width', async () => {
      const store = TestBed.inject(CustomerService);
      Object.defineProperty(store, 'customers', {
        value: signal([{ ...firstCustomer, address }])
      });
      page.style.width = '1100px';
      page.querySelectorAll<HTMLButtonElement>('.view-controls button')[0].click();
      fixture.detectChanges();
      page.querySelectorAll<HTMLButtonElement>('.view-controls button')[1].click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
 
      const container = page.querySelector<HTMLElement>('.table-container')!;
      const cell = page.querySelector<HTMLElement>('td.mat-column-address')!;
      expect(cell.textContent?.trim()).toBe(address.trim());
      expect(getComputedStyle(cell).whiteSpace).toBe('normal');
      expect(cell.clientHeight).toBeGreaterThan(60);
      expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth);
    });
  }
 
  for (const action of ['add', 'edit', 'delete']) {
    it(`redirects an anonymous ${action} action to login without opening an editor or deleting`, async () => {
      const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      checkSession.and.returnValue(of(false));
      if (action === 'add') {
        page.querySelectorAll<HTMLButtonElement>('.view-controls button')[3].click();
      } else {
        await click(`${action === 'edit' ? 'Edit' : 'Delete'} ${firstCustomerName}`);
      }
      await fixture.whenStable();
      expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/customers' } });
      expect(page.querySelector('app-new-customer, .delete-confirmation')).toBeNull();
    });
  }
 
  it('confirms deletion, keeps data on failure, and moves back when the last page becomes empty', async () => {
    const store = TestBed.inject(CustomerService);
    const subset = CUSTOMER_DATA.customers.slice(0, 6);
    const customers = signal(subset);
    Object.defineProperty(store, 'customers', { value: customers });
    const remove = jasmine.createSpy('remove').and.callFake((id: string) => {
      customers.update((entries) => entries.filter((entry) => entry.id !== id));
      return of(undefined);
    });
    Object.defineProperty(store, 'remove', { value: remove });
    fixture.detectChanges();
    await click('Next page');
    const last = subset[5];
    await click(`Delete ${last.firstName} ${last.lastName}`);
    expect(remove).not.toHaveBeenCalled();
    page.querySelector<HTMLButtonElement>('.delete-confirmation button:last-child')!.click();
    fixture.detectChanges();
    expect(remove).not.toHaveBeenCalled();
    await click(`Delete ${last.firstName} ${last.lastName}`);
    remove.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 500, error: { message: 'Deletion failed.' }
    })));
    page.querySelector<HTMLButtonElement>('.delete-confirmation button')!.click();
    fixture.detectChanges();
    expect(customers().length).toBe(6);
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Deletion failed.');
    remove.and.callFake((id: string) => {
      customers.update((entries) => entries.filter((entry) => entry.id !== id));
      return of(undefined);
    });
    page.querySelector<HTMLButtonElement>('.delete-confirmation button')!.click();
    fixture.detectChanges();
    expect(page.querySelector('.delete-confirmation')).toBeNull();
    expect(page.querySelectorAll('tbody tr').length).toBe(5);
    expect(page.querySelector('tbody tr')?.textContent).toContain(firstCustomer.firstName);
    expect(page.querySelector('[role="status"]')?.textContent).toContain('was deleted');
  });
 
  async function click(label: string): Promise<void> {
    const button = page.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
    expect(button).not.toBeNull();
    button!.click();
    fixture.detectChanges();
    await fixture.whenStable();
  }
 
  it('limits pages to five customers, including the partial last page', async () => {
    expect(page.querySelectorAll('tbody tr').length).toBe(5);
    expect(page.querySelector('tbody tr')?.textContent).toContain(firstCustomer.firstName);
    expect(page.querySelector('tbody tr')?.textContent).toContain('\u20b9207.98');
    await click('Next page');
    expect(page.querySelectorAll('tbody tr').length).toBe(5);
    expect(page.querySelector('tbody tr')?.textContent).toContain('Taylor');
    await click('Last page');
    const lastPageSize = (CUSTOMER_DATA.customers.length - 1) % 5 + 1;
    expect(page.querySelectorAll('tbody tr').length).toBe(lastPageSize);
    expect(page.querySelector('button[aria-label="Next page"]')?.getAttribute('aria-disabled'))
      .toBe('true');
    await click('Next page');
    expect(page.querySelectorAll('tbody tr').length).toBe(lastPageSize);
    await click('Previous page');
    expect(page.querySelectorAll('tbody tr').length).toBe(5);
  });
 
  it('resets pagination when filtering and handles no matches', async () => {
    await click('Next page');
    const filter = page.querySelector<HTMLInputElement>('input')!;
    filter.value = 'Michelle';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(page.querySelectorAll('tbody tr').length).toBe(1);
    expect(page.querySelector('tbody tr')?.textContent).toContain('Michelle');
    expect(page.querySelector('button[aria-label="Previous page"]')?.getAttribute('aria-disabled'))
      .toBe('true');
 
    filter.value = 'no such customer';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(page.textContent).toContain('No customers match your filter.');
    expect(page.querySelector('.empty-message')?.getAttribute('colspan'))
      .toBe(String(page.querySelectorAll('th').length));
  });
 
  it('opens the selected customer on the Orders route instead of inline', async () => {
    const harness = await RouterTestingHarness.create('/customers');
    harness.routeNativeElement!
      .querySelector<HTMLAnchorElement>(`a[aria-label="View orders for ${firstCustomerName}"]`)!.click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    const orders = harness.routeNativeElement!;
    expect(orders.querySelector('h1')?.textContent).toContain('Orders');
    expect(orders.querySelector('h2')?.textContent).toBe(firstCustomerName);
    expect(orders.textContent).toContain('Basketball');
    expect(orders.textContent).not.toContain('Michelle Thompson');
  });
 
  it('applies the same filter and page size to cards and the India map markers', async () => {
    page.querySelectorAll<HTMLButtonElement>('.view-controls button')[0].click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.customer-card').length).toBe(5);
    const filter = page.querySelector<HTMLInputElement>('input')!;
    filter.value = firstCustomer.firstName.toLowerCase();
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(page.querySelectorAll('.customer-card').length).toBe(1);
    expect(page.querySelector('.customer-card')?.textContent).toContain(firstCustomerName);
 
    page.querySelectorAll<HTMLButtonElement>('.view-controls button')[2].click();
    fixture.detectChanges();
    expect(page.querySelector('.customer-map')?.getAttribute('aria-label'))
      .toBe('Map of India with customer location markers');
    expect(page.querySelector('.map-land')).not.toBeNull();
    expect(page.querySelectorAll('.customer-map a').length).toBe(1);
    expect(page.querySelector('.customer-map a')?.getAttribute('href'))
      .toBe('/orders?customerId=C001');
    expect(page.querySelectorAll('.map-locations li').length).toBe(1);
  });
 
  it('shows a newly saved customer on the correct map page at the entered coordinates', async () => {
    const store = TestBed.inject(CustomerService);
    const customers = signal(CUSTOMER_DATA.customers.slice(0, 5));
    Object.defineProperty(store, 'customers', { value: customers });
    const add = jasmine.createSpy('add').and.callFake((details: NewCustomer) => {
      const customer = { ...details, id: 'C-new', orders: [] };
      customers.update((entries) => [...entries, customer]);
      return of(customer);
    });
    Object.defineProperty(store, 'add', { value: add });
    page.querySelectorAll<HTMLButtonElement>('.view-controls button')[2].click();
    fixture.detectChanges();
    page.querySelectorAll<HTMLButtonElement>('.view-controls button')[3].click();
    fixture.detectChanges();
    const details = {
      firstName: 'Map', lastName: 'Customer', email: 'map@example.com',
      address: 'Test address', city: 'Kurnool', state: 'Andhra Pradesh',
      latitude: 15.8281, longitude: 78.0373
    };
    for (const [key, value] of Object.entries(details)) {
      const input = page.querySelector<HTMLInputElement>(`app-new-customer input[name="${key}"]`)!;
      input.value = String(value);
      input.dispatchEvent(new Event('input'));
    }
    page.querySelector('app-new-customer form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
 
    expect(add).toHaveBeenCalledOnceWith(details);
    expect(page.querySelectorAll('.map-locations li').length).toBe(1);
    expect(page.querySelector('.map-locations li')?.textContent).toContain('Map Customer');
    const marker = page.querySelector('.customer-map a')!;
    expect(marker.getAttribute('href')).toBe('/orders?customerId=C-new');
    expect(marker.querySelector('text')?.textContent?.trim()).toBe('1');
    const coordinates = marker.getAttribute('transform')!.match(/translate\(([^,]+),([^)]+)\)/)!;
    expect(Number(coordinates[1])).toBeCloseTo(220.746, 2);
    expect(Number(coordinates[2])).toBeCloseTo(417.005, 2);
  });
 
  it('keeps customers outside the India preview listed without a misleading marker', () => {
    const store = TestBed.inject(CustomerService);
    const customers = signal([{ ...firstCustomer, latitude: 22.46, longitude: 64.53 }]);
    Object.defineProperty(store, 'customers', { value: customers });
    page.querySelectorAll<HTMLButtonElement>('.view-controls button')[2].click();
    fixture.detectChanges();
    expect(page.querySelector('.customer-map a')).toBeNull();
    expect(page.querySelector('.map-locations li')?.textContent)
      .toContain('coordinates outside the India map preview');
  });
 
  it('opens the selected card in an exclusive prefilled edit form and cancels without changing data', async () => {
    page.querySelectorAll<HTMLButtonElement>('.view-controls button')[0].click();
    fixture.detectChanges();
    expect(page.querySelectorAll('.card-heading .edit-customer').length).toBe(5);
    await click(`Edit ${firstCustomerName}`);
    expect(page.querySelector('app-new-customer h2')?.textContent).toBe('Edit Customer');
    const firstName = page.querySelector<HTMLInputElement>('input[name="firstName"]')!;
    expect(firstName.value).toBe(firstCustomer.firstName);
    expect(page.querySelector<HTMLInputElement>('input[name="email"]')?.value).toBe(firstCustomer.email);
    expect(page.querySelector('.customer-cards, .table-container, .customer-map, mat-paginator')).toBeNull();
    firstName.value = 'Unsaved name';
    firstName.dispatchEvent(new Event('input'));
    page.querySelector<HTMLButtonElement>('app-new-customer button[type="button"]')!.click();
    fixture.detectChanges();
    expect(page.querySelector('app-new-customer')).toBeNull();
    expect(page.querySelector('.customer-card h2')?.textContent).toBe(firstCustomerName);
  });
 
  it('clears edit fields when switching to New Customer and dismisses editing on view changes', async () => {
    const buttons = page.querySelectorAll<HTMLButtonElement>('.view-controls button');
    buttons[0].click();
    fixture.detectChanges();
    await click(`Edit ${firstCustomerName}`);
    buttons[3].click();
    fixture.detectChanges();
    expect(page.querySelector('app-new-customer h2')?.textContent).toBe('New Customer');
    expect(page.querySelector<HTMLInputElement>('input[name="firstName"]')?.value).toBe('');
    buttons[0].click();
    fixture.detectChanges();
    await click(`Edit ${firstCustomerName}`);
    buttons[2].click();
    fixture.detectChanges();
    expect(page.querySelector('app-new-customer')).toBeNull();
    expect(page.querySelector('.customer-map')).not.toBeNull();
  });
 
  for (const [index, selector] of [
    [0, '.customer-cards'],
    [1, '.table-container'],
    [2, '.customer-map']
  ] as const) {
    it(`shows New Customer separately and dismisses it when selecting view ${index}`, () => {
      const buttons = page.querySelectorAll<HTMLButtonElement>('.view-controls button');
      buttons[index].click();
      fixture.detectChanges();
      expect(page.querySelector(selector)).not.toBeNull();
 
      buttons[3].click();
      fixture.detectChanges();
      expect(page.querySelector('app-new-customer')).not.toBeNull();
      expect(page.querySelector('.customer-cards, .table-container, .customer-map')).toBeNull();
      expect(page.querySelector('mat-paginator')).toBeNull();
      expect(page.querySelector('.list-tools input')).toBeNull();
      expect(buttons[index].getAttribute('aria-pressed')).toBe('false');
      expect(buttons[3].classList.contains('selected')).toBeTrue();
 
      buttons[index].click();
      fixture.detectChanges();
      expect(page.querySelector('app-new-customer')).toBeNull();
      expect(page.querySelector(selector)).not.toBeNull();
      expect(page.querySelector('mat-paginator')).not.toBeNull();
      expect(buttons[index].getAttribute('aria-pressed')).toBe('true');
      expect(buttons[3].classList.contains('selected')).toBeFalse();
      expect(buttons[3].getAttribute('aria-expanded')).toBe('false');
    });
  }
 
  it('restores the previous view, filter and page after cancelling New Customer', async () => {
    const filter = page.querySelector<HTMLInputElement>('.list-tools input')!;
    filter.value = 'a';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await click('Next page');
    const previousRows = page.querySelector('tbody')?.textContent;
    page.querySelectorAll<HTMLButtonElement>('.view-controls button')[3].click();
    fixture.detectChanges();
    page.querySelector<HTMLButtonElement>('app-new-customer button[type="button"]')!.click();
    fixture.detectChanges();
 
    expect(page.querySelector('app-new-customer')).toBeNull();
    expect(page.querySelector<HTMLInputElement>('.list-tools input')?.value).toBe('a');
    expect(page.querySelector('tbody')?.textContent).toBe(previousRows);
    expect(page.querySelectorAll('.view-controls button')[1].getAttribute('aria-pressed'))
      .toBe('true');
  });
});
 