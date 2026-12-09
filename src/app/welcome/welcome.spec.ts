import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { WelcomeComponent } from './welcome';
 
describe('WelcomeComponent', () => {
  it('renders the welcome page with customer and order links', async () => {
    await TestBed.configureTestingModule({
      imports: [WelcomeComponent],
      providers: [provideZonelessChangeDetection(), provideRouter([])]
    }).compileComponents();
    const fixture = TestBed.createComponent(WelcomeComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
 
    expect(page.querySelector('h1')?.textContent).toBe('Welcome to Customer Manager');
    expect(page.querySelector('a[href="/customers"]')?.textContent).toContain('View customers');
    expect(page.querySelector('a[href="/orders"]')?.textContent).toContain('View orders');
  });
});
 