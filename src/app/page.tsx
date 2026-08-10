'use client';

import React, { useState } from 'react';
import { 
  NetworkDevice, 
  Cable, 
  Packet, 
  SimulationEvent, 
  CanvasMode, 
  DeviceType, 
  CableType,
  PacketFilterOptions 
} from '@/types/network';
import { LAB_PRESETS, LabPreset } from '@/lib/simulation/LabPresets';
import { generateMAC } from '@/lib/simulation/ipUtils';
import { createPingPacket } from '@/lib/simulation/Engine';
import { TopologyCanvas } from '@/components/TopologyCanvas';
import { DeviceModal } from '@/components/DeviceModal';
import { SubnetCalculatorModal } from '@/components/SubnetCalculatorModal';
import GoogleAdBanner from '@/components/GoogleAdBanner';
import { 
  Share2, 
  Folder, 
  Save, 
  RotateCcw, 
  Play, 
  Square, 
  Bell, 
  Moon, 
  Sun,
  Search, 
  Filter, 
  MousePointer, 
  Hand, 
  Link, 
  Pencil, 
  Eraser, 
  Crop, 
  Type, 
  FileText, 
  MoreHorizontal,
  Plus, 
  Minus, 
  Maximize2,
  ChevronDown,
  Router,
  Network,
  Cpu,
  Radio,
  Server,
  Cloud,
  Wifi,
  Monitor,
  Laptop,
  Printer,
  Phone,
  Camera,
  Zap,
  SlidersHorizontal,
  CheckCircle2,
  PanelLeft,
  PanelRight,
  PanelBottom,
  ChevronUp
} from 'lucide-react';

export default function Home() {
  const defaultLab = LAB_PRESETS[0];
  const [devices, setDevices] = useState<NetworkDevice[]>(defaultLab.devices);
  const [cables, setCables] = useState<Cable[]>(defaultLab.cables);
  const [packets, setPackets] = useState<Packet[]>([]);
  const [events, setEvents] = useState<SimulationEvent[]>([]);

  // Layout Panel Visibility Toggles
  const [showLeftSidebar, setShowLeftSidebar] = useState<boolean>(true);
  const [showRightSidebar, setShowRightSidebar] = useState<boolean>(true);
  const [showBottomDrawer, setShowBottomDrawer] = useState<boolean>(true);

  // Canvas Mode & Selection
  const [mode, setMode] = useState<CanvasMode>('select');
  const [selectedDevice, setSelectedDevice] = useState<NetworkDevice | null>(null);
  const [selectedCableType, setSelectedCableType] = useState<CableType>('auto');

  // Simulation Controls
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [simulationMode, setSimulationMode] = useState<'realtime' | 'step'>('realtime');
  const [simulationSpeed, setSimulationSpeed] = useState<number>(50);

  // Tabs & Views
  const [catalogCategory, setCatalogCategory] = useState<'all' | 'network' | 'end' | 'security'>('all');
  const [activeCatalogTab, setActiveCatalogTab] = useState<'devices' | 'connections' | 'topology' | 'templates' | 'seyed' | 'settings' | 'help'>('devices');
  const [activeLogTab, setActiveLogTab] = useState<'log' | 'event' | 'cli'>('log');
  const [activePropTab, setActivePropTab] = useState<'properties' | 'config' | 'attributes'>('properties');
  const [isSubnetCalcOpen, setIsSubnetCalcOpen] = useState(false);

  // Search input
  const [deviceSearch, setDeviceSearch] = useState('');

  // Add Device
  const handleAddDevice = (type: DeviceType, model?: string, posX?: number, posY?: number) => {
    const count = devices.filter(d => d.type === type).length + 1;
    const nameMap: Record<DeviceType, string> = {
      router: `R${count}`,
      switch: `SW${count}`,
      pc: `PC${count}`,
      laptop: `Laptop${count}`,
      server: `Server${count}`,
      hub: `Hub${count}`,
      'wireless-router': `WR${count}`,
      'access-point': `AP${count}`,
      cloud: `Cloud${count}`
    };

    const newId = `dev-${Date.now()}`;
    const newMac = generateMAC();

    const newDevice: NetworkDevice = {
      id: newId,
      name: nameMap[type],
      model: model || (type === 'router' ? 'ISR 4321' : type === 'switch' ? 'WS-C2960' : `${type.toUpperCase()}-Standard`),
      type,
      x: posX !== undefined ? posX : (350 + (count * 20)),
      y: posY !== undefined ? posY : (220 + (count * 20)),
      interfaces: type === 'switch'
        ? Array.from({ length: 24 }).map((_, i) => ({
            id: `fa0/${i + 1}`,
            name: `FastEthernet0/${i + 1}`,
            type: 'FastEthernet' as any,
            ipAddress: '',
            subnetMask: '',
            macAddress: generateMAC(),
            status: 'up' as const,
            connectedTo: null
          }))
        : type === 'router'
        ? [
            { id: 'gi0/0/0', name: 'GigabitEthernet0/0/0', type: 'GigabitEthernet' as any, ipAddress: '192.168.1.1', subnetMask: '255.255.255.0', macAddress: newMac, status: 'up', connectedTo: null },
            { id: 'gi0/0/1', name: 'GigabitEthernet0/0/1', type: 'GigabitEthernet' as any, ipAddress: '', subnetMask: '', macAddress: generateMAC(), status: 'up', connectedTo: null }
          ]
        : [
            { id: 'fa0', name: 'FastEthernet0', type: 'FastEthernet' as any, ipAddress: `192.168.1.${100 + count}`, subnetMask: '255.255.255.0', macAddress: newMac, status: 'up', connectedTo: null }
          ],
      gateway: type === 'pc' || type === 'laptop' || type === 'server' ? '192.168.1.1' : undefined,
      routingTable: [],
      arpTable: [],
      cliHistory: [],
      cliMode: 'user'
    };

    setDevices(prev => [...prev, newDevice]);
    setSelectedDevice(newDevice);
  };

  const handleUpdatePosition = (id: string, x: number, y: number) => {
    setDevices(prev => prev.map(d => d.id === id ? { ...d, x, y } : d));
  };

  const handleConnectPorts = (
    fromDevId: string,
    fromIntId: string,
    toDevId: string,
    toIntId: string,
    cableType: CableType
  ) => {
    let resolvedType = cableType;
    if (resolvedType === 'auto') {
      const fromDev = devices.find(d => d.id === fromDevId);
      const toDev = devices.find(d => d.id === toDevId);
      if (fromDev && toDev && fromDev.type === toDev.type) resolvedType = 'cross';
      else resolvedType = 'straight';
    }

    const cableId = `cable-${Date.now()}`;
    const newCable: Cable = {
      id: cableId,
      fromDeviceId: fromDevId,
      fromInterfaceId: fromIntId,
      toDeviceId: toDevId,
      toInterfaceId: toIntId,
      type: resolvedType,
      status: 'up'
    };

    setCables(prev => [...prev, newCable]);
    setDevices(prev => prev.map(d => {
      if (d.id === fromDevId) {
        return {
          ...d,
          interfaces: d.interfaces.map(i => i.id === fromIntId ? { ...i, connectedTo: { deviceId: toDevId, interfaceId: toIntId } } : i)
        };
      }
      if (d.id === toDevId) {
        return {
          ...d,
          interfaces: d.interfaces.map(i => i.id === toIntId ? { ...i, connectedTo: { deviceId: fromDevId, interfaceId: fromIntId } } : i)
        };
      }
      return d;
    }));
  };

  const handleDeleteDevice = (id: string) => {
    setDevices(prev => prev.filter(d => d.id !== id));
    setCables(prev => prev.filter(c => c.fromDeviceId !== id && c.toDeviceId !== id));
    if (selectedDevice?.id === id) setSelectedDevice(null);
  };

  const handleDeleteCable = (cableId: string) => {
    const cable = cables.find(c => c.id === cableId);
    if (cable) {
      setDevices(prev => prev.map(d => {
        if (d.id === cable.fromDeviceId) {
          return { ...d, interfaces: d.interfaces.map(i => i.id === cable.fromInterfaceId ? { ...i, connectedTo: null } : i) };
        }
        if (d.id === cable.toDeviceId) {
          return { ...d, interfaces: d.interfaces.map(i => i.id === cable.toInterfaceId ? { ...i, connectedTo: null } : i) };
        }
        return d;
      }));
    }
    setCables(prev => prev.filter(c => c.id !== cableId));
  };

  const handleInitiatePing = (srcDev: NetworkDevice, targetIp?: string) => {
    let destIp = targetIp;
    if (!destIp) {
      const otherDev = devices.find(d => d.id !== srcDev.id && d.interfaces.some(i => i.ipAddress));
      const targetIface = otherDev?.interfaces.find(i => i.ipAddress);
      destIp = targetIface?.ipAddress || '192.168.1.1';
    }

    const { packet, event } = createPingPacket(srcDev, destIp, devices, cables);
    setEvents(prev => [event, ...prev]);
    if (packet) setPackets(prev => [...prev, packet]);
  };

  // Right Side Device Inspector Active Device
  const activeInspectorDev = selectedDevice || devices[0] || null;

  return (
    <div className="w-screen h-screen flex flex-col bg-[#f8fafc] text-slate-800 font-sans select-none overflow-hidden">
      {/* 1. TOP HEADER NAVBAR */}
      <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between z-30 shadow-xs">
        {/* Brand & Project Name */}
        <div className="flex items-center space-x-6">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm text-slate-900 leading-tight">NetSim</h1>
              <p className="text-[10px] text-slate-400 font-medium">Network Simulator</p>
            </div>
          </div>

          <div className="h-5 w-px bg-slate-200" />

          {/* Project Dropdown & Autosave status */}
          <div className="flex items-center space-x-3">
            <button className="flex items-center space-x-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 transition">
              <Folder className="w-3.5 h-3.5 text-slate-500" />
              <span>My Project</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />
            </button>

            <div className="flex items-center space-x-1.5 text-emerald-600 text-[11px] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Autosaved 2 min ago</span>
            </div>
          </div>
        </div>

        {/* Action Controls & User Header Options */}
        <div className="flex items-center space-x-3">
          <button className="flex items-center space-x-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg shadow-2xs">
            <Save className="w-3.5 h-3.5 text-slate-500" />
            <span>Save</span>
          </button>

          <div className="flex items-center space-x-1 border-r border-slate-200 pr-3">
            <button className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg">
              <RotateCcw className="w-4 h-4" />
            </button>
            <button className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg">
              <RotateCcw className="w-4 h-4 transform scale-x-[-1]" />
            </button>
          </div>

          <button 
            onClick={() => setIsSimulating(!isSimulating)}
            className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-1.5 rounded-lg shadow-md shadow-blue-600/20 transition"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Run Simulation</span>
          </button>

          <button className="flex items-center space-x-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg">
            <Square className="w-3 h-3 text-slate-400" />
            <span>Stop</span>
          </button>

          {/* Panel Visibility Toggle Controls */}
          <div className="flex items-center space-x-1 border-l border-slate-200 pl-3">
            <button
              onClick={() => setShowLeftSidebar(!showLeftSidebar)}
              className={`p-1.5 rounded-lg transition ${showLeftSidebar ? 'bg-blue-50 text-blue-600 border border-blue-200' : 'text-slate-400 hover:bg-slate-100'}`}
              title="Toggle Left Devices Catalog Panel"
            >
              <PanelLeft className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowBottomDrawer(!showBottomDrawer)}
              className={`p-1.5 rounded-lg transition ${showBottomDrawer ? 'bg-blue-50 text-blue-600 border border-blue-200' : 'text-slate-400 hover:bg-slate-100'}`}
              title="Toggle Bottom Simulation Log Drawer"
            >
              <PanelBottom className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowRightSidebar(!showRightSidebar)}
              className={`p-1.5 rounded-lg transition ${showRightSidebar ? 'bg-blue-50 text-blue-600 border border-blue-200' : 'text-slate-400 hover:bg-slate-100'}`}
              title="Toggle Right Properties & Config Panel"
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center space-x-2 border-l border-slate-200 pl-3">
            <button className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg relative">
              <Bell className="w-4 h-4" />
              <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-blue-600 rounded-full" />
            </button>
            <button className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg">
              <Moon className="w-4 h-4" />
            </button>
            <div className="w-7 h-7 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-xs shadow">
              AD
            </div>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* 2. LEFT SIDEBAR (Icon Rail + Palette Panel) */}
        {showLeftSidebar && (
          <div className="flex z-20 shadow-xs border-r border-slate-200 bg-white">
          {/* Vertical Icon Rail */}
          <div className="w-14 bg-white border-r border-slate-200 flex flex-col items-center py-3 space-y-4 text-slate-500 text-xs">
            <button 
              onClick={() => setActiveCatalogTab('devices')}
              className={`p-2.5 rounded-xl flex flex-col items-center gap-1 ${activeCatalogTab === 'devices' ? 'bg-blue-50 text-blue-600 font-bold' : 'hover:bg-slate-50'}`}
            >
              <div className="grid grid-cols-2 gap-0.5 w-4 h-4">
                <div className="bg-current rounded-xs" />
                <div className="bg-current rounded-xs" />
                <div className="bg-current rounded-xs" />
                <div className="bg-current rounded-xs" />
              </div>
              <span className="text-[10px]">Devices</span>
            </button>

            <button 
              onClick={() => setActiveCatalogTab('connections')}
              className={`p-2.5 rounded-xl flex flex-col items-center gap-1 ${activeCatalogTab === 'connections' ? 'bg-blue-50 text-blue-600 font-bold' : 'hover:bg-slate-50'}`}
            >
              <Link className="w-4 h-4" />
              <span className="text-[9px]">Connections</span>
            </button>

            <button 
              onClick={() => setActiveCatalogTab('topology')}
              className={`p-2.5 rounded-xl flex flex-col items-center gap-1 ${activeCatalogTab === 'topology' ? 'bg-blue-50 text-blue-600 font-bold' : 'hover:bg-slate-50'}`}
            >
              <Share2 className="w-4 h-4" />
              <span className="text-[9px]">Topology</span>
            </button>

            <button 
              onClick={() => setActiveCatalogTab('templates')}
              className={`p-2.5 rounded-xl flex flex-col items-center gap-1 ${activeCatalogTab === 'templates' ? 'bg-blue-50 text-blue-600 font-bold' : 'hover:bg-slate-50'}`}
            >
              <FileText className="w-4 h-4" />
              <span className="text-[9px]">Templates</span>
            </button>

            <button 
              onClick={() => setActiveCatalogTab('seyed')}
              className={`p-2.5 rounded-xl flex flex-col items-center gap-1 ${activeCatalogTab === 'seyed' ? 'bg-blue-50 text-blue-600 font-bold' : 'hover:bg-slate-50'}`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="text-[9px]">Seyed</span>
            </button>

            <div className="flex-1" />

            <button 
              onClick={() => setActiveCatalogTab('settings')}
              className="p-2.5 rounded-xl flex flex-col items-center gap-1 hover:bg-slate-50"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="text-[9px]">Settings</span>
            </button>

            <button 
              onClick={() => setActiveCatalogTab('help')}
              className="p-2.5 rounded-xl flex flex-col items-center gap-1 hover:bg-slate-50"
            >
              <Square className="w-4 h-4 rounded-full" />
              <span className="text-[9px]">Help</span>
            </button>
          </div>

          {/* Left Expanded Drawer Palette */}
          <div className="w-64 bg-slate-50/50 flex flex-col p-3 border-r border-slate-200 overflow-y-auto">
            {/* Search Input */}
            <div className="relative mb-3">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search devices..."
                value={deviceSearch}
                onChange={e => setDeviceSearch(e.target.value)}
                className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-8 py-1.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <Filter className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5 cursor-pointer" />
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center space-x-1 mb-3 overflow-x-auto no-scrollbar">
              {(['all', 'network', 'end', 'security'] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => setCatalogCategory(cat)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize transition ${
                    catalogCategory === cat
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  {cat === 'end' ? 'End Devices' : cat}
                </button>
              ))}
            </div>

            {/* Sidebar Google Ad Placement */}
            <GoogleAdBanner adSlot="9662663753" className="my-2 bg-white rounded-xl border border-slate-200 p-1 shadow-2xs" />

            {/* Devices Section */}
            {(catalogCategory === 'all' || catalogCategory === 'network') && (
              <div className="mb-4">
                <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2.5 px-1">
                  Network Devices
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  <button 
                    onClick={() => handleAddDevice('router', 'ISR 4321')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Router className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Router</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('switch', 'WS-C2960')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Network className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Switch</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('hub')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Cpu className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Hub</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('wireless-router')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Radio className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 text-center leading-tight">Wireless Router</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('router', 'ASA 5506-X')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Zap className="w-6 h-6 text-red-500" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Firewall</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('server')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Server className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Server</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('cloud')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Cloud className="w-6 h-6 text-sky-500" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Cloud</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('access-point')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Wifi className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 text-center leading-tight">Access Point</span>
                  </button>
                </div>
              </div>
            )}

            {/* End Devices Section */}
            {(catalogCategory === 'all' || catalogCategory === 'end') && (
              <div className="mb-4">
                <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2.5 px-1">
                  End Devices
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  <button 
                    onClick={() => handleAddDevice('pc')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Monitor className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">PC</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('laptop')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Laptop className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Laptop</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('server')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Server className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Server</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('pc')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Printer className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Printer</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('pc')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Phone className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">IP Phone</span>
                  </button>

                  <button 
                    onClick={() => handleAddDevice('pc')}
                    className="flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-xl hover:border-blue-400 hover:shadow-md transition group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-1 group-hover:scale-105 transition">
                      <Camera className="w-6 h-6 text-blue-600" />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-700">Camera</span>
                  </button>
                </div>
              </div>
            )}

            {/* Connections Section */}
            <div className="mb-4">
              <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2.5 px-1">
                Connections
              </h4>
              <div className="grid grid-cols-3 gap-2">
                <button 
                  onClick={() => { setSelectedCableType('auto'); setMode('connect'); }}
                  className={`flex flex-col items-center justify-center p-2 bg-white border rounded-xl hover:border-blue-400 transition ${selectedCableType === 'auto' && mode === 'connect' ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200'}`}
                >
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center mb-1">
                    <Zap className="w-4 h-4 text-blue-600" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-700">Auto</span>
                </button>

                <button 
                  onClick={() => { setSelectedCableType('straight'); setMode('connect'); }}
                  className={`flex flex-col items-center justify-center p-2 bg-white border rounded-xl hover:border-blue-400 transition ${selectedCableType === 'straight' && mode === 'connect' ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200'}`}
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center mb-1">
                    <div className="w-4 h-0.5 bg-amber-500" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-700 text-center leading-tight">Copper Straight</span>
                </button>

                <button 
                  onClick={() => { setSelectedCableType('cross'); setMode('connect'); }}
                  className={`flex flex-col items-center justify-center p-2 bg-white border rounded-xl hover:border-blue-400 transition ${selectedCableType === 'cross' && mode === 'connect' ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200'}`}
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center mb-1">
                    <div className="w-4 h-0.5 bg-emerald-500 border-b border-dashed" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-700 text-center leading-tight">Copper Cross</span>
                </button>

                <button 
                  onClick={() => { setSelectedCableType('fiber'); setMode('connect'); }}
                  className={`flex flex-col items-center justify-center p-2 bg-white border rounded-xl hover:border-blue-400 transition ${selectedCableType === 'fiber' && mode === 'connect' ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200'}`}
                >
                  <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center mb-1">
                    <div className="w-4 h-0.5 bg-orange-500" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-700">Fiber</span>
                </button>

                <button 
                  onClick={() => { setSelectedCableType('serial'); setMode('connect'); }}
                  className={`flex flex-col items-center justify-center p-2 bg-white border rounded-xl hover:border-blue-400 transition ${selectedCableType === 'serial' && mode === 'connect' ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200'}`}
                >
                  <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center mb-1">
                    <div className="w-4 h-0.5 bg-red-500" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-700">Serial</span>
                </button>

                <button 
                  onClick={() => { setSelectedCableType('coaxial'); setMode('connect'); }}
                  className={`flex flex-col items-center justify-center p-2 bg-white border rounded-xl hover:border-blue-400 transition ${selectedCableType === 'coaxial' && mode === 'connect' ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200'}`}
                >
                  <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center mb-1">
                    <div className="w-4 h-0.5 bg-sky-500" />
                  </div>
                  <span className="text-[10px] font-semibold text-slate-700">Wireless</span>
                </button>
              </div>
            </div>

            <button 
              onClick={() => handleAddDevice('pc')}
              className="mt-auto w-full py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center justify-center space-x-1.5"
            >
              <Plus className="w-4 h-4 text-slate-500" />
              <span>Add Custom Device</span>
            </button>
          </div>
        </div>
        )}

        {/* 3. CENTER WORKSPACE (Canvas + Top Controls Toolbar + Bottom Log Drawer) */}
        <div className="flex-1 flex flex-col relative bg-[#f1f5f9] overflow-hidden">
          {/* Top Canvas Action Bar (Blue Pointer, Hand, Link, Pencil, Text, Note, etc.) */}
          <div className="absolute top-4 left-6 z-20 flex items-center space-x-1 bg-white border border-slate-200 p-1 rounded-xl shadow-md">
            <button 
              onClick={() => setMode('select')}
              className={`p-2 rounded-lg ${mode === 'select' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Select Tool"
            >
              <MousePointer className="w-4 h-4" />
            </button>

            <button 
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              title="Hand Pan Tool"
            >
              <Hand className="w-4 h-4" />
            </button>

            <button 
              onClick={() => setMode('connect')}
              className={`p-2 rounded-lg ${mode === 'connect' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Connect Link"
            >
              <Link className="w-4 h-4" />
            </button>

            <button 
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              title="Draw / Note"
            >
              <Pencil className="w-4 h-4" />
            </button>

            <button 
              onClick={() => setMode('delete')}
              className={`p-2 rounded-lg ${mode === 'delete' ? 'bg-rose-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Eraser / Delete"
            >
              <Eraser className="w-4 h-4" />
            </button>

            <div className="h-4 w-px bg-slate-200 mx-1" />

            <button className="p-2 rounded-lg text-slate-600 hover:bg-slate-100">
              <Crop className="w-4 h-4" />
            </button>

            <button className="p-2 rounded-lg text-slate-600 hover:bg-slate-100">
              <Type className="w-4 h-4" />
            </button>

            <button className="p-2 rounded-lg text-slate-600 hover:bg-slate-100">
              <FileText className="w-4 h-4" />
            </button>

            <button className="p-2 rounded-lg text-slate-600 hover:bg-slate-100">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>

          {/* Floating Mini Map Navigation Card (Top Right Canvas) */}
          <div className="absolute top-4 right-16 z-20 w-44 h-28 bg-white/90 backdrop-blur border border-slate-200 rounded-xl shadow-lg p-2 flex flex-col justify-between">
            <div className="w-full h-full bg-slate-100 rounded-lg border border-slate-200 relative overflow-hidden flex items-center justify-center">
              {/* Mini visual diagram representation */}
              <div className="w-8 h-8 rounded-full border-2 border-blue-400 flex items-center justify-center">
                <div className="w-2 h-2 bg-blue-600 rounded-full" />
              </div>
              <div className="absolute top-2 right-4 w-4 h-4 bg-red-400 rounded-xs" />
              <div className="absolute bottom-2 left-4 w-5 h-5 bg-blue-500 rounded-xs" />
            </div>
          </div>

          {/* Floating Canvas Zoom Controls (Middle Right) */}
          <div className="absolute top-36 right-6 z-20 flex flex-col space-y-1 bg-white border border-slate-200 p-1 rounded-xl shadow-md">
            <button className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg">
              <Plus className="w-4 h-4" />
            </button>
            <div className="w-full h-px bg-slate-200" />
            <button className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg">
              <Minus className="w-4 h-4" />
            </button>
            <div className="w-full h-px bg-slate-200" />
            <button className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg">
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          {/* Topology Canvas Container */}
          <div className="flex-1 relative">
            <TopologyCanvas
              devices={devices}
              cables={cables}
              packets={packets}
              mode={mode}
              onUpdateDevicePosition={handleUpdatePosition}
              onSelectDevice={(dev) => setSelectedDevice(dev)}
              onConnectPorts={handleConnectPorts}
              onDeleteDevice={handleDeleteDevice}
              onDeleteCable={handleDeleteCable}
              onSendPingFromDevice={handleInitiatePing}
              onAddDeviceAtPosition={handleAddDevice}
            />
          </div>

          {/* Bottom Simulation Log Drawer */}
          {showBottomDrawer && (
            <div className="h-56 bg-white border-t border-slate-200 flex flex-col z-20 shadow-lg">
              {/* Drawer Tabs Bar */}
              <div className="h-10 border-b border-slate-200 px-4 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center space-x-6 text-xs font-semibold">
                  <button
                    onClick={() => setActiveLogTab('log')}
                    className={`py-2 border-b-2 ${activeLogTab === 'log' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                  >
                    Simulation Log
                  </button>
                  <button
                    onClick={() => setActiveLogTab('event')}
                    className={`py-2 border-b-2 ${activeLogTab === 'event' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                  >
                    Event List
                  </button>
                  <button
                    onClick={() => setActiveLogTab('cli')}
                    className={`py-2 border-b-2 ${activeLogTab === 'cli' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                  >
                    CLI Console
                  </button>
                </div>

                <div className="flex items-center space-x-3 text-xs text-slate-500">
                  <button 
                    onClick={() => setEvents([])}
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded-md text-[11px] font-semibold hover:bg-slate-100"
                  >
                    Clear
                  </button>
                  <button className="flex items-center space-x-1 px-2.5 py-1 bg-white border border-slate-200 rounded-md text-[11px] font-semibold hover:bg-slate-100">
                    <span>Export</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Log Table View */}
              <div className="flex-1 overflow-y-auto font-mono text-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold border-b border-slate-200 sticky top-0">
                      <th className="py-2 px-4">Time</th>
                      <th className="py-2 px-4">Last Device</th>
                      <th className="py-2 px-4">Type</th>
                      <th className="py-2 px-4">Protocol</th>
                      <th className="py-2 px-4">Info</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {events.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400 font-sans text-xs">
                          No events logged. Run simulation or initiate ping to view activity log.
                        </td>
                      </tr>
                    ) : (
                      events.map(e => (
                        <tr key={e.id} className="hover:bg-blue-50/40 text-slate-700">
                          <td className="py-2 px-4 text-slate-400 text-[11px]">{e.time}</td>
                          <td className="py-2 px-4 font-semibold text-slate-800">{e.sourceDevice}</td>
                          <td className="py-2 px-4 font-bold text-blue-600">{e.packetType}</td>
                          <td className="py-2 px-4 text-blue-500">{e.packetType.split(' ')[0]}</td>
                          <td className="py-2 px-4 text-slate-600">{e.info}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Drawer Status Footer */}
              <div className="h-7 border-t border-slate-200 px-4 flex items-center justify-between text-[11px] bg-slate-50 text-slate-500 font-medium">
                <div className="flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Live Simulation</span>
                </div>
                <div>
                  Packets: <span className="font-bold text-slate-700">{packets.length}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 4. RIGHT SIDEBAR (Properties Panel & Simulation Controls) */}
        {showRightSidebar && (
          <div className="w-80 bg-white border-l border-slate-200 flex flex-col z-20 overflow-y-auto">
          {/* Top Tabs (Properties, Config, Attributes) */}
          <div className="h-11 border-b border-slate-200 px-4 flex items-center space-x-6 text-xs font-semibold text-slate-500 bg-slate-50/50">
            <button 
              onClick={() => setActivePropTab('properties')}
              className={`py-3 border-b-2 ${activePropTab === 'properties' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent hover:text-slate-800'}`}
            >
              Properties
            </button>
            <button 
              onClick={() => setActivePropTab('config')}
              className={`py-3 border-b-2 ${activePropTab === 'config' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent hover:text-slate-800'}`}
            >
              Config
            </button>
            <button 
              onClick={() => setActivePropTab('attributes')}
              className={`py-3 border-b-2 ${activePropTab === 'attributes' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent hover:text-slate-800'}`}
            >
              Attributes
            </button>
          </div>

          {/* Active Selected Device Summary Header */}
          {activeInspectorDev ? (
            <div className="p-4 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white shadow-md">
                    <Router className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 leading-tight">
                      {activeInspectorDev.name}
                    </h3>
                    <p className="text-xs text-slate-400 capitalize">{activeInspectorDev.type}</p>
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 text-xs text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Online</span>
                </div>
              </div>
            </div>
          ) : null}

          {/* Form Fields: Basic Information */}
          <div className="p-4 space-y-4 border-b border-slate-200">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Basic Information
            </h4>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <label className="text-slate-500 font-medium">Device Name</label>
                <input 
                  type="text" 
                  value={activeInspectorDev?.name || 'R1'} 
                  onChange={e => {
                    if (activeInspectorDev) {
                      setDevices(prev => prev.map(d => d.id === activeInspectorDev.id ? { ...d, name: e.target.value } : d));
                    }
                  }}
                  className="w-40 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="text-slate-500 font-medium">Device Type</label>
                <select className="w-40 bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-700 text-xs focus:outline-none">
                  <option>Router</option>
                  <option>Switch</option>
                  <option>PC</option>
                </select>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-slate-500 font-medium">Model</label>
                <select className="w-40 bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-700 text-xs focus:outline-none">
                  <option>ISR 4321</option>
                  <option>WS-C2960</option>
                </select>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-slate-500 font-medium">Hostname</label>
                <input 
                  type="text" 
                  value={activeInspectorDev?.name || 'R1'} 
                  readOnly
                  className="w-40 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-600 text-xs font-medium"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="text-slate-500 font-medium">Location</label>
                <select className="w-40 bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-700 text-xs focus:outline-none">
                  <option>Main Office</option>
                  <option>Branch Office</option>
                </select>
              </div>
            </div>
          </div>

          {/* Form Fields: Network Settings */}
          <div className="p-4 space-y-4 border-b border-slate-200">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Network Settings
            </h4>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <label className="text-slate-500 font-medium">Interface</label>
                <select className="w-40 bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-700 text-xs focus:outline-none font-mono">
                  {activeInspectorDev?.interfaces.map(i => (
                    <option key={i.id}>{i.name}</option>
                  )) || <option>GigabitEthernet0/0/0</option>}
                </select>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-slate-500 font-medium">IP Address</label>
                <input 
                  type="text" 
                  value={activeInspectorDev?.interfaces[0]?.ipAddress || '192.168.1.1'} 
                  onChange={e => {
                    if (activeInspectorDev && activeInspectorDev.interfaces[0]) {
                      const updatedIfaces = [...activeInspectorDev.interfaces];
                      updatedIfaces[0].ipAddress = e.target.value;
                      setDevices(prev => prev.map(d => d.id === activeInspectorDev.id ? { ...d, interfaces: updatedIfaces } : d));
                    }
                  }}
                  className="w-40 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 text-xs font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="text-slate-500 font-medium">Subnet Mask</label>
                <input 
                  type="text" 
                  value={activeInspectorDev?.interfaces[0]?.subnetMask || '255.255.255.0'} 
                  onChange={e => {
                    if (activeInspectorDev && activeInspectorDev.interfaces[0]) {
                      const updatedIfaces = [...activeInspectorDev.interfaces];
                      updatedIfaces[0].subnetMask = e.target.value;
                      setDevices(prev => prev.map(d => d.id === activeInspectorDev.id ? { ...d, interfaces: updatedIfaces } : d));
                    }
                  }}
                  className="w-40 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 text-xs font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="text-slate-500 font-medium">Default Gateway</label>
                <input 
                  type="text" 
                  value={activeInspectorDev?.gateway || '192.168.1.254'} 
                  onChange={e => {
                    if (activeInspectorDev) {
                      setDevices(prev => prev.map(d => d.id === activeInspectorDev.id ? { ...d, gateway: e.target.value } : d));
                    }
                  }}
                  className="w-40 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 text-xs font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="text-slate-500 font-medium">Status</label>
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-4 bg-blue-600 rounded-full flex items-center justify-end px-0.5 cursor-pointer">
                    <div className="w-3 h-3 bg-white rounded-full shadow" />
                  </div>
                  <span className="font-semibold text-slate-700">Up</span>
                </div>
              </div>
            </div>
          </div>

          {/* Simulation Controls Section (Play, Pause, Step, Reset Buttons) */}
          <div className="p-4 space-y-4 border-b border-slate-200">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Simulation Controls
            </h4>

            <div className="grid grid-cols-4 gap-2">
              <button 
                onClick={() => { setIsSimulating(true); setIsPaused(false); }}
                className="py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-xl shadow-xs transition"
              >
                Play
              </button>

              <button 
                onClick={() => setIsPaused(!isPaused)}
                className="py-2 bg-amber-100 hover:bg-amber-200 text-amber-700 font-bold text-xs rounded-xl transition"
              >
                Pause
              </button>

              <button className="py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold text-xs rounded-xl transition">
                Step
              </button>

              <button 
                onClick={() => { setPackets([]); setEvents([]); }}
                className="py-2 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-xl transition"
              >
                Reset
              </button>
            </div>

            {/* Simulation Mode Toggle */}
            <div className="space-y-2 pt-1 text-xs">
              <span className="text-slate-500 font-medium block">Simulation Mode</span>
              <div className="flex items-center space-x-4">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input 
                    type="radio" 
                    name="simMode" 
                    checked={simulationMode === 'realtime'} 
                    onChange={() => setSimulationMode('realtime')}
                    className="text-blue-600 focus:ring-0" 
                  />
                  <span className="font-semibold text-slate-700">Real-time</span>
                </label>

                <label className="flex items-center space-x-2 cursor-pointer">
                  <input 
                    type="radio" 
                    name="simMode" 
                    checked={simulationMode === 'step'} 
                    onChange={() => setSimulationMode('step')}
                    className="text-blue-600 focus:ring-0" 
                  />
                  <span className="font-semibold text-slate-700">Step-by-step</span>
                </label>
              </div>
            </div>

            {/* Speed Slider */}
            <div className="space-y-2 pt-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Speed</span>
                <select 
                  value={simulationSpeed}
                  onChange={e => setSimulationSpeed(Number(e.target.value))}
                  className="bg-white border border-slate-200 rounded-lg px-2 py-0.5 text-xs text-slate-700"
                >
                  <option value={20}>Slow</option>
                  <option value={50}>Fast</option>
                  <option value={100}>Ultra</option>
                </select>
              </div>
              <input 
                type="range" 
                min="10" 
                max="100" 
                value={simulationSpeed} 
                onChange={e => setSimulationSpeed(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600" 
              />
            </div>
          </div>

          {/* Topology Summary Ring Graphic */}
          <div className="p-4 space-y-3">
            <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Topology Summary
            </h4>

            <div className="flex items-center justify-between">
              {/* Donut Chart Ring */}
              <div className="relative w-20 h-20 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle cx="40" cy="40" r="32" stroke="#e2e8f0" strokeWidth="6" fill="transparent" />
                  <circle 
                    cx="40" 
                    cy="40" 
                    r="32" 
                    stroke="#10b981" 
                    strokeWidth="6" 
                    strokeDasharray={200}
                    strokeDashoffset={20}
                    strokeLinecap="round"
                    fill="transparent" 
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-[9px] text-slate-400 uppercase leading-none">Total</span>
                  <span className="text-xs font-extrabold text-slate-800">{devices.length}</span>
                </div>
              </div>

              {/* Status Breakdown Legend */}
              <div className="space-y-1.5 text-xs font-medium">
                <div className="flex items-center space-x-3 justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-slate-600">Up</span>
                  </div>
                  <span className="font-bold text-slate-800">{devices.length}</span>
                </div>

                <div className="flex items-center space-x-3 justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                    <span className="text-slate-600">Down</span>
                  </div>
                  <span className="font-bold text-slate-800">0</span>
                </div>

                <div className="flex items-center space-x-3 justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span className="text-slate-600">Warning</span>
                  </div>
                  <span className="font-bold text-slate-800">0</span>
                </div>

                <div className="flex items-center space-x-3 justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-slate-300" />
                    <span className="text-slate-600">Inactive</span>
                  </div>
                  <span className="font-bold text-slate-800">0</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        )}
      </div>

      {/* Device Inspector & Cisco CLI Modal */}
      {selectedDevice && (
        <DeviceModal
          device={selectedDevice}
          allDevices={devices}
          cables={cables}
          onClose={() => setSelectedDevice(null)}
          onUpdateDevice={(updated) => {
            setDevices(prev => prev.map(d => d.id === updated.id ? updated : d));
            setSelectedDevice(updated);
          }}
          onTriggerPing={(srcDev, targetIp) => {
            handleInitiatePing(srcDev, targetIp);
          }}
        />
      )}

      {/* Subnet Calculator Modal */}
      <SubnetCalculatorModal
        isOpen={isSubnetCalcOpen}
        onClose={() => setIsSubnetCalcOpen(false)}
      />
    </div>
  );
}
