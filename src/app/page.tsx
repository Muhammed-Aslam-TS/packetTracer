'use client';

import React, { useState, useEffect } from 'react';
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
import { diagnoseNetworkTopology, DiagnosticIssue } from '@/lib/simulation/ConnectivityDiagnoser';
import GoogleAdBanner from '@/components/GoogleAdBanner';
import { 
  Share2, 
  Folder, 
  Save, 
  Upload,
  RotateCcw, 
  Play, 
  Square, 
  Bell, 
  Eye,
  EyeOff,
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
  BookOpen,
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
  ChevronUp,
  X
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
  const [activeCatalogTab, setActiveCatalogTab] = useState<'devices' | 'connections' | 'topology' | 'templates' | 'seyed' | 'academy' | 'settings' | 'help'>('devices');
  const [activeLogTab, setActiveLogTab] = useState<'log' | 'event' | 'cli'>('log');
  const [activePropTab, setActivePropTab] = useState<'properties' | 'config' | 'attributes'>('properties');
  const [isSubnetCalcOpen, setIsSubnetCalcOpen] = useState(false);
  const [selectedCategoryForModels, setSelectedCategoryForModels] = useState<'router' | 'switch' | 'firewall' | 'server' | 'ap' | 'cloud' | null>(null);
  const [isDiagnosticOpen, setIsDiagnosticOpen] = useState(false);
  const [diagnosticIssues, setDiagnosticIssues] = useState<DiagnosticIssue[]>([]);
  const [isProjectMenuOpen, setIsProjectMenuOpen] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [currentProjectName, setCurrentProjectName] = useState<string>("My Network Project");
  const [savedProjects, setSavedProjects] = useState<{ id: string; name: string; date: string; devices: NetworkDevice[]; cables: Cable[] }[]>([]);

  const handleRunDiagnostic = () => {
    const issues = diagnoseNetworkTopology(devices, cables);
    setDiagnosticIssues(issues);
    setIsDiagnosticOpen(true);
  };

  const handleAutoFixDiagnostic = () => {
    let updatedDevices = [...devices];
    const issues = diagnoseNetworkTopology(updatedDevices, cables);

    issues.forEach(issue => {
      if (issue.fixAction) {
        if (issue.fixAction.type === 'enable_trunk') {
          const { dev1Id, iface1Id, dev2Id, iface2Id } = issue.fixAction.data;
          updatedDevices = updatedDevices.map(d => {
            if (d.id === dev1Id || d.id === dev2Id) {
              const targetIfaceId = d.id === dev1Id ? iface1Id : iface2Id;
              return {
                ...d,
                interfaces: d.interfaces.map(i => i.id === targetIfaceId ? { ...i, portMode: 'trunk', status: 'up' } : i)
              };
            }
            return d;
          });
        } else if (issue.fixAction.type === 'enable_port') {
          const { dev1Id, iface1Id, dev2Id, iface2Id } = issue.fixAction.data;
          updatedDevices = updatedDevices.map(d => {
            if (d.id === dev1Id || d.id === dev2Id) {
              const targetIfaceId = d.id === dev1Id ? iface1Id : iface2Id;
              return {
                ...d,
                interfaces: d.interfaces.map(i => i.id === targetIfaceId ? { ...i, status: 'up' } : i)
              };
            }
            return d;
          });
        } else if (issue.fixAction.type === 'align_vlan') {
          const { switchId, switchIfaceId, vlanId } = issue.fixAction.data;
          updatedDevices = updatedDevices.map(d => {
            if (d.id === switchId) {
              return {
                ...d,
                interfaces: d.interfaces.map(i => i.id === switchIfaceId ? { ...i, accessVlan: vlanId, portMode: 'access' } : i)
              };
            }
            return d;
          });
        }
      }
    });

    setDevices(updatedDevices);
    setDiagnosticIssues([]);
    setIsDiagnosticOpen(false);
    alert('⚡ All network connectivity misconfigurations have been automatically fixed! Switches set to Trunk mode & VLANs aligned!');
  };

  // Right Sidebar Accordion States
  const [openAccordionSections, setOpenAccordionSections] = useState<Record<string, boolean>>({
    basicInfo: true,
    networkSettings: true,
    simControls: true,
    topologySummary: true
  });

  const toggleAccordion = (section: string) => {
    setOpenAccordionSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const [isMounted, setIsMounted] = useState(false);

  // Load saved projects from localStorage on component mount
  useEffect(() => {
    setIsMounted(true);
    try {
      const saved = localStorage.getItem("netsim_saved_projects");
      if (saved) {
        setSavedProjects(JSON.parse(saved));
      }
    } catch (err) {
      console.error("Failed to load saved projects:", err);
    }
  }, []);

  const handleSaveProject = () => {
    const nameInput = prompt("Enter a name for your project:", currentProjectName);
    const projName = nameInput?.trim() || currentProjectName;
    setCurrentProjectName(projName);

    const newProject = {
      id: `proj-${Date.now()}`,
      name: projName,
      date: new Date().toLocaleDateString() + " " + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      devices,
      cables
    };

    const updatedProjects = [newProject, ...savedProjects.filter(p => p.name !== projName)];
    setSavedProjects(updatedProjects);
    // Also download JSON copy
    const jsonStr = JSON.stringify({ name: projName, devices, cables }, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projName.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleUploadProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (parsed && (Array.isArray(parsed.devices) || Array.isArray(parsed.cables))) {
          const loadedDevices = parsed.devices || [];
          const loadedCables = parsed.cables || [];
          const loadedName = parsed.name || file.name.replace(/\.json$/i, '');

          setDevices(loadedDevices);
          setCables(loadedCables);
          setCurrentProjectName(loadedName);
          setPackets([]);
          setEvents([]);

          // Add to saved projects list & localStorage
          const newProject = {
            id: `proj-${Date.now()}`,
            name: loadedName,
            date: new Date().toLocaleDateString() + " " + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            devices: loadedDevices,
            cables: loadedCables
          };
          const updated = [newProject, ...savedProjects.filter(p => p.name !== loadedName)];
          setSavedProjects(updated);
          localStorage.setItem("netsim_saved_projects", JSON.stringify(updated));

          alert(`Successfully uploaded project: "${loadedName}" with ${loadedDevices.length} devices and ${loadedCables.length} cables.`);
        } else {
          alert("Invalid project file format. Please upload a valid JSON topology export file.");
        }
      } catch (err) {
        console.error("Failed to parse uploaded project file:", err);
        alert("Error parsing JSON file. Please make sure the file is valid JSON.");
      }
    };
    reader.readAsText(file);
    // Reset file input value
    e.target.value = '';
  };

  // Search input
  const [deviceSearch, setDeviceSearch] = useState('');

  const handleLoadPreset = (preset: LabPreset) => {
    setDevices(preset.devices);
    setCables(preset.cables);
    setPackets([]);
    setEvents([]);
  };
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
        ? Array.from({ 
            length: (model?.includes('3-Port') ? 3 : model?.includes('5-Port') ? 5 : model?.includes('8-Port') ? 8 : 24) 
          }).map((_, i) => ({
            id: `gi0/${i + 1}`,
            name: `GigabitEthernet0/${i + 1}`,
            type: 'GigabitEthernet' as any,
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
    const fromDev = devices.find(d => d.id === fromDevId);
    const toDev = devices.find(d => d.id === toDevId);

    const isSwitchToSwitch = (fromDev?.type === 'switch' || fromDev?.type === 'wireless-router') &&
                             (toDev?.type === 'switch' || toDev?.type === 'wireless-router');

    let resolvedType = cableType;
    if (resolvedType === 'auto') {
      if (isSwitchToSwitch) resolvedType = 'cross';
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
          interfaces: d.interfaces.map(i => i.id === fromIntId ? { 
            ...i, 
            connectedTo: { deviceId: toDevId, interfaceId: toIntId },
            portMode: isSwitchToSwitch ? 'trunk' : (i.portMode || 'access')
          } : i)
        };
      }
      if (d.id === toDevId) {
        return {
          ...d,
          interfaces: d.interfaces.map(i => i.id === toIntId ? { 
            ...i, 
            connectedTo: { deviceId: fromDevId, interfaceId: fromIntId },
            portMode: isSwitchToSwitch ? 'trunk' : (i.portMode || 'access')
          } : i)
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

  const handleUpdateCable = (updatedCable: Cable) => {
    setCables(prev => prev.map(c => c.id === updatedCable.id ? updatedCable : c));
    setDevices(prev => prev.map(d => {
      if (d.id === updatedCable.fromDeviceId) {
        return {
          ...d,
          interfaces: d.interfaces.map(i => i.id === updatedCable.fromInterfaceId ? { ...i, status: updatedCable.status } : i)
        };
      }
      if (d.id === updatedCable.toDeviceId) {
        return {
          ...d,
          interfaces: d.interfaces.map(i => i.id === updatedCable.toInterfaceId ? { ...i, status: updatedCable.status } : i)
        };
      }
      return d;
    }));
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

  if (!isMounted) {
    return (
      <div className="w-screen h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-mono text-slate-300">Initializing Network Simulator...</p>
        </div>
      </div>
    );
  }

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
          <div className="flex items-center space-x-3 relative">
            <button 
              onClick={() => setIsProjectMenuOpen(!isProjectMenuOpen)}
              className="flex items-center space-x-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 transition"
              title="Project Info & Actions"
            >
              <Folder className="w-3.5 h-3.5 text-blue-600" />
              <span className="max-w-[120px] truncate">{currentProjectName}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1" />
            </button>

            {/* Custom Interactive Dropdown Menu */}
            {isProjectMenuOpen && (
              <div 
                className="absolute top-full left-0 mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-2 text-xs space-y-1"
                onMouseLeave={() => setIsProjectMenuOpen(false)}
              >
                <div className="px-3 py-2 border-b border-slate-100 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-800 truncate max-w-[160px]">{currentProjectName}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Active Session</div>
                  </div>
                  <button
                    onClick={() => {
                      handleSaveProject();
                      setIsProjectMenuOpen(false);
                    }}
                    className="px-2 py-1 bg-blue-600 text-white rounded text-[10px] font-semibold hover:bg-blue-700 transition"
                  >
                    Save Current
                  </button>
                </div>

                {/* Saved Projects List Section */}
                {savedProjects.length > 0 && (
                  <div className="py-1 border-b border-slate-100">
                    <div className="text-[10px] font-bold text-slate-400 uppercase px-3 py-1">
                      Saved Projects ({savedProjects.length})
                    </div>
                    <div className="max-h-36 overflow-y-auto space-y-0.5">
                      {savedProjects.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => {
                            setDevices(p.devices);
                            setCables(p.cables);
                            setCurrentProjectName(p.name);
                            setPackets([]);
                            setEvents([]);
                            setIsProjectMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 rounded-lg flex items-center justify-between transition ${
                            currentProjectName === p.name ? 'bg-blue-50 text-blue-600 font-bold' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="truncate pr-2">
                            <div className="truncate">{p.name}</div>
                            <div className="text-[9px] text-slate-400 font-normal">{p.date} • {p.devices.length} dev</div>
                          </div>
                          <Folder className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="px-3 py-1.5 flex items-center justify-between text-slate-600">
                  <span>Total Devices:</span>
                  <span className="font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">{devices.length}</span>
                </div>

                <div className="px-3 py-1.5 flex items-center justify-between text-slate-600">
                  <span>Connected Cables:</span>
                  <span className="font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{cables.length}</span>
                </div>

                <div className="border-t border-slate-100 my-1" />

                <button
                  onClick={() => {
                    fileInputRef.current?.click();
                    setIsProjectMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-emerald-50 text-emerald-700 rounded-lg font-semibold flex items-center justify-between transition"
                >
                  <div className="flex items-center space-x-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Project File</span>
                  </div>
                  <span className="text-[10px] bg-emerald-100 px-1.5 py-0.5 rounded text-emerald-700">JSON</span>
                </button>

                <button
                  onClick={() => {
                    handleLoadPreset(LAB_PRESETS[0]);
                    setCurrentProjectName(LAB_PRESETS[0].name);
                    setIsProjectMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-50 rounded-lg font-medium text-slate-700 flex items-center justify-between transition"
                >
                  <span>Load Sample Lab</span>
                  <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">Preset</span>
                </button>

                <button
                  onClick={() => {
                    setDevices([]);
                    setCables([]);
                    setPackets([]);
                    setEvents([]);
                    setCurrentProjectName("Untitled Project");
                    setIsProjectMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-rose-50 rounded-lg font-medium text-rose-600 flex items-center justify-between transition"
                >
                  <span>New Blank Project</span>
                  <span className="text-[10px] bg-rose-100 px-1.5 py-0.5 rounded text-rose-600">Clear</span>
                </button>
              </div>
            )}

            <div className="flex items-center space-x-1.5 text-emerald-600 text-[11px] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Autosaved</span>
            </div>
          </div>
        </div>

        {/* Hidden File Input for Uploading Projects */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleUploadProject}
          accept=".json,application/json"
          className="hidden"
        />

        {/* Action Controls & User Header Options */}
        <div className="flex items-center space-x-1.5 sm:space-x-3 overflow-x-auto no-scrollbar">
          <button 
            onClick={handleSaveProject}
            className="hidden sm:flex items-center space-x-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200 text-xs font-semibold px-3 py-1.5 rounded-lg shadow-2xs active:scale-95 transition"
            title="Save & Download Project"
          >
            <Save className="w-3.5 h-3.5 text-blue-600" />
            <span>Save</span>
          </button>

          <button 
            onClick={() => fileInputRef.current?.click()}
            className="hidden sm:flex items-center space-x-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold px-3 py-1.5 rounded-lg shadow-2xs active:scale-95 transition"
            title="Upload Project (.json)"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-600" />
            <span>Upload</span>
          </button>

          <button 
            onClick={handleRunDiagnostic}
            className="flex items-center space-x-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-xs font-extrabold px-3 py-1.5 rounded-lg shadow-2xs active:scale-95 transition cursor-pointer"
            title="Diagnose Network Connectivity & Spot Broken Links/VLAN Mismatches"
          >
            <Search className="w-3.5 h-3.5 text-amber-600" />
            <span>🔍 Diagnose Connectivity</span>
          </button>

          <div className="hidden md:flex items-center space-x-1 border-r border-slate-200 pr-3">
            <button 
              onClick={() => setEvents([])}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg active:scale-95 transition"
              title="Reset Simulation Events (Undo)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button 
              onClick={() => handleLoadPreset(LAB_PRESETS[0])}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg active:scale-95 transition"
              title="Reload Sample Lab Topology (Redo)"
            >
              <RotateCcw className="w-4 h-4 transform scale-x-[-1]" />
            </button>
          </div>

          <button 
            onClick={() => {
              setIsSimulating(!isSimulating);
              if (!isSimulating) setIsPaused(false);
            }}
            className={`flex items-center space-x-1.5 sm:space-x-2 text-white text-xs font-bold px-2.5 sm:px-4 py-1.5 rounded-lg shadow-md transition active:scale-95 ${
              isSimulating ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span className="text-[11px] sm:text-xs">{isSimulating ? 'Pause' : 'Run Sim'}</span>
          </button>

          <button 
            onClick={() => {
              setIsSimulating(false);
              setIsPaused(false);
              setPackets([]);
            }}
            className="flex items-center space-x-1 bg-white border border-slate-200 hover:bg-rose-50 text-slate-700 hover:text-rose-600 text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-lg transition active:scale-95"
            title="Stop Simulation"
          >
            <Square className="w-3 h-3 text-rose-500 fill-current" />
            <span className="hidden sm:inline">Stop</span>
          </button>

          {/* Panel Visibility Toggle Controls */}
          <div className="flex items-center space-x-1 border-l border-slate-200 pl-2 sm:pl-3">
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

          <div className="flex items-center space-x-1.5 sm:space-x-2 border-l border-slate-200 pl-2 sm:pl-3">
            <button 
              onClick={() => alert(`Notifications (3):\n- Simulation engine active\n- ${devices.length} devices configured\n- ${cables.length} cables connected`)}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg relative transition"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-blue-600 rounded-full" />
            </button>
            <button 
              onClick={() => setIsSubnetCalcOpen(true)}
              className="w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center font-bold text-xs shadow cursor-pointer transition"
              title="User Admin Account & Tools"
            >
              AD
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* 2. LEFT SIDEBAR (Icon Rail + Palette Panel) */}
        {showLeftSidebar && (
          <div className="absolute lg:relative left-0 top-0 bottom-0 z-40 lg:z-20 h-full flex shadow-xl lg:shadow-xs border-r border-slate-200 bg-white max-w-[85vw] sm:max-w-none overflow-hidden">
          {/* Vertical Icon Rail */}
          <div className="w-14 bg-white border-r border-slate-200 flex flex-col items-center py-3 space-y-4 text-slate-500 text-xs shrink-0">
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
              onClick={() => setActiveCatalogTab('academy')}
              className={`p-2.5 rounded-xl flex flex-col items-center gap-1 ${activeCatalogTab === 'academy' ? 'bg-blue-600 text-white font-bold shadow-md' : 'text-blue-600 hover:bg-blue-50'}`}
              title="Networking Academy & Fundamentals Guide"
            >
              <BookOpen className="w-4 h-4" />
              <span className="text-[9px]">Learn</span>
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
          <div className="w-80 sm:w-96 bg-slate-50/50 flex flex-col h-full p-3 border-r border-slate-200 overflow-y-auto max-h-full">
            {activeCatalogTab === 'academy' ? (
              <div className="space-y-4 text-xs text-slate-700">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center space-x-2">
                    <BookOpen className="w-5 h-5 text-blue-600" />
                    <h3 className="font-extrabold text-sm text-slate-900">Networking Academy</h3>
                  </div>
                  <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-bold">Guide</span>
                </div>

                {/* Section 1: Fundamentals */}
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-2">
                  <h4 className="font-bold text-blue-600 text-xs flex items-center gap-1.5">
                    🌐 1. What is a Network?
                  </h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    A network is a collection of interconnected devices (PCs, Routers, Switches, Servers) that share data and resources.
                  </p>
                  <div className="space-y-1.5 pt-1">
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <strong className="text-slate-800 font-bold block text-[11px]">LAN (Local Area Network):</strong>
                      <span className="text-[10px] text-slate-500">Home, school, or single office building.</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <strong className="text-slate-800 font-bold block text-[11px]">MAN (Metropolitan Area Network):</strong>
                      <span className="text-[10px] text-slate-500">Covers an entire city or university campus.</span>
                    </div>
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <strong className="text-slate-800 font-bold block text-[11px]">WAN (Wide Area Network):</strong>
                      <span className="text-[10px] text-slate-500">Spans across countries or worldwide (e.g. Internet).</span>
                    </div>
                  </div>
                </div>

                {/* Section 2: Internet vs Intranet */}
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-1.5">
                  <h4 className="font-bold text-indigo-600 text-xs">🔒 Internet vs Intranet</h4>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="bg-indigo-50/60 p-2 rounded-lg border border-indigo-100">
                      <strong className="text-indigo-800 block font-bold">Internet:</strong>
                      <span>Public global network accessible by everyone.</span>
                    </div>
                    <div className="bg-purple-50/60 p-2 rounded-lg border border-purple-100">
                      <strong className="text-purple-800 block font-bold">Intranet:</strong>
                      <span>Private internal network restricted to company staff.</span>
                    </div>
                  </div>
                </div>

                {/* Section 3: Client vs Server */}
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-1.5">
                  <h4 className="font-bold text-emerald-600 text-xs">💻 Client & Server Architecture</h4>
                  <p className="text-[11px] text-slate-600">
                    <strong className="text-slate-800">Client (PC/Laptop):</strong> Requests services, websites, or files.<br/>
                    <strong className="text-slate-800">Server (DNS/Web/DHCP):</strong> Listens and responds to client requests 24/7.
                  </p>
                </div>

                {/* Section 4: Network Devices */}
                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-2">
                  <h4 className="font-bold text-amber-600 text-xs">🎛️ Network Devices Summary</h4>
                  <div className="space-y-1.5 text-[10px]">
                    <div className="flex gap-2 items-start bg-slate-50 p-1.5 rounded-md">
                      <span className="font-bold text-slate-800 shrink-0">Router:</span>
                      <span className="text-slate-500">Connects different networks (Layer 3 IP routing).</span>
                    </div>
                    <div className="flex gap-2 items-start bg-slate-50 p-1.5 rounded-md">
                      <span className="font-bold text-slate-800 shrink-0">Switch:</span>
                      <span className="text-slate-500">Connects devices in same LAN (Layer 2 MAC switching).</span>
                    </div>
                    <div className="flex gap-2 items-start bg-slate-50 p-1.5 rounded-md">
                      <span className="font-bold text-slate-800 shrink-0">Access Point:</span>
                      <span className="text-slate-500">Provides Wi-Fi wireless connections to clients.</span>
                    </div>
                    <div className="flex gap-2 items-start bg-slate-50 p-1.5 rounded-md">
                      <span className="font-bold text-slate-800 shrink-0">Modem:</span>
                      <span className="text-slate-500">Modulates signals from ISP (Fiber/DSL/Cable).</span>
                    </div>
                    <div className="flex gap-2 items-start bg-slate-50 p-1.5 rounded-md">
                      <span className="font-bold text-slate-800 shrink-0">Firewall:</span>
                      <span className="text-slate-500">Filters traffic & blocks unauthorized access.</span>
                    </div>
                  </div>
                </div>

                {/* Section 5: IP Addressing & Subnetting ⭐ */}
                <div className="bg-white p-3 rounded-xl border-2 border-blue-500 shadow-md space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-blue-600 text-xs">⭐ 2. Learn IP Addressing</h4>
                    <span className="text-[9px] bg-blue-600 text-white font-bold px-1.5 py-0.5 rounded">Essential</span>
                  </div>

                  <div className="space-y-2 text-[11px]">
                    <div className="bg-blue-50/70 p-2 rounded-lg border border-blue-100">
                      <strong className="text-blue-900 font-bold block">MAC vs IP Address:</strong>
                      <span className="text-[10px] text-slate-600 block">MAC = Physical Hardware Address (Burned into NIC).</span>
                      <span className="text-[10px] text-slate-600 block">IP = Logical Network Address (Assignable).</span>
                    </div>

                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-200">
                      <strong className="text-slate-800 font-bold block">IPv4 Structure (e.g. 192.168.1.10):</strong>
                      <div className="grid grid-cols-2 gap-1 mt-1 text-[10px]">
                        <div className="bg-emerald-50 text-emerald-800 p-1 rounded font-mono font-bold text-center">
                          Network ID: 192.168.1.0
                        </div>
                        <div className="bg-indigo-50 text-indigo-800 p-1 rounded font-mono font-bold text-center">
                          Host ID: .10
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1 text-[10px]">
                      <div className="p-1.5 bg-slate-50 rounded border border-slate-100">
                        <strong className="text-slate-800">Subnet Mask (255.255.255.0):</strong> Defines Network vs Host portion.
                      </div>
                      <div className="p-1.5 bg-slate-50 rounded border border-slate-100">
                        <strong className="text-slate-800">Default Gateway:</strong> Router IP that exits your local LAN.
                      </div>
                      <div className="p-1.5 bg-slate-50 rounded border border-slate-100">
                        <strong className="text-slate-800">DNS (Domain Name System):</strong> Converts `google.com` to IP.
                      </div>
                      <div className="p-1.5 bg-slate-50 rounded border border-slate-100">
                        <strong className="text-slate-800">DHCP:</strong> Dynamically assigns IP addresses automatically.
                      </div>
                    </div>

                    <div className="bg-amber-50 p-2 rounded-lg border border-amber-200 text-[10px]">
                      <strong className="text-amber-800 font-bold block">Private IP Ranges (RFC 1918):</strong>
                      <span className="block font-mono font-semibold text-slate-700">Class A: 10.0.0.0 – 10.255.255.255</span>
                      <span className="block font-mono font-semibold text-slate-700">Class B: 172.16.0.0 – 172.31.255.255</span>
                      <span className="block font-mono font-semibold text-slate-700">Class C: 192.168.0.0 – 192.168.255.255</span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div className="bg-slate-100 p-1.5 rounded text-center">
                        <strong className="block text-slate-800">Static IP</strong>
                        <span className="text-[9px] text-slate-500">Manually set IP</span>
                      </div>
                      <div className="bg-slate-100 p-1.5 rounded text-center">
                        <strong className="block text-slate-800">Dynamic IP</strong>
                        <span className="text-[9px] text-slate-500">DHCP assigned</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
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
            <div className="shrink-0 my-2 max-h-[160px] overflow-y-auto rounded-xl border border-slate-200">
              <GoogleAdBanner adSlot="9662663753" className="bg-white p-1 shadow-2xs my-0 border-none" />
            </div>

            {/* Devices Section */}
            {(catalogCategory === 'all' || catalogCategory === 'network') && (
              <div className="mb-3">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 px-1">
                  Network Devices
                </h4>
                <div className="grid grid-cols-3 gap-1.5">
                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'router', model: 'ISR 4321' }));
                    }}
                    onClick={() => setSelectedCategoryForModels('router')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click to Choose Router Models (or Drag onto Canvas)"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Router className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Router</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'switch', model: 'WS-C2960' }));
                    }}
                    onClick={() => setSelectedCategoryForModels('switch')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click to Choose Switch Models (or Drag onto Canvas)"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Network className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Switch</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'hub' }));
                    }}
                    onClick={() => handleAddDevice('hub')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click or Drag onto Canvas"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Cpu className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Hub</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'wireless-router' }));
                    }}
                    onClick={() => setSelectedCategoryForModels('ap')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click to Choose Wireless AP Models (or Drag onto Canvas)"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Radio className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[9px] font-semibold text-slate-700 text-center leading-tight pointer-events-none">W-Router</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'router', model: 'ASA 5506-X' }));
                    }}
                    onClick={() => setSelectedCategoryForModels('firewall')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click to Choose Firewall Models (or Drag onto Canvas)"
                  >
                    <div className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Zap className="w-4 h-4 text-red-500" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Firewall</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'server' }));
                    }}
                    onClick={() => setSelectedCategoryForModels('server')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click to Choose Server Models (or Drag onto Canvas)"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Server className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Server</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'cloud' }));
                    }}
                    onClick={() => setSelectedCategoryForModels('cloud')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click to Choose Cloud WAN Models (or Drag onto Canvas)"
                  >
                    <div className="w-7 h-7 rounded-lg bg-sky-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Cloud className="w-4 h-4 text-sky-500" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Cloud</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'access-point' }));
                    }}
                    onClick={() => handleAddDevice('access-point')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click or Drag onto Canvas"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Wifi className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[9px] font-semibold text-slate-700 text-center leading-tight pointer-events-none">AP</span>
                  </button>
                </div>
              </div>
            )}

            {/* End Devices Section */}
            {(catalogCategory === 'all' || catalogCategory === 'end') && (
              <div className="mb-3">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 px-1">
                  End Devices
                </h4>
                <div className="grid grid-cols-3 gap-1.5">
                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'pc' }));
                    }}
                    onClick={() => handleAddDevice('pc')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click or Drag onto Canvas"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Monitor className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">PC</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'laptop' }));
                    }}
                    onClick={() => handleAddDevice('laptop')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click or Drag onto Canvas"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Laptop className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Laptop</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'server' }));
                    }}
                    onClick={() => handleAddDevice('server')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click or Drag onto Canvas"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Server className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Server</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'pc', model: 'Printer' }));
                    }}
                    onClick={() => handleAddDevice('pc')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click or Drag onto Canvas"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Printer className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Printer</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'pc', model: 'IP Phone' }));
                    }}
                    onClick={() => handleAddDevice('pc')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click or Drag onto Canvas"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Phone className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[9px] font-semibold text-slate-700 pointer-events-none">IP Phone</span>
                  </button>

                  <button 
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/json', JSON.stringify({ type: 'pc', model: 'Camera' }));
                    }}
                    onClick={() => handleAddDevice('pc')}
                    className="flex flex-col items-center justify-center p-1.5 bg-white border border-slate-200 rounded-lg hover:border-blue-400 hover:shadow-xs transition group cursor-grab active:cursor-grabbing"
                    title="Click or Drag onto Canvas"
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center mb-0.5 group-hover:scale-105 transition pointer-events-none">
                      <Camera className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 pointer-events-none">Camera</span>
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
              </>
            )}
          </div>
        </div>
        )}

        {/* 3. CENTER WORKSPACE (Canvas + Top Controls Toolbar + Bottom Log Drawer) */}
        <div className="flex-1 flex flex-col relative bg-[#f1f5f9] overflow-hidden">
          {/* Top Canvas Action Bar (Blue Pointer, Hand, Link, Pencil, Text, Note, etc.) */}
          <div className="absolute top-4 left-6 z-20 flex items-center space-x-1 bg-white/95 backdrop-blur border border-slate-200 p-1 rounded-xl shadow-md">
            <button 
              onClick={() => setMode('select')}
              className={`p-2 rounded-lg ${mode === 'select' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Select & Move Tool (Drag devices around)"
            >
              <MousePointer className="w-4 h-4" />
            </button>

            <button 
              onClick={() => setMode('connect')}
              className={`p-2 rounded-lg ${mode === 'connect' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Connect Link Cable (Click 2 devices to connect)"
            >
              <Link className="w-4 h-4" />
            </button>

            <button 
              onClick={() => setMode('packet')}
              className={`p-2 rounded-lg ${mode === 'packet' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Send Ping Test (Click source device to ping)"
            >
              <Pencil className="w-4 h-4" />
            </button>

            <button 
              onClick={() => setMode('delete')}
              className={`p-2 rounded-lg ${mode === 'delete' ? 'bg-rose-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              title="Delete Tool (Click device or line to erase)"
            >
              <Eraser className="w-4 h-4" />
            </button>

            <div className="h-4 w-px bg-slate-200 mx-1" />

            <div className="px-2 text-[11px] font-semibold text-slate-500 flex items-center space-x-1">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <span className="capitalize">Tool Mode: <strong className="text-slate-800 font-bold">{mode}</strong></span>
            </div>
          </div>

          {/* User Helper Guidance & Quick Canvas Hints Bar */}
          <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-20 hidden md:flex items-center space-x-2 bg-slate-900/90 text-slate-200 text-xs px-3.5 py-1.5 rounded-full shadow-lg border border-slate-700/80 backdrop-blur-md">
            <span className="font-bold text-amber-400">💡 Canvas Guide:</span>
            <span>Drag to move • Double-click device for CLI & Config • Hover link for port info</span>
          </div>

          {/* Left Canvas Dynamic Component Legend / Identifier Box */}
          <div className="absolute top-16 left-6 z-20 pointer-events-auto">
            {showLegend ? (
              <div className="bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl shadow-xl p-3 w-52 text-xs space-y-2 transition-all">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <span className="font-extrabold text-slate-800 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    Canvas Legend
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[10px] text-slate-400 font-mono">{devices.length} items</span>
                    <button
                      onClick={() => setShowLegend(false)}
                      className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition"
                      title="Hide Canvas Legend"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {Array.from(new Set(devices.map(d => d.type))).length === 0 ? (
                    <div className="text-[11px] text-slate-400 italic py-1 text-center">No active devices</div>
                  ) : (
                    Array.from(new Set(devices.map(d => d.type))).map(type => {
                      const count = devices.filter(d => d.type === type).length;
                      const iconMap: Record<string, React.ReactNode> = {
                        router: <Router className="w-3.5 h-3.5 text-blue-600" />,
                        switch: <Network className="w-3.5 h-3.5 text-blue-600" />,
                        hub: <Cpu className="w-3.5 h-3.5 text-blue-600" />,
                        'wireless-router': <Radio className="w-3.5 h-3.5 text-blue-600" />,
                        server: <Server className="w-3.5 h-3.5 text-blue-600" />,
                        cloud: <Cloud className="w-3.5 h-3.5 text-sky-500" />,
                        'access-point': <Wifi className="w-3.5 h-3.5 text-blue-600" />,
                        pc: <Monitor className="w-3.5 h-3.5 text-blue-600" />,
                        laptop: <Laptop className="w-3.5 h-3.5 text-blue-600" />
                      };

                      return (
                        <div key={type} className="flex items-center justify-between group hover:bg-slate-50 p-1.5 rounded-lg border border-slate-100/80 transition">
                          <div className="flex items-center space-x-2">
                            <div className="w-6 h-6 rounded-md bg-blue-50/80 flex items-center justify-center border border-blue-100">
                              {iconMap[type] || <Monitor className="w-3.5 h-3.5 text-blue-600" />}
                            </div>
                            <span className="capitalize font-semibold text-slate-700 text-[11px]">
                              {type === 'pc' ? 'PC' : type.replace('-', ' ')}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full font-bold">
                            x{count}
                          </span>
                        </div>
                      );
                    })
                  )}

                  {cables.length > 0 && (
                    <div className="border-t border-slate-100 pt-1.5 mt-1 space-y-1">
                      <div className="text-[10px] font-bold text-slate-400 uppercase px-1">Cable Types</div>
                      {Array.from(new Set(cables.map(c => c.type))).map(cType => {
                        const count = cables.filter(c => c.type === cType).length;
                        const cableColorMap: Record<string, string> = {
                          straight: 'bg-emerald-500',
                          cross: 'bg-amber-500',
                          fiber: 'bg-orange-500',
                          serial: 'bg-red-500',
                          coaxial: 'bg-sky-500',
                          auto: 'bg-blue-500'
                        };
                        const cColor = cableColorMap[cType] || 'bg-emerald-500';

                        return (
                          <div key={cType} className="flex items-center justify-between group hover:bg-slate-50 p-1.5 rounded-lg border border-slate-100/80 transition">
                            <div className="flex items-center space-x-2">
                              <div className="w-6 h-6 rounded-md bg-slate-100 flex items-center justify-center border border-slate-200">
                                <div className={`w-3.5 h-1 rounded-full ${cColor}`} />
                              </div>
                              <span className="capitalize font-semibold text-slate-700 text-[11px]">
                                {cType === 'cross' ? 'Crossover' : cType} Cable
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">
                              x{count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowLegend(true)}
                className="flex items-center space-x-1.5 bg-white/95 backdrop-blur-md border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-xl shadow-md text-xs font-semibold transition"
                title="Show Canvas Legend"
              >
                <Eye className="w-3.5 h-3.5 text-blue-600" />
                <span>Show Legend</span>
              </button>
            )}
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
              onUpdateCable={handleUpdateCable}
              onSendPingFromDevice={handleInitiatePing}
              onAddDeviceAtPosition={handleAddDevice}
            />
          </div>

          {/* Bottom Simulation Log Drawer */}
          {showBottomDrawer && (
            <div className="h-60 min-h-[220px] bg-white border-t-2 border-slate-300 flex flex-col z-30 shadow-2xl relative">
              {/* Drawer Tabs Bar */}
              <div className="h-10 shrink-0 border-b border-slate-200 px-4 flex items-center justify-between bg-slate-100/80">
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
              <div className="flex-1 overflow-y-auto px-4 py-2">
                {/* Bottom Drawer Ad Slot #3 */}
                <GoogleAdBanner adSlot="9662663755" className="my-1.5 bg-white border border-slate-200 p-1 shadow-2xs" />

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
              <div className="h-7 shrink-0 border-t border-slate-200 px-4 flex items-center justify-between text-[11px] bg-slate-100 text-slate-500 font-medium">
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
          <div className="absolute lg:relative right-0 top-0 bottom-0 z-40 lg:z-20 w-80 max-w-[85vw] sm:max-w-none bg-white border-l border-slate-200 flex flex-col shadow-2xl lg:shadow-none h-full overflow-hidden">
            {/* Top Fixed Tabs (Properties, Config, Attributes) */}
            <div className="h-11 shrink-0 border-b border-slate-200 px-4 flex items-center space-x-6 text-xs font-semibold text-slate-500 bg-slate-50/50">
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

            {/* Scrollable Inner Body Container */}
            <div className="flex-1 overflow-y-auto p-0 space-y-0 max-h-full scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-slate-100">

          {/* Active Selected Device Summary Header */}
          {activeInspectorDev ? (
            <div className="p-4 border-b border-slate-200 bg-slate-50/50">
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

          {/* Form Fields: Basic Information Accordion */}
          <div className="border-b border-slate-200">
            <button
              onClick={() => toggleAccordion('basicInfo')}
              className="w-full flex items-center justify-between px-4 py-3 bg-slate-50/80 hover:bg-slate-100/80 transition text-left cursor-pointer select-none"
            >
              <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Basic Information
              </h4>
              {openAccordionSections.basicInfo ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openAccordionSections.basicInfo && (
              <div className="p-4 space-y-3 text-xs bg-white">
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
            )}
          </div>

          {/* Form Fields: Network Settings Accordion */}
          <div className="border-b border-slate-200">
            <button
              onClick={() => toggleAccordion('networkSettings')}
              className="w-full flex items-center justify-between px-4 py-3 bg-slate-50/80 hover:bg-slate-100/80 transition text-left cursor-pointer select-none"
            >
              <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Network Settings
              </h4>
              {openAccordionSections.networkSettings ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openAccordionSections.networkSettings && (
              <div className="p-4 space-y-3 text-xs bg-white">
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
            )}
          </div>

          {/* Simulation Controls Accordion */}
          <div className="border-b border-slate-200">
            <button
              onClick={() => toggleAccordion('simControls')}
              className="w-full flex items-center justify-between px-4 py-3 bg-slate-50/80 hover:bg-slate-100/80 transition text-left cursor-pointer select-none"
            >
              <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Simulation Controls
              </h4>
              {openAccordionSections.simControls ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openAccordionSections.simControls && (
              <div className="p-4 space-y-4 bg-white">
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
            )}
          </div>

          {/* Topology Summary Accordion */}
          <div className="border-b border-slate-200">
            <button
              onClick={() => toggleAccordion('topologySummary')}
              className="w-full flex items-center justify-between px-4 py-3 bg-slate-50/80 hover:bg-slate-100/80 transition text-left cursor-pointer select-none"
            >
              <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Topology Summary
              </h4>
              {openAccordionSections.topologySummary ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openAccordionSections.topologySummary && (
              <div className="p-4 space-y-3 bg-white">
                {/* Right Sidebar Ad Slot #2 */}
                <GoogleAdBanner adSlot="9662663754" className="my-2 bg-slate-50 border border-slate-200 p-1 shadow-2xs" />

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
            )}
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

      {/* Network Connectivity Diagnostic Modal */}
      {isDiagnosticOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Search className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100">Network Connectivity Diagnostic Report</h3>
                  <p className="text-xs text-slate-400">Automated link analysis & misconfiguration checker</p>
                </div>
              </div>
              <button onClick={() => setIsDiagnosticOpen(false)} className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {diagnosticIssues.length === 0 ? (
                <div className="p-6 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl text-center space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto animate-bounce" />
                  <h4 className="text-sm font-bold text-emerald-200">All Network Links & VLANs Healthy!</h4>
                  <p className="text-xs text-emerald-400">No port shutdowns or VLAN mismatches detected across your topology.</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between bg-amber-950/40 p-3 rounded-xl border border-amber-500/30">
                    <span className="text-xs font-bold text-amber-200">Found {diagnosticIssues.length} Connectivity Issue(s)</span>
                    <button
                      onClick={handleAutoFixDiagnostic}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs rounded-lg shadow transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>⚡ Auto-Fix All Issues</span>
                    </button>
                  </div>

                  {diagnosticIssues.map((issue) => (
                    <div key={issue.id} className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-rose-400 flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                          {issue.title}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                          {issue.dev1Name} ({issue.iface1Name}) ↔ {issue.dev2Name} ({issue.iface2Name})
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">{issue.description}</p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Universal Multi-Category Component Model Picker Modal */}
      {selectedCategoryForModels !== null && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            {/* Modal Header */}
            <div className="p-5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                  {selectedCategoryForModels === 'router' && <Router className="w-6 h-6" />}
                  {selectedCategoryForModels === 'switch' && <Network className="w-6 h-6" />}
                  {selectedCategoryForModels === 'firewall' && <Zap className="w-6 h-6 text-rose-400" />}
                  {selectedCategoryForModels === 'server' && <Server className="w-6 h-6 text-blue-400" />}
                  {selectedCategoryForModels === 'ap' && <Radio className="w-6 h-6 text-emerald-400" />}
                  {selectedCategoryForModels === 'cloud' && <Cloud className="w-6 h-6 text-sky-400" />}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    Select {selectedCategoryForModels.toUpperCase()} Hardware Model
                  </h3>
                  <p className="text-xs text-slate-400">Choose from enterprise hardware models & specifications</p>
                </div>
              </div>
              <button onClick={() => setSelectedCategoryForModels(null)} className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category Navigation Bar */}
            <div className="flex items-center space-x-2 px-5 py-3 bg-slate-950/60 border-b border-slate-800/80 overflow-x-auto no-scrollbar">
              {[
                { id: 'router', label: 'Routers', icon: Router },
                { id: 'switch', label: 'Switches', icon: Network },
                { id: 'firewall', label: 'Firewalls & Security', icon: Zap },
                { id: 'server', label: 'Servers', icon: Server },
                { id: 'ap', label: 'Wireless & APs', icon: Radio },
                { id: 'cloud', label: 'Cloud & WAN', icon: Cloud },
              ].map((tab) => {
                const IconComp = tab.icon;
                const isActive = selectedCategoryForModels === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedCategoryForModels(tab.id as any)}
                    className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-cyan-500 text-slate-950 shadow-md font-extrabold'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Model Grid */}
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
              {/* ROUTER MODELS */}
              {selectedCategoryForModels === 'router' && [
                { name: 'Cisco ISR 4321', model: 'ISR 4321', ports: '2 GigabitEthernet + 2 NIM Slots', specs: '50 Mbps - 100 Mbps IPsec WAN', desc: 'Modular Integrated Services Router for Enterprise Branches', type: 'router' },
                { name: 'Cisco 2911 ISR', model: '2911 ISR', ports: '3 GigabitEthernet + 4 EHWIC Slots', specs: 'Layer 3 OSPF/EIGRP/BGP Router', desc: 'Classic Cisco Enterprise Branch Router', type: 'router' },
                { name: 'Cisco 1941 ISR', model: '1941 ISR', ports: '2 GigabitEthernet Ports', specs: 'Compact Branch Gateway', desc: 'Secure Modular IP Router for Small Offices', type: 'router' },
                { name: 'Cisco 4331 ISR', model: '4331 ISR', ports: '3 GigabitEthernet + 2 SM Slots', specs: '100 Mbps - 300 Mbps High Throughput', desc: 'High-Performance Modular ISR Gateway', type: 'router' },
              ].map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    handleAddDevice(item.type as any, item.model);
                    setSelectedCategoryForModels(null);
                  }}
                  className="bg-slate-950 p-4 rounded-2xl border border-slate-800 hover:border-cyan-500/50 hover:bg-slate-900/90 transition-all cursor-pointer group flex flex-col justify-between space-y-2 shadow-lg"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 group-hover:scale-110 transition-transform">
                        <Router className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-100 group-hover:text-cyan-300 transition-colors">{item.name}</h4>
                        <p className="text-[10px] text-slate-400 font-mono">{item.ports}</p>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded border border-blue-500/30 bg-blue-500/20 text-blue-300 uppercase">
                      ISR Router
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{item.desc}</p>
                  <div className="text-[9.5px] font-mono text-cyan-400/80 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800/80">
                    ⚡ {item.specs}
                  </div>
                </div>
              ))}

              {/* SWITCH MODELS */}
              {selectedCategoryForModels === 'switch' && [
                { name: 'Cisco Catalyst 2960', model: 'WS-C2960', ports: '24 GigabitEthernet Ports', specs: 'Layer 2 Managed Access Switch', desc: 'Standard Enterprise L2 Access Switch', type: 'switch', badge: 'Layer 2' },
                { name: 'Cisco Catalyst 3560', model: 'WS-C3560-24PS', ports: '24 GigabitEthernet + PoE', specs: 'Layer 3 Multilayer (SVI Routing)', desc: 'Multilayer Inter-VLAN Hardware Router Switch', type: 'switch', badge: 'Layer 3 SVI' },
                { name: 'Cisco Catalyst 3650', model: 'WS-C3650-24TS', ports: '24 GigabitEthernet Ports', specs: 'High-Speed Layer 3 Core Switch', desc: 'Gigabit Layer 3 Multilayer Enterprise Switch', type: 'switch', badge: 'Layer 3 Core' },
                { name: 'Cisco Catalyst 2950', model: 'WS-C2950-24', ports: '24 FastEthernet Ports', specs: 'Layer 2 FastEthernet Switch', desc: 'Access Switch for FastEthernet Networks', type: 'switch', badge: 'FastEthernet' },
                { name: '3-Port Unmanaged Switch', model: '3-Port Unmanaged', ports: '3 GigabitEthernet Ports', specs: 'Plug-and-Play Unmanaged Switch', desc: 'Ultra-compact Desktop Mini Switch', type: 'switch', badge: 'Unmanaged' },
                { name: '5-Port Unmanaged Switch', model: '5-Port Unmanaged', ports: '5 GigabitEthernet Ports', specs: 'Gigabit Desktop Switch', desc: '5-Port Compact Desktop Switch', type: 'switch', badge: 'Unmanaged' },
                { name: '8-Port Unmanaged Switch', model: '8-Port Unmanaged', ports: '8 GigabitEthernet Ports', specs: '8-Port Desktop Switch', desc: '8-Port Compact Unmanaged Switch', type: 'switch', badge: 'Unmanaged' },
                { name: 'IE-3000 Industrial Switch', model: 'IE-3000 Industrial', ports: '8 Industrial Ports', specs: 'Rugged DIN-Rail Switch', desc: 'Industrial Ethernet L2 Switch', type: 'switch', badge: 'Industrial' },
              ].map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    handleAddDevice(item.type as any, item.model);
                    setSelectedCategoryForModels(null);
                  }}
                  className="bg-slate-950 p-4 rounded-2xl border border-slate-800 hover:border-cyan-500/50 hover:bg-slate-900/90 transition-all cursor-pointer group flex flex-col justify-between space-y-2 shadow-lg"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-cyan-600/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 group-hover:scale-110 transition-transform">
                        <Network className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-100 group-hover:text-cyan-300 transition-colors">{item.name}</h4>
                        <p className="text-[10px] text-slate-400 font-mono">{item.ports}</p>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded border border-cyan-500/30 bg-cyan-500/20 text-cyan-300 uppercase">
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{item.desc}</p>
                  <div className="text-[9.5px] font-mono text-cyan-400/80 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800/80">
                    ⚡ {item.specs}
                  </div>
                </div>
              ))}

              {/* FIREWALL MODELS */}
              {selectedCategoryForModels === 'firewall' && [
                { name: 'Cisco ASA 5506-X', model: 'ASA 5506-X', ports: '8 GigabitEthernet + Console', specs: 'Stateful Firewall + FirePOWER IPS', desc: 'Next-Generation Security Appliance for SMB', type: 'router' },
                { name: 'Cisco ASA 5555-X', model: 'ASA 5555-X', ports: '8 GigabitEthernet + 2 SFP Ports', specs: '1.2 Gbps Stateful Inspection', desc: 'Enterprise Campus Next-Gen Firewall', type: 'router' },
                { name: 'FortiGate 60F', model: 'FortiGate 60F', ports: '10 GE Ports (WAN + LAN)', specs: '1.4 Gbps Threat Protection', desc: 'High Performance NGFW Security Appliance', type: 'router' },
                { name: 'Palo Alto PA-220', model: 'Palo Alto PA-220', ports: '8 GE RJ45 Ports', specs: 'App-ID & Content-ID Inspection', desc: 'Enterprise Next-Gen Security Gateway', type: 'router' },
              ].map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    handleAddDevice(item.type as any, item.model);
                    setSelectedCategoryForModels(null);
                  }}
                  className="bg-slate-950 p-4 rounded-2xl border border-slate-800 hover:border-rose-500/50 hover:bg-slate-900/90 transition-all cursor-pointer group flex flex-col justify-between space-y-2 shadow-lg"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-rose-600/20 border border-rose-500/30 flex items-center justify-center text-rose-400 group-hover:scale-110 transition-transform">
                        <Zap className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-100 group-hover:text-rose-300 transition-colors">{item.name}</h4>
                        <p className="text-[10px] text-slate-400 font-mono">{item.ports}</p>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded border border-rose-500/30 bg-rose-500/20 text-rose-300 uppercase">
                      NGFW Firewall
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{item.desc}</p>
                  <div className="text-[9.5px] font-mono text-rose-300/80 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800/80">
                    🛡️ {item.specs}
                  </div>
                </div>
              ))}

              {/* SERVER MODELS */}
              {selectedCategoryForModels === 'server' && [
                { name: 'Cisco UCS C220 M5', model: 'UCS C220 M5', ports: '4 GigabitEthernet + 10G SFP+', specs: 'Multi-Service Rack Server', desc: 'Enterprise UCS Server for DNS, DHCP, Web, Syslog', type: 'server' },
                { name: 'Web Server (HTTP/HTTPS)', model: 'HTTP Web Server', ports: '2 GigabitEthernet Ports', specs: 'HTML5 Web Hosting Engine', desc: 'Hosts Website & HTTP Service Port 80', type: 'server' },
                { name: 'DNS Server', model: 'DNS Name Server', ports: '2 GigabitEthernet Ports', specs: 'Domain Name Resolution System', desc: 'Resolves Domain Names to IP Addresses', type: 'server' },
                { name: 'Syslog & Storage Server', model: 'Syslog/TFTP Server', ports: '2 GigabitEthernet Ports', specs: 'Logging & IOS Backup Storage', desc: 'Receives Router/Switch Logs & Backup Files', type: 'server' },
              ].map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    handleAddDevice(item.type as any, item.model);
                    setSelectedCategoryForModels(null);
                  }}
                  className="bg-slate-950 p-4 rounded-2xl border border-slate-800 hover:border-blue-500/50 hover:bg-slate-900/90 transition-all cursor-pointer group flex flex-col justify-between space-y-2 shadow-lg"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 group-hover:scale-110 transition-transform">
                        <Server className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-100 group-hover:text-blue-300 transition-colors">{item.name}</h4>
                        <p className="text-[10px] text-slate-400 font-mono">{item.ports}</p>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded border border-blue-500/30 bg-blue-500/20 text-blue-300 uppercase">
                      Server Appliance
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{item.desc}</p>
                  <div className="text-[9.5px] font-mono text-blue-300/80 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800/80">
                    💻 {item.specs}
                  </div>
                </div>
              ))}

              {/* WIRELESS & ACCESS POINT MODELS */}
              {selectedCategoryForModels === 'ap' && [
                { name: 'Cisco Aironet 3702i', model: 'Aironet 3702', ports: '1 GE PoE + Console', specs: 'Dual-Band 802.11ac Wi-Fi AP', desc: 'Enterprise Indoor Wireless Access Point', type: 'access-point' },
                { name: 'Cisco Catalyst 9120AX', model: 'Catalyst 9120AX', ports: '2.5 Multigigabit mGig PoE', specs: 'Wi-Fi 6 (802.11ax) Enterprise AP', desc: 'Next-Gen High-Density Wi-Fi 6 Access Point', type: 'access-point' },
                { name: 'Linksys WRT300N', model: 'Linksys WRT300N', ports: '4 LAN + 1 WAN + Wireless', specs: '802.11n Wireless Broadband Router', desc: 'Home & Small Office Wireless Router', type: 'wireless-router' },
                { name: 'Meraki MR46', model: 'Meraki MR46', ports: '2.5 Multigigabit PoE', specs: 'Cloud-Managed 4x4 Wi-Fi 6 AP', desc: 'Cloud-Managed Enterprise Access Point', type: 'access-point' },
              ].map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    handleAddDevice(item.type as any, item.model);
                    setSelectedCategoryForModels(null);
                  }}
                  className="bg-slate-950 p-4 rounded-2xl border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-900/90 transition-all cursor-pointer group flex flex-col justify-between space-y-2 shadow-lg"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
                        <Radio className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-100 group-hover:text-emerald-300 transition-colors">{item.name}</h4>
                        <p className="text-[10px] text-slate-400 font-mono">{item.ports}</p>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/20 text-emerald-300 uppercase">
                      Wireless AP
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{item.desc}</p>
                  <div className="text-[9.5px] font-mono text-emerald-300/80 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800/80">
                    📶 {item.specs}
                  </div>
                </div>
              ))}

              {/* CLOUD & WAN MODELS */}
              {selectedCategoryForModels === 'cloud' && [
                { name: 'Multi-Region Internet Cloud', model: 'Internet WAN Cloud', ports: 'Multiple Serial/Gigabit Interfaces', specs: 'Global Public Internet WAN Cloud', desc: 'Simulates Public ISP Internet Service', type: 'cloud' },
                { name: 'Frame Relay Cloud', model: 'Frame Relay Cloud', ports: 'Serial DLCIs 100-400', specs: 'WAN Frame Relay Switch Cloud', desc: 'Multipoint Frame Relay Network Cloud', type: 'cloud' },
                { name: 'Cable Modem / DSL Cloud', model: 'Cable Modem Cloud', ports: 'Coaxial + Ethernet Interfaces', specs: 'Broadband ISP Service Cloud', desc: 'Simulates Residential Cable Broadband', type: 'cloud' },
                { name: 'Satellite Gateway Cloud', model: 'Satellite Cloud', ports: 'RF Gateway + Ethernet', specs: 'High-Orbit Satellite Gateway Cloud', desc: 'Remote WAN Broadband Gateway', type: 'cloud' },
              ].map((item, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    handleAddDevice(item.type as any, item.model);
                    setSelectedCategoryForModels(null);
                  }}
                  className="bg-slate-950 p-4 rounded-2xl border border-slate-800 hover:border-sky-500/50 hover:bg-slate-900/90 transition-all cursor-pointer group flex flex-col justify-between space-y-2 shadow-lg"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 rounded-xl bg-sky-600/20 border border-sky-500/30 flex items-center justify-center text-sky-400 group-hover:scale-110 transition-transform">
                        <Cloud className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-100 group-hover:text-sky-300 transition-colors">{item.name}</h4>
                        <p className="text-[10px] text-slate-400 font-mono">{item.ports}</p>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded border border-sky-500/30 bg-sky-500/20 text-sky-300 uppercase">
                      Cloud WAN
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{item.desc}</p>
                  <div className="text-[9.5px] font-mono text-sky-300/80 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800/80">
                    🌐 {item.specs}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
