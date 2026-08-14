'use client';

import React, { useState } from 'react';
import { 
  Router, 
  Network, 
  Monitor, 
  Laptop, 
  Server, 
  Cpu, 
  PlusCircle,
  Wifi,
  Cloud,
  Radio,
  Zap,
  Cable as CableIcon,
  Activity,
  Disc,
  Minus
} from 'lucide-react';
import { DeviceType, CableType } from '@/types/network';

interface DeviceCatalogProps {
  onAddDevice: (type: DeviceType, model?: string) => void;
  onSelectCableType?: (cableType: CableType) => void;
  selectedCableType?: CableType;
}

interface CatalogDeviceEntry {
  category: 'devices';
  type: DeviceType;
  name: string;
  model: string;
  icon: React.FC<{ className?: string }>;
  color: string;
  desc: string;
}

interface CatalogCableEntry {
  category: 'cables';
  cableType: CableType;
  name: string;
  model: string;
  icon: React.FC<{ className?: string }>;
  color: string;
  desc: string;
}

type CatalogItem = CatalogDeviceEntry | CatalogCableEntry;

const CATEGORIES: { id: string; label: string; items: CatalogItem[] }[] = [
  {
    id: 'routers',
    label: 'Routers',
    items: [
      { category: 'devices', type: 'router', name: 'Cisco 2911', model: '2911 ISR', icon: Router, color: 'from-blue-600 to-indigo-700', desc: 'Integrated Services Router' },
      { category: 'devices', type: 'router', name: 'Cisco 1941', model: '1941 ISR', icon: Router, color: 'from-blue-700 to-cyan-800', desc: 'Compact Modular Router' },
      { category: 'devices', type: 'router', name: 'Cisco 4331', model: '4331 ISR', icon: Router, color: 'from-indigo-600 to-purple-800', desc: 'High Performance Enterprise Router' },
    ]
  },
  {
    id: 'switches',
    label: 'Switches',
    items: [
      { category: 'devices', type: 'switch', name: 'Cisco 2960', model: '2960 Catalyst [Layer 2]', icon: Network, color: 'from-cyan-600 to-teal-700', desc: '24-Port Layer 2 Managed Switch' },
      { category: 'devices', type: 'switch', name: 'Cisco 3560', model: '3560 L3 Switch [Layer 3]', icon: Network, color: 'from-emerald-600 to-teal-800', desc: '24-Port Layer 3 Multilayer Switch with SVI Routing' },
      { category: 'devices', type: 'switch', name: 'Cisco 3650', model: '3650 Catalyst [Layer 3]', icon: Network, color: 'from-teal-600 to-cyan-700', desc: 'Gigabit Layer 3 Multilayer Switch' },
      { category: 'devices', type: 'switch', name: 'Cisco 2950', model: '2950-24 Switch [Layer 2]', icon: Network, color: 'from-blue-600 to-cyan-700', desc: '24-Port FastEthernet Layer 2 Switch' },
      { category: 'devices', type: 'switch', name: '3-Port Unmanaged', model: '3-Port Unmanaged Switch', icon: Network, color: 'from-sky-500 to-blue-600', desc: '3-Port Plug-and-Play Unmanaged Desktop Switch' },
      { category: 'devices', type: 'switch', name: '5-Port Unmanaged', model: '5-Port Unmanaged Switch', icon: Network, color: 'from-teal-500 to-emerald-600', desc: '5-Port Gigabit Unmanaged Desktop Switch' },
      { category: 'devices', type: 'switch', name: '8-Port Unmanaged', model: '8-Port Unmanaged Switch', icon: Network, color: 'from-indigo-500 to-cyan-600', desc: '8-Port Unmanaged Compact Switch' },
      { category: 'devices', type: 'switch', name: 'IE-3000', model: 'IE-3000 Industrial [Layer 2]', icon: Network, color: 'from-sky-600 to-teal-700', desc: '8-Port Industrial Ethernet Switch' },
      { category: 'devices', type: 'hub', name: 'Generic Hub', model: 'Multi-port Hub [Layer 1]', icon: Cpu, color: 'from-slate-600 to-slate-800', desc: 'Ethernet Broadcast Hub' },
    ]
  },
  {
    id: 'cables',
    label: 'Connections & Cables',
    items: [
      { category: 'cables', cableType: 'auto', name: 'Auto Choose', model: 'Auto Detect', icon: Zap, color: 'from-amber-500 to-yellow-600', desc: 'Automatically Select Connection Type' },
      { category: 'cables', cableType: 'straight', name: 'Copper Straight', model: 'Straight-Through', icon: Minus, color: 'from-slate-700 to-slate-900', desc: 'Connect Different Device Types (PC -> Switch)' },
      { category: 'cables', cableType: 'cross', name: 'Copper Crossover', model: 'Crossover Link', icon: CableIcon, color: 'from-orange-600 to-amber-700', desc: 'Connect Similar Device Types (PC -> PC, Router -> Router)' },
      { category: 'cables', cableType: 'fiber', name: 'Fiber Optic', model: 'Glass Fiber', icon: Disc, color: 'from-yellow-400 to-amber-500', desc: 'High-speed Fiber Optic Backbone' },
      { category: 'cables', cableType: 'console', name: 'Console Cable', model: 'RJ45 to DB9', icon: CableIcon, color: 'from-sky-500 to-cyan-600', desc: 'Serial Management Console Cable' },
      { category: 'cables', cableType: 'serial', name: 'Serial DCE/DTE', model: 'Serial V.35', icon: Activity, color: 'from-rose-600 to-red-700', desc: 'WAN Serial Connection' },
      { category: 'cables', cableType: 'coaxial', name: 'Coaxial Cable', model: 'Coax 75 Ohm', icon: CableIcon, color: 'from-indigo-600 to-blue-700', desc: 'Broadband Coaxial Cable' },
    ]
  },
  {
    id: 'wireless',
    label: 'Wireless',
    items: [
      { category: 'devices', type: 'access-point', name: 'Aironet AP', model: 'Aironet 3702', icon: Radio, color: 'from-teal-600 to-emerald-700', desc: 'Dual-Band Wi-Fi Access Point' },
      { category: 'devices', type: 'wireless-router', name: 'Home Router', model: 'Linksys WRT300N', icon: Wifi, color: 'from-sky-600 to-blue-700', desc: 'Wireless N Broadband Router' },
    ]
  },
  {
    id: 'end-devices',
    label: 'End Devices',
    items: [
      { category: 'devices', type: 'pc', name: 'PC Workstation', model: 'Standard Desktop', icon: Monitor, color: 'from-violet-600 to-purple-700', desc: 'Ethernet PC Client' },
      { category: 'devices', type: 'laptop', name: 'Wireless Laptop', model: 'Laptop PC', icon: Laptop, color: 'from-fuchsia-600 to-pink-700', desc: 'Wi-Fi / Ethernet Laptop' },
      { category: 'devices', type: 'server', name: 'Server', model: 'HTTP/DHCP/DNS', icon: Server, color: 'from-amber-600 to-orange-700', desc: 'Multi-Service Network Server' },
      { category: 'devices', type: 'cloud', name: 'WAN Cloud', model: 'Internet Cloud', icon: Cloud, color: 'from-slate-600 to-slate-700', desc: 'WAN Internet Emulation' },
    ]
  }
];

export const DeviceCatalog: React.FC<DeviceCatalogProps> = ({ 
  onAddDevice, 
  onSelectCableType,
  selectedCableType 
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('routers');

  const currentCat = CATEGORIES.find(c => c.id === activeCategory) || CATEGORIES[0];

  return (
    <div className="h-24 bg-slate-900/95 backdrop-blur border-t border-slate-800 flex flex-col justify-between px-4 py-2 select-none z-20 shadow-2xl">
      {/* Category Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-800 pb-1">
        <div className="w-2 h-2 rounded-full bg-indigo-500 animate-ping mr-1" />
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-3">Device & Cable Palette</span>
        {CATEGORIES.map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
              activeCategory === cat.id
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Item Palette Buttons */}
      <div className="flex items-center space-x-3 overflow-x-auto py-1 no-scrollbar">
        {currentCat.items.map((item, idx) => {
          const Icon = item.icon;
          const isSelectedCable = item.category === 'cables' && selectedCableType === item.cableType;

          return (
            <button
              key={idx}
              draggable={item.category === 'devices'}
              onDragStart={(e) => {
                if (item.category === 'devices') {
                  e.dataTransfer.setData('application/json', JSON.stringify({ type: item.type, model: item.model }));
                  e.dataTransfer.effectAllowed = 'copy';
                }
              }}
              onClick={() => {
                if (item.category === 'devices') {
                  onAddDevice(item.type, item.model);
                } else if (item.category === 'cables' && onSelectCableType) {
                  onSelectCableType(item.cableType);
                }
              }}
              className={`group flex items-center space-x-2 px-3 py-1.5 rounded-xl border transition-all transform hover:-translate-y-0.5 ${
                isSelectedCable
                  ? 'bg-indigo-950 border-indigo-500 shadow-lg ring-2 ring-indigo-500/40'
                  : 'bg-slate-800/90 hover:bg-slate-800 border-slate-700/80 hover:border-indigo-500/50 shadow'
              } ${item.category === 'devices' ? 'cursor-grab active:cursor-grabbing' : ''}`}
              title={`${item.desc} (Click or Drag onto Canvas)`}
            >
              <div className={`w-7 h-7 rounded-lg bg-gradient-to-br ${item.color} flex items-center justify-center shadow-inner`}>
                <Icon className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-200 group-hover:text-indigo-300">
                  {item.name}
                </p>
                <p className="text-[9px] text-slate-400 font-mono">{item.model}</p>
              </div>
              <PlusCircle className="w-3.5 h-3.5 text-slate-500 group-hover:text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity ml-1" />
            </button>
          );
        })}
      </div>
    </div>
  );
};
