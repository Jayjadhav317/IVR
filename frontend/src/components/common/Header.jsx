import { MenuIcon } from '../../assets/icons/index.jsx';

export default function Header({ title, menuOpen, onMenuClick }) {
  return (
    <header className="header">
      <button
        type="button"
        className="icon-button header__menu"
        aria-label="Menu"
        aria-expanded={menuOpen}
        aria-controls="sidebar"
        onClick={onMenuClick}
      >
        <MenuIcon />
      </button>
      <h1>{title}</h1>
    </header>
  );
}
