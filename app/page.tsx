import AuthPanel from "@/components/auth-panel";
import AuthShell from "@/components/auth-shell";

export default function HomePage() {
  return (
    <AuthShell>
      <AuthPanel />
    </AuthShell>
  );
}
