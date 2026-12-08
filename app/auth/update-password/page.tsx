import AuthShell from "@/components/auth-shell";
import PasswordUpdateForm from "@/components/password-update-form";

export default function UpdatePasswordPage() {
  return (
    <AuthShell>
      <PasswordUpdateForm />
    </AuthShell>
  );
}
