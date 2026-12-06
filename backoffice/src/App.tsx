import {RouterProvider} from '@tanstack/react-router';
import {AuthGate} from './components/AuthGate';
import {router} from './routes';

export function App() {
  return (
    <AuthGate>
      {() => <RouterProvider router={router} />}
    </AuthGate>
  );
}
