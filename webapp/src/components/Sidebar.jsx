import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Database, Target, Brain, BarChart2, Activity, PlayCircle, Settings, FileText } from 'lucide-react';

const Sidebar = () => {
  const links = [
    { to: '/', label: 'Dashboard', icon: Home },
    { to: '/datahub', label: 'DataHub', icon: Database },
    { to: '/feature-selector', label: 'Feature Selector', icon: Target },
    { to: '/models', label: 'Models', icon: Brain },
    { to: '/metrics', label: 'Model Metrics', icon: BarChart2 },
    { to: '/backtest', label: 'Backtest', icon: Activity },
    { to: '/live', label: 'Live Predictions', icon: PlayCircle },
    { to: '/aggregator', label: 'Aggregator Config', icon: Settings },
    { to: '/jobs', label: 'Jobs & Logs', icon: FileText },
  ];

  return (
    <div className="w-64 bg-gray-800 text-white min-h-screen p-4 flex flex-col">
      <h2 className="text-2xl font-bold mb-6 text-center">Trendora</h2>
      <nav className="flex flex-col gap-2">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded transition-colors ${
                  isActive ? 'bg-blue-600' : 'hover:bg-gray-700'
                }`
              }
            >
              <Icon size={20} />
              <span>{link.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};

export default Sidebar;
