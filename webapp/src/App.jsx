import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import DataHub from './pages/DataHub';
import FeatureSelector from './pages/FeatureSelector';
import Models from './pages/Models';
import ModelMetrics from './pages/ModelMetrics';
import Backtest from './pages/Backtest';
import LivePredictions from './pages/LivePredictions';
import AggregatorConfig from './pages/AggregatorConfig';
import JobsLogs from './pages/JobsLogs';

function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-gray-100 text-gray-900">
        <Sidebar />
        <div className="flex-1 overflow-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/datahub" element={<DataHub />} />
            <Route path="/feature-selector" element={<FeatureSelector />} />
            <Route path="/models" element={<Models />} />
            <Route path="/metrics" element={<ModelMetrics />} />
            <Route path="/backtest" element={<Backtest />} />
            <Route path="/live" element={<LivePredictions />} />
            <Route path="/aggregator" element={<AggregatorConfig />} />
            <Route path="/jobs" element={<JobsLogs />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;
