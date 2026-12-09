import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './auth.service';
 
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.checkSession().pipe(
    map((authenticated) => authenticated || router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url }
    })),
    catchError((error: unknown) => {
      console.error('Unable to verify the signed-in session:', error);
      return of(router.createUrlTree(['/login'], {
        queryParams: { returnUrl: state.url, sessionError: '1' }
      }));
    })
  );
};
 