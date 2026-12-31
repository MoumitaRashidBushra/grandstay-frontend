import AppRouter from "./routes/AppRouter";
import { ErrorModalProvider } from "./context/ErrorModalContext";

function App() {
  return (
    <ErrorModalProvider>
      <AppRouter />
    </ErrorModalProvider>
  );
}

export default App;
