import { Routes } from '@angular/router';
import { authGuard } from './data/auth.guard';
 
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [authGuard],
    title: 'Welcome | Antra',
    loadComponent: () => import('./welcome/welcome').then((m) => m.WelcomeComponent)
  },
  {
    path: 'customers',
    canActivate: [authGuard],
    title: 'Customers | Antra',
    loadComponent: () => import('./customer/customer').then((m) => m.CustomerComponent)
  },
  {
    path: 'orders',
    canActivate: [authGuard],
    title: 'Orders | Antra',
    loadComponent: () => import('./orders/orders').then((m) => m.OrdersComponent)
  },
  {
    path: 'about',
    canActivate: [authGuard],
    title: 'About | Antra',
    loadComponent: () => import('./about/about').then((m) => m.AboutComponent)
  },
  {
    path: 'login',
    title: 'Login | Antra',
    loadComponent: () => import('./login/login').then((m) => m.LoginComponent)
  },
  { path: '**', redirectTo: '' }
];
 