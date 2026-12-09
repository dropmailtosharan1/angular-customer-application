import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { DEMO_CREDENTIALS } from './demo-credentials';
 
describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;
 
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        provideRouter([])
      ]
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });
 
  afterEach(() => http.verify());
 
  it('uses the server session for login, restoration and logout', () => {
    auth.checkSession().subscribe();
    http.expectOne('/api/session').flush({ authenticated: false });
    expect(auth.authenticated()).toBeFalse();
    auth.login(DEMO_CREDENTIALS.username, DEMO_CREDENTIALS.password).subscribe();
    const login = http.expectOne('/api/session');
    expect(login.request.method).toBe('POST');
    expect(login.request.body).toEqual(DEMO_CREDENTIALS);
    expect(auth.authenticated()).toBeFalse();
    login.flush({ authenticated: true });
    expect(auth.authenticated()).toBeTrue();
    auth.checkSession().subscribe();
    http.expectOne('/api/session').flush({ authenticated: true });
    expect(auth.authenticated()).toBeTrue();
    auth.logout().subscribe();
    const logout = http.expectOne('/api/session');
    expect(logout.request.method).toBe('DELETE');
    logout.flush(null, { status: 204, statusText: 'No Content' });
    expect(auth.authenticated()).toBeFalse();
  });
 
  it('does not mark rejected or malformed login responses as authenticated', () => {
    for (const response of [{ authenticated: false }, { unexpected: true }]) {
      const failed = jasmine.createSpy('failed');
      auth.login('demo', 'wrong').subscribe({ error: failed });
      http.expectOne('/api/session').flush(response);
      expect(failed).toHaveBeenCalled();
      expect(auth.authenticated()).toBeFalse();
    }
    const failed = jasmine.createSpy('failed');
    auth.login('demo', 'wrong').subscribe({ error: failed });
    http.expectOne('/api/session').flush(
      { message: 'Invalid username or password.' }, { status: 401, statusText: 'Unauthorized' }
    );
    expect(failed).toHaveBeenCalled();
    expect(auth.authenticated()).toBeFalse();
  });
 
  it('redirects expired sessions to login with a fixed local return path', async () => {
    auth.checkSession().subscribe();
    http.expectOne('/api/session').flush({ authenticated: true });
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    await auth.redirectToLogin();
    expect(auth.authenticated()).toBeFalse();
    expect(navigate).toHaveBeenCalledOnceWith(['/login'], { queryParams: { returnUrl: '/customers' } });
  });
 
  it('clears signed-in state and surfaces errors when the session check fails', () => {
    auth.checkSession().subscribe();
    http.expectOne('/api/session').flush({ authenticated: true });
    const failed = jasmine.createSpy('failed');
    auth.checkSession().subscribe({ error: failed });
    http.expectOne('/api/session').flush(
      { message: 'Session unavailable.' }, { status: 500, statusText: 'Server Error' }
    );
    expect(auth.authenticated()).toBeFalse();
    expect(failed).toHaveBeenCalled();
  });
});
 