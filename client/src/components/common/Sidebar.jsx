import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  Zap,
  FlaskConical,
  FileBarChart,
  Brain,
} from 'lucide-react';

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/portfolios', label: 'Portfolios', icon: Briefcase },
  { to: '/scenarios', label: 'Scenarios', icon: Zap },
  { to: '/stress-tests', label: 'Stress Tests', icon: FlaskConical },
  { to: '/reports', label: 'Reports', icon: FileBarChart },
  { to: '/ml-insights', label: 'ML Insights', icon: Brain },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <FlaskConical />
        StressLab
      </div>
      <nav className="sidebar-nav">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
          >
            <Icon />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
