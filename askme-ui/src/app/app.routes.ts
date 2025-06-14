import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: 'request-handler',
    loadComponent: () => import('./components/request-handler/request-handler.component').then(m => m.RequestHandlerComponent)
  },
  {
    path: '',
    redirectTo: '/request-handler',
    pathMatch: 'full'
  }
];
