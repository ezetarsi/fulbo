import type { Metadata } from "next";
import { LoginFlow } from "./login-flow";

export const metadata: Metadata = { title: "Ingresar · Sebigol" };

export default function LoginPage() {
  return (
    <main data-login className="flex flex-1 flex-col items-center px-4 py-8 sm:py-10">
      <LoginFlow />
    </main>
  );
}
