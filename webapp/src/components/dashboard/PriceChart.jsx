import React, { useEffect, useRef } from 'react';
import { createChart } from 'lightweight-charts';
import Card from '../Card';

const PriceChart = ({ data }) => {
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Create chart
    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: 'solid', color: 'transparent' },
        textColor: '#64748b',
      },
      grid: {
        vertLines: { color: '#f1f5f9' },
        horzLines: { color: '#f1f5f9' },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderColor: '#e2e8f0',
      },
      rightPriceScale: {
        borderColor: '#e2e8f0',
      },
      crosshair: {
        mode: 1, // Normal mode
        vertLine: {
          color: '#94a3b8',
          labelBackgroundColor: '#475569',
        },
        horzLine: {
          color: '#94a3b8',
          labelBackgroundColor: '#475569',
        },
      }
    });

    chartRef.current = chart;

    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#10b981',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    });

    if (data && data.length > 0) {
      // Sort data chronologically (API usually returns DESC, we need ASC for chart)
      const sortedData = [...data].sort((a, b) => a.ts - b.ts);
      
      const formattedData = sortedData.map(d => ({
        time: Math.floor(d.ts / 1000), // lightweight-charts expects seconds for timestamp
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
      }));
      
      candlestickSeries.setData(formattedData);

      // Add mock markers for signals [MOCK]
      if (formattedData.length > 10) {
        const markers = [];
        // Add a mock buy marker
        const buyIdx = Math.floor(formattedData.length * 0.7);
        markers.push({
          time: formattedData[buyIdx].time,
          position: 'belowBar',
          color: '#10b981',
          shape: 'arrowUp',
          text: 'BUY [MOCK]',
        });
        
        // Add a mock sell marker
        const sellIdx = Math.floor(formattedData.length * 0.9);
        markers.push({
          time: formattedData[sellIdx].time,
          position: 'aboveBar',
          color: '#ef4444',
          shape: 'arrowDown',
          text: 'SELL [MOCK]',
        });
        
        candlestickSeries.setMarkers(markers);
      }

      chart.timeScale().fitContent();
    }

    const handleResize = () => {
      if (chartContainerRef.current) {
        chart.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [data]);

  return (
    <Card className="hover:shadow-md transition-shadow h-full flex flex-col">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-extrabold text-slate-800">BTC/USDT - 1H Price Action</h2>
        <span className="text-[10px] bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-md font-bold uppercase tracking-widest border border-emerald-200">LIVE CHART</span>
      </div>
      <div className="flex-1 w-full min-h-[400px]" ref={chartContainerRef}>
        {(!data || data.length === 0) && (
          <div className="h-full flex items-center justify-center text-slate-400 font-medium">
            Loading chart data...
          </div>
        )}
      </div>
    </Card>
  );
};

export default PriceChart;
