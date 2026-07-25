import React, { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import axios from 'axios';

const RollingAccuracyChart = () => {
  const [data, setData] = useState([]);

  useEffect(() => {
    // Generate dummy data if API fails or for testing UI
    const fetchChartData = async () => {
      try {
        // Expected endpoint: GET /api/predictions/rolling_accuracy
        const res = await axios.get('/api/predictions/rolling_accuracy');
        const apiData = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        if (apiData.length > 0) {
          setData(apiData);
          return;
        }
      } catch (err) {
        console.error("Error fetching rolling accuracy data, falling back to mock data", err);
      }
      
      // Fallback Mock Data
      const mockData = Array.from({ length: 24 }).map((_, i) => ({
        time: `${i}:00`,
        '24h': 50 + Math.random() * 30,
        '7d': 55 + Math.random() * 20,
        '30d': 60 + Math.random() * 15,
      }));
      setData(mockData);
    };

    fetchChartData();
  }, []);

  return (
    <div className="h-80 w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{
            top: 5,
            right: 30,
            left: 20,
            bottom: 5,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
          <XAxis 
            dataKey="time" 
            stroke="#94a3b8" 
            fontSize={12} 
            tickLine={false} 
            axisLine={false} 
            tickMargin={10}
          />
          <YAxis 
            stroke="#94a3b8" 
            fontSize={12} 
            tickLine={false} 
            axisLine={false} 
            domain={[0, 100]} 
            tickFormatter={(val) => `${val}%`} 
            tickMargin={10}
          />
          <Tooltip 
            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)', padding: '12px' }}
            formatter={(value, name) => [`${Number(value).toFixed(1)}%`, name.includes('Accuracy') ? name : `${name} Accuracy`]}
            labelStyle={{ fontWeight: 'bold', color: '#334155', marginBottom: '4px' }}
          />
          <Legend 
            wrapperStyle={{ paddingTop: '20px' }} 
            iconType="circle"
          />
          <Line type="monotone" dataKey="24h" name="24h" stroke="#3b82f6" strokeWidth={3} dot={false} activeDot={{ r: 6, strokeWidth: 0 }} />
          <Line type="monotone" dataKey="7d" name="7d" stroke="#10b981" strokeWidth={3} dot={false} activeDot={{ r: 6, strokeWidth: 0 }} />
          <Line type="monotone" dataKey="30d" name="30d" stroke="#8b5cf6" strokeWidth={3} dot={false} activeDot={{ r: 6, strokeWidth: 0 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default RollingAccuracyChart;
