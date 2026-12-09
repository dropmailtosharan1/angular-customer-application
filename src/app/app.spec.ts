import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { routes } from './app.routes';
import { CustomerService } from './data/customer.service';
import { AuthService } from './data/auth.service';
import { Subject, of, tap, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
 
describe('App', () => {
  const authenticated = signal(false);
  const checkSession = jasmine.createSpy('checkSession');
  const logout = jasmine.createSpy('logout');
 
  beforeEach(async () => {
    authenticated.set(false);
    checkSession.and.callFake(() => of(authenticated()));
    logout.calls.reset();
    logout.and.callFake(() => {
      authenticated.set(false);
      return of(undefined);
    });
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideZonelessChangeDetection(), provideRouter(routes),
        {
          provide: AuthService,
          useValue: { authenticated, checkSession, logout }
        },
        {
          provide: CustomerService,
          useValue: { customers: signal([]), loading: signal(false), error: signal('') }
        }
      ]
    }).compileComponents();
  });
 
  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });
 
  it('shows only Login to anonymous users and protected links with Sign out when signed in', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand')?.textContent).toContain('Customer Manager');
    expect(Array.from(compiled.querySelectorAll('nav a')).map((link) =>
      link.textContent?.trim()
    )).toEqual(['Login']);
    expect(compiled.querySelector('.brand')?.getAttribute('href')).toBe('/login');
    authenticated.set(true);
    fixture.detectChanges();
    expect(Array.from(compiled.querySelectorAll('nav a')).map((link) =>
      link.textContent?.trim()
    )).toEqual(['Customers', 'Orders', 'About']);
    expect(compiled.querySelector('nav button')?.textContent?.trim()).toBe('Sign out');
    expect(compiled.querySelector('.brand')?.getAttribute('href')).toBe('/');
  });
 
  for (const url of ['/', '/customers', '/orders', '/orders?customerId=C002', '/about']) {
    it(`redirects an anonymous direct visit to ${url} to Login without rendering the page`, async () => {
      const harness = await RouterTestingHarness.create(url);
      const router = TestBed.inject(Router);
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Login');
      expect(router.parseUrl(router.url).queryParams['returnUrl']).toBe(url);
    });
  }
 
  for (const [url, heading] of [
    ['/', 'Welcome to Customer Manager'],
    ['/customers', 'Customers'],
    ['/orders', 'Orders'],
    ['/about', 'About'],
    ['/login', 'Login'],
    ['/unknown', 'Welcome to Customer Manager']
  ]) {
    it(`renders ${url} through the router after verifying a signed-in session`, async () => {
      authenticated.set(true);
      const harness = await RouterTestingHarness.create(url);
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe(heading);
    });
  }
 
  it('waits for successful sign-out, then restores Login in the header and navigates to it', async () => {
    authenticated.set(true);
    const response = new Subject<void>();
    logout.and.returnValue(response.pipe(tap(() => authenticated.set(false))));
    const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    page.querySelector<HTMLButtonElement>('nav button')!.click();
    fixture.detectChanges();
    expect(page.querySelector<HTMLButtonElement>('nav button')?.disabled).toBeTrue();
    expect(navigate).not.toHaveBeenCalled();
    response.next();
    response.complete();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(navigate).toHaveBeenCalledOnceWith('/login', { replaceUrl: true });
    expect(page.querySelector('nav button')).toBeNull();
    expect(page.querySelector('nav a')?.textContent?.trim()).toBe('Login');
  });
 
  it('keeps the user signed in and displays an error if sign-out fails', () => {
    authenticated.set(true);
    logout.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 500, error: { message: 'Sign-out unavailable.' }
    })));
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    page.querySelector<HTMLButtonElement>('nav button')!.click();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Sign-out unavailable.');
    expect(page.querySelector('nav button')?.textContent?.trim()).toBe('Sign out');
  });
 
  it('blocks protected navigation when session verification fails and reports it on Login', async () => {
    spyOn(console, 'error');
    checkSession.and.returnValue(throwError(() => new Error('Session unavailable.')));
    const harness = await RouterTestingHarness.create('/about');
    const router = TestBed.inject(Router);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Login');
    expect(router.parseUrl(router.url).queryParams['sessionError']).toBe('1');
    expect(harness.routeNativeElement?.querySelector('[role="alert"]')).not.toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
 
  it('checks the server again before revisiting a protected page after sign-out', async () => {
    authenticated.set(true);
    const harness = await RouterTestingHarness.create('/customers');
    authenticated.set(false);
    await harness.navigateByUrl('/login');
    await harness.navigateByUrl('/customers');
    expect(TestBed.inject(Router).url).toContain('/login?returnUrl=');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Login');
  });
});
 