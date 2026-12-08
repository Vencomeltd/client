import { Outlet } from "react-router-dom";
import { CustomerRoute } from "../../components/ProtectedRoute";
import SignedInOnly from "../../components/SignedInOnly";

export default function CustomerRouteLayout() {
  return (
    <SignedInOnly>
      <CustomerRoute>
        <Outlet />
      </CustomerRoute>
    </SignedInOnly>
  );
}
