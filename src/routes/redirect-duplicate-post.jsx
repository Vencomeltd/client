import { redirect } from "react-router";

// This post was published twice. The copy's address answers with the original's.
export function loader() {
  return redirect("/blog/how-the-right-workspace-can-help-independent-professionals-grow-their-client-base", 301);
}

export default function RedirectDuplicatePost() {
  return null;
}
