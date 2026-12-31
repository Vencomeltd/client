import { getAdminToken } from "./adminSession";

// Lease agreements and ID documents have no public link. The server checks who
// is asking and sends the file; this saves it with the person's own login.
export async function downloadPrivateFile(endpoint, fileName, asAdmin = endpoint.startsWith("/admin/")) {
  const token = asAdmin ? getAdminToken() : localStorage.getItem("vencome_token");
  const response = await fetch(`${import.meta.env.VITE_API_URL}${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("This file is not available to you.");
  const url = window.URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.URL.revokeObjectURL(url);
}

// Keeps the stored file's type: a lease may be a PDF or a Word document.
export const leaseFileName = (ref) => `lease-agreement${String(ref).split("?")[0].match(/\.\w+$/)?.[0] || ".pdf"}`;
