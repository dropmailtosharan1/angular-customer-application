import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AboutComponent } from './about';
 
describe('AboutComponent', () => {
  it('renders the company information', async () => {
    await TestBed.configureTestingModule({
      imports: [AboutComponent],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
    const fixture = TestBed.createComponent(AboutComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
 
    expect(page.querySelector('h1')?.textContent).toBe('About Contura');
    expect(page.textContent).toContain('specializing in the shipping of goods');
  });
});