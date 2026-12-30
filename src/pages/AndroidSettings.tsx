import { NavLink, Outlet } from "react-router-dom";
import { FaAndroid, FaBug, FaMobileAlt, FaRoute } from "react-icons/fa";
import "../css/tab.css";

const TABS = [
  { path: "crashes", label: "Crashes", Icon: FaBug },
  { path: "apps", label: "Installed apps", Icon: FaMobileAlt },
  { path: "bypass", label: "VPN bypass", Icon: FaRoute },
];

export default function AndroidSettings() {
  return (
    <div>
      <h2 className="settings-page__h2-with-icon">
        <FaAndroid className="icon" aria-hidden />
        <span>Android</span>
      </h2>
      <div className="settings-divider" />

      <nav className="tabs" aria-label="Android sections">
        {TABS.map(({ path, label, Icon }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) => `tab tab--with-icon${isActive ? " active-tab" : ""}`}
          >
            <Icon className="icon" aria-hidden />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </div>
  );
}
