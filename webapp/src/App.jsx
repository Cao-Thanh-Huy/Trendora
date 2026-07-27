import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import TopHeader from './components/TopHeader';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import DataHub from './pages/DataHub';
import FeatureSelector from './pages/FeatureSelector';
import StudyDetails from './pages/StudyDetails';
import Models from './pages/Models';
import ModelDetail from './pages/ModelDetail';
import ModelMetrics from './pages/ModelMetrics';
import Backtest from './pages/Backtest';
import LivePredictions from './pages/LivePredictions';
import AggregatorConfig from './pages/AggregatorConfig';
import JobsLogs from './pages/JobsLogs';

function App() {
  return (
    <BrowserRouter>
      <TopHeader />
      <div className="flex pt-16">
        <Sidebar />
        <main className="flex-1 ml-64 p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/datahub" element={<DataHub />} />
            <Route path="/feature-selector" element={<FeatureSelector />} />
            <Route path="/feature-selector/study/:id" element={<StudyDetails />} />
            <Route path="/models" element={<Models />} />
            <Route path="/models/:algorithmId" element={<ModelDetail />} />
            <Route path="/model-metrics" element={<ModelMetrics />} />
            <Route path="/backtest" element={<Backtest />} />
            <Route path="/live" element={<LivePredictions />} />
            <Route path="/aggregator-config" element={<AggregatorConfig />} />
            <Route path="/jobs" element={<JobsLogs />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
