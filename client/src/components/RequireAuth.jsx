import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/useAuthUser";

// Renders its children only for a signed-in user; otherwise sends the
// visitor to the login page. The server still checks the token on every
// request, so this guard is about UX, not security.
export function RequireAuth({ children }) {
    const { isSignedIn } = useAuth();

    if (!isSignedIn) {
        return <Navigate to="/login" replace />;
    }

    return children;
}
