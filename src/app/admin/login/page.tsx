import { LoginForm } from "@/components/admin/login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 ring-1 ring-line">
        <p className="display-wide text-2xl font-black text-leaf-deep">Rasayana</p>
        <h1 className="mt-1 text-lg font-semibold">Shop admin</h1>
        <p className="mb-6 mt-1 text-sm text-ink-soft">Sign in to manage orders and products.</p>
        <LoginForm />
      </div>
    </div>
  );
}
