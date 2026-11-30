// Base (unprefixed) classes target mobile first (Section 4.5).
// md: and lg: prefixes layer on enhancements for larger viewports —
// never the reverse.

import { NavLink, useNavigate } from "react-router-dom";
import logo from "../assets/quill-icon.png";
import { signOut } from "../lib/auth";
import { useAuth } from "../lib/useAuthUser";

const linkClass = ({ isActive }) =>
    `text-sm ${isActive ? "font-semibold text-indigo-600" : "text-gray-600"}`;

export function NavBar() {
    const { isSignedIn, user } = useAuth();
    const navigate = useNavigate();

    function handleLogOut() {
        signOut();
        navigate("/");
    }

    return (
        <nav className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
            <a href="/" className="h-full flex items-center">
                <img
                    src={logo}
                    alt="Inkwell logo"
                    className="h-10 w-auto rounded-[10px] object-contain"
                />
                <span className="font-bold text-lg">Inkwell</span>
            </a>
            <div className="flex flex-wrap items-center justify-end gap-4">
                <NavLink to="/" className={linkClass}>
                    Feed
                </NavLink>
                {isSignedIn ? (
                    <>
                        <NavLink to="/write" className={linkClass}>
                            Write
                        </NavLink>
                        <span className="text-sm text-gray-600">
                            Signed in as {user?.displayName}
                        </span>
                        <button
                            type="button"
                            onClick={handleLogOut}
                            className="text-sm text-gray-600 underline min-h-[44px]"
                        >
                            Log out
                        </button>
                    </>
                ) : (
                    <>
                        <NavLink to="/login" className={linkClass}>
                            Log in
                        </NavLink>
                        <NavLink to="/register" className={linkClass}>
                            Register
                        </NavLink>
                    </>
                )}
            </div>
        </nav>
    );
}
