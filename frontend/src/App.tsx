import { AuthProvider } from './auth/AuthContext';
import { AppRouter } from './routes/AppRouter';
import { ThemeProvider } from './theme/ThemeContext';

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}
