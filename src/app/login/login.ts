import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../data/auth.service';
import { DEMO_CREDENTIALS } from '../data/demo-credentials';
import { customerErrorMessage } from '../data/customer.service';
 
@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatInputModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class LoginComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);
  protected readonly demoCredentials = DEMO_CREDENTIALS;
  protected readonly busy = signal(false);
  protected readonly form = new FormGroup({
    username: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/)]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });
  protected readonly message = signal(this.route.snapshot.queryParamMap.has('sessionError')
    ? 'Unable to verify your session. Please log in again.' : '');
 
  constructor() {
    afterNextRender(() => this.auth.checkSession().pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      error: (error: unknown) => this.message.set(
        customerErrorMessage(error, 'Unable to check your session. Please try logging in.')
      )
    }));
  }
 
  protected submit(): void {
    if (this.busy()) {
      return;
    }
    this.message.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
 
    const { username, password } = this.form.getRawValue();
    this.form.controls.password.reset();
    this.busy.set(true);
    this.auth.login(username, password).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busy.set(false))
    ).subscribe({
      next: () => void this.openDestination(),
      error: (error: unknown) => this.message.set(
        customerErrorMessage(error, 'Unable to log in. Please try again.')
      )
    });
  }
 
  protected logout(): void {
    this.busy.set(true);
    this.message.set('');
    this.auth.logout().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.busy.set(false))
    ).subscribe({
      error: (error: unknown) => this.message.set(
        customerErrorMessage(error, 'Unable to sign out. Please try again.')
      )
    });
  }
 
  private async openDestination(): Promise<void> {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/';
    const path = returnUrl.split(/[?#]/, 1)[0];
    const destination = ['/', '/customers', '/orders', '/about'].includes(path) ? returnUrl : '/';
    try {
      if (!await this.router.navigateByUrl(destination)) {
        this.message.set('Unable to open the requested page. Please try again.');
      }
    } catch (error) {
      console.error('Unable to navigate after login:', error);
      this.message.set('Unable to open the requested page. Please try again.');
    }
  }
}
 