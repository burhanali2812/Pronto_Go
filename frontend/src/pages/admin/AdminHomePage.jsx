import { useAuth } from "../../context/AuthContext.jsx";
import Alert from "../../components/ui/Alert.jsx";

export default function AdminHomePage() {
  const { user } = useAuth();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Admin</h1>
        <p className="mt-1 text-ink-secondary">Signed in as {user.fullName}</p>
      </div>
      <Alert type="info">Provider verification and user management are coming in the next update.</Alert>
    </div>
  );
}
