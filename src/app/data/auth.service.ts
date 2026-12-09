import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, tap, throwError } from 'rxjs';
 
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly signedIn = signal(false);
  readonly authenticated = this.signedIn.asReadonly();
 
  checkSession() {
    return this.http.get<unknown>('/api/session').pipe(
      map((response) => this.readSession(response)),
      tap((authenticated) => this.signedIn.set(authenticated)),
      catchError((error: unknown) => {
        this.signedIn.set(false);
        return throwError(() => error);
      })
    );
  }
 
  login(username: string, password: string) {
    return this.http.post<unknown>('/api/session', { username, password }).pipe(
      map((response) => {
        if (!this.readSession(response)) {
          throw new Error('The server did not create a signed-in session.');
        }
      }),
      tap(() => this.signedIn.set(true))
    );
  }
 
  logout() {
    return this.http.delete<void>('/api/session').pipe(tap(() => this.signedIn.set(false)));
  }
 
  async redirectToLogin(): Promise<void> {
    this.signedIn.set(false);
    if (!await this.router.navigate(['/login'], { queryParams: { returnUrl: '/customers' } })) {
      throw new Error('Unable to open the login page. Please try again.');
    }
  }
 
  private readSession(response: unknown): boolean {
    if (typeof response !== 'object' || response === null
      || !('authenticated' in response) || typeof response.authenticated !== 'boolean') {
      throw new Error('Invalid session response.');
    }
    return response.authenticated;
  }
}
 