import { SubnetCalcResult } from '@/types/network';

// Convert IP string to 32-bit unsigned number
export function ipToLong(ip: string): number {
  return ip.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet, 10), 0) >>> 0;
}

// Convert 32-bit unsigned number to IP string
export function longToIp(long: number): string {
  return [
    (long >>> 24) & 255,
    (long >>> 16) & 255,
    (long >>> 8) & 255,
    long & 255
  ].join('.');
}

// Convert CIDR prefix (e.g. 24) to Subnet Mask (e.g. '255.255.255.0')
export function cidrToMask(cidr: number): string {
  if (cidr < 0 || cidr > 32) return '255.255.255.0';
  const mask = cidr === 0 ? 0 : (~0 << (32 - cidr)) >>> 0;
  return longToIp(mask);
}

// Convert Subnet Mask to CIDR prefix
export function maskToCidr(mask: string): number {
  const long = ipToLong(mask);
  let count = 0;
  for (let i = 31; i >= 0; i--) {
    if ((long & (1 << i)) !== 0) {
      count++;
    } else {
      break;
    }
  }
  return count;
}

// Calculate full subnet details
export function calculateSubnet(ipStr: string, cidrOrMask: string | number): SubnetCalcResult {
  const cidr = typeof cidrOrMask === 'number' ? cidrOrMask : maskToCidr(cidrOrMask);
  const maskLong = ipToLong(cidrToMask(cidr));
  const ipLong = ipToLong(ipStr);

  const netLong = (ipLong & maskLong) >>> 0;
  const wildcardLong = (~maskLong) >>> 0;
  const bcastLong = (netLong | wildcardLong) >>> 0;

  const totalHosts = Math.pow(2, 32 - cidr);
  const usableHosts = totalHosts > 2 ? totalHosts - 2 : totalHosts;

  const firstUsableLong = cidr >= 31 ? netLong : netLong + 1;
  const lastUsableLong = cidr >= 31 ? bcastLong : bcastLong - 1;

  return {
    networkAddress: longToIp(netLong),
    broadcastAddress: longToIp(bcastLong),
    subnetMask: cidrToMask(cidr),
    wildcardMask: longToIp(wildcardLong),
    firstUsableIp: longToIp(firstUsableLong),
    lastUsableIp: longToIp(lastUsableLong),
    totalHosts,
    usableHosts,
    cidrPrefix: cidr
  };
}

// Generate random MAC Address
export function generateMAC(): string {
  const hexDigits = "0123456789ABCDEF";
  let mac = "00:50:56";
  for (let i = 0; i < 3; i++) {
    mac += ":" + hexDigits[Math.floor(Math.random() * 16)] + hexDigits[Math.floor(Math.random() * 16)];
  }
  return mac;
}

// Check if two IPs are on the same subnet
export function isSameSubnet(ip1: string, ip2: string, mask: string): boolean {
  if (!ip1 || !ip2 || !mask) return false;
  const long1 = ipToLong(ip1);
  const long2 = ipToLong(ip2);
  const maskLong = ipToLong(mask);
  return (long1 & maskLong) === (long2 & maskLong);
}

// Calculate Network Address for an IP and Mask
export function getNetworkAddress(ip: string, mask: string): string {
  if (!ip || !mask) return '';
  const long1 = ipToLong(ip);
  const maskLong = ipToLong(mask);
  return longToIp((long1 & maskLong) >>> 0);
}

export interface SubnetDivisionItem {
  id: number;
  networkAddress: string;
  cidrPrefix: number;
  subnetMask: string;
  usableRange: string;
  broadcastAddress: string;
  usableHosts: number;
}

// Divide a base network into smaller subnets of a target CIDR
export function divideSubnetNetwork(
  baseIp: string,
  baseCidr: number,
  newCidr: number
): SubnetDivisionItem[] {
  if (newCidr <= baseCidr || newCidr > 32) return [];

  const baseNetworkLong = ipToLong(getNetworkAddress(baseIp, cidrToMask(baseCidr)));
  const numSubnets = Math.pow(2, newCidr - baseCidr);
  const subnetSize = Math.pow(2, 32 - newCidr);

  const results: SubnetDivisionItem[] = [];
  const count = Math.min(numSubnets, 256);

  for (let i = 0; i < count; i++) {
    const netLong = (baseNetworkLong + i * subnetSize) >>> 0;
    const calc = calculateSubnet(longToIp(netLong), newCidr);

    results.push({
      id: i + 1,
      networkAddress: calc.networkAddress,
      cidrPrefix: newCidr,
      subnetMask: calc.subnetMask,
      usableRange: `${calc.firstUsableIp} - ${calc.lastUsableIp}`,
      broadcastAddress: calc.broadcastAddress,
      usableHosts: calc.usableHosts
    });
  }

  return results;
}


