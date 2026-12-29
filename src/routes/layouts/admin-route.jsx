import { Outlet } from "react-router-dom";
import { AdminRoute } from "../../components/ProtectedRoute";
import SignedInOnly from "../../components/SignedInOnly";
import { getAdminToken } from "../../utils/adminSession";

export default function AdminRouteLayout() {
  return (
    <SignedInOnly loginPath="/admin/login" readToken={getAdminToken}>
      <AdminRoute>
        <Outlet />
      </AdminRoute>
    </SignedInOnly>
  );
}
