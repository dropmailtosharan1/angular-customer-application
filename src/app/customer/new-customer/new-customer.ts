import {
  ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { CustomerService, customerErrorMessage } from '../../data/customer.service';
import { Customer } from '../../data/customer-data';
import { mapPosition } from '../india-map';
 
@Component({
  selector: 'app-new-customer',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatCardModule],
  templateUrl: './new-customer.html',
  styleUrl: './new-customer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NewCustomerComponent {
  private readonly store = inject(CustomerService);
  private readonly destroyRef = inject(DestroyRef);
  readonly customer = input<Customer | null>(null);
  readonly saved = output<Customer>();
  readonly cancelled = output<void>();
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly mapPosition = mapPosition;
  protected readonly fields = [
    { key: 'firstName', label: 'First name', max: 80 },
    { key: 'lastName', label: 'Last name', max: 80 },
    { key: 'email', label: 'Email', max: 254 },
    { key: 'address', label: 'Address', max: 160 },
    { key: 'city', label: 'City', max: 80 },
    { key: 'state', label: 'State', max: 80 }
  ] as const;
  protected readonly form = new FormGroup({
    firstName: this.textControl(80),
    lastName: this.textControl(80),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(254),
        Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)]
    }),
    address: this.textControl(160),
    city: this.textControl(80),
    state: this.textControl(80),
    latitude: new FormControl<number | null>(null, [
      Validators.required, Validators.min(-90), Validators.max(90)
    ]),
    longitude: new FormControl<number | null>(null, [
      Validators.required, Validators.min(-180), Validators.max(180)
    ])
  });
 
  constructor() {
    effect(() => {
      const customer = this.customer();
      untracked(() => this.form.reset(customer ?? undefined));
      this.error.set('');
    });
  }
 
  private textControl(max: number): FormControl<string> {
    return new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(max)]
    });
  }
 
  protected submit(): void {
    if (this.saving()) {
      return;
    }
    const values = this.form.getRawValue();
    if (this.form.invalid || values.latitude === null || values.longitude === null) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.error.set('');
    const details = { ...values, latitude: values.latitude, longitude: values.longitude };
    const existing = this.customer();
    const request = existing ? this.store.update(existing.id, details) : this.store.add(details);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (customer) => {
          this.saving.set(false);
          this.saved.emit(customer);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.error.set(customerErrorMessage(error, 'Unable to save the customer. Please try again.'));
        }
      });
  }
}
 