import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Database, Target, Brain, BarChart2, Activity, PlayCircle, Settings, FileText } from 'lucide-react';

const Sidebar = () => {
  const groups = [
    {
      title: 'DASHBOARDS',
      links: [
        { to: '/', label: 'Dashboard', icon: Home },
      ]
    },
    {
      title: 'DATA MANAGEMENT',
      links: [
        { to: '/datahub', label: 'DataHub', icon: Database },
        { to: '/feature-selector', label: 'Feature Selector', icon: Target },
      ]
    },
    {
      title: 'MODELING',
      links: [
        { to: '/models', label: 'Models', icon: Brain },
        { to: '/model-metrics', label: 'Model Metrics', icon: BarChart2 },
        { to: '/live', label: 'Live Predictions', icon: PlayCircle },
      ]
    },
    {
      title: 'STRATEGY',
      links: [
        { to: '/backtest', label: 'Backtest', icon: Activity },
        { to: '/aggregator-config', label: 'Aggregator Config', icon: Settings },
      ]
    },
    {
      title: 'SYSTEM',
      links: [
        { to: '/jobs', label: 'Jobs & Logs', icon: FileText },
      ]
    }
  ];

  return (
    <aside className="fixed left-0 top-16 h-[calc(100vh-4rem)] w-64 bg-white border-r border-slate-200 overflow-y-auto">
      <nav className="py-4">
        {groups.map((group, index) => (
          <div key={index} className="mb-6">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 mt-4 px-6">
              {group.title}
            </h3>
            <ul className="flex flex-col">
              {group.links.map((link) => {
                const Icon = link.icon;
                return (
                  <li key={link.to}>
                    <NavLink
                      to={link.to}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-6 py-3 transition-colors ${
                          isActive
                            ? 'text-blue-600 bg-blue-50 border-r-4 border-blue-600'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`
                      }
                    >
                      <Icon size={20} />
                      <span className="font-medium">{link.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
};

export default Sidebar;
