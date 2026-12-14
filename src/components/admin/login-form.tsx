"use client";

import { useActionState } from "react";
import { login, type FormState } from "@/app/admin/actions";
import { FormMessage, SubmitButton, TextInput } from "./ui";

export function LoginForm() {
  const [state, action] = useActionState<FormState, FormData>(login, {});
  return (
    <form action={action} className="space-y-4">
      <TextInput id="password" label="Password" type="password" autoComplete="current-password" required autoFocus />
      <FormMessage state={state} />
      <SubmitButton className="w-full" pending="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}
