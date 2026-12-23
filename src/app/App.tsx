import { RouterProvider } from "react-router";
import { EnvBanner } from "./EnvBanner";
import { AppProviders } from "./providers/AppProviders";
import { router } from "./router/router";

export function App() {
  return (
    <AppProviders>
      <EnvBanner />
      <RouterProvider router={router} />
    </AppProviders>
  );
}
