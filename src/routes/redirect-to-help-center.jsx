import { redirect } from "react-router";

export function loader({ request }) {
  return redirect(`/help-center${new URL(request.url).search}`, 301);
}

export default function RedirectToHelpCenter() {
  return null;
}
