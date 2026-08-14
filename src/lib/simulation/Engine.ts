import { 
  NetworkDevice, 
  Cable, 
  Packet, 
  SimulationEvent, 
  PacketType, 
  OSILayers 
} from '@/types/network';
import { isSameSubnet, getNetworkAddress } from './ipUtils';

// Helper to build OSI layers detail
export function buildOSILayers(
  type: PacketType,
  srcDevice: NetworkDevice,
  destDevice: NetworkDevice | null,
  srcIp: string,
  destIp: string,
  srcMac: string,
  destMac: string,
  outInterfaceName: string
): OSILayers {
  const isArp = type.startsWith('ARP');
  const isIcmp = type.startsWith('ICMP');
  const isHttp = type.startsWith('HTTP');

  return {
    layer1: {
      name: 'Layer 1: Physical',
      info: `Port: ${outInterfaceName || 'FastEthernet0/0'} (Ethernet 100Mbps Full-Duplex)`
    },
    layer2: {
      name: 'Layer 2: Data Link (Ethernet II)',
      info: isArp 
        ? `Hardware Addr: ${srcMac} -> ${destMac || 'FF:FF:FF:FF:FF:FF'} (ARP Request)`
        : `Frame Header: Src MAC: ${srcMac} | Dst MAC: ${destMac || 'FF:FF:FF:FF:FF:FF'}`,
      srcMac,
      destMac: destMac || 'FF:FF:FF:FF:FF:FF'
    },
    layer3: {
      name: 'Layer 3: Network (IP Protocol)',
      info: isArp
        ? `ARP Operation: Who has ${destIp}? Tell ${srcIp}`
        : `IP Packet Header: Src IP: ${srcIp} -> Dst IP: ${destIp} (TTL: 128, Protocol: ${isIcmp ? 'ICMP (1)' : 'TCP (6)'})`,
      srcIp,
      destIp,
      ttl: 128
    },
    layer4: {
      name: 'Layer 4: Transport',
      info: isIcmp 
        ? `ICMP Echo ${type.includes('REQUEST') ? 'Request (Type 8, Code 0)' : 'Reply (Type 0, Code 0)'}`
        : isHttp
        ? `TCP Port: 80 (HTTP GET Request / Response)`
        : `ARP Control Protocol`,
      port: isHttp ? 80 : undefined
    }
  };
}

// Find device by IP address across all interfaces & SVIs
export function findDeviceByIP(ip: string, devices: NetworkDevice[]): NetworkDevice | null {
  for (const dev of devices) {
    // Check direct interface IPs
    const hasIface = dev.interfaces.some(i => i.ipAddress === ip && i.status === 'up');
    if (hasIface) return dev;
    // Check SVI virtual interface IPs on switches
    if (dev.vlans) {
      const hasSvi = dev.vlans.some(v => v.sviIp === ip && v.sviStatus !== 'down');
      if (hasSvi) return dev;
    }
  }
  return null;
}

// Trace network path using graph BFS and Routing tables
export function calculateNetworkPath(
  srcDev: NetworkDevice,
  destIp: string,
  devices: NetworkDevice[],
  cables: Cable[]
): { path: { deviceId: string; interfaceId: string }[]; error?: string; targetDev?: NetworkDevice } {
  // Find destination device
  const targetDev = findDeviceByIP(destIp, devices);
  if (!targetDev) {
    return { path: [], error: `Destination IP ${destIp} is unreachable: Host Not Found` };
  }

  if (srcDev.id === targetDev.id) {
    return { path: [{ deviceId: srcDev.id, interfaceId: srcDev.interfaces[0]?.id || 'loopback' }], targetDev: srcDev };
  }

  // Check if source has connected active links
  const hasActiveLink = srcDev.interfaces.some(i => i.status === 'up' && i.connectedTo);
  if (!hasActiveLink) {
    return { path: [], error: `Source ${srcDev.name} has no connected active network link` };
  }

  // BFS graph traversal
  const queue: { currentId: string; path: { deviceId: string; interfaceId: string }[] }[] = [];
  const visited = new Set<string>();

  queue.push({
    currentId: srcDev.id,
    path: []
  });
  visited.add(srcDev.id);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.currentId === targetDev.id) {
      return { path: current.path, targetDev };
    }

    const currDev = devices.find(d => d.id === current.currentId);
    if (!currDev) continue;

    // Explore connected neighbors via active cables
    currDev.interfaces.forEach(iface => {
      if (iface.status !== 'up' || !iface.connectedTo) return;

      const cable = cables.find(c => 
        (c.fromDeviceId === currDev.id && c.fromInterfaceId === iface.id) ||
        (c.toDeviceId === currDev.id && c.toInterfaceId === iface.id)
      );

      if (!cable || cable.status !== 'up') return;

      const neighborId = iface.connectedTo.deviceId;
      if (!visited.has(neighborId)) {
        visited.add(neighborId);
        queue.push({
          currentId: neighborId,
          path: [...current.path, { deviceId: currDev.id, interfaceId: iface.id }]
        });
      }
    });
  }

  return { path: [], error: `Destination ${destIp} is unreachable: No physical cable route between ${srcDev.name} and ${targetDev.name}` };
}

// Generate ICMP Ping Packet
export function createPingPacket(
  srcDev: NetworkDevice,
  destIp: string,
  devices: NetworkDevice[],
  cables: Cable[]
): { packet: Packet | null; event: SimulationEvent; error?: string } {
  const srcIface = srcDev.interfaces.find(i => i.status === 'up' && i.ipAddress);
  const srcIp = srcIface?.ipAddress || '192.168.1.10';
  const srcMac = srcIface?.macAddress || '00:50:56:00:00:01';

  const routeResult = calculateNetworkPath(srcDev, destIp, devices, cables);
  
  if (routeResult.error || !routeResult.targetDev) {
    const errorMsg = routeResult.error || 'Request timed out';
    const failedEvent: SimulationEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      time: new Date().toLocaleTimeString(),
      packetId: `pkt-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      packetType: 'ICMP_REQUEST',
      sourceDevice: srcDev.name,
      destDevice: destIp,
      currentDevice: srcDev.name,
      status: 'Dropped',
      info: `Ping Failed: ${errorMsg}`,
      osiLayers: buildOSILayers('ICMP_REQUEST', srcDev, null, srcIp, destIp, srcMac, '00:00:00:00:00:00', srcIface?.name || 'Fa0/0')
    };
    return { packet: null, event: failedEvent, error: errorMsg };
  }

  const targetDev = routeResult.targetDev;
  const destIface = targetDev.interfaces.find(i => i.ipAddress === destIp || i.status === 'up');
  const destMac = destIface?.macAddress || '00:50:56:99:99:99';

  const packetId = `pkt-${Date.now()}-${Math.floor(Math.random()*1000)}`;
  const osi = buildOSILayers(
    'ICMP_REQUEST',
    srcDev,
    targetDev,
    srcIp,
    destIp,
    srcMac,
    destMac,
    srcIface?.name || 'FastEthernet0/0'
  );

  const newPacket: Packet = {
    id: packetId,
    type: 'ICMP_REQUEST',
    sourceDeviceId: srcDev.id,
    targetDeviceId: targetDev.id,
    sourceIp: srcIp,
    destIp,
    sourceMac: srcMac,
    destMac,
    currentDeviceId: srcDev.id,
    path: routeResult.path,
    currentStepIndex: 0,
    status: 'in-transit',
    osiLayers: osi,
    progressPercent: 0
  };

  const initialEvent: SimulationEvent = {
    id: `evt-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    time: new Date().toLocaleTimeString(),
    packetId,
    packetType: 'ICMP_REQUEST',
    sourceDevice: srcDev.name,
    destDevice: targetDev.name,
    currentDevice: srcDev.name,
    status: 'In Progress',
    info: `ICMP Echo Request initialized (${srcIp} -> ${destIp})`,
    osiLayers: osi
  };

  return { packet: newPacket, event: initialEvent };
}
