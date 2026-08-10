import { NetworkDevice, Cable } from '@/types/network';
import { generateMAC } from './ipUtils';

export interface LabPreset {
  id: string;
  name: string;
  description: string;
  devices: NetworkDevice[];
  cables: Cable[];
}

export const LAB_PRESETS: LabPreset[] = [
  {
    id: 'pc-direct',
    name: 'Lab 1: Direct PC-to-PC Link',
    description: 'Two PCs connected via Crossover cable. Test instant ping across same 192.168.1.0/24 subnet.',
    devices: [
      {
        id: 'dev-pc-1',
        name: 'PC-1',
        type: 'pc',
        x: 220,
        y: 260,
        gateway: '192.168.1.1',
        dns: '8.8.8.8',
        interfaces: [
          {
            id: 'fa0',
            name: 'FastEthernet0',
            type: 'FastEthernet',
            ipAddress: '192.168.1.10',
            subnetMask: '255.255.255.0',
            macAddress: '00:50:56:A1:B2:C1',
            status: 'up',
            connectedTo: { deviceId: 'dev-pc-2', interfaceId: 'fa0' }
          }
        ],
        routingTable: [
          {
            id: 'rt-1',
            network: '192.168.1.0',
            mask: '255.255.255.0',
            nextHop: 'Direct',
            interfaceId: 'fa0',
            type: 'connected'
          }
        ],
        arpTable: [{ ip: '192.168.1.20', mac: '00:50:56:A1:B2:C2' }],
        cliHistory: [],
        cliMode: 'user'
      },
      {
        id: 'dev-pc-2',
        name: 'PC-2',
        type: 'pc',
        x: 620,
        y: 260,
        gateway: '192.168.1.1',
        dns: '8.8.8.8',
        interfaces: [
          {
            id: 'fa0',
            name: 'FastEthernet0',
            type: 'FastEthernet',
            ipAddress: '192.168.1.20',
            subnetMask: '255.255.255.0',
            macAddress: '00:50:56:A1:B2:C2',
            status: 'up',
            connectedTo: { deviceId: 'dev-pc-1', interfaceId: 'fa0' }
          }
        ],
        routingTable: [
          {
            id: 'rt-2',
            network: '192.168.1.0',
            mask: '255.255.255.0',
            nextHop: 'Direct',
            interfaceId: 'fa0',
            type: 'connected'
          }
        ],
        arpTable: [{ ip: '192.168.1.10', mac: '00:50:56:A1:B2:C1' }],
        cliHistory: [],
        cliMode: 'user'
      }
    ],
    cables: [
      {
        id: 'cable-1',
        fromDeviceId: 'dev-pc-1',
        fromInterfaceId: 'fa0',
        toDeviceId: 'dev-pc-2',
        toInterfaceId: 'fa0',
        type: 'cross',
        status: 'up'
      }
    ]
  },
  {
    id: 'switch-lan',
    name: 'Lab 2: Switch Office LAN',
    description: '3 Workstations & 1 Server connected via Cisco 2960 Switch on 10.0.0.0/24 subnet.',
    devices: [
      {
        id: 'dev-switch-1',
        name: 'Switch-2960',
        type: 'switch',
        x: 420,
        y: 220,
        interfaces: Array.from({ length: 8 }).map((_, i) => ({
          id: `fa0/${i + 1}`,
          name: `FastEthernet0/${i + 1}`,
          type: 'FastEthernet',
          ipAddress: '',
          subnetMask: '',
          macAddress: `00:50:56:SW:00:0${i + 1}`,
          status: 'up',
          connectedTo: i === 0 ? { deviceId: 'dev-pc-1', interfaceId: 'fa0' }
                     : i === 1 ? { deviceId: 'dev-pc-2', interfaceId: 'fa0' }
                     : i === 2 ? { deviceId: 'dev-srv-1', interfaceId: 'fa0' }
                     : null
        })),
        routingTable: [],
        arpTable: [],
        macTable: [
          { mac: '00:50:56:00:10:01', interfaceId: 'fa0/1' },
          { mac: '00:50:56:00:10:02', interfaceId: 'fa0/2' },
          { mac: '00:50:56:00:10:99', interfaceId: 'fa0/3' }
        ],
        cliHistory: [],
        cliMode: 'privileged'
      },
      {
        id: 'dev-pc-1',
        name: 'Workstation-1',
        type: 'pc',
        x: 200,
        y: 380,
        gateway: '10.0.0.1',
        interfaces: [{
          id: 'fa0',
          name: 'FastEthernet0',
          type: 'FastEthernet',
          ipAddress: '10.0.0.10',
          subnetMask: '255.255.255.0',
          macAddress: '00:50:56:00:10:01',
          status: 'up',
          connectedTo: { deviceId: 'dev-switch-1', interfaceId: 'fa0/1' }
        }],
        routingTable: [{ id: 'r1', network: '10.0.0.0', mask: '255.255.255.0', nextHop: 'Direct', interfaceId: 'fa0', type: 'connected' }],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      },
      {
        id: 'dev-pc-2',
        name: 'Workstation-2',
        type: 'pc',
        x: 420,
        y: 420,
        gateway: '10.0.0.1',
        interfaces: [{
          id: 'fa0',
          name: 'FastEthernet0',
          type: 'FastEthernet',
          ipAddress: '10.0.0.20',
          subnetMask: '255.255.255.0',
          macAddress: '00:50:56:00:10:02',
          status: 'up',
          connectedTo: { deviceId: 'dev-switch-1', interfaceId: 'fa0/2' }
        }],
        routingTable: [{ id: 'r2', network: '10.0.0.0', mask: '255.255.255.0', nextHop: 'Direct', interfaceId: 'fa0', type: 'connected' }],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      },
      {
        id: 'dev-srv-1',
        name: 'Web-Server',
        type: 'server',
        x: 640,
        y: 380,
        gateway: '10.0.0.1',
        interfaces: [{
          id: 'fa0',
          name: 'FastEthernet0',
          type: 'FastEthernet',
          ipAddress: '10.0.0.100',
          subnetMask: '255.255.255.0',
          macAddress: '00:50:56:00:10:99',
          status: 'up',
          connectedTo: { deviceId: 'dev-switch-1', interfaceId: 'fa0/3' }
        }],
        webServerConfig: {
          enabled: true,
          html: '<h1>Welcome to Packet Tracer Web Server</h1><p>Status: Online (200 OK)</p>'
        },
        routingTable: [{ id: 'r3', network: '10.0.0.0', mask: '255.255.255.0', nextHop: 'Direct', interfaceId: 'fa0', type: 'connected' }],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      }
    ],
    cables: [
      { id: 'c1', fromDeviceId: 'dev-pc-1', fromInterfaceId: 'fa0', toDeviceId: 'dev-switch-1', toInterfaceId: 'fa0/1', type: 'straight', status: 'up' },
      { id: 'c2', fromDeviceId: 'dev-pc-2', fromInterfaceId: 'fa0', toDeviceId: 'dev-switch-1', toInterfaceId: 'fa0/2', type: 'straight', status: 'up' },
      { id: 'c3', fromDeviceId: 'dev-srv-1', fromInterfaceId: 'fa0', toDeviceId: 'dev-switch-1', toInterfaceId: 'fa0/3', type: 'straight', status: 'up' }
    ]
  },
  {
    id: 'router-subnets',
    name: 'Lab 3: Inter-Subnet Router (Cisco 2911)',
    description: 'Connect two distinct subnets (192.168.1.0/24 & 192.168.2.0/24) through a Cisco Router using CLI configuration.',
    devices: [
      {
        id: 'dev-r1',
        name: 'Router-2911',
        type: 'router',
        x: 430,
        y: 200,
        interfaces: [
          {
            id: 'fa0/0',
            name: 'FastEthernet0/0',
            type: 'FastEthernet',
            ipAddress: '192.168.1.1',
            subnetMask: '255.255.255.0',
            macAddress: '00:50:56:R1:00:01',
            status: 'up',
            connectedTo: { deviceId: 'dev-sw-1', interfaceId: 'fa0/1' }
          },
          {
            id: 'fa0/1',
            name: 'FastEthernet0/1',
            type: 'FastEthernet',
            ipAddress: '192.168.2.1',
            subnetMask: '255.255.255.0',
            macAddress: '00:50:56:R1:00:02',
            status: 'up',
            connectedTo: { deviceId: 'dev-sw-2', interfaceId: 'fa0/1' }
          }
        ],
        routingTable: [
          { id: 'rt-c1', network: '192.168.1.0', mask: '255.255.255.0', nextHop: 'Direct', interfaceId: 'fa0/0', type: 'connected' },
          { id: 'rt-c2', network: '192.168.2.0', mask: '255.255.255.0', nextHop: 'Direct', interfaceId: 'fa0/1', type: 'connected' }
        ],
        arpTable: [],
        cliHistory: [],
        cliMode: 'privileged'
      },
      {
        id: 'dev-sw-1',
        name: 'Switch-SubnetA',
        type: 'switch',
        x: 230,
        y: 330,
        interfaces: [
          { id: 'fa0/1', name: 'FastEthernet0/1', type: 'FastEthernet', ipAddress: '', subnetMask: '', macAddress: '00:50:56:S1:01', status: 'up', connectedTo: { deviceId: 'dev-r1', interfaceId: 'fa0/0' } },
          { id: 'fa0/2', name: 'FastEthernet0/2', type: 'FastEthernet', ipAddress: '', subnetMask: '', macAddress: '00:50:56:S1:02', status: 'up', connectedTo: { deviceId: 'dev-pc-a', interfaceId: 'fa0' } }
        ],
        routingTable: [],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      },
      {
        id: 'dev-sw-2',
        name: 'Switch-SubnetB',
        type: 'switch',
        x: 630,
        y: 330,
        interfaces: [
          { id: 'fa0/1', name: 'FastEthernet0/1', type: 'FastEthernet', ipAddress: '', subnetMask: '', macAddress: '00:50:56:S2:01', status: 'up', connectedTo: { deviceId: 'dev-r1', interfaceId: 'fa0/1' } },
          { id: 'fa0/2', name: 'FastEthernet0/2', type: 'FastEthernet', ipAddress: '', subnetMask: '', macAddress: '00:50:56:S2:02', status: 'up', connectedTo: { deviceId: 'dev-pc-b', interfaceId: 'fa0' } }
        ],
        routingTable: [],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      },
      {
        id: 'dev-pc-a',
        name: 'PC-SubnetA',
        type: 'pc',
        x: 180,
        y: 470,
        gateway: '192.168.1.1',
        interfaces: [{ id: 'fa0', name: 'FastEthernet0', type: 'FastEthernet', ipAddress: '192.168.1.10', subnetMask: '255.255.255.0', macAddress: '00:50:56:PA:10', status: 'up', connectedTo: { deviceId: 'dev-sw-1', interfaceId: 'fa0/2' } }],
        routingTable: [{ id: 'ra', network: '192.168.1.0', mask: '255.255.255.0', nextHop: 'Direct', interfaceId: 'fa0', type: 'connected' }],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      },
      {
        id: 'dev-pc-b',
        name: 'PC-SubnetB',
        type: 'pc',
        x: 680,
        y: 470,
        gateway: '192.168.2.1',
        interfaces: [{ id: 'fa0', name: 'FastEthernet0', type: 'FastEthernet', ipAddress: '192.168.2.10', subnetMask: '255.255.255.0', macAddress: '00:50:56:PB:10', status: 'up', connectedTo: { deviceId: 'dev-sw-2', interfaceId: 'fa0/2' } }],
        routingTable: [{ id: 'rb', network: '192.168.2.0', mask: '255.255.255.0', nextHop: 'Direct', interfaceId: 'fa0', type: 'connected' }],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      }
    ],
    cables: [
      { id: 'ca1', fromDeviceId: 'dev-r1', fromInterfaceId: 'fa0/0', toDeviceId: 'dev-sw-1', toInterfaceId: 'fa0/1', type: 'straight', status: 'up' },
      { id: 'ca2', fromDeviceId: 'dev-r1', fromInterfaceId: 'fa0/1', toDeviceId: 'dev-sw-2', toInterfaceId: 'fa0/1', type: 'straight', status: 'up' },
      { id: 'ca3', fromDeviceId: 'dev-pc-a', fromInterfaceId: 'fa0', toDeviceId: 'dev-sw-1', toInterfaceId: 'fa0/2', type: 'straight', status: 'up' },
      { id: 'ca4', fromDeviceId: 'dev-pc-b', fromInterfaceId: 'fa0', toDeviceId: 'dev-sw-2', toInterfaceId: 'fa0/2', type: 'straight', status: 'up' }
    ]
  },
  {
    id: 'wireless-web-lab',
    name: 'Lab 4: Wireless Office & DNS Web Server',
    description: 'Wireless Laptop connected to Access Point & Server providing HTTP web server and DNS domain resolution.',
    devices: [
      {
        id: 'dev-laptop-w',
        name: 'Wireless-Laptop',
        type: 'laptop',
        x: 180,
        y: 280,
        gateway: '192.168.1.1',
        dns: '192.168.1.254',
        interfaces: [{
          id: 'wlan0',
          name: 'Wireless0',
          type: 'Wireless',
          ipAddress: '192.168.1.50',
          subnetMask: '255.255.255.0',
          macAddress: '00:50:56:WL:00:50',
          status: 'up',
          connectedTo: { deviceId: 'dev-ap-1', interfaceId: 'wlan0' }
        }],
        routingTable: [{ id: 'rw1', network: '192.168.1.0', mask: '255.255.255.0', nextHop: 'Direct', interfaceId: 'wlan0', type: 'connected' }],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      },
      {
        id: 'dev-ap-1',
        name: 'AccessPoint-Office',
        type: 'access-point',
        x: 420,
        y: 200,
        interfaces: [
          { id: 'wlan0', name: 'Wireless0', type: 'Wireless', ipAddress: '', subnetMask: '', macAddress: '00:50:56:AP:00:01', status: 'up', connectedTo: { deviceId: 'dev-laptop-w', interfaceId: 'wlan0' } },
          { id: 'fa0/1', name: 'FastEthernet0/1', type: 'FastEthernet', ipAddress: '', subnetMask: '', macAddress: '00:50:56:AP:00:02', status: 'up', connectedTo: { deviceId: 'dev-srv-dns', interfaceId: 'fa0' } }
        ],
        routingTable: [],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      },
      {
        id: 'dev-srv-dns',
        name: 'Cisco-Central-Server',
        type: 'server',
        x: 680,
        y: 280,
        gateway: '192.168.1.1',
        interfaces: [{
          id: 'fa0',
          name: 'FastEthernet0',
          type: 'FastEthernet',
          ipAddress: '192.168.1.254',
          subnetMask: '255.255.255.0',
          macAddress: '00:50:56:SRV:00:FE',
          status: 'up',
          connectedTo: { deviceId: 'dev-ap-1', interfaceId: 'fa0/1' }
        }],
        webServerConfig: {
          enabled: true,
          html: '<h1 style="color:#6366f1">Cisco Wireless Network Portal</h1><p>DNS Domain: cisco.com -> 192.168.1.254</p><p>Status: HTTP 200 OK</p>'
        },
        dnsServerConfig: {
          enabled: true,
          records: [
            { domain: 'cisco.com', ip: '192.168.1.254' },
            { domain: 'portal.local', ip: '192.168.1.254' }
          ]
        },
        routingTable: [{ id: 'rsrv', network: '192.168.1.0', mask: '255.255.255.0', nextHop: 'Direct', interfaceId: 'fa0', type: 'connected' }],
        arpTable: [],
        cliHistory: [],
        cliMode: 'user'
      }
    ],
    cables: [
      { id: 'cw1', fromDeviceId: 'dev-laptop-w', fromInterfaceId: 'wlan0', toDeviceId: 'dev-ap-1', toInterfaceId: 'wlan0', type: 'straight', status: 'up' },
      { id: 'cw2', fromDeviceId: 'dev-ap-1', fromInterfaceId: 'fa0/1', toDeviceId: 'dev-srv-dns', toInterfaceId: 'fa0', type: 'straight', status: 'up' }
    ]
  }
];
