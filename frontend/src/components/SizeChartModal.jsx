import React, { useState } from 'react';
import { X, Ruler } from 'lucide-react';

export default function SizeChartModal({ isOpen, onClose, productType = 'tshirt', department = 'men' }) {
  const [unit, setUnit] = useState('inches');
  const [tab, setTab] = useState((productType || '').toLowerCase().includes('cargo') || (productType || '').toLowerCase().includes('short') ? 'bottoms' : 'tops');

  if (!isOpen) return null;

  const menTops = [
    { size: 'S', chestIn: 38, chestCm: 96.5, lengthIn: 27, lengthCm: 68.5, shoulderIn: 17.5, shoulderCm: 44.5 },
    { size: 'M', chestIn: 40, chestCm: 101.6, lengthIn: 28, lengthCm: 71.1, shoulderIn: 18.5, shoulderCm: 47.0 },
    { size: 'L', chestIn: 42, chestCm: 106.7, lengthIn: 29, lengthCm: 73.7, shoulderIn: 19.5, shoulderCm: 49.5 },
    { size: 'XL', chestIn: 44, chestCm: 111.8, lengthIn: 30, lengthCm: 76.2, shoulderIn: 20.5, shoulderCm: 52.0 },
    { size: '2XL', chestIn: 46, chestCm: 116.8, lengthIn: 31, lengthCm: 78.7, shoulderIn: 21.5, shoulderCm: 54.6 },
    { size: '3XL', chestIn: 48, chestCm: 121.9, lengthIn: 32, lengthCm: 81.3, shoulderIn: 22.5, shoulderCm: 57.2 },
  ];

  const menBottoms = [
    { size: 'S', waistIn: '28 - 30', waistCm: '71 - 76', lengthIn: 39, lengthCm: 99, hipIn: 40, hipCm: 101.6 },
    { size: 'M', waistIn: '31 - 32', waistCm: '78 - 81', lengthIn: 40, lengthCm: 101.6, hipIn: 42, hipCm: 106.7 },
    { size: 'L', waistIn: '33 - 34', waistCm: '83 - 86', lengthIn: 40.5, lengthCm: 102.8, hipIn: 44, hipCm: 111.8 },
    { size: 'XL', waistIn: '35 - 36', waistCm: '88 - 91', lengthIn: 41, lengthCm: 104.1, hipIn: 46, hipCm: 116.8 },
    { size: '2XL', waistIn: '37 - 38', waistCm: '94 - 96', lengthIn: 41.5, lengthCm: 105.4, hipIn: 48, hipCm: 121.9 },
  ];

  const CHARTS = {
    women: { tops: [{"size": "XS", "chestIn": 32, "chestCm": 81.3, "lengthIn": 44, "lengthCm": 111.8, "shoulderIn": 13.5, "shoulderCm": 34.3}, {"size": "S", "chestIn": 34, "chestCm": 86.4, "lengthIn": 44, "lengthCm": 111.8, "shoulderIn": 14, "shoulderCm": 35.6}, {"size": "M", "chestIn": 36, "chestCm": 91.4, "lengthIn": 45, "lengthCm": 114.3, "shoulderIn": 14.5, "shoulderCm": 36.8}, {"size": "L", "chestIn": 38, "chestCm": 96.5, "lengthIn": 45, "lengthCm": 114.3, "shoulderIn": 15, "shoulderCm": 38.1}, {"size": "XL", "chestIn": 40, "chestCm": 101.6, "lengthIn": 46, "lengthCm": 116.8, "shoulderIn": 15.5, "shoulderCm": 39.4}, {"size": "2XL", "chestIn": 42, "chestCm": 106.7, "lengthIn": 46, "lengthCm": 116.8, "shoulderIn": 16, "shoulderCm": 40.6}], bottoms: [{"size": "XS", "waistIn": 26, "waistCm": 66.0, "lengthIn": 38, "lengthCm": 96.5, "hipIn": 34, "hipCm": 86.4}, {"size": "S", "waistIn": 28, "waistCm": 71.1, "lengthIn": 38, "lengthCm": 96.5, "hipIn": 36, "hipCm": 91.4}, {"size": "M", "waistIn": 30, "waistCm": 76.2, "lengthIn": 39, "lengthCm": 99.1, "hipIn": 38, "hipCm": 96.5}, {"size": "L", "waistIn": 32, "waistCm": 81.3, "lengthIn": 39, "lengthCm": 99.1, "hipIn": 40, "hipCm": 101.6}, {"size": "XL", "waistIn": 34, "waistCm": 86.4, "lengthIn": 40, "lengthCm": 101.6, "hipIn": 42, "hipCm": 106.7}, {"size": "2XL", "waistIn": 36, "waistCm": 91.4, "lengthIn": 40, "lengthCm": 101.6, "hipIn": 44, "hipCm": 111.8}] },
    kids: { tops: [{"size": "0-6M", "chestIn": 18, "chestCm": 45.7, "lengthIn": 12, "lengthCm": 30.5, "shoulderIn": 7.5, "shoulderCm": 19.1}, {"size": "1-2Y", "chestIn": 21, "chestCm": 53.3, "lengthIn": 15, "lengthCm": 38.1, "shoulderIn": 8.5, "shoulderCm": 21.6}, {"size": "3-4Y", "chestIn": 23, "chestCm": 58.4, "lengthIn": 17, "lengthCm": 43.2, "shoulderIn": 9.5, "shoulderCm": 24.1}, {"size": "5-6Y", "chestIn": 25, "chestCm": 63.5, "lengthIn": 19, "lengthCm": 48.3, "shoulderIn": 10.5, "shoulderCm": 26.7}, {"size": "7-8Y", "chestIn": 27, "chestCm": 68.6, "lengthIn": 21, "lengthCm": 53.3, "shoulderIn": 11.5, "shoulderCm": 29.2}, {"size": "9-10Y", "chestIn": 29, "chestCm": 73.7, "lengthIn": 23, "lengthCm": 58.4, "shoulderIn": 12.5, "shoulderCm": 31.8}, {"size": "11-12Y", "chestIn": 31, "chestCm": 78.7, "lengthIn": 25, "lengthCm": 63.5, "shoulderIn": 13.5, "shoulderCm": 34.3}], bottoms: [{"size": "0-6M", "waistIn": 17, "waistCm": 43.2, "lengthIn": 14, "lengthCm": 35.6, "hipIn": 19, "hipCm": 48.3}, {"size": "1-2Y", "waistIn": 19, "waistCm": 48.3, "lengthIn": 18, "lengthCm": 45.7, "hipIn": 21, "hipCm": 53.3}, {"size": "3-4Y", "waistIn": 20, "waistCm": 50.8, "lengthIn": 21, "lengthCm": 53.3, "hipIn": 23, "hipCm": 58.4}, {"size": "5-6Y", "waistIn": 21, "waistCm": 53.3, "lengthIn": 24, "lengthCm": 61.0, "hipIn": 25, "hipCm": 63.5}, {"size": "7-8Y", "waistIn": 22, "waistCm": 55.9, "lengthIn": 27, "lengthCm": 68.6, "hipIn": 27, "hipCm": 68.6}, {"size": "9-10Y", "waistIn": 23, "waistCm": 58.4, "lengthIn": 30, "lengthCm": 76.2, "hipIn": 29, "hipCm": 73.7}, {"size": "11-12Y", "waistIn": 24, "waistCm": 61.0, "lengthIn": 33, "lengthCm": 83.8, "hipIn": 31, "hipCm": 78.7}] },
  };
  const topsSizes = CHARTS[department]?.tops || menTops;
  const bottomsSizes = CHARTS[department]?.bottoms || menBottoms;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
        onClick={onClose}
      />

      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden z-10 border border-neutral-200">
        {/* Curvy Header */}
        <div className="px-6 py-5 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
              <Ruler className="w-4 h-4" />
            </div>
            <h3 className="text-base font-black text-neutral-900 uppercase tracking-tight">
              DSS Size & Fit Guide
            </h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-200/70 hover:bg-neutral-300 flex items-center justify-center text-neutral-600 hover:text-black transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls: Type Tabs & Units with Curvy Pills */}
        <div className="px-6 py-3.5 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between flex-wrap gap-2">
          <div className="flex bg-neutral-200/80 p-1 rounded-full text-xs font-bold">
            <button
              onClick={() => setTab('tops')}
              className={`px-4 py-1.5 rounded-full transition-all duration-300 ${
                tab === 'tops' ? 'bg-white text-black shadow-xs font-black' : 'text-neutral-600 hover:text-black'
              }`}
            >
              T-Shirts & Tops
            </button>
            <button
              onClick={() => setTab('bottoms')}
              className={`px-4 py-1.5 rounded-full transition-all duration-300 ${
                tab === 'bottoms' ? 'bg-white text-black shadow-xs font-black' : 'text-neutral-600 hover:text-black'
              }`}
            >
              Cargos & Bottoms
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-600">
            <span>Unit:</span>
            <button
              onClick={() => setUnit('inches')}
              className={`px-3 py-1 rounded-full text-[11px] font-black transition-all ${
                unit === 'inches' ? 'bg-black text-white shadow-xs' : 'bg-neutral-200 text-neutral-700'
              }`}
            >
              IN
            </button>
            <button
              onClick={() => setUnit('cm')}
              className={`px-3 py-1 rounded-full text-[11px] font-black transition-all ${
                unit === 'cm' ? 'bg-black text-white shadow-xs' : 'bg-neutral-200 text-neutral-700'
              }`}
            >
              CM
            </button>
          </div>
        </div>

        {/* Size Table */}
        <div className="p-6 overflow-x-auto">
          {tab === 'tops' ? (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-400 font-black uppercase tracking-wider">
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">Chest ({unit})</th>
                  <th className="py-2.5 px-3">Length ({unit})</th>
                  <th className="py-2.5 px-3">Shoulder ({unit})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 font-semibold text-neutral-800">
                {topsSizes.map((row) => (
                  <tr key={row.size} className="hover:bg-neutral-50 rounded-xl">
                    <td className="py-3 px-3 font-black text-black">{row.size}</td>
                    <td className="py-3 px-3">{unit === 'inches' ? row.chestIn : row.chestCm}</td>
                    <td className="py-3 px-3">{unit === 'inches' ? row.lengthIn : row.lengthCm}</td>
                    <td className="py-3 px-3">{unit === 'inches' ? row.shoulderIn : row.shoulderCm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-400 font-black uppercase tracking-wider">
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">Waist ({unit})</th>
                  <th className="py-2.5 px-3">Length ({unit})</th>
                  <th className="py-2.5 px-3">Hip ({unit})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 font-semibold text-neutral-800">
                {bottomsSizes.map((row) => (
                  <tr key={row.size} className="hover:bg-neutral-50">
                    <td className="py-3 px-3 font-black text-black">{row.size}</td>
                    <td className="py-3 px-3">{unit === 'inches' ? row.waistIn : row.waistCm}</td>
                    <td className="py-3 px-3">{unit === 'inches' ? row.lengthIn : row.lengthCm}</td>
                    <td className="py-3 px-3">{unit === 'inches' ? row.hipIn : row.hipCm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <div className="mt-5 p-4 bg-neutral-50 rounded-2xl border border-neutral-200 text-[11px] text-neutral-600 space-y-1">
            <p className="font-black text-neutral-900">Fit tip:</p>
            <p>Between two sizes? Pick the larger one for a relaxed fit. Kids sizes go by age; for a growing child, choose one size up. Sarees are free size and come with an unstitched blouse piece.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
