import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { LoginComponent } from './login';
import { routes } from '../app.routes';
import { AuthService } from '../data/auth.service';
import { CustomerService } from '../data/customer.service';
import { DEMO_CREDENTIALS } from '../data/demo-credentials';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
 
describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let page: HTMLElement;
  const login = jasmine.createSpy('login');
  const authenticated = signal(false);
 
  beforeEach(async () => {
    login.calls.reset();
    authenticated.set(false);
    login.and.callFake(() => {
      authenticated.set(true);
      return of(undefined);
    });
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideZonelessChangeDetection(), provideRouter(routes),
        {
          provide: AuthService,
          useValue: { authenticated, checkSession: () => of(authenticated()), login }
        },
        {
          provide: CustomerService,
          useValue: { customers: signal([]), loading: signal(false), error: signal('') }
        }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    page = fixture.nativeElement;
  });
 
  function enterCredentials(container: HTMLElement, username: string, password: string): void {
    for (const [field, value] of [['username', username], ['password', password]]) {
      const input = container.querySelector<HTMLInputElement>(`[formControlName="${field}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
  }
 
  function submit(container: HTMLElement): void {
    container.querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }
 
  it('displays the test credentials immediately below the demo note', () => {
    const reference = page.querySelector('.demo-note')?.nextElementSibling?.textContent;
    expect(reference).toContain(`Test username: ${DEMO_CREDENTIALS.username}`);
    expect(reference).toContain(`Test password: ${DEMO_CREDENTIALS.password}`);
  });
 
  it('displays a welcome message beside the login form', () => {
    expect(page.querySelector('.welcome-panel h2')?.textContent).toContain('Welcome back');
    expect(page.querySelector('.welcome-panel')?.textContent).toContain('customer connection');
  });
 
  it('disables Login until the form is valid and disables it again when a field is cleared', () => {
    const button = page.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(button.disabled).toBeTrue();
 
    for (const [username, password] of [['customer123', ''], ['   ', 'Customer123']]) {
      enterCredentials(page, username, password);
      fixture.detectChanges();
      expect(button.disabled).toBeTrue();
    }
 
    enterCredentials(page, 'customer123', 'Customer123');
    fixture.detectChanges();
    expect(button.disabled).toBeFalse();
 
    enterCredentials(page, '', 'Customer123');
    fixture.detectChanges();
    expect(button.disabled).toBeTrue();
  });
 
  it('preserves required-field and whitespace validation without navigating', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl');
    submit(page);
    fixture.detectChanges();
    expect(page.textContent).toContain('Username is required.');
    expect(page.textContent).toContain('Password is required.');
 
    enterCredentials(page, '   ', 'Customer123');
    submit(page);
    fixture.detectChanges();
    expect(page.textContent).toContain('Enter a username containing more than spaces.');
    expect(navigate).not.toHaveBeenCalled();
    expect(login).not.toHaveBeenCalled();
  });
 
  for (const [username, password] of [
    ['wrong-user', 'Customer123'],
    ['customer123', 'customer123']
  ]) {
    it(`rejects incorrect credentials for ${username}`, () => {
      login.and.returnValue(throwError(() => new HttpErrorResponse({
        status: 401, error: { message: 'Invalid username or password.' }
      })));
      const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl');
      enterCredentials(page, username, password);
      submit(page);
      fixture.detectChanges();
      expect(page.querySelector('[role="alert"]')?.textContent).toContain('Invalid username or password.');
      expect(navigate).not.toHaveBeenCalled();
      expect(page.querySelector<HTMLInputElement>('[formControlName="password"]')?.value).toBe('');
    });
  }
 
  it('navigates to the welcome page when the exact test credentials are entered', async () => {
    const harness = await RouterTestingHarness.create('/login');
    enterCredentials(harness.routeNativeElement!, DEMO_CREDENTIALS.username, DEMO_CREDENTIALS.password);
    submit(harness.routeNativeElement!);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Welcome');
    expect(login).toHaveBeenCalledOnceWith(DEMO_CREDENTIALS.username, DEMO_CREDENTIALS.password);
  });
 
  it('returns to Customers after a protected action but never follows an external return URL', async () => {
    const harness = await RouterTestingHarness.create('/login?returnUrl=%2Fcustomers');
    enterCredentials(harness.routeNativeElement!, DEMO_CREDENTIALS.username, DEMO_CREDENTIALS.password);
    submit(harness.routeNativeElement!);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/customers');
    authenticated.set(false);
    await harness.navigateByUrl('/login?returnUrl=https%3A%2F%2Fother.example');
    enterCredentials(harness.routeNativeElement!, DEMO_CREDENTIALS.username, DEMO_CREDENTIALS.password);
    submit(harness.routeNativeElement!);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/');
  });
 
  it('restores a protected Orders URL including the selected customer after login', async () => {
    const harness = await RouterTestingHarness.create('/login?returnUrl=%2Forders%3FcustomerId%3DC002');
    enterCredentials(harness.routeNativeElement!, DEMO_CREDENTIALS.username, DEMO_CREDENTIALS.password);
    submit(harness.routeNativeElement!);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/orders?customerId=C002');
  });
});
 