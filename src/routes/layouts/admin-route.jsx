import { Outlet } from "react-router-dom";
import { AdminRoute } from "../../components/ProtectedRoute";
import SignedInOnly from "../../components/SignedInOnly";

export default function AdminRouteLayout() {
  return (
    <SignedInOnly loginPath="/admin/login">
      <AdminRoute>
        <Outlet />
      </AdminRoute>
    </SignedInOnly>
  );
}
