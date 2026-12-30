import { NavLink } from 'react-router-dom';
import { DashboardIcon, MicIcon, PhoneIcon, SettingsIcon } from '../../assets/icons/index.jsx';

const links = [
  { to: '/', label: 'Dashboard', Icon: DashboardIcon },
  { to: '/call-logs', label: 'Call Logs', Icon: PhoneIcon },
  { to: '/call-recordings', label: 'Call Recordings', Icon: MicIcon },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
];

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside id="sidebar" className={`sidebar ${open ? 'sidebar--open' : ''}`}>
        <div className="sidebar__brand">
          <span className="sidebar__logo"><PhoneIcon size={18} /></span>
          IVR Management
        </div>
        <nav aria-label="Main">
          {links.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} end className="sidebar__link" onClick={onClose}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
