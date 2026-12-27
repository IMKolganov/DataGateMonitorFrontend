import { NavLink, Outlet } from "react-router-dom";
import { FaAndroid, FaBug, FaMobileAlt } from "react-icons/fa";
import "../css/tab.css";

const TABS = [
  { path: "crashes", label: "Crashes", Icon: FaBug },
  { path: "apps", label: "Installed apps", Icon: FaMobileAlt },
];

export default function AndroidSettings() {
  return (
    <div>
      <h2 className="settings-page__h2-with-icon">
        <FaAndroid className="icon" aria-hidden />
        <span>Android</span>
      </h2>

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
