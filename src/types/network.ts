export type DeviceType = 
  | 'router' 
  | 'switch' 
  | 'pc' 
  | 'laptop' 
  | 'server' 
  | 'hub' 
  | 'access-point' 
  | 'wireless-router' 
  | 'cloud';

export type CableType = 'straight' | 'cross' | 'fiber' | 'console' | 'serial' | 'auto' | 'coaxial';

export type InterfaceType = 'FastEthernet' | 'GigabitEthernet' | 'Serial' | 'Wireless';

export interface PortSecurityConfig {
  enabled: boolean;
  maxMacs: number;
  violation: 'protect' | 'restrict' | 'shutdown';
  stickyMacs: string[];
}

export interface DeviceInterface {
  id: string; // e.g. 'fa0/0', 'fa0/1', 'wlan0'
  name: string; // e.g. 'FastEthernet0/0', 'Wireless0'
  type: InterfaceType;
  ipAddress: string;
  subnetMask: string;
  macAddress: string;
  status: 'up' | 'down';
  connectedTo: {
    deviceId: string;
    interfaceId: string;
  } | null;
  description?: string;
  // Switchport Properties
  portMode?: 'access' | 'trunk';
  accessVlan?: number;
  nativeVlan?: number;
  allowedVlans?: number[];
  speed?: 'auto' | '10' | '100' | '1000';
  duplex?: 'auto' | 'half' | 'full';
  portSecurity?: PortSecurityConfig;
}

export interface RoutingEntry {
  id: string;
  network: string; // Destination Network e.g. '192.168.2.0'
  mask: string;    // Subnet Mask e.g. '255.255.255.0'
  nextHop: string; // Next Hop IP or 'Direct'
  interfaceId: string; // Outgoing Interface
  type: 'connected' | 'static';
}

export interface ARPEntry {
  ip: string;
  mac: string;
}

export interface MACTableEntry {
  mac: string;
  interfaceId: string;
  vlan?: number;
  type?: 'dynamic' | 'static';
}

export interface DHCPConfig {
  enabled: boolean;
  poolName: string;
  defaultGateway: string;
  dnsServer: string;
  startIp: string;
  subnetMask: string;
  maxUsers: number;
  assignedIPs: Record<string, string>; // mac -> ip
}

export interface DNSRecord {
  domain: string;
  ip: string;
}

export interface DNSConfig {
  enabled: boolean;
  records: DNSRecord[];
}

export interface VLANEntry {
  id: number;
  name: string;
  ports: string[];
  sviIp?: string;
  sviSubnetMask?: string;
  sviStatus?: 'up' | 'down';
}

export interface WirelessAPConfig {
  ssid: string;
  channel: number;
  security: 'disabled' | 'wpa2-psk';
  passphrase?: string;
}

export interface NetworkDevice {
  id: string;
  name: string;
  model?: string;
  type: DeviceType;
  x: number;
  y: number;
  interfaces: DeviceInterface[];
  gateway?: string;
  dns?: string;
  ipAssignment?: 'static' | 'dhcp';
  routingTable: RoutingEntry[];
  arpTable: ARPEntry[];
  macTable?: MACTableEntry[]; // Switches
  vlans?: VLANEntry[];
  // Switch Global Config
  switchMode?: 'layer2' | 'layer3';
  ipRoutingEnabled?: boolean;
  stpEnabled?: boolean;
  stpMode?: 'pvst' | 'rapid-pvst';
  stpPriority?: number;
  apConfig?: WirelessAPConfig;
  webServerConfig?: {
    enabled: boolean;
    html: string;
  };
  dhcpServerConfig?: DHCPConfig;
  dnsServerConfig?: DNSConfig;
  cliHistory: string[];
  cliMode: 'user' | 'privileged' | 'config' | 'interface';
  selectedInterfaceForConfig?: string;
}

export interface Cable {
  id: string;
  fromDeviceId: string;
  fromInterfaceId: string;
  toDeviceId: string;
  toInterfaceId: string;
  type: CableType;
  status: 'up' | 'down';
  controlPoint?: { x: number; y: number };
}

export type PacketType = 
  | 'ICMP_REQUEST' 
  | 'ICMP_REPLY' 
  | 'ARP_REQUEST' 
  | 'ARP_REPLY'
  | 'HTTP_REQUEST'
  | 'HTTP_RESPONSE'
  | 'DHCP_DISCOVER'
  | 'DHCP_OFFER'
  | 'DHCP_REQUEST'
  | 'DHCP_ACK'
  | 'DNS_QUERY'
  | 'DNS_RESPONSE';

export interface OSILayers {
  layer1: { name: string; info: string };
  layer2: { name: string; info: string; srcMac: string; destMac: string };
  layer3: { name: string; info: string; srcIp: string; destIp: string; ttl: number };
  layer4: { name: string; info: string; port?: number };
}

export interface Packet {
  id: string;
  type: PacketType;
  sourceDeviceId: string;
  targetDeviceId: string;
  sourceIp: string;
  destIp: string;
  sourceMac: string;
  destMac: string;
  currentDeviceId: string;
  nextDeviceId?: string;
  path: { deviceId: string; interfaceId: string }[];
  currentStepIndex: number;
  status: 'in-transit' | 'delivered' | 'dropped';
  osiLayers: OSILayers;
  progressPercent: number; // 0 to 100 between current device and next device
}

export interface SimulationEvent {
  id: string;
  time: string;
  packetId: string;
  packetType: PacketType;
  sourceDevice: string;
  destDevice: string;
  currentDevice: string;
  status: 'Success' | 'In Progress' | 'Dropped' | 'Broadcast';
  info: string;
  osiLayers: OSILayers;
}

export type CanvasMode = 'select' | 'connect' | 'delete' | 'packet' | 'inspect';

export interface PacketFilterOptions {
  ICMP: boolean;
  ARP: boolean;
  HTTP: boolean;
  DNS: boolean;
  DHCP: boolean;
}

export interface SubnetCalcResult {
  networkAddress: string;
  broadcastAddress: string;
  subnetMask: string;
  wildcardMask: string;
  firstUsableIp: string;
  lastUsableIp: string;
  totalHosts: number;
  usableHosts: number;
  cidrPrefix: number;
}

