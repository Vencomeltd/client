import { Outlet } from "react-router-dom";
import { HostRoute } from "../../components/ProtectedRoute";
import SignedInOnly from "../../components/SignedInOnly";

export default function HostRouteLayout() {
  return (
    <SignedInOnly>
      <HostRoute>
        <Outlet />
      </HostRoute>
    </SignedInOnly>
  );
}
