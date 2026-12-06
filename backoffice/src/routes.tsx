import {
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import {CalendarPage} from './pages/CalendarPage';
import {ClientsPage} from './pages/ClientsPage';
import {CompliancePage} from './pages/CompliancePage';
import {DashboardPage} from './pages/DashboardPage';
import {DossierDetailPage} from './pages/DossierDetailPage';
import {FieldCompanionPage} from './pages/FieldCompanionPage';
import {FinancePage} from './pages/FinancePage';
import {IntakePage} from './pages/IntakePage';
import {RootLayout} from './RootLayout';

export const rootRoute = createRootRoute({
  component: RootLayout,
});

export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: DashboardPage,
});

export const calendarRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/calendar',
  component: CalendarPage,
});

export const intakeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/intake',
  component: IntakePage,
});

export const fieldRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/field',
  component: FieldCompanionPage,
});

export const financeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/finance',
  component: FinancePage,
});

export const clientsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/clients',
  component: ClientsPage,
});

export const complianceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/compliance',
  component: CompliancePage,
});

export const dossierDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dossiers/$dossierId',
  component: DossierDetailPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  calendarRoute,
  intakeRoute,
  fieldRoute,
  financeRoute,
  clientsRoute,
  complianceRoute,
  dossierDetailRoute,
]);

/** Mounted under https://www.taieb-lexpert.com/admin */
export const router = createRouter({
  routeTree,
  basepath: '/admin',
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
