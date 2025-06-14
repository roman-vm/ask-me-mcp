import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    path: 'session/:sessionId',
    loadComponent: () => import('./components/session/session.component').then(m => m.SessionComponent)
  },
  {
    path: '',
    redirectTo: '/session/demo',
    pathMatch: 'full'
  }
];
