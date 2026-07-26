import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Clock, Briefcase, AlertCircle } from 'lucide-react';
import Card from '../Card';

const CurrentPositionWidget = () => {
  const [positionData, setPositionData] = useState(null);
  const [timeLeft, setTimeLeft] = useState('00:00');
  const [isClosing, setIsClosing] = useState(false);

  // Fetch position every 10 seconds
  useEffect(() => {
    const fetchPosition = async () => {
      try {
        const res = await axios.get('/api/execution/current_position');
        setPositionData(res.data);
      } catch (err) {
        console.error("Error fetching current position", err);
      }
    };

    fetchPosition();
    const interval = setInterval(fetchPosition, 10000);
    return () => clearInterval(interval);
  }, []);

  // Countdown timer and closing check every second
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const minutes = now.getMinutes();
      const seconds = now.getSeconds();

      // Check if closing (minute 59, second >= 55)
      if (minutes === 59 && seconds >= 55) {
        setIsClosing(true);
      } else {
        setIsClosing(false);
      }

      // Calculate time left until next hour
      const minutesLeft = 59 - minutes;
      const secondsLeft = 59 - seconds;
      
      const formattedTime = `${String(minutesLeft).padStart(2, '0')}:${String(secondsLeft).padStart(2, '0')}`;
      setTimeLeft(formattedTime);
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  // Determine styling based on position
  const pos = positionData?.position || 'FLAT';
  let badgeClass = "bg-slate-100 text-slate-700 border-slate-200";
  let posText = "FLAT";

  if (isClosing) {
    badgeClass = "bg-yellow-100 text-yellow-800 border-yellow-300 animate-pulse";
    posText = "Closing...";
  } else if (pos === 'LONG') {
    badgeClass = "bg-emerald-100 text-emerald-800 border-emerald-300";
    posText = `LONG ${positionData?.size || 0}`;
  } else if (pos === 'SHORT') {
    badgeClass = "bg-rose-100 text-rose-800 border-rose-300";
    posText = `SHORT ${positionData?.size || 0}`;
  }

  return (
    <Card className="flex flex-col h-full bg-white shadow-sm border border-slate-200">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
          <Briefcase size={16} className="text-indigo-500" />
          Current Position
        </h2>
        {isClosing && (
          <div className="flex items-center gap-1.5 text-xs font-bold px-2 py-0.5 rounded border bg-yellow-100 text-yellow-700 border-yellow-300 animate-pulse">
            <AlertCircle size={12} />
            CLOSING
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col justify-center items-center py-2 space-y-4">
        <div className={`px-6 py-3 rounded-xl border-2 font-black text-2xl tracking-tight text-center shadow-sm ${badgeClass}`}>
          {posText}
        </div>

        <div className="flex flex-col items-center">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Next Hour In</span>
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 px-4 py-2 rounded-lg">
            <Clock size={18} className="text-indigo-400" />
            <span className="text-2xl font-mono font-bold text-slate-700 tabular-nums">
              {timeLeft}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default CurrentPositionWidget;
