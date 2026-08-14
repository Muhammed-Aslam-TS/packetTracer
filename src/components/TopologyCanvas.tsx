'use client';

import React, { useState, useRef } from 'react';
import { 
  NetworkDevice, 
  Cable, 
  Packet, 
  CanvasMode, 
  DeviceInterface,
  CableType,
  DeviceType 
} from '@/types/network';
import { 
  Router as RouterIcon, 
  Network as SwitchIcon, 
  Monitor as PCIcon, 
  Laptop as LaptopIcon, 
  Server as ServerIcon, 
  Cpu as HubIcon,
  Wifi as APIcon,
  Radio as WirelessRouterIcon,
  Cloud as CloudIcon,
  Trash2,
  Settings,
  Mail,
  Zap,
  Cable as CableIcon,
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Tag,
  RotateCcw,
  Move
} from 'lucide-react';

interface TopologyCanvasProps {
  devices: NetworkDevice[];
  cables: Cable[];
  packets: Packet[];
  mode: CanvasMode;
  showPortLabels?: boolean;
  onUpdateDevicePosition: (id: string, x: number, y: number) => void;
  onSelectDevice: (device: NetworkDevice) => void;
  onConnectPorts: (fromDevId: string, fromIntId: string, toDevId: string, toIntId: string, cableType: CableType) => void;
  onDeleteDevice: (id: string) => void;
  onDeleteCable: (id: string) => void;
  onUpdateCable?: (updatedCable: Cable) => void;
  onSendPingFromDevice: (srcDevice: NetworkDevice) => void;
  onAddDeviceAtPosition?: (type: DeviceType, model: string, x: number, y: number) => void;
}

export const TopologyCanvas: React.FC<TopologyCanvasProps> = ({
  devices,
  cables,
  packets,
  mode,
  showPortLabels = false,
  onUpdateDevicePosition,
  onSelectDevice,
  onConnectPorts,
  onDeleteDevice,
  onDeleteCable,
  onUpdateCable,
  onSendPingFromDevice,
  onAddDeviceAtPosition
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [draggingDeviceId, setDraggingDeviceId] = useState<string | null>(null);
  const [draggingCableId, setDraggingCableId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Zoom & View States
  const [zoomLevel, setZoomLevel] = useState<number>(1.0);
  const [showCableLabels, setShowCableLabels] = useState<boolean>(true);

  // Canvas Panning State
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Cable Edit Inspector State
  const [editingCable, setEditingCable] = useState<Cable | null>(null);

  // Wiring Selection State
  const [wiringSource, setWiringSource] = useState<{ deviceId: string; interfaceId: string } | null>(null);
  const [selectedTargetPortId, setSelectedTargetPortId] = useState<string>('');
  const [wiringModal, setWiringModal] = useState<{
    fromDevice: NetworkDevice;
    fromInterface: DeviceInterface;
    toDevice: NetworkDevice;
  } | null>(null);

  // Zoom Controls
  const handleZoomIn = () => setZoomLevel(prev => Math.min(2.0, Math.round((prev + 0.15) * 100) / 100));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(0.4, Math.round((prev - 0.15) * 100) / 100));
  const handleResetZoom = () => {
    setZoomLevel(1.0);
    setPanOffset({ x: 0, y: 0 });
  };

  // Canvas Background Mouse Down Handler (for Canvas Panning)
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const isDeviceElement = target.closest('[data-device-id]');
    const isCableHandle = target.closest('[data-cable-handle]');
    
    if (!isDeviceElement && !isCableHandle && !draggingCableId) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
    }
  };

  // Direct Mouse Wheel Zooming
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      handleZoomIn();
    } else {
      handleZoomOut();
    }
  };

  // Mouse Drag Handlers for Devices & Canvas Panning
  const handleMouseDown = (e: React.MouseEvent, dev: NetworkDevice) => {
    e.stopPropagation();
    if (mode === 'delete') {
      onDeleteDevice(dev.id);
      return;
    }

    if (mode === 'packet') {
      onSendPingFromDevice(dev);
      return;
    }

    if (mode === 'connect') {
      // Open port selection for cable wiring
      let availableIface = dev.interfaces.find(i => !i.connectedTo);

      // For Access Points, Wireless Routers, & Hubs: dynamically auto-generate free ports
      if (!availableIface || (dev.type === 'access-point' || dev.type === 'wireless-router')) {
        if (!availableIface || dev.interfaces.every(i => i.connectedTo)) {
          const nextPortNum = dev.interfaces.length;
          const newWirelessIface: DeviceInterface = {
            id: `wlan${nextPortNum}`,
            name: `Wireless Port ${nextPortNum}`,
            type: 'Wireless' as any,
            ipAddress: '',
            subnetMask: '',
            macAddress: `00:50:56:${Math.floor(Math.random()*89+10)}:${Math.floor(Math.random()*89+10)}:${Math.floor(Math.random()*89+10)}`,
            status: 'up',
            connectedTo: null
          };
          dev.interfaces.push(newWirelessIface);
          availableIface = newWirelessIface;
        }
      }

      if (!availableIface) {
        alert(`${dev.name} has no available free ports!`);
        return;
      }

      if (!wiringSource) {
        setWiringSource({ deviceId: dev.id, interfaceId: availableIface.id });
      } else if (wiringSource.deviceId !== dev.id) {
        const fromDev = devices.find(d => d.id === wiringSource.deviceId);
        const fromIface = fromDev?.interfaces.find(i => i.id === wiringSource.interfaceId);
        if (fromDev && fromIface) {
          setWiringModal({
            fromDevice: fromDev,
            fromInterface: fromIface,
            toDevice: dev
          });
        }
        setWiringSource(null);
      }
      return;
    }

    // Default: Drag & Select
    if (!canvasRef.current) return;
    const canvasRect = canvasRef.current.getBoundingClientRect();
    // Calculate cursor position relative to the scaled canvas origin
    const canvasMouseX = (e.clientX - canvasRect.left - panOffset.x) / zoomLevel;
    const canvasMouseY = (e.clientY - canvasRect.top - panOffset.y) / zoomLevel;

    setDraggingDeviceId(dev.id);
    setDragOffset({
      x: canvasMouseX - dev.x,
      y: canvasMouseY - dev.y
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (draggingCableId && canvasRef.current && onUpdateCable) {
      const canvasRect = canvasRef.current.getBoundingClientRect();
      const canvasMouseX = (e.clientX - canvasRect.left - panOffset.x) / zoomLevel;
      const canvasMouseY = (e.clientY - canvasRect.top - panOffset.y) / zoomLevel;

      const targetCable = cables.find(c => c.id === draggingCableId);
      if (targetCable) {
        onUpdateCable({
          ...targetCable,
          controlPoint: { x: Math.round(canvasMouseX), y: Math.round(canvasMouseY) }
        });
      }
      return;
    }

    if (isPanning) {
      setPanOffset({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y
      });
      return;
    }

    if (!draggingDeviceId || !canvasRef.current) return;
    const canvasRect = canvasRef.current.getBoundingClientRect();
    const canvasMouseX = (e.clientX - canvasRect.left - panOffset.x) / zoomLevel;
    const canvasMouseY = (e.clientY - canvasRect.top - panOffset.y) / zoomLevel;

    const newX = Math.max(10, canvasMouseX - dragOffset.x);
    const newY = Math.max(10, canvasMouseY - dragOffset.y);
    onUpdateDevicePosition(draggingDeviceId, newX, newY);
  };

  const handleMouseUp = () => {
    setDraggingDeviceId(null);
    setDraggingCableId(null);
    setIsPanning(false);
  };

  const getDeviceIcon = (type: string) => {
    switch (type) {
      case 'router': return RouterIcon;
      case 'switch': return SwitchIcon;
      case 'pc': return PCIcon;
      case 'laptop': return LaptopIcon;
      case 'server': return ServerIcon;
      case 'access-point': return APIcon;
      case 'wireless-router': return WirelessRouterIcon;
      case 'cloud': return CloudIcon;
      case 'hub': return HubIcon;
      default: return HubIcon;
    }
  };

  const getDeviceBadgeColor = (type: string) => {
    switch (type) {
      case 'router': return 'bg-blue-500/20 text-blue-400 border-blue-500/40';
      case 'switch': return 'bg-teal-500/20 text-teal-400 border-teal-500/40';
      case 'pc': return 'bg-purple-500/20 text-purple-400 border-purple-500/40';
      case 'laptop': return 'bg-pink-500/20 text-pink-400 border-pink-500/40';
      case 'server': return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
      case 'access-point': return 'bg-sky-500/20 text-sky-400 border-sky-500/40';
      case 'wireless-router': return 'bg-indigo-500/20 text-indigo-400 border-indigo-500/40';
      case 'cloud': return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40';
      default: return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
    }
  };

  return (
    <div 
      ref={canvasRef}
      onMouseDown={handleCanvasMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onWheel={handleWheel}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (!canvasRef.current || !onAddDeviceAtPosition) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const data = e.dataTransfer.getData('application/json');
        if (data) {
          try {
            const { type, model } = JSON.parse(data);
            const dropX = (e.clientX - rect.left - panOffset.x) / zoomLevel - 32;
            const dropY = (e.clientY - rect.top - panOffset.y) / zoomLevel - 32;
            onAddDeviceAtPosition(type, model, Math.max(20, dropX), Math.max(20, dropY));
          } catch (err) {
            console.error('Drop error:', err);
          }
        }
      }}
      className={`relative w-full h-full bg-[#070b14] overflow-hidden select-none ${
        isPanning ? 'cursor-grabbing' : mode === 'connect' ? 'cursor-crosshair' : mode === 'delete' ? 'cursor-not-allowed' : mode === 'packet' ? 'cursor-pointer' : 'cursor-grab'
      }`}
      style={{
        backgroundImage: `radial-gradient(rgba(71, 85, 105, 0.3) 1.5px, transparent 1.5px)`,
        backgroundSize: `${24 * zoomLevel}px ${24 * zoomLevel}px`,
        backgroundPosition: `${panOffset.x}px ${panOffset.y}px`
      }}
    >


      {/* Floating Zoom & View Control Bar */}
      <div className="absolute bottom-4 right-4 z-30 flex items-center space-x-1.5 bg-slate-900/95 backdrop-blur-md border border-slate-700/80 p-1.5 rounded-2xl shadow-2xl">
        <button
          onClick={handleZoomOut}
          className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          title="Zoom Out (-)"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <button
          onClick={handleResetZoom}
          className="px-2.5 py-1 rounded-xl text-xs font-mono font-extrabold text-indigo-400 hover:bg-indigo-950/60 transition-colors border border-indigo-500/20"
          title="Click to Reset Zoom & Pan (100%)"
        >
          {Math.round(zoomLevel * 100)}%
        </button>

        <button
          onClick={handleZoomIn}
          className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          title="Zoom In (+)"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-slate-800 mx-1" />

        <button
          onClick={() => setShowCableLabels(!showCableLabels)}
          className={`p-2 rounded-xl transition-colors ${
            showCableLabels ? 'text-indigo-400 bg-indigo-950/60 border border-indigo-500/30' : 'text-slate-400 hover:bg-slate-800'
          }`}
          title="Toggle Cable Type Badges"
        >
          <Tag className="w-4 h-4" />
        </button>

        <button
          onClick={handleResetZoom}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title="Reset Canvas Position & Zoom"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Scaled & Panned Canvas Container */}
      <div 
        className="w-full h-full relative transform-gpu origin-top-left transition-transform duration-75"
        style={{ transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})` }}
      >
        {/* SVG Layer for Links & Packets */}
        <svg className="absolute inset-0 w-[5000px] h-[5000px] pointer-events-none z-0 overflow-visible">
          {/* Render Cables */}
          {cables.map(cable => {
            const fromDev = devices.find(d => d.id === cable.fromDeviceId);
            const toDev = devices.find(d => d.id === cable.toDeviceId);
            if (!fromDev || !toDev) return null;

            // Center of node icon
            const x1 = fromDev.x + 32;
            const y1 = fromDev.y + 32;
            const x2 = toDev.x + 32;
            const y2 = toDev.y + 32;

            const getCableStyle = (t: CableType) => {
              switch (t) {
                case 'cross': return { stroke: '#F97316', dash: '6,6', width: 3, label: 'Cross-Over' };
                case 'fiber': return { stroke: '#F59E0B', dash: undefined, width: 3.5, label: 'Fiber Optic' };
                case 'console': return { stroke: '#38BDF8', dash: undefined, width: 2.5, label: 'Console' };
                case 'serial': return { stroke: '#EF4444', dash: '4,4', width: 3, label: 'Serial DCE/DTE' };
                case 'coaxial': return { stroke: '#6366F1', dash: undefined, width: 3, label: 'Coaxial' };
                case 'straight':
                default: return { stroke: '#10B981', dash: undefined, width: 2.5, label: 'Straight-Through' };
              }
            };

            const style = getCableStyle(cable.type);
            const strokeColor = cable.status === 'down' ? '#EF4444' : style.stroke;

            // Calculate flexible curved Bezier path or manual control point path
            const dx = x2 - x1;
            const dy = y2 - y1;
            const dist = Math.sqrt(dx * dx + dy * dy);

            let pathD = '';
            let midX = (x1 + x2) / 2;
            let midY = (y1 + y2) / 2;
            let led1X = x1 + dx * 0.22;
            let led1Y = y1 + dy * 0.22;
            let led2X = x1 + dx * 0.78;
            let led2Y = y1 + dy * 0.78;

            if (cable.controlPoint) {
              // Manual Route Control Point (Quadratic Bezier)
              midX = cable.controlPoint.x;
              midY = cable.controlPoint.y;
              pathD = `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`;

              led1X = 0.5 * (0.5 * x1 + 0.5 * midX) + 0.5 * (0.5 * midX + 0.5 * x2);
              led1Y = 0.5 * (0.5 * y1 + 0.5 * midY) + 0.5 * (0.5 * midY + 0.5 * y2);
              led2X = led1X;
              led2Y = led1Y;
            } else {
              // Automatic Smooth Dynamic Curve
              const curveFactor = Math.min(50, Math.max(15, dist * 0.12));
              const nx = -dy / (dist || 1);
              const ny = dx / (dist || 1);

              const cx1 = x1 + dx * 0.35 + nx * curveFactor;
              const cy1 = y1 + dy * 0.35 + ny * curveFactor;
              const cx2 = x1 + dx * 0.65 + nx * curveFactor;
              const cy2 = y1 + dy * 0.65 + ny * curveFactor;

              pathD = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;

              midX = x1 + dx * 0.5 + nx * (curveFactor * 0.75);
              midY = y1 + dy * 0.5 + ny * (curveFactor * 0.75);

              led1X = x1 + dx * 0.22 + nx * (curveFactor * 0.45);
              led1Y = y1 + dy * 0.22 + ny * (curveFactor * 0.45);
              led2X = x1 + dx * 0.78 + nx * (curveFactor * 0.45);
              led2Y = y1 + dy * 0.78 + ny * (curveFactor * 0.45);
            }

            const fromIface = fromDev.interfaces.find(i => i.id === cable.fromInterfaceId);
            const toIface = toDev.interfaces.find(i => i.id === cable.toInterfaceId);
            const fromPortName = fromIface ? fromIface.name : cable.fromInterfaceId;
            const toPortName = toIface ? toIface.name : cable.toInterfaceId;

            const fromVlanTag = fromIface?.portMode === 'trunk' ? 'TRUNK' : `V${fromIface?.accessVlan || 1}`;
            const toVlanTag = toIface?.portMode === 'trunk' ? 'TRUNK' : `V${toIface?.accessVlan || 1}`;
            const isVlanMismatch = fromDev.type === 'switch' && toDev.type === 'switch' && 
                                   fromIface?.portMode !== 'trunk' && toIface?.portMode !== 'trunk' && 
                                   (fromIface?.accessVlan || 1) !== (toIface?.accessVlan || 1);

            return (
              <g 
                key={cable.id} 
                className="group pointer-events-auto cursor-pointer" 
                onClick={(e) => {
                  e.stopPropagation();
                  if (mode === 'delete') {
                    onDeleteCable(cable.id);
                  } else {
                    setEditingCable(cable);
                  }
                }}
              >
                {/* Thick Invisible Click Target Area for Easy Selection */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={18}
                />

                {/* Flexible Curved Cable Path */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={isVlanMismatch ? '#F59E0B' : strokeColor}
                  strokeWidth={isVlanMismatch ? 3.5 : style.width}
                  strokeDasharray={isVlanMismatch ? '6,3' : style.dash}
                  className="transition-all opacity-85 group-hover:opacity-100 group-hover:stroke-indigo-400 group-hover:stroke-4"
                />
                
                {/* Link Status LEDs along Curved Cable */}
                <circle cx={led1X} cy={led1Y} r={4} fill={isVlanMismatch ? '#F59E0B' : cable.status === 'up' ? '#10B981' : '#EF4444'} className="animate-pulse" />
                <circle cx={led2X} cy={led2Y} r={4} fill={isVlanMismatch ? '#F59E0B' : cable.status === 'up' ? '#10B981' : '#EF4444'} className="animate-pulse" />

                {/* Interactive Drag-to-Bend Cable Route Handle */}
                <g
                  data-cable-handle="true"
                  className="cursor-grab active:cursor-grabbing pointer-events-auto"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setIsPanning(false);
                    setDraggingCableId(cable.id);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (onUpdateCable) {
                      const { controlPoint, ...rest } = cable;
                      onUpdateCable(rest);
                    }
                  }}
                >
                  <title>{isVlanMismatch ? `⚠️ VLAN Mismatch: ${fromDev.name} (${fromVlanTag}) vs ${toDev.name} (${toVlanTag}). Click to fix!` : 'Drag handle to manually curve/route cable (Double-click to reset curve)'}</title>
                  <circle
                    cx={midX}
                    cy={midY}
                    r={11}
                    className={`transition-all ${
                      isVlanMismatch
                        ? 'fill-amber-500 stroke-white stroke-2 shadow-lg shadow-amber-500/50 scale-110 animate-bounce'
                        : cable.controlPoint
                        ? 'fill-cyan-400 stroke-white stroke-2 shadow-lg shadow-cyan-500/50 scale-110'
                        : 'fill-indigo-500 stroke-white stroke-2 opacity-70 group-hover:opacity-100 hover:scale-125'
                    }`}
                  />
                  <circle
                    cx={midX}
                    cy={midY}
                    r={4}
                    className="fill-white pointer-events-none"
                  />
                </g>

                {/* VLAN Mismatch Alert Banner on Canvas Cable */}
                {isVlanMismatch && (
                  <g transform={`translate(${midX}, ${midY - 18})`} className="pointer-events-none">
                    <rect x="-60" y="-9" width="120" height="17" rx="5" fill="#78350F" stroke="#F59E0B" strokeWidth="1.5" />
                    <text x="0" y="3" textAnchor="middle" fill="#FDE68A" fontSize="9" fontWeight="extrabold" fontFamily="sans-serif">
                      ⚠️ VLAN Mismatch ({fromVlanTag} ≠ {toVlanTag})
                    </text>
                  </g>
                )}

                {/* Port Name & VLAN Badges (Visible on hover/active or when port labels enabled) */}
                <g className={showPortLabels ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 transition-opacity'}>
                  <g transform={`translate(${led1X}, ${led1Y - 12})`}>
                    <rect x="-42" y="-9" width="84" height="16" rx="4" fill="#090D16" stroke="#1E293B" strokeWidth="1" />
                    <text x="0" y="2" textAnchor="middle" fill="#38BDF8" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
                      {fromPortName} ({fromVlanTag})
                    </text>
                  </g>

                  <g transform={`translate(${led2X}, ${led2Y - 12})`}>
                    <rect x="-42" y="-9" width="84" height="16" rx="4" fill="#090D16" stroke="#1E293B" strokeWidth="1" />
                    <text x="0" y="2" textAnchor="middle" fill="#38BDF8" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
                      {toPortName} ({toVlanTag})
                    </text>
                  </g>
                </g>

                {/* Middle Cable Type Badge (Visible on hover for clean uncluttered layout) */}
                {showCableLabels && (
                  <g transform={`translate(${midX}, ${midY})`} className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <rect
                      x={-40}
                      y={-9}
                      width={80}
                      height={18}
                      rx={9}
                      fill="#090D16"
                      stroke={strokeColor}
                      strokeWidth={1.5}
                    />
                    <text
                      x={0}
                      y={3}
                      textAnchor="middle"
                      fill="#F1F5F9"
                      fontSize={8.5}
                      fontWeight="bold"
                      fontFamily="sans-serif"
                    >
                      {style.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Render Animated Packets */}
          {packets.map(pkt => {
            if (pkt.status !== 'in-transit' || !pkt.path || pkt.path.length < 2) return null;

            const currHop = pkt.path[pkt.currentStepIndex];
            const nextHop = pkt.path[pkt.currentStepIndex + 1];
            if (!currHop || !nextHop) return null;

            const devA = devices.find(d => d.id === currHop.deviceId);
            const devB = devices.find(d => d.id === nextHop.deviceId);
            if (!devA || !devB) return null;

            // Compute interpolated packet position along flexible Bezier curve
            const t = (pkt.progressPercent || 0) / 100;
            const ax = devA.x + 32;
            const ay = devA.y + 32;
            const bx = devB.x + 32;
            const by = devB.y + 32;

            const dx = bx - ax;
            const dy = by - ay;
            const dist = Math.sqrt(dx * dx + dy * dy);

            const curveFactor = Math.min(50, Math.max(15, dist * 0.12));
            const nx = -dy / (dist || 1);
            const ny = dx / (dist || 1);

            const cx1 = ax + dx * 0.35 + nx * curveFactor;
            const cy1 = ay + dy * 0.35 + ny * curveFactor;
            const cx2 = ax + dx * 0.65 + nx * curveFactor;
            const cy2 = ay + dy * 0.65 + ny * curveFactor;

            // Cubic Bezier interpolation: (1-t)^3 A + 3(1-t)^2 t C1 + 3(1-t) t^2 C2 + t^3 B
            const u = 1 - t;
            const px = u * u * u * ax + 3 * u * u * t * cx1 + 3 * u * t * t * cx2 + t * t * t * bx;
            const py = u * u * u * ay + 3 * u * u * t * cy1 + 3 * u * t * t * cy2 + t * t * t * by;

            return (
              <g key={pkt.id} transform={`translate(${px}, ${py})`}>
                <circle r={14} fill="#6366F1" opacity={0.3} className="animate-ping" />
                <circle r={10} fill="#4F46E5" stroke="#818CF8" strokeWidth={2} />
                <Mail className="w-3.5 h-3.5 text-white transform -translate-x-1.5 -translate-y-1.5" />
              </g>
            );
          })}
        </svg>

        {/* Cisco-Style Sleek Device Node Cards */}
        {devices.map(dev => {
          const Icon = getDeviceIcon(dev.type);
          const activeIface = dev.interfaces.find(i => i.status === 'up' && i.ipAddress);
          const ipLabel = activeIface ? activeIface.ipAddress : dev.gateway ? dev.gateway : 'DHCP / CLI';
          const isSelectedForWire = wiringSource?.deviceId === dev.id;

          return (
            <div
              key={dev.id}
              data-device-id={dev.id}
              onMouseDown={(e) => handleMouseDown(e, dev)}
              onDoubleClick={() => onSelectDevice(dev)}
              style={{ left: `${dev.x}px`, top: `${dev.y}px` }}
              className={`absolute flex flex-col items-center justify-center transition-all cursor-grab active:cursor-grabbing group hover:z-20 ${
                isSelectedForWire ? 'scale-110' : 'hover:scale-105'
              }`}
              title={`Double-click to open ${dev.name} Inspector & CLI (${dev.model || dev.type})`}
            >
              {/* Compact Sleek Icon Halo Container */}
              <div 
                className={`w-14 h-14 rounded-2xl bg-slate-900/95 backdrop-blur-md border flex items-center justify-center shadow-2xl transition-all relative ${
                  isSelectedForWire 
                    ? 'border-cyan-400 ring-4 ring-cyan-500/40 shadow-cyan-500/20' 
                    : 'border-slate-800 hover:border-indigo-500/80 hover:shadow-indigo-500/20'
                }`}
              >
                <Icon className="w-6 h-6 text-indigo-400 group-hover:text-indigo-300 transition-colors" />

                {/* Status Dot */}
                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-slate-950 animate-pulse" />
              </div>

              {/* Outside Label Box */}
              <div className="mt-1.5 flex flex-col items-center max-w-[130px] pointer-events-none">
                <span className="text-xs font-extrabold text-slate-100 truncate w-full text-center tracking-tight bg-slate-950/80 px-2 py-0.5 rounded-md border border-slate-800/80 shadow">
                  {dev.name}
                </span>
                <span className="text-[9.5px] font-mono text-slate-400 truncate w-full text-center mt-0.5">
                  {ipLabel}
                </span>
              </div>

              {/* Delete Hover Action */}
              {mode === 'delete' && (
                <div className="absolute inset-0 bg-rose-950/90 rounded-2xl flex items-center justify-center border-2 border-rose-500 backdrop-blur-sm z-30">
                  <Trash2 className="w-7 h-7 text-rose-400 animate-bounce" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Cable Properties Inspector Modal */}
      {editingCable && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 select-none">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2 text-indigo-400">
                <CableIcon className="w-5 h-5" />
                <h3 className="text-sm font-bold text-slate-100">Cable Link Inspector</h3>
              </div>
              <button onClick={() => setEditingCable(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Connected devices summary */}
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs font-mono text-slate-300 flex items-center justify-between">
                <span>{devices.find(d => d.id === editingCable.fromDeviceId)?.name} ({editingCable.fromInterfaceId})</span>
                <span className="text-indigo-400 font-bold">↔</span>
                <span>{devices.find(d => d.id === editingCable.toDeviceId)?.name} ({editingCable.toInterfaceId})</span>
              </div>

              {/* Change Cable Type selector */}
              <div>
                <label className="text-xs text-slate-400 block mb-1.5 font-semibold">Change Cable Type:</label>
                <select
                  value={editingCable.type}
                  onChange={(e) => {
                    const newType = e.target.value as CableType;
                    const updated = { ...editingCable, type: newType };
                    setEditingCable(updated);
                    if (onUpdateCable) onUpdateCable(updated);
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-bold text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="straight">⬛ Copper Straight-Through</option>
                  <option value="cross">🏁 Copper Cross-Over</option>
                  <option value="fiber">🟨 Fiber Optic Cable</option>
                  <option value="console">🟦 Console Cable</option>
                  <option value="serial">🔴 Serial DCE/DTE</option>
                  <option value="coaxial">🌐 Coaxial Cable</option>
                </select>
              </div>

              {/* Link Status Toggle */}
              <div>
                <label className="text-xs text-slate-400 block mb-1.5 font-semibold">Link Connection Status:</label>
                <button
                  onClick={() => {
                    const updated = { ...editingCable, status: (editingCable.status === 'up' ? 'down' : 'up') as 'up' | 'down' };
                    setEditingCable(updated);
                    if (onUpdateCable) onUpdateCable(updated);
                  }}
                  className={`w-full py-2 rounded-xl text-xs font-bold border transition-all ${
                    editingCable.status === 'up'
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-lg shadow-emerald-500/10'
                      : 'bg-rose-500/20 text-rose-400 border-rose-500/40 shadow-lg shadow-rose-500/10'
                  }`}
                >
                  Port Status: {editingCable.status.toUpperCase()} (Click to Toggle)
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-800">
              <button
                onClick={() => {
                  onDeleteCable(editingCable.id);
                  setEditingCable(null);
                }}
                className="px-3 py-1.5 bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 text-xs font-semibold rounded-xl border border-rose-500/30 flex items-center space-x-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Link</span>
              </button>

              <button
                onClick={() => setEditingCable(null)}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Port Wiring Confirmation Modal */}
      {wiringModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Zap className="w-5 h-5 text-cyan-400" />
              Connect Cable Ports
            </h3>
            <p className="text-xs text-slate-400">
              Select ports to connect <span className="text-indigo-300 font-semibold">{wiringModal.fromDevice.name}</span> to <span className="text-cyan-300 font-semibold">{wiringModal.toDevice.name}</span>:
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-slate-400 block mb-1">
                  {wiringModal.fromDevice.name} Port:
                </label>
                <input
                  disabled
                  value={`${wiringModal.fromInterface.name} (${wiringModal.fromInterface.id})`}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 font-mono"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">
                  {wiringModal.toDevice.name} Target Port (Scroll to select):
                </label>
                {(() => {
                  let freePorts = wiringModal.toDevice.interfaces.filter(i => !i.connectedTo);
                  if (freePorts.length === 0 && (wiringModal.toDevice.type === 'access-point' || wiringModal.toDevice.type === 'wireless-router')) {
                    const nextPortNum = wiringModal.toDevice.interfaces.length;
                    const newWirelessIface: DeviceInterface = {
                      id: `wlan${nextPortNum}`,
                      name: `Wireless Port ${nextPortNum}`,
                      type: 'Wireless' as any,
                      ipAddress: '',
                      subnetMask: '',
                      macAddress: `00:50:56:${Math.floor(Math.random()*89+10)}:${Math.floor(Math.random()*89+10)}:${Math.floor(Math.random()*89+10)}`,
                      status: 'up',
                      connectedTo: null
                    };
                    wiringModal.toDevice.interfaces.push(newWirelessIface);
                    freePorts = [newWirelessIface];
                  }

                  const activePortId = selectedTargetPortId || freePorts[0]?.id;

                  return (
                    <div className="max-h-40 overflow-y-auto bg-slate-950 border border-slate-800 rounded-xl p-1.5 space-y-1 font-mono text-xs shadow-inner scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-slate-900">
                      {freePorts.map((i) => {
                        const isSelected = activePortId === i.id;
                        return (
                          <button
                            key={i.id}
                            type="button"
                            onClick={() => setSelectedTargetPortId(i.id)}
                            className={`w-full text-left px-3 py-1.5 rounded-lg flex items-center justify-between transition-colors ${
                              isSelected ? 'bg-indigo-600 text-white font-bold shadow' : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                            }`}
                          >
                            <span>{i.name} ({i.id})</span>
                            <span className="text-[10px] opacity-75">{i.type || 'Ethernet'}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1">Cable Connection Type:</label>
                <select
                  id="cableTypeSelect"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                >
                  <option value="auto">⚡ Automatically Choose Connection</option>
                  <option value="straight">⬛ Copper Straight-Through</option>
                  <option value="cross">🏁 Copper Crossover</option>
                  <option value="cross">⚡ Switch-to-Switch Trunk (Copper Crossover)</option>
                  <option value="fiber">🟨 Fiber Optic Link</option>
                  <option value="console">🟦 Console Cable</option>
                  <option value="serial">🔴 Serial DCE/DTE</option>
                  <option value="coaxial">🌐 Coaxial / Wireless</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => {
                  setWiringModal(null);
                  setSelectedTargetPortId('');
                }}
                className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const freePorts = wiringModal.toDevice.interfaces.filter(i => !i.connectedTo);
                  const targetIntId = selectedTargetPortId || freePorts[0]?.id;
                  const cableType = (document.getElementById('cableTypeSelect') as HTMLSelectElement).value as CableType;
                  if (targetIntId) {
                    onConnectPorts(
                      wiringModal.fromDevice.id,
                      wiringModal.fromInterface.id,
                      wiringModal.toDevice.id,
                      targetIntId,
                      cableType
                    );
                  }
                  setWiringModal(null);
                  setSelectedTargetPortId('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/30"
              >
                Connect Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
