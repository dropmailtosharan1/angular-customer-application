import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { finalize } from 'rxjs';
import { AuthService } from './data/auth.service';
import { customerErrorMessage } from './data/customer.service';
 
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);
  protected readonly signingOut = signal(false);
  protected readonly sessionError = signal('');
 
  protected signOut(): void {
    if (this.signingOut()) {
      return;
    }
    this.signingOut.set(true);
    this.sessionError.set('');
    this.auth.logout().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.signingOut.set(false))
    ).subscribe({
      next: () => void this.openLogin(),
      error: (error: unknown) => this.sessionError.set(
        customerErrorMessage(error, 'Unable to sign out. Please try again.')
      )
    });
  }
 
  private async openLogin(): Promise<void> {
    try {
      if (!await this.router.navigateByUrl('/login', { replaceUrl: true })) {
        this.sessionError.set('Unable to open the login page. Please try again.');
      }
    } catch (error) {
      console.error('Unable to navigate after signing out:', error);
      this.sessionError.set('Unable to open the login page. Please try again.');
    }
  }
}
 